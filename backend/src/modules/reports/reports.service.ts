import { Injectable, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose'; // Import Types
import { Report, ReportDocument } from './schemas/report.schema';
import { CreateReportDto } from './dto/create-report.dto';

@Injectable()
export class ReportsService {
  constructor(@InjectModel(Report.name) private reportModel: Model<ReportDocument>) {}

  async create(createReportDto: CreateReportDto, userId: string) {
    const existingReport = await this.reportModel.findOne({
      contentId: createReportDto.contentId,
      reportedBy: new Types.ObjectId(userId), 
    });

    if (existingReport) {
      throw new ConflictException('You have already reported this content');
    }

    const newReport = new this.reportModel({
      ...createReportDto,
      reportedBy: new Types.ObjectId(userId),
    });
    
    return newReport.save();
  }
}