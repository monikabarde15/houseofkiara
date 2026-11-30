export interface AllocatedOrderItem {
  designer: string;
  productId: string;
  productName: string;
  listerId: string;
  mode: "Rental" | "Preloved" | "Buy";
  isRental: boolean;
  amount: number;
  deposit: number;
}

export function isCancelledOrder(order: any): boolean {
  const st = String(order?.status || "")
    .trim()
    .toLowerCase();
  return st === "cancelled" || st === "rejected";
}

export function getOrderTotal(order: any): number {
  const val = Number(
    order?.grandTotal ?? order?.orderValue ?? order?.amount ?? 0,
  );
  return Number.isFinite(val) && val > 0 ? val : 0;
}

function findMatchedProduct(item: any, order: any, products: any[]): any | null {
  if (!Array.isArray(products) || products.length === 0) return null;
  const ids = [item?.productId, item?.id, item?._id, item?.sku]
    .filter(Boolean)
    .map((x) => String(x).trim().toLowerCase());
  const name = String(item?.productName || item?.name || order?.productName || "")
    .trim()
    .toLowerCase();

  return (
    products.find((p: any) => {
      const pIds = [p?.productId, p?.id, p?._id, p?.sku]
        .filter(Boolean)
        .map((x) => String(x).trim().toLowerCase());
      if (ids.some((id) => pIds.includes(id))) return true;
      if (
        name &&
        String(p?.name || p?.title || "")
          .trim()
          .toLowerCase() === name
      ) {
        return true;
      }
      return false;
    }) || null
  );
}

function normalizeItemMode(rawMode: any, item: any, order: any): "Rental" | "Preloved" | "Buy" {
  const m = String(rawMode || "").trim().toLowerCase();
  if (m.includes("rent") || !!item?.rentalStartDate || ( !m && !!order?.rentalStartDate)) {
    return "Rental";
  }
  if (m.includes("preloved") || m.includes("resell") || m.includes("re-sell")) {
    return "Preloved";
  }
  if (m.includes("buy")) {
    return "Buy";
  }
  return "Rental";
}

function resolveItemFallbackPrice(
  item: any,
  matchedProd: any,
  mode: "Rental" | "Preloved" | "Buy",
): number {
  const explicit = Number(
    item?.amount ?? item?.price ?? item?.rentalPrice ?? item?.listingPrice ?? item?.total ?? 0,
  );
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  if (!matchedProd) return 0;

  if (mode === "Rental") {
    const r = Number(matchedProd?.rentalPrice ?? matchedProd?.rentPrice ?? 0);
    if (Number.isFinite(r) && r > 0) return r;
  }
  const l = Number(
    matchedProd?.listingPrice ??
      matchedProd?.salePrice ??
      matchedProd?.originalRetailPrice ??
      matchedProd?.rentalPrice ??
      0,
  );
  return Number.isFinite(l) && l > 0 ? l : 0;
}

/**
 * Splits any order (single-item or multi-item) into per-item records whose allocated amounts
 * sum exactly to the order total, preventing double-counting across designers.
 */
export function allocateOrderItems(
  order: any,
  products: any[] = [],
): AllocatedOrderItem[] {
  if (!order) return [];
  const orderTotal = getOrderTotal(order);
  const rawItems: any[] =
    Array.isArray(order.items) && order.items.length > 0
      ? order.items
      : [
          {
            productId: order.productId,
            productName: order.productName,
            designer: order.designer || order.designerName || order.brand,
            listerId: order.listerId,
            mode: order.mode,
            rentalStartDate: order.rentalStartDate,
            amount: orderTotal,
            deposit: order.depositHeld ?? order.deposit,
          },
        ];

  const enriched = rawItems.map((it) => {
    const prod = findMatchedProduct(it, order, products);
    const fallbackOrderMode =
      rawItems.length === 1 || String(order.mode || "").toLowerCase() !== "multi-item"
        ? order.mode
        : "";
    const mode = normalizeItemMode(it?.mode ?? it?.type ?? fallbackOrderMode, it, order);
    const isRental = mode === "Rental";
    const designer = String(
      it?.designer ||
        prod?.designer ||
        (rawItems.length === 1
          ? order.designer || order.designerName || order.brand
          : "") ||
        "",
    ).trim();
    const productId = String(
      it?.productId || prod?.productId || prod?.id || prod?._id || "",
    ).trim();
    const productName = String(
      it?.productName ||
        it?.name ||
        prod?.name ||
        (rawItems.length === 1 ? order.productName : "") ||
        "",
    ).trim();
    const listerId = String(
      it?.listerId || prod?.listerId || (rawItems.length === 1 ? order.listerId : "") || "",
    ).trim();
    const explicitWeight = resolveItemFallbackPrice(it, prod, mode);
    const explicitDeposit = Number(it?.deposit || 0);

    return {
      designer,
      productId,
      productName,
      listerId,
      mode,
      isRental,
      explicitWeight,
      explicitDeposit,
    };
  });

  // Allocate orderTotal across items
  let allocatedAmounts: number[] = [];
  if (enriched.length === 1) {
    allocatedAmounts = [orderTotal > 0 ? orderTotal : enriched[0].explicitWeight];
  } else {
    const hasAllPositiveWeights = enriched.every((e) => e.explicitWeight > 0);
    const weights = hasAllPositiveWeights
      ? enriched.map((e) => e.explicitWeight)
      : enriched.map((e) => (e.explicitWeight > 0 ? e.explicitWeight : 1));
    const weightSum = weights.reduce((s, w) => s + w, 0);

    if (orderTotal <= 0) {
      allocatedAmounts = enriched.map((e) => e.explicitWeight);
    } else if (weightSum <= 0) {
      const base = Math.floor(orderTotal / enriched.length);
      allocatedAmounts = enriched.map((_, i) =>
        i === enriched.length - 1
          ? orderTotal - base * (enriched.length - 1)
          : base,
      );
    } else {
      let running = 0;
      allocatedAmounts = weights.map((w, i) => {
        if (i === weights.length - 1) {
          return Math.max(0, Math.round(orderTotal - running));
        }
        const share = Math.round((orderTotal * w) / weightSum);
        running += share;
        return share;
      });
    }
  }

  // Allocate deposit cleanly across rental items if item-level deposit wasn't stored
  const orderDeposit = Number(order.depositHeld ?? order.deposit ?? 0);
  const anyItemDeposit = enriched.some((e) => e.explicitDeposit > 0);
  const rentalCount = enriched.filter((e) => e.isRental).length;
  let perRentalDeposit = 0;
  if (!anyItemDeposit && orderDeposit > 0 && rentalCount > 0) {
    perRentalDeposit = Math.round(orderDeposit / rentalCount);
  }

  return enriched.map((e, i) => ({
    designer: e.designer,
    productId: e.productId,
    productName: e.productName,
    listerId: e.listerId,
    mode: e.mode,
    isRental: e.isRental,
    amount: allocatedAmounts[i] || 0,
    deposit:
      e.explicitDeposit > 0
        ? e.explicitDeposit
        : e.isRental
          ? perRentalDeposit
          : 0,
  }));
}
