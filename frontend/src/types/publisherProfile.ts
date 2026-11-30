import type { PublisherRegistrationDocument, PublisherType } from './publisherVerification'

export type PublisherVerificationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'

export interface PublisherVerification {
  status: PublisherVerificationStatus
  reason?: string
  reviewedAt?: string
}

export interface PublisherProfileUser {
  name: string
  email: string
  profilepic?: {
    publicId: string
    url: string
  }
}

export interface PublisherProfileDetails {
  publisherType: PublisherType
  organizationName?: string
  registrationDocument?: PublisherRegistrationDocument
  verification: PublisherVerification
  createdAt: string
  updatedAt: string
}

export interface PublisherProfile {
  user: PublisherProfileUser
  publisher: PublisherProfileDetails
}
