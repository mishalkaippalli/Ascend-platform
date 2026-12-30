export interface IReadingProgressDTO {
  completedChapterNumbers: number[];
  totalChapters: number;
  completionPercentage: number;
  lastOpenedChapterNumber: number | null;
}
