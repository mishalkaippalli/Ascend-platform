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