// All browser API requests go through the port-3000 reverse proxy. This keeps
// the admin portal on one origin and avoids stale hard-coded backend ports.
export const API_BASE_URL = "/api";
export const ADMIN_SESSION_STORAGE_KEY = "hok_admin_session";

export class ApiError extends Error {
  status: number;
  code?: string;
  transient: boolean;

  constructor(
    message: string,
    status: number,
    code?: string,
    transient = false,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.transient = transient;
  }
}

export const getAuthToken = (): string | null => {
  try {
    try {
      localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage access issues
    }
    const raw = sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.token || (typeof parsed === "string" ? parsed : null);
  } catch {
    return null;
  }
};

export const apiRequest = async <T = any>(
  path: string,
  options?: RequestInit,
): Promise<{ success: boolean; data: T; message?: string }> => {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options?.headers as Record<string, string>) || {}),
  };

  let response: Response;
  try {
    response = await fetch(
      `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`,
      {
        ...options,
        headers,
      },
    );
  } catch (networkErr: any) {
    throw new ApiError(
      networkErr?.message || `Network request to ${path} failed`,
      0,
      undefined,
      true,
    );
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false) {
    const isTransient = Boolean(body?.transient) || response.status >= 500;
    if (response.status === 401) {
      try {
        sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
        localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    throw new ApiError(
      body.message || `Request to ${path} failed with status ${response.status}`,
      response.status,
      body?.code,
      isTransient,
    );
  }

  return body;
};

export default apiRequest;
