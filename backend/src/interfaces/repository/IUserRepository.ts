import { ClientSession, Types } from 'mongoose';

import type { IGetAdminUsersQueryDTO } from '../../dtos/user.dto';
import { IUser, UserDocument } from '../../models/user/user.model';

import { UserRole } from '../../types/auth.types';

import { IBaseRepository } from './IBaseRepository';

export type UserListRow = Pick<
  IUser,
  'name' | 'email' | 'emailVerified' | 'isActive' | 'createdAt'
> & { _id: Types.ObjectId };

export interface CreateUserData {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  emailVerified?: boolean;
}

export interface UpdateUserData {
  name?: string;
  email?: string;

  profilepic?: {
    publicId: string;
    url: string;
  };

  role?: UserRole;
  emailVerified?: boolean;
  isActive?: boolean;
  deactivatedAt?: Date | null;
}

export interface IUserRepository extends IBaseRepository<
  IUser,
  CreateUserData,
  UpdateUserData
> {
  findByEmail(
    email: string,
    includePassword?: boolean,
  ): Promise<UserDocument | null>;

  findUsersPage(
    query: IGetAdminUsersQueryDTO,
  ): Promise<{ users: UserListRow[]; total: number }>;

  updateActiveUserName(
    userId: Types.ObjectId,
    name: string,
  ): Promise<UserDocument | null>;

  updateEmailVerification(
    userId: Types.ObjectId,
    emailVerified: boolean,
  ): Promise<UserDocument | null>;

  updatePassword(
    userId: Types.ObjectId,
    password: string,
  ): Promise<UserDocument | null>;

  updateProfilePhoto(
    userId: Types.ObjectId,
    role: UserRole.USER | UserRole.PUBLISHER,
    expectedPhotoId: string | undefined,
    photo: IUser['profilepic'],
    session: ClientSession,
  ): Promise<UserDocument | null>;

  updateAccountStatus(
    userId: Types.ObjectId,
    isActive: boolean,
    deactivatedAt?: Date | null,
    expectedRole?: UserRole,
  ): Promise<UserDocument | null>;
}
