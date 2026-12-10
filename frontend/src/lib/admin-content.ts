import type { ContentPathType, ContentPreview, ContentType } from '@/types/admin';

// GEN-10 helpers shared by the Reports page and the Moderation page

// The text shown for each kind of content: a post's title, a comment's text, a review's comment...
export function contentText(content: ContentPreview): string {
  const text = content.title ?? content.body ?? content.comment;
  if (text) return String(text);
  if (content.rating) return `${content.rating}★ review with no comment`;
  return '(no text)';
}

// "Post" in the database is "post" in the URL
export function toPath(type: ContentType): ContentPathType {
  return type.toLowerCase() as ContentPathType;
}