import { Eye, EyeOff } from 'lucide-react'
import { useState, type ComponentProps } from 'react'

interface PasswordFieldProps extends Omit<ComponentProps<'input'>, 'id' | 'type' | 'aria-describedby' | 'aria-invalid'> {
  id: string
  label: string
  error?: string
  requiredMarker?: boolean
}

export default function PasswordField({
  id,
  label,
  error,
  requiredMarker,
  ...inputProps
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const errorId = error ? `${id}-error` : undefined
  const Icon = visible ? EyeOff : Eye

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-primary">
        {label}{requiredMarker && ' *'}
      </label>

      <div className="relative">
        <input
          {...inputProps}
          id={id}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          className="absolute inset-y-0 right-3 flex items-center text-muted transition hover:text-primary"
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          aria-controls={id}
        >
          <Icon aria-hidden="true" size={19} />
        </button>
      </div>

      {error && <p id={errorId} className="mt-2 text-sm text-error">{error}</p>}
    </div>
  )
}
