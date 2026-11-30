// Order ID format (matching Admin mockup & Returns dashboard):
//   HOK-ORD-<NNN> (001, 002, 003, ..., 999, 1000, ...)
// Monotonically incremented across all orders via PostgreSQL counter `hok_order_id_counter`.
import Order from "../models/Order.js";
import { pool } from "../config/db.js";

export const ORDER_ID_PREFIX = "HOK-ORD-";
export const ORDER_ID_REGEX = /^HOK-ORD-\d{3,10}$/;

export function formatOrderId(num) {
  const n = Math.max(1, Math.floor(Number(num) || 1));
  return `${ORDER_ID_PREFIX}${String(n).padStart(3, "0")}`;
}

export function parseOrderSeq(id) {
  const s = String(id || "").trim();
  if (!ORDER_ID_REGEX.test(s)) return null;
  const parsed = Number.parseInt(s.slice(ORDER_ID_PREFIX.length), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

// Kept exported for backward compatibility with any callers importing helpers
export const orderTypeCode = (modeOrItems) => {
  const list = Array.isArray(modeOrItems) ? modeOrItems : [modeOrItems];
  const modes = list.map((x) =>
    String(
      x && typeof x === "object" ? x.mode || x.type || "" : x || "",
    ).toLowerCase(),
  );
  if (modes.some((m) => m === "rental" || m === "rent")) return "REN";
  if (modes.some((m) => m === "preloved" || m === "resell" || m === "re-sell"))
    return "PRL";
  return "NEW";
};

export const yearCode = (date = new Date()) =>
  date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(2, 4);

let counterReadyPromise = null;
let issuedMax = 0;

async function ensureOrderIdCounterTable() {
  if (!counterReadyPromise) {
    counterReadyPromise = (async () => {
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS hok_order_id_counter (
            key TEXT PRIMARY KEY,
            last_number BIGINT NOT NULL DEFAULT 0
          );
        `);
        await pool.query(
          `INSERT INTO hok_order_id_counter (key, last_number) VALUES ('order_id', 0) ON CONFLICT (key) DO NOTHING;`,
        );
      } catch {
        // Ignore DB errors in offline/unit environments
      }
    })();
  }
  await counterReadyPromise;
}

export const nextOrderId = async (_modeOrItems, _date = new Date()) => {
  let maxExisting = issuedMax;
  try {
    const rows = await Order.find({});
    (Array.isArray(rows) ? rows : []).forEach((o) => {
      const n = parseOrderSeq(o.orderId);
      if (n !== null && n > maxExisting) {
        maxExisting = n;
      }
    });
  } catch (e) {
    console.warn("nextOrderId lookup failed:", e.message);
  }

  try {
    await ensureOrderIdCounterTable();
    const res = await pool.query(
      `UPDATE hok_order_id_counter
       SET last_number = GREATEST(last_number, $1::bigint) + 1
       WHERE key = 'order_id'
       RETURNING last_number;`,
      [maxExisting],
    );
    const nextNum = Number(res?.rows?.[0]?.last_number);
    if (Number.isFinite(nextNum) && nextNum > 0) {
      issuedMax = Math.max(issuedMax, nextNum);
      return formatOrderId(nextNum);
    }
  } catch (e) {
    console.warn("nextOrderId counter update failed:", e.message);
  }

  issuedMax = maxExisting + 1;
  return formatOrderId(issuedMax);
};
