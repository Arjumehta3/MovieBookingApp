import axios from 'axios';

/**
 * In development the browser talks to Vite on its own origin (/api).
 * Vite proxies /api to Spring Boot at 127.0.0.1:8080. This avoids the
 * localhost/127.0.0.1 CORS difference that can affect one browser but not another.
 */
const configuredBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
const API_BASE_URL = configuredBaseUrl || '/api';

const api = axios.create({
  baseURL: API_BASE_URL.replace(/\/$/, ''),
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem('accessToken');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch (error) {
    // Storage can be unavailable in private/restricted browser contexts.
    console.warn('Browser storage is unavailable; sending an unauthenticated request.', error);
  }
  return config;
});

export type Movie = {
  id: number;
  title: string;
  description?: string | null;
  genre?: string | null;
  language?: string | null;
  durationMinutes?: number | null;
  rating?: number | null;
  releaseDate?: string | null;
  posterUrl?: string | null;
};

export type PublicUser = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role?: string | null;
};

export type StoredAuthUser = {
  userId: number;
  email: string;
  role: string;
};

export type LoginPayload = { email: string; password: string };
export type RegisterPayload = { name: string; email: string; password: string; phone?: string };

export type LoginResponse = {
  accessToken: string;
  tokenType: string;
  userId: number;
  email: string;
  role: string;
};

export type CityInfo = { id: number; name: string; state?: string | null };
export type TheaterInfo = {
  id: number;
  name: string;
  address?: string | null;
  city?: CityInfo | null;
};
export type ScreenInfo = {
  id: number;
  name: string;
  totalSeats?: number | null;
  theater?: TheaterInfo | null;
};
export type ShowInfo = {
  id: number;
  movie?: Movie | null;
  screen?: ScreenInfo | null;
  showDate: string;
  startTime: string;
  endTime?: string | null;
  ticketPrice?: number | null;
};
export type SeatInfo = {
  id: number;
  seatNumber: string;
  row?: string | null;
  col?: number | null;
  seatType?: string | null;
};
export type BookingInfo = {
  id: number;
  status: string;
  totalPrice: number;
  bookedAt?: string | null;
  show?: ShowInfo | null;
  seats?: SeatInfo[];
};

function unwrapList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const record = data as { content?: unknown; data?: unknown; items?: unknown; results?: unknown };
    for (const value of [record.content, record.items, record.data, record.results]) {
      if (Array.isArray(value)) return value as T[];
    }
  }
  return [];
}

function safeStorageGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function getStoredAuthUser(): StoredAuthUser | null {
  const raw = safeStorageGet('authUser');
  const token = safeStorageGet('accessToken');
  if (!raw || !token) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredAuthUser>;
    const userId = Number(parsed.userId);
    if (!Number.isFinite(userId) || userId <= 0 || !parsed.email) return null;
    return { userId, email: String(parsed.email), role: String(parsed.role || 'USER') };
  } catch {
    clearStoredAuth();
    return null;
  }
}

export function clearStoredAuth(): void {
  try {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('authUser');
  } catch (error) {
    console.warn('Could not clear browser session storage.', error);
  }
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as Record<string, unknown> | string | undefined;
    if (body && typeof body === 'object') {
      for (const key of ['detail', 'message', 'error', 'title']) {
        const value = body[key];
        if (typeof value === 'string' && value.trim()) return value;
      }
    }
    if (error.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
    if (!error.response) {
      return 'The frontend could not reach the API proxy. Keep Spring Boot running on port 8080 and Vite running on port 5173, then open the site at http://localhost:5173.';
    }
    if (error.response.status === 401) return 'Your session is not authorized. Please sign in again.';
    if (error.response.status === 403) return 'You do not have permission to perform this action.';
    if (error.response.status === 404) return `${fallback} (the requested record was not found)`;
    if (error.response.status === 409) return 'This request conflicts with an existing record. Review the details and try again.';
    return `${fallback} (HTTP ${error.response.status})`;
  }
  return error instanceof Error ? error.message : fallback;
}

export function inferScreenFormat(screenName?: string | null): string {
  const value = (screenName || '').toUpperCase().replace(/[._-]+/g, ' ');
  if (value.includes('IMAX') && value.includes('3D')) return 'IMAX 3D';
  if (value.includes('IMAX')) return 'IMAX';
  if (value.includes('4DX')) return '4DX';
  if (/\b3D\b/.test(value)) return '3D';
  return '2D';
}

export function inferCinemaBrand(theaterName?: string | null): string {
  const value = (theaterName || '').toUpperCase();
  if (value.includes('PVR')) return 'PVR';
  if (value.includes('INOX')) return 'INOX';
  if (value.includes('CINEPOLIS')) return 'Cinepolis';
  if (value.includes('AMB')) return 'AMB Cinemas';
  if (value.includes('SATHYAM')) return 'Sathyam';
  return theaterName?.trim() || 'Cinema';
}

export const AuthAPI = {
  register: async (payload: RegisterPayload): Promise<PublicUser> => {
    const response = await api.post<PublicUser>('/users/register', payload);
    return response.data;
  },

  login: async (payload: LoginPayload): Promise<LoginResponse> => {
    const response = await api.post<LoginResponse>('/users/login', payload);
    const auth = response.data;
    const userId = Number(auth?.userId);
    if (!auth?.accessToken || !Number.isFinite(userId) || userId <= 0) {
      throw new Error('The login response is missing accessToken or userId. Check the backend AuthResponse.');
    }

    const normalized: LoginResponse = {
      accessToken: auth.accessToken,
      tokenType: auth.tokenType || 'Bearer',
      userId,
      email: auth.email || payload.email,
      role: String(auth.role || 'USER'),
    };

    try {
      localStorage.setItem('accessToken', normalized.accessToken);
      localStorage.setItem('authUser', JSON.stringify({
        userId: normalized.userId,
        email: normalized.email,
        role: normalized.role,
      } satisfies StoredAuthUser));
    } catch {
      throw new Error('The browser blocked local storage, so your login could not be saved. Allow site storage and retry.');
    }
    return normalized;
  },

  logout: clearStoredAuth,
};

export const UserAPI = {
  getById: async (id: number, signal?: AbortSignal): Promise<PublicUser> => {
    const response = await api.get<PublicUser>(`/users/${id}`, { signal });
    return response.data;
  },
};

export const MovieAPI = {
  getAll: async (signal?: AbortSignal): Promise<Movie[]> => {
    const response = await api.get('/movies', { params: { page: 0, size: 100 }, signal });
    return unwrapList<Movie>(response.data);
  },
  getById: async (id: number, signal?: AbortSignal): Promise<Movie> => {
    const response = await api.get<Movie>(`/movies/${id}`, { signal });
    return response.data;
  },
  search: async (query: string, signal?: AbortSignal): Promise<Movie[]> => {
    const response = await api.get('/movies/search', {
      params: { title: query, page: 0, size: 100 },
      signal,
    });
    return unwrapList<Movie>(response.data);
  },
};

export const ShowAPI = {
  getById: async (id: number, signal?: AbortSignal): Promise<ShowInfo> => {
    const response = await api.get<ShowInfo>(`/shows/${id}`, { signal });
    return response.data;
  },
  getByMovie: async (movieId: number, signal?: AbortSignal): Promise<ShowInfo[]> => {
    const response = await api.get<ShowInfo[]>(`/shows/movie/${movieId}`, { signal });
    return unwrapList<ShowInfo>(response.data);
  },
};

export const SeatAPI = {
  getByScreen: async (screenId: number, signal?: AbortSignal): Promise<SeatInfo[]> => {
    const response = await api.get<SeatInfo[]>(`/seats/screen/${screenId}`, { signal });
    return unwrapList<SeatInfo>(response.data);
  },
};

export const BookingAPI = {
  getAvailableSeats: async (showId: number, signal?: AbortSignal): Promise<SeatInfo[]> => {
    const response = await api.get<SeatInfo[]>(`/bookings/show/${showId}/available-seats`, { signal });
    return unwrapList<SeatInfo>(response.data);
  },
  getForUser: async (userId: number, signal?: AbortSignal): Promise<BookingInfo[]> => {
    const response = await api.get(`/bookings/user/${userId}`, {
      params: { page: 0, size: 50 },
      signal,
    });
    return unwrapList<BookingInfo>(response.data);
  },
  create: async (payload: {
    userId: number;
    showId: number;
    seatIds: number[];
    idempotencyKey: string;
  }): Promise<BookingInfo> => {
    const response = await api.post<BookingInfo>('/bookings', payload, {
      headers: { 'Idempotency-Key': payload.idempotencyKey },
    });
    return response.data;
  },
  cancel: async (bookingId: number): Promise<BookingInfo> => {
    const response = await api.put<BookingInfo>(`/bookings/${bookingId}/cancel`);
    return response.data;
  },
};

export default api;
