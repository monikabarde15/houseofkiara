import React from "react";
import { useLocation, useParams } from "react-router-dom";
import { usePageContent } from "../../hooks/usePageContent";
import DynamicServicePage from "./DynamicServicePage";
import PageNotFound from "../../pages/PageNotFound";

export function DynamicPageRoute({ slug, fallback }) {
  const location = useLocation();
  const isImportStatic =
    new URLSearchParams(location.search).get("import_static") === "1";

  const { pageData, loading } = usePageContent(isImportStatic ? "" : slug);

  if (isImportStatic) {
    return fallback;
  }

  if (loading && !pageData) {
    return <div style={{ minHeight: "65vh", background: "#FAF7F2" }} />;
  }

  if (pageData?.settings?.dynamicPage?.published === true) {
    const dyn = pageData.settings.dynamicPage;
    const normalizedSlug = String(slug || "").replace(/^\/+/, "");
    // Guard against legacy flat-scraped Pricing & Fees payloads saved before structured sides/calculator existed
    const isLegacyFlatPricing =
      normalizedSlug === "pricing-fees" &&
      (!Array.isArray(dyn.sides) || dyn.sides.length === 0) &&
      Array.isArray(dyn.blocks) &&
      dyn.blocks.some(
        (b) =>
          b?.type === "rich" &&
          /what you pay|every charge,\s*at a glance|your order,\s*in\s*numbers/i.test(
            String(b.htmlContent || "")
          )
      );
    // Guard against legacy flat-scraped Seller Guidelines payloads saved before chapter FAQ & .ch-feature extraction
    const isLegacyFlatSeller =
      normalizedSlug === "seller-guidelines" &&
      Array.isArray(dyn.blocks) &&
      !dyn.blocks.some((b) => b?.type === "faq") &&
      dyn.blocks.some(
        (b) =>
          b?.type === "rich" &&
          /two ways to list|keep it with you|before your piece goes live/i.test(
            String(b.htmlContent || "")
          )
      );
    if (isLegacyFlatPricing || isLegacyFlatSeller) {
      return fallback;
    }
    return <DynamicServicePage slug={slug} pageData={pageData} />;
  }

  return fallback;
}

export function CustomSlugDynamicPage() {
  const { slug } = useParams();
  const cleanSlug = String(slug || "").trim().toLowerCase();
  const isReserved =
    !cleanSlug || cleanSlug === "hok_admin" || cleanSlug === "api";
  const { pageData, loading } = usePageContent(
    isReserved ? "" : `/${cleanSlug}`,
  );

  if (isReserved) {
    return <PageNotFound />;
  }

  if (loading && !pageData) {
    return <div style={{ minHeight: "65vh", background: "#FAF7F2" }} />;
  }

  if (pageData?.settings?.dynamicPage?.published === true) {
    return <DynamicServicePage slug={cleanSlug} pageData={pageData} />;
  }

  return <PageNotFound />;
}
