import axiosClient from './axiosClient';

/**
 * Admin "מחירי המומחה" (backend: /api/admin/expert-prices, 9.12). The price ranges "שאל את המומחה" compares quote lines
 * with. The nightly web search adds ranges as "pending"; only "approved" ones reach the expert.
 */

export type PriceStatus = 'pending' | 'approved' | 'rejected';

export interface PriceSource {
  name: string;
  url: string;
  low: number;
  high: number;
}

export interface PriceRange {
  id: number;
  label: string;
  low: number;
  high: number;
  unit: string | null;
  source: string;
  asOf: string;
  status: PriceStatus;
  origin: 'admin' | 'nightly' | 'quote' | 'upload';
  sourcesCount: number;
  note: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  createdAt: string;
  sources: PriceSource[] | null;
}

export interface PriceRangeInput {
  label: string;
  low: number;
  high: number;
  unit: string | null;
  source: string;
  asOf: string;
}

export interface PriceSearchLog {
  id: number;
  label: string;
  workKey: string;
  result: 'approved' | 'pending' | 'nothing' | 'error';
  rangeId: number | null;
  webSearches: number;
  detail: string | null;
  createdAt: string;
}

export interface PriceCandidate {
  workKey: string;
  label: string;
  unit: string | null;
  seen: number;
  examples: string[];
}

export interface SearchesState {
  last: PriceSearchLog[];
  webSearchesThisMonth: number;
}

export interface SearchResult {
  result: 'approved' | 'pending' | 'nothing' | 'error';
  rangeId: number | null;
  webSearches: number;
  detail: string | null;
}

const base = '/api/admin/expert-prices';

export const expertPricesApi = {
  list: (status: PriceStatus | 'all') => axiosClient.get<PriceRange[]>(base, { params: { status } }),
  add: (body: PriceRangeInput) => axiosClient.post<PriceRange>(base, body),
  edit: (id: number, body: PriceRangeInput) => axiosClient.put<PriceRange>(`${base}/${id}`, body),
  approve: (id: number) => axiosClient.post(`${base}/${id}/approve`),
  reject: (id: number) => axiosClient.post(`${base}/${id}/reject`),
  remove: (id: number) => axiosClient.delete(`${base}/${id}`),
  searches: () => axiosClient.get<SearchesState>(`${base}/searches`),
  searchNow: (label: string, unit?: string) => axiosClient.post<SearchResult>(`${base}/search`, { label, unit: unit || null }),
  blockedSites: () => axiosClient.get<{ sites: string[] }>(`${base}/blocked-sites`),
  setBlockedSites: (sites: string) => axiosClient.put<{ sites: string[] }>(`${base}/blocked-sites`, { sites }),
};
