import api from '../api/axios'
import type { PublisherProfile } from '../../types/publisherProfile'
import type {
  PublisherSignupDTO,
  PublisherSignupResponseDTO,
} from '../../types/auth'

type PublisherApplication = Pick<PublisherSignupDTO, 'publisherType' | 'organizationName'>

function applicationForm(application: PublisherApplication, document: File) {
  const form = new FormData()
  form.set('publisherType', application.publisherType)
  if (application.publisherType === 'organization' && application.organizationName) {
    form.set('organizationName', application.organizationName)
  }
  form.set('registrationDocument', document)
  return form
}

export async function publisherSignup(
  data: PublisherSignupDTO,
  document: File,
): Promise<PublisherSignupResponseDTO> {
  const form = applicationForm(data, document)
  form.set('name', data.name)
  form.set('email', data.email)
  form.set('password', data.password)
  const response = await api.post<{
    success: boolean
    data: PublisherSignupResponseDTO
  }>('/publishers/signup', form)

  return response.data.data
}

export async function resubmitPublisherApplication(
  application: PublisherApplication,
  document: File,
): Promise<PublisherProfile> {
  const response = await api.post<{ data: PublisherProfile }>(
    '/publishers/me/verification/resubmit',
    applicationForm(application, document),
  )
  return response.data.data
}

export async function updateProfilePhoto(file: File): Promise<PublisherProfile> {
  const form = new FormData()
  form.set('photo', file)
  const response = await api.put<{ data: PublisherProfile }>('/publishers/me/photo', form)
  return response.data.data
}

export async function removeProfilePhoto(): Promise<PublisherProfile> {
  const response = await api.delete<{ data: PublisherProfile }>('/publishers/me/photo')
  return response.data.data
}

export async function getMyProfile(): Promise<PublisherProfile> {
  const response = await api.get<{
    success: boolean
    message: string
    data: PublisherProfile
  }>('/publishers/me')

  return response.data.data
}

export async function getMyRegistrationDocument(signal?: AbortSignal) {
  const response = await api.get<Blob>('/publishers/me/registration-document', {
    signal,
    responseType: 'blob',
  })
  return { documentId: response.headers['x-document-id'], file: response.data }
}
