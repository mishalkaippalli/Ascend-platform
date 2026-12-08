import { ISignupResponseDTO } from '../../../dtos/auth.dto'
import type {
  IAdminUserDetailsDTO,
  IGetAdminUsersQueryDTO,
  IGetAdminUsersResultDTO,
  IUpdateUserAccountStatusDTO,
  IUpdateUserAccountStatusResultDTO,
} from '../../../dtos/user.dto';

export interface IUserService {
  getCurrentUser(userId: string): Promise<ISignupResponseDTO>
  getAdminUsers(query: IGetAdminUsersQueryDTO): Promise<IGetAdminUsersResultDTO>;
  getAdminUserDetails(userId: string): Promise<IAdminUserDetailsDTO>;
  updateAdminUserAccountStatus(
    userId: string,
    input: IUpdateUserAccountStatusDTO,
  ): Promise<IUpdateUserAccountStatusResultDTO>;
}
