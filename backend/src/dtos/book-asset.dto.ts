export type BookAssetType = 'coverImage' | 'promotionalVideo' | 'audioPreview';

export interface IGenerateBookAssetUploadUrlDTO {
  assetType: BookAssetType;
  contentType: string;
}

export type ICompleteBookAssetUploadDTO =
  | {
      assetType: 'coverImage';
      key: string;
    }
  | {
      assetType: 'promotionalVideo';
      key: string;
      durationSeconds: number;
    }
  | {
      assetType: 'audioPreview';
      key: string;
      durationSeconds: number;
    };

export interface ICompleteBookAssetUploadResponseDTO {
  assetType: BookAssetType;
  key: string;
}

// Defines the data returned after generating an S3 upload URL.
export interface IGenerateBookAssetUploadUrlResponseDTO {
  uploadUrl: string;
  key: string;
  expiresIn: number;
}
