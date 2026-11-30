import { pool } from "../config/db.js";
import {
  SKU_START_NUMBER,
  formatSku,
  parseAutoSkuNumber,
} from "../utils/skuGenerator.js";

/**
 * One-time migration script to normalize all existing Product SKUs to the canonical
 * continuous HOK-10001+ business format and sync linked submissions/orders/offers/payouts/enquiries.
 */
async function run() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const res = await client.query(
      "SELECT _id, product_id, sku, name, data, created_at FROM products ORDER BY created_at ASC, _id ASC",
    );
    const rows = res.rows || [];

    const usedNums = new Set();
    let maxNum = SKU_START_NUMBER - 1;
    const rowsNeedingMigration = [];
    const seenValidNums = new Set();

    // Pass 1: preserve unique valid HOK-10001+ SKUs
    for (const row of rows) {
      const currentSku = String(row.sku || row.data?.sku || "").trim();
      const num = parseAutoSkuNumber(currentSku);
      if (num && num >= SKU_START_NUMBER && !seenValidNums.has(num)) {
        seenValidNums.add(num);
        usedNums.add(num);
        if (num > maxNum) maxNum = num;
        // Normalize column/data consistency if case/field differed
        const canonical = formatSku(num);
        if (row.sku !== canonical || row.data?.sku !== canonical) {
          await client.query(
            `UPDATE products
             SET sku = $1::varchar,
                 data = jsonb_set(COALESCE(data, '{}'::jsonb), '{sku}', to_jsonb($2::text), true),
                 updated_at = NOW()
             WHERE _id = $3`,
            [canonical, canonical, row._id],
          );
        }
      } else {
        rowsNeedingMigration.push(row);
      }
    }

    const skuMap = new Map(); // upperOldSku -> newSku
    const updatedProducts = [];

    // Pass 2: assign sequential HOK-10001+ SKUs to legacy/missing/duplicate rows
    for (const row of rowsNeedingMigration) {
      let nextNum = maxNum + 1;
      while (usedNums.has(nextNum)) {
        nextNum += 1;
      }
      usedNums.add(nextNum);
      maxNum = nextNum;

      const newSku = formatSku(nextNum);
      const oldSku = String(row.sku || row.data?.sku || "").trim();
      if (oldSku) {
        skuMap.set(oldSku.toUpperCase(), newSku);
      }

      await client.query(
        `UPDATE products
         SET sku = $1::varchar,
             data = jsonb_set(COALESCE(data, '{}'::jsonb), '{sku}', to_jsonb($2::text), true),
             updated_at = NOW()
         WHERE _id = $3`,
        [newSku, newSku, row._id],
      );

      updatedProducts.push({
        productId: row.product_id,
        name: row.name || row.data?.name || "",
        oldSku: oldSku || "(empty)",
        newSku,
      });
    }

    // Ensure & advance monotonic hok_sku_counter
    await client.query(`
      CREATE TABLE IF NOT EXISTS hok_sku_counter (
        key TEXT PRIMARY KEY,
        last_number BIGINT NOT NULL DEFAULT 10000
      );
    `);
    await client.query(
      `INSERT INTO hok_sku_counter (key, last_number)
       VALUES ('product_sku', $1)
       ON CONFLICT (key) DO UPDATE
       SET last_number = GREATEST(hok_sku_counter.last_number, EXCLUDED.last_number);`,
      [maxNum],
    );

    // Sync submissions: remap approved submissions, clear stale SKUs on pending/unapproved ones
    let submissionsUpdated = 0;
    const subRes = await client.query(
      "SELECT _id, status, data FROM submissions",
    );
    for (const sub of subRes.rows || []) {
      const data = sub.data && typeof sub.data === "object" ? { ...sub.data } : {};
      const decisionWhat = data?.decision?.what || sub.status || "";
      const isApproved = decisionWhat === "Approved";
      let changed = false;

      if (isApproved) {
        const oldTop = String(data.sku || "").trim().toUpperCase();
        if (oldTop && skuMap.has(oldTop)) {
          data.sku = skuMap.get(oldTop);
          changed = true;
        }
        if (data.assessment && typeof data.assessment === "object") {
          const oldAss = String(data.assessment.sku || "").trim().toUpperCase();
          if (oldAss && skuMap.has(oldAss)) {
            data.assessment = { ...data.assessment, sku: skuMap.get(oldAss) };
            changed = true;
          } else if (data.sku && data.assessment.sku !== data.sku) {
            data.assessment = { ...data.assessment, sku: data.sku };
            changed = true;
          }
        }
      } else {
        if (data.sku) {
          data.sku = "";
          changed = true;
        }
        if (data.assessment && typeof data.assessment === "object" && data.assessment.sku) {
          data.assessment = { ...data.assessment, sku: "" };
          changed = true;
        }
      }

      if (changed) {
        await client.query(
          "UPDATE submissions SET data = $1::jsonb, updated_at = NOW() WHERE _id = $2",
          [JSON.stringify(data), sub._id],
        );
        submissionsUpdated += 1;
      }
    }

    // Sync SKU references inside JSONB data of orders, offers, payouts, enquiries
    const tableCounts = {};
    for (const tbl of ["orders", "offers", "payouts", "enquiries"]) {
      let count = 0;
      const tRes = await client
        .query(`SELECT _id, data FROM ${tbl}`)
        .catch(() => ({ rows: [] }));
      for (const rec of tRes.rows || []) {
        const d = rec.data && typeof rec.data === "object" ? { ...rec.data } : null;
        if (!d) continue;
        let changed = false;

        for (const field of ["sku", "productSku", "product_sku"]) {
          const val = String(d[field] || "").trim().toUpperCase();
          if (val && skuMap.has(val)) {
            d[field] = skuMap.get(val);
            changed = true;
          }
        }
        if (Array.isArray(d.items)) {
          const nextItems = d.items.map((it) => {
            if (!it || typeof it !== "object") return it;
            let itemChanged = false;
            const copy = { ...it };
            for (const f of ["sku", "productSku"]) {
              const v = String(copy[f] || "").trim().toUpperCase();
              if (v && skuMap.has(v)) {
                copy[f] = skuMap.get(v);
                itemChanged = true;
              }
            }
            if (itemChanged) changed = true;
            return copy;
          });
          if (changed) d.items = nextItems;
        }

        if (changed) {
          await client.query(
            `UPDATE ${tbl} SET data = $1::jsonb, updated_at = NOW() WHERE _id = $2`,
            [JSON.stringify(d), rec._id],
          );
          count += 1;
        }
      }
      tableCounts[tbl] = count;
    }

    await client.query("COMMIT");

    console.log(
      JSON.stringify(
        {
          totalProducts: rows.length,
          migratedProductsCount: updatedProducts.length,
          migratedProducts: updatedProducts,
          submissionsUpdated,
          relatedTablesUpdated: tableCounts,
          persistedCounterLastNumber: maxNum,
          nextSkuToBeAssigned: formatSku(maxNum + 1),
        },
        null,
        2,
      ),
    );
    process.exit(0);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Migration failed:", err);
    process.exit(1);
  } finally {
    client.release();
  }
}

run();
