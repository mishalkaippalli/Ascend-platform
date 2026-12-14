export interface IUserPhotoDTO {
  photoUrl: string | null;
}

export interface IUserPhotoUploadDTO {
  buffer: Buffer;
  mimetype: string;
}

export interface IUpdateUserProfileDTO {
  name: string;
}

export interface IGetAdminUsersQueryDTO {
  page: number;
  limit: number;
  search?: string;
  accountStatus?: 'active' | 'blocked';
  sort?: 'newest' | 'oldest';
}

export interface IAdminUserListItemDTO {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface IAdminUserDetailsDTO extends IAdminUserListItemDTO {
  deactivatedAt: string | null;
}

export interface IGetAdminUsersResultDTO {
  users: IAdminUserListItemDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface IUpdateUserAccountStatusDTO {
  isActive: boolean;
}

export interface IUpdateUserAccountStatusResultDTO {
  id: string;
  isActive: boolean;
}
