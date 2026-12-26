import { getBookCoverCropRect, type BookCoverCrop } from '../../utils/bookCoverCrop'

const MAX_COVER_WIDTH = 1200
const COVER_QUALITY = 0.85

export async function optimizeBookCover(file: File, crop?: BookCoverCrop): Promise<File> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('This cover image could not be opened. Choose a valid JPEG, PNG, or WebP.')
  })

  try {
    const source = crop
      ? getBookCoverCropRect(image.width, image.height, crop)
      : { x: 0, y: 0, width: image.width, height: image.height }
    const canvas = document.createElement('canvas')
    const width = Math.min(source.width, MAX_COVER_WIDTH)
    canvas.width = crop ? Math.floor(width / 4) * 4 : width
    if (!canvas.width) throw new Error('This cover is too small to crop. Choose Fit full cover or upload a larger image.')
    canvas.height = Math.max(1, Math.round(source.height * canvas.width / source.width))

    const context = canvas.getContext('2d')
    if (!context) throw new Error('This browser could not prepare the cover image.')

    context.imageSmoothingQuality = 'high'
    context.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/webp', COVER_QUALITY)
    })

    if (!blob || blob.type !== 'image/webp') {
      if (!crop && canvas.width === image.width) return file
      throw new Error('This browser could not prepare the cover. Try another browser or choose an image up to 1,200 pixels wide and keep the full cover.')
    }

    if (!crop && canvas.width === image.width && blob.size >= file.size) return file

    const name = file.name.replace(/\.[^.]+$/, '')
    return new File([blob], `${name}.webp`, { type: blob.type })
  } finally {
    image.close()
  }
}
