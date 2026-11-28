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

export interface IChapterMediaDownloadDTO {
  url: string;
  durationSeconds: number;
}

export interface IBookChapterDetailsDTO {
  id: string;
  bookId: string;
  chapterNumber: number;
  title: string;
  summary?: string;
  readingContent: string;
  media: {
    audio: IChapterMediaDownloadDTO | null;
    video: IChapterMediaDownloadDTO | null;
  };
  createdAt: Date;
  updatedAt: Date;
}