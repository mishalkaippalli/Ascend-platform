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
    <fieldset disabled={disabled} className="w-full max-w-sm space-y-3">
      <legend className="mb-2 text-sm font-medium">Cover framing</legend>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-background p-1 text-sm">
        <button
          type="button"
          aria-pressed={!crop}
          onClick={() => onChange(undefined)}
          className="rounded-md px-2 py-2 text-secondary aria-pressed:bg-surface aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:shadow-sm"
        >
          Fit full cover
        </button>
        <button
          type="button"
          aria-pressed={Boolean(crop)}
          onClick={() => { if (!crop) onChange(defaultBookCoverCrop) }}
          className="rounded-md px-2 py-2 text-secondary aria-pressed:bg-surface aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:shadow-sm"
        >
          Crop to 4:5
        </button>
      </div>
      <div className="isolate overflow-hidden rounded-lg bg-slate-950 px-7 py-5">
        <div
          className={`relative mx-auto aspect-[4/5] w-full max-w-56 bg-slate-900 ${crop && !disabled ? 'touch-none cursor-grab active:cursor-grabbing' : ''}`}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onLostPointerCapture={() => { drag.current = null }}
        >
          <img
            src={url}
            alt="Book cover preview"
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
          {crop && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 border-2 border-white shadow-[0_0_0_100vmax_rgba(0,0,0,0.65)]">
              <div className="absolute inset-y-0 left-1/3 right-1/3 border-x border-white/55" />
              <div className="absolute inset-x-0 bottom-1/3 top-1/3 border-y border-white/55" />
            </div>
          )}
        </div>
      </div>
      {crop && (
        <div className="grid gap-3 text-sm">
          <p className="text-xs text-secondary">Drag the image inside the frame or use the sliders to adjust it.</p>
          <label className="grid gap-1">
            Zoom
            <input type="range" min={1} max={3} step={0.01} value={crop.zoom} onChange={(event) => onChange({ ...crop, zoom: event.currentTarget.valueAsNumber })} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid min-w-0 gap-1">
              Horizontal position
              <input className="w-full" type="range" min={0} max={1} step={0.01} value={crop.x} onChange={(event) => onChange({ ...crop, x: event.currentTarget.valueAsNumber })} />
            </label>
            <label className="grid min-w-0 gap-1">
              Vertical position
              <input className="w-full" type="range" min={0} max={1} step={0.01} value={crop.y} onChange={(event) => onChange({ ...crop, y: event.currentTarget.valueAsNumber })} />
            </label>
          </div>
        </div>
      )}
    </fieldset>
  )
}
