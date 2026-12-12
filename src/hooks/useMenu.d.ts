import type { MenuData } from '../services/sheetsService'
export function useMenu(): { data: MenuData | null; error: string | null; isLoading: boolean }
