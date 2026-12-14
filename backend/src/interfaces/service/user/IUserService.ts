import type { ISignupResponseDTO } from '../../../dtos/auth.dto';
import type {
  IUserPhotoDTO,
  IUserPhotoUploadDTO,
  IAdminUserDetailsDTO,
  IGetAdminUsersQueryDTO,
  IGetAdminUsersResultDTO,
  IUpdateUserProfileDTO,
  IUpdateUserAccountStatusDTO,
  IUpdateUserAccountStatusResultDTO,
} from '../../../dtos/user.dto';

export interface IUserService {
  getCurrentUser(userId: string): Promise<ISignupResponseDTO>;
  updateUserProfile(
    userId: string,
    input: IUpdateUserProfileDTO,
  ): Promise<ISignupResponseDTO>;
  getUserPhoto(userId: string): Promise<IUserPhotoDTO>;
  uploadUserPhoto(
    userId: string,
    file: IUserPhotoUploadDTO,
  ): Promise<IUserPhotoDTO>;
  getAdminUsers(
    query: IGetAdminUsersQueryDTO,
  ): Promise<IGetAdminUsersResultDTO>;
  getAdminUserDetails(userId: string): Promise<IAdminUserDetailsDTO>;
  updateAdminUserAccountStatus(
    userId: string,
    input: IUpdateUserAccountStatusDTO,
  ): Promise<IUpdateUserAccountStatusResultDTO>;
}
