// src/components/LYP/record/WorksheetGrid.tsx

import React from "react";
import {
  Submission,
  Assessment,
  Mode,
  Grade,
  Size,
  VerificationMethod,
} from "../types/submission.types";
import { GRADES, MODES, SIZES, VERIFICATION_METHODS } from "../utils/constants";
import { inr } from "../utils/formatter";
import "./styles/WorksheetGrid.css";

interface WorksheetGridProps {
  assessment: Assessment;
  submission: Submission;
  previewSku?: string;
  onChange: (updates: Partial<Assessment>) => void;
}

export const WorksheetGrid: React.FC<WorksheetGridProps> = ({
  assessment,
  submission,
  previewSku = "",
  onChange,
}) => {
  const isApproved = submission.decision?.what === "Approved";
  const displayedSku = isApproved
    ? assessment.sku || (submission as any).sku || ""
    : previewSku || "";
  const EXTENDED_DAYS = 7;
  const minDays = Math.max(1, Number(assessment.minDays) || 4);
  const rentalPct = Math.min(
    100,
    Math.max(0, Number(assessment.payoutPctRental ?? 40)),
  );
  const prelovedPct = Math.min(
    100,
    Math.max(0, Number(assessment.payoutPctResale ?? 75)),
  );
  const parseNonNeg = (raw: string) => {
    const n = parseFloat(raw);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const isFair = assessment.grade === "Fair";
  const isRental =
    assessment.mode === "Rental" || assessment.mode === "Rental/Preloved";
  const isPreloved =
    assessment.mode === "Preloved" || assessment.mode === "Rental/Preloved";
  const isCustomSize = assessment.sizeLabel === "Custom / Free Size";

  const isRentalDeviation = rentalPct !== 40;
  const isPrelovedDeviation = prelovedPct !== 75;

  const rentalListerAmt = Math.round(assessment.priceStd * (rentalPct / 100));
  const rentalHokAmt = Math.max(0, assessment.priceStd - rentalListerAmt);
  const prelovedListerAmt = Math.round(
    assessment.resalePrice * (prelovedPct / 100),
  );
  const prelovedHokAmt = Math.max(0, assessment.resalePrice - prelovedListerAmt);

  const handleModeChange = (mode: Mode) => {
    if (isFair && (mode === "Preloved" || mode === "Rental/Preloved")) {
      // Fair grade forces Rental mode
      onChange({ mode: "Rental" });
      return;
    }
    onChange({ mode });
  };

  const handleGradeChange = (grade: Grade) => {
    if (
      grade === "Fair" &&
      (assessment.mode === "Preloved" || assessment.mode === "Rental/Preloved")
    ) {
      // Fair grade forces Rental mode
      onChange({ grade, mode: "Rental" });
    } else {
      onChange({ grade });
    }
  };

  return (
    <div className="ws-grid">
      {/* SKU */}
      <div className="ws-field ws-field-sku">
        <label className="fld-label">SKU</label>
        <div className="ws-sku-row">
          <input
            type="text"
            readOnly
            disabled
            className="fld-input ws-disabled"
            value={displayedSku}
            placeholder="Loading next SKU (HOK-10001+)..."
          />
        </div>
        <div className="fhint">
          Next SKU preview (HOK-10001+ format). Non-editable — not saved or
          added to Products until Admin clicks Approve &amp; Create Draft.
        </div>
      </div>

      {/* Storefront Name */}
      <div className="ws-field">
        <label className="fld-label">Storefront Name</label>
        <input
          type="text"
          className="fld-input"
          value={assessment.name || submission.piece || ""}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </div>

      {/* Mode */}
      <div className="ws-field">
        <label className="fld-label">Mode</label>
        <select
          className={`fld-input ${isFair ? "ws-disabled" : ""}`}
          value={assessment.mode}
          onChange={(e) => handleModeChange(e.target.value as Mode)}
          disabled={isFair}
        >
          {MODES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        {isFair && (
          <div className="fhint fhint-terra">
            Fair grade is rental-only — Preloved stays off until the grade
            improves at authentication.
          </div>
        )}
      </div>

      {/* Our Grade */}
      <div className="ws-field">
        <label className="fld-label">Our Grade — first read</label>
        <div className="fhint fhint-echo">
          They chose “{submission.selfGrade || "— not self-graded"}”
        </div>
        <select
          className="fld-input"
          value={assessment.grade}
          onChange={(e) => handleGradeChange(e.target.value as Grade)}
        >
          {GRADES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        {isFair && (
          <div className="fhint fhint-terra">
            Fair grade is rental-only — Preloved stays off until the grade
            improves at authentication.
          </div>
        )}
      </div>

      {/* Size */}
      <div className="ws-field">
        <label className="fld-label">Size — as verified</label>
        <div className="fhint fhint-echo">
          Lister said “{submission.size || "—"}” — corrections from the call
          land here and flow to the Draft.
        </div>
        <select
          className="fld-input"
          value={assessment.sizeLabel}
          onChange={(e) => onChange({ sizeLabel: e.target.value as Size })}
        >
          {SIZES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Rental — Standard (minDays) */}
      <div className="ws-field">
        <label className="fld-label">Rental — Standard ({minDays} days)</label>
        <input
          type="number"
          min="0"
          disabled={!isRental}
          className={`fld-input ${!isRental ? "ws-disabled" : ""}`}
          value={assessment.priceStd || ""}
          onChange={(e) => {
            const priceStd = parseNonNeg(e.target.value);
            const perDay = priceStd > 0 ? Math.round(priceStd / minDays) : 0;
            const priceExt =
              perDay > 0 ? Math.round(perDay * EXTENDED_DAYS) : 0;
            onChange({
              priceStd,
              perDay,
              priceExt,
            });
          }}
          placeholder="0"
        />
        <div className="fhint">
          {!isRental
            ? "Rental mode is off"
            : assessment.priceStd > 0
              ? `Customer pays ${inr(assessment.priceStd)} + 18% GST (${inr(Math.round(assessment.priceStd * 0.18))}) = ${inr(Math.round(assessment.priceStd * 1.18))}`
              : `Auto-calculated as ${minDays} × Per-Day Rate (editable). Customer pays + 18% GST.`}
        </div>
      </div>

      {/* Rental — Extended (7 days) */}
      <div className="ws-field">
        <label className="fld-label">
          Rental — Extended ({EXTENDED_DAYS} days)
        </label>
        <input
          type="number"
          min="0"
          disabled={!isRental}
          className={`fld-input ${!isRental ? "ws-disabled" : ""}`}
          value={assessment.priceExt || ""}
          onChange={(e) =>
            onChange({ priceExt: parseNonNeg(e.target.value) })
          }
          placeholder="0"
        />
        <div className="fhint">
          {!isRental
            ? "Rental mode is off"
            : assessment.perDay > 0
              ? `Auto-calculated as ${EXTENDED_DAYS} × ${inr(assessment.perDay)} = ${inr(assessment.perDay * EXTENDED_DAYS)} (editable)`
              : `Auto-calculated as ${EXTENDED_DAYS} × Per-Day Rate (editable).`}
        </div>
      </div>

      {/* Per Extra Day */}
      <div className="ws-field">
        <label className="fld-label">Per Extra Day</label>
        <input
          type="number"
          min="0"
          disabled={!isRental}
          className={`fld-input ${!isRental ? "ws-disabled" : ""}`}
          value={assessment.perDay || ""}
          onChange={(e) => {
            const perDay = parseNonNeg(e.target.value);
            onChange({
              perDay,
              priceStd: perDay > 0 ? Math.round(perDay * minDays) : 0,
              priceExt: perDay > 0 ? Math.round(perDay * EXTENDED_DAYS) : 0,
            });
          }}
          placeholder="0"
        />
        <div className="fhint">
          {!isRental
            ? "Rental mode is off"
            : `Drives Standard (×${minDays}) & Extended (×${EXTENDED_DAYS}) automatically — both remain editable.`}
        </div>
      </div>

      {/* Deposit */}
      <div className="ws-field">
        <label className="fld-label">Deposit</label>
        <input
          type="number"
          min="0"
          disabled={!isRental}
          className={`fld-input ${!isRental ? "ws-disabled" : ""}`}
          value={assessment.deposit || ""}
          onChange={(e) =>
            onChange({ deposit: parseNonNeg(e.target.value) })
          }
          placeholder="0"
        />
        <div className="fhint">
          {!isRental
            ? "Rental mode is off"
            : assessment.deposit > 0 && assessment.retailPrice > 0
              ? `Collected & released on WhatsApp / UPI · ${Math.round((assessment.deposit / assessment.retailPrice) * 100)}% of verified retail`
              : "Collected & released on WhatsApp / UPI"}
        </div>
      </div>

      {/* Preloved — Listed Price */}
      <div className="ws-field">
        <label className="fld-label">Preloved — Listed Price</label>
        <input
          type="number"
          min="0"
          disabled={!isPreloved}
          className={`fld-input ${!isPreloved ? "ws-disabled" : ""}`}
          value={assessment.resalePrice || ""}
          onChange={(e) =>
            onChange({ resalePrice: parseNonNeg(e.target.value) })
          }
          placeholder="0"
        />
        <div className="fhint">
          {!isPreloved
            ? "Preloved mode is off"
            : assessment.resalePrice > 0
              ? `Customer pays ${inr(assessment.resalePrice)} + 5% GST (${inr(Math.round(assessment.resalePrice * 0.05))}) = ${inr(Math.round(assessment.resalePrice * 1.05))}${
                  assessment.retailPrice > 0
                    ? ` · ${Math.round(((assessment.retailPrice - assessment.resalePrice) / assessment.retailPrice) * 100)}% off retail`
                    : ""
                }`
              : "Customer pays this + 5% GST"}
        </div>
      </div>

      {/* Min Acceptable Offer */}
      <div className="ws-field">
        <label className="fld-label">Min Acceptable Offer</label>
        <input
          type="number"
          min="0"
          disabled={!isPreloved}
          className={`fld-input ${!isPreloved ? "ws-disabled" : ""}`}
          value={assessment.minOffer || ""}
          onChange={(e) =>
            onChange({ minOffer: parseNonNeg(e.target.value) })
          }
          placeholder="0"
        />
        <div
          className={`fhint ${
            isPreloved &&
            assessment.resalePrice > 0 &&
            assessment.minOffer > assessment.resalePrice
              ? "fhint-terra"
              : ""
          }`}
        >
          {!isPreloved
            ? "Preloved mode is off"
            : assessment.resalePrice > 0 && assessment.minOffer > 0
              ? assessment.minOffer > assessment.resalePrice
                ? "Min offer is above Preloved Listed Price"
                : `${Math.round((assessment.minOffer / assessment.resalePrice) * 100)}% of listed price`
              : "Make an Offer floor — Preloved only"}
        </div>
      </div>

      {/* Original Purchase Price — verified */}
      <div className="ws-field">
        <label className="fld-label">Original Purchase Price — verified</label>
        <input
          type="number"
          min="0"
          className="fld-input"
          value={assessment.retailPrice || ""}
          onChange={(e) =>
            onChange({ retailPrice: parseNonNeg(e.target.value) })
          }
          placeholder="0"
        />
        <div className="fhint">
          Lister claimed {submission.originalPrice || "—"} · bought{" "}
          {submission.yearOfPurchase || "—"} — this becomes the storefront
          strike-through.
        </div>
      </div>

      {/* Verified via */}
      <div className="ws-field">
        <label className="fld-label">Verified via</label>
        <select
          className="fld-input"
          value={assessment.retailVerifiedVia || ""}
          onChange={(e) =>
            onChange({
              retailVerifiedVia: (e.target.value as VerificationMethod) || null,
            })
          }
        >
          <option value="">— not yet verified</option>
          {VERIFICATION_METHODS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {/* Lister % — Rental */}
      <div className={`ws-field ${isRentalDeviation ? "ws-dev" : ""}`}>
        <label className="fld-label">Lister % — Rental</label>
        <input
          type="number"
          disabled={!isRental}
          className={`fld-input ${!isRental ? "ws-disabled" : ""}`}
          value={assessment.payoutPctRental ?? 40}
          onChange={(e) => {
            const v =
              e.target.value === ""
                ? 0
                : Math.min(100, Math.max(0, parseFloat(e.target.value) || 0));
            onChange({ payoutPctRental: v });
          }}
          min="0"
          max="100"
        />
        {isRental && assessment.priceStd > 0 && (
          <div className="fhint">
            Lister: {inr(rentalListerAmt)} ({rentalPct}%) · HOK:{" "}
            {inr(rentalHokAmt)} ({100 - rentalPct}%)
          </div>
        )}
        {isRentalDeviation && (
          <div className="ws-devnote">
            Non-standard split — platform standard is 40
          </div>
        )}
      </div>

      {/* Lister % — Preloved */}
      <div className={`ws-field ${isPrelovedDeviation ? "ws-dev" : ""}`}>
        <label className="fld-label">Lister % — Preloved</label>
        <input
          type="number"
          disabled={!isPreloved}
          className={`fld-input ${!isPreloved ? "ws-disabled" : ""}`}
          value={assessment.payoutPctResale ?? 75}
          onChange={(e) => {
            const v =
              e.target.value === ""
                ? 0
                : Math.min(100, Math.max(0, parseFloat(e.target.value) || 0));
            onChange({ payoutPctResale: v });
          }}
          min="0"
          max="100"
        />
        {isPreloved && assessment.resalePrice > 0 && (
          <div className="fhint">
            Lister: {inr(prelovedListerAmt)} ({prelovedPct}%) · HOK:{" "}
            {inr(prelovedHokAmt)} ({100 - prelovedPct}%)
          </div>
        )}
        {isPrelovedDeviation && (
          <div className="ws-devnote">
            Non-standard split — platform standard is 75
          </div>
        )}
      </div>

      {/* Min Days */}
      <div className="ws-field">
        <label className="fld-label">Min Days</label>
        <input
          type="number"
          disabled={!isRental}
          className={`fld-input ${!isRental ? "ws-disabled" : ""}`}
          value={minDays}
          onChange={(e) => {
            const raw = parseInt(e.target.value, 10);
            const nextMinDays = Number.isFinite(raw) && raw >= 1 ? raw : 1;
            if (assessment.perDay > 0) {
              onChange({
                minDays: nextMinDays,
                priceStd: Math.round(assessment.perDay * nextMinDays),
                priceExt: Math.round(assessment.perDay * EXTENDED_DAYS),
              });
            } else if (assessment.priceStd > 0) {
              const derivedPerDay = Math.round(assessment.priceStd / nextMinDays);
              onChange({
                minDays: nextMinDays,
                perDay: derivedPerDay,
                priceExt: Math.round(derivedPerDay * EXTENDED_DAYS),
              });
            } else {
              onChange({ minDays: nextMinDays });
            }
          }}
          min="1"
        />
        <div className="fhint">
          {!isRental
            ? "Rental mode is off"
            : `Standard window days — updates Rental — Standard (${minDays} × Per-Day Rate).`}
        </div>
      </div>
    </div>
  );
};
