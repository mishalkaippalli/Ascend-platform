export interface IStorageService {
  generateUploadUrl(
    key: string,
    contentType: string,
    expiresIn?: number,
  ): Promise<string>;

  // Check whether the uploaded object exists and retrieve its metadata.
  getObjectMetadata(
    key: string,
  ): Promise<{
    contentType?: string;
    contentLength?: number;
  } | null>;
}
