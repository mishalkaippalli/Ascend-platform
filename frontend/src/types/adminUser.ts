export interface GetAdminUsersParams {
  page: number
  limit: number
  search?: string
  accountStatus?: 'active' | 'blocked'
  sort?: 'newest' | 'oldest'
}

export interface AdminUserListItem {
  id: string
  name: string
  email: string
  emailVerified: boolean
  isActive: boolean
  createdAt: string
}

export interface AdminUserDetails extends AdminUserListItem {
  deactivatedAt: string | null
}

export interface AdminUserListResult {
  users: AdminUserListItem[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
