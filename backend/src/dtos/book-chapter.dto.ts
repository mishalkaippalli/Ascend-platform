export type ChapterMediaType = 'audio' | 'video';

export interface ICreateBookChapterDTO {
  chapterNumber: number;
  title: string;
  summary?: string;
  readingContent: string;
}

export interface IUpdateBookChapterDTO {
  title?: string;
  summary?: string;
  readingContent?: string;
}

export interface BookChapterOverviewDTO {
  id: string;
  chapterNumber: number;
  title: string;
  summary?: string;
}

export interface IGenerateChapterMediaUploadUrlDTO {
  mediaType: ChapterMediaType;
}

export interface IGenerateChapterMediaUploadUrlResponseDTO {
  uploadUrl: string;
  key: string;
  expiresIn: number;
}

export interface ICompleteChapterMediaUploadDTO {
  mediaType: ChapterMediaType;
  key: string;
  durationSeconds: number;
}