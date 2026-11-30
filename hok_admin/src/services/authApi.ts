import { ADMIN_SESSION_STORAGE_KEY, apiRequest } from "./apiClient";
import { EffectivePermissions } from "../components/TeamPermissions/types";

export interface AdminSession {
  token: string;
  admin: {
    name: string;
    email: string;
    personId?: string | null;
    shownOnRecordsAs?: string;
    roleId?: string;
    roleName?: string;
    isFounder?: boolean;
    permissions?: EffectivePermissions;
  };
}

export const SESSION_STORAGE_KEY = ADMIN_SESSION_STORAGE_KEY;
export const SESSION_CHANNEL_NAME = "hok_admin_session_sync";

type SessionSyncMessage =
  | { type: "SYNC_SESSION"; session: AdminSession }
  | { type: "REQUEST_SESSION" }
  | { type: "LOGOUT" };

const broadcastSessionMessage = (msg: SessionSyncMessage) => {
  try {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(SESSION_CHANNEL_NAME);
    ch.postMessage(msg);
    ch.close();
  } catch {
    // Ignore BroadcastChannel errors
  }
};

export const getSession = (): AdminSession | null => {
  try {
    try {
      // Sessions belong strictly to browser sessionStorage so closing the browser expires them.
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
    return JSON.parse(sessionStorage.getItem(SESSION_STORAGE_KEY) || "null");
  } catch {
    return null;
  }
};

export const saveSession = (
  session: AdminSession,
  { broadcast = true }: { broadcast?: boolean } = {},
) => {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
  try {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage access errors
  }
  if (broadcast) {
    broadcastSessionMessage({ type: "SYNC_SESSION", session });
  }
};

export const clearSession = ({
  broadcast = false,
}: { broadcast?: boolean } = {}) => {
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
  if (broadcast) {
    broadcastSessionMessage({ type: "LOGOUT" });
  }
};

export const setupSessionTabSync = (callbacks: {
  onSync: (session: AdminSession) => void;
  onLogout: () => void;
}): (() => void) => {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const ch = new BroadcastChannel(SESSION_CHANNEL_NAME);
  ch.onmessage = (event: MessageEvent<SessionSyncMessage>) => {
    const msg = event?.data;
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "REQUEST_SESSION") {
      const current = getSession();
      if (current?.token) {
        ch.postMessage({
          type: "SYNC_SESSION",
          session: current,
        } satisfies SessionSyncMessage);
      }
    } else if (msg.type === "SYNC_SESSION" && msg.session?.token) {
      saveSession(msg.session, { broadcast: false });
      callbacks.onSync(msg.session);
    } else if (msg.type === "LOGOUT") {
      clearSession({ broadcast: false });
      callbacks.onLogout();
    }
  };
  return () => {
    try {
      ch.close();
    } catch {
      // Ignore close error
    }
  };
};

export const requestSessionFromOpenTabs = (
  timeoutMs = 180,
): Promise<AdminSession | null> => {
  const existing = getSession();
  if (existing?.token) return Promise.resolve(existing);
  if (typeof BroadcastChannel === "undefined") return Promise.resolve(null);

  return new Promise((resolve) => {
    let settled = false;
    const ch = new BroadcastChannel(SESSION_CHANNEL_NAME);
    const finish = (session: AdminSession | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        ch.close();
      } catch {
        // Ignore close error
      }
      resolve(session);
    };

    const timer = window.setTimeout(() => finish(null), timeoutMs);
    ch.onmessage = (event: MessageEvent<SessionSyncMessage>) => {
      const msg = event?.data;
      if (msg?.type === "SYNC_SESSION" && msg.session?.token) {
        saveSession(msg.session, { broadcast: false });
        finish(msg.session);
      }
    };
    ch.postMessage({ type: "REQUEST_SESSION" } satisfies SessionSyncMessage);
  });
};

export const getMe = async () => (await apiRequest("/auth/me")).data;

export const authStatus = async () => (await apiRequest("/auth/status")).data;

export interface InviteInfo {
  fullName: string;
  workEmail: string;
  shownOnRecordsAs: string;
  roleId: string;
}

export const getInviteInfo = async (token: string): Promise<InviteInfo> =>
  (
    await apiRequest<InviteInfo>(
      `/auth/invite-info?token=${encodeURIComponent(token)}`,
    )
  ).data;

export const acceptInvite = async (payload: {
  token: string;
  password: string;
}): Promise<AdminSession> => {
  const body = await apiRequest<AdminSession>("/auth/accept-invite", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  saveSession(body.data);
  return body.data;
};

export const registerAdmin = async (payload: {
  name: string;
  email: string;
  password: string;
}) => {
  const body = await apiRequest("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (body.data?.token) {
    saveSession(body.data);
  }
  return body;
};

export const loginAdmin = async (payload: {
  email: string;
  password: string;
}): Promise<AdminSession> => {
  const body = await apiRequest<AdminSession>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  saveSession(body.data);
  return body.data;
};

export const logoutAdmin = async ({
  broadcast = true,
}: { broadcast?: boolean } = {}): Promise<void> => {
  try {
    await apiRequest("/auth/logout", { method: "POST" });
  } catch {
    // Ignore network error on logout
  } finally {
    clearSession({ broadcast });
  }
};
