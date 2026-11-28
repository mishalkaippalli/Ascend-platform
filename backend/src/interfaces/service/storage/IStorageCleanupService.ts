export interface IStorageCleanupService {
  processBatch(batchSize?: number): Promise<number>;
}