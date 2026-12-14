import api from '../api/axios'

export interface CurrentUser {
  id: string
  name: string
  email: string
  role: string
  emailVerified: boolean
}

interface UserPhoto {
  photoUrl: string | null
}

export async function getCurrentUser(): Promise<CurrentUser> {
  const response = await api.get<{ success: boolean; data: CurrentUser }>(
    '/users/me',
  )

  return response.data.data
}

export async function updateUserProfile(name: string): Promise<CurrentUser> {
  const response = await api.patch<{ success: boolean; data: CurrentUser }>(
    '/users/me',
    { name },
  )
  return response.data.data
}

export async function getUserPhoto(signal: AbortSignal): Promise<UserPhoto> {
  const response = await api.get<{ success: boolean; data: UserPhoto }>(
    '/users/me/photo',
    { signal },
  )
  return response.data.data
}

export async function uploadUserPhoto(file: File): Promise<UserPhoto> {
  const form = new FormData()
  form.append('photo', file)
  const response = await api.post<{ success: boolean; data: UserPhoto }>(
    '/users/me/photo',
    form,
  )
  return response.data.data
}
