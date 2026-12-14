import { ClientSession, Types } from 'mongoose';

import type { IGetAdminUsersQueryDTO } from '../dtos/user.dto';
import type {
  CreateUserData,
  IUserRepository,
  UpdateUserData,
  UserListRow,
} from '../interfaces/repository/IUserRepository';

import { IUser, User } from '../models/user/user.model';
import { UserRole } from '../types/auth.types';

import { BaseRepository } from './base.repository';                                                   /**
 * Passes User-specific types to the generic BaseRepository template:
 * - IUser: Shape of a saved User document in MongoDB (includes _id, timestamps).
 * - CreateUserData: Fields required to create a new user (omits system fields).
 * - UpdateUserData: Allowed fields for updating a user (all fields optional).
 */

export class UserRepository
  extends BaseRepository<IUser, CreateUserData, UpdateUserData>
  implements IUserRepository
{
  constructor() {
    super(User);
  }

  async findByEmail(email: string, includePassword = false) {
    const query = this._model.findOne({ email });

    if (includePassword) {
      query.select('+password');
    }

    return query.exec();
  }

  async findUsersPage(query: IGetAdminUsersQueryDTO) {
    const search = query.search
      ? new RegExp(query.search.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'), 'i')
      : undefined;
    const filter = {
      role: UserRole.USER,
      ...(query.accountStatus && {
        isActive: query.accountStatus === 'active',
      }),
      ...(search && {
        $or: [{ name: search }, { email: search }],
      }),
    };
    const direction = query.sort === 'oldest' ? 1 : -1;
    const skip = Math.min(
      (query.page - 1) * query.limit,
      Number.MAX_SAFE_INTEGER,
    );

    const [users, total] = await Promise.all([
      this._model
        .find(filter)
        .select('_id name email emailVerified isActive createdAt')
        .sort({ createdAt: direction, _id: direction })
        .skip(skip)
        .limit(query.limit)
        .lean<UserListRow[]>()
        .exec(),
      this._model.countDocuments(filter).exec(),
    ]);

    return { users, total };
  }

  async updateActiveUserName(userId: Types.ObjectId, name: string) {
    return this._model
      .findOneAndUpdate(
        { _id: userId, role: UserRole.USER, isActive: true },
        { $set: { name } },
        { returnDocument: 'after', runValidators: true },
      )
      .exec();
  }

  async updateEmailVerification(
    userId: Types.ObjectId,
    emailVerified: boolean,
  ) {
    return this._model
      .findByIdAndUpdate(
        userId,
        { emailVerified },
        {
          new: true,
          runValidators: true,
        },
      )
      .exec();
  }

  async updatePassword(userId: Types.ObjectId, password: string) {
    return this._model
      .findByIdAndUpdate(
        userId,
        { password },
        {
          new: true,
          runValidators: true,
        },
      )
      .exec();
  }

  async updateProfilePhoto(
    userId: Types.ObjectId,
    role: UserRole.USER | UserRole.PUBLISHER,
    expectedPhotoId: string | undefined,
    photo: IUser['profilepic'],
    session: ClientSession,
  ) {
    return this._model
      .findOneAndUpdate(
        {
          _id: userId,
          role,
          isActive: true,
          'profilepic.publicId': expectedPhotoId ?? { $exists: false },
        },
        photo ? { $set: { profilepic: photo } } : { $unset: { profilepic: 1 } },
        { session, returnDocument: 'after', runValidators: true },
      )
      .exec();
  }

  async updateAccountStatus(
    userId: Types.ObjectId,
    isActive: boolean,
    deactivatedAt: Date | null = null,
    expectedRole?: UserRole,
  ) {
    const filter = {
      _id: userId,
      ...(expectedRole !== undefined && { role: expectedRole }),
    };

    return this._model
      .findOneAndUpdate(
        filter,
        {
          isActive,
          deactivatedAt,
        },
        {
          returnDocument: 'after',
          runValidators: true,
        },
      )
      .exec();
  }
}
