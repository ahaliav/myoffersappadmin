import axiosClient from './axiosClient';

/**
 * Admin "מפות Google" API (backend: /api/admin/google-maps). The server's Google Maps key (travel time, the Google
 * business card) can be sent (saveApiKey), but only its last 4 characters ever come back.
 */

export interface GoogleMapsKeyState {
  /** Where the key in use comes from: saved here ("database"), server config, server environment, or none. */
  source: 'database' | 'config' | 'environment' | 'none';
  savedKeyExists: boolean;
  /** False when a key was saved but the server can't decrypt it anymore (enter it again). */
  savedKeyReadable: boolean;
  savedLast4: string | null;
  savedAt: string | null;
  savedBy: string | null;
  /** The server itself has a key (.env): deleting the saved key falls back to it. */
  serverHasKey: boolean;
}

export interface GoogleMapsTestResult {
  ok: boolean;
  minutes: number | null;
  message: string;
}

const base = '/api/admin/google-maps';

export const googleMapsApi = {
  get: () => axiosClient.get<GoogleMapsKeyState>(base),
  saveApiKey: (apiKey: string) => axiosClient.put<GoogleMapsKeyState>(`${base}/api-key`, { apiKey }),
  deleteApiKey: () => axiosClient.delete<GoogleMapsKeyState>(`${base}/api-key`),
  test: () => axiosClient.post<GoogleMapsTestResult>(`${base}/test`),
};
