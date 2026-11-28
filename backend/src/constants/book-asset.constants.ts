import type { BookAssetType } from '../dtos/book-asset.dto.js';

export const BOOK_ASSET_CONFIG: Record<
  BookAssetType,
  {
    visibility: 'public' | 'private';
    folder: string;
    allowedContentTypes: string[];
    extensions: Record<string, string>;
  }
> = {
  coverImage: {
    visibility: 'public',
    folder: 'cover',
    allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp'],
    extensions: {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    },
  },

  promotionalVideo: {
    visibility: 'public',
    folder: 'promotional-video',
    allowedContentTypes: ['video/mp4'],
    extensions: {
      'video/mp4': 'mp4',
    },
  },

  audioPreview: {
    visibility: 'public',
    folder: 'audio-preview',
    allowedContentTypes: ['audio/mpeg'],
    extensions: {
      'audio/mpeg': 'mp3',
    },
  },
};

export const PUBLIC_BOOK_ASSET_URL_EXPIRY_SECONDS = 60 * 60;