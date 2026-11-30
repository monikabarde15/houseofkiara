import { pool } from "../config/db.js";
import {
  formatOrderId,
  ORDER_ID_REGEX,
  parseOrderSeq,
} from "../services/orderIdService.js";

function replaceExactOrderIdInText(str, idMap) {
  if (typeof str !== "string" || !str) return str;
  let out = str;
  for (const [oldId, newId] of idMap.entries()) {
    if (out.includes(oldId)) {
      out = out.split(oldId).join(newId);
    }
  }
  return out;
}

function deepRewriteOrderIds(val, idMap) {
  if (typeof val === "string") {
    if (idMap.has(val)) return idMap.get(val);
    return replaceExactOrderIdInText(val, idMap);
  }
  if (Array.isArray(val)) {
    return val.map((item) => deepRewriteOrderIds(item, idMap));
  }
  if (val && typeof val === "object") {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = deepRewriteOrderIds(v, idMap);
    }
    return out;
  }
  return val;
}

async function getTableColumns(client, tableName) {
  const res = await client.query(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1::text`,
    [tableName],
  );
  return new Set((res.rows || []).map((r) => r.column_name));
}

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: orders } = await client.query(
      `SELECT _id, order_id, data, created_at FROM orders ORDER BY created_at ASC, _id ASC`,
    );

    const usedSeqs = new Set();
    for (const row of orders) {
      const currentId = String(
        row.order_id || row.data?.orderId || row.data?.id || "",
      ).trim();
      if (ORDER_ID_REGEX.test(currentId)) {
        const seq = parseOrderSeq(currentId);
        if (seq !== null) usedSeqs.add(seq);
      }
    }

    let cursor = 1;
    const allocNextSeq = () => {
      while (usedSeqs.has(cursor)) {
        cursor += 1;
      }
      const picked = cursor;
      usedSeqs.add(picked);
      cursor += 1;
      return picked;
    };

    const migrations = [];
    const idMap = new Map();
    let maxAssignedSeq = 0;

    for (const seq of usedSeqs) {
      if (seq > maxAssignedSeq) maxAssignedSeq = seq;
    }

    for (const row of orders) {
      const oldId = String(
        row.order_id || row.data?.orderId || row.data?.id || "",
      ).trim();
      const existingDataId = String(row.data?.orderId || "").trim();

      if (ORDER_ID_REGEX.test(oldId) && existingDataId === oldId) {
        const seq = parseOrderSeq(oldId);
        if (seq && seq > maxAssignedSeq) maxAssignedSeq = seq;
        continue;
      }

      const targetId = ORDER_ID_REGEX.test(oldId)
        ? oldId
        : formatOrderId(allocNextSeq());
      const seq = parseOrderSeq(targetId);
      if (seq && seq > maxAssignedSeq) maxAssignedSeq = seq;

      const updatedData = {
        ...(row.data || {}),
        orderId: targetId,
        id: targetId,
      };

      await client.query(
        `UPDATE orders SET order_id = $1::varchar, data = $2::jsonb, updated_at = NOW() WHERE _id = $3::varchar`,
        [targetId, JSON.stringify(updatedData), String(row._id)],
      );

      if (oldId && oldId !== targetId) {
        idMap.set(oldId, targetId);
      }
      migrations.push({ _id: row._id, oldId, newId: targetId });
    }

    if (idMap.size > 0) {
      // 1. Payouts
      const payoutCols = await getTableColumns(client, "payouts");
      if (payoutCols.has("data")) {
        const { rows: payoutRows } = await client.query(
          `SELECT _id, ${payoutCols.has("order_id") ? "order_id," : ""} data FROM payouts`,
        );
        for (const r of payoutRows) {
          const curOrderId = String(
            (payoutCols.has("order_id") ? r.order_id : "") ||
              r.data?.orderId ||
              "",
          ).trim();
          const newOrderId = idMap.get(curOrderId);
          if (newOrderId || idMap.has(String(r.data?.orderId || ""))) {
            const target = newOrderId || idMap.get(String(r.data?.orderId || ""));
            const nextData = { ...(r.data || {}), orderId: target };
            if (payoutCols.has("order_id")) {
              await client.query(
                `UPDATE payouts SET order_id = $1::varchar, data = $2::jsonb WHERE _id = $3::varchar`,
                [target, JSON.stringify(nextData), String(r._id)],
              );
            } else {
              await client.query(
                `UPDATE payouts SET data = $1::jsonb WHERE _id = $2::varchar`,
                [JSON.stringify(nextData), String(r._id)],
              );
            }
          }
        }
      }

      // 2. Tasks
      const taskCols = await getTableColumns(client, "tasks");
      if (taskCols.has("data")) {
        const { rows: taskRows } = await client.query(
          `SELECT _id, ${taskCols.has("order_id") ? "order_id," : ""} data FROM tasks`,
        );
        for (const r of taskRows) {
          const curOrderId = String(
            (taskCols.has("order_id") ? r.order_id : "") ||
              r.data?.orderId ||
              "",
          ).trim();
          const rewritten = deepRewriteOrderIds(r.data || {}, idMap);
          const mappedCol = idMap.get(curOrderId) || curOrderId;
          if (
            idMap.has(curOrderId) ||
            JSON.stringify(rewritten) !== JSON.stringify(r.data || {})
          ) {
            if (taskCols.has("order_id")) {
              await client.query(
                `UPDATE tasks SET order_id = $1::varchar, data = $2::jsonb WHERE _id = $3::varchar`,
                [mappedCol || null, JSON.stringify(rewritten), String(r._id)],
              );
            } else {
              await client.query(
                `UPDATE tasks SET data = $1::jsonb WHERE _id = $2::varchar`,
                [JSON.stringify(rewritten), String(r._id)],
              );
            }
          }
        }
      }

      // 3. Enquiries
      const enqCols = await getTableColumns(client, "enquiries");
      if (enqCols.has("data")) {
        const { rows: enqRows } = await client.query(
          `SELECT _id, ${enqCols.has("linked_order_id") ? "linked_order_id," : ""} data FROM enquiries`,
        );
        for (const r of enqRows) {
          const curLinked = String(
            (enqCols.has("linked_order_id") ? r.linked_order_id : "") ||
              r.data?.linkedOrderId ||
              "",
          ).trim();
          const rewritten = deepRewriteOrderIds(r.data || {}, idMap);
          const mappedLinked = idMap.get(curLinked) || curLinked || null;
          if (
            idMap.has(curLinked) ||
            JSON.stringify(rewritten) !== JSON.stringify(r.data || {})
          ) {
            if (enqCols.has("linked_order_id")) {
              await client.query(
                `UPDATE enquiries SET linked_order_id = $1::varchar, data = $2::jsonb WHERE _id = $3::varchar`,
                [mappedLinked, JSON.stringify(rewritten), String(r._id)],
              );
            } else {
              await client.query(
                `UPDATE enquiries SET data = $1::jsonb WHERE _id = $2::varchar`,
                [JSON.stringify(rewritten), String(r._id)],
              );
            }
          }
        }
      }

      // 4. Offers, Products, Notifications (JSONB references)
      for (const table of ["offers", "products", "notifications"]) {
        const cols = await getTableColumns(client, table);
        if (!cols.has("data")) continue;
        const { rows } = await client.query(`SELECT _id, data FROM ${table}`);
        for (const r of rows) {
          const originalJson = JSON.stringify(r.data || {});
          const rewritten = deepRewriteOrderIds(r.data || {}, idMap);
          if (JSON.stringify(rewritten) !== originalJson) {
            await client.query(
              `UPDATE ${table} SET data = $1::jsonb WHERE _id = $2::varchar`,
              [JSON.stringify(rewritten), String(r._id)],
            );
          }
        }
      }
    }

    // 5. Sync hok_order_id_counter
    await client.query(`
      CREATE TABLE IF NOT EXISTS hok_order_id_counter (
        key TEXT PRIMARY KEY,
        last_number BIGINT NOT NULL DEFAULT 0
      );
    `);
    await client.query(
      `INSERT INTO hok_order_id_counter (key, last_number)
       VALUES ('order_id', $1::bigint)
       ON CONFLICT (key) DO UPDATE
       SET last_number = GREATEST(hok_order_id_counter.last_number, EXCLUDED.last_number);`,
      [maxAssignedSeq],
    );

    const { rows: counterRows } = await client.query(
      `SELECT last_number FROM hok_order_id_counter WHERE key = 'order_id' LIMIT 1`,
    );
    const persistedCounter = Number(counterRows?.[0]?.last_number || 0);

    await client.query("COMMIT");

    console.log(
      `Migrated ${migrations.length} order(s). Total orders inspected: ${orders.length}.`,
    );
    migrations.forEach((m) =>
      console.log(`  - ${m.oldId || m._id} -> ${m.newId}`),
    );
    console.log(
      `Counter 'order_id' synced to ${persistedCounter}. Next Order ID will be ${formatOrderId(persistedCounter + 1)}.`,
    );
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Order ID migration failed:", err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end().catch(() => {});
  }
}

main();
