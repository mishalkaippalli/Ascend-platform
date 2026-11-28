export enum StorageCleanupStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export enum StorageCleanupReason {
  CHAPTER_DELETED = 'chapter_deleted',
  ASSET_REPLACED = 'asset_replaced',
}