import api from '../api/axios'
import type { ApiResponse } from '../../types/auth'
import type {
  AdminUserDetails,
  AdminUserListItem,
  AdminUserListResult,
  GetAdminUsersParams,
} from '../../types/adminUser'

export async function getAdminUsers(
  params: GetAdminUsersParams,
  signal?: AbortSignal,
): Promise<AdminUserListResult> {
  const response = await api.get<ApiResponse<AdminUserListResult>>(
    '/admin/users',
    { params, signal },
  )

  return response.data.data
}

export async function getAdminUserDetails(
  userId: string,
  signal?: AbortSignal,
): Promise<AdminUserDetails> {
  const response = await api.get<ApiResponse<AdminUserDetails>>(
    `/admin/users/${encodeURIComponent(userId)}`,
    { signal },
  )

  return response.data.data
}

export async function updateAdminUserAccountStatus(
  userId: string,
  isActive: boolean,
): Promise<Pick<AdminUserListItem, 'id' | 'isActive'>> {
  const response = await api.patch<
    ApiResponse<Pick<AdminUserListItem, 'id' | 'isActive'>>
  >(`/admin/users/${encodeURIComponent(userId)}/account-status`, { isActive })

  return response.data.data
}
