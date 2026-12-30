export interface ReadingProgress {
  completedChapterNumbers: number[]
  totalChapters: number
  completionPercentage: number
  lastOpenedChapterNumber: number | null
}

export interface ChapterTextPosition {
  paragraphIndex: number | null
}
