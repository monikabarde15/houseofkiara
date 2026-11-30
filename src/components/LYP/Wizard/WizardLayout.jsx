import React, { useState, useEffect } from "react";
import "../../../styles/LYP/wizard/wizardLayout.css";
import useAuthStore from "../../../store/authStore";

import Step1 from "./FormPanels/Step1";
import Step2 from "./FormPanels/Step2";
import Step3 from "./FormPanels/Step3";
import Step4 from "./FormPanels/Step4";
import SuccessPanel from "./SuccessPanel";

// SIDEBAR

import Timeline from "./Sidebar/Timeline";
import CommissionCard from "./Sidebar/CommissionCard";
import Testimonial from "./Sidebar/Testimonial";
import FAQ from "./Sidebar/FAQ";

const WizardLayout = ({ step, setStep, submitted, setSubmitted }) => {
  const [isEditMode, setIsEditMode] = useState(false);
  const [formData, setFormData] = useState({
    full_name: "",
    city: "",
    email: "",
    mobile: "",
    piece_type: "",
    designer: "",
    color: "",
    size: "",
    original_price: "",
    condition: "",
    outcome: "",
  });

  const [photos, setPhotos] = useState([]);
  const [direction, setDirection] = useState("forward"); // DIRECTION STATE
  const authUser = useAuthStore((s) => s.user);

  useEffect(() => {
    if (!authUser) return;
    const rawDigits = String(authUser.phone || authUser.mobile || "").replace(/\D/g, "");
    const cleanPhone = rawDigits.length >= 10 ? rawDigits.slice(-10) : rawDigits;
    const authEmail = String(authUser.email || "").trim();
    const validEmail = authEmail && !authEmail.endsWith("@temp.com") ? authEmail : "";
    const authName = String(authUser.name || "").trim();
    const validName = authName && authName.toLowerCase() !== "user" ? authName : "";
    const authCity = String(authUser.city || authUser.location || "").trim();

    setFormData((prev) => ({
      ...prev,
      full_name: prev.full_name || validName,
      email: prev.email || validEmail,
      mobile: prev.mobile || cleanPhone,
      city: prev.city || authCity,
    }));
  }, [authUser]);

  const steps = [
    { id: 1, label: "Your Details" },
    { id: 2, label: "About the Piece" },
    { id: 3, label: "Photos" },
    { id: 4, label: "Review & Submit" },
  ];

  const goToStep = (targetStep) => {
    if (targetStep === step) return;

    // 🔓 EDIT MODE → free navigation
    if (isEditMode) {
      setDirection(targetStep > step ? "forward" : "backward");
      setStep(targetStep);
      return;
    }

    // 🧱 FLOW MODE → only backward allowed
    if (targetStep > step) return;

    setDirection("backward");
    setStep(targetStep);
  };

  //  Going Forward and Backward
  const goNext = (nextStep) => {
    setDirection("forward");
    setStep(nextStep);

    // 🔥 Activate edit mode when reaching Step 4
    if (nextStep === 4) {
      setIsEditMode(true);
    }
  };

  const goBack = (prevStep) => {
    setDirection("backward");
    setStep(prevStep);
  };

  // scroll function
  const scrollToWizardTop = (isSuccess = false) => {
    const el = document.getElementById("progWrap");

    if (el) {
      const yOffset = isSuccess ? -20 : -120;

      const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;

      window.scrollTo({
        top: y,
        behavior: "smooth",
      });
    }
  };

  useEffect(() => {
    scrollToWizardTop(submitted); // ✅ THIS is important
  }, [step, submitted]);

  return (
    <section
      id="progWrap"
      className={`lyp-wizard ${submitted ? "submitted" : ""}`}
    >
      {/* ================= GRID ================= */}
      <div className="lyp-wizard__grid">
        {/* LEFT */}
        <div className="lyp-wizard__left">
          {/* ================= STEP TABS ================= */}
          <div className="lyp-wizard-header">
            <div className="lyp-wizard-tabs">
              {steps.map((s) => {
                const isActive = !submitted && step === s.id;
                const isDone = isEditMode || step > s.id;
                const isLocked = !isEditMode && step < s.id;

                return (
                  <div
                    key={s.id}
                    className={`lyp-tab-item 
                  ${isActive ? "active" : ""} 
                  ${isDone ? "done" : ""} 
                  ${isLocked ? "locked" : ""}
                `}

                    onClick={() => goToStep(s.id)} // Go back on step click
                  >
                    <div className="lyp-tab-left">
                      <div className="lyp-tab-circle">
                        {isDone ? "✓" : s.id}
                      </div>

                      <div className="lyp-tab-text">
                        <div className="lyp-tab-step">STEP {s.id}</div>
                        <div className="lyp-tab-label">{s.label}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="lyp-tab-line">
              <div
                className="lyp-tab-line-fill"
                style={{
                  width: `${
                    submitted ? 100 : ((step - 1) / (steps.length - 1)) * 100
                  }%`,
                }}
              />
            </div>
          </div>

          {/* PANEL */}
          <div className="lyp-wizard__panel">
            <div className={`step-container direction-${direction}`}>
              <div key={submitted ? "success" : step} className="step-panel">
                {!submitted ? (
                  <>
                    {step === 1 && (
                      <Step1
                        formData={formData}
                        setFormData={setFormData}
                        onNext={() => goNext(2)}
                      />
                    )}

                    {step === 2 && (
                      <Step2
                        formData={formData}
                        setFormData={setFormData}
                        onNext={() => goNext(3)}
                        onBack={() => goBack(1)}
                      />
                    )}

                    {step === 3 && (
                      <Step3
                        photos={photos}
                        setPhotos={setPhotos}
                        onNext={() => goNext(4)}
                        onBack={() => goBack(2)}
                      />
                    )}

                    {step === 4 && (
                      <Step4
                        formData={formData}
                        photos={photos}
                        onBack={(targetStep) => goBack(targetStep)}
                        setSubmitted={setSubmitted}
                      />
                    )}
                  </>
                ) : (
                  <SuccessPanel />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR*/}
        <div className="lyp-wizard__right">
          <div className="lyp-sidebar">
            {/* Block 1 — Timeline */}
            <Timeline submitted={submitted} />

            {/* Block 2 — Commission */}
            <CommissionCard />

            {/* Block 3 — Testimonial */}
            <Testimonial />

            {/* Block 4 — FAQ */}
            <FAQ />
          </div>
        </div>
      </div>
    </section>
  );
};

export default WizardLayout;
