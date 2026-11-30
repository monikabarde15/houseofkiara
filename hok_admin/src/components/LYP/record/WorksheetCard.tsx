// src/components/LYP/record/WorksheetCard.tsx

import React, { useEffect, useRef, useState } from "react";
import {
  Submission,
  Assessment,
  Mode,
  Grade,
  Size,
} from "../types/submission.types";
import { WorksheetGrid } from "./WorksheetGrid";
import { TapeBlock } from "./TapeBlock";
import { StorefrontPreview } from "./StorefrontPreview";
import { inr } from "../utils/formatter";
import { GRADES, MODES } from "../utils/constants";
import { submissionService } from "../services/submissionService";
import { getNextSku } from "../../../services/productApi";
import toast from "react-hot-toast";
import "./styles/WorksheetCard.css";

interface WorksheetCardProps {
  submission: Submission;
  onUpdate: () => void;
  onLocalChange?: (assessment: Assessment) => void;
}

export const WorksheetCard: React.FC<WorksheetCardProps> = ({
  submission,
  onUpdate: _onUpdate,
  onLocalChange,
}) => {
  const getDefaultAssessment = (): Assessment => {
    const existing = submission.assessment;

    const parseCurrency = (val: any): number => {
      if (!val) return 0;
      if (typeof val === "number") return val;
      const clean = String(val).replace(/[^0-9.]/g, "");
      const parsed = parseFloat(clean);
      return isNaN(parsed) ? 0 : parsed;
    };

    const originalPrice = parseCurrency(submission.originalPrice);

    const retailPrice =
      existing && existing.retailPrice > 0
        ? existing.retailPrice
        : originalPrice || 0;
    const minDays =
      existing && existing.minDays > 0 ? existing.minDays : 4;
    const priceStd =
      existing && existing.priceStd > 0 ? existing.priceStd : 0;
    const perDay =
      existing && existing.perDay > 0 ? existing.perDay : 0;
    const priceExt =
      existing && existing.priceExt > 0 ? existing.priceExt : 0;
    const deposit =
      existing && existing.deposit > 0 ? existing.deposit : 0;
    const resalePrice =
      existing && existing.resalePrice > 0 ? existing.resalePrice : 0;
    const minOffer =
      existing && existing.minOffer > 0 ? existing.minOffer : 0;

    const defaultSku =
      submission.decision?.what === "Approved"
        ? (submission as any).sku || existing?.sku || ""
        : "";

    const subMode: Mode =
      submission.intent === "Sell it"
        ? "Preloved"
        : submission.intent === "Rent it"
          ? "Rental"
          : "Rental/Preloved";

    return {
      sku: defaultSku,
      name: existing?.name || submission.piece || "",
      mode: existing?.mode || subMode,
      grade: existing?.grade || "Pristine",
      sizeLabel:
        existing?.sizeLabel ||
        (submission.size as Size) ||
        "Custom / Free Size",
      measurements: existing?.measurements || null,
      priceStd,
      priceExt,
      perDay,
      minDays,
      deposit,
      resalePrice,
      minOffer,
      retailPrice,
      retailVerifiedVia: existing?.retailVerifiedVia || "Retail listing",
      payoutPctRental:
        existing?.payoutPctRental !== undefined ? existing.payoutPctRental : 40,
      payoutPctResale:
        existing?.payoutPctResale !== undefined ? existing.payoutPctResale : 75,
    };
  };

  const isApproved = submission.decision?.what === "Approved";
  const [assessment, setAssessment] = useState<Assessment>(
    getDefaultAssessment(),
  );
  const [previewNextSku, setPreviewNextSku] = useState<string>("");
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<{ subid: string; payload: Assessment } | null>(
    null,
  );
  const lastSubidRef = useRef<string>(submission.subid);

  useEffect(() => {
    if (lastSubidRef.current !== submission.subid) {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (pendingSaveRef.current) {
        const pending = pendingSaveRef.current;
        pendingSaveRef.current = null;
        submissionService
          .updateSubmission(pending.subid, { assessment: pending.payload })
          .catch(() => {});
      }
      lastSubidRef.current = submission.subid;
      const nextInitial = getDefaultAssessment();
      setAssessment(nextInitial);
      if (
        !submission.assessment ||
        submission.assessment.retailPrice === undefined ||
        submission.assessment.minDays === undefined
      ) {
        onLocalChange?.(nextInitial);
      }
    }
  }, [submission.subid]);

  useEffect(() => {
    if (
      !submission.assessment ||
      submission.assessment.retailPrice === undefined ||
      submission.assessment.minDays === undefined
    ) {
      onLocalChange?.(assessment);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (pendingSaveRef.current) {
        const pending = pendingSaveRef.current;
        pendingSaveRef.current = null;
        submissionService
          .updateSubmission(pending.subid, { assessment: pending.payload })
          .catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (isApproved) return;
    let cancelled = false;
    getNextSku()
      .then((sku) => {
        if (!cancelled && sku) setPreviewNextSku(sku);
      })
      .catch(() => {
        // Ignore preview fetch failure
      });
    return () => {
      cancelled = true;
    };
  }, [isApproved, submission.subid]);

  const handleAssessmentChange = (updates: Partial<Assessment>) => {
    const updated = { ...assessment, ...updates };
    const payload: Assessment = {
      ...updated,
      sku: isApproved ? updated.sku : "",
    };
    setAssessment(payload);
    onLocalChange?.(payload);

    const targetSubid = submission.subid;
    pendingSaveRef.current = { subid: targetSubid, payload };
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(async () => {
      saveTimerRef.current = null;
      const toSave = pendingSaveRef.current;
      if (!toSave || toSave.subid !== targetSubid) return;
      pendingSaveRef.current = null;
      try {
        await submissionService.updateSubmission(targetSubid, {
          assessment: toSave.payload,
        });
      } catch (err: any) {
        toast.error("Failed to update assessment pricing");
      }
    }, 650);
  };

  const isCustomSize = assessment.sizeLabel === "Custom / Free Size";
  const mode = assessment.mode;
  const grade = assessment.grade;
  const isFair = grade === "Fair";

  // Calculate meaning lines
  const hasRental = mode === "Rental" || mode === "Rental/Preloved";
  const hasPreloved = mode === "Preloved" || mode === "Rental/Preloved";
  const hasRentalPrice = assessment.priceStd > 0 || assessment.priceExt > 0;
  const hasPrelovedPrice = assessment.resalePrice > 0;

  return (
    <div className="worksheet-card card">
      <div className="worksheet-header">
        <span className="worksheet-title">Assessment & Pricing Worksheet</span>
        <span className="worksheet-note">
          Approving turns exactly this into the Draft product
        </span>
      </div>

      <div className="card-bd">
        <WorksheetGrid
          assessment={assessment}
          submission={submission}
          previewSku={previewNextSku}
          onChange={handleAssessmentChange}
        />

        {/* Tape Block - hidden until Custom size */}
        {isCustomSize && (
          <TapeBlock
            measurements={assessment.measurements}
            onChange={(measurements) =>
              handleAssessmentChange({ measurements })
            }
          />
        )}

        {/* Storefront Preview */}
        {isCustomSize && (
          <StorefrontPreview
            measurements={assessment.measurements}
            sizeLabel={assessment.sizeLabel}
          />
        )}

        {/* Meaning Line */}
        {(() => {
          const stdDays = Math.max(1, Number(assessment.minDays) || 4);
          const rentalListerPct = Math.min(
            100,
            Math.max(0, Number(assessment.payoutPctRental ?? 40)),
          );
          const rentalHokPct = Math.max(0, 100 - rentalListerPct);
          const rentalListerAmt = Math.round(
            assessment.priceStd * (rentalListerPct / 100),
          );
          const rentalHokAmt = Math.max(
            0,
            assessment.priceStd - rentalListerAmt,
          );
          const rentalGst = Math.round(assessment.priceStd * 0.18);

          const resaleListerPct = Math.min(
            100,
            Math.max(0, Number(assessment.payoutPctResale ?? 75)),
          );
          const resaleHokPct = Math.max(0, 100 - resaleListerPct);
          const resaleListerAmt = Math.round(
            assessment.resalePrice * (resaleListerPct / 100),
          );
          const resaleHokAmt = Math.max(
            0,
            assessment.resalePrice - resaleListerAmt,
          );
          const resaleGst = Math.round(assessment.resalePrice * 0.05);

          return (
            <div className="worksheet-meaning">
              {hasRental && (
                <div className="meaning-line">
                  {hasRentalPrice ? (
                    <>
                      Per standard rental ({stdDays}d): lister earns{" "}
                      <strong>{inr(rentalListerAmt)}</strong> ({rentalListerPct}
                      %) · HOK <strong>{inr(rentalHokAmt)}</strong> (
                      {rentalHokPct}%) · customer pays{" "}
                      <strong>{inr(assessment.priceStd)}</strong> + 18% GST (
                      <strong>{inr(assessment.priceStd + rentalGst)}</strong>{" "}
                      total) · deposit{" "}
                      <strong>
                        {assessment.deposit > 0
                          ? inr(assessment.deposit)
                          : "not set"}
                      </strong>
                      {assessment.deposit > 0 ? " on WhatsApp/UPI" : ""}
                    </>
                  ) : (
                    <span className="meaning-line-empty">
                      No rental pricing yet — enter Per Extra Day or Rental
                      Standard ({stdDays} days); the Draft holds publish until
                      pricing is set.
                    </span>
                  )}
                </div>
              )}

              {hasPreloved && (
                <div className="meaning-line">
                  {hasPrelovedPrice ? (
                    <>
                      On preloved sale: lister earns{" "}
                      <strong>{inr(resaleListerAmt)}</strong> ({resaleListerPct}
                      %) · HOK <strong>{inr(resaleHokAmt)}</strong> (
                      {resaleHokPct}%) · customer pays{" "}
                      <strong>{inr(assessment.resalePrice)}</strong> + 5% GST (
                      <strong>{inr(assessment.resalePrice + resaleGst)}</strong>{" "}
                      total)
                      {assessment.minOffer > 0 &&
                        ` · offers floor ${inr(assessment.minOffer)}`}
                    </>
                  ) : (
                    <span className="meaning-line-empty">
                      No preloved price yet — enter Preloved Listed Price before
                      publishing.
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
};
