import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Save,
  ExternalLink,
  Palette,
  Type,
  Eye,
  EyeOff,
  RotateCcw,
  Plus,
  ChevronDown,
  ChevronRight,
  Monitor,
  Tablet,
  Smartphone,
  ArrowUp,
  ArrowDown,
  Trash2,
  Maximize2,
  X,
  FileText,
  Table2,
  HelpCircle,
  Globe,
  CheckCircle2,
  AlertCircle,
  Download,
  Loader2,
  Layers,
  Calculator,
  Search,
} from 'lucide-react';
import {
  DEFAULT_PAGE_STYLE,
  FONT_OPTIONS_HEADING,
  FONT_OPTIONS_BODY,
  PageStyleConfig,
} from '../data/servicePagesSchema';
import { getEditorialTemplateForPage } from '../data/editorialPageTemplates';
import {
  getAllPages,
  getPageContent,
  savePageContent,
  savePage,
} from '../../../services/pageApi';
import { PageCardData } from '../types';
import { RichWordEditor } from './RichWordEditor';
import {
  enhanceDynamicRichHtml,
  sanitizeRichHtmlAdmin,
  importStructuredPageFromIframe,
} from '../utils/sanitizeRichHtml';
import './PagesEditorEffects.css';

export type DynamicBlockType = 'rich' | 'table' | 'faq' | 'tabs' | 'calculator';
export type DynamicTabStyle = 'pill' | 'letters' | 'underline';
export type DynamicBlockAnimation = 'fade-up' | 'fade-in' | 'slide-left' | 'scale-in' | 'none';

export interface DynamicTableRow {
  id: string;
  label: string;
  col1Title: string;
  col1Note: string;
  col1TargetId?: string;
  col1IsNa?: boolean;
  col2Title?: string;
  col2Note?: string;
  col2TargetId?: string;
  col2IsNa?: boolean;
}

export interface DynamicCalculatorConfig {
  rentalTabLabel: string;
  rentalLead: string;
  rentalWindowPrice: number;
  rentalDailyRate: number;
  rentalGstPct: number;
  rentalDepositAmount: number;
  rentalNote: string;
  rentalDepositNote: string;
  prelovedTabLabel: string;
  prelovedLead: string;
  prelovedListPrice: number;
  prelovedOfferPrice: number;
  prelovedGstPct: number;
  prelovedNote: string;
}

export interface DynamicFaqItem {
  id: string;
  question: string;
  badgeText?: string;
  badgeTone?: 'neutral' | 'good' | 'caution';
  answerHtml: string;
}

export interface DynamicTabItem {
  id: string;
  label: string;
  sublabel?: string;
  accentColor?: string;
  contentHtml: string;
}

export interface DynamicPageSide {
  id: string;
  eyebrow: string;
  title: string;
  shortLabel: string;
  bgGradient?: string;
  countLabel?: string;
  dotColor?: string;
  showArch?: boolean;
  isHiddenCard?: boolean;
  sectionKicker?: string;
  sectionTitle?: string;
  sectionItalicWord?: string;
  sectionSubtitle?: string;
}

export interface DynamicPopularLink {
  id: string;
  label: string;
  targetId: string;
  side?: string;
}

export interface DynamicPageBlock {
  id: string;
  type: DynamicBlockType;
  cardLabel?: string;
  heading: string;
  subtitle?: string;
  hidden?: boolean;
  animation?: DynamicBlockAnimation;
  side?: string;
  sectionNumber?: string;
  barLabel?: string;
  isLedgerCard?: boolean;
  footText?: string;
  footLinkText?: string;
  footLinkTarget?: string;
  calculator?: DynamicCalculatorConfig;
  htmlContent?: string;
  columnsCount?: 2 | 3;
  col1Header?: string;
  col2Header?: string;
  rows?: DynamicTableRow[];
  items?: DynamicFaqItem[];
  tabStyle?: DynamicTabStyle;
  introHtml?: string;
  footerHtml?: string;
  tabs?: DynamicTabItem[];
  showRentalPlanner?: boolean;
  careNoteHtml?: string;
}

export interface DynamicPagePayload {
  published: boolean;
  publishedAt?: string;
  fullBleed?: boolean;
  enableAnimations?: boolean;
  showScrollProgress?: boolean;
  heroItalicWord?: string;
  enableSearch?: boolean;
  searchPlaceholder?: string;
  popularLinks?: DynamicPopularLink[];
  enableSectionBar?: boolean;
  sides?: DynamicPageSide[];
  sidesStyle?: 'bar' | 'arch-cards';
  sidesLabel?: string;
  faqLayout?: 'accordion' | 'split-reading';
  showFloatingWhatsApp?: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  blocks: DynamicPageBlock[];
}

interface TargetServicePage {
  slug: string;
  title: string;
  liveUrl: string;
  label: string;
  isCustom?: boolean;
}

interface PagesEditorTabProps {
  pages?: PageCardData[];
  initialSlug?: string | null;
  onPageSaved?: (slug: string) => void;
  hideAddPage?: boolean;
}

const GOOGLE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,400&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400&family=Lora:ital,wght@0,400;0,500;0,600;1,400&family=DM+Sans:wght@300;400;500;600;700&family=Inter:wght@300;400;500;600;700&family=Plus+Jakarta+Sans:wght@300;400;500;600;700&family=Lato:wght@300;400;700&display=swap';

const BUILTIN_SERVICE_PAGES: TargetServicePage[] = [
  { slug: 'pricing-fees', title: 'Pricing & Fees', liveUrl: '/pricing-fees', label: 'Pricing & Fees (/pricing-fees)' },
  { slug: 'about', title: 'About Us', liveUrl: '/about-us', label: 'About Us (/about-us)' },
  { slug: 'how-it-works', title: 'How It Works', liveUrl: '/how-it-works', label: 'How It Works (/how-it-works)' },
  { slug: 'faqs', title: 'FAQs', liveUrl: '/faqs', label: 'FAQs (/faqs)' },
  { slug: 'contact', title: 'Contact Us', liveUrl: '/contact-us', label: 'Contact Us (/contact-us)' },
  { slug: 'shipping-policy', title: 'Shipping & Delivery Policy', liveUrl: '/shipping-policy', label: 'Shipping Policy (/shipping-policy)' },
  { slug: 'refunds', title: 'Refunds & Cancellations', liveUrl: '/refunds', label: 'Refunds & Cancellations (/refunds)' },
  { slug: 'deposit-policy', title: 'Deposit Policy', liveUrl: '/deposit', label: 'Deposit Policy (/deposit)' },
  { slug: 'care-policy', title: 'Care, Cleaning & Damage Policy', liveUrl: '/care-policy', label: 'Care & Cleaning Policy (/care-policy)' },
  { slug: 'seller-guidelines', title: 'Seller Guidelines', liveUrl: '/seller-guidelines', label: 'Seller Guidelines (/seller-guidelines)' },
  { slug: 'terms', title: 'Terms & Conditions', liveUrl: '/terms', label: 'Terms & Conditions (/terms)' },
  { slug: 'privacy', title: 'Privacy Policy', liveUrl: '/privacy', label: 'Privacy Policy (/privacy)' },
  { slug: 'cookies', title: 'Cookie Policy', liveUrl: '/cookies', label: 'Cookie Policy (/cookies)' },
  { slug: 'designer-partners', title: 'Designer Partners', liveUrl: '/designer-partners', label: 'Designer Partners (/designer-partners)', isCustom: true },
  { slug: 'sustainability', title: 'Sustainability', liveUrl: '/sustainability', label: 'Sustainability (/sustainability)', isCustom: true },
  { slug: 'careers', title: 'Careers', liveUrl: '/careers', label: 'Careers (/careers)', isCustom: true },
  { slug: 'press', title: 'Press', liveUrl: '/press', label: 'Press (/press)', isCustom: true },
  { slug: 'blog', title: 'Journal / Blog', liveUrl: '/blog', label: 'Journal / Blog (/blog)', isCustom: true },
];

const SLUG_NORMALIZE_MAP: Record<string, string> = {
  'pricing-fees': 'pricing-fees',
  pricing: 'pricing-fees',
  'pricing-policy': 'pricing-fees',
  about: 'about',
  'about-us': 'about',
  'how-it-works': 'how-it-works',
  faqs: 'faqs',
  faq: 'faqs',
  contact: 'contact',
  'contact-us': 'contact',
  contactus: 'contact',
  'shipping-policy': 'shipping-policy',
  shipping: 'shipping-policy',
  'shipping-and-delivery': 'shipping-policy',
  refunds: 'refunds',
  refund: 'refunds',
  'refunds-cancellations': 'refunds',
  'deposit-policy': 'deposit-policy',
  deposit: 'deposit-policy',
  'care-policy': 'care-policy',
  care: 'care-policy',
  'care-cleaning-damage': 'care-policy',
  'seller-guidelines': 'seller-guidelines',
  seller: 'seller-guidelines',
  'seller-faq': 'seller-guidelines',
  terms: 'terms',
  'terms-and-conditions': 'terms',
  'terms-conditions': 'terms',
  privacy: 'privacy',
  'privacy-policy': 'privacy',
  cookies: 'cookies',
  cookie: 'cookies',
  'cookie-policy': 'cookies',
};

const normalizeSlug = (raw: string): string => {
  const clean = String(raw || '').trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  return SLUG_NORMALIZE_MAP[clean] || clean;
};

const EXCLUDED_EDITOR_SLUGS = new Set([
  'maintenance',
  'homepage',
  'list-your-piece',
]);

const EMPTY_DYNAMIC_PAGE: DynamicPagePayload = {
  published: false,
  fullBleed: false,
  eyebrow: '',
  title: '',
  subtitle: '',
  blocks: [],
};

export const PagesEditorTab: React.FC<PagesEditorTabProps> = ({
  pages = [],
  initialSlug = null,
  onPageSaved,
  hideAddPage = false,
}) => {
  const [dbPages, setDbPages] = useState<any[]>([]);
  const [customCreatedPages, setCustomCreatedPages] = useState<TargetServicePage[]>([]);

  useEffect(() => {
    let mounted = true;
    getAllPages()
      .then((list) => {
        if (mounted && Array.isArray(list)) setDbPages(list);
      })
      .catch(() => { });
    return () => {
      mounted = false;
    };
  }, []);

  // Load Google Fonts in Admin so live inline preview renders exact selected typography
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!document.getElementById('hok-admin-preview-google-fonts')) {
      const link = document.createElement('link');
      link.id = 'hok-admin-preview-google-fonts';
      link.rel = 'stylesheet';
      link.href = GOOGLE_FONTS_HREF;
      document.head.appendChild(link);
    }
  }, []);

  const allPageOptions = useMemo<TargetServicePage[]>(() => {
    const bySlug = new Map<string, TargetServicePage>();
    BUILTIN_SERVICE_PAGES.forEach((p) => bySlug.set(p.slug, p));

    [...pages, ...dbPages].forEach((p) => {
      const norm = normalizeSlug(String(p?.slug || ''));
      if (!norm || EXCLUDED_EDITOR_SLUGS.has(norm) || bySlug.has(norm)) return;
      const title = String(p?.title || norm).trim();
      bySlug.set(norm, {
        slug: norm,
        title,
        liveUrl: `/${norm}`,
        label: `${title} (/${norm})`,
        isCustom: true,
      });
    });

    customCreatedPages.forEach((cp) => {
      if (!EXCLUDED_EDITOR_SLUGS.has(cp.slug) && !bySlug.has(cp.slug)) bySlug.set(cp.slug, cp);
    });

    return Array.from(bySlug.values());
  }, [pages, dbPages, customCreatedPages]);

  const [selectedSlug, setSelectedSlug] = useState<string>(() => {
    if (initialSlug) {
      const norm = normalizeSlug(initialSlug);
      if (norm && !EXCLUDED_EDITOR_SLUGS.has(norm)) return norm;
    }
    return 'pricing-fees';
  });

  const activeTarget = useMemo(
    () =>
      allPageOptions.find((p) => p.slug === selectedSlug) ||
      BUILTIN_SERVICE_PAGES[0],
    [allPageOptions, selectedSlug],
  );

  const [dynamicPage, setDynamicPage] = useState<DynamicPagePayload>({ ...EMPTY_DYNAMIC_PAGE });
  const [styleConfig, setStyleConfig] = useState<PageStyleConfig>({ ...DEFAULT_PAGE_STYLE });
  const [rawSettings, setRawSettings] = useState<Record<string, any>>({});
  const [openBlocks, setOpenBlocks] = useState<Record<string, boolean>>({});
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({});
  const [previewOpenFaqIds, setPreviewOpenFaqIds] = useState<Record<string, boolean>>({});
  const [activeEditorTabByBlock, setActiveEditorTabByBlock] = useState<Record<string, string>>({});
  const [previewActiveTabByBlock, setPreviewActiveTabByBlock] = useState<Record<string, string>>({});
  const [previewSide, setPreviewSide] = useState<string>('pay');
  const [previewSplitSecId, setPreviewSplitSecId] = useState<string>('');
  const [previewSplitQId, setPreviewSplitQId] = useState<string>('');
  const [previewSplitVotes, setPreviewSplitVotes] = useState<Record<string, 'yes' | 'no'>>({});
  const [previewPlanDate, setPreviewPlanDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });
  const [previewPlanDays, setPreviewPlanDays] = useState<4 | 7>(4);
  const [previewSearchQuery, setPreviewSearchQuery] = useState('');
  const [previewCalcTab, setPreviewCalcTab] = useState<'rental' | 'preloved'>('rental');
  const [previewRentalDays, setPreviewRentalDays] = useState<'one' | 'two' | 'three'>('two');
  const [previewPrelovedChoice, setPreviewPrelovedChoice] = useState<'list' | 'offer'>('list');
  const [previewFlashId, setPreviewFlashId] = useState<string>('');
  const [previewMobileCol, setPreviewMobileCol] = useState<0 | 1>(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [fullScreenPreview, setFullScreenPreview] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageSlug, setNewPageSlug] = useState('');

  // Load selected page content (ZERO static defaults pre-filled)
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const dbData = await getPageContent(selectedSlug);
        if (!mounted) return;
        const savedSettings = dbData?.settings || {};
        setRawSettings(savedSettings);
        setStyleConfig({
          ...DEFAULT_PAGE_STYLE,
          ...(savedSettings?.style || {}),
        });
        const savedDyn = savedSettings?.dynamicPage;
        if (savedDyn && typeof savedDyn === 'object') {
          const blocks: DynamicPageBlock[] = Array.isArray(savedDyn.blocks) ? savedDyn.blocks : [];
          const loadedSides = Array.isArray(savedDyn.sides) ? savedDyn.sides : undefined;
          const isLegacyFlatPricing =
            selectedSlug === 'pricing-fees' &&
            (!loadedSides || loadedSides.length === 0) &&
            blocks.some(
              (b) =>
                b.type === 'rich' &&
                /what you pay|every charge,\s*at a glance|your order,\s*in\s*numbers/i.test(
                  String(b.htmlContent || ''),
                ),
            );

          if (isLegacyFlatPricing) {
            const tpl = getEditorialTemplateForPage('pricing-fees', 'Pricing & Fees');
            if (tpl) {
              const mergedStyle: PageStyleConfig = {
                ...DEFAULT_PAGE_STYLE,
                ...(tpl.style || {}),
                ...(savedSettings?.style || {}),
              };
              const upgradedDyn: DynamicPagePayload = {
                published: Boolean(savedDyn.published),
                publishedAt: savedDyn.publishedAt,
                fullBleed: Boolean(tpl.fullBleed),
                enableAnimations: tpl.enableAnimations !== false,
                showScrollProgress: tpl.showScrollProgress !== false,
                heroItalicWord: tpl.heroItalicWord,
                enableSearch: Boolean(tpl.enableSearch),
                searchPlaceholder: tpl.searchPlaceholder,
                popularLinks: tpl.popularLinks,
                enableSectionBar: Boolean(tpl.enableSectionBar),
                sides: tpl.sides,
                showFloatingWhatsApp: Boolean(tpl.showFloatingWhatsApp),
                eyebrow: tpl.eyebrow,
                title: tpl.title,
                subtitle: tpl.subtitle,
                blocks: tpl.blocks,
              };
              const nextSettings = {
                ...savedSettings,
                style: mergedStyle,
                dynamicPage: upgradedDyn,
              };
              setRawSettings(nextSettings);
              setStyleConfig(mergedStyle);
              setDynamicPage(upgradedDyn);
              setPreviewSide(upgradedDyn.sides?.[0]?.id || 'pay');
              setPreviewSearchQuery('');
              setPreviewFlashId('');
              setOpenBlocks(upgradedDyn.blocks[0]?.id ? { [upgradedDyn.blocks[0].id]: true } : {});
              setOpenFaqIds({});
              setPreviewOpenFaqIds({});
              setActiveEditorTabByBlock({});
              setPreviewActiveTabByBlock({});
              setIsDirty(false);
              try {
                await savePageContent(selectedSlug, {
                  title: 'Pricing & Fees',
                  settings: nextSettings,
                });
                if (mounted) {
                  setRawSettings(nextSettings);
                  setIsDirty(false);
                }
                toast.success('Pricing & Fees upgraded with interactive tabs & calculator');
              } catch (persistErr) {
                console.warn('[PagesEditorTab] pricing-fees auto-upgrade save error:', persistErr);
              }
              return;
            }
          }

          const isLegacyFlatSeller =
            selectedSlug === 'seller-guidelines' &&
            !blocks.some((b) => b.type === 'faq') &&
            blocks.some(
              (b) =>
                b.type === 'rich' &&
                /guidelines chapters navigation|two ways to list|keep it with you|before your piece goes live|when your piece is sold/i.test(
                  String(b.htmlContent || ''),
                ),
            );

          if (isLegacyFlatSeller) {
            const tpl = getEditorialTemplateForPage('seller-guidelines', 'Seller Guidelines');
            if (tpl) {
              const mergedStyle: PageStyleConfig = {
                ...DEFAULT_PAGE_STYLE,
                ...(tpl.style || {}),
                ...(savedSettings?.style || {}),
              };
              const upgradedDyn: DynamicPagePayload = {
                published: Boolean(savedDyn.published),
                publishedAt: savedDyn.publishedAt,
                fullBleed: Boolean(tpl.fullBleed),
                enableAnimations: tpl.enableAnimations !== false,
                showScrollProgress: tpl.showScrollProgress !== false,
                heroItalicWord: tpl.heroItalicWord,
                enableSearch: Boolean(tpl.enableSearch),
                searchPlaceholder: tpl.searchPlaceholder,
                popularLinks: tpl.popularLinks,
                enableSectionBar: Boolean(tpl.enableSectionBar),
                sides: tpl.sides,
                showFloatingWhatsApp: Boolean(tpl.showFloatingWhatsApp),
                eyebrow: tpl.eyebrow,
                title: tpl.title,
                subtitle: tpl.subtitle,
                blocks: tpl.blocks,
              };
              const nextSettings = {
                ...savedSettings,
                style: mergedStyle,
                dynamicPage: upgradedDyn,
              };
              setRawSettings(nextSettings);
              setStyleConfig(mergedStyle);
              setDynamicPage(upgradedDyn);
              setPreviewSide('pay');
              setPreviewSearchQuery('');
              setPreviewFlashId('');
              setOpenBlocks(upgradedDyn.blocks[0]?.id ? { [upgradedDyn.blocks[0].id]: true } : {});
              setOpenFaqIds({});
              setPreviewOpenFaqIds({});
              setActiveEditorTabByBlock({});
              setPreviewActiveTabByBlock({});
              setIsDirty(false);
              try {
                await savePageContent(selectedSlug, {
                  title: 'Seller Guidelines',
                  settings: nextSettings,
                });
                if (mounted) {
                  setRawSettings(nextSettings);
                  setIsDirty(false);
                }
                toast.success('Seller Guidelines upgraded with interactive chapters & FAQs');
              } catch (persistErr) {
                console.warn('[PagesEditorTab] seller-guidelines auto-upgrade save error:', persistErr);
              }
              return;
            }
          }

          setDynamicPage({
            published: Boolean(savedDyn.published),
            publishedAt: savedDyn.publishedAt,
            fullBleed: Boolean(savedDyn.fullBleed),
            enableAnimations: savedDyn.enableAnimations !== false,
            showScrollProgress: savedDyn.showScrollProgress !== false,
            heroItalicWord: savedDyn.heroItalicWord ? String(savedDyn.heroItalicWord) : undefined,
            enableSearch: Boolean(savedDyn.enableSearch),
            searchPlaceholder: savedDyn.searchPlaceholder ? String(savedDyn.searchPlaceholder) : undefined,
            popularLinks: Array.isArray(savedDyn.popularLinks) ? savedDyn.popularLinks : undefined,
            enableSectionBar: Boolean(savedDyn.enableSectionBar),
            sides: loadedSides,
            sidesStyle: savedDyn.sidesStyle === 'arch-cards' ? 'arch-cards' : undefined,
            sidesLabel: savedDyn.sidesLabel ? String(savedDyn.sidesLabel) : undefined,
            faqLayout: savedDyn.faqLayout === 'split-reading' ? 'split-reading' : 'accordion',
            showFloatingWhatsApp: Boolean(savedDyn.showFloatingWhatsApp),
            eyebrow: String(savedDyn.eyebrow || ''),
            title: String(savedDyn.title || ''),
            subtitle: String(savedDyn.subtitle || ''),
            blocks,
          });
          setPreviewSide(loadedSides?.[0]?.id || 'pay');
          setPreviewSearchQuery('');
          setPreviewFlashId('');
          setOpenBlocks(blocks[0]?.id ? { [blocks[0].id]: true } : {});
        } else {
          setDynamicPage({ ...EMPTY_DYNAMIC_PAGE });
          setPreviewSide('pay');
          setPreviewSearchQuery('');
          setPreviewFlashId('');
          setOpenBlocks({});
        }
        setOpenFaqIds({});
        setPreviewOpenFaqIds({});
        setActiveEditorTabByBlock({});
        setPreviewActiveTabByBlock({});
        setIsDirty(false);
      } catch (err) {
        console.warn('[PagesEditorTab] load error:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [selectedSlug]);

  const updateDyn = (patch: Partial<DynamicPagePayload>) => {
    setIsDirty(true);
    setDynamicPage((prev) => ({ ...prev, ...patch }));
  };

  const updateStyle = (patch: Partial<PageStyleConfig>) => {
    setIsDirty(true);
    setStyleConfig((prev) => ({ ...prev, ...patch }));
  };

  const addBlock = (type: DynamicBlockType) => {
    const id = `blk_${type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let newBlock: DynamicPageBlock;
    if (type === 'rich') {
      newBlock = {
        id,
        type: 'rich',
        heading: '',
        subtitle: '',
        htmlContent: '',
      };
    } else if (type === 'table') {
      newBlock = {
        id,
        type: 'table',
        heading: '',
        subtitle: '',
        columnsCount: 3,
        col1Header: 'Renting',
        col2Header: 'Buying Preloved',
        rows: [
          {
            id: `row_${Date.now()}`,
            label: '',
            col1Title: '',
            col1Note: '',
            col2Title: '',
            col2Note: '',
          },
        ],
      };
    } else if (type === 'tabs') {
      const t1 = `tab_${Date.now()}_1`;
      const t2 = `tab_${Date.now()}_2`;
      newBlock = {
        id,
        type: 'tabs',
        heading: '',
        subtitle: '',
        tabStyle: 'pill',
        introHtml: '',
        footerHtml: '',
        tabs: [
          {
            id: t1,
            label: 'Tab 1',
            sublabel: '',
            accentColor: '#1a1612',
            contentHtml: '<p>Add rich content for the first tab here...</p>',
          },
          {
            id: t2,
            label: 'Tab 2',
            sublabel: '',
            accentColor: '#6b7e5a',
            contentHtml: '<p>Add rich content for the second tab here...</p>',
          },
        ],
      };
      setActiveEditorTabByBlock((prev) => ({ ...prev, [id]: t1 }));
      setPreviewActiveTabByBlock((prev) => ({ ...prev, [id]: t1 }));
    } else if (type === 'calculator') {
      newBlock = {
        id,
        type: 'calculator',
        cardLabel: 'In Numbers — Worked Examples',
        heading: 'Your order, in numbers',
        subtitle:
          'One rental and one preloved piece, added up line by line. Every piece shows its own prices before you book or buy.',
        side: dynamicPage.sides?.[0]?.id || 'all',
        barLabel: 'In numbers',
        calculator: {
          rentalTabLabel: 'A rental',
          rentalLead:
            'A bridal lehenga priced at ₹18,000 for its standard window of 3 days, with a daily rate of ₹3,500 and a deposit of ₹20,000.',
          rentalWindowPrice: 18000,
          rentalDailyRate: 3500,
          rentalGstPct: 18,
          rentalDepositAmount: 20000,
          rentalNote:
            'If it comes back after its Return Date, each late day costs ₹3,500 plus GST, exactly like an extra day.',
          rentalDepositNote:
            'Returned within 3 to 5 business days of inspection, to the account it came from.',
          prelovedTabLabel: 'A preloved piece',
          prelovedLead:
            'A designer saree listed at ₹60,000, on which an offer of ₹54,000 has been accepted.',
          prelovedListPrice: 60000,
          prelovedOfferPrice: 54000,
          prelovedGstPct: 5,
          prelovedNote: 'No deposit, and nothing more to pay once it is yours.',
        },
      };
    } else {
      const firstQId = `faq_${Date.now()}`;
      newBlock = {
        id,
        type: 'faq',
        heading: '',
        subtitle: '',
        items: [
          {
            id: firstQId,
            question: '',
            badgeText: '',
            badgeTone: 'neutral',
            answerHtml: '',
          },
        ],
      };
      setOpenFaqIds((prev) => ({ ...prev, [firstQId]: true }));
    }

    setIsDirty(true);
    setDynamicPage((prev) => ({ ...prev, blocks: [...prev.blocks, newBlock] }));
    setOpenBlocks((prev) => ({ ...prev, [id]: true }));
  };

  const updateBlock = (blockId: string, patch: Partial<DynamicPageBlock>) => {
    setIsDirty(true);
    setDynamicPage((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
    }));
  };

  const moveBlock = (blockId: string, dir: -1 | 1) => {
    setIsDirty(true);
    setDynamicPage((prev) => {
      const idx = prev.blocks.findIndex((b) => b.id === blockId);
      const targetIdx = idx + dir;
      if (idx < 0 || targetIdx < 0 || targetIdx >= prev.blocks.length) return prev;
      const next = [...prev.blocks];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      return { ...prev, blocks: next };
    });
  };

  const deleteBlock = (blockId: string) => {
    setIsDirty(true);
    setDynamicPage((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== blockId),
    }));
  };

  const addTableRow = (blockId: string) => {
    const newRow: DynamicTableRow = {
      id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label: '',
      col1Title: '',
      col1Note: '',
      col2Title: '',
      col2Note: '',
    };
    setIsDirty(true);
    setDynamicPage((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId ? { ...b, rows: [...(b.rows || []), newRow] } : b,
      ),
    }));
  };

  const updateTableRow = (blockId: string, rowId: string, patch: Partial<DynamicTableRow>) => {
    setIsDirty(true);
    setDynamicPage((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId
          ? {
            ...b,
            rows: (b.rows || []).map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
          }
          : b,
      ),
    }));
  };

  const deleteTableRow = (blockId: string, rowId: string) => {
    setIsDirty(true);
    setDynamicPage((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId
          ? { ...b, rows: (b.rows || []).filter((r) => r.id !== rowId) }
          : b,
      ),
    }));
  };

  const addFaqItem = (blockId: string) => {
    const qId = `faq_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const newItem: DynamicFaqItem = {
      id: qId,
      question: '',
      badgeText: '',
      badgeTone: 'neutral',
      answerHtml: '',
    };
    setIsDirty(true);
    setDynamicPage((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId ? { ...b, items: [...(b.items || []), newItem] } : b,
      ),
    }));
    setOpenFaqIds((prev) => ({ ...prev, [qId]: true }));
  };

  const updateFaqItem = (blockId: string, qId: string, patch: Partial<DynamicFaqItem>) => {
    setIsDirty(true);
    setDynamicPage((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId
          ? {
            ...b,
            items: (b.items || []).map((q) => (q.id === qId ? { ...q, ...patch } : q)),
          }
          : b,
      ),
    }));
  };

  const deleteFaqItem = (blockId: string, qId: string) => {
    setIsDirty(true);
    setDynamicPage((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId
          ? { ...b, items: (b.items || []).filter((q) => q.id !== qId) }
          : b,
      ),
    }));
  };

  const addTabItem = (blockId: string) => {
    const tId = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const newTab: DynamicTabItem = {
      id: tId,
      label: 'New Tab',
      sublabel: '',
      accentColor: '#1a1612',
      contentHtml: '<p>Add content for this tab...</p>',
    };
    setIsDirty(true);
    setDynamicPage((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId ? { ...b, tabs: [...(b.tabs || []), newTab] } : b,
      ),
    }));
    setActiveEditorTabByBlock((prev) => ({ ...prev, [blockId]: tId }));
    setPreviewActiveTabByBlock((prev) => ({ ...prev, [blockId]: tId }));
  };

  const updateTabItem = (blockId: string, tabId: string, patch: Partial<DynamicTabItem>) => {
    setIsDirty(true);
    setDynamicPage((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId
          ? {
            ...b,
            tabs: (b.tabs || []).map((t) => (t.id === tabId ? { ...t, ...patch } : t)),
          }
          : b,
      ),
    }));
  };

  const deleteTabItem = (blockId: string, tabId: string) => {
    setIsDirty(true);
    setDynamicPage((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId
          ? { ...b, tabs: (b.tabs || []).filter((t) => t.id !== tabId) }
          : b,
      ),
    }));
  };

  const persistDynamicState = async (publishState: boolean, toastMsg: string) => {
    if (
      publishState &&
      !String(dynamicPage.title || '').trim() &&
      dynamicPage.blocks.length === 0
    ) {
      toast.error('Please add at least a Page Heading or one section before publishing.');
      return;
    }

    setSaving(true);
    try {
      const nextPayload: DynamicPagePayload = {
        ...dynamicPage,
        published: publishState,
        publishedAt: publishState ? new Date().toISOString() : dynamicPage.publishedAt,
      };
      const nextSettings = {
        ...rawSettings,
        style: styleConfig,
        dynamicPage: nextPayload,
      };
      await savePageContent(selectedSlug, {
        title: dynamicPage.title.trim() || activeTarget.title,
        settings: nextSettings,
      });
      setRawSettings(nextSettings);
      setDynamicPage(nextPayload);
      setIsDirty(false);
      toast.success(toastMsg);
      onPageSaved?.(selectedSlug);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save page changes');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustomPage = async () => {
    const title = newPageTitle.trim();
    const slug = normalizeSlug(
      newPageSlug.trim() || title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    );
    if (!title || !slug) {
      toast.error('Page title and URL slug are both required.');
      return;
    }
    if (EXCLUDED_EDITOR_SLUGS.has(slug)) {
      toast.error(`"/${slug}" is a built-in interactive page and cannot be edited here.`);
      return;
    }
    try {
      await savePage({
        slug: `/${slug}`,
        title,
        groupId: 'content-help',
        summary: `${title} custom dynamic page`,
        isBuilt: true,
        health: 'Healthy',
      });
      const created: TargetServicePage = {
        slug,
        title,
        liveUrl: `/${slug}`,
        label: `${title} (/${slug})`,
        isCustom: true,
      };
      setCustomCreatedPages((prev) => [...prev, created]);
      setShowAddModal(false);
      setNewPageTitle('');
      setNewPageSlug('');
      setSelectedSlug(slug);
      toast.success(`"${title}" page created! Add sections and click Publish when ready.`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create page');
    }
  };

  const handleImportLivePageUI = async () => {
    if (importing) return;
    if (
      (dynamicPage.blocks.length > 0 || dynamicPage.title.trim()) &&
      !window.confirm('Replace current editor header and sections with the imported live page UI?')
    ) {
      return;
    }

    setImporting(true);
    try {
      if (
        activeTarget.isCustom ||
        activeTarget.slug === 'about' ||
        activeTarget.slug === 'pricing-fees' ||
        activeTarget.slug === 'seller-guidelines'
      ) {
        const tpl = getEditorialTemplateForPage(activeTarget.slug, activeTarget.title);
        const nextStyle: PageStyleConfig = {
          ...DEFAULT_PAGE_STYLE,
          ...(tpl.style || {}),
        };
        const nextDynamicPage: DynamicPagePayload = {
          ...dynamicPage,
          fullBleed: Boolean(tpl.fullBleed),
          enableAnimations: tpl.enableAnimations !== false,
          showScrollProgress: tpl.showScrollProgress !== false,
          heroItalicWord: tpl.heroItalicWord,
          enableSearch: Boolean(tpl.enableSearch),
          searchPlaceholder: tpl.searchPlaceholder,
          popularLinks: tpl.popularLinks,
          enableSectionBar: Boolean(tpl.enableSectionBar),
          sides: tpl.sides,
          showFloatingWhatsApp: Boolean(tpl.showFloatingWhatsApp),
          eyebrow: tpl.eyebrow,
          title: tpl.title,
          subtitle: tpl.subtitle,
          blocks: tpl.blocks,
        };
        const nextSettings = {
          ...rawSettings,
          style: nextStyle,
          dynamicPage: nextDynamicPage,
        };

        setDynamicPage(nextDynamicPage);
        setStyleConfig(nextStyle);
        setPreviewSide(tpl.sides?.[0]?.id || 'pay');
        setPreviewSearchQuery('');
        setPreviewFlashId('');
        setOpenBlocks(tpl.blocks[0]?.id ? { [tpl.blocks[0].id]: true } : {});
        setOpenFaqIds({});
        setPreviewOpenFaqIds({});
        setActiveEditorTabByBlock({});
        setPreviewActiveTabByBlock({});

        try {
          await savePageContent(selectedSlug, {
            title: nextDynamicPage.title.trim() || activeTarget.title,
            settings: nextSettings,
          });
          setRawSettings(nextSettings);
          setIsDirty(false);
          onPageSaved?.(selectedSlug);
          toast.success(
            `Imported & saved "${activeTarget.title}" UI with colors & fonts (${tpl.blocks.length} sections)${nextDynamicPage.published ? ' — live site updated!' : ' — click Publish when ready to go live.'
            }`,
          );
        } catch (saveErr: any) {
          setIsDirty(true);
          toast.error(
            saveErr?.message ||
            'Imported UI into editor, but failed to auto-save to database. Click Save Draft.',
          );
        }
        return;
      }

      const imported = await importStructuredPageFromIframe(activeTarget.liveUrl);
      const nextBlocks: DynamicPageBlock[] = imported.blocks.map((b) => ({
        id: b.id,
        type: b.type,
        cardLabel: b.cardLabel,
        heading: b.heading,
        subtitle: b.subtitle,
        side: b.side,
        sectionNumber: b.sectionNumber,
        barLabel: b.barLabel,
        animation: b.animation || 'fade-up',
        htmlContent: b.htmlContent,
        items: b.items,
        tabStyle: b.tabStyle,
        introHtml: b.introHtml,
        footerHtml: b.footerHtml,
        tabs: b.tabs,
        showRentalPlanner: b.showRentalPlanner,
        careNoteHtml: b.careNoteHtml,
      }));

      const nextStyle: PageStyleConfig = {
        ...styleConfig,
        ...(imported.bgColor ? { bgColor: imported.bgColor } : {}),
        ...(imported.textColor ? { textColor: imported.textColor } : {}),
      };
      const nextDynamicPage: DynamicPagePayload = {
        ...dynamicPage,
        enableAnimations: true,
        showScrollProgress: true,
        heroItalicWord: imported.heroItalicWord,
        enableSearch: Boolean(imported.enableSearch),
        searchPlaceholder: imported.searchPlaceholder,
        popularLinks: imported.popularLinks,
        enableSectionBar: Boolean(imported.enableSectionBar),
        sides: imported.sides,
        sidesStyle: imported.sidesStyle,
        sidesLabel: imported.sidesLabel,
        faqLayout: imported.faqLayout || 'accordion',
        showFloatingWhatsApp: Boolean(imported.showFloatingWhatsApp),
        eyebrow: imported.eyebrow,
        title: imported.title || dynamicPage.title,
        subtitle: imported.subtitle,
        blocks: nextBlocks,
      };
      const nextSettings = {
        ...rawSettings,
        style: nextStyle,
        dynamicPage: nextDynamicPage,
      };

      setDynamicPage(nextDynamicPage);
      setStyleConfig(nextStyle);
      setPreviewSide(imported.sides?.[0]?.id || 'pay');
      setPreviewSearchQuery('');
      setPreviewFlashId('');
      setOpenBlocks(nextBlocks[0]?.id ? { [nextBlocks[0].id]: true } : {});
      setOpenFaqIds({});
      setPreviewOpenFaqIds({});
      setActiveEditorTabByBlock({});
      setPreviewActiveTabByBlock({});

      try {
        await savePageContent(selectedSlug, {
          title: nextDynamicPage.title.trim() || activeTarget.title,
          settings: nextSettings,
        });
        setRawSettings(nextSettings);
        setIsDirty(false);
        onPageSaved?.(selectedSlug);
        toast.success(
          `Imported & saved ${nextBlocks.length} editable sections from ${activeTarget.liveUrl} with colors & fonts${nextDynamicPage.published ? ' — live site updated!' : '!'
          }`,
        );
      } catch (saveErr: any) {
        setIsDirty(true);
        toast.error(
          saveErr?.message ||
          'Imported UI into editor, but failed to auto-save to database. Click Save Draft.',
        );
      }
    } catch (err: any) {
      toast.error(err?.message || 'Could not import live page UI');
    } finally {
      setImporting(false);
    }
  };

  const visibleBlocks = useMemo(
    () => dynamicPage.blocks.filter((b) => !b.hidden),
    [dynamicPage.blocks],
  );
  const hasPreviewHero = Boolean(
    dynamicPage.eyebrow.trim() || dynamicPage.title.trim() || dynamicPage.subtitle.trim(),
  );
  const hasAnyPreviewContent = hasPreviewHero || visibleBlocks.length > 0;

  const formatInrPreview = (num: number) =>
    `₹${Math.round(Number(num) || 0).toLocaleString('en-IN')}`;

  const renderHeroTitleWithItalic = (titleStr: string, italicWord?: string) => {
    const t = String(titleStr || '');
    const it = String(italicWord || '').trim();
    if (!it) return t;
    const idx = t.toLowerCase().indexOf(it.toLowerCase());
    if (idx < 0) return t;
    const before = t.slice(0, idx);
    const mid = t.slice(idx, idx + it.length);
    const after = t.slice(idx + it.length);
    return (
      <>
        {before}
        <em style={{ fontStyle: 'italic', color: styleConfig.accentColor }}>{mid}</em>
        {after}
      </>
    );
  };

  const jumpPreviewToTarget = (targetId: string, preferredSide?: string) => {
    const cleanId = String(targetId || '').replace(/^#/, '').trim();
    if (!cleanId) return;
    if (cleanId.startsWith('switch-side:')) {
      const nextS = cleanId.split(':')[1] || 'pay';
      setPreviewSide(nextS);
      setPreviewSplitSecId('');
      setPreviewSplitQId('');
      window.setTimeout(() => {
        const el = document.querySelector('[data-preview-split="1"]');
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 70);
      return;
    }
    if (cleanId === 'action:print') {
      toast.success('Print / Save as PDF triggers on the live page.');
      return;
    }

    let resolvedSide = preferredSide;
    let resolvedBlkId = '';
    let isFaqQuestion = false;
    for (const blk of visibleBlocks) {
      if (blk.id === cleanId) {
        resolvedBlkId = blk.id;
        if (blk.side && blk.side !== 'all') resolvedSide = resolvedSide || blk.side;
      }
      if (blk.type === 'faq' && Array.isArray(blk.items)) {
        const hit = blk.items.find((it) => it.id === cleanId);
        if (hit) {
          isFaqQuestion = true;
          resolvedBlkId = blk.id;
          if (blk.side && blk.side !== 'all') {
            resolvedSide = resolvedSide || blk.side;
          }
          break;
        }
      }
    }
    if (resolvedSide && dynamicPage.sides?.some((s) => s.id === resolvedSide)) {
      setPreviewSide(resolvedSide);
    }
    const isSplit = dynamicPage.faqLayout === 'split-reading';
    if (isFaqQuestion) {
      if (isSplit) {
        if (resolvedBlkId) setPreviewSplitSecId(resolvedBlkId);
        setPreviewSplitQId(cleanId);
      } else {
        setPreviewOpenFaqIds((prev) => ({ ...prev, [cleanId]: true }));
      }
    } else if (isSplit && resolvedBlkId) {
      setPreviewSplitSecId(resolvedBlkId);
      const secMatch = visibleBlocks.find((b) => b.id === resolvedBlkId);
      if (secMatch?.items?.[0]?.id) setPreviewSplitQId(secMatch.items[0].id);
    }
    setPreviewSearchQuery('');
    setPreviewFlashId(cleanId);
    window.setTimeout(() => {
      const el =
        (isFaqQuestion && isSplit ? document.querySelector('[data-preview-split="1"]') : null) ||
        document.getElementById(`preview-target-${cleanId}`) ||
        document.querySelector('[data-preview-split="1"]');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: isSplit ? 'start' : 'center' });
    }, 80);
    window.setTimeout(() => {
      setPreviewFlashId((prev) => (prev === cleanId ? '' : prev));
    }, 2400);
  };

  const renderInlinePreviewContent = (deviceMode: 'desktop' | 'tablet' | 'mobile') => {
    const isMobileMode = deviceMode === 'mobile';
    const isTabletMode = deviceMode === 'tablet';
    const isFullBleed =
      Boolean(dynamicPage.fullBleed) ||
      (!hasPreviewHero && activeTarget.slug === 'about' && visibleBlocks.length > 0);
    const animationsEnabled = dynamicPage.enableAnimations !== false;
    const sides = Array.isArray(dynamicPage.sides) ? dynamicPage.sides : [];
    const visibleSides = sides.filter((s) => !s.isHiddenCard);
    const sidesStyle = dynamicPage.sidesStyle || 'bar';
    const sidesLabel = dynamicPage.sidesLabel || 'Or choose where you are';
    const hasSides = sides.length > 0;
    const activePreviewSide = hasSides
      ? sides.find((s) => s.id === previewSide)?.id || sides[0].id
      : 'all';

    const ledgerBlocks = visibleBlocks.filter((b) => b.isLedgerCard);
    const activeLedgerBlock = hasSides
      ? ledgerBlocks.find((b) => b.side === activePreviewSide) || ledgerBlocks[0]
      : ledgerBlocks[0];
    const hasLedger = Boolean(activeLedgerBlock);

    const sideVisibleBlocks = visibleBlocks.filter((b) => {
      if (b.isLedgerCard) return false;
      if (!hasSides || !b.side || b.side === 'all') return true;
      return b.side === activePreviewSide;
    });

    const allFaqSearchHits = visibleBlocks.flatMap((blk) =>
      blk.type === 'faq' && Array.isArray(blk.items)
        ? blk.items.map((it) => ({
          id: it.id,
          question: it.question,
          sectionTitle: blk.heading || blk.barLabel || 'FAQ',
          side: blk.side && blk.side !== 'all' ? blk.side : undefined,
        }))
        : [],
    );
    const qNorm = previewSearchQuery.trim().toLowerCase();
    const filteredSearchHits = qNorm
      ? allFaqSearchHits
        .filter(
          (h) =>
            h.question.toLowerCase().includes(qNorm) ||
            h.sectionTitle.toLowerCase().includes(qNorm),
        )
        .slice(0, 7)
      : [];

    const secBarBlocks = sideVisibleBlocks.filter((b) => b.barLabel || (b.type === 'faq' && b.heading));

    return (
      <div
        style={{
          backgroundColor: styleConfig.bgColor,
          color: styleConfig.textColor,
          fontFamily: styleConfig.bodyFont,
          minHeight: '100%',
        }}
        onClick={(e) => {
          const anchor = (e.target as HTMLElement)?.closest?.('a[href]');
          if (!anchor) return;
          const href = String(anchor.getAttribute('href') || '').trim();
          if (href.startsWith('#')) {
            e.preventDefault();
            jumpPreviewToTarget(href);
          }
        }}
        className={`hok-preview-canvas is-${deviceMode}${isFullBleed ? ' is-full-bleed' : ''}${!animationsEnabled ? ' is-motion-off' : ''
          } transition-colors`}
      >
        {/* Breadcrumb Preview */}
        {!isFullBleed && (
          <div
            style={{
              padding: isMobileMode ? '14px 16px 0' : '18px 28px 0',
              fontSize: '11px',
              opacity: 0.7,
            }}
          >
            Home / {dynamicPage.title.trim() || activeTarget.title}
          </div>
        )}

        {!hasAnyPreviewContent ? (
          <div className="px-6 py-20 text-center space-y-2">
            <div
              style={{ fontFamily: styleConfig.headingFont, color: styleConfig.textColor }}
              className="text-2xl font-normal"
            >
              Empty Dynamic Canvas — {activeTarget.title}
            </div>
            <p className="text-xs opacity-70 max-w-md mx-auto leading-relaxed">
              Add a heading, Word text/images, a comparison table, or an FAQ section on the left.
              You will see a real-time preview right here, and once you click <strong>Publish</strong>,
              it will go live on <code>{activeTarget.liveUrl}</code>.
            </p>
          </div>
        ) : (
          <div
            style={{
              padding: isFullBleed
                ? '0'
                : hasLedger
                  ? isMobileMode
                    ? '20px 0 40px'
                    : '28px 0 52px'
                  : isMobileMode
                    ? '22px 16px 40px'
                    : '32px 28px 52px',
            }}
          >
            {/* Hero Preview */}
            {hasPreviewHero && (
              <div
                className="text-center max-w-2xl mx-auto px-4"
                style={
                  isFullBleed
                    ? { padding: isMobileMode ? '28px 16px' : '44px 28px 32px' }
                    : hasLedger
                      ? { paddingBottom: isMobileMode ? '68px' : '96px' }
                      : { paddingBottom: '28px' }
                }
              >
                {dynamicPage.eyebrow.trim() && (
                  <div
                    className="inline-flex items-center gap-2.5 text-[10px] uppercase tracking-[0.22em] font-semibold mb-3"
                    style={{ color: styleConfig.accentColor }}
                  >
                    <span
                      className="inline-block w-5 h-px"
                      style={{ backgroundColor: styleConfig.accentColor }}
                    />
                    {dynamicPage.eyebrow}
                    <span
                      className="inline-block w-5 h-px"
                      style={{ backgroundColor: styleConfig.accentColor }}
                    />
                  </div>
                )}
                {dynamicPage.title.trim() && (
                  <h1
                    style={{
                      fontFamily: styleConfig.headingFont,
                      color: styleConfig.textColor,
                      fontSize: isMobileMode ? '32px' : '46px',
                      lineHeight: 1.06,
                      fontWeight: 300,
                      margin: 0,
                    }}
                  >
                    {renderHeroTitleWithItalic(dynamicPage.title, dynamicPage.heroItalicWord)}
                  </h1>
                )}
                {dynamicPage.subtitle.trim() && (
                  <p className="mt-3 text-sm opacity-80 leading-relaxed font-light max-w-lg mx-auto">
                    {dynamicPage.subtitle}
                  </p>
                )}

                {dynamicPage.enableSearch && (
                  <div className="relative max-w-md mx-auto mt-6 text-left">
                    <div className="flex items-center gap-2.5 border-b border-[#1a1612] pb-2">
                      <Search className="w-4 h-4 text-[#1a1612] shrink-0" />
                      <input
                        type="search"
                        value={previewSearchQuery}
                        onChange={(e) => setPreviewSearchQuery(e.target.value)}
                        placeholder={
                          dynamicPage.searchPlaceholder || 'Search any question on this page...'
                        }
                        className="w-full bg-transparent text-xs outline-none text-[#1a1612] placeholder:text-[#a79b8d]"
                      />
                      {previewSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setPreviewSearchQuery('')}
                          className="text-[10px] uppercase tracking-wider text-[#8a7e72] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    {qNorm && (
                      <div className="mt-1 bg-[#fffefb] border border-[#e8e0d4] shadow-lg max-h-56 overflow-y-auto z-30 relative">
                        {filteredSearchHits.length === 0 ? (
                          <div className="p-3 text-xs text-[#6e6358]">
                            No matching answers found.
                          </div>
                        ) : (
                          filteredSearchHits.map((hit) => (
                            <button
                              key={hit.id}
                              type="button"
                              onClick={() => jumpPreviewToTarget(hit.id, hit.side)}
                              className="w-full text-left px-3 py-2 border-b border-[#f0eae0] hover:bg-[#faf7f2] cursor-pointer block"
                            >
                              <div
                                style={{ fontFamily: styleConfig.headingFont }}
                                className="text-sm text-[#1a1612]"
                              >
                                {hit.question}
                              </div>
                              <div className="text-[10px] text-[#8a7e72]">{hit.sectionTitle}</div>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}

                {Array.isArray(dynamicPage.popularLinks) && dynamicPage.popularLinks.length > 0 && (
                  <div className="mt-4 flex flex-wrap justify-center items-center gap-x-3 gap-y-1.5 text-[11px] text-[#8a7e72]">
                    <span>Popular:</span>
                    {dynamicPage.popularLinks.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => jumpPreviewToTarget(pl.targetId, pl.side)}
                        className="border-b border-[#e8e0d4] hover:border-[#c9a96e] text-[#5a4f46] hover:text-[#1a1612] cursor-pointer pb-0.5 transition-colors"
                      >
                        {pl.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Standalone Perspective Switcher in Preview (Standard Bar OR Arch Moment Cards) */}
            {hasSides && !activeLedgerBlock && visibleSides.length > 0 && (
              sidesStyle === 'arch-cards' ? (
                <div className="max-w-5xl mx-auto px-4 mt-4">
                  {sidesLabel && (
                    <div className="text-center text-[10px] uppercase tracking-[0.22em] text-[#8a7e72] mb-3.5">
                      {sidesLabel}
                    </div>
                  )}
                  <div
                    className="grid gap-3"
                    style={{
                      gridTemplateColumns: isMobileMode
                        ? 'repeat(2, minmax(0, 1fr))'
                        : fullScreenPreview
                        ? 'repeat(6, minmax(0, 1fr))'
                        : 'repeat(3, minmax(0, 1fr))',
                    }}
                  >
                    {visibleSides.map((s) => {
                      const isSel = s.id === activePreviewSide;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={(e) => {
                            const canvas = e.currentTarget.closest('.hok-preview-canvas');
                            setPreviewSide(s.id);
                            setPreviewSplitSecId('');
                            setPreviewSplitQId('');
                            window.setTimeout(() => {
                              const targetEl =
                                canvas?.querySelector('[data-preview-split="1"]') ||
                                canvas?.querySelector(`[data-block-side="${s.id}"]`) ||
                                canvas?.querySelector('[data-preview-secbar="1"]');
                              targetEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }, 70);
                          }}
                          style={{
                            background:
                              s.bgGradient ||
                              'linear-gradient(162deg, #43322A 0%, #1B120D 100%)',
                          }}
                          className={`hok-preview-arch-card text-left cursor-pointer ${
                            isSel ? 'is-active' : ''
                          }`}
                        >
                          <svg
                            className="hok-preview-arch-svg"
                            viewBox="0 0 80 112"
                            aria-hidden="true"
                          >
                            <path d="M5 111V47C5 23 21 7 40 2c19 5 35 21 35 45v64" />
                            <path
                              className="is-in"
                              d="M15 111V51c0-17 11-30 25-35 14 5 25 18 25 35v60"
                            />
                            <path d="M40 2v9" />
                            <path
                              className="is-in"
                              d="M28 111V70c0-7 5-12 12-15 7 3 12 8 12 15v41"
                            />
                          </svg>
                          {s.eyebrow && (
                            <div className="hok-preview-arch-for">
                              <span
                                className="hok-preview-arch-dot"
                                style={{ backgroundColor: s.dotColor || '#C9A96E' }}
                              />
                              <span>{s.eyebrow}</span>
                            </div>
                          )}
                          <div
                            style={{ fontFamily: styleConfig.headingFont }}
                            className="hok-preview-arch-title"
                          >
                            {s.title}
                          </div>
                          {s.countLabel && (
                            <div className="hok-preview-arch-count">{s.countLabel}</div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="max-w-4xl mx-auto px-4 mt-4">
                  <div
                    className="grid border border-[#e8e0d4] bg-[#fffefb] shadow-sm"
                    style={{
                      gridTemplateColumns: isMobileMode
                        ? '1fr'
                        : `repeat(${visibleSides.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {visibleSides.map((s) => {
                      const isSel = s.id === activePreviewSide;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setPreviewSide(s.id)}
                          className={`text-left px-5 py-3.5 cursor-pointer relative transition-colors border-b sm:border-b-0 sm:border-r last:border-b-0 last:border-r-0 border-[#e8e0d4] ${isSel ? 'bg-[#1a1612] text-[#faf7f2]' : 'bg-[#fffefb] hover:bg-[#faf7f2]'
                            }`}
                        >
                          <div
                            className="text-[9px] uppercase tracking-[0.2em] font-medium"
                            style={{ color: isSel ? '#e8d5b0' : '#8a7e72' }}
                          >
                            {s.eyebrow}
                          </div>
                          <div
                            style={{ fontFamily: styleConfig.headingFont }}
                            className="text-xl font-normal mt-0.5 text-[#1a1612]"
                          >
                            <span style={{ color: isSel ? '#faf7f2' : '#1a1612' }}>{s.title}</span>
                          </div>
                          {isSel && (
                            <span
                              className="absolute left-0 right-0 bottom-0 h-0.5"
                              style={{ backgroundColor: styleConfig.accentColor }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            )}

            {/* Overlapping Elevated Ledger Card (D5 style) */}
            {activeLedgerBlock && (
              <div
                id="preview-target-ledger"
                className="max-w-4xl mx-auto px-4 relative z-10"
                style={{ marginTop: hasPreviewHero ? (isMobileMode ? '-52px' : '-76px') : '0' }}
              >
                <div className="bg-[#fffefb] border border-[#e8e0d4] shadow-[0_18px_40px_rgba(26,22,18,0.06)] text-[#1a1612]">
                  {hasSides && (
                    <div className="grid grid-cols-2 border-b border-[#e8e0d4]">
                      {sides.map((s) => {
                        const isSel = s.id === activePreviewSide;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setPreviewSide(s.id)}
                            className={`text-left px-5 py-3.5 cursor-pointer relative transition-colors border-r last:border-r-0 border-[#e8e0d4] ${isSel ? 'bg-[#1a1612] text-[#faf7f2]' : 'bg-[#fffefb] hover:bg-[#faf7f2]'
                              }`}
                          >
                            <div
                              className="text-[9px] uppercase tracking-[0.2em] font-medium"
                              style={{ color: isSel ? '#e8d5b0' : '#8a7e72' }}
                            >
                              {s.eyebrow}
                            </div>
                            <div
                              style={{ fontFamily: styleConfig.headingFont }}
                              className="text-xl font-normal mt-0.5"
                            >
                              {s.title}
                            </div>
                            {isSel && (
                              <span
                                className="absolute left-0 right-0 bottom-0 h-0.5"
                                style={{ backgroundColor: styleConfig.accentColor }}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="px-5 pt-5 pb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <h2
                      style={{ fontFamily: styleConfig.headingFont }}
                      className="text-xl font-normal m-0"
                    >
                      {activeLedgerBlock.heading}
                    </h2>
                    {activeLedgerBlock.subtitle && (
                      <span className="text-[11px] text-[#8a7e72]">{activeLedgerBlock.subtitle}</span>
                    )}
                  </div>

                  {isMobileMode && activeLedgerBlock.columnsCount !== 2 && (
                    <div className="flex border border-[#e8e0d4] mx-4 mb-3">
                      <button
                        type="button"
                        onClick={() => setPreviewMobileCol(0)}
                        className={`flex-1 py-2 text-[11px] cursor-pointer ${previewMobileCol === 0 ? 'bg-[#1a1612] text-[#faf7f2]' : 'bg-[#fffefb] text-[#8a7e72]'
                          }`}
                      >
                        {activeLedgerBlock.col1Header || 'Renting'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMobileCol(1)}
                        className={`flex-1 py-2 text-[11px] border-l border-[#e8e0d4] cursor-pointer ${previewMobileCol === 1 ? 'bg-[#1a1612] text-[#faf7f2]' : 'bg-[#fffefb] text-[#8a7e72]'
                          }`}
                      >
                        {activeLedgerBlock.col2Header || 'Buying preloved'}
                      </button>
                    </div>
                  )}

                  <div className="px-5">
                    {activeLedgerBlock.columnsCount !== 2 && !isMobileMode && (
                      <div
                        className="grid border-t border-[#1a1612] text-[9px] uppercase tracking-[0.18em] font-medium py-2"
                        style={{
                          gridTemplateColumns: '150px 1fr 1fr',
                          color: styleConfig.accentColor,
                        }}
                      >
                        <div />
                        <div className="pl-3">{activeLedgerBlock.col1Header || 'Renting'}</div>
                        <div className="pl-3">{activeLedgerBlock.col2Header || 'Buying preloved'}</div>
                      </div>
                    )}

                    {(activeLedgerBlock.rows || []).map((row, rIdx) => (
                      <div
                        key={row.id || rIdx}
                        className="grid border-t border-[#f0eae0]"
                        style={{
                          gridTemplateColumns: isMobileMode
                            ? '1fr'
                            : activeLedgerBlock.columnsCount === 2
                              ? '170px 1fr'
                              : '150px 1fr 1fr',
                        }}
                      >
                        <div
                          style={{ fontFamily: styleConfig.headingFont }}
                          className="py-3 pr-3 text-base text-[#3e362f]"
                        >
                          {row.label}
                        </div>

                        {(!isMobileMode || activeLedgerBlock.columnsCount === 2 || previewMobileCol === 0) && (
                          <button
                            type="button"
                            disabled={Boolean(row.col1IsNa || !row.col1TargetId)}
                            onClick={() =>
                              row.col1TargetId && jumpPreviewToTarget(row.col1TargetId, activePreviewSide)
                            }
                            className={`text-left py-2.5 px-3 relative transition-colors border-[#f0eae0] ${!isMobileMode ? 'border-l' : ''
                              } ${row.col1TargetId && !row.col1IsNa
                                ? 'hover:bg-[#faf7f2] cursor-pointer group'
                                : 'cursor-default opacity-70'
                              }`}
                          >
                            <div className="text-xs font-medium text-[#1a1612] pr-4">{row.col1Title}</div>
                            {row.col1Note && (
                              <div className="text-[11px] font-light text-[#8a7e72] mt-0.5 leading-snug">
                                {row.col1Note}
                              </div>
                            )}
                            {row.col1TargetId && !row.col1IsNa && (
                              <ChevronRight className="w-3 h-3 text-[#a79b8d] group-hover:text-[#c9a96e] group-hover:translate-x-0.5 transition-all absolute right-2 top-3.5" />
                            )}
                          </button>
                        )}

                        {activeLedgerBlock.columnsCount !== 2 &&
                          (!isMobileMode || previewMobileCol === 1) && (
                            <button
                              type="button"
                              disabled={Boolean(row.col2IsNa || !row.col2TargetId)}
                              onClick={() =>
                                row.col2TargetId && jumpPreviewToTarget(row.col2TargetId, activePreviewSide)
                              }
                              className={`text-left py-2.5 px-3 relative transition-colors border-[#f0eae0] ${!isMobileMode ? 'border-l' : ''
                                } ${row.col2TargetId && !row.col2IsNa
                                  ? 'hover:bg-[#faf7f2] cursor-pointer group'
                                  : 'cursor-default opacity-60'
                                }`}
                            >
                              <div className="text-xs font-medium text-[#1a1612] pr-4">{row.col2Title}</div>
                              {row.col2Note && !row.col2IsNa && (
                                <div className="text-[11px] font-light text-[#8a7e72] mt-0.5 leading-snug">
                                  {row.col2Note}
                                </div>
                              )}
                              {row.col2TargetId && !row.col2IsNa && (
                                <ChevronRight className="w-3 h-3 text-[#a79b8d] group-hover:text-[#c9a96e] group-hover:translate-x-0.5 transition-all absolute right-2 top-3.5" />
                              )}
                            </button>
                          )}
                      </div>
                    ))}
                  </div>

                  {activeLedgerBlock.footText && (
                    <div className="mx-5 py-3 border-t border-[#e8e0d4] text-[11.5px] text-[#5a4f46]">
                      {activeLedgerBlock.footText}{' '}
                      {activeLedgerBlock.footLinkText && (
                        <button
                          type="button"
                          onClick={() =>
                            activeLedgerBlock.footLinkTarget?.startsWith('#') &&
                            jumpPreviewToTarget(activeLedgerBlock.footLinkTarget, activePreviewSide)
                          }
                          className="border-b border-[#e8d5b0] text-[#1a1612] hover:text-[#9c7c45] cursor-pointer"
                        >
                          {activeLedgerBlock.footLinkText}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Sticky Section Bar in Preview */}
            {dynamicPage.enableSectionBar &&
              !(dynamicPage.faqLayout === 'split-reading' && dynamicPage.sidesStyle === 'arch-cards') &&
              (hasSides || secBarBlocks.length > 0) && (
              <div
                data-preview-secbar="1"
                className="mt-7 bg-[#fffefb] border-y border-[#e8e0d4] px-4 py-2 sticky top-0 z-20 flex items-center gap-3 overflow-x-auto"
              >
                {hasSides && visibleSides.length > 0 && (
                  <div className="inline-flex border border-[#e8e0d4] shrink-0">
                    {visibleSides.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setPreviewSide(s.id)}
                        className={`px-2.5 py-1 text-[10.5px] cursor-pointer whitespace-nowrap border-r last:border-r-0 border-[#e8e0d4] ${s.id === activePreviewSide
                          ? 'bg-[#1a1612] text-[#faf7f2]'
                          : 'bg-[#fffefb] text-[#8a7e72]'
                          }`}
                      >
                        {s.shortLabel}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-4 text-[11px] text-[#8a7e72]">
                  {secBarBlocks.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => jumpPreviewToTarget(b.id, activePreviewSide)}
                      className="whitespace-nowrap hover:text-[#1a1612] cursor-pointer py-1"
                    >
                      {b.barLabel || b.heading}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Dynamic Blocks Preview */}
            <div
              className={
                isFullBleed
                  ? 'w-full'
                  : `space-y-8 max-w-4xl mx-auto ${hasLedger ? 'px-4 pt-6' : ''}`
              }
            >
              {(() => {
                const renderPreviewBlock = (block: DynamicPageBlock, bIdx: number) => (
                  <div
                    key={block.id}
                    id={`preview-target-${block.id}`}
                    data-block-side={block.side || 'all'}
                    className={`${isFullBleed ? '' : !hasPreviewHero && bIdx === 0 ? '' : 'pt-7'} ${previewFlashId === block.id ? 'hok-preview-flash' : ''
                      }`}
                    style={
                      isFullBleed || (!hasPreviewHero && bIdx === 0) || hasLedger
                        ? undefined
                        : { borderTop: '1px solid rgba(140, 125, 108, 0.28)' }
                    }
                  >
                  {(block.heading.trim() || block.subtitle?.trim()) && (
                    <div
                      className="mb-4"
                      style={
                        isFullBleed
                          ? {
                            maxWidth: '1040px',
                            margin: '0 auto 16px',
                            padding: isMobileMode ? '28px 16px 0' : '40px 28px 0',
                          }
                          : undefined
                      }
                    >
                      {block.heading.trim() && (
                        <div className={block.sectionNumber ? 'flex items-baseline gap-3' : ''}>
                          {block.sectionNumber && (
                            <span
                              style={{ fontFamily: styleConfig.headingFont, color: styleConfig.accentColor }}
                              className="text-base shrink-0"
                            >
                              {block.sectionNumber}
                            </span>
                          )}
                          <h2
                            style={{
                              fontFamily: styleConfig.headingFont,
                              color: styleConfig.textColor,
                              fontSize: isMobileMode ? '24px' : '28px',
                              fontWeight: 400,
                              lineHeight: 1.18,
                              margin: 0,
                            }}
                          >
                            {/\bnumbers$/i.test(block.heading.trim()) ? (
                              <>
                                {block.heading.trim().replace(/\s+numbers$/i, '')}{' '}
                                <em style={{ fontStyle: 'italic', color: styleConfig.accentColor }}>
                                  numbers
                                </em>
                              </>
                            ) : (
                              block.heading
                            )}
                          </h2>
                        </div>
                      )}
                      {block.subtitle?.trim() && (
                        <p className="mt-1.5 text-xs opacity-70 font-light">
                          {block.subtitle}
                        </p>
                      )}
                    </div>
                  )}

                  {block.type === 'rich' && (
                    <div
                      className={`hok-preview-rich text-sm font-light leading-relaxed [&_ul:not([style])]:list-disc [&_ul:not([style])]:pl-5 [&_ol:not([style])]:list-decimal [&_ol:not([style])]:pl-5 [&_blockquote:not([style])]:border-l-2 [&_blockquote:not([style])]:pl-3.5 [&_blockquote:not([style])]:italic [&_table]:max-w-full [&_table]:border-collapse [&_img]:max-w-full [&_img]:h-auto [&_a:not([style])]:underline ${isFullBleed ? 'overflow-x-clip' : 'overflow-x-auto'
                        }`}
                      dangerouslySetInnerHTML={{
                        __html: sanitizeRichHtmlAdmin(
                          enhanceDynamicRichHtml(block.htmlContent || ''),
                        ),
                      }}
                    />
                  )}

                  {block.type === 'table' && (
                    <div
                      className="bg-[#fffefb] border border-[#e6dccb] rounded-sm shadow-2xs overflow-hidden text-[#1e1412]"
                      style={
                        isFullBleed
                          ? { maxWidth: '1040px', margin: isMobileMode ? '20px 16px' : '28px auto' }
                          : undefined
                      }
                    >
                      {(block.col1Header || (block.columnsCount !== 2 && block.col2Header)) && (
                        <div
                          className="border-b border-[#1e1412] bg-[#faf7f2] text-[10px] uppercase tracking-[0.18em] font-semibold px-3 py-2.5 grid gap-3"
                          style={{
                            gridTemplateColumns:
                              isMobileMode
                                ? '1fr'
                                : isTabletMode
                                  ? block.columnsCount === 2
                                    ? '160px 1fr'
                                    : '150px 1fr 1fr'
                                  : block.columnsCount === 2
                                    ? '180px 1fr'
                                    : '160px 1fr 1fr',
                            color: styleConfig.accentColor,
                          }}
                        >
                          <div className={isMobileMode ? 'hidden' : ''} />
                          <div>{block.col1Header || ''}</div>
                          {block.columnsCount !== 2 && <div>{block.col2Header || ''}</div>}
                        </div>
                      )}
                      {(block.rows || []).map((row) => (
                        <div
                          key={row.id}
                          className="border-t border-[#f0e9dd] first:border-t-0 grid gap-2 px-3 py-3"
                          style={{
                            gridTemplateColumns:
                              isMobileMode
                                ? '1fr'
                                : isTabletMode
                                  ? block.columnsCount === 2
                                    ? '160px 1fr'
                                    : '150px 1fr 1fr'
                                  : block.columnsCount === 2
                                    ? '180px 1fr'
                                    : '160px 1fr 1fr',
                          }}
                        >
                          <div
                            style={{ fontFamily: styleConfig.headingFont }}
                            className="text-base font-normal"
                          >
                            {row.label || '—'}
                          </div>
                          <div className={!isMobileMode ? 'border-l border-[#f0e9dd] pl-3' : ''}>
                            <div className="text-xs font-semibold">{row.col1Title || '—'}</div>
                            {row.col1Note && (
                              <div className="text-[11px] opacity-70 mt-0.5">{row.col1Note}</div>
                            )}
                          </div>
                          {block.columnsCount !== 2 && (
                            <div className={!isMobileMode ? 'border-l border-[#f0e9dd] pl-3' : ''}>
                              <div className="text-xs font-semibold">{row.col2Title || '—'}</div>
                              {row.col2Note && (
                                <div className="text-[11px] opacity-70 mt-0.5">{row.col2Note}</div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {block.type === 'faq' && (
                    <div
                      className="border-t border-[#1e1412]/70"
                      style={
                        isFullBleed
                          ? { maxWidth: '1040px', margin: isMobileMode ? '20px 16px' : '28px auto' }
                          : undefined
                      }
                    >
                      {(block.items || []).map((item) => {
                        const isOpen = !!previewOpenFaqIds[item.id];
                        const isFlashed = previewFlashId === item.id;
                        const badgeColor =
                          item.badgeTone === 'good'
                            ? '#5C724A'
                            : item.badgeTone === 'caution'
                              ? '#B85C38'
                              : styleConfig.accentColor;
                        return (
                          <div
                            key={item.id}
                            id={`preview-target-${item.id}`}
                            className={`border-b border-[#e6dccb] transition-colors ${isFlashed ? 'bg-[#f8f1df]' : ''
                              }`}
                            style={
                              isOpen
                                ? {
                                  backgroundColor: isFlashed ? '#f8f1df' : 'rgba(255,254,251,0.85)',
                                  borderLeft: `2px solid ${styleConfig.accentColor}`,
                                }
                                : undefined
                            }
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewOpenFaqIds((p) => ({ ...p, [item.id]: !p[item.id] }))
                              }
                              className="w-full text-left px-3 py-3 flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span
                                style={{ fontFamily: styleConfig.headingFont }}
                                className="text-base font-normal"
                              >
                                {item.question || 'Untitled question'}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                {item.badgeText && (
                                  <span
                                    style={{ color: badgeColor }}
                                    className="text-[9px] uppercase tracking-[0.14em] font-semibold"
                                  >
                                    ● {item.badgeText}
                                  </span>
                                )}
                                <ChevronRight
                                  className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-90' : ''
                                    }`}
                                />
                              </div>
                            </button>
                            {isOpen && (
                              <div
                                className="px-3 pb-3 text-xs leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded [&_table]:w-full [&_table]:border-collapse"
                                dangerouslySetInnerHTML={{
                                  __html: sanitizeRichHtmlAdmin(item.answerHtml || ''),
                                }}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {block.type === 'tabs' &&
                    (() => {
                      const tabs = Array.isArray(block.tabs) ? block.tabs : [];
                      const activeTab =
                        tabs.find((t) => t.id === previewActiveTabByBlock[block.id]) || tabs[0];
                      const tabStyle = block.tabStyle || 'pill';
                      const introSafe = block.introHtml
                        ? sanitizeRichHtmlAdmin(enhanceDynamicRichHtml(block.introHtml))
                        : '';
                      const contentSafe = activeTab?.contentHtml
                        ? sanitizeRichHtmlAdmin(enhanceDynamicRichHtml(activeTab.contentHtml))
                        : '';
                      const footerSafe = block.footerHtml
                        ? sanitizeRichHtmlAdmin(enhanceDynamicRichHtml(block.footerHtml))
                        : '';

                      return (
                        <div
                          className="space-y-5"
                          style={
                            isFullBleed
                              ? {
                                backgroundColor: '#fffefb',
                                padding: isMobileMode
                                  ? '48px 18px'
                                  : isTabletMode
                                    ? '72px 28px'
                                    : '96px 32px',
                              }
                              : undefined
                          }
                        >
                          {introSafe && (
                            <div
                              className="hok-preview-rich text-sm font-light leading-relaxed overflow-x-clip [&_img]:max-w-full [&_img]:h-auto"
                              dangerouslySetInnerHTML={{ __html: introSafe }}
                            />
                          )}

                          {tabs.length > 0 && (
                            <div
                              role="tablist"
                              className={
                                tabStyle === 'pill'
                                  ? 'max-w-[480px] w-full mx-auto bg-[#FAF7F2] border border-[#e6dccb] rounded-full p-1 flex flex-wrap gap-1 justify-center'
                                  : tabStyle === 'letters'
                                    ? 'flex flex-wrap justify-center items-center gap-6 py-2'
                                    : 'flex flex-wrap justify-center items-center gap-5 border-b border-[#e6dccb]'
                              }
                            >
                              {tabs.map((tab, tIdx) => {
                                const isActiveTab = activeTab?.id === tab.id;
                                const activeColor =
                                  tab.accentColor ||
                                  (tabStyle === 'letters' ? '#c9a96e' : '#1a1612');

                                if (tabStyle === 'letters') {
                                  return (
                                    <button
                                      key={tab.id || `ptab-${tIdx}`}
                                      type="button"
                                      role="tab"
                                      aria-selected={isActiveTab}
                                      onClick={() =>
                                        setPreviewActiveTabByBlock((p) => ({
                                          ...p,
                                          [block.id]: tab.id,
                                        }))
                                      }
                                      onMouseEnter={() =>
                                        setPreviewActiveTabByBlock((p) => ({
                                          ...p,
                                          [block.id]: tab.id,
                                        }))
                                      }
                                      style={{
                                        color: isActiveTab ? '#1a1612' : '#e8e0d4',
                                        borderBottom: isActiveTab
                                          ? `2px solid ${activeColor}`
                                          : '2px solid transparent',
                                      }}
                                      className="px-2 pb-3 pt-1 cursor-pointer flex flex-col items-center transition-colors"
                                    >
                                      <span
                                        style={{
                                          fontFamily: styleConfig.headingFont,
                                          fontSize: isMobileMode ? '44px' : '64px',
                                          lineHeight: 1,
                                        }}
                                      >
                                        {tab.label || `T${tIdx + 1}`}
                                      </span>
                                    </button>
                                  );
                                }

                                if (tabStyle === 'underline') {
                                  return (
                                    <button
                                      key={tab.id || `ptab-${tIdx}`}
                                      type="button"
                                      role="tab"
                                      aria-selected={isActiveTab}
                                      onClick={() =>
                                        setPreviewActiveTabByBlock((p) => ({
                                          ...p,
                                          [block.id]: tab.id,
                                        }))
                                      }
                                      style={{
                                        color: isActiveTab ? '#1a1612' : '#8a7e72',
                                        borderBottom: isActiveTab
                                          ? `2px solid ${activeColor}`
                                          : '2px solid transparent',
                                      }}
                                      className="px-2 pb-2.5 pt-1 text-xs font-medium cursor-pointer transition-colors"
                                    >
                                      {tab.label || `Tab ${tIdx + 1}`}
                                    </button>
                                  );
                                }

                                return (
                                  <button
                                    key={tab.id || `ptab-${tIdx}`}
                                    type="button"
                                    role="tab"
                                    aria-selected={isActiveTab}
                                    onClick={() =>
                                      setPreviewActiveTabByBlock((p) => ({
                                        ...p,
                                        [block.id]: tab.id,
                                      }))
                                    }
                                    style={
                                      isActiveTab
                                        ? {
                                          backgroundColor: activeColor,
                                          color: '#fffefb',
                                        }
                                        : { color: '#8a7e72' }
                                    }
                                    className="flex-1 min-w-[120px] py-2.5 px-4 rounded-full text-xs font-medium tracking-wide cursor-pointer transition-all"
                                  >
                                    {tab.label || `Tab ${tIdx + 1}`}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {activeTab && contentSafe && (
                            <div
                              role="tabpanel"
                              className="hok-preview-rich text-sm font-light leading-relaxed overflow-x-clip [&_img]:max-w-full [&_img]:h-auto"
                              dangerouslySetInnerHTML={{ __html: contentSafe }}
                            />
                          )}

                          {footerSafe && (
                            <div
                              className="hok-preview-rich text-sm font-light leading-relaxed overflow-x-clip [&_img]:max-w-full [&_img]:h-auto"
                              dangerouslySetInnerHTML={{ __html: footerSafe }}
                            />
                          )}
                        </div>
                      );
                    })()}

                  {block.type === 'calculator' &&
                    block.calculator &&
                    (() => {
                      const c = block.calculator;
                      const extraDays =
                        previewRentalDays === 'one' ? 0 : previewRentalDays === 'two' ? 1 : 2;
                      const extraCost = extraDays * (Number(c.rentalDailyRate) || 0);
                      const rentalFee = (Number(c.rentalWindowPrice) || 0) + extraCost;
                      const rentalGst = Math.round((rentalFee * (Number(c.rentalGstPct) || 18)) / 100);
                      const rentalTotal = rentalFee + rentalGst;
                      const prePrice =
                        previewPrelovedChoice === 'list'
                          ? Number(c.prelovedListPrice) || 0
                          : Number(c.prelovedOfferPrice) || 0;
                      const preGst = Math.round((prePrice * (Number(c.prelovedGstPct) || 5)) / 100);
                      const preTotal = prePrice + preGst;

                      return (
                        <div className="space-y-4">
                          <div className="flex border border-[#e8e0d4] bg-[#fffefb]">
                            <button
                              type="button"
                              onClick={() => setPreviewCalcTab('rental')}
                              className={`flex-1 py-2.5 text-xs cursor-pointer transition-colors ${previewCalcTab === 'rental'
                                ? 'bg-[#1a1612] text-[#faf7f2]'
                                : 'text-[#8a7e72] hover:bg-[#faf7f2]'
                                }`}
                            >
                              {c.rentalTabLabel || 'A rental'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewCalcTab('preloved')}
                              className={`flex-1 py-2.5 text-xs border-l border-[#e8e0d4] cursor-pointer transition-colors ${previewCalcTab === 'preloved'
                                ? 'bg-[#1a1612] text-[#faf7f2]'
                                : 'text-[#8a7e72] hover:bg-[#faf7f2]'
                                }`}
                            >
                              {c.prelovedTabLabel || 'A preloved piece'}
                            </button>
                          </div>

                          {previewCalcTab === 'rental' ? (
                            <div className={`grid gap-5 ${isMobileMode ? 'grid-cols-1' : 'grid-cols-2'}`}>
                              <div>
                                <p
                                  style={{ fontFamily: styleConfig.headingFont }}
                                  className="italic text-base text-[#5a4f46] leading-relaxed"
                                >
                                  {c.rentalLead}
                                </p>
                                <div className="mt-4 text-[9px] uppercase tracking-[0.2em] font-medium text-[#9c7c45]">
                                  DAYS OF CELEBRATIONS
                                </div>
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {(
                                    [
                                      { id: 'one', label: 'One day' },
                                      { id: 'two', label: 'Two days' },
                                      { id: 'three', label: 'Three days' },
                                    ] as const
                                  ).map((opt) => (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => setPreviewRentalDays(opt.id)}
                                      className={`px-3 py-1.5 text-xs border cursor-pointer transition-colors ${previewRentalDays === opt.id
                                        ? 'bg-[#1a1612] border-[#1a1612] text-[#faf7f2]'
                                        : 'bg-[#fffefb] border-[#e8e0d4] text-[#5a4f46]'
                                        }`}
                                    >
                                      {opt.label}
                                    </button>
                                  ))}
                                </div>
                                {c.rentalNote && (
                                  <p className="mt-3 text-[11px] text-[#5a4f46]">{c.rentalNote}</p>
                                )}
                              </div>

                              <div className="bg-[#faf7f2] border border-[#e8e0d4] px-4 py-2 text-xs text-[#4f463e]">
                                <div className="flex justify-between py-2 border-b border-[#f0eae0]">
                                  <span>Standard rental window, 3 days</span>
                                  <b>{formatInrPreview(c.rentalWindowPrice)}</b>
                                </div>
                                {extraDays > 0 && (
                                  <div className="flex justify-between py-2 border-b border-[#f0eae0]">
                                    <span>
                                      {extraDays} extra day{extraDays > 1 ? 's' : ''}
                                    </span>
                                    <b>{formatInrPreview(extraCost)}</b>
                                  </div>
                                )}
                                <div className="flex justify-between py-2 border-b border-[#f0eae0] font-medium text-[#1a1612]">
                                  <span>Rental fee</span>
                                  <b>{formatInrPreview(rentalFee)}</b>
                                </div>
                                <div className="flex justify-between py-2 border-b border-[#f0eae0]">
                                  <span>GST at {c.rentalGstPct}%</span>
                                  <b>{formatInrPreview(rentalGst)}</b>
                                </div>
                                <div className="flex justify-between py-2 border-b border-[#f0eae0]">
                                  <span>Delivery, both journeys</span>
                                  <b className="text-[#6b7e5a] uppercase text-[10px] tracking-wider">Free</b>
                                </div>
                                <div className="flex justify-between items-baseline py-2.5 border-t border-[#1a1612]">
                                  <span style={{ fontFamily: styleConfig.headingFont }} className="text-base">
                                    Paid at checkout
                                  </span>
                                  <b
                                    style={{ fontFamily: styleConfig.headingFont }}
                                    className="text-2xl font-normal text-[#1a1612]"
                                  >
                                    {formatInrPreview(rentalTotal)}
                                  </b>
                                </div>
                                <div className="mt-2 p-2.5 border border-dashed border-[#c9a96e] bg-[#fffefb]">
                                  <div className="flex justify-between text-xs">
                                    <span>Deposit, held separately</span>
                                    <b>{formatInrPreview(c.rentalDepositAmount)}</b>
                                  </div>
                                  {c.rentalDepositNote && (
                                    <p className="text-[10.5px] text-[#8a7e72] mt-1 mb-0">
                                      {c.rentalDepositNote}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className={`grid gap-5 ${isMobileMode ? 'grid-cols-1' : 'grid-cols-2'}`}>
                              <div>
                                <p
                                  style={{ fontFamily: styleConfig.headingFont }}
                                  className="italic text-base text-[#5a4f46] leading-relaxed"
                                >
                                  {c.prelovedLead}
                                </p>
                                <div className="mt-4 text-[9px] uppercase tracking-[0.2em] font-medium text-[#9c7c45]">
                                  BOUGHT AT
                                </div>
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {(
                                    [
                                      { id: 'list', label: 'The listed price' },
                                      { id: 'offer', label: 'The accepted offer' },
                                    ] as const
                                  ).map((opt) => (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => setPreviewPrelovedChoice(opt.id)}
                                      className={`px-3 py-1.5 text-xs border cursor-pointer transition-colors ${previewPrelovedChoice === opt.id
                                        ? 'bg-[#1a1612] border-[#1a1612] text-[#faf7f2]'
                                        : 'bg-[#fffefb] border-[#e8e0d4] text-[#5a4f46]'
                                        }`}
                                    >
                                      {opt.label}
                                    </button>
                                  ))}
                                </div>
                                {c.prelovedNote && (
                                  <p className="mt-3 text-[11px] text-[#5a4f46]">{c.prelovedNote}</p>
                                )}
                              </div>

                              <div className="bg-[#faf7f2] border border-[#e8e0d4] px-4 py-2 text-xs text-[#4f463e]">
                                <div className="flex justify-between py-2 border-b border-[#f0eae0]">
                                  <span>
                                    {previewPrelovedChoice === 'list' ? 'The listed price' : 'Your accepted offer'}
                                  </span>
                                  <b>{formatInrPreview(prePrice)}</b>
                                </div>
                                <div className="flex justify-between py-2 border-b border-[#f0eae0]">
                                  <span>GST at {c.prelovedGstPct}%</span>
                                  <b>{formatInrPreview(preGst)}</b>
                                </div>
                                <div className="flex justify-between py-2 border-b border-[#f0eae0]">
                                  <span>Delivery within India</span>
                                  <b className="text-[#6b7e5a] uppercase text-[10px] tracking-wider">Free</b>
                                </div>
                                <div className="flex justify-between items-baseline py-2.5 border-t border-[#1a1612]">
                                  <span style={{ fontFamily: styleConfig.headingFont }} className="text-base">
                                    Paid at checkout
                                  </span>
                                  <b
                                    style={{ fontFamily: styleConfig.headingFont }}
                                    className="text-2xl font-normal text-[#1a1612]"
                                  >
                                    {formatInrPreview(preTotal)}
                                  </b>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                );

                const previewFaqBlocks = sideVisibleBlocks.filter((b) => b.type === 'faq');
                if (dynamicPage.faqLayout === 'split-reading' && previewFaqBlocks.length > 0) {
                  const firstFaqIdx = sideVisibleBlocks.findIndex((b) => b.type === 'faq');
                  let lastFaqIdx = firstFaqIdx;
                  for (let i = sideVisibleBlocks.length - 1; i >= 0; i -= 1) {
                    if (sideVisibleBlocks[i].type === 'faq') {
                      lastFaqIdx = i;
                      break;
                    }
                  }
                  const topNonFaq = sideVisibleBlocks
                    .slice(0, firstFaqIdx)
                    .filter((b) => b.type !== 'faq');
                  const bottomNonFaq = sideVisibleBlocks
                    .slice(lastFaqIdx + 1)
                    .filter((b) => b.type !== 'faq');

                  const activeSideObj = sides.find((s) => s.id === activePreviewSide);
                  const activeSec =
                    previewFaqBlocks.find((s) => s.id === previewSplitSecId) || previewFaqBlocks[0];
                  const secItems = Array.isArray(activeSec?.items) ? activeSec.items : [];
                  const activeQ = secItems.find((it) => it.id === previewSplitQId) || secItems[0];
                  const activeQIdx = activeQ ? secItems.findIndex((it) => it.id === activeQ.id) : -1;
                  const nextQ =
                    activeQIdx >= 0 && activeQIdx + 1 < secItems.length ? secItems[activeQIdx + 1] : null;
                  const kickerText = activeSideObj?.sectionKicker || activeSideObj?.eyebrow || '';
                  const headerTitle =
                    activeSideObj?.sectionTitle || activeSideObj?.title || activeSec.heading || '';
                  const currentVote = activeQ ? previewSplitVotes[activeQ.id] : undefined;

                  return (
                    <>
                      {topNonFaq.map((b, idx) => renderPreviewBlock(b, idx))}

                      <div
                        data-preview-split="1"
                        className="pt-6 pb-4 px-2 sm:px-3"
                        style={{ borderTop: '1px solid rgba(140, 125, 108, 0.22)' }}
                      >
                        {/* Moment Header + Section Pill Chips */}
                        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#1a1612]/80">
                          <div className="max-w-md">
                            {kickerText && (
                              <div className="text-[9.5px] uppercase tracking-[0.22em] text-[#9c7c45] font-medium mb-1">
                                {kickerText}
                              </div>
                            )}
                            <h2
                              style={{
                                fontFamily: styleConfig.headingFont,
                                color: styleConfig.textColor,
                                fontSize: isMobileMode ? '26px' : '34px',
                                fontWeight: 400,
                                lineHeight: 1.08,
                                margin: 0,
                              }}
                            >
                              {renderHeroTitleWithItalic(
                                headerTitle,
                                activeSideObj?.sectionItalicWord,
                              )}
                            </h2>
                            {activeSideObj?.sectionSubtitle && (
                              <p className="mt-1.5 text-xs text-[#6e6358] leading-relaxed">
                                {activeSideObj.sectionSubtitle}
                              </p>
                            )}
                          </div>

                          {previewFaqBlocks.length > 1 && (
                            <div className="flex flex-wrap gap-1.5">
                              {previewFaqBlocks.map((sec) => {
                                const isChipAct = sec.id === activeSec.id;
                                return (
                                  <button
                                    key={sec.id}
                                    type="button"
                                    onClick={() => {
                                      setPreviewSplitSecId(sec.id);
                                      setPreviewSplitQId(sec.items?.[0]?.id || '');
                                    }}
                                    className={`px-3 py-1.5 rounded-full text-[11px] border cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                                      isChipAct
                                        ? 'bg-[#1a1612] border-[#1a1612] text-[#faf7f2]'
                                        : 'bg-[#fffefb] border-[#e6dccb] text-[#1a1612] hover:border-[#c9a96e]'
                                    }`}
                                  >
                                    <span>{sec.heading || sec.barLabel || 'Section'}</span>
                                    <b className="font-medium opacity-70 text-[10px]">
                                      {Array.isArray(sec.items) ? sec.items.length : 0}
                                    </b>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {activeSec.careNoteHtml && (
                          <div
                            className="hok-preview-rich mt-4 text-xs"
                            dangerouslySetInnerHTML={{
                              __html: sanitizeRichHtmlAdmin(
                                enhanceDynamicRichHtml(activeSec.careNoteHtml),
                              ),
                            }}
                          />
                        )}

                        {activeSec.showRentalPlanner &&
                          (() => {
                            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                            const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                            const today = new Date();
                            today.setHours(0, 0, 0, 0);
                            let ev = new Date(previewPlanDate);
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
                            const collected = new Date(arrives);
                            collected.setDate(arrives.getDate() + (previewPlanDays - 1));
                            const dep = new Date(collected);
                            dep.setDate(collected.getDate() + 1);
                            let added = 0;
                            while (added < 5) {
                              dep.setDate(dep.getDate() + 1);
                              if (dep.getDay() !== 0 && dep.getDay() !== 6) added += 1;
                            }
                            const fmt = (dt: Date) => ({
                              dm: `${dt.getDate()} ${months[dt.getMonth()]}`,
                              wd: days[dt.getDay()],
                            });
                            const planNote = isUrgent
                              ? 'Your event is coming up soon — message us on WhatsApp to confirm expedited availability.'
                              : peak
                                ? 'Peak wedding season: the most loved pieces go early, so we suggest booking 3 to 4 weeks ahead.'
                                : '';
                            const pSteps = [
                              { num: 1, label: 'BOOK BY', d: fmt(isUrgent ? today : bookBy), isUrgent },
                              { num: 2, label: 'ARRIVES', d: fmt(arrives) },
                              { num: 3, label: 'YOUR EVENT', d: fmt(ev), isEv: true },
                              { num: 4, label: 'COLLECTED', d: fmt(collected) },
                              { num: 5, label: 'DEPOSIT BACK BY', d: fmt(dep) },
                            ];
                            const isCompactPlan = !fullScreenPreview && !isMobileMode;
                            return (
                              <div className={`mt-4 bg-[#15110D] text-[#FAF7F2] space-y-5 ${isCompactPlan ? 'p-4' : 'p-5 md:p-6'}`}>
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div>
                                    <h3
                                      style={{ fontFamily: styleConfig.headingFont }}
                                      className="text-xl font-normal text-[#FAF7F2] m-0 leading-tight"
                                    >
                                      Your rental, <em style={{ fontStyle: 'italic', color: '#C9A96E' }}>date by date</em>
                                    </h3>
                                    {planNote && (
                                      <p className="mt-1.5 text-[11px] text-[#E2C99A] m-0 leading-snug">
                                        {planNote}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[10.5px] text-[#FAF7F2]/70">Your event date</span>
                                    <input
                                      type="date"
                                      value={previewPlanDate}
                                      onChange={(e) => setPreviewPlanDate(e.target.value)}
                                      style={{ colorScheme: 'dark' }}
                                      className="border border-white/25 bg-white/5 text-[#FAF7F2] px-2.5 py-1.5 text-[11px] outline-none focus:border-[#C9A96E]"
                                    />
                                    <div className="inline-flex border border-[#C9A96E]/45">
                                      {([4, 7] as const).map((d) => (
                                        <button
                                          key={d}
                                          type="button"
                                          onClick={() => setPreviewPlanDays(d)}
                                          className={`px-2.5 py-1.5 text-[10.5px] cursor-pointer transition-colors ${
                                            previewPlanDays === d
                                              ? 'bg-[#C9A96E] text-[#15110D] font-medium'
                                              : 'bg-transparent text-[#FAF7F2]/85 hover:bg-white/5'
                                          }`}
                                        >
                                          {d === 4 ? 'Standard · 4 days' : 'Extended · 7 days'}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>

                                <div className={`relative grid pt-1 ${isCompactPlan ? 'gap-1.5' : 'gap-3'} ${isMobileMode ? 'grid-cols-2' : 'grid-cols-5'}`}>
                                  {!isMobileMode && (
                                    <>
                                      <div
                                        aria-hidden="true"
                                        style={{ left: '10%', right: '10%', top: isCompactPlan ? '18px' : '22px' }}
                                        className="absolute h-px bg-white/15 z-0"
                                      />
                                      <div
                                        aria-hidden="true"
                                        style={{
                                          left: '30%',
                                          right: '30%',
                                          top: isCompactPlan ? '15px' : '19px',
                                          background: 'rgba(201, 169, 110, 0.28)',
                                        }}
                                        className="absolute h-1.5 rounded-full z-[1]"
                                      />
                                    </>
                                  )}
                                  {pSteps.map((st) => (
                                    <div key={st.num} className="relative z-[2] min-w-0 flex flex-col items-center text-center">
                                      <div
                                        style={{
                                          fontFamily: styleConfig.headingFont,
                                          ...(st.isEv
                                            ? { boxShadow: '0 0 0 5px rgba(201, 169, 110, 0.22)' }
                                            : {}),
                                        }}
                                        className={`rounded-full flex items-center justify-center mb-2.5 border ${
                                          isCompactPlan ? 'w-8 h-8 text-xs' : 'w-9 h-9 text-sm'
                                        } ${
                                          st.isEv
                                            ? 'bg-[#C9A96E] border-[#C9A96E] text-[#15110D] font-semibold'
                                            : 'bg-[#15110D] border-[#C9A96E]/45 text-[#E2C99A]'
                                        }`}
                                      >
                                        {st.num}
                                      </div>
                                      <div
                                        className={`text-[#FAF7F2]/65 uppercase leading-tight ${
                                          isCompactPlan ? 'text-[8px] tracking-[0.1em]' : 'text-[8.5px] tracking-[0.14em]'
                                        }`}
                                      >
                                        {st.label}
                                      </div>
                                      <div
                                        style={{ fontFamily: styleConfig.headingFont }}
                                        className={`font-normal text-[#FAF7F2] leading-tight mt-0.5 ${
                                          isCompactPlan ? 'text-[15px]' : 'text-lg'
                                        }`}
                                      >
                                        {st.d.dm}
                                      </div>
                                      <div className="text-[10px] text-[#FAF7F2]/55">{st.d.wd}</div>
                                    </div>
                                  ))}
                                </div>

                                <p className="pt-3 border-t border-white/10 text-[10.5px] leading-relaxed text-[#FAF7F2]/55 m-0">
                                  Your piece reaches you 2 days before your event and your window starts that day. We collect it
                                  within 24 hours of your window ending, inspect it within 24 hours, and refund your deposit
                                  within 3 to 5 business days. Exact dates are confirmed at checkout.
                                </p>
                              </div>
                            );
                          })()}

                        {/* Split Grid: Left Questions + Right Reading Pane Card */}
                        <div
                          className={`mt-5 grid gap-5 items-start ${
                            isMobileMode ? 'grid-cols-1' : 'grid-cols-12'
                          }`}
                        >
                          <div
                            className={`${
                              isMobileMode ? '' : 'col-span-5'
                            } border-t border-[#e8e0d4]`}
                          >
                            {secItems.map((qItem, qIdx) => {
                              const qId = qItem.id || `prev-sq-${qIdx}`;
                              const isCur = activeQ?.id === qId;
                              return (
                                <div
                                  key={qId}
                                  id={`preview-target-${qId}`}
                                  className={`border-b border-[#e8e0d4] transition-colors ${
                                    isCur ? 'bg-[#c9a96e]/10' : 'hover:bg-[#faf7f2]'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => setPreviewSplitQId(qId)}
                                    className="w-full text-left px-3 py-3 flex items-center justify-between gap-2 cursor-pointer"
                                  >
                                    <span
                                      style={{ fontFamily: styleConfig.headingFont }}
                                      className="text-[15.5px] leading-snug text-[#1a1612] flex-1"
                                    >
                                      {qItem.question}
                                    </span>
                                    {qItem.badgeText && (
                                      <span className="text-[8.5px] uppercase tracking-[0.14em] text-[#8a7e72] shrink-0">
                                        • {qItem.badgeText}
                                      </span>
                                    )}
                                    <ChevronRight
                                      className={`w-3.5 h-3.5 text-[#9c7c45] shrink-0 transition-transform ${
                                        isCur ? 'rotate-90' : ''
                                      }`}
                                    />
                                  </button>
                                  {isMobileMode && isCur && (
                                    <div
                                      className="px-3 pb-3 text-xs leading-relaxed text-[#3e342c] [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5"
                                      dangerouslySetInnerHTML={{
                                        __html: sanitizeRichHtmlAdmin(qItem.answerHtml || ''),
                                      }}
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {!isMobileMode && activeQ && (
                            <div className="col-span-7 bg-[#fffefb] border border-[#e8e0d4] p-5 shadow-2xs sticky top-12">
                              <div className="flex items-center gap-2 text-[9.5px] uppercase tracking-[0.18em] text-[#9c7c45] font-semibold mb-2">
                                <span className="inline-block w-4 h-px bg-[#c9a96e]" />
                                <span>{activeSec.heading || activeSideObj?.title || 'DETAILS'}</span>
                                {activeQ.badgeText && (
                                  <span className="ml-auto text-[#8a7e72]">• {activeQ.badgeText}</span>
                                )}
                              </div>
                              <h3
                                style={{ fontFamily: styleConfig.headingFont }}
                                className="text-xl font-normal text-[#1a1612] leading-snug mb-3"
                              >
                                {activeQ.question}
                              </h3>
                              <div
                                className="text-xs leading-relaxed text-[#3e342c] [&_p]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-5"
                                dangerouslySetInnerHTML={{
                                  __html: sanitizeRichHtmlAdmin(activeQ.answerHtml || ''),
                                }}
                              />
                              {nextQ && (
                                <div className="mt-4 pt-3 border-t border-[#f0eae0] text-[11px] text-[#6e6358] flex items-baseline gap-2">
                                  <span>Next</span>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewSplitQId(nextQ.id)}
                                    className="text-left text-[#1a1612] border-b border-[#c9a96e] cursor-pointer"
                                  >
                                    {nextQ.question}
                                  </button>
                                </div>
                              )}
                              <div className="mt-4 pt-3 border-t border-[#f0eae0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6e6358]">
                                <div className="inline-flex items-center gap-1.5">
                                  <span>Did this help?</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewSplitVotes((p) => ({ ...p, [activeQ.id]: 'yes' }))
                                    }
                                    className={`px-2 py-0.5 border cursor-pointer ${
                                      currentVote === 'yes'
                                        ? 'bg-[#1a1612] border-[#1a1612] text-[#faf7f2]'
                                        : 'bg-[#fffefb] border-[#e8e0d4] text-[#1a1612]'
                                    }`}
                                  >
                                    Yes
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewSplitVotes((p) => ({ ...p, [activeQ.id]: 'no' }))
                                    }
                                    className={`px-2 py-0.5 border cursor-pointer ${
                                      currentVote === 'no'
                                        ? 'bg-[#1a1612] border-[#1a1612] text-[#faf7f2]'
                                        : 'bg-[#fffefb] border-[#e8e0d4] text-[#1a1612]'
                                    }`}
                                  >
                                    Not quite
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const link = `${window.location.origin}${activeTarget.liveUrl}#${activeQ.id}`;
                                    navigator.clipboard?.writeText(link);
                                    toast.success('Answer link copied');
                                  }}
                                  className="hover:text-[#1a1612] cursor-pointer"
                                >
                                  Copy link
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {bottomNonFaq.map((b, idx) =>
                        renderPreviewBlock(b, firstFaqIdx + 1 + idx),
                      )}
                    </>
                  );
                }

                return sideVisibleBlocks.map(renderPreviewBlock);
              })()}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Top Toolbar: Choose Target Service Page + Live Link Status + Draft / Publish */}
      <div className="bg-white border border-[#e6dccb] rounded-lg p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 flex-1">
          <div className="min-w-[260px] flex-1 max-w-md">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6e6358] mb-1">
              Target Service Page
            </label>
            <select
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="w-full px-3 py-2 bg-[#faf7f2] border border-[#d9cbb4] rounded-md text-xs font-semibold text-[#1a1612] outline-none focus:border-[#b8964e]"
            >
              {allPageOptions.map((opt) => (
                <option key={opt.slug} value={opt.slug}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!hideAddPage && (
              <button
                type="button"
                onClick={() => setShowAddModal((v) => !v)}
                className="px-3 py-2 rounded-md border border-[#d9cbb4] bg-white hover:bg-[#faf7f2] text-xs font-medium text-[#1a1612] flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New Page
              </button>
            )}
            <a
              href={activeTarget.liveUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2 rounded-md border border-[#d9cbb4] bg-white hover:bg-[#faf7f2] text-xs font-medium text-[#1a1612] flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Live ({activeTarget.liveUrl})
            </a>
            <button
              type="button"
              onClick={handleImportLivePageUI}
              disabled={importing || loading}
              className="px-3 py-2 rounded-md border border-[#C7A55C] bg-[#fdfaf5] hover:bg-[#f7efe0] text-xs font-semibold text-[#8F5E16] flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {importing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {importing ? 'Importing UI...' : 'Import Current Page UI'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {dynamicPage.published ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Live on {activeTarget.liveUrl}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
              <AlertCircle className="w-3.5 h-3.5" />
              Draft — Preview Only
            </span>
          )}

          {isDirty && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8F5E16] bg-[#f5efe4] border border-[#e3d2b0] px-2.5 py-1 rounded-full">
              Unsaved edits
            </span>
          )}

          {dynamicPage.published && (
            <button
              type="button"
              disabled={saving || loading}
              onClick={() =>
                persistDynamicState(
                  false,
                  activeTarget.isCustom
                    ? `${activeTarget.title} unpublished (saved as draft).`
                    : `${activeTarget.title} restored to default design (saved as draft).`,
                )
              }
              className="px-3 py-2 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              {activeTarget.isCustom ? 'Unpublish' : 'Unpublish (Restore Default)'}
            </button>
          )}

          <button
            type="button"
            disabled={saving || loading}
            onClick={() =>
              persistDynamicState(
                false,
                `Saved draft for ${activeTarget.title} (preview updated, live website untouched).`,
              )
            }
            className="px-3.5 py-2 rounded-md border border-[#d9cbb4] bg-white hover:bg-[#faf7f2] text-[#1a1612] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            Save Draft
          </button>

          <button
            type="button"
            disabled={saving || loading}
            onClick={() =>
              persistDynamicState(
                true,
                `Published! Your dynamic page is now live on ${activeTarget.liveUrl}.`,
              )
            }
            className="px-4 py-2 rounded-md bg-[#C7A55C] hover:bg-[#b59247] text-[#2A2118] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-2xs"
          >
            <Globe className="w-3.5 h-3.5" />
            {saving ? 'Publishing...' : `Publish to ${activeTarget.title}`}
          </button>
        </div>
      </div>

      {/* Add New Custom Page Drawer */}
      {showAddModal && (
        <div className="bg-[#fdfaf5] border border-[#d9cbb4] rounded-lg p-4 flex flex-col sm:flex-row items-end gap-3">
          <div className="flex-1 w-full">
            <label className="block text-[11px] font-semibold text-[#6e6358] mb-1">
              New Page Title
            </label>
            <input
              type="text"
              value={newPageTitle}
              onChange={(e) => setNewPageTitle(e.target.value)}
              placeholder="e.g. Bridal Concierge"
              className="w-full px-3 py-1.5 bg-white border border-[#d9cbb4] rounded text-xs"
            />
          </div>
          <div className="flex-1 w-full">
            <label className="block text-[11px] font-semibold text-[#6e6358] mb-1">
              URL Slug (Live URL: /slug)
            </label>
            <input
              type="text"
              value={newPageSlug}
              onChange={(e) => setNewPageSlug(e.target.value)}
              placeholder="e.g. bridal-concierge"
              className="w-full px-3 py-1.5 bg-white border border-[#d9cbb4] rounded text-xs"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCreateCustomPage}
              className="px-3.5 py-1.5 bg-[#1e1412] text-white rounded text-xs font-semibold cursor-pointer"
            >
              Create Page
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-3 py-1.5 bg-white border border-[#d9cbb4] rounded text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Colors & Fonts Bar */}
      <div className="bg-white border border-[#e6dccb] rounded-lg p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between border-b border-[#f0e9dd] pb-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1a1612]">
            <Palette className="w-4 h-4 text-[#b8964e]" />
            <span>Colors &amp; Typography</span>
            <span className="font-normal text-[11px] text-[#8a7e72]">
              — applies instantly in preview and on the live page once published
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsDirty(true);
              setStyleConfig({ ...DEFAULT_PAGE_STYLE });
            }}
            className="text-[11px] text-[#6e6358] hover:text-[#1a1612] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Style
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#6e6358] mb-1">
              Background Color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={styleConfig.bgColor}
                onChange={(e) => updateStyle({ bgColor: e.target.value })}
                className="h-8 w-10 rounded border border-[#d9cbb4] cursor-pointer"
              />
              <input
                type="text"
                value={styleConfig.bgColor}
                onChange={(e) => updateStyle({ bgColor: e.target.value })}
                className="flex-1 min-w-0 px-2 py-1.5 border border-[#d9cbb4] rounded text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[#6e6358] mb-1">
              Text Color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={styleConfig.textColor}
                onChange={(e) => updateStyle({ textColor: e.target.value })}
                className="h-8 w-10 rounded border border-[#d9cbb4] cursor-pointer"
              />
              <input
                type="text"
                value={styleConfig.textColor}
                onChange={(e) => updateStyle({ textColor: e.target.value })}
                className="flex-1 min-w-0 px-2 py-1.5 border border-[#d9cbb4] rounded text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[#6e6358] mb-1">
              Accent / Gold Color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={styleConfig.accentColor}
                onChange={(e) => updateStyle({ accentColor: e.target.value })}
                className="h-8 w-10 rounded border border-[#d9cbb4] cursor-pointer"
              />
              <input
                type="text"
                value={styleConfig.accentColor}
                onChange={(e) => updateStyle({ accentColor: e.target.value })}
                className="flex-1 min-w-0 px-2 py-1.5 border border-[#d9cbb4] rounded text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[#6e6358] mb-1">
              <Type className="w-3 h-3 inline mr-1" />
              Heading Font
            </label>
            <select
              value={styleConfig.headingFont}
              onChange={(e) => updateStyle({ headingFont: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-[#faf7f2] border border-[#d9cbb4] rounded text-xs"
            >
              {FONT_OPTIONS_HEADING.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[#6e6358] mb-1">
              <Type className="w-3 h-3 inline mr-1" />
              Body Font
            </label>
            <select
              value={styleConfig.bodyFont}
              onChange={(e) => updateStyle({ bodyFont: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-[#faf7f2] border border-[#d9cbb4] rounded text-xs"
            >
              {FONT_OPTIONS_BODY.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Split: Left = 100% Dynamic Builder | Right = Instant Inline Preview Before Publish */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Dynamic Builder */}
        <div className="xl:col-span-6 space-y-3">
          {loading ? (
            <div className="bg-white border border-[#e6dccb] rounded-lg p-8 text-center text-xs text-[#6e6358]">
              Loading page...
            </div>
          ) : (
            <>
              {/* 1. Hero / Page Header Card */}
              <div className="bg-white border border-[#e6dccb] rounded-lg p-4 space-y-3 shadow-sm">
                <div className="flex items-center justify-between border-b border-[#f0e9dd] pb-2">
                  <span className="text-xs font-bold text-[#1a1612]">
                    Page Header (Title &amp; Intro)
                  </span>
                  <span className="text-[10px] text-[#8a7e72]">
                    Target: {activeTarget.liveUrl}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                      Eyebrow / Tagline (Optional)
                    </label>
                    <input
                      type="text"
                      value={dynamicPage.eyebrow}
                      onChange={(e) => updateDyn({ eyebrow: e.target.value })}
                      placeholder="e.g. CLEAR FROM THE START"
                      className="w-full px-3 py-1.5 bg-[#fcfaf7] border border-[#d9cbb4] rounded text-xs outline-none focus:border-[#b8964e]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                      Main Page Heading
                    </label>
                    <input
                      type="text"
                      value={dynamicPage.title}
                      onChange={(e) => updateDyn({ title: e.target.value })}
                      placeholder={`e.g. ${activeTarget.title}`}
                      className="w-full px-3 py-1.5 bg-[#fcfaf7] border border-[#d9cbb4] rounded text-xs outline-none focus:border-[#b8964e]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                    Short Subtitle / Intro (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={dynamicPage.subtitle}
                    onChange={(e) => updateDyn({ subtitle: e.target.value })}
                    placeholder="Short intro paragraph below the page heading..."
                    className="w-full px-3 py-1.5 bg-[#fcfaf7] border border-[#d9cbb4] rounded text-xs outline-none focus:border-[#b8964e]"
                  />
                </div>
                <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-2">
                  <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#4f463e] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(dynamicPage.fullBleed)}
                      onChange={(e) => updateDyn({ fullBleed: e.target.checked })}
                      className="rounded border-[#d9cbb4] accent-[#b8964e] cursor-pointer"
                    />
                    <span>Full-Width Editorial Layout (Edge-to-Edge, Hide Breadcrumb)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#4f463e] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={dynamicPage.enableAnimations !== false}
                      onChange={(e) => updateDyn({ enableAnimations: e.target.checked })}
                      className="rounded border-[#d9cbb4] accent-[#b8964e] cursor-pointer"
                    />
                    <span>Interactive Animations &amp; Hover Effects (Orbit, Cards, Buttons)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#4f463e] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={dynamicPage.showScrollProgress !== false}
                      disabled={dynamicPage.enableAnimations === false}
                      onChange={(e) => updateDyn({ showScrollProgress: e.target.checked })}
                      className="rounded border-[#d9cbb4] accent-[#b8964e] cursor-pointer disabled:opacity-40"
                    />
                    <span>Scroll Progress Bar</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#4f463e] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(dynamicPage.enableSearch)}
                      onChange={(e) => updateDyn({ enableSearch: e.target.checked })}
                      className="rounded border-[#d9cbb4] accent-[#b8964e] cursor-pointer"
                    />
                    <span>Live FAQ Search Bar</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#4f463e] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(dynamicPage.enableSectionBar)}
                      onChange={(e) => updateDyn({ enableSectionBar: e.target.checked })}
                      className="rounded border-[#d9cbb4] accent-[#b8964e] cursor-pointer"
                    />
                    <span>Sticky Section Jump Bar</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#4f463e] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(dynamicPage.showFloatingWhatsApp)}
                      onChange={(e) => updateDyn({ showFloatingWhatsApp: e.target.checked })}
                      className="rounded border-[#d9cbb4] accent-[#b8964e] cursor-pointer"
                    />
                    <span>Floating WhatsApp Concierge</span>
                  </label>
                </div>
              </div>

              {/* Editable Perspective / Moment Cards (for Pricing, Refunds, FAQs Arch Cards) */}
              {Array.isArray(dynamicPage.sides) && dynamicPage.sides.length > 0 && (
                <div className="bg-white border border-[#e6dccb] rounded-lg p-4 space-y-3 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0e9dd] pb-2">
                    <span className="text-xs font-bold text-[#1a1612]">
                      Perspective / Moment Cards ({dynamicPage.sides.filter((s) => !s.isHiddenCard).length})
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={dynamicPage.faqLayout || 'accordion'}
                        onChange={(e) =>
                          updateDyn({
                            faqLayout: e.target.value as 'accordion' | 'split-reading',
                          })
                        }
                        className="px-2.5 py-1 bg-[#faf7f2] border border-[#d9cbb4] rounded text-[11px] text-[#1a1612]"
                        title="Choose how FAQ sections render on preview & live site"
                      >
                        <option value="accordion">Expandable FAQ Accordions</option>
                        <option value="split-reading">Split-Pane Reading View (FAQs Style)</option>
                      </select>
                      <select
                        value={dynamicPage.sidesStyle || 'bar'}
                        onChange={(e) =>
                          updateDyn({
                            sidesStyle: e.target.value as 'bar' | 'arch-cards',
                          })
                        }
                        className="px-2.5 py-1 bg-[#faf7f2] border border-[#d9cbb4] rounded text-[11px] text-[#1a1612]"
                      >
                        <option value="bar">Standard Switcher Bar</option>
                        <option value="arch-cards">Arch Moment Cards (Dark Gradients + SVG Arch)</option>
                      </select>
                    </div>
                  </div>

                  {dynamicPage.sidesStyle === 'arch-cards' && (
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-[#6e6358] mb-1">
                        Section Prompt Label
                      </label>
                      <input
                        type="text"
                        value={dynamicPage.sidesLabel || ''}
                        onChange={(e) => updateDyn({ sidesLabel: e.target.value })}
                        placeholder="e.g. Or choose where you are"
                        className="w-full px-2.5 py-1.5 bg-[#fcfaf7] border border-[#d9cbb4] rounded text-xs outline-none focus:border-[#b8964e]"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {dynamicPage.sides.map((sideItem, sIdx) => (
                      <div
                        key={sideItem.id}
                        className="p-2.5 rounded border border-[#e8dfd0] bg-[#fcfaf7] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#9c7c45]">
                            {sideItem.isHiddenCard ? 'Hidden Link View' : `Card ${sIdx + 1}`} · #{sideItem.id}
                          </span>
                          {sideItem.dotColor && (
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: sideItem.dotColor }}
                            />
                          )}
                        </div>
                        <input
                          type="text"
                          value={sideItem.eyebrow}
                          onChange={(e) =>
                            updateDyn({
                              sides: (dynamicPage.sides || []).map((x) =>
                                x.id === sideItem.id ? { ...x, eyebrow: e.target.value } : x,
                              ),
                            })
                          }
                          placeholder="Eyebrow (e.g. RENT & PRELOVED)"
                          className="w-full px-2 py-1 bg-white border border-[#e3d7c3] rounded text-[11px]"
                        />
                        <input
                          type="text"
                          value={sideItem.title}
                          onChange={(e) =>
                            updateDyn({
                              sides: (dynamicPage.sides || []).map((x) =>
                                x.id === sideItem.id ? { ...x, title: e.target.value } : x,
                              ),
                            })
                          }
                          placeholder="Card Title"
                          className="w-full px-2 py-1 bg-white border border-[#e3d7c3] rounded text-[11px] font-medium"
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            value={sideItem.countLabel || ''}
                            onChange={(e) =>
                              updateDyn({
                                sides: (dynamicPage.sides || []).map((x) =>
                                  x.id === sideItem.id ? { ...x, countLabel: e.target.value } : x,
                                ),
                              })
                            }
                            placeholder="Count (e.g. 46 answers)"
                            className="w-full px-2 py-1 bg-white border border-[#e3d7c3] rounded text-[10.5px]"
                          />
                          <input
                            type="text"
                            value={sideItem.bgGradient || ''}
                            onChange={(e) =>
                              updateDyn({
                                sides: (dynamicPage.sides || []).map((x) =>
                                  x.id === sideItem.id ? { ...x, bgGradient: e.target.value } : x,
                                ),
                              })
                            }
                            placeholder="Background gradient / color"
                            className="w-full px-2 py-1 bg-white border border-[#e3d7c3] rounded text-[10.5px] font-mono"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. Dynamic Added Blocks List */}
              {dynamicPage.blocks.length === 0 ? (
                <div className="bg-[#fdfaf5] border border-dashed border-[#d9cbb4] rounded-lg p-6 text-center space-y-2.5">
                  <div className="text-xs font-semibold text-[#1a1612]">
                    No sections added yet
                  </div>
                  <p className="text-[11px] text-[#6e6358]">
                    Use the buttons below to add a Word / Image Section, Pricing Table, or FAQ Accordion — or import the existing page design directly to customize it.
                  </p>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={handleImportLivePageUI}
                      disabled={importing || loading}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#C7A55C] bg-white hover:bg-[#f7efe0] text-xs font-semibold text-[#8F5E16] cursor-pointer disabled:opacity-60 shadow-2xs"
                    >
                      {importing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      {importing ? 'Importing Current Page UI...' : 'Import Current Page UI'}
                    </button>
                  </div>
                </div>
              ) : (
                dynamicPage.blocks.map((block, bIdx) => {
                  const isOpen = !!openBlocks[block.id];
                  const typeLabel =
                    block.type === 'rich'
                      ? 'Rich Content'
                      : block.type === 'table'
                        ? block.isLedgerCard
                          ? 'Ledger Table'
                          : 'Table'
                        : block.type === 'tabs'
                          ? 'Interactive Tabs'
                          : block.type === 'calculator'
                            ? 'Calculator'
                            : 'FAQ Accordion';

                  return (
                    <div
                      key={block.id}
                      className="bg-white border border-[#e6dccb] rounded-lg overflow-hidden shadow-sm"
                    >
                      <div
                        onClick={() =>
                          setOpenBlocks((p) => ({ ...p, [block.id]: !p[block.id] }))
                        }
                        className="px-3.5 py-2.5 bg-[#faf7f2] border-b border-[#eee5d7] flex items-center justify-between gap-2 cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {isOpen ? (
                            <ChevronDown className="w-4 h-4 text-[#6e6358] shrink-0" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-[#6e6358] shrink-0" />
                          )}
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#f0e5d1] text-[#8F5E16] shrink-0">
                            {typeLabel}
                          </span>
                          <span className="text-xs font-semibold text-[#1a1612] truncate">
                            {block.heading.trim() || block.cardLabel?.trim() || `Section ${bIdx + 1}`}
                          </span>
                          {block.side && block.side !== 'all' && (
                            <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-[#eef2eb] text-[#455a34] border border-[#cad7c1] shrink-0 uppercase">
                              {block.side}
                            </span>
                          )}
                          {(block.animation && block.animation !== 'none') && (
                            <span className="text-[9.5px] font-medium px-1.5 py-0.5 rounded bg-[#f5efe3] text-[#7c5d26] border border-[#e6d7bd] shrink-0">
                              {block.animation}
                            </span>
                          )}
                        </div>

                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={bIdx === 0}
                            onClick={() => moveBlock(block.id, -1)}
                            className="p-1 rounded text-[#6e6358] hover:text-[#1a1612] disabled:opacity-30 cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={bIdx === dynamicPage.blocks.length - 1}
                            onClick={() => moveBlock(block.id, 1)}
                            className="p-1 rounded text-[#6e6358] hover:text-[#1a1612] disabled:opacity-30 cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBlock(block.id, { hidden: !block.hidden })}
                            className={`px-2 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 cursor-pointer ${block.hidden
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}
                          >
                            {block.hidden ? (
                              <>
                                <EyeOff className="w-3 h-3" /> Hidden
                              </>
                            ) : (
                              <>
                                <Eye className="w-3 h-3" /> Visible
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteBlock(block.id)}
                            className="p-1 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete Section"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="p-4 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                Section Heading (Optional)
                              </label>
                              <input
                                type="text"
                                value={block.heading}
                                onChange={(e) =>
                                  updateBlock(block.id, { heading: e.target.value })
                                }
                                placeholder="e.g. Rental Deposit & Cleaning"
                                className="w-full px-3 py-1.5 bg-[#fcfaf7] border border-[#d9cbb4] rounded text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                Subtitle / Note (Optional)
                              </label>
                              <input
                                type="text"
                                value={block.subtitle || ''}
                                onChange={(e) =>
                                  updateBlock(block.id, { subtitle: e.target.value })
                                }
                                placeholder="Short note below heading..."
                                className="w-full px-3 py-1.5 bg-[#fcfaf7] border border-[#d9cbb4] rounded text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                Entrance Animation
                              </label>
                              <select
                                value={block.animation || 'fade-up'}
                                onChange={(e) =>
                                  updateBlock(block.id, {
                                    animation: e.target.value as DynamicBlockAnimation,
                                  })
                                }
                                className="w-full px-2.5 py-1.5 bg-[#fcfaf7] border border-[#d9cbb4] rounded text-xs cursor-pointer"
                              >
                                <option value="fade-up">Fade Up (Editorial)</option>
                                <option value="fade-in">Fade In (Soft)</option>
                                <option value="slide-left">Slide Left</option>
                                <option value="scale-in">Scale In (Zoom)</option>
                                <option value="none">None (Instant)</option>
                              </select>
                            </div>
                          </div>
                          {Array.isArray(dynamicPage.sides) && dynamicPage.sides.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                              <div>
                                <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                  Perspective Side Visibility
                                </label>
                                <select
                                  value={block.side || 'all'}
                                  onChange={(e) => updateBlock(block.id, { side: e.target.value })}
                                  className="w-full px-2.5 py-1.5 bg-[#fcfaf7] border border-[#d9cbb4] rounded text-xs cursor-pointer"
                                >
                                  <option value="all">All sides (Shared)</option>
                                  {dynamicPage.sides.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.title} ({s.id})
                                    </option>
                                  ))}
                                </select>
                              </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                    Section Jump Bar Label (Optional)
                                  </label>
                                  <input
                                    type="text"
                                    value={block.barLabel || ''}
                                    onChange={(e) => updateBlock(block.id, { barLabel: e.target.value })}
                                    placeholder="Short jump-bar label..."
                                    className="w-full px-3 py-1.5 bg-[#fcfaf7] border border-[#d9cbb4] rounded text-xs"
                                  />
                                </div>
                              </div>
                          )}

                          {block.type === 'faq' && (
                            <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#1a1612] cursor-pointer pt-1">
                              <input
                                type="checkbox"
                                checked={Boolean(block.showRentalPlanner)}
                                onChange={(e) =>
                                  updateBlock(block.id, { showRentalPlanner: e.target.checked })
                                }
                                className="rounded border-[#d9cbb4] text-[#c9a96e] focus:ring-[#c9a96e]"
                              />
                              Show Interactive &ldquo;Your rental, date by date&rdquo; Planner
                            </label>
                          )}

                          {/* Rich Word Paste Block */}
                          {block.type === 'rich' && (
                            <RichWordEditor
                              key={block.id}
                              value={block.htmlContent || ''}
                              onChange={(html) =>
                                updateBlock(block.id, { htmlContent: html })
                              }
                            />
                          )}

                          {/* Dynamic Table Block */}
                          {block.type === 'table' && (
                            <div className="space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-[#faf7f2] border border-[#eee5d7] rounded p-3">
                                <div>
                                  <label className="block text-[10px] font-bold uppercase text-[#6e6358] mb-1">
                                    Table Layout
                                  </label>
                                  <select
                                    value={block.columnsCount === 2 ? '2' : '3'}
                                    onChange={(e) =>
                                      updateBlock(block.id, {
                                        columnsCount: e.target.value === '2' ? 2 : 3,
                                      })
                                    }
                                    className="w-full px-2.5 py-1.5 bg-white border border-[#d9cbb4] rounded text-xs"
                                  >
                                    <option value="3">3 Columns (Label + 2 Columns)</option>
                                    <option value="2">2 Columns (Label + 1 Column)</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold uppercase text-[#6e6358] mb-1">
                                    Column 1 Header
                                  </label>
                                  <input
                                    type="text"
                                    value={block.col1Header || ''}
                                    onChange={(e) =>
                                      updateBlock(block.id, { col1Header: e.target.value })
                                    }
                                    placeholder="e.g. Renting"
                                    className="w-full px-2.5 py-1.5 bg-white border border-[#d9cbb4] rounded text-xs"
                                  />
                                </div>
                                {block.columnsCount !== 2 && (
                                  <div>
                                    <label className="block text-[10px] font-bold uppercase text-[#6e6358] mb-1">
                                      Column 2 Header
                                    </label>
                                    <input
                                      type="text"
                                      value={block.col2Header || ''}
                                      onChange={(e) =>
                                        updateBlock(block.id, { col2Header: e.target.value })
                                      }
                                      placeholder="e.g. Buying Preloved"
                                      className="w-full px-2.5 py-1.5 bg-white border border-[#d9cbb4] rounded text-xs"
                                    />
                                  </div>
                                )}
                              </div>

                              <div className="space-y-2">
                                {(block.rows || []).map((row, rIdx) => (
                                  <div
                                    key={row.id}
                                    className="border border-[#e6dccb] rounded p-3 bg-[#fcfaf7] space-y-2"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <input
                                        type="text"
                                        value={row.label}
                                        onChange={(e) =>
                                          updateTableRow(block.id, row.id, {
                                            label: e.target.value,
                                          })
                                        }
                                        placeholder={`Row ${rIdx + 1} Label (e.g. Delivery in India)`}
                                        className="flex-1 px-2.5 py-1.5 bg-white border border-[#d9cbb4] rounded text-xs font-semibold"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => deleteTableRow(block.id, row.id)}
                                        className="p-1.5 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                                        title="Delete Row"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>

                                    <div
                                      className={`grid gap-2 ${block.columnsCount === 2 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                                        }`}
                                    >
                                      <div className="space-y-1.5">
                                        <input
                                          type="text"
                                          value={row.col1Title}
                                          onChange={(e) =>
                                            updateTableRow(block.id, row.id, {
                                              col1Title: e.target.value,
                                            })
                                          }
                                          placeholder={`${block.col1Header || 'Col 1'} — Headline`}
                                          className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                        />
                                        <input
                                          type="text"
                                          value={row.col1Note}
                                          onChange={(e) =>
                                            updateTableRow(block.id, row.id, {
                                              col1Note: e.target.value,
                                            })
                                          }
                                          placeholder={`${block.col1Header || 'Col 1'} — Small Note`}
                                          className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                        />
                                        {block.isLedgerCard && (
                                          <input
                                            type="text"
                                            value={row.col1TargetId || ''}
                                            onChange={(e) =>
                                              updateTableRow(block.id, row.id, {
                                                col1TargetId: e.target.value,
                                              })
                                            }
                                            placeholder="Jump target FAQ ID (e.g. r-price)"
                                            className="w-full px-2.5 py-1 bg-[#faf7f2] border border-[#e6dccb] rounded text-[11px] font-mono text-[#6e6358]"
                                          />
                                        )}
                                      </div>

                                      {block.columnsCount !== 2 && (
                                        <div className="space-y-1.5">
                                          <input
                                            type="text"
                                            value={row.col2Title || ''}
                                            onChange={(e) =>
                                              updateTableRow(block.id, row.id, {
                                                col2Title: e.target.value,
                                              })
                                            }
                                            placeholder={`${block.col2Header || 'Col 2'} — Headline`}
                                            className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                          />
                                          <input
                                            type="text"
                                            value={row.col2Note || ''}
                                            onChange={(e) =>
                                              updateTableRow(block.id, row.id, {
                                                col2Note: e.target.value,
                                              })
                                            }
                                            placeholder={`${block.col2Header || 'Col 2'} — Small Note`}
                                            className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                          />
                                          {block.isLedgerCard && (
                                            <input
                                              type="text"
                                              value={row.col2TargetId || ''}
                                              onChange={(e) =>
                                                updateTableRow(block.id, row.id, {
                                                  col2TargetId: e.target.value,
                                                })
                                              }
                                              placeholder="Jump target FAQ ID (optional)"
                                              className="w-full px-2.5 py-1 bg-[#faf7f2] border border-[#e6dccb] rounded text-[11px] font-mono text-[#6e6358]"
                                            />
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>

                              <button
                                type="button"
                                onClick={() => addTableRow(block.id)}
                                className="w-full py-2 rounded border border-dashed border-[#c9b48d] bg-[#fdfaf5] hover:bg-[#f7efe0] text-xs font-semibold text-[#8F5E16] flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                Add Row
                              </button>
                            </div>
                          )}

                          {/* Dynamic FAQ Block */}
                          {block.type === 'faq' && (
                            <div className="space-y-2.5">
                              {(block.items || []).map((item, qIdx) => {
                                const isQOpen = !!openFaqIds[item.id];
                                return (
                                  <div
                                    key={item.id}
                                    className="border border-[#e6dccb] rounded-md overflow-hidden"
                                  >
                                    <div
                                      onClick={() =>
                                        setOpenFaqIds((p) => ({
                                          ...p,
                                          [item.id]: !p[item.id],
                                        }))
                                      }
                                      className="px-3 py-2 bg-[#fcfaf7] flex items-center justify-between gap-2 cursor-pointer"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        {isQOpen ? (
                                          <ChevronDown className="w-3.5 h-3.5 text-[#6e6358] shrink-0" />
                                        ) : (
                                          <ChevronRight className="w-3.5 h-3.5 text-[#6e6358] shrink-0" />
                                        )}
                                        <span className="text-xs font-medium text-[#1a1612] truncate">
                                          {item.question.trim() || `Question ${qIdx + 1}`}
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          deleteFaqItem(block.id, item.id);
                                        }}
                                        className="p-1 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                                        title="Delete Question"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>

                                    {isQOpen && (
                                      <div className="p-3 space-y-2.5 bg-white border-t border-[#f0e9dd]">
                                        <div>
                                          <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                            Question
                                          </label>
                                          <input
                                            type="text"
                                            value={item.question}
                                            onChange={(e) =>
                                              updateFaqItem(block.id, item.id, {
                                                question: e.target.value,
                                              })
                                            }
                                            placeholder="Enter question..."
                                            className="w-full px-2.5 py-1.5 bg-[#fcfaf7] border border-[#d9cbb4] rounded text-xs"
                                          />
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                          <div>
                                            <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                              Highlight Badge (Optional)
                                            </label>
                                            <input
                                              type="text"
                                              value={item.badgeText || ''}
                                              onChange={(e) =>
                                                updateFaqItem(block.id, item.id, {
                                                  badgeText: e.target.value,
                                                })
                                              }
                                              placeholder="e.g. Always included"
                                              className="w-full px-2.5 py-1.5 bg-[#fcfaf7] border border-[#d9cbb4] rounded text-xs"
                                            />
                                          </div>
                                          <div>
                                            <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                              Badge Color
                                            </label>
                                            <select
                                              value={item.badgeTone || 'neutral'}
                                              onChange={(e) =>
                                                updateFaqItem(block.id, item.id, {
                                                  badgeTone: e.target.value as any,
                                                })
                                              }
                                              className="w-full px-2.5 py-1.5 bg-[#fcfaf7] border border-[#d9cbb4] rounded text-xs"
                                            >
                                              <option value="neutral">Gold / Neutral</option>
                                              <option value="good">Green / Positive</option>
                                              <option value="caution">Terracotta / Caution</option>
                                            </select>
                                          </div>
                                        </div>
                                        <div>
                                          <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                            Answer (Word paste / rich text / images)
                                          </label>
                                          <RichWordEditor
                                            key={item.id}
                                            minHeight={130}
                                            value={item.answerHtml}
                                            onChange={(html) =>
                                              updateFaqItem(block.id, item.id, {
                                                answerHtml: html,
                                              })
                                            }
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}

                              <button
                                type="button"
                                onClick={() => addFaqItem(block.id)}
                                className="w-full py-2 rounded border border-dashed border-[#c9b48d] bg-[#fdfaf5] hover:bg-[#f7efe0] text-xs font-semibold text-[#8F5E16] flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                Add Question
                              </button>
                            </div>
                          )}

                          {/* Interactive Tabs Block */}
                          {block.type === 'tabs' &&
                            (() => {
                              const tabs = Array.isArray(block.tabs) ? block.tabs : [];
                              const activeEditTab =
                                tabs.find((t) => t.id === activeEditorTabByBlock[block.id]) ||
                                tabs[0];
                              const tabStyle = block.tabStyle || 'pill';
                              const hasIntro = Boolean(block.introHtml && block.introHtml.trim());
                              const hasFooter = Boolean(block.footerHtml && block.footerHtml.trim());

                              return (
                                <div className="space-y-3">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#fcfaf7] border border-[#eee5d7] rounded p-2.5">
                                    <div>
                                      <label className="block text-[10px] font-bold uppercase text-[#6e6358] mb-1">
                                        Tab Display Style
                                      </label>
                                      <select
                                        value={tabStyle}
                                        onChange={(e) =>
                                          updateBlock(block.id, {
                                            tabStyle: e.target.value as DynamicTabStyle,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 bg-white border border-[#d9cbb4] rounded text-xs"
                                      >
                                        <option value="pill">Pill Toggle (Two Sides Style)</option>
                                        <option value="letters">Large Letters (K · A · I · R · A)</option>
                                        <option value="underline">Editorial Underline Tabs</option>
                                      </select>
                                    </div>
                                    <div className="flex flex-wrap items-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateBlock(block.id, {
                                            introHtml: hasIntro ? '' : '<p>Section headline &amp; intro...</p>',
                                          })
                                        }
                                        className="px-2.5 py-1.5 rounded border border-[#d9cbb4] bg-white hover:bg-[#faf7f2] text-[11px] font-medium text-[#1a1612] cursor-pointer"
                                      >
                                        {hasIntro ? 'Remove Top Intro' : '+ Add Top Header / Intro'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateBlock(block.id, {
                                            footerHtml: hasFooter ? '' : '<p>Footnote or closing quote...</p>',
                                          })
                                        }
                                        className="px-2.5 py-1.5 rounded border border-[#d9cbb4] bg-white hover:bg-[#faf7f2] text-[11px] font-medium text-[#1a1612] cursor-pointer"
                                      >
                                        {hasFooter ? 'Remove Bottom Footer' : '+ Add Bottom Footnote'}
                                      </button>
                                    </div>
                                  </div>

                                  {hasIntro && (
                                    <div className="space-y-1">
                                      <label className="block text-[11px] font-semibold text-[#1a1612]">
                                        Top Header / Intro (Shown above tabs)
                                      </label>
                                      <RichWordEditor
                                        key={`${block.id}_intro`}
                                        minHeight={110}
                                        value={block.introHtml || ''}
                                        onChange={(html) =>
                                          updateBlock(block.id, { introHtml: html })
                                        }
                                      />
                                    </div>
                                  )}

                                  {/* Tab Selector Strip */}
                                  <div className="space-y-2 border border-[#e6dccb] rounded-md p-3 bg-[#fcfaf7]">
                                    <div className="flex items-center justify-between gap-2 flex-wrap">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#6e6358]">
                                        Select a Tab to Edit ({tabs.length})
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => addTabItem(block.id)}
                                        className="px-2.5 py-1 rounded border border-dashed border-[#c9b48d] bg-white hover:bg-[#f7efe0] text-[11px] font-semibold text-[#8F5E16] flex items-center gap-1 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                        Add Tab
                                      </button>
                                    </div>

                                    <div className="flex flex-wrap gap-1.5">
                                      {tabs.map((tab, tIdx) => {
                                        const isSelected = activeEditTab?.id === tab.id;
                                        return (
                                          <button
                                            key={tab.id || `etab-${tIdx}`}
                                            type="button"
                                            onClick={() => {
                                              setActiveEditorTabByBlock((p) => ({
                                                ...p,
                                                [block.id]: tab.id,
                                              }));
                                              setPreviewActiveTabByBlock((p) => ({
                                                ...p,
                                                [block.id]: tab.id,
                                              }));
                                            }}
                                            className={`px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer transition-colors ${isSelected
                                              ? 'bg-[#1e1412] text-white border-[#1e1412]'
                                              : 'bg-white text-[#1a1612] border-[#d9cbb4] hover:bg-[#f5efe4]'
                                              }`}
                                          >
                                            {tab.label.trim() || `Tab ${tIdx + 1}`}
                                            {tab.sublabel ? ` (${tab.sublabel})` : ''}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    {activeEditTab && (
                                      <div className="pt-2 border-t border-[#e6dccb] space-y-2.5">
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                                          <div>
                                            <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                              Tab Label
                                            </label>
                                            <input
                                              type="text"
                                              value={activeEditTab.label}
                                              onChange={(e) =>
                                                updateTabItem(block.id, activeEditTab.id, {
                                                  label: e.target.value,
                                                })
                                              }
                                              placeholder="e.g. K or I'm celebrating"
                                              className="w-full px-2.5 py-1.5 bg-white border border-[#d9cbb4] rounded text-xs"
                                            />
                                          </div>
                                          <div>
                                            <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                              Sublabel (Optional)
                                            </label>
                                            <input
                                              type="text"
                                              value={activeEditTab.sublabel || ''}
                                              onChange={(e) =>
                                                updateTabItem(block.id, activeEditTab.id, {
                                                  sublabel: e.target.value,
                                                })
                                              }
                                              placeholder="e.g. Keepsake"
                                              className="w-full px-2.5 py-1.5 bg-white border border-[#d9cbb4] rounded text-xs"
                                            />
                                          </div>
                                          <div>
                                            <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                              Active Tab Color
                                            </label>
                                            <div className="flex items-center gap-1.5">
                                              <input
                                                type="color"
                                                value={
                                                  /^#[0-9a-f]{6}$/i.test(
                                                    activeEditTab.accentColor || '',
                                                  )
                                                    ? activeEditTab.accentColor
                                                    : '#1a1612'
                                                }
                                                onChange={(e) =>
                                                  updateTabItem(block.id, activeEditTab.id, {
                                                    accentColor: e.target.value,
                                                  })
                                                }
                                                className="h-8 w-9 rounded border border-[#d9cbb4] cursor-pointer bg-white"
                                              />
                                              <input
                                                type="text"
                                                value={activeEditTab.accentColor || '#1a1612'}
                                                onChange={(e) =>
                                                  updateTabItem(block.id, activeEditTab.id, {
                                                    accentColor: e.target.value,
                                                  })
                                                }
                                                className="flex-1 min-w-0 px-2 py-1.5 bg-white border border-[#d9cbb4] rounded text-xs font-mono"
                                              />
                                              {tabs.length > 1 && (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    deleteTabItem(block.id, activeEditTab.id)
                                                  }
                                                  className="p-1.5 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                                                  title="Delete Tab"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        </div>

                                        <div>
                                          <label className="block text-[11px] font-semibold text-[#1a1612] mb-1">
                                            Tab Panel Content (Rich text, links &amp; colors)
                                          </label>
                                          <RichWordEditor
                                            key={`${block.id}_${activeEditTab.id}_content`}
                                            minHeight={150}
                                            value={activeEditTab.contentHtml}
                                            onChange={(html) =>
                                              updateTabItem(block.id, activeEditTab.id, {
                                                contentHtml: html,
                                              })
                                            }
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>

                                  {hasFooter && (
                                    <div className="space-y-1">
                                      <label className="block text-[11px] font-semibold text-[#1a1612]">
                                        Bottom Content / Footnote (Shown below tabs)
                                      </label>
                                      <RichWordEditor
                                        key={`${block.id}_footer`}
                                        minHeight={110}
                                        value={block.footerHtml || ''}
                                        onChange={(html) =>
                                          updateBlock(block.id, { footerHtml: html })
                                        }
                                      />
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                          {/* Interactive Worked Examples Calculator Editor */}
                          {block.type === 'calculator' &&
                            block.calculator &&
                            (() => {
                              const calc = block.calculator;
                              const patchCalc = (patch: Partial<DynamicCalculatorConfig>) =>
                                updateBlock(block.id, {
                                  calculator: { ...calc, ...patch },
                                });

                              return (
                                <div className="space-y-3 bg-[#faf7f2] border border-[#eee5d7] rounded p-3">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#8F5E16]">
                                    Rental Example Settings
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                                    <div>
                                      <label className="block text-[10px] font-semibold text-[#6e6358] mb-1">
                                        Rental 3-Day Price (₹)
                                      </label>
                                      <input
                                        type="number"
                                        value={calc.rentalWindowPrice}
                                        onChange={(e) =>
                                          patchCalc({ rentalWindowPrice: Number(e.target.value) || 0 })
                                        }
                                        className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-semibold text-[#6e6358] mb-1">
                                        Extra Day Rate (₹)
                                      </label>
                                      <input
                                        type="number"
                                        value={calc.rentalDailyRate}
                                        onChange={(e) =>
                                          patchCalc({ rentalDailyRate: Number(e.target.value) || 0 })
                                        }
                                        className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-semibold text-[#6e6358] mb-1">
                                        Rental GST (%)
                                      </label>
                                      <input
                                        type="number"
                                        value={calc.rentalGstPct}
                                        onChange={(e) =>
                                          patchCalc({ rentalGstPct: Number(e.target.value) || 0 })
                                        }
                                        className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-semibold text-[#6e6358] mb-1">
                                        Deposit Held (₹)
                                      </label>
                                      <input
                                        type="number"
                                        value={calc.rentalDepositAmount}
                                        onChange={(e) =>
                                          patchCalc({ rentalDepositAmount: Number(e.target.value) || 0 })
                                        }
                                        className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                      />
                                    </div>
                                  </div>
                                  <input
                                    type="text"
                                    value={calc.rentalLead}
                                    onChange={(e) => patchCalc({ rentalLead: e.target.value })}
                                    placeholder="Rental example sentence..."
                                    className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                  />
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#8F5E16] pt-1">
                                    Preloved Example Settings
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <div>
                                      <label className="block text-[10px] font-semibold text-[#6e6358] mb-1">
                                        Listed Price (₹)
                                      </label>
                                      <input
                                        type="number"
                                        value={calc.prelovedListPrice}
                                        onChange={(e) =>
                                          patchCalc({ prelovedListPrice: Number(e.target.value) || 0 })
                                        }
                                        className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-semibold text-[#6e6358] mb-1">
                                        Accepted Offer (₹)
                                      </label>
                                      <input
                                        type="number"
                                        value={calc.prelovedOfferPrice}
                                        onChange={(e) =>
                                          patchCalc({ prelovedOfferPrice: Number(e.target.value) || 0 })
                                        }
                                        className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-semibold text-[#6e6358] mb-1">
                                        Preloved GST (%)
                                      </label>
                                      <input
                                        type="number"
                                        value={calc.prelovedGstPct}
                                        onChange={(e) =>
                                          patchCalc({ prelovedGstPct: Number(e.target.value) || 0 })
                                        }
                                        className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                      />
                                    </div>
                                  </div>
                                  <input
                                    type="text"
                                    value={calc.prelovedLead}
                                    onChange={(e) => patchCalc({ prelovedLead: e.target.value })}
                                    placeholder="Preloved example sentence..."
                                    className="w-full px-2.5 py-1 bg-white border border-[#d9cbb4] rounded text-xs"
                                  />
                                </div>
                              );
                            })()}
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {/* 3. Add More Block Buttons */}
              <div className="bg-white border border-[#e6dccb] rounded-lg p-3 shadow-sm space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6e6358]">
                  Add Dynamic Block
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() => addBlock('rich')}
                    className="py-2.5 px-3 rounded-md border border-dashed border-[#c9b48d] bg-[#fdfaf5] hover:bg-[#f7efe0] text-xs font-semibold text-[#8F5E16] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    + Word / Image Section
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('table')}
                    className="py-2.5 px-3 rounded-md border border-dashed border-[#c9b48d] bg-[#fdfaf5] hover:bg-[#f7efe0] text-xs font-semibold text-[#8F5E16] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Table2 className="w-3.5 h-3.5" />
                    + Pricing / Info Table
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('faq')}
                    className="py-2.5 px-3 rounded-md border border-dashed border-[#c9b48d] bg-[#fdfaf5] hover:bg-[#f7efe0] text-xs font-semibold text-[#8F5E16] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    + FAQ Accordion
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('tabs')}
                    className="py-2.5 px-3 rounded-md border border-dashed border-[#c9b48d] bg-[#fdfaf5] hover:bg-[#f7efe0] text-xs font-semibold text-[#8F5E16] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    + Interactive Tabs
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('calculator')}
                    className="py-2.5 px-3 rounded-md border border-dashed border-[#c9b48d] bg-[#fdfaf5] hover:bg-[#f7efe0] text-xs font-semibold text-[#8F5E16] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    + Interactive Calculator
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Instant Inline Preview BEFORE Publishing */}
        <div className="xl:col-span-6 bg-white border border-[#e6dccb] rounded-lg overflow-hidden shadow-sm xl:sticky xl:top-4">
          <div className="px-4 py-2.5 bg-[#faf7f2] border-b border-[#e6dccb] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#1a1612] truncate">
                Instant Preview — {activeTarget.liveUrl}
              </div>
              <div className="text-[10px] text-[#6e6358]">
                {dynamicPage.published
                  ? `Live on ${activeTarget.liveUrl}`
                  : 'Preview only — click "Publish" to make this live'}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`p-1.5 rounded cursor-pointer ${previewDevice === 'desktop' ? 'bg-[#1e1412] text-white' : 'text-[#6e6358]'
                  }`}
                title="Desktop Preview"
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('tablet')}
                className={`p-1.5 rounded cursor-pointer ${previewDevice === 'tablet' ? 'bg-[#1e1412] text-white' : 'text-[#6e6358]'
                  }`}
                title="Tablet Preview (768px)"
              >
                <Tablet className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`p-1.5 rounded cursor-pointer ${previewDevice === 'mobile' ? 'bg-[#1e1412] text-white' : 'text-[#6e6358]'
                  }`}
                title="Mobile Preview (390px)"
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setFullScreenPreview(true)}
                className="p-1.5 rounded text-[#6e6358] hover:text-[#1a1612] hover:bg-white cursor-pointer"
                title="Full Screen Preview"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            className="bg-[#f3ede3] overflow-y-auto flex justify-center"
            style={{ height: '680px' }}
          >
            <div
              className={
                previewDevice === 'mobile'
                  ? 'w-[390px] max-w-full my-3 rounded-xl overflow-hidden border border-[#d9cbb4] shadow-md min-h-[640px]'
                  : previewDevice === 'tablet'
                    ? 'w-[768px] max-w-full my-3 rounded-lg overflow-hidden border border-[#d9cbb4] shadow-md min-h-[640px]'
                    : 'w-full min-h-full'
              }
            >
              {renderInlinePreviewContent(previewDevice)}
            </div>
          </div>
        </div>
      </div>

      {/* Full Screen Preview Modal */}
      {fullScreenPreview && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-6xl h-[90vh] rounded-lg overflow-hidden flex flex-col border border-[#d9cbb4] shadow-2xl">
            <div className="px-5 py-3 bg-[#faf7f2] border-b border-[#e6dccb] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-[#1a1612]">
                  Full Page Preview — {activeTarget.title} ({activeTarget.liveUrl})
                </div>
                <div className="text-[11px] text-[#6e6358]">
                  {dynamicPage.published
                    ? 'Currently Live'
                    : 'Draft Preview — once published, this design and content will appear live on the website'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 rounded-md border border-[#d9cbb4] bg-white p-0.5 mr-1">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    className={`p-1.5 rounded cursor-pointer ${previewDevice === 'desktop' ? 'bg-[#1e1412] text-white' : 'text-[#6e6358]'
                      }`}
                    title="Desktop Preview"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('tablet')}
                    className={`p-1.5 rounded cursor-pointer ${previewDevice === 'tablet' ? 'bg-[#1e1412] text-white' : 'text-[#6e6358]'
                      }`}
                    title="Tablet Preview (768px)"
                  >
                    <Tablet className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    className={`p-1.5 rounded cursor-pointer ${previewDevice === 'mobile' ? 'bg-[#1e1412] text-white' : 'text-[#6e6358]'
                      }`}
                    title="Mobile Preview (390px)"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    persistDynamicState(
                      true,
                      `Published! Your dynamic page is now live on ${activeTarget.liveUrl}.`,
                    )
                  }
                  className="px-4 py-1.5 rounded-md bg-[#C7A55C] hover:bg-[#b59247] text-[#2A2118] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Publish to {activeTarget.title}
                </button>
                <button
                  type="button"
                  onClick={() => setFullScreenPreview(false)}
                  className="p-1.5 rounded-md border border-[#d9cbb4] bg-white hover:bg-[#faf7f2] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-[#f3ede3] flex justify-center">
              <div
                className={
                  previewDevice === 'mobile'
                    ? 'w-[390px] max-w-full my-4 rounded-xl overflow-hidden border border-[#d9cbb4] shadow-lg min-h-full'
                    : previewDevice === 'tablet'
                      ? 'w-[768px] max-w-full my-4 rounded-lg overflow-hidden border border-[#d9cbb4] shadow-lg min-h-full'
                      : 'w-full min-h-full'
                }
              >
                {renderInlinePreviewContent(previewDevice)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
