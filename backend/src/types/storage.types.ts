export enum StorageCleanupStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export enum StorageCleanupReason {
  CHAPTER_DELETED = 'chapter_deleted',
  BOOK_DELETED = 'book_deleted',
  ASSET_REPLACED = 'asset_replaced',
  PUBLISHER_DOCUMENT_ABANDONED = 'publisher_document_abandoned',
  PUBLISHER_DOCUMENT_REPLACED = 'publisher_document_replaced',
  PUBLISHER_PHOTO_ABANDONED = 'publisher_photo_abandoned',
  PUBLISHER_PHOTO_REMOVED = 'publisher_photo_removed',
  USER_PHOTO_ABANDONED = 'user_photo_abandoned',
  USER_PHOTO_REPLACED = 'user_photo_replaced',
}
