import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import type {
  IStorageService,
  IStorageDeleteResult,
} from '../../interfaces/service/storage/IStorageService';

export class S3StorageService implements IStorageService {
  constructor(
    private readonly _s3Client: S3Client,
    private readonly _bucketName: string,
    private readonly _publicAssetBaseUrl: string,
  ) {}

  async generateUploadUrl(
    key: string,
    contentType: string,
    expiresIn: number = 300,
  ): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this._bucketName,
      Key: key,
      ContentType: contentType,
    });

    // Generate a temporary URL that allows uploading this object to S3.
    return getSignedUrl(this._s3Client, command, { expiresIn });
  }

  async generateDownloadUrl(
    key: string,
    expiresInSeconds: number,
    disposition?: string,
  ): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this._bucketName,
      Key: key,
      ...(disposition && {
        ResponseContentDisposition: disposition,
        ResponseCacheControl: 'private, no-store',
      }),
    });

    return getSignedUrl(this._s3Client, command, {
      expiresIn: expiresInSeconds,
    });
  }

  async readPrivateObject(
    key: string,
    expected: { contentType: string; sizeBytes: number },
    signal: AbortSignal,
  ): Promise<Buffer | null> {
    try {
      const response = await this._s3Client.send(
        new GetObjectCommand({ Bucket: this._bucketName, Key: key }),
        { abortSignal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]) },
      );
      const body = response.Body;
      if (
        !body ||
        response.ContentType !== expected.contentType ||
        response.ContentLength !== expected.sizeBytes
      ) {
        if (body && 'destroy' in body) body.destroy();
        return null;
      }

      const bytes = await body.transformToByteArray();
      return bytes.length === expected.sizeBytes ? Buffer.from(bytes) : null;
    } catch (error) {
      if (error instanceof Error && ['NoSuchKey', 'NotFound'].includes(error.name)) {
        return null;
      }
      throw error;
    }
  }

  async uploadPrivateObject(key: string, contentType: string, body: Buffer): Promise<void> {
    await this._s3Client.send(new PutObjectCommand({
      Bucket: this._bucketName,
      Key: key,
      ContentType: contentType,
      CacheControl: 'private, no-store',
      Body: body,
    }), { abortSignal: AbortSignal.timeout(60_000) });
  }

  async getObjectMetadata(
    key: string,
  ): Promise<{
    contentType?: string;
    contentLength?: number;
  } | null> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this._bucketName,
        Key: key,
      });

      const response = await this._s3Client.send(command);

      return {
        ...(response.ContentType !== undefined
          ? { contentType: response.ContentType }
          : {}),
        ...(response.ContentLength !== undefined
          ? { contentLength: response.ContentLength }
          : {}),
      };
    } catch (error) {
      // Return null when the object doesn't exist.
      if (
        error instanceof Error &&
        (error.name === 'NotFound' || error.name === 'NoSuchKey')
      ) {
        return null;
      }

      throw error;
    }
  }

  getPublicAssetUrl(key: string): string {
    if (!key.includes('/public/')) {
      throw new Error(
        'Cannot generate a public URL for a private storage object.',
      );
    }

    const encodedKey = key
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');

    const baseUrl = this._publicAssetBaseUrl.replace(/\/+$/, '');

    return `${baseUrl}/${encodedKey}`;
  }

  async deleteObject(key: string): Promise<void> {
      const command = new DeleteObjectCommand({
        Bucket: this._bucketName,
        Key: key,
      });

      await this._s3Client.send(command);
    }

  async deleteObjects(
    keys: readonly string[],
  ): Promise<IStorageDeleteResult> {
    const uniqueKeys = [...new Set(keys)];

    if (uniqueKeys.length === 0) {
      return {
        deletedKeys: [],
        errors: [],
      };
    }

    if (uniqueKeys.length > 1000) {
      throw new RangeError(
        'S3 bulk deletion cannot contain more than 1,000 objects.',
      );
    }

    const response = await this._s3Client.send(
      new DeleteObjectsCommand({
        Bucket: this._bucketName,
        Delete: {
          Objects: uniqueKeys.map((key) => ({
            Key: key,
          })),
          Quiet: false,
        },
      }),
    );

    return {
      deletedKeys: (response.Deleted ?? []).flatMap((item) =>
        item.Key ? [item.Key] : [],
      ),

      errors: (response.Errors ?? []).flatMap((item) =>
        item.Key
          ? [
              {
                key: item.Key,
                code: item.Code ?? 'UnknownError',
                message: item.Message ?? 'S3 deletion failed.',
              },
            ]
          : [],
      ),
    };
  }
}
