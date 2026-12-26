import { useRef, useState, type PointerEvent } from 'react'
import { defaultBookCoverCrop, getBookCoverCropRect, type BookCoverCrop } from '../../../utils/bookCoverCrop'

interface BookCoverFramingProps {
  url: string
  crop: BookCoverCrop | undefined
  onChange: (crop: BookCoverCrop | undefined) => void
  disabled: boolean
}

function clampPosition(position: number) {
  return Math.max(0, Math.min(1, position))
}

export default function BookCoverFraming({ url, crop, onChange, disabled }: BookCoverFramingProps) {
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 })
  const drag = useRef<{ pointerId: number; x: number; y: number; crop: BookCoverCrop } | null>(null)
  const { width, height } = imageSize
  const rect = crop && width && height ? getBookCoverCropRect(width, height, crop) : null

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (disabled || !crop || !rect || !event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, crop }
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (disabled || !start || !rect || start.pointerId !== event.pointerId) return
    const frame = event.currentTarget.getBoundingClientRect()
    const horizontalTravel = frame.width * Math.max(0, width / rect.width - 1)
    const verticalTravel = frame.height * Math.max(0, height / rect.height - 1)

    onChange({
      ...start.crop,
      x: horizontalTravel ? clampPosition(start.crop.x - (event.clientX - start.x) / horizontalTravel) : start.crop.x,
      y: verticalTravel ? clampPosition(start.crop.y - (event.clientY - start.y) / verticalTravel) : start.crop.y,
    })
  }

  return (
    <fieldset disabled={disabled} className="space-y-3">
      <legend className="text-sm font-medium">Cover framing</legend>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={Boolean(crop)}
          onChange={(event) => onChange(event.currentTarget.checked ? defaultBookCoverCrop : undefined)}
          className="accent-accent"
        />
        Crop to fill the 4:5 frame
      </label>
      <p className="text-xs text-secondary">
        {crop ? 'Drag or use the sliders to keep the title and artwork in frame.' : 'Fit full cover. The entire image stays visible.'}
      </p>
      <div
        className={`relative mx-auto aspect-[4/5] w-full max-w-48 overflow-hidden rounded-md bg-background ${crop && !disabled ? 'touch-none cursor-grab active:cursor-grabbing' : ''}`}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onLostPointerCapture={() => { drag.current = null }}
      >
        <img
          src={url}
          alt="Book cover as it will appear in Explore"
          draggable={false}
          onLoad={(event) => setImageSize({
            width: event.currentTarget.naturalWidth,
            height: event.currentTarget.naturalHeight,
          })}
          className={rect ? 'pointer-events-none absolute max-w-none' : 'h-full w-full object-contain'}
          style={rect ? {
            width: `${width / rect.width * 100}%`,
            left: `${-rect.x / rect.width * 100}%`,
            top: `${-rect.y / rect.height * 100}%`,
          } : undefined}
        />
      </div>
      {crop && (
        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <label className="grid gap-1">
            Zoom
            <input type="range" min={1} max={3} step={0.01} value={crop.zoom} onChange={(event) => onChange({ ...crop, zoom: event.currentTarget.valueAsNumber })} />
          </label>
          <label className="grid gap-1">
            Horizontal position
            <input type="range" min={0} max={1} step={0.01} value={crop.x} onChange={(event) => onChange({ ...crop, x: event.currentTarget.valueAsNumber })} />
          </label>
          <label className="grid gap-1">
            Vertical position
            <input type="range" min={0} max={1} step={0.01} value={crop.y} onChange={(event) => onChange({ ...crop, y: event.currentTarget.valueAsNumber })} />
          </label>
        </div>
      )}
    </fieldset>
  )
}
