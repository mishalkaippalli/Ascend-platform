import {
  IPublisherAdminListDTO,
  IPendingPublisherDTO,
  IPublisherRegistrationDocumentDTO,
  IPublisherSignupResponseDTO,
  IPublisherVerificationStatusDTO,
} from '../dtos/publisher.dto';

import { UserDocument } from '../models/user/user.model';
import {
  IPublisher,
  IRegistrationDocument,
  PopulatedPublisherDocument,
  PublisherAdminRow,
  PublisherDocument,
} from '../models/publisher/publisher.model';

export class PublisherMapper {
  static toSignupResponse(
    user: UserDocument,
    publisher: PublisherDocument,
    otpSent: boolean,
  ): IPublisherSignupResponseDTO {
    return {
      userId: user._id.toString(),
      publisherId: publisher._id.toString(),
      name: user.name,
      email: user.email,
      publisherType: publisher.publisherType,
      ...(publisher.organizationName !== undefined && {
        organizationName: publisher.organizationName,
      }),
      verificationStatus: publisher.verification.status,
      emailVerified: user.emailVerified,
      otpSent,
    };
  }

  static toRegistrationDocument(
    document: IRegistrationDocument,
  ): IPublisherRegistrationDocumentDTO {
    return {
      id: document.key.slice(document.key.lastIndexOf('/') + 1),
      originalFilename: document.originalFilename,
      contentType: document.contentType,
      sizeBytes: document.sizeBytes,
      uploadedAt: document.uploadedAt,
    };
  }

  static toVerificationStatus({
    verification,
  }: Pick<IPublisher, 'verification'>): IPublisherVerificationStatusDTO {
    return {
      status: verification.status,
      ...(verification.reason !== undefined && { reason: verification.reason }),
      ...(verification.reviewedAt !== undefined && {
        reviewedAt: verification.reviewedAt,
      }),
    };
  }

  static toAdminListItem(
    publisher: PublisherAdminRow,
  ): IPublisherAdminListDTO {
    const user = publisher.userId;
    return {
      id: publisher._id.toString(),
      publisherType: publisher.publisherType,
      ...(publisher.organizationName !== undefined && {
        organizationName: publisher.organizationName,
      }),
      ...(publisher.registrationDocument && {
        registrationDocument: this.toRegistrationDocument(
          publisher.registrationDocument,
        ),
      }),
      verification: this.toVerificationStatus(publisher),
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
      createdAt: publisher.createdAt,
    };
  }

  static toPendingListItem(
    publisher: PopulatedPublisherDocument,
  ): IPendingPublisherDTO {
    const { id, user, verification, ...details } =
      this.toAdminListItem(publisher);
    const { id: userId, ...userDetails } = user;
    return {
      ...details,
      _id: id,
      userId: { _id: userId, ...userDetails },
      verification: {
        ...verification,
        ...(publisher.verification.reviewedBy && {
          reviewedBy: publisher.verification.reviewedBy.toString(),
        }),
      },
      updatedAt: publisher.updatedAt,
    };
  }
}
