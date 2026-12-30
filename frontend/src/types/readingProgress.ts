export interface ReadingProgress {
  completedChapterNumbers: number[]
  totalChapters: number
  completionPercentage: number
  lastOpenedChapterNumber: number | null
}
