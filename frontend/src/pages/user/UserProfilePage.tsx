import { isAxiosError } from 'axios'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import useAuth from '../../hooks/useAuth'
import { accountNameSchema } from '../../schemas/authSchema'
import { getUserPhoto, updateUserProfile, uploadUserPhoto } from '../../services/user/userService'

const MAX_PHOTO_SIZE = 5 * 1024 * 1024

function UserProfilePage() {
  const { user, updateCurrentUser } = useAuth()
  const [draftName, setDraftName] = useState<string | null>(null)
  const [nameError, setNameError] = useState('')
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [photoUrl, setPhotoUrl] = useState<string>()
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null)
  const [photoError, setPhotoError] = useState('')
  const [photoStatus, setPhotoStatus] = useState<'idle' | 'uploading' | 'saved'>('idle')
  const photoInput = useRef<HTMLInputElement>(null)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()

    void getUserPhoto(controller.signal)
      .then(({ photoUrl }) => {
        if (!controller.signal.aborted) {
          setPhotoUrl((current) => current ?? photoUrl ?? undefined)
        }
      })
      .catch(() => {
        // The profile can still be viewed with its initials fallback.
      })

    return () => controller.abort()
  }, [userId])

  if (!user) return null
  const isSaving = saveStatus === 'saving' || photoStatus === 'uploading'

  function startEditing(name: string) {
    setDraftName(name)
    setNameError('')
    setSaveStatus('idle')
  }

  function cancelEditing() {
    setDraftName(null)
    setNameError('')
    setSaveStatus('idle')
    setSelectedPhoto(null)
    setPhotoError('')
    setPhotoStatus('idle')
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (draftName === null || isSaving) return

    const parsed = accountNameSchema.safeParse(draftName)
    if (!parsed.success) {
      setNameError(parsed.error.issues[0].message)
      return
    }

    setNameError('')
    setSaveStatus('saving')
    try {
      const profile = await updateUserProfile(parsed.data)
      updateCurrentUser(profile)
      setDraftName(null)
      setSaveStatus('saved')
    } catch {
      setSaveStatus('error')
    }
  }

  async function savePhoto() {
    if (!selectedPhoto || isSaving) return
    setPhotoStatus('uploading')
    setPhotoError('')
    try {
      const { photoUrl } = await uploadUserPhoto(selectedPhoto)
      setPhotoUrl(photoUrl ?? undefined)
      setSelectedPhoto(null)
      if (photoInput.current) photoInput.current.value = ''
      setPhotoStatus('saved')
    } catch (error) {
      const message = isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message
        : undefined
      setPhotoError(message || 'Couldn’t upload your photo. Try again.')
      setPhotoStatus('idle')
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="font-serif text-4xl text-primary">My profile</h1>
      <div className="mt-6 space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-6">
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={`${user.name}’s profile photo`}
            onError={() => setPhotoUrl(undefined)}
            className="size-20 rounded-full border border-border object-cover"
          />
        ) : (
          <div aria-hidden="true" className="grid size-20 place-items-center rounded-full border border-border bg-background font-serif text-3xl">
            {user.name.trim().charAt(0).toUpperCase()}
          </div>
        )}
        <dl className="space-y-5">
          {draftName === null && (
            <div>
              <dt className="text-sm font-medium text-primary">Display name</dt>
              <dd className="mt-1 break-words text-secondary">{user.name}</dd>
            </div>
          )}
          <div>
            <dt className="text-sm font-medium text-primary">Account email</dt>
            <dd className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-secondary">
              <span className="break-all">{user.email}</span>
              <span className="rounded-full border border-border px-2 py-0.5 text-xs">
                {user.emailVerified ? 'Verified' : 'Unverified'}
              </span>
            </dd>
          </div>
        </dl>
        {draftName === null ? (
          <button
            type="button"
            onClick={() => startEditing(user.name)}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background focus-visible:ring-2 focus-visible:ring-accent"
          >
            Edit profile
          </button>
        ) : (
          <>
            <div className="space-y-2">
              <label htmlFor="profile-photo" className="block text-sm font-medium text-primary">
                Profile photo
              </label>
              <p id="profile-photo-help" className="text-sm text-secondary">JPEG or PNG, up to 5 MB.</p>
              <input
                id="profile-photo"
                ref={photoInput}
                type="file"
                accept="image/jpeg,image/png"
                aria-describedby="profile-photo-help"
                disabled={isSaving}
                className="block w-full text-sm text-primary file:mr-3 file:rounded-lg file:border file:border-border file:bg-background file:px-3 file:py-2 file:text-primary"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null
                  if (file && file.size > MAX_PHOTO_SIZE) {
                    event.target.value = ''
                    setSelectedPhoto(null)
                    setPhotoError('Profile photo must be 5 MB or smaller.')
                    return
                  }
                  setSelectedPhoto(file)
                  setPhotoError('')
                  setPhotoStatus('idle')
                }}
              />
              <button
                type="button"
                disabled={!selectedPhoto || isSaving}
                onClick={() => void savePhoto()}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
              >
                {photoStatus === 'uploading' ? 'Uploading…' : 'Upload photo'}
              </button>
              {photoStatus === 'saved' && <p role="status" className="text-sm text-secondary">Photo uploaded.</p>}
              {photoError && <p role="alert" className="text-sm text-error">{photoError}</p>}
            </div>
            <form onSubmit={saveProfile} className="space-y-4">
              <div>
                <label htmlFor="profile-name" className="text-sm font-medium text-primary">
                  Display name
                </label>
                <input
                  id="profile-name"
                  autoFocus
                  autoComplete="name"
                  className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-primary focus-visible:ring-2 focus-visible:ring-accent"
                  value={draftName}
                  maxLength={50}
                  disabled={isSaving}
                  aria-invalid={Boolean(nameError)}
                  aria-describedby={nameError ? 'profile-name-error' : undefined}
                  onChange={(event) => {
                    setDraftName(event.target.value)
                    setNameError('')
                    setSaveStatus('idle')
                  }}
                />
                {nameError && (
                  <p id="profile-name-error" role="alert" className="mt-2 text-sm text-error">
                    {nameError}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={isSaving || draftName.trim() === user.name}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-background hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
                >
                  {saveStatus === 'saving' ? 'Saving…' : 'Save changes'}
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={cancelEditing}
                  className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
              {saveStatus === 'error' && (
                <p role="alert" className="text-sm text-error">Couldn’t save your profile. Try again.</p>
              )}
            </form>
          </>
        )}
        {saveStatus === 'saved' && (
          <p role="status" className="text-sm text-secondary">Profile saved.</p>
        )}
      </div>
    </div>
  )
}

export default UserProfilePage
