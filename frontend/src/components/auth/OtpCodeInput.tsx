import { useId, useRef } from 'react'
import type { RefObject } from 'react'

interface OtpCodeInputProps {
  value: string
  onChange: (value: string) => void
  firstInputRef?: RefObject<HTMLInputElement | null>
}

export default function OtpCodeInput({ value, onChange, firstInputRef }: OtpCodeInputProps) {
  const id = useId()
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])

  return (
    <>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-primary">
        Verification code
      </label>

      <div className="flex justify-between gap-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <input
            key={index}
            id={index === 0 ? id : undefined}
            ref={(element) => {
              inputRefs.current[index] = element
              if (index === 0 && firstInputRef) firstInputRef.current = element
            }}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={1}
            value={value[index] ?? ''}
            onChange={(event) => {
              const digit = event.target.value
              // Ignore anything except a single numeric digit.
              if (!/^\d?$/.test(digit)) return

              const otpArray = value.split('')
              otpArray[index] = digit
              const newOtp = otpArray.join('').slice(0, 6)

              onChange(newOtp)

              // Move focus to the next box after entering a digit.
              if (digit && index < 5) inputRefs.current[index + 1]?.focus()
            }}
            onPaste={(event) => {
              event.preventDefault()
              const pastedValue = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
              if (!pastedValue) return

              onChange(pastedValue)

              // Focus the box after the last pasted digit.
              const nextIndex = Math.min(pastedValue.length, 5)
              inputRefs.current[nextIndex]?.focus()
            }}
            onKeyDown={(event) => {
              // Move back when deleting from an empty box.
              if (event.key === 'Backspace' && !value[index] && index > 0) {
                inputRefs.current[index - 1]?.focus()
              }
            }}
            className="h-14 w-12 rounded-lg border border-border bg-surface text-center text-xl font-medium text-primary outline-none transition placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
            aria-label={`OTP digit ${index + 1}`}
          />
        ))}
      </div>
    </>
  )
}
