import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  enhanceDynamicRichHtml,
  sanitizeRichHtml,
} from "../../utils/sanitizeRichHtml";
import "../../styles/custom-page-sections.css";
import "../../styles/dynamic-service-page.css";

const WHATSAPP_NUMBER = "919301980041";

const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,400&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400&family=Lora:ital,wght@0,400;0,500;0,600;1,400&family=DM+Sans:wght@300;400;500;600;700&family=Inter:wght@300;400;500;600;700&family=Plus+Jakarta+Sans:wght@300;400;500;600;700&family=Lato:wght@300;400;700&display=swap";

const formatInr = (val) => `₹${Math.round(Number(val) || 0).toLocaleString("en-IN")}`;

function renderHeroTitleWithItalic(title, italicWord) {
  const t = String(title || "");
  const it = String(italicWord || "").trim();
  if (!it) return t;
  const idx = t.toLowerCase().indexOf(it.toLowerCase());
  if (idx < 0) return t;
  return (
    <>
      {t.slice(0, idx)}
      <em>{t.slice(idx, idx + it.length)}</em>
      {t.slice(idx + it.length)}
    </>
  );
}

function ChevronIcon({ className = "hok-dyn-faq-chev" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function DynamicArchIcon() {
  return (
    <svg className="hok-dyn-arch-svg" viewBox="0 0 80 112" aria-hidden="true">
      <path d="M5 111V47C5 23 21 7 40 2c19 5 35 21 35 45v64" />
      <path className="is-in" d="M15 111V51c0-17 11-30 25-35 14 5 25 18 25 35v60" />
      <path d="M40 2v9" />
      <path className="is-in" d="M28 111V70c0-7 5-12 12-15 7 3 12 8 12 15v41" />
    </svg>
  );
}

function WhatsAppSvg({ className = "" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M17.5 14.4c-.3-.1-1.7-.8-2-1-.3-.1-.5-.1-.7.2-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.2-1.4-.5-2.6-1.6-.9-.8-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7.1-.1.3-.4.5-.6.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5s-.7-1.7-1-2.3c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.4-1.2 1.2-1.2 2.9s1.2 3.4 1.4 3.6c.2.3 2.4 3.7 5.9 5.2.8.4 1.5.6 2 .8.8.3 1.6.2 2.2.1.7-.1 2.1-.9 2.4-1.7.3-.8.3-1.6.2-1.7-.1-.2-.3-.3-.6-.4zM12 2C6.5 2 2 6.5 2 12c0 2 .6 3.8 1.6 5.3L2 22l4.8-1.6C8.2 21.4 10 22 12 22c5.5 0 10-4.5 10-10S17.5 2 12 2z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.35-4.35" />
    </svg>
  );
}

function LinkCopyIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

const PLAN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PLAN_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function DynamicRentalPlanner() {
  const defaultDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split("T")[0];
  }, []);
  const minDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  }, []);
  const [eventDate, setEventDate] = useState(defaultDate);
  const [windowDays, setWindowDays] = useState(4);

  const timeline = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let ev = new Date(eventDate);
    if (Number.isNaN(ev.getTime())) {
      ev = new Date();
      ev.setDate(today.getDate() + 30);
    }
    ev.setHours(0, 0, 0, 0);
    const peak = [0, 1, 3, 4, 5, 10, 11].includes(ev.getMonth());
    const bookBy = new Date(ev);
    bookBy.setDate(ev.getDate() - (peak ? 28 : 10));
    const isUrgent = bookBy <= today;
    const arrives = new Date(ev);
    arrives.setDate(ev.getDate() - 2);
    const isArrivesClose = arrives <= today;
    const collected = new Date(arrives);
    collected.setDate(arrives.getDate() + (windowDays - 1));
    const dep = new Date(collected);
    dep.setDate(collected.getDate() + 1);
    let added = 0;
    while (added < 5) {
      dep.setDate(dep.getDate() + 1);
      if (dep.getDay() !== 0 && dep.getDay() !== 6) added += 1;
    }
    const fmt = (dt) => ({
      dayMonth: `${dt.getDate()} ${PLAN_MONTHS[dt.getMonth()]}`,
      weekday: PLAN_DAYS[dt.getDay()],
    });
    const note = isArrivesClose
      ? "This date is very close. Message us and we’ll check what can still reach you in time."
      : isUrgent
      ? "Your event is close, so it’s best to book today."
      : peak
      ? "Peak wedding season: the most loved pieces go early, so we suggest booking 3 to 4 weeks ahead."
      : "";
    return {
      note,
      steps: [
        { num: 1, label: "Book by", date: fmt(isUrgent ? today : bookBy), isUrgent },
        { num: 2, label: "Arrives", date: fmt(arrives) },
        { num: 3, label: "Your event", date: fmt(ev), isEvent: true },
        { num: 4, label: "Collected", date: fmt(collected) },
        { num: 5, label: "Deposit back by", date: fmt(dep) },
      ],
    };
  }, [eventDate, windowDays]);

  return (
    <div className="hok-dyn-planner" role="region" aria-label="Your rental date by date planner">
      <div className="hok-dyn-plan-top">
        <div>
          <h3 className="hok-dyn-plan-ttl">
            Your rental, <em>date by date</em>
          </h3>
          {timeline.note && (
            <p className="hok-dyn-plan-note" role="status" aria-live="polite">
              {timeline.note}
            </p>
          )}
        </div>
        <div className="hok-dyn-plan-ctl">
          <label htmlFor="hok-dyn-event-date" className="hok-dyn-plan-lbl">
            Your event date
          </label>
          <input
            id="hok-dyn-event-date"
            type="date"
            min={minDate}
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            className="hok-dyn-plan-input"
          />
          <div className="hok-dyn-plan-win" role="radiogroup" aria-label="Rental window duration">
            <button
              type="button"
              role="radio"
              aria-checked={windowDays === 4}
              onClick={() => setWindowDays(4)}
            >
              Standard · 4 days
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={windowDays === 7}
              onClick={() => setWindowDays(7)}
            >
              Extended · 7 days
            </button>
          </div>
        </div>
      </div>

      <div className="hok-dyn-plan-steps">
        <div className="hok-dyn-plan-track" aria-hidden="true" />
        <div className="hok-dyn-plan-window-bar" aria-hidden="true" />
        {timeline.steps.map((s) => (
          <div
            key={s.num}
            className={`hok-dyn-plan-step${s.isEvent ? " is-event" : ""}${s.isUrgent ? " is-urgent" : ""}`}
          >
            <div className="hok-dyn-plan-circle">{s.num}</div>
            <span className="hok-dyn-plan-slbl">{s.label}</span>
            <strong className="hok-dyn-plan-date">{s.date.dayMonth}</strong>
            <span className="hok-dyn-plan-day">{s.date.weekday}</span>
          </div>
        ))}
      </div>

      <p className="hok-dyn-plan-foot">
        Your piece reaches you 2 days before your event and your window starts that day. We collect it
        within 24 hours of your window ending, inspect it within 24 hours, and refund your deposit
        within 3 to 5 business days. Exact dates are confirmed at checkout.
      </p>
    </div>
  );
}

export default function DynamicServicePage({ slug, pageData }) {
  const navigate = useNavigate();
  const location = useLocation();
  const pageRef = useRef(null);
  const searchWrapRef = useRef(null);
  const flashTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  const dyn = pageData?.settings?.dynamicPage || {};
  const styleCfg = pageData?.settings?.style || {};
  const animationsEnabled = dyn.enableAnimations !== false;
  const showScrollProgress = dyn.showScrollProgress !== false && animationsEnabled;
  const sides = Array.isArray(dyn.sides) ? dyn.sides : [];
  const visibleSides = sides.filter((s) => !s.isHiddenCard);
  const sidesStyle = dyn.sidesStyle || "bar";
  const sidesLabel = dyn.sidesLabel || "Or choose where you are";
  const faqLayout = dyn.faqLayout === "split-reading" ? "split-reading" : "accordion";
  const hasSides = sides.length > 0;
  const popularLinks = Array.isArray(dyn.popularLinks) ? dyn.popularLinks : [];

  const [openFaqIds, setOpenFaqIds] = useState(() => new Set());
  const [activeTabByBlock, setActiveTabByBlock] = useState({});
  const [calcStateByBlock, setCalcStateByBlock] = useState({});
  const [activeSide, setActiveSide] = useState(() => sides[0]?.id || "all");
  const [activeSectionId, setActiveSectionId] = useState("");
  const [activeSplitSecId, setActiveSplitSecId] = useState("");
  const [activeSplitQId, setActiveSplitQId] = useState("");
  const [splitVotes, setSplitVotes] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [flashId, setFlashId] = useState("");
  const [toastMsg, setToastMsg] = useState("");
  const [mobileLedgerCol, setMobileLedgerCol] = useState(0);
  const [scrollPct, setScrollPct] = useState(0);

  const displayTitle =
    String(dyn.title || "").trim() ||
    String(pageData?.title || "").trim() ||
    String(slug || "")
      .replace(/^\/+/, "")
      .replace(/[-_]/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase()) ||
    "House of Kaira";

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.title = `${displayTitle} | House of Kaira`;
    if (
      (styleCfg.headingFont || styleCfg.bodyFont) &&
      !document.getElementById("hok-dynamic-google-fonts")
    ) {
      const link = document.createElement("link");
      link.id = "hok-dynamic-google-fonts";
      link.rel = "stylesheet";
      link.href = GOOGLE_FONTS_HREF;
      document.head.appendChild(link);
    }
  }, [displayTitle, styleCfg.headingFont, styleCfg.bodyFont]);

  const toggleFaq = (qId) => {
    setOpenFaqIds((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  };

  const bgColor = styleCfg.bgColor || "#FAF7F2";
  const textColor = styleCfg.textColor || "#1E1412";
  const accentColor = styleCfg.accentColor || "#C5A880";
  const headingFont = styleCfg.headingFont || "'Cormorant Garamond', Georgia, serif";
  const bodyFont = styleCfg.bodyFont || "'DM Sans', 'Inter', sans-serif";

  const rootStyle = {
    "--dyn-bg": bgColor,
    "--dyn-ink": textColor,
    "--dyn-accent": accentColor,
    "--dyn-serif": headingFont,
    "--dyn-sans": bodyFont,
    backgroundColor: bgColor,
    color: textColor,
    fontFamily: bodyFont,
  };

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(""), 2800);
  }, []);

  const blocks = useMemo(
    () => (Array.isArray(dyn.blocks) ? dyn.blocks.filter((b) => b && !b.hidden) : []),
    [dyn.blocks],
  );

  const resolvedActiveSide = useMemo(() => {
    if (!hasSides) return "all";
    return sides.some((s) => s.id === activeSide) ? activeSide : sides[0].id;
  }, [hasSides, sides, activeSide]);

  const ledgerBlocks = useMemo(() => blocks.filter((b) => b.isLedgerCard), [blocks]);
  const activeLedgerBlock = useMemo(() => {
    if (!ledgerBlocks.length) return null;
    if (!hasSides) return ledgerBlocks[0];
    return ledgerBlocks.find((b) => b.side === resolvedActiveSide) || ledgerBlocks[0];
  }, [ledgerBlocks, hasSides, resolvedActiveSide]);

  const visibleBodyBlocks = useMemo(
    () =>
      blocks.filter((b) => {
        if (b.isLedgerCard) return false;
        if (!hasSides || !b.side || b.side === "all") return true;
        return b.side === resolvedActiveSide;
      }),
    [blocks, hasSides, resolvedActiveSide],
  );

  const sectionBarItems = useMemo(
    () =>
      visibleBodyBlocks
        .filter((b) => b.barLabel || (b.type === "faq" && b.heading))
        .map((b) => ({
          id: b.id,
          label: b.barLabel || b.heading,
          tooltip: b.heading || b.barLabel || "",
        })),
    [visibleBodyBlocks],
  );

  const searchableFaqs = useMemo(() => {
    const out = [];
    blocks.forEach((blk) => {
      if (blk.type !== "faq" || !Array.isArray(blk.items)) return;
      blk.items.forEach((item) => {
        if (!item?.id || !item?.question) return;
        const plainAns = String(item.answerHtml || "")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        out.push({
          id: item.id,
          question: item.question,
          badgeText: item.badgeText || "",
          sectionTitle: blk.heading || blk.barLabel || "FAQ",
          sectionNumber: blk.sectionNumber || "",
          side: blk.side && blk.side !== "all" ? blk.side : undefined,
          searchText: `${item.question} ${item.badgeText || ""} ${plainAns} ${blk.heading || ""}`.toLowerCase(),
        });
      });
    });
    return out;
  }, [blocks]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const terms = q.split(/\s+/).filter(Boolean);
    return searchableFaqs
      .filter((entry) => terms.every((t) => entry.searchText.includes(t)))
      .slice(0, 10);
  }, [searchQuery, searchableFaqs]);

  const jumpToTarget = useCallback(
    (rawTargetId, preferredSide, opts = {}) => {
      const targetId = String(rawTargetId || "").replace(/^#/, "").trim();
      if (!targetId) return;

      if (targetId.startsWith("switch-side:")) {
        const nextSide = targetId.split(":")[1];
        if (nextSide && sides.some((s) => s.id === nextSide)) {
          setActiveSide(nextSide);
          setActiveSplitSecId("");
          setActiveSplitQId("");
          navigate(`${location.pathname}#${nextSide}`, { replace: true });
          window.setTimeout(() => {
            const el =
              document.getElementById("hok-dyn-split-section") ||
              document.getElementById("ledger") ||
              document.querySelector(".hok-dyn-secbar") ||
              document.querySelector(".hok-dyn-body");
            if (el) {
              el.scrollIntoView({
                behavior: animationsEnabled ? "smooth" : "auto",
                block: "start",
              });
            }
          }, 80);
        }
        return;
      }

      if (targetId === "action:print") {
        if (typeof window !== "undefined") window.print();
        return;
      }

      if (hasSides && sides.some((s) => s.id === targetId)) {
        setActiveSide(targetId);
        setActiveSplitSecId("");
        setActiveSplitQId("");
        return;
      }

      let foundSide = preferredSide;
      let foundBlkId = "";
      let isFaqQuestion = false;
      for (const blk of blocks) {
        if (blk.id === targetId) {
          foundBlkId = blk.id;
          if (blk.side && blk.side !== "all") foundSide = foundSide || blk.side;
        }
        if (blk.type === "faq" && Array.isArray(blk.items)) {
          const hit = blk.items.find((it) => it.id === targetId);
          if (hit) {
            isFaqQuestion = true;
            foundBlkId = blk.id;
            if (blk.side && blk.side !== "all") foundSide = foundSide || blk.side;
            break;
          }
        }
      }

      if (hasSides && foundSide && sides.some((s) => s.id === foundSide)) {
        setActiveSide(foundSide);
      }

      if (isFaqQuestion) {
        if (faqLayout === "split-reading") {
          if (foundBlkId) setActiveSplitSecId(foundBlkId);
          setActiveSplitQId(targetId);
        } else {
          setOpenFaqIds((prev) => {
            const next = new Set(prev);
            next.add(targetId);
            return next;
          });
        }
      } else if (faqLayout === "split-reading" && foundBlkId) {
        setActiveSplitSecId(foundBlkId);
        const matchSec = blocks.find((b) => b.id === foundBlkId);
        if (matchSec?.items?.[0]?.id) setActiveSplitQId(matchSec.items[0].id);
      }

      setSearchOpen(false);

      if (!opts.skipNavigate) {
        navigate(`${location.pathname}#${targetId}`, { replace: true });
      }

      if (opts.noFlash !== true) {
        setFlashId(targetId);
        if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = window.setTimeout(() => setFlashId(""), 2400);
      }

      window.setTimeout(() => {
        const targetEl =
          (isFaqQuestion && faqLayout === "split-reading"
            ? document.getElementById("hok-dyn-split-section")
            : null) ||
          document.getElementById(targetId) ||
          document.getElementById("hok-dyn-split-section");
        if (targetEl) {
          targetEl.scrollIntoView({
            behavior: animationsEnabled ? "smooth" : "auto",
            block: isFaqQuestion && faqLayout !== "split-reading" ? "center" : "start",
          });
        }
      }, 110);
    },
    [sides, hasSides, blocks, location.pathname, navigate, animationsEnabled, faqLayout],
  );

  useEffect(() => {
    const cleanHash = String(location.hash || "").replace(/^#/, "").trim();
    if (!cleanHash || blocks.length === 0) return;
    jumpToTarget(cleanHash, undefined, { skipNavigate: true });
  }, [location.hash, blocks.length]);

  useEffect(() => {
    if (!searchOpen) return;
    const onDocDown = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, [searchOpen]);

  useEffect(() => {
    if (!dyn.enableSectionBar || sectionBarItems.length === 0) return;
    const onScrollSpy = () => {
      const triggerLine = (window.innerWidth <= 1199 ? 64 : 116) + 72;
      let current = sectionBarItems[0]?.id || "";
      for (const item of sectionBarItems) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= triggerLine) {
          current = item.id;
        }
      }
      if (current) setActiveSectionId(current);
    };
    onScrollSpy();
    window.addEventListener("scroll", onScrollSpy, { passive: true });
    return () => window.removeEventListener("scroll", onScrollSpy);
  }, [dyn.enableSectionBar, sectionBarItems]);

  const hasHero = Boolean(
    String(dyn.eyebrow || "").trim() ||
      String(dyn.title || "").trim() ||
      String(dyn.subtitle || "").trim()
  );
  const normSlug = String(slug || "")
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "");
  const isFullBleed =
    Boolean(dyn.fullBleed) ||
    (!hasHero &&
      (normSlug === "about" || normSlug === "about-us") &&
      blocks.length > 0);

  useEffect(() => {
    if (!showScrollProgress || typeof window === "undefined") {
      setScrollPct(0);
      return;
    }
    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const docEl = document.documentElement;
      const maxScroll = Math.max(0, docEl.scrollHeight - window.innerHeight);
      const pct = maxScroll > 0 ? Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100)) : 0;
      setScrollPct(pct);
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateProgress);
    };
    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [showScrollProgress, blocks.length]);

  useEffect(() => {
    const rootEl = pageRef.current;
    if (!rootEl) return;
    const targets = Array.from(rootEl.querySelectorAll(".hok-dyn-reveal"));
    if (targets.length === 0) return;

    if (!animationsEnabled || typeof IntersectionObserver === "undefined") {
      targets.forEach((el) => el.classList.add("is-in-view"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in-view");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -40px 0px", threshold: 0.06 },
    );

    targets.forEach((el, idx) => {
      const rect = el.getBoundingClientRect();
      if (idx === 0 || rect.top < (window.innerHeight || 900) * 0.96) {
        el.classList.add("is-in-view");
      } else {
        observer.observe(el);
      }
    });

    return () => observer.disconnect();
  }, [animationsEnabled, slug, resolvedActiveSide, visibleBodyBlocks.length]);

  const handleRichClick = (e) => {
    const anchor = e.target?.closest?.("a[href]");
    if (!anchor) return;
    const href = String(anchor.getAttribute("href") || "").trim();
    if (!href) return;
    if (href.startsWith("#")) {
      e.preventDefault();
      jumpToTarget(href);
      return;
    }
    if (
      href.startsWith("/") &&
      !href.startsWith("//") &&
      !anchor.getAttribute("target")
    ) {
      e.preventDefault();
      navigate(href);
    }
  };

  const hasOverlappingLedger = Boolean(activeLedgerBlock && hasHero && !isFullBleed);

  return (
    <main
      ref={pageRef}
      onClick={handleRichClick}
      className={`hok-dyn-page${!hasHero ? " is-no-hero" : ""}${
        isFullBleed ? " is-full-bleed" : ""
      }${!animationsEnabled ? " is-motion-off" : ""}`}
      style={rootStyle}
    >
      {showScrollProgress && (
        <div className="hok-dyn-scroll-progress" aria-hidden="true">
          <div
            className="hok-dyn-scroll-progress-bar"
            style={{ width: `${scrollPct}%` }}
          />
        </div>
      )}
      {/* Breadcrumb */}
      {!isFullBleed && (
        <nav className="hok-dyn-crumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{displayTitle}</span>
        </nav>
      )}

      {/* Hero Header */}
      {hasHero && (
        <header className={`hok-dyn-hero${hasOverlappingLedger ? " has-ledger" : ""}`}>
          {String(dyn.eyebrow || "").trim() && (
            <div className="hok-dyn-eyebrow">{dyn.eyebrow}</div>
          )}
          {String(dyn.title || "").trim() && (
            <h1 className="hok-dyn-title">
              {renderHeroTitleWithItalic(dyn.title, dyn.heroItalicWord)}
            </h1>
          )}
          {String(dyn.subtitle || "").trim() && (
            <p className="hok-dyn-subtitle">{dyn.subtitle}</p>
          )}

          {dyn.enableSearch && (
            <div
              ref={searchWrapRef}
              className={`hok-dyn-search-wrap${searchQuery.trim() ? " has-q" : ""}${
                searchOpen && searchQuery.trim() ? " is-open" : ""
              }`}
            >
              <div className="hok-dyn-search-box">
                <SearchIcon />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  onFocus={() => {
                    if (searchQuery.trim()) setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setSearchQuery("");
                      setSearchOpen(false);
                    }
                  }}
                  placeholder={dyn.searchPlaceholder || "Search a price, a fee, a deposit or your share..."}
                  aria-label="Search questions on this page"
                />
                {searchQuery.trim() && (
                  <button
                    type="button"
                    className="hok-dyn-search-clear"
                    onClick={() => {
                      setSearchQuery("");
                      setSearchOpen(false);
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>

              {searchOpen && searchQuery.trim() && (
                <div className="hok-dyn-search-drop" role="listbox">
                  {searchResults.length > 0 ? (
                    <>
                      <div className="hok-dyn-search-drop-hd">
                        {searchResults.length} {searchResults.length === 1 ? "answer" : "answers"} found
                      </div>
                      {searchResults.map((hit) => (
                        <button
                          key={hit.id}
                          type="button"
                          className="hok-dyn-search-hit"
                          onClick={() => jumpToTarget(hit.id, hit.side)}
                        >
                          <b>{hit.question}</b>
                          <small>
                            {hit.sectionNumber ? `${hit.sectionNumber} · ` : ""}
                            {hit.sectionTitle}
                          </small>
                        </button>
                      ))}
                    </>
                  ) : (
                    <div className="hok-dyn-search-empty">
                      <b>Nothing matched &ldquo;{searchQuery.trim()}&rdquo;</b>
                      <p>Try a simpler word, or write to us directly and we&apos;ll help right away.</p>
                      <a
                        href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                          `Hello House of Kaira, I couldn't find an answer about: ${searchQuery.trim()}`,
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hok-dyn-search-wa"
                      >
                        <WhatsAppSvg />
                        <span>Ask on WhatsApp</span>
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {popularLinks.length > 0 && (
            <div className="hok-dyn-popular" aria-label="Popular questions">
              <span className="hok-dyn-popular-lbl">Popular:</span>
              {popularLinks.map((pl) => (
                <button
                  key={pl.id || pl.targetId}
                  type="button"
                  onClick={() => jumpToTarget(pl.targetId, pl.side)}
                >
                  {pl.label}
                </button>
              ))}
            </div>
          )}
        </header>
      )}

      {/* Standalone Perspective Switcher (Standard Bar OR Arch Moment Cards like /faqs) */}
      {hasSides && !activeLedgerBlock && visibleSides.length > 0 && (
        sidesStyle === "arch-cards" ? (
          <section className="hok-dyn-arch-wrap" aria-label={sidesLabel}>
            {sidesLabel && <p className="hok-dyn-arch-lede">{sidesLabel}</p>}
            <div className="hok-dyn-arch-grid" role="tablist" aria-label="Perspective cards">
              {visibleSides.map((s) => {
                const isSel = s.id === resolvedActiveSide;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={isSel}
                    className={`hok-dyn-arch-card${isSel ? " is-active" : ""}`}
                    style={{
                      background:
                        s.bgGradient || "linear-gradient(162deg, #43322A 0%, #1B120D 100%)",
                    }}
                    onClick={() => {
                      setActiveSide(s.id);
                      setActiveSplitSecId("");
                      setActiveSplitQId("");
                      navigate(`${location.pathname}#${s.id}`, { replace: true });
                      window.setTimeout(() => {
                        const firstBlk = blocks.find((b) => !b.isLedgerCard && b.side === s.id);
                        const target =
                          document.getElementById("hok-dyn-split-section") ||
                          document.querySelector(".hok-dyn-secbar") ||
                          (firstBlk ? document.getElementById(firstBlk.id) : null) ||
                          document.querySelector(".hok-dyn-body");
                        target?.scrollIntoView({
                          behavior: animationsEnabled ? "smooth" : "auto",
                          block: "start",
                        });
                      }, 80);
                    }}
                  >
                    <DynamicArchIcon />
                    {s.eyebrow && (
                      <span className="hok-dyn-arch-for">
                        <span
                          className="hok-dyn-arch-dot"
                          style={{ backgroundColor: s.dotColor || "#C9A96E" }}
                          aria-hidden="true"
                        />
                        <span>{s.eyebrow}</span>
                      </span>
                    )}
                    <span className="hok-dyn-arch-title">{s.title}</span>
                    {s.countLabel && (
                      <span className="hok-dyn-arch-count">{s.countLabel}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <div
            className="hok-dyn-page-sides hok-dyn-side-tabs"
            role="tablist"
            aria-label="Perspective tabs"
            style={{ gridTemplateColumns: `repeat(${visibleSides.length}, minmax(0, 1fr))` }}
          >
            {visibleSides.map((s) => {
              const isSel = s.id === resolvedActiveSide;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={isSel}
                  className="hok-dyn-side-tab"
                  onClick={() => {
                    setActiveSide(s.id);
                    navigate(`${location.pathname}#${s.id}`, { replace: true });
                  }}
                >
                  <span className="hok-dyn-st-k">{s.eyebrow}</span>
                  <span className="hok-dyn-st-t">{s.title}</span>
                </button>
              );
            })}
          </div>
        )
      )}

      {/* Overlapping Price / Earning Ledger Card */}
      {activeLedgerBlock && (
        <section
          className="hok-dyn-ledger-card hok-dyn-reveal is-in-view"
          id="ledger"
          aria-label="At a glance summary ledger"
        >
          {hasSides && (
            <div className="hok-dyn-side-tabs" role="tablist" aria-label="Perspective tabs">
              {sides.map((s) => {
                const isSel = s.id === resolvedActiveSide;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={isSel}
                    className="hok-dyn-side-tab"
                    onClick={() => {
                      setActiveSide(s.id);
                      navigate(`${location.pathname}#${s.id}`, { replace: true });
                    }}
                  >
                    <span className="hok-dyn-st-k">{s.eyebrow}</span>
                    <span className="hok-dyn-st-t">{s.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="hok-dyn-lg-hd">
            {activeLedgerBlock.heading && <h2>{activeLedgerBlock.heading}</h2>}
            {activeLedgerBlock.subtitle && <p>{activeLedgerBlock.subtitle}</p>}
          </div>

          {Number(activeLedgerBlock.columnsCount) !== 2 && (
            <div className="hok-dyn-lg-cols" role="group" aria-label="Choose column to view">
              <button
                type="button"
                className="hok-dyn-lg-col"
                aria-pressed={mobileLedgerCol === 0}
                onClick={() => setMobileLedgerCol(0)}
              >
                {activeLedgerBlock.col1Header || "Renting"}
              </button>
              <button
                type="button"
                className="hok-dyn-lg-col"
                aria-pressed={mobileLedgerCol === 1}
                onClick={() => setMobileLedgerCol(1)}
              >
                {activeLedgerBlock.col2Header || "Buying preloved"}
              </button>
            </div>
          )}

          <div
            className={`hok-dyn-lg${
              Number(activeLedgerBlock.columnsCount) === 2 ? " is-two" : ` show-${mobileLedgerCol}`
            }`}
          >
            {Number(activeLedgerBlock.columnsCount) !== 2 && (
              <div className="hok-dyn-lg-row is-head" aria-hidden="true">
                <div className="hok-dyn-lg-ch" />
                <div className="hok-dyn-lg-ch">{activeLedgerBlock.col1Header || "Renting"}</div>
                <div className="hok-dyn-lg-ch">{activeLedgerBlock.col2Header || "Buying preloved"}</div>
              </div>
            )}

            {(activeLedgerBlock.rows || []).map((row, rIdx) => {
              const isTwoCol = Number(activeLedgerBlock.columnsCount) === 2;
              return (
                <div key={row.id || `lg-row-${rIdx}`} className="hok-dyn-lg-row">
                  <div className="hok-dyn-lg-k">{row.label || ""}</div>

                  {row.col1IsNa ? (
                    <div className="hok-dyn-lg-c is-na" data-i="0">
                      <span className="hok-dyn-lg-h">{row.col1Title || ""}</span>
                    </div>
                  ) : row.col1TargetId ? (
                    <button
                      type="button"
                      className="hok-dyn-lg-c is-clickable"
                      data-i="0"
                      onClick={() => jumpToTarget(row.col1TargetId, resolvedActiveSide)}
                    >
                      <span className="hok-dyn-lg-h">{row.col1Title || ""}</span>
                      {row.col1Note && <span className="hok-dyn-lg-d">{row.col1Note}</span>}
                      <ChevronIcon className="hok-dyn-lg-chev" />
                    </button>
                  ) : (
                    <div className="hok-dyn-lg-c" data-i="0">
                      <span className="hok-dyn-lg-h">{row.col1Title || ""}</span>
                      {row.col1Note && <span className="hok-dyn-lg-d">{row.col1Note}</span>}
                    </div>
                  )}

                  {!isTwoCol &&
                    (row.col2IsNa ? (
                      <div className="hok-dyn-lg-c is-na" data-i="1">
                        <span className="hok-dyn-lg-h">{row.col2Title || ""}</span>
                      </div>
                    ) : row.col2TargetId ? (
                      <button
                        type="button"
                        className="hok-dyn-lg-c is-clickable"
                        data-i="1"
                        onClick={() => jumpToTarget(row.col2TargetId, resolvedActiveSide)}
                      >
                        <span className="hok-dyn-lg-h">{row.col2Title || ""}</span>
                        {row.col2Note && <span className="hok-dyn-lg-d">{row.col2Note}</span>}
                        <ChevronIcon className="hok-dyn-lg-chev" />
                      </button>
                    ) : (
                      <div className="hok-dyn-lg-c" data-i="1">
                        <span className="hok-dyn-lg-h">{row.col2Title || ""}</span>
                        {row.col2Note && <span className="hok-dyn-lg-d">{row.col2Note}</span>}
                      </div>
                    ))}
                </div>
              );
            })}
          </div>

          {activeLedgerBlock.footText && (
            <div className="hok-dyn-lg-foot">
              <span>{activeLedgerBlock.footText} </span>
              {activeLedgerBlock.footLinkText &&
                (activeLedgerBlock.footLinkTarget?.startsWith("/") ? (
                  <Link to={activeLedgerBlock.footLinkTarget} className="hok-dyn-lg-lnk">
                    {activeLedgerBlock.footLinkText}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="hok-dyn-lg-lnk"
                    onClick={() =>
                      activeLedgerBlock.footLinkTarget &&
                      jumpToTarget(activeLedgerBlock.footLinkTarget, resolvedActiveSide)
                    }
                  >
                    {activeLedgerBlock.footLinkText}
                  </button>
                ))}
            </div>
          )}
        </section>
      )}

      {/* Sticky Section Bar */}
      {dyn.enableSectionBar &&
        !(dyn.faqLayout === "split-reading" && dyn.sidesStyle === "arch-cards") &&
        (hasSides || sectionBarItems.length > 0) && (
        <nav className="hok-dyn-secbar" aria-label="Section navigation">
          <div className="hok-dyn-secbar-in">
            {hasSides && visibleSides.length > 0 && (
              <div className="hok-dyn-sb-side" role="group" aria-label="Perspective switch">
                {visibleSides.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="hok-dyn-sb-sw"
                    aria-pressed={s.id === resolvedActiveSide}
                    onClick={() => {
                      setActiveSide(s.id);
                      navigate(`${location.pathname}#${s.id}`, { replace: true });
                    }}
                  >
                    {s.shortLabel || s.title}
                  </button>
                ))}
              </div>
            )}
            {sectionBarItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`hok-dyn-sb-link${activeSectionId === item.id ? " is-active" : ""}`}
                title={item.tooltip}
                onClick={() => {
                  setActiveSectionId(item.id);
                  jumpToTarget(item.id, resolvedActiveSide, { noFlash: true });
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </nav>
      )}

      {/* Dynamic Content Blocks */}
      <div className={`hok-dyn-body${hasLedgerOrSecBarPadding(Boolean(activeLedgerBlock), Boolean(dyn.enableSectionBar))}`}>
        {blocks.length === 0 ? (
          <div className="hok-dyn-empty">
            No sections published on this page yet.
          </div>
        ) : (() => {
          const renderSingleBodyBlock = (block, bIdx) => {
            const heading = String(block.heading || "").trim();
            const subtitle = String(block.subtitle || "").trim();
            const blockAnim = block.animation || (bIdx === 0 ? "fade-in" : "fade-up");

            if (block.type === "rich") {
              const cleanHtml = sanitizeRichHtml(
                enhanceDynamicRichHtml(block.htmlContent || ""),
              );
              return (
                <section
                  key={block.id || `dyn-rich-${bIdx}`}
                  id={block.id || `dyn-rich-${bIdx}`}
                  data-anim={blockAnim}
                  className="hok-dyn-block hok-dyn-reveal"
                >
                  {(heading || subtitle) && (
                    <div className="hok-dyn-block-hd">
                      {heading && <h2>{heading}</h2>}
                      {subtitle && <p>{subtitle}</p>}
                    </div>
                  )}
                  {cleanHtml && (
                    <div
                      className="hok-rich-content"
                      dangerouslySetInnerHTML={{ __html: cleanHtml }}
                    />
                  )}
                </section>
              );
            }

            if (block.type === "table") {
              const isTwoCol = Number(block.columnsCount) === 2;
              const rows = Array.isArray(block.rows) ? block.rows : [];
              return (
                <section
                  key={block.id || `dyn-table-${bIdx}`}
                  id={block.id || `dyn-table-${bIdx}`}
                  data-anim={blockAnim}
                  className="hok-dyn-block hok-dyn-reveal"
                >
                  {(heading || subtitle) && (
                    <div className="hok-dyn-block-hd">
                      {heading && <h2>{heading}</h2>}
                      {subtitle && <p>{subtitle}</p>}
                    </div>
                  )}

                  <div className="hok-dyn-table-card">
                    <div className="hok-dyn-table-grid">
                      {(block.col1Header || (!isTwoCol && block.col2Header)) && (
                        <div
                          className={`hok-dyn-table-row is-head${
                            isTwoCol ? " is-two-col" : ""
                          }`}
                        >
                          <div className="hok-dyn-table-ch" />
                          <div className="hok-dyn-table-ch">
                            {block.col1Header || ""}
                          </div>
                          {!isTwoCol && (
                            <div className="hok-dyn-table-ch">
                              {block.col2Header || ""}
                            </div>
                          )}
                        </div>
                      )}

                      {rows.map((row, rIdx) => (
                        <div
                          key={row.id || `row-${rIdx}`}
                          className={`hok-dyn-table-row${
                            isTwoCol ? " is-two-col" : ""
                          }`}
                        >
                          <div className="hok-dyn-table-label">
                            {row.label || ""}
                          </div>
                          <div className="hok-dyn-table-cell">
                            <span className="hok-dyn-table-cell-title">
                              {row.col1Title || ""}
                            </span>
                            {row.col1Note && (
                              <span className="hok-dyn-table-cell-note">
                                {row.col1Note}
                              </span>
                            )}
                          </div>
                          {!isTwoCol && (
                            <div className="hok-dyn-table-cell">
                              <span className="hok-dyn-table-cell-title">
                                {row.col2Title || ""}
                              </span>
                              {row.col2Note && (
                                <span className="hok-dyn-table-cell-note">
                                  {row.col2Note}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              );
            }

            if (block.type === "faq") {
              const items = Array.isArray(block.items) ? block.items : [];
              return (
                <section
                  key={block.id || `dyn-faq-${bIdx}`}
                  id={block.id || `dyn-faq-${bIdx}`}
                  data-anim={blockAnim}
                  className="hok-dyn-block hok-dyn-reveal"
                >
                  {(heading || subtitle) && (
                    <div className={`hok-dyn-block-hd${block.sectionNumber ? " has-num" : ""}`}>
                      {block.sectionNumber && (
                        <span className="hok-dyn-sec-num">{block.sectionNumber}</span>
                      )}
                      <div>
                        {heading && <h2>{heading}</h2>}
                        {subtitle && <p>{subtitle}</p>}
                      </div>
                    </div>
                  )}

                  <div className="hok-dyn-faq-list">
                    {items.map((item, qIdx) => {
                      const qId = item.id || `faq-${bIdx}-${qIdx}`;
                      const isOpen = openFaqIds.has(qId);
                      const isFlashed = flashId === qId;
                      const cleanAnswerHtml = sanitizeRichHtml(
                        item.answerHtml || ""
                      );
                      const tone = item.badgeTone || "neutral";

                      return (
                        <div
                          key={qId}
                          id={qId}
                          className={`hok-dyn-faq-item${isOpen ? " is-open" : ""}${
                            isFlashed ? " is-flash" : ""
                          }`}
                        >
                          <button
                            type="button"
                            className="hok-dyn-faq-btn"
                            aria-expanded={isOpen}
                            onClick={() => toggleFaq(qId)}
                          >
                            <span className="hok-dyn-faq-q">
                              {item.question || "Question"}
                            </span>
                            {item.badgeText ? (
                              <span className={`hok-dyn-faq-badge tone-${tone}`}>
                                {item.badgeText}
                              </span>
                            ) : (
                              <span />
                            )}
                            <ChevronIcon />
                          </button>

                          <div className="hok-dyn-faq-body" aria-hidden={!isOpen}>
                            <div className="hok-dyn-faq-in">
                              <div className="hok-dyn-faq-panel">
                                {cleanAnswerHtml ? (
                                  <div
                                    className="hok-rich-content"
                                    dangerouslySetInnerHTML={{
                                      __html: cleanAnswerHtml,
                                    }}
                                  />
                                ) : item.answerText ? (
                                  <div className="hok-rich-content">
                                    <p>{item.answerText}</p>
                                  </div>
                                ) : null}

                                <div className="hok-dyn-faq-foot">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                                        `Hello House of Kaira, I have a question about: ${item.question || ""}`,
                                      )}`;
                                      window.open(waUrl, "_blank", "noopener,noreferrer");
                                      showToast("Opening WhatsApp concierge");
                                    }}
                                  >
                                    <WhatsAppSvg className="fill" />
                                    <span>Still unsure? Ask us about this</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      const deepUrl = `${window.location.origin}${location.pathname}#${qId}`;
                                      if (navigator.clipboard?.writeText) {
                                        navigator.clipboard
                                          .writeText(deepUrl)
                                          .then(() =>
                                            showToast("Link copied. Paste it anywhere to share this answer."),
                                          )
                                          .catch(() =>
                                            showToast("Link copied. Paste it anywhere to share this answer."),
                                          );
                                      } else {
                                        showToast("Link copied. Paste it anywhere to share this answer.");
                                      }
                                    }}
                                  >
                                    <LinkCopyIcon />
                                    <span>Copy link</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            }

            if (block.type === "tabs") {
              const tabs = Array.isArray(block.tabs) ? block.tabs : [];
              const blockKey = block.id || `dyn-tabs-${bIdx}`;
              const activeTab =
                tabs.find((t) => t.id === activeTabByBlock[blockKey]) || tabs[0];
              const tabStyle = block.tabStyle || "pill";
              const cleanIntro = sanitizeRichHtml(
                enhanceDynamicRichHtml(block.introHtml || ""),
              );
              const cleanContent = sanitizeRichHtml(
                enhanceDynamicRichHtml(activeTab?.contentHtml || ""),
              );
              const cleanFooter = sanitizeRichHtml(
                enhanceDynamicRichHtml(block.footerHtml || ""),
              );

              return (
                <section
                  key={blockKey}
                  id={block.id || undefined}
                  data-anim={blockAnim}
                  className={`hok-dyn-block hok-dyn-tabs-sec style-${tabStyle} hok-dyn-reveal`}
                >
                  {(heading || subtitle) && (
                    <div className="hok-dyn-block-hd">
                      {heading && <h2>{heading}</h2>}
                      {subtitle && <p>{subtitle}</p>}
                    </div>
                  )}

                  {cleanIntro && (
                    <div
                      className="hok-dyn-tabs-intro hok-rich-content"
                      dangerouslySetInnerHTML={{ __html: cleanIntro }}
                    />
                  )}

                  {tabs.length > 0 && (
                    <div
                      className={`hok-dyn-tabs-bar is-${tabStyle}`}
                      role="tablist"
                    >
                      {tabs.map((tab, tIdx) => {
                        const isActive = activeTab?.id === tab.id;
                        const activeColor =
                          tab.accentColor ||
                          (tabStyle === "letters" ? "#c9a96e" : "#1a1612");
                        const tabBtnStyle = isActive
                          ? tabStyle === "pill"
                            ? {
                                backgroundColor: activeColor,
                                borderColor: activeColor,
                                color: "#fffefb",
                              }
                            : tabStyle === "letters"
                            ? {
                                color: "#1A1612",
                                borderBottomColor: activeColor,
                              }
                            : {
                                color: "var(--dyn-ink)",
                                borderBottomColor: activeColor,
                              }
                          : undefined;

                        return (
                          <button
                            key={tab.id || `tab-${tIdx}`}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            className={`hok-dyn-tab-btn is-${tabStyle}${
                              isActive ? " is-active" : ""
                            }`}
                            style={tabBtnStyle}
                            onClick={() =>
                              setActiveTabByBlock((prev) => ({
                                ...prev,
                                [blockKey]: tab.id,
                              }))
                            }
                            onMouseEnter={
                              tabStyle === "letters"
                                ? () =>
                                    setActiveTabByBlock((prev) => ({
                                      ...prev,
                                      [blockKey]: tab.id,
                                    }))
                                : undefined
                            }
                          >
                            <span className="hok-dyn-tab-label">
                              {tab.label || `Tab ${tIdx + 1}`}
                            </span>
                            {tabStyle === "underline" && tab.sublabel && (
                              <span className="hok-dyn-tab-sublabel">
                                {tab.sublabel}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeTab && (
                    <div className="hok-dyn-tab-panel" role="tabpanel">
                      {cleanContent ? (
                        <div
                          className="hok-rich-content"
                          dangerouslySetInnerHTML={{ __html: cleanContent }}
                        />
                      ) : null}
                    </div>
                  )}

                  {cleanFooter && (
                    <div
                      className="hok-dyn-tabs-footer hok-rich-content"
                      dangerouslySetInnerHTML={{ __html: cleanFooter }}
                    />
                  )}
                </section>
              );
            }

            if (block.type === "calculator" && block.calculator) {
              const calc = block.calculator;
              const blockKey = block.id || `dyn-calc-${bIdx}`;
              const st = calcStateByBlock[blockKey] || {
                tab: "rental",
                rentalChoice: "two",
                prelovedChoice: "list",
              };
              const setCalcState = (patch) =>
                setCalcStateByBlock((prev) => ({
                  ...prev,
                  [blockKey]: { ...st, ...patch },
                }));

              const extraDays =
                st.rentalChoice === "one" ? 0 : st.rentalChoice === "two" ? 1 : 2;
              const rentalWin = Number(calc.rentalWindowPrice) || 0;
              const dailyRate = Number(calc.rentalDailyRate) || 0;
              const extraCost = extraDays * dailyRate;
              const rentalFee = rentalWin + extraCost;
              const rentalGstPct = Number(calc.rentalGstPct) || 18;
              const rentalGst = Math.round((rentalFee * rentalGstPct) / 100);
              const rentalTotal = rentalFee + rentalGst;

              const prePrice =
                st.prelovedChoice === "list"
                  ? Number(calc.prelovedListPrice) || 0
                  : Number(calc.prelovedOfferPrice) || 0;
              const preGstPct = Number(calc.prelovedGstPct) || 5;
              const preGst = Math.round((prePrice * preGstPct) / 100);
              const preTotal = prePrice + preGst;

              return (
                <section
                  key={blockKey}
                  id={block.id || blockKey}
                  data-anim={blockAnim}
                  className="hok-dyn-block hok-dyn-reveal hok-dyn-calc"
                >
                  {(heading || subtitle) && (
                    <div className="hok-dyn-block-hd">
                      {heading && <h2>{heading}</h2>}
                      {subtitle && <p>{subtitle}</p>}
                    </div>
                  )}

                  <div className="hok-dyn-calc-tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={st.tab === "rental"}
                      className="hok-dyn-calc-tab"
                      onClick={() => setCalcState({ tab: "rental" })}
                    >
                      {calc.rentalTabLabel || "A rental"}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={st.tab === "preloved"}
                      className="hok-dyn-calc-tab"
                      onClick={() => setCalcState({ tab: "preloved" })}
                    >
                      {calc.prelovedTabLabel || "A preloved piece"}
                    </button>
                  </div>

                  {st.tab === "rental" ? (
                    <div className="hok-dyn-calc-body">
                      <div className="hok-dyn-calc-left">
                        <p className="hok-dyn-calc-lead">{calc.rentalLead}</p>
                        <div className="hok-dyn-calc-chips-k">DAYS OF CELEBRATIONS</div>
                        <div className="hok-dyn-calc-chips" role="group">
                          {[
                            { id: "one", label: "One day" },
                            { id: "two", label: "Two days" },
                            { id: "three", label: "Three days" },
                          ].map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              className="hok-dyn-calc-chip"
                              aria-pressed={st.rentalChoice === c.id}
                              onClick={() => setCalcState({ rentalChoice: c.id })}
                            >
                              {c.label}
                            </button>
                          ))}
                        </div>
                        {calc.rentalNote && (
                          <p className="hok-dyn-calc-note">{calc.rentalNote}</p>
                        )}
                      </div>

                      <div className="hok-dyn-calc-receipt">
                        <div className="hok-dyn-rc-row">
                          <span>Standard rental window, 3 days</span>
                          <b>{formatInr(rentalWin)}</b>
                        </div>
                        {extraDays > 0 && (
                          <div className="hok-dyn-rc-row">
                            <span>
                              {extraDays === 1
                                ? `1 extra day at ${formatInr(dailyRate)}`
                                : `${extraDays} extra days at ${formatInr(dailyRate)} each`}
                            </span>
                            <b>{formatInr(extraCost)}</b>
                          </div>
                        )}
                        <div className="hok-dyn-rc-row is-sub">
                          <span>Rental fee</span>
                          <b>{formatInr(rentalFee)}</b>
                        </div>
                        <div className="hok-dyn-rc-row">
                          <span>GST at {rentalGstPct}%</span>
                          <b>{formatInr(rentalGst)}</b>
                        </div>
                        <div className="hok-dyn-rc-row is-free">
                          <span>Delivery, both journeys</span>
                          <b>Free</b>
                        </div>
                        <div className="hok-dyn-rc-total">
                          <span>Paid at checkout</span>
                          <b>{formatInr(rentalTotal)}</b>
                        </div>
                        <aside className="hok-dyn-rc-aside">
                          <div>
                            <span>Deposit, held separately</span>
                            <b>{formatInr(calc.rentalDepositAmount)}</b>
                          </div>
                          {calc.rentalDepositNote && <p>{calc.rentalDepositNote}</p>}
                        </aside>
                      </div>
                    </div>
                  ) : (
                    <div className="hok-dyn-calc-body">
                      <div className="hok-dyn-calc-left">
                        <p className="hok-dyn-calc-lead">{calc.prelovedLead}</p>
                        <div className="hok-dyn-calc-chips-k">BOUGHT AT</div>
                        <div className="hok-dyn-calc-chips" role="group">
                          {[
                            { id: "list", label: "The listed price" },
                            { id: "offer", label: "The accepted offer" },
                          ].map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              className="hok-dyn-calc-chip"
                              aria-pressed={st.prelovedChoice === c.id}
                              onClick={() => setCalcState({ prelovedChoice: c.id })}
                            >
                              {c.label}
                            </button>
                          ))}
                        </div>
                        {calc.prelovedNote && (
                          <p className="hok-dyn-calc-note">{calc.prelovedNote}</p>
                        )}
                      </div>

                      <div className="hok-dyn-calc-receipt">
                        <div className="hok-dyn-rc-row">
                          <span>
                            {st.prelovedChoice === "list"
                              ? "The listed price"
                              : "Your accepted offer"}
                          </span>
                          <b>{formatInr(prePrice)}</b>
                        </div>
                        <div className="hok-dyn-rc-row">
                          <span>GST at {preGstPct}%</span>
                          <b>{formatInr(preGst)}</b>
                        </div>
                        <div className="hok-dyn-rc-row is-free">
                          <span>Delivery within India</span>
                          <b>Free</b>
                        </div>
                        <div className="hok-dyn-rc-total">
                          <span>Paid at checkout</span>
                          <b>{formatInr(preTotal)}</b>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              );
            }

            return null;
          };

          const sideFaqBlocks = visibleBodyBlocks.filter((b) => b.type === "faq");
          if (faqLayout === "split-reading" && sideFaqBlocks.length > 0) {
            const firstFaqIdx = visibleBodyBlocks.findIndex((b) => b.type === "faq");
            let lastFaqIdx = firstFaqIdx;
            for (let i = visibleBodyBlocks.length - 1; i >= 0; i -= 1) {
              if (visibleBodyBlocks[i].type === "faq") {
                lastFaqIdx = i;
                break;
              }
            }
            const topNonFaq = visibleBodyBlocks
              .slice(0, firstFaqIdx)
              .filter((b) => b.type !== "faq");
            const bottomNonFaq = visibleBodyBlocks
              .slice(lastFaqIdx + 1)
              .filter((b) => b.type !== "faq");

            const activeSideObj = sides.find((s) => s.id === resolvedActiveSide);
            const activeSec =
              sideFaqBlocks.find((s) => s.id === activeSplitSecId) || sideFaqBlocks[0];
            const secItems = Array.isArray(activeSec?.items) ? activeSec.items : [];
            const activeQ = secItems.find((it) => it.id === activeSplitQId) || secItems[0];
            const activeQIdx = activeQ
              ? secItems.findIndex((it) => it.id === activeQ.id)
              : -1;
            const nextQ =
              activeQIdx >= 0 && activeQIdx + 1 < secItems.length
                ? secItems[activeQIdx + 1]
                : null;
            const kickerText = activeSideObj?.sectionKicker || activeSideObj?.eyebrow || "";
            const headerTitle =
              activeSideObj?.sectionTitle || activeSideObj?.title || activeSec.heading || "";
            const currentVote = activeQ ? splitVotes[activeQ.id] : undefined;

            return (
              <>
                {topNonFaq.map((b, idx) => renderSingleBodyBlock(b, idx))}

                <section
                  id="hok-dyn-split-section"
                  className="hok-dyn-split-section"
                  aria-label={headerTitle || "Questions and Answers"}
                >
                  <div className="hok-dyn-mo-hd">
                    <div className="hok-dyn-mo-title-wrap">
                      {kickerText && <span className="hok-dyn-mo-k">{kickerText}</span>}
                      <h2 className="hok-dyn-mo-h2">
                        {renderHeroTitleWithItalic(headerTitle, activeSideObj?.sectionItalicWord)}
                      </h2>
                      {activeSideObj?.sectionSubtitle && (
                        <p className="hok-dyn-mo-sub">{activeSideObj.sectionSubtitle}</p>
                      )}
                    </div>

                    {sideFaqBlocks.length > 1 && (
                      <div className="hok-dyn-mo-chips" role="tablist" aria-label="Narrow this moment">
                        {sideFaqBlocks.map((sec) => {
                          const isChipAct = sec.id === activeSec.id;
                          return (
                            <button
                              key={sec.id}
                              type="button"
                              role="tab"
                              aria-selected={isChipAct}
                              className={`hok-dyn-mo-chip${isChipAct ? " is-active" : ""}`}
                              onClick={() => {
                                setActiveSplitSecId(sec.id);
                                setActiveSplitQId(sec.items?.[0]?.id || "");
                              }}
                            >
                              <span>{sec.heading || sec.barLabel || "Section"}</span>
                              <b>{Array.isArray(sec.items) ? sec.items.length : 0}</b>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="hok-dyn-mo-rule" aria-hidden="true" />

                  {activeSec.careNoteHtml && (
                    <div
                      className="hok-rich-content"
                      style={{ marginBottom: "22px" }}
                      dangerouslySetInnerHTML={{
                        __html: sanitizeRichHtml(enhanceDynamicRichHtml(activeSec.careNoteHtml)),
                      }}
                    />
                  )}

                  {activeSec.showRentalPlanner && <DynamicRentalPlanner />}

                  <div className="hok-dyn-split-grid">
                    <div className="hok-dyn-split-list" role="region" aria-label="Questions list">
                      {secItems.map((qItem, qIdx) => {
                        const qId = qItem.id || `split-q-${qIdx}`;
                        const isCur = activeQ?.id === qId;
                        const cleanInlineAns = isCur
                          ? sanitizeRichHtml(qItem.answerHtml || "")
                          : "";
                        return (
                          <div
                            key={qId}
                            id={qId}
                            className={`hok-dyn-split-row${isCur ? " is-active" : ""}`}
                          >
                            <button
                              type="button"
                              className="hok-dyn-split-qbtn"
                              aria-expanded={isCur}
                              onClick={() => setActiveSplitQId(qId)}
                            >
                              <span className="hok-dyn-split-qt">{qItem.question}</span>
                              {qItem.badgeText && (
                                <span
                                  className={`hok-dyn-split-qtag tone-${qItem.badgeTone || "neutral"}`}
                                >
                                  <i>•</i>
                                  {qItem.badgeText}
                                </span>
                              )}
                              <ChevronIcon className="hok-dyn-split-qchev" />
                            </button>
                            {isCur && cleanInlineAns && (
                              <div className="hok-dyn-split-inline">
                                <div
                                  className="hok-dyn-split-ans hok-rich-content"
                                  dangerouslySetInnerHTML={{ __html: cleanInlineAns }}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {activeQ && (
                      <aside className="hok-dyn-split-pane" aria-label="Answer reading pane">
                        <div className="hok-dyn-pane-k">
                          <span className="hok-dyn-pane-dash" aria-hidden="true" />
                          <span>{activeSec.heading || activeSideObj?.title || "DETAILS"}</span>
                          {activeQ.badgeText && (
                            <span
                              className={`hok-dyn-pane-tag tone-${activeQ.badgeTone || "neutral"}`}
                            >
                              • {activeQ.badgeText}
                            </span>
                          )}
                        </div>

                        <h3 className="hok-dyn-pane-title">{activeQ.question}</h3>

                        <div
                          className="hok-dyn-split-ans hok-rich-content"
                          dangerouslySetInnerHTML={{
                            __html: sanitizeRichHtml(activeQ.answerHtml || ""),
                          }}
                        />

                        {nextQ && (
                          <div className="hok-dyn-pane-next">
                            <span>Next</span>
                            <button
                              type="button"
                              onClick={() => setActiveSplitQId(nextQ.id)}
                            >
                              {nextQ.question}
                            </button>
                          </div>
                        )}

                        <div className="hok-dyn-pane-foot">
                          <div className="hok-dyn-pane-fb">
                            <span>Did this help?</span>
                            <button
                              type="button"
                              aria-pressed={currentVote === "yes"}
                              onClick={() =>
                                setSplitVotes((p) => ({ ...p, [activeQ.id]: "yes" }))
                              }
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              aria-pressed={currentVote === "no"}
                              onClick={() =>
                                setSplitVotes((p) => ({ ...p, [activeQ.id]: "no" }))
                              }
                            >
                              Not quite
                            </button>
                          </div>
                          <button
                            type="button"
                            className="hok-dyn-pane-copy"
                            onClick={() => copyAnswerLink(activeQ.id)}
                          >
                            <LinkCopyIcon />
                            <span>Copy link</span>
                          </button>
                        </div>
                      </aside>
                    )}
                  </div>
                </section>

                {bottomNonFaq.map((b, idx) => renderSingleBodyBlock(b, firstFaqIdx + 1 + idx))}
              </>
            );
          }

          return visibleBodyBlocks.map(renderSingleBodyBlock);
        })()}
      </div>

      {dyn.showFloatingWhatsApp && (
        <a
          href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
            "Hello House of Kaira, I have a question about pricing.",
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="hok-dyn-wa-float"
          aria-label="Message House of Kaira concierge on WhatsApp"
        >
          <WhatsAppSvg />
          <span>Ask concierge</span>
        </a>
      )}

      {toastMsg && (
        <div className="hok-dyn-toast" role="status" aria-live="polite">
          <span>{toastMsg}</span>
        </div>
      )}
    </main>
  );
}

function hasLedgerOrSecBarPadding(hasLedger, hasSecBar) {
  if (hasLedger && !hasSecBar) return " is-after-ledger";
  return "";
}
