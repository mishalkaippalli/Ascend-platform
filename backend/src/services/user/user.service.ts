import { USER_MESSAGES } from '../../constants/messages';
import { Types } from 'mongoose'

import { ISignupResponseDTO } from '../../dtos/auth.dto'
import type {
  IAdminUserDetailsDTO,
  IGetAdminUsersQueryDTO,
  IGetAdminUsersResultDTO,
  IUpdateUserAccountStatusDTO,
  IUpdateUserAccountStatusResultDTO,
} from '../../dtos/user.dto';
import { IUserRepository } from '../../interfaces/repository/IUserRepository'
import { IUserService } from '../../interfaces/service/user/IUserService'
import { UserMapper } from '../../mappers/user.mapper'
import { BadRequestError } from '../../errors/bad-request.error';
import { NotFoundError } from '../../errors/not-found.error'
import { UserRole } from '../../types/auth.types';

export class UserService implements IUserService {
  constructor(
    private readonly _userRepository: IUserRepository,
  ) {}

  async getCurrentUser(userId: string): Promise<ISignupResponseDTO> {
    const user = await this._userRepository.findById(
      new Types.ObjectId(userId),
    )

    if (!user) {
      throw new NotFoundError(USER_MESSAGES.NOT_FOUND)
    }

    return UserMapper.toSignupResponse(user)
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

    const user = await this._userRepository.findById(new Types.ObjectId(userId));
    if (!user || user.role !== UserRole.USER) {
      throw new NotFoundError(USER_MESSAGES.NOT_FOUND);
    }

    return user;
  }
}
