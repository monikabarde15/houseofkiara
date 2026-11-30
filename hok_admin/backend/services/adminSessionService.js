import Admin from "../models/Admin.js";
import { pool } from "../config/db.js";

const MAX_ACTIVE_SESSIONS = 20;

const TRANSIENT_ERROR_CODES = new Set([
  "ETIMEDOUT",
  "ECONNREFUSED",
  "ENOTFOUND",
  "ECONNRESET",
  "57P01",
  "57P03",
]);

function isTransientDbError(err) {
  if (!err) return false;
  if (err.isTransientDbError) return true;
  if (err.code && TRANSIENT_ERROR_CODES.has(String(err.code).toUpperCase())) {
    return true;
  }
  const msg = String(err.message || "").toLowerCase();
  return (
    msg.includes("timeout") ||
    msg.includes("terminat") ||
    msg.includes("connect") ||
    msg.includes("econn") ||
    msg.includes("enotfound")
  );
}

/**
 * Append a new session token to an Admin document while keeping older tabs/sessions alive.
 */
export function addAdminSessionToken(admin, token) {
  if (!admin || !token) return;
  const existing = Array.isArray(admin.sessionTokens) ? admin.sessionTokens : [];
  const merged = [
    ...existing,
    ...(admin.sessionToken ? [admin.sessionToken] : []),
    token,
  ].filter(Boolean);
  const deduped = Array.from(new Set(merged));
  admin.sessionTokens = deduped.slice(-MAX_ACTIVE_SESSIONS);
  admin.sessionToken = token;
}

/**
 * Remove a specific session token on explicit logout while leaving other active sessions untouched.
 */
export function removeAdminSessionToken(admin, token) {
  if (!admin) return;
  const existing = Array.isArray(admin.sessionTokens) ? admin.sessionTokens : [];
  const remaining = existing.filter((t) => t && t !== token);
  admin.sessionTokens = remaining;
  admin.sessionToken =
    remaining.length > 0 ? remaining[remaining.length - 1] : null;
}

/**
 * Revoke every active session for an Admin (e.g., on suspend, pause, remove, or password reset).
 */
export function clearAllAdminSessionTokens(admin) {
  if (!admin) return;
  admin.sessionToken = null;
  admin.sessionTokens = [];
}

/**
 * Look up an Admin by either legacy `session_token` column or `data->'sessionTokens'` JSONB array.
 * Marks and rethrows transient DB errors so middleware returns 503 instead of invalidating the session with 401.
 */
export async function findAdminBySessionToken(token) {
  if (!token) return null;
  try {
    const result = await pool.query(
      "SELECT _id FROM admins WHERE session_token = $1 OR (data->'sessionTokens') ? $1 LIMIT 1",
      [token],
    );
    if (!result?.rows?.length) {
      return null;
    }
    return await Admin.findById(result.rows[0]._id);
  } catch (err) {
    if (isTransientDbError(err)) {
      err.isTransientDbError = true;
    }
    throw err;
  }
}
