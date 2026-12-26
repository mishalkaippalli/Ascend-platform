export interface BookCoverCrop {
  zoom: number
  x: number
  y: number
}

export const defaultBookCoverCrop: BookCoverCrop = { zoom: 1, x: 0.5, y: 0.5 }

export function getBookCoverCropRect(width: number, height: number, crop: BookCoverCrop) {
  const cropWidth = Math.min(width, height * 4 / 5) / crop.zoom
  const cropHeight = cropWidth * 5 / 4

  return {
    x: (width - cropWidth) * crop.x,
    y: (height - cropHeight) * crop.y,
    width: cropWidth,
    height: cropHeight,
  }
}
