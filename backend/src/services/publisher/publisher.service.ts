import { randomUUID } from 'node:crypto';
import mongoose, { ClientSession, Types } from 'mongoose';

import { logger } from '../../config/logger';
import {
  AUTH_MESSAGES,
  PUBLISHER_MESSAGES,
  USER_MESSAGES,
} from '../../constants/messages';
import type {
  IGetAdminPublishersQueryDTO,
  IGetAdminPublishersResultDTO,
  IPublisherAdminListDTO,
  IPublisherApplicationDTO,
  IPublisherDocumentUpload,
  IPublisherSignupDTO,
} from '../../dtos/publisher.dto';
import { BadRequestError } from '../../errors/bad-request.error';
import { ConflictError } from '../../errors/conflict.error';
import { ForbiddenError } from '../../errors/forbidden.error';
import { NotFoundError } from '../../errors/not-found.error';
import { IPublisherRepository } from '../../interfaces/repository/IPublisherRepository';
import { IUserRepository } from '../../interfaces/repository/IUserRepository';
import { IStorageCleanupTaskRepository } from '../../interfaces/repository/storage/IStorageCleanupTaskRepository';
import { IEmailService } from '../../interfaces/service/auth/IEmailService';
import { IOtpService } from '../../interfaces/service/auth/IOtpService';
import { IPasswordHasher } from '../../interfaces/service/auth/IPasswordHasher';
import { IPublisherService } from '../../interfaces/service/publisher/IPublisherService';
import { IStorageService } from '../../interfaces/service/storage/IStorageService';
import { PublisherMapper } from '../../mappers/publisher.mapper';
import { IRegistrationDocument } from '../../models/publisher/publisher.model';
import type { IUser } from '../../models/user/user.model';
import { OtpPurpose, UserRole } from '../../types/auth.types';
import {
  PublisherType,
  PublisherVerificationStatus,
} from '../../types/publisher.types';
import { StorageCleanupReason } from '../../types/storage.types';
import {
  MAX_REGISTRATION_DOCUMENT_SIZE,
  validateProfilePhoto,
  validateRegistrationDocument,
} from '../../validators/publisher.validator';

const PROFILE_PHOTO_LINK_LIFETIME_SECONDS = 600;
const UPLOAD_CLEANUP_DELAY_MS = 30 * 60 * 1000;

export class PublisherService implements IPublisherService {
  constructor(
    private readonly _userRepository: IUserRepository,
    private readonly _publisherRepository: IPublisherRepository,
    private readonly _passwordHasher: IPasswordHasher,
    private readonly _otpService: IOtpService,
    private readonly _emailService: IEmailService,
    private readonly _storageService: IStorageService,
    private readonly _cleanupRepository: IStorageCleanupTaskRepository,
  ) {}

  async signup(data: IPublisherSignupDTO, file: IPublisherDocumentUpload) {
    const email = data.email.trim().toLowerCase();
    if (await this._userRepository.findByEmail(email)) {
      throw new ConflictError(AUTH_MESSAGES.EMAIL_ALREADY_REGISTERED);
    }

    const publisherId = new Types.ObjectId();
    const { document, taskId } = await this.stageDocument(publisherId, file);
    const password = await this._passwordHasher.hash(data.password);
    const { user, publisher } = await mongoose.connection
      .transaction(async (session) => {
        const user = await this._userRepository.create(
          {
            name: data.name.trim(),
            email,
            password,
            role: UserRole.PUBLISHER,
          },
          session,
        );

        const publisher = await this._publisherRepository.create(
          {
            _id: publisherId,
            userId: user._id,
            publisherType: data.publisherType,
            ...(data.publisherType === PublisherType.ORGANIZATION &&
              data.organizationName !== undefined && {
                organizationName: data.organizationName,
              }),
            registrationDocument: document,
          },
          session,
        );

        await this.retainPublisherUpload(taskId, session);
        return { user, publisher };
      })
      .catch((error: unknown) => {
        if (error instanceof Error && 'code' in error && error.code === 11000) {
          throw new ConflictError(AUTH_MESSAGES.EMAIL_ALREADY_REGISTERED);
        }
        throw error;
      });

    let otpSent = false;
    try {
      const otp = await this._otpService.generateAndStore(
        email,
        OtpPurpose.EMAIL_VERIFICATION,
      );
      await this._emailService.sendOtp(
        email,
        otp,
        OtpPurpose.EMAIL_VERIFICATION,
      );
      otpSent = true;
    } catch {
      logger.warn(
        { publisherId: publisherId.toString() },
        'Publisher signup OTP delivery failed',
      );
    }

    return PublisherMapper.toSignupResponse(user, publisher, otpSent);
  }

  async getAdminPublishers(
    query: IGetAdminPublishersQueryDTO,
  ): Promise<IGetAdminPublishersResultDTO> {
    const { publishers, total } =
      await this._publisherRepository.findAdminPublishers(query);

    return {
      publishers: publishers.map((row) => PublisherMapper.toAdminListItem(row)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getAdminPublisherDetails(
    publisherId: string,
  ): Promise<IPublisherAdminListDTO> {
    const id = this.parseId(publisherId, PUBLISHER_MESSAGES.INVALID_ID);
    const publisher = await this._publisherRepository.findAdminPublisherById(id);

    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.APPLICATION_NOT_FOUND);
    }

    return PublisherMapper.toAdminListItem(publisher);
  }

  async findPending() {
    const publishers = await this._publisherRepository.findPending();
    return publishers
      .filter((publisher) => publisher.userId)
      .map((publisher) => PublisherMapper.toPendingListItem(publisher));
  }

  async getRegistrationDocument(publisherId: string, signal: AbortSignal) {
    const publisher = await this.findPublisher(publisherId);
    return this.readRegistrationDocument(publisher.registrationDocument, signal);
  }

  async getMyRegistrationDocument(userId: string, signal: AbortSignal) {
    const publisher = await this.findPublisherByUserId(userId);
    return this.readRegistrationDocument(publisher.registrationDocument, signal);
  }

  async approvePublisher(
    publisherId: string,
    adminId: string,
    documentId: string,
  ) {
    const publisher = await this.findPublisher(publisherId);
    const document = publisher.registrationDocument;
    if (publisher.verification.status !== PublisherVerificationStatus.PENDING) {
      throw new ConflictError(
        PUBLISHER_MESSAGES.APPLICATION_NOT_FOUND_OR_REVIEWED,
      );
    }
    if (
      !document ||
      PublisherMapper.toRegistrationDocument(document).id !== documentId ||
      !(await this.documentExists(document))
    ) {
      throw new ConflictError(
        'Review the current registration document before approving',
      );
    }

    const reviewed = await this._publisherRepository.approvePending(
      publisher._id,
      new Types.ObjectId(adminId),
      document.key,
    );
    if (!reviewed) {
      throw new ConflictError(
        PUBLISHER_MESSAGES.APPLICATION_NOT_FOUND_OR_REVIEWED,
      );
    }
    return PublisherMapper.toVerificationStatus(reviewed);
  }

  async rejectPublisher(
    publisherId: string,
    adminId: string,
    reason: string,
    documentId: string | null,
  ) {
    const publisher = await this.findPublisher(publisherId);
    const document = publisher.registrationDocument;
    const currentDocumentId = document
      ? PublisherMapper.toRegistrationDocument(document).id
      : null;
    if (documentId !== currentDocumentId) {
      throw new ConflictError(
        'The application changed. Refresh it before reviewing',
      );
    }

    const reviewed = await this._publisherRepository.rejectPending(
      publisher._id,
      new Types.ObjectId(adminId),
      reason,
      document?.key,
    );
    if (!reviewed) {
      throw new ConflictError(
        PUBLISHER_MESSAGES.APPLICATION_NOT_FOUND_OR_REVIEWED,
      );
    }
    return PublisherMapper.toVerificationStatus(reviewed);
  }

  async resubmit(
    userId: string,
    data: IPublisherApplicationDTO,
    file: IPublisherDocumentUpload,
  ) {
    const publisher = await this.findPublisherByUserId(userId);
    const status = publisher.verification.status;
    const oldDocumentKey = publisher.registrationDocument?.key;
    if (
      status !== PublisherVerificationStatus.REJECTED &&
      !(status === PublisherVerificationStatus.PENDING && !oldDocumentKey)
    ) {
      throw new ConflictError(
        'This publisher application cannot be edited right now',
      );
    }

    const { document, taskId } = await this.stageDocument(publisher._id, file);
    await mongoose.connection.transaction(async (session) => {
      const updated = await this._publisherRepository.resubmit(
        publisher._id,
        status,
        oldDocumentKey,
        data,
        document,
        session,
      );
      if (!updated) {
        throw new ConflictError(
          'The application changed. Refresh your profile and try again',
        );
      }

      await this.retainPublisherUpload(taskId, session);
      if (oldDocumentKey) {
        await this._cleanupRepository.createMany(
          [
            {
              publisherId: publisher._id,
              key: oldDocumentKey,
              reason: StorageCleanupReason.PUBLISHER_DOCUMENT_REPLACED,
            },
          ],
          session,
        );
      }
    });

    return this.getMyProfile(userId);
  }

  async setAccountStatus(publisherId: string, isActive: boolean) {
    const publisher = await this.findPublisher(publisherId);
    const user = await this._userRepository.findById(publisher.userId);
    if (!user || user.role !== UserRole.PUBLISHER) {
      throw new NotFoundError(PUBLISHER_MESSAGES.APPLICATION_NOT_FOUND);
    }
    if (user.isActive === isActive) {
      return { isActive };
    }

    const updated = await this._userRepository.updateAccountStatus(
      user._id,
      isActive,
      isActive ? null : new Date(),
    );
    if (!updated) {
      throw new NotFoundError(USER_MESSAGES.NOT_FOUND);
    }
    return { isActive: updated.isActive };
  }

  async getMyVerificationStatus(userId: string) {
    return PublisherMapper.toVerificationStatus(
      await this.findPublisherByUserId(userId),
    );
  }

  async uploadProfilePhoto(userId: string, file: IPublisherDocumentUpload) {
    const contentType = validateProfilePhoto(file);
    const { publisher, user } = await this.getProfilePhotoOwner(userId);
    const publicId = randomUUID();
    const storageKey = `${this.profilePhotoPrefix(publisher._id)}${publicId}`;
    const task = await this._cleanupRepository.create({
      publisherId: publisher._id,
      key: storageKey,
      reason: StorageCleanupReason.PUBLISHER_PHOTO_ABANDONED,
      nextAttemptAt: new Date(Date.now() + UPLOAD_CLEANUP_DELAY_MS),
    });

    await this._storageService.uploadPrivateObject(
      storageKey,
      contentType,
      file.buffer,
    );
    await this.saveProfilePhoto(
      publisher._id,
      user._id,
      user.profilepic,
      { publicId, storageKey },
      task._id,
    );
    return this.getMyProfile(userId);
  }

  async removeProfilePhoto(userId: string) {
    const { publisher, user } = await this.getProfilePhotoOwner(userId);
    await this.saveProfilePhoto(publisher._id, user._id, user.profilepic);
    return this.getMyProfile(userId);
  }

  async getMyProfile(userId: string) {
    const [user, publisher] = await Promise.all([
      this._userRepository.findById(
        this.parseId(userId, USER_MESSAGES.INVALID_ID),
      ),
      this.findPublisherByUserId(userId),
    ]);
    if (!user) {
      throw new NotFoundError(USER_MESSAGES.NOT_FOUND);
    }

    const photo = user.profilepic;
    const photoUrl = photo?.storageKey
      ? await this._storageService.generateDownloadUrl(
          photo.storageKey,
          PROFILE_PHOTO_LINK_LIFETIME_SECONDS,
        )
      : photo?.url;

    return {
      user: {
        name: user.name,
        email: user.email,
        ...(photo && photoUrl && {
          profilepic: { publicId: photo.publicId, url: photoUrl },
        }),
      },
      publisher: {
        publisherType: publisher.publisherType,
        ...(publisher.organizationName !== undefined && {
          organizationName: publisher.organizationName,
        }),
        ...(publisher.registrationDocument && {
          registrationDocument: PublisherMapper.toRegistrationDocument(
            publisher.registrationDocument,
          ),
        }),
        verification: PublisherMapper.toVerificationStatus(publisher),
        createdAt: publisher.createdAt,
        updatedAt: publisher.updatedAt,
      },
    };
  }

  private async getProfilePhotoOwner(userId: string) {
    const publisher = await this.findPublisherByUserId(userId);
    const user = await this._userRepository.findById(publisher.userId);
    if (!user || user.role !== UserRole.PUBLISHER) {
      throw new NotFoundError(USER_MESSAGES.NOT_FOUND);
    }
    if (!user.isActive) {
      throw new ForbiddenError('Your account is currently deactivated');
    }
    return { publisher, user };
  }

  private profilePhotoPrefix(publisherId: Types.ObjectId) {
    return `publishers/${publisherId.toString()}/private/profile-photo/`;
  }

  private async saveProfilePhoto(
    publisherId: Types.ObjectId,
    userId: Types.ObjectId,
    previousPhoto: IUser['profilepic'],
    newPhoto?: IUser['profilepic'],
    taskId?: Types.ObjectId,
  ) {
    await mongoose.connection.transaction(async (session) => {
      const updatedUser = await this._userRepository.updateProfilePhoto(
        userId,
        UserRole.PUBLISHER,
        previousPhoto?.publicId,
        newPhoto,
        session,
      );
      if (!updatedUser) {
        throw new ConflictError('The profile changed. Refresh and try again.');
      }

      if (taskId) {
        await this.retainPublisherUpload(taskId, session, 'photo');
      }

      const previousKey = previousPhoto?.storageKey;
      if (previousKey?.startsWith(this.profilePhotoPrefix(publisherId))) {
        await this._cleanupRepository.createMany(
          [
            {
              publisherId,
              key: previousKey,
              reason: StorageCleanupReason.PUBLISHER_PHOTO_REMOVED,
            },
          ],
          session,
        );
      }
    });
  }

  private async stageDocument(
    publisherId: Types.ObjectId,
    file: IPublisherDocumentUpload,
  ) {
    const validatedFile = validateRegistrationDocument(file);
    const document: IRegistrationDocument = {
      ...validatedFile,
      key: `publishers/${publisherId.toString()}/private/registration/${randomUUID()}`,
      uploadedAt: new Date(),
    };

    // Keep a durable cleanup task until the transaction adopts the object.
    const task = await this._cleanupRepository.create({
      publisherId,
      key: document.key,
      reason: StorageCleanupReason.PUBLISHER_DOCUMENT_ABANDONED,
      nextAttemptAt: new Date(Date.now() + UPLOAD_CLEANUP_DELAY_MS),
    });
    await this._storageService.uploadPrivateObject(
      document.key,
      document.contentType,
      file.buffer,
    );
    return { document, taskId: task._id };
  }

  private async retainPublisherUpload(
    taskId: Types.ObjectId,
    session: ClientSession,
    fileLabel = 'document',
  ) {
    if (
      !(await this._cleanupRepository.cancelStagedUpload(
        taskId,
        session,
      ))
    ) {
      throw new ConflictError(
        `The upload expired. Please upload the ${fileLabel} again`,
      );
    }
  }

  private async readRegistrationDocument(
    document: IRegistrationDocument | undefined,
    signal: AbortSignal,
  ) {
    if (
      !document ||
      !Number.isSafeInteger(document.sizeBytes) ||
      document.sizeBytes <= 0 ||
      document.sizeBytes > MAX_REGISTRATION_DOCUMENT_SIZE ||
      !['application/pdf', 'image/jpeg', 'image/png'].includes(document.contentType)
    ) {
      throw new NotFoundError('Registration document is unavailable');
    }

    const body = await this._storageService.readPrivateObject(document.key, document, signal);
    if (!body) {
      throw new NotFoundError('Registration document is unavailable');
    }

    return {
      documentId: PublisherMapper.toRegistrationDocument(document).id,
      contentType: document.contentType,
      body,
    };
  }

  private async documentExists(document: IRegistrationDocument) {
    const metadata = await this._storageService.getObjectMetadata(document.key);
    return (
      metadata?.contentLength === document.sizeBytes &&
      metadata.contentType === document.contentType
    );
  }

  private async findPublisher(publisherId: string) {
    const publisher = await this._publisherRepository.findById(
      this.parseId(publisherId, PUBLISHER_MESSAGES.INVALID_ID),
    );
    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.APPLICATION_NOT_FOUND);
    }
    return publisher;
  }

  private async findPublisherByUserId(userId: string) {
    const publisher = await this._publisherRepository.findByUserId(
      this.parseId(userId, USER_MESSAGES.INVALID_ID),
    );
    if (!publisher) {
      throw new NotFoundError(PUBLISHER_MESSAGES.APPLICATION_NOT_FOUND);
    }
    return publisher;
  }

  private parseId(id: string, message: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestError(message);
    }
    return new Types.ObjectId(id);
  }
}
