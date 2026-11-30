import {
  PublisherType,
  PublisherVerificationStatus,
} from '../types/publisher.types';

export interface IPublisherApplicationDTO {
  publisherType: PublisherType;
  organizationName?: string;
}

export interface IPublisherSignupDTO extends IPublisherApplicationDTO {
  name: string;
  email: string;
  password: string;
}

export interface IPublisherDocumentUpload {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
}

export interface IPublisherRegistrationDocumentDTO {
  id: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: Date;
}

export interface IPublisherSignupResponseDTO {
  userId: string;
  publisherId: string;
  name: string;
  email: string;
  publisherType: PublisherType;
  organizationName?: string;
  verificationStatus: PublisherVerificationStatus;
  emailVerified: boolean;
  otpSent: boolean;
}

export interface IPublisherVerificationStatusDTO {
  status: PublisherVerificationStatus;
  reason?: string;
  reviewedAt?: Date;
}

export interface IPublisherProfileDTO {
  user: {
    name: string;
    email: string;
    profilepic?: {
      publicId: string;
      url: string;
    };
  };

  publisher: {
    publisherType: PublisherType;
    organizationName?: string;
    registrationDocument?: IPublisherRegistrationDocumentDTO;
    verification: IPublisherVerificationStatusDTO;
    createdAt: Date;
    updatedAt: Date;
  };
}

export interface IPublisherAdminListDTO {
  id: string;
  publisherType: PublisherType;
  organizationName?: string;
  registrationDocument?: IPublisherRegistrationDocumentDTO;

  verification: {
    status: PublisherVerificationStatus;
    reason?: string;
    reviewedAt?: Date;
  };

  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    isActive: boolean;
    createdAt: Date;
  };

  createdAt: Date;
}

export interface IGetAdminPublishersQueryDTO {
  page: number;
  limit: number;
  search?: string;
  verificationStatus?: PublisherVerificationStatus;
  accountStatus?: 'active' | 'blocked';
  publisherType?: PublisherType;
}

export interface IGetAdminPublishersResultDTO {
  publishers: IPublisherAdminListDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface IPendingPublisherDTO extends Omit<IPublisherAdminListDTO, 'id' | 'user' | 'verification'> {
  _id: string;
  userId: Omit<IPublisherAdminListDTO['user'], 'id'> & { _id: string };
  verification: IPublisherVerificationStatusDTO & { reviewedBy?: string };
  updatedAt: Date;
}
