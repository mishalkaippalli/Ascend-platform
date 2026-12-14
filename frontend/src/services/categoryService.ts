import api from './api/axios'
import type { GetCategoriesResponse, PublicCategory } from '../types/category'

export async function getCategories(signal?: AbortSignal): Promise<PublicCategory[]> {
  const response = await api.get<GetCategoriesResponse>('/categories', { signal })
  return response.data.data
}
