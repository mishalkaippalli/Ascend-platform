
import type {
  PublisherType,
  PublisherRegistrationDocument,
  PublisherVerificationStatus,
} from './publisherVerification'

// Publisher information returned in the admin listing.
export interface PublisherAdminListItem {
  id: string
  publisherType: PublisherType
  organizationName?: string
  registrationDocument?: PublisherRegistrationDocument

  verification: {
    status: PublisherVerificationStatus
    reason?: string
    reviewedAt?: string
  }

  user: {
    id: string
    name: string
    email: string
    emailVerified: boolean
    isActive: boolean
    createdAt: string
  }

  createdAt: string
}

export type PublisherAccountStatus = 'active' | 'blocked'

export interface GetAdminPublishersParams {
  page: number
  limit: number
  search?: string
  verificationStatus?: PublisherVerificationStatus
  accountStatus?: PublisherAccountStatus
  publisherType?: PublisherType
}

export interface PublisherAdminListResult {
  publishers: PublisherAdminListItem[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
