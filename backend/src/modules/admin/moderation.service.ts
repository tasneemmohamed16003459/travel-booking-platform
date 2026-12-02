import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import { skipFor, toPaginated } from '../../common/utils/pagination.util';
import { Comment, CommentDocument } from '../blog/schemas/comment.schema';
import { Post, PostDocument } from '../blog/schemas/post.schema';
import { Review, ReviewDocument } from '../hotel/schemas/review.schema';
import { Itinerary, ItineraryDocument } from '../itineraries/schemas/itinerary.schema';
import {
  Report,
  ReportContentType,
  ReportDocument,
  ReportResolution,
  ReportStatus,
} from '../reports/schemas/report.schema';
import { ModeratedContentType } from './admin.constants';
import { AuditLogService } from './audit-log.service';
import { ReportQueryDto } from './dto/report-query.dto';
import { ReportAction, ResolveReportDto } from './dto/resolve-report.dto';
import { AuditAction } from './schemas/audit-log.schema';

// The URL uses lowercase types (/content/post/...), reports store the capitalised name
const FROM_PATH: Record<ModeratedContentType, ReportContentType> = {
  [ModeratedContentType.POST]: ReportContentType.POST,
  [ModeratedContentType.COMMENT]: ReportContentType.COMMENT,
  [ModeratedContentType.REVIEW]: ReportContentType.REVIEW,
  [ModeratedContentType.ITINERARY]: ReportContentType.ITINERARY,
};

// What the admin sees of each kind of content in the report list
const PREVIEW_FIELDS: Record<ReportContentType, string> = {
  [ReportContentType.POST]: 'title status isHidden author',
  [ReportContentType.COMMENT]: 'body isHidden author post',
  [ReportContentType.REVIEW]: 'rating comment isHidden userId hotelId',
  [ReportContentType.ITINERARY]: 'title visibility isHidden owner',
};

// GEN-10: admins review reports and hide or delete posts, comments, reviews and itineraries.
// Hidden content keeps existing but is visible only to its author and admins.
@Injectable()
export class ModerationService {
  constructor(
    @InjectModel(Report.name) private reportModel: Model<ReportDocument>,
    @InjectModel(Post.name) private postModel: Model<PostDocument>,
    @InjectModel(Comment.name) private commentModel: Model<CommentDocument>,
    @InjectModel(Review.name) private reviewModel: Model<ReviewDocument>,
    @InjectModel(Itinerary.name) private itineraryModel: Model<ItineraryDocument>,
    private readonly auditLogService: AuditLogService,
  ) {}

  static fromPath(type: ModeratedContentType): ReportContentType {
    return FROM_PATH[type];
  }

  // GEN-10: open reports by default, newest first, with a preview of the reported content
  async listReports(query: ReportQueryDto) {
    const filter: Record<string, any> = { status: query.status };
    if (query.contentType) filter.contentType = query.contentType;

    const [reports, total] = await Promise.all([
      this.reportModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skipFor(query))
        .limit(query.limit)
        .populate('reportedBy', 'name email')
        .lean()
        .exec(),
      this.reportModel.countDocuments(filter),
    ]);

    // One query per content type instead of one per report
    const previews = new Map<string, unknown>();
    for (const type of Object.values(ReportContentType)) {
      const ids = reports
        .filter((report) => report.contentType === type && isValidObjectId(report.contentId))
        .map((report) => new Types.ObjectId(report.contentId));
      if (!ids.length) continue;
      const docs = await this.modelFor(type)
        .find({ _id: { $in: ids } })
        .select(PREVIEW_FIELDS[type])
        .lean()
        .exec();
      for (const doc of docs as any[]) previews.set(`${type}:${doc._id}`, doc);
    }

    const items = reports.map((report) => ({
      ...report,
      // null means the content no longer exists
      content: previews.get(`${report.contentType}:${report.contentId}`) ?? null,
    }));

    return toPaginated(items, total, query);
  }
  // GEN-10: load one piece of content for the admin "Direct Action" page.
  // Unlike the public pages, this also finds hidden content.
  async getContent(type: ReportContentType, contentId: Types.ObjectId) {
    const content = await this.modelFor(type).findById(contentId).lean().exec();
    if (!content) throw new NotFoundException(`${type} not found`);

    // Every report ever made about this content, newest first
    const reports = await this.reportModel
      .find({ contentType: type, contentId: contentId.toString() })
      .sort({ createdAt: -1 })
      .populate('reportedBy', 'name email')
      .lean()
      .exec();

    return { type, content, reports };
  }
  // GEN-10: resolve one report by dismissing it, hiding the content or deleting the content
  async resolveReport(reportId: Types.ObjectId, dto: ResolveReportDto, adminId: string) {
    const report = await this.reportModel.findById(reportId).lean().exec();
    if (!report) throw new NotFoundException('Report not found');
    if (report.status !== ReportStatus.OPEN) {
      throw new ConflictException('This report has already been resolved');
    }

    const type = report.contentType;
    if (!Object.values(ReportContentType).includes(type)) {
      throw new BadRequestException(`Reports on "${type}" cannot be moderated`);
    }

    if (dto.action === ReportAction.DISMISS) {
      // Only this report is closed; other reports on the same content stay open
      await this.reportModel.updateOne(
        { _id: report._id },
        { $set: this.resolutionFields(ReportResolution.DISMISSED, adminId, dto.note) },
      );
      await this.auditLogService.log({
        adminId,
        action: AuditAction.DISMISS_REPORT,
        targetType: 'Report',
        targetId: report._id.toString(),
        details: dto.note,
      });
    } else if (dto.action === ReportAction.HIDE) {
      await this.hideContent(type, this.toObjectId(report.contentId), true, adminId, dto.note);
    } else {
      await this.deleteContent(type, this.toObjectId(report.contentId), adminId, dto.note);
    }

    return {
      message: 'Report resolved',
      report: await this.reportModel.findById(report._id).lean().exec(),
    };
  }

  // GEN-10: hide (or unhide) content directly. Hiding also resolves its open reports.
  async hideContent(
    type: ReportContentType,
    contentId: Types.ObjectId,
    hidden: boolean,
    adminId: string,
    note?: string,
  ) {
    const result = await this.modelFor(type).updateOne(
      { _id: contentId },
      { $set: { isHidden: hidden } },
    );
    if (result.matchedCount === 0) throw new NotFoundException(`${type} not found`);
    if (result.modifiedCount === 0) {
      throw new ConflictException(hidden ? `${type} is already hidden` : `${type} is not hidden`);
    }

    const resolvedReports = hidden
      ? await this.resolveOpenReports(type, contentId, ReportResolution.HIDDEN, adminId, note)
      : 0;

    // GEN-07
    await this.auditLogService.log({
      adminId,
      action: hidden ? AuditAction.HIDE_CONTENT : AuditAction.UNHIDE_CONTENT,
      targetType: type,
      targetId: contentId.toString(),
      details: note,
    });

    return {
      message: hidden ? `${type} hidden` : `${type} visible again`,
      content: { type, _id: contentId, isHidden: hidden },
      resolvedReports,
    };
  }

  // GEN-10: delete content directly. Deleting also resolves its open reports.
  async deleteContent(type: ReportContentType, contentId: Types.ObjectId, adminId: string, note?: string) {
    const result = await this.modelFor(type).deleteOne({ _id: contentId });
    if (result.deletedCount === 0) throw new NotFoundException(`${type} not found`);

    // A deleted post takes its comments with it, so they don't point at a post that no longer exists
    let deletedComments = 0;
    if (type === ReportContentType.POST) {
      deletedComments = (await this.commentModel.deleteMany({ post: contentId })).deletedCount;
    }

    const resolvedReports = await this.resolveOpenReports(
      type,
      contentId,
      ReportResolution.DELETED,
      adminId,
      note,
    );

    // GEN-07
    await this.auditLogService.log({
      adminId,
      action: AuditAction.DELETE_CONTENT,
      targetType: type,
      targetId: contentId.toString(),
      details: [note, deletedComments ? `${deletedComments} comment(s) deleted with the post` : '']
        .filter(Boolean)
        .join('. ') || undefined,
    });

    return { message: `${type} deleted`, deletedComments, resolvedReports };
  }

  private async resolveOpenReports(
    type: ReportContentType,
    contentId: Types.ObjectId,
    resolution: ReportResolution,
    adminId: string,
    note?: string,
  ): Promise<number> {
    const result = await this.reportModel.updateMany(
      { contentType: type, contentId: contentId.toString(), status: ReportStatus.OPEN },
      { $set: this.resolutionFields(resolution, adminId, note) },
    );
    return result.modifiedCount;
  }

  private resolutionFields(resolution: ReportResolution, adminId: string, note?: string) {
    return {
      status: ReportStatus.RESOLVED,
      resolution,
      resolvedBy: new Types.ObjectId(adminId),
      resolvedAt: new Date(),
      ...(note ? { adminNote: note } : {}),
    };
  }

  private toObjectId(id: string): Types.ObjectId {
    if (!isValidObjectId(id)) throw new BadRequestException('The reported content id is not valid');
    return new Types.ObjectId(id);
  }

  private modelFor(type: ReportContentType): Model<any> {
    switch (type) {
      case ReportContentType.POST:
        return this.postModel;
      case ReportContentType.COMMENT:
        return this.commentModel;
      case ReportContentType.REVIEW:
        return this.reviewModel;
      case ReportContentType.ITINERARY:
        return this.itineraryModel;
    }
  }
}