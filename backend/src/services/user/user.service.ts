import { USER_MESSAGES } from '../../constants/messages';
import { randomUUID } from 'node:crypto';
import mongoose, { Types } from 'mongoose';

import type { ISignupResponseDTO } from '../../dtos/auth.dto';
import type {
  IAdminUserDetailsDTO,
  IUserPhotoDTO,
  IGetAdminUsersQueryDTO,
  IGetAdminUsersResultDTO,
  IUpdateUserProfileDTO,
  IUpdateUserAccountStatusDTO,
  IUpdateUserAccountStatusResultDTO,
  IUserPhotoUploadDTO,
} from '../../dtos/user.dto';
import { IUserRepository } from '../../interfaces/repository/IUserRepository';
import { IUserService } from '../../interfaces/service/user/IUserService';
import { UserMapper } from '../../mappers/user.mapper';
import { BadRequestError } from '../../errors/bad-request.error';
import { NotFoundError } from '../../errors/not-found.error';
import { ConflictError } from '../../errors/conflict.error';
import type { IStorageCleanupTaskRepository } from '../../interfaces/repository/storage/IStorageCleanupTaskRepository';
import type { IStorageService } from '../../interfaces/service/storage/IStorageService';
import { UserRole } from '../../types/auth.types';
import { StorageCleanupReason } from '../../types/storage.types';
import { validateProfilePhoto } from '../../validators/publisher.validator';

const PHOTO_LINK_LIFETIME_SECONDS = 600;
const PHOTO_CLEANUP_DELAY_MS = 30 * 60 * 1000;

export class UserService implements IUserService {
  constructor(
    private readonly _userRepository: IUserRepository,
    private readonly _storageService: IStorageService,
    private readonly _cleanupRepository: IStorageCleanupTaskRepository,
  ) {}

  async getCurrentUser(userId: string): Promise<ISignupResponseDTO> {
    const user = await this._userRepository.findById(
      new Types.ObjectId(userId),
    );

    if (!user) {
      throw new NotFoundError(USER_MESSAGES.NOT_FOUND);
    }

    return UserMapper.toSignupResponse(user);
  }

  async updateUserProfile(
    userId: string,
    input: IUpdateUserProfileDTO,
  ): Promise<ISignupResponseDTO> {
    const user = await this._userRepository.updateActiveUserName(
      new Types.ObjectId(userId),
      input.name,
    );

    if (!user) {
      throw new NotFoundError(USER_MESSAGES.NOT_FOUND);
    }

    return UserMapper.toSignupResponse(user);
  }

  async getUserPhoto(userId: string): Promise<IUserPhotoDTO> {
    const user = await this.findActiveProfileUser(userId);
    const key = user.profilepic?.storageKey;
    const photoUrl = key?.startsWith(this.photoPrefix(user._id))
      ? await this._storageService.generateDownloadUrl(
          key,
          PHOTO_LINK_LIFETIME_SECONDS,
        )
      : null;
    return { photoUrl };
  }

  async uploadUserPhoto(
    userId: string,
    file: IUserPhotoUploadDTO,
  ): Promise<IUserPhotoDTO> {
    const contentType = validateProfilePhoto(file);
    const user = await this.findActiveProfileUser(userId);

    const prefix = this.photoPrefix(user._id);
    const publicId = randomUUID();
    const storageKey = prefix + publicId;
    const previousKey = user.profilepic?.storageKey;
    const task = await this._cleanupRepository.create({
      userId: user._id,
      key: storageKey,
      reason: StorageCleanupReason.USER_PHOTO_ABANDONED,
      nextAttemptAt: new Date(Date.now() + PHOTO_CLEANUP_DELAY_MS),
    });

    await this._storageService.uploadPrivateObject(
      storageKey,
      contentType,
      file.buffer,
    );
    const photoUrl = await this._storageService.generateDownloadUrl(
      storageKey,
      PHOTO_LINK_LIFETIME_SECONDS,
    );

    await mongoose.connection.transaction(async (session) => {
      const updated = await this._userRepository.updateProfilePhoto(
        user._id,
        UserRole.USER,
        user.profilepic?.publicId,
        { publicId, storageKey },
        session,
      );
      if (!updated) {
        throw new ConflictError('The profile changed. Refresh and try again.');
      }
      if (
        !(await this._cleanupRepository.cancelStagedUpload(task._id, session))
      ) {
        throw new ConflictError(
          'The upload expired. Please upload the photo again.',
        );
      }
      if (previousKey?.startsWith(prefix)) {
        await this._cleanupRepository.createMany(
          [
            {
              userId: user._id,
              key: previousKey,
              reason: StorageCleanupReason.USER_PHOTO_REPLACED,
            },
          ],
          session,
        );
      }
    });

    return { photoUrl };
  }

  private photoPrefix(userId: Types.ObjectId): string {
    return `users/${userId.toString()}/private/profile-photo/`;
  }

  private async findActiveProfileUser(userId: string) {
    const user = await this._userRepository.findById(
      new Types.ObjectId(userId),
    );
    if (!user || user.role !== UserRole.USER || !user.isActive) {
      throw new NotFoundError(USER_MESSAGES.NOT_FOUND);
    }
    return user;
  }

  async getAdminUsers(
    query: IGetAdminUsersQueryDTO,
  ): Promise<IGetAdminUsersResultDTO> {
    const { users, total } = await this._userRepository.findUsersPage(query);

    return {
      users: users.map(UserMapper.toAdminListItem),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getAdminUserDetails(userId: string): Promise<IAdminUserDetailsDTO> {
    const user = await this.findUserForAdmin(userId);
    return UserMapper.toAdminUserDetails(user);
  }

  async updateAdminUserAccountStatus(
    userId: string,
    input: IUpdateUserAccountStatusDTO,
  ): Promise<IUpdateUserAccountStatusResultDTO> {
    const user = await this.findUserForAdmin(userId);

    const saved =
      user.isActive === input.isActive
        ? user
        : await this._userRepository.updateAccountStatus(
            user._id,
            input.isActive,
            input.isActive ? null : new Date(),
            UserRole.USER,
          );

    if (!saved) {
      throw new NotFoundError(USER_MESSAGES.NOT_FOUND);
    }

    return { id: saved._id.toString(), isActive: saved.isActive };
  }

  private async findUserForAdmin(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestError(USER_MESSAGES.INVALID_ID);
    }

    const user = await this._userRepository.findById(
      new Types.ObjectId(userId),
    );
    if (!user || user.role !== UserRole.USER) {
      throw new NotFoundError(USER_MESSAGES.NOT_FOUND);
    }

    return user;
  }
}
