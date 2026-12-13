export interface IStorageDeleteError {
  key: string;
  code: string;
  message: string;
}

export interface IStorageDeleteResult {
  deletedKeys: string[];
  errors: IStorageDeleteError[];
}

export interface IStorageService {
  generateUploadUrl(
    key: string,
    contentType: string,
    expiresIn?: number,
  ): Promise<string>;

  generateDownloadUrl(
    key: string,
    expiresInSeconds: number,
    disposition?: string,
  ): Promise<string>;

  readPrivateObject(
    key: string,
    expected: { contentType: string; sizeBytes: number },
    signal: AbortSignal,
  ): Promise<Buffer | null>;

  uploadPrivateObject(key: string, contentType: string, body: Buffer): Promise<void>;

  // Check whether the uploaded object exists and retrieve its metadata.
  getObjectMetadata(
    key: string,
  ): Promise<{
    contentType?: string;
    contentLength?: number;
  } | null>;

  getPublicAssetUrl(key: string): string;

  deleteObject(key: string): Promise<void>;

  deleteObjects(
    keys: readonly string[],
  ): Promise<IStorageDeleteResult>;
}
