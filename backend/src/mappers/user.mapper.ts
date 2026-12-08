import { ISignupResponseDTO } from '../dtos/auth.dto';
import type {
  IAdminUserDetailsDTO,
  IAdminUserListItemDTO,
} from '../dtos/user.dto';
import type { UserListRow } from '../interfaces/repository/IUserRepository';

import { UserDocument } from '../models/user/user.model';

export class UserMapper {
  static toSignupResponse(user: UserDocument): ISignupResponseDTO {                      //static means the method belongs to the class itself, rather than to an object/instance created from that class.
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
    };
  }

  static toAdminListItem(user: UserListRow): IAdminUserListItemDTO {
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
    };
  }

  static toAdminUserDetails(user: UserDocument): IAdminUserDetailsDTO {
    return {
      ...UserMapper.toAdminListItem(user),
      deactivatedAt: user.isActive
        ? null
        : (user.deactivatedAt?.toISOString() ?? null),
    };
  }
}
