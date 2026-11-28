export type BookAssetType =
  | 'coverImage'
  | 'promotionalVideo'
  | 'audioPreview'

export interface PresignedBookAssetUpload {
  uploadUrl: string
  key: string
  expiresIn: number
}

export interface CompleteBookAssetUploadResponse {
  assetType: BookAssetType
  key: string
}

export type CompleteBookAssetUploadDTO =
  | {
      assetType: 'coverImage'
      key: string
    }
  | {
      assetType: 'promotionalVideo'
      key: string
      durationSeconds: number
    }
  | {
      assetType: 'audioPreview'
      key: string
      durationSeconds: number
    }