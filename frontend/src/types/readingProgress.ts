export interface ReadingProgress {
  completedChapterNumbers: number[]
  totalChapters: number
  completionPercentage: number
  lastOpenedChapterNumber: number | null
}

export interface ChapterTextPosition {
  characterOffset: number
  paragraphIndex: number | null
}

export interface ChapterMediaPosition {
  seconds: number | null
}
