import api from '../api/axios'

import type { ApiResponse } from '../../types/publisherVerification'
import type {
  PendingPublisher,
  RejectPublisherDTO,
} from '../../types/publisherVerification'
import type {
  GetAdminPublishersParams,
  PublisherAdminListItem,
  PublisherAdminListResult,
} from '../../types/publisher'

export async function getAdminPublishers(
  params: GetAdminPublishersParams,
  signal?: AbortSignal,
): Promise<PublisherAdminListResult> {
  const response = await api.get<ApiResponse<PublisherAdminListResult>>(
    '/admin/publishers',
    { params, signal },
  )

  return response.data.data
}

export async function getAdminPublisherDetails(
  publisherId: string,
  signal?: AbortSignal,
): Promise<PublisherAdminListItem> {
  const response = await api.get<ApiResponse<PublisherAdminListItem>>(
    `/admin/publishers/${encodeURIComponent(publisherId)}`,
    { signal },
  )

  return response.data.data
}

// Retrieve publishers awaiting admin review.
export async function getPendingPublishers(): Promise<PendingPublisher[]> {
  const response = await api.get<ApiResponse<PendingPublisher[]>>(
    '/admin/publishers/pending',
  )

  return response.data.data
}

// Approve a publisher application.
export async function approvePublisher(publisherId: string, documentId: string) {
  const response = await api.patch(
    `/admin/publishers/${publisherId}/approve`,
    { documentId, documentReviewed: true },
  )

  return response.data
}

export async function getPublisherRegistrationDocument(
  publisherId: string,
  signal?: AbortSignal,
) {
  const response = await api.get<Blob>(
    `/admin/publishers/${publisherId}/registration-document`,
    { signal, responseType: 'blob' },
  )
  return { documentId: response.headers['x-document-id'], file: response.data }
}

export async function setPublisherAccountStatus(publisherId: string, isActive: boolean) {
  const response = await api.patch<ApiResponse<{ isActive: boolean }>>(
    `/admin/publishers/${publisherId}/account-status`,
    { isActive },
  )
  return response.data.data
}

// Reject a publisher application with a reason.
export async function rejectPublisher(
  publisherId: string,
  payload: RejectPublisherDTO,
) {
  const response = await api.patch(
    `/admin/publishers/${publisherId}/reject`,
    payload,
  )

  return response.data
}
