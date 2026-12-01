import React from "react";
import { useNavigate } from "react-router-dom";
import categoriesData from "../../../data/home/categoriesData";

import SectionEyebrow from "../../shared/SectionEyebrow";
import SectionTitle from "../../shared/SectionTitle";
import ViewAllLink from "../../shared/ViewAllLink";
import { renderHeadline } from "../../../utils/headlineParser";
import {
  buildCategoryFilterUrl,
  normalizeCategoryViewAllLink,
} from "../../../services/categoryApi";

const CategoryTile = ({ category, isFeatured = false, fallbackCta = "Shop Now" }) => {
  const navigate = useNavigate();
  const categoryUrl = buildCategoryFilterUrl(category.variant || category.name);
  const ratio = isFeatured ? 65 : 132;
  const ctaLabel = category.cta || fallbackCta;

  const handleCategoryClick = (event) => {
    event.preventDefault();
    navigate(categoryUrl);

    setTimeout(() => {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }, 0);
  };

  return (
    <div
      className={`desk-category-col ${
        isFeatured ? "desk-category-xs12 desk-category-sm8" : "desk-category-xs6 desk-category-sm4"
      }`}
    >
      <div className="desk-category-prel desk-category-gutter">
        <a
          href={categoryUrl}
          className="desk-category-tile"
          onClick={handleCategoryClick}
        >
          <div className="desk-category-prel">
            <div
              className="desk-category-ratio-wrapper"
              style={{ paddingTop: `${ratio}%` }}
            >
              <div className="desk-category-loader">
                <img
                  src={category.desktopImage}
                  alt={category.name}
                  className="desk-category-image"
                  loading="lazy"
                />
                <div className="desk-category-shimmer" />
              </div>
            </div>
            <div className="desk-category-overlay" />
          </div>

          <div className="desk-category-content">
            <span className="desk-category-title">{category.name}</span>
            <span className="desk-category-cta">{ctaLabel}</span>
          </div>
        </a>
      </div>
    </div>
  );
};

const DesktopCategories = ({ data }) => {
  const categories = data || categoriesData;
  const eyebrow = categories.eyebrow || categoriesData.eyebrow;
  const heading = categories.heading || categoriesData.title || "Shop by *Category*";
  const viewAllText = categories.viewAll?.text || categories.viewAll?.lbl || "View All →";
  const viewAllHref = normalizeCategoryViewAllLink(categories.viewAll?.link || categories.viewAll?.url);
  const ctaFallback = categories.ctaLbl || "Shop Now";
  const rowOne = categories.rowOne && categories.rowOne.length > 0 ? categories.rowOne : categoriesData.rowOne;
  const rowTwo = categories.rowTwo && categories.rowTwo.length > 0 ? categories.rowTwo : categoriesData.rowTwo;
  const categoryTiles = [...rowOne, ...rowTwo];

  return (
    <section className="desk-categories">
      <div className="desk-categories-header">
        <div className="desk-categories-header-left">
          <SectionEyebrow text={eyebrow} />
          <SectionTitle>
            {renderHeadline(heading, "em")}
          </SectionTitle>
        </div>
        <ViewAllLink text={viewAllText} href={viewAllHref} />
      </div>

      <div className="desk-categories-grid">
        {categoryTiles.map((category, index) => (
          <CategoryTile
            key={category.id || `${category.name}-${index}`}
            category={category}
            isFeatured={index === 0}
            fallbackCta={ctaFallback}
          />
        ))}
      </div>
    </section>
  );
};

export default DesktopCategories;
