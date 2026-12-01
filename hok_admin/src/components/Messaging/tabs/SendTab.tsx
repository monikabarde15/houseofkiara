// tabs/SendTab.tsx (Live Recipients + Real WhatsApp & Email Dispatch)
import React, { useState, useEffect, useMemo } from "react";
import toast from "react-hot-toast";
import { NoteBar } from "../components/NoteBar";
import { Card } from "../components/Card";
import { Button } from "../components/Button";
import { FormField } from "../components/FormField";
import { MessageSelect } from "../send/MessageSelect";
import { QuickLists } from "../send/QuickLists";
import { PeopleList } from "../send/PeopleList";
import { SendCardItem } from "../send/SendCardItem";
import { mockMessages } from "../data/mockMessages";
import { messageService } from "../services/messageService";
import {
  Audience,
  DispatchResponse,
  Message,
  MessagingPromotionOption,
  MessagingRecipient,
  MessagingSenderConfig,
} from "../types/messaging.types";
import "./styles/SendTab.css";

interface SendTabProps {
  messages?: Message[];
  selectedMessageId?: string | null;
  onSelectMessage?: (id: string | null) => void;
  onSentComplete?: (messageId: string, sentRecipientsCount: number) => void;
  onOpenSetup?: () => void;
  customers?: any[];
  listers?: any[];
  designers?: any[];
  orders?: any[];
}

const AUDIENCES: Audience[] = ["Customer", "Lister", "Designer", "You"];

const getGroupForMessage = (msg: Message): string => {
  const cleanId = String(msg.id || "").replace("msg_", "");
  const idNum = parseInt(cleanId, 10);
  if (!isNaN(idNum)) {
    if (idNum >= 1 && idNum <= 8) return "Customer - Account";
    if (idNum >= 9 && idNum <= 16) return "Customer - Orders";
    if (idNum >= 17 && idNum <= 23) return "Customer - Returns";
    if (idNum >= 24 && idNum <= 29) return "Customer - Deposits";
    if (idNum >= 30 && idNum <= 32) return "Customer - Receivables";
    if (idNum >= 33 && idNum <= 39) return "Customer - Offers";
    if (idNum >= 40 && idNum <= 46) return "Customer - Keeping in touch";
    if (idNum >= 47 && idNum <= 50) return "Quick notes";
    if (idNum >= 51 && idNum <= 66) return "Lister";
    if (idNum >= 67 && idNum <= 68) return "Designer partners";
    if (idNum >= 69 && idNum <= 75) return "Your own desk";
  }
  if (msg.audience === "You") return "Your own desk";
  if (msg.audience === "Lister") return "Lister";
  if (msg.audience === "Designer") return "Designer partners";
  if (msg.isYours) return "Quick notes";
  return "Customer - Keeping in touch";
};

const getAudienceRecordKind = (
  audience: Audience,
): "customer" | "lister" | "offer" | "studioorder" => {
  if (audience === "Lister") return "lister";
  if (audience === "Designer") return "piece" as any;
  if (audience === "You") return "offer";
  return "customer";
};

const substitutePreviewVars = (
  text: string,
  person: MessagingRecipient,
  promoCode: string,
  senderConfig: MessagingSenderConfig | null,
): string => {
  if (!text) return "";
  const fullName = person.name || "there";
  const firstName = fullName.split(/\s+/)[0] || fullName;
  const map: Record<string, string> = {
    customer_name: fullName,
    first_name: firstName,
    recipient_name: fullName,
    lister_name: fullName,
    designer_name: fullName,
    promo_code: promoCode && promoCode !== "No promotion" ? promoCode : "",
    support_whatsapp: senderConfig?.whatsappNumber || "+91 93401 39300",
    brand_name: senderConfig?.fromName || "House of Kaira",
  };
  let out = text;
  for (const [k, v] of Object.entries(map)) {
    out = out.split(`{{${k}}}`).join(v);
  }
  return out;
};

const buildDefaultTemplateBody = (
  msg: Message | undefined,
  promoCode: string,
): { subject: string; body: string } => {
  if (!msg) {
    return {
      subject: "Message from House of Kaira",
      body: "Hi {{customer_name}},\n\nSending you a quick note from House of Kaira.\n\nWarm regards,\n{{brand_name}}",
    };
  }
  const firstWording =
    Array.isArray(msg.wordings) && msg.wordings.length > 0
      ? msg.wordings[0]
      : null;
  const subject =
    (firstWording?.subject && firstWording.subject.trim()) ||
    msg.subject ||
    msg.name;
  let body =
    (firstWording?.whatsapp && firstWording.whatsapp.trim()) ||
    (firstWording?.email && firstWording.email.trim()) ||
    "";

  if (!body) {
    const line = msg.subject ? `\n\n${msg.subject}` : "";
    const triggerNote = msg.trigger ? `\n(${msg.trigger})` : "";
    body = `Hi {{customer_name}},${line}${triggerNote}\n\nWarm regards,\n{{brand_name}}\nWhatsApp: {{support_whatsapp}}`;
  }

  if (promoCode && promoCode !== "No promotion" && !body.includes("{{promo_code}}")) {
    body += `\n\nSpecial code for you: ${promoCode}`;
  }

  return { subject, body };
};

export const SendTab: React.FC<SendTabProps> = ({
  messages: propMessages,
  selectedMessageId: propSelectedMessageId,
  onSelectMessage,
  onSentComplete,
  onOpenSetup,
  customers: propCustomers = [],
  listers: propListers = [],
  designers: propDesigners = [],
  orders: propOrders = [],
}) => {
  const allMessages =
    propMessages && propMessages.length > 0 ? propMessages : mockMessages;

  const [localMsgId, setLocalMsgId] = useState<string>(
    propSelectedMessageId || allMessages[0]?.id || "msg_1",
  );

  const selectedMessage = propSelectedMessageId || localMsgId;

  useEffect(() => {
    if (propSelectedMessageId) {
      setLocalMsgId(propSelectedMessageId);
    }
  }, [propSelectedMessageId]);

  const activeMessage = useMemo(
    () =>
      allMessages.find((m) => m.id === selectedMessage) || allMessages[0],
    [allMessages, selectedMessage],
  );

  const [audienceTab, setAudienceTab] = useState<Audience>(
    activeMessage?.audience || "Customer",
  );
  const [sendWhatsapp, setSendWhatsapp] = useState<boolean>(true);
  const [sendSms, setSendSms] = useState<boolean>(false);
  const [sendEmail, setSendEmail] = useState<boolean>(false);
  const [promoCode, setPromoCode] = useState<string>("No promotion");

  const [recipientsByAudience, setRecipientsByAudience] = useState<
    Record<Audience, MessagingRecipient[]>
  >({
    Customer: [],
    Lister: [],
    Designer: [],
    You: [],
  });
  const [manualRecipients, setManualRecipients] = useState<MessagingRecipient[]>(
    [],
  );
  const [promotions, setPromotions] = useState<MessagingPromotionOption[]>([]);
  const [senderConfig, setSenderConfig] =
    useState<MessagingSenderConfig | null>(null);
  const [loadingRecipients, setLoadingRecipients] = useState<boolean>(true);
  const retryTimerRef = React.useRef<number | null>(null);
  const hasRetriedRef = React.useRef<boolean>(false);

  const [selectedPeople, setSelectedPeople] = useState<string[]>([]);
  const [customSubject, setCustomSubject] = useState<string>("");
  const [customBody, setCustomBody] = useState<string>("");
  const [hasEditedText, setHasEditedText] = useState<boolean>(false);

  // Manual recipient inputs
  const [manualName, setManualName] = useState("");
  const [manualPhone, setManualPhone] = useState("");
  const [manualEmail, setManualEmail] = useState("");

  const [sending, setSending] = useState(false);
  const [dispatchResult, setDispatchResult] = useState<DispatchResponse | null>(
    null,
  );

  // Instant fallback mapped directly from already-loaded App state
  const fallbackFromProps = useMemo(() => {
    const orderCountMap = new Map<string, number>();
    const orderModeMap = new Map<string, string>();
    for (const o of propOrders) {
      const k = String(o?.customerId || o?.customerEmail || "").toLowerCase();
      if (!k) continue;
      orderCountMap.set(k, (orderCountMap.get(k) || 0) + 1);
      if (!orderModeMap.has(k)) {
        const modeRaw = String(o?.mode || "rental")
          .toLowerCase()
          .replace(/[\s_-]+/g, "");
        orderModeMap.set(k, modeRaw || "rental");
      }
    }

    const Customer: MessagingRecipient[] = propCustomers.map((c: any) => {
      const id = c.customerId || c.id || String(c._id || "");
      const email = String(c.email || "").trim();
      const phone = String(c.phone || "").trim();
      const totalOrders =
        Number(c.ordersCount) ||
        orderCountMap.get(id.toLowerCase()) ||
        orderCountMap.get(email.toLowerCase()) ||
        0;
      const orderMode =
        orderModeMap.get(id.toLowerCase()) ||
        orderModeMap.get(email.toLowerCase()) ||
        "rental";
      const contact = [phone, email].filter(Boolean).join(" · ") || "No contact on file";
      return {
        id,
        name: c.name || email || "Customer",
        email,
        phone,
        contact,
        summary: `Customer · ${totalOrders} order${totalOrders === 1 ? "" : "s"}${c.location ? ` · ${c.location}` : ""}`,
        audience: "Customer",
        available: true,
        marketingOptIn: Boolean(c.preferences?.marketingOptIn ?? true),
        whatsappNotifications: Boolean(c.preferences?.whatsappNotifications ?? Boolean(phone)),
        ordersCount: totalOrders,
        orderMode,
      };
    });

    const Lister: MessagingRecipient[] = propListers.map((l: any) => {
      const id = l.listerId || l.id || String(l._id || "");
      const email = String(l.email || "").trim();
      const phone = String(l.phone || "").trim();
      const contact = [phone, email].filter(Boolean).join(" · ") || "No contact on file";
      return {
        id,
        name: l.name || email || "Lister",
        email,
        phone,
        contact,
        summary: `Lister · ${l.status || "Verified"}${l.city || l.location ? ` · ${l.city || l.location}` : ""}`,
        audience: "Lister",
        available: true,
        marketingOptIn: true,
        whatsappNotifications: Boolean(phone),
        ordersCount: 0,
        orderMode: "rental",
      };
    });

    const Designer: MessagingRecipient[] = propDesigners.map((d: any) => {
      const id = d.designerId || d.slug || d.id || String(d._id || "");
      const terms = d.commercialTerms || {};
      const email = String(terms.contactEmail || "").trim();
      const phone = String(terms.contactPhone || "").trim();
      const contact = [phone, email].filter(Boolean).join(" · ") || "No contact on file";
      return {
        id,
        name: d.name || "Designer",
        email,
        phone,
        contact,
        summary: `Designer · ${d.type || "Partner"}${terms.accountManagerName ? ` · Mgr: ${terms.accountManagerName}` : ""}`,
        audience: "Designer",
        available: true,
        marketingOptIn: true,
        whatsappNotifications: Boolean(phone),
        ordersCount: 0,
        orderMode: "rental",
      };
    });

    return { Customer, Lister, Designer, You: [] as MessagingRecipient[] };
  }, [propCustomers, propListers, propDesigners, propOrders]);

  const effectiveRecipientsByAudience = useMemo<Record<Audience, MessagingRecipient[]>>(
    () => ({
      Customer:
        recipientsByAudience.Customer.length > 0
          ? recipientsByAudience.Customer
          : fallbackFromProps.Customer,
      Lister:
        recipientsByAudience.Lister.length > 0
          ? recipientsByAudience.Lister
          : fallbackFromProps.Lister,
      Designer:
        recipientsByAudience.Designer.length > 0
          ? recipientsByAudience.Designer
          : fallbackFromProps.Designer,
      You: recipientsByAudience.You,
    }),
    [recipientsByAudience, fallbackFromProps],
  );

  // Load real Customer / Lister / Designer / You recipients & active promos
  const loadRecipients = React.useCallback(async (fresh = false) => {
    setLoadingRecipients(true);
    try {
      const res = await messageService.getRecipients(fresh);
      const next = {
        Customer: res.Customer || [],
        Lister: res.Lister || [],
        Designer: res.Designer || [],
        You: res.You || [],
      };
      setRecipientsByAudience(next);
      setPromotions(res.promotions || []);
      setSenderConfig(res.senderConfig || null);

      const allEmpty =
        next.Customer.length === 0 &&
        next.Lister.length === 0 &&
        next.Designer.length === 0 &&
        next.You.length === 0;
      if (allEmpty && !fresh && !hasRetriedRef.current) {
        hasRetriedRef.current = true;
        retryTimerRef.current = window.setTimeout(() => {
          loadRecipients(true);
        }, 2500);
      }
    } catch (err) {
      console.error("Failed to fetch messaging recipients:", err);
      toast.error("Could not load recipients list");
    } finally {
      setLoadingRecipients(false);
    }
  }, []);

  useEffect(() => {
    loadRecipients(false);
    return () => {
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, [loadRecipients]);

  // Sync audience, channels, and default wording when message changes
  useEffect(() => {
    if (!activeMessage) return;
    setAudienceTab(activeMessage.audience || "Customer");
    setSelectedPeople([]);
    setDispatchResult(null);

    const hasWa = activeMessage.channels?.includes("whatsapp") ?? true;
    const hasEm = activeMessage.channels?.includes("email") ?? true;
    setSendWhatsapp(hasWa || !hasEm);
    setSendEmail(hasEm);

    const defaults = buildDefaultTemplateBody(activeMessage, promoCode);
    setCustomSubject(defaults.subject);
    setCustomBody(defaults.body);
    setHasEditedText(false);
  }, [activeMessage?.id]);

  // Append selected promo code if admin hasn't manually rewritten text
  useEffect(() => {
    if (!activeMessage || hasEditedText) return;
    const defaults = buildDefaultTemplateBody(activeMessage, promoCode);
    setCustomSubject(defaults.subject);
    setCustomBody(defaults.body);
  }, [promoCode]);

  const handleSelectMsg = (id: string) => {
    setLocalMsgId(id);
    onSelectMessage?.(id);
  };

  const messageOptions = useMemo(
    () =>
      allMessages.map((m) => ({
        id: m.id,
        name: m.name,
        group: getGroupForMessage(m),
        isOptional: m.class !== "Required",
        hasWording: m.status !== "Not written",
      })),
    [allMessages],
  );

  const visiblePeople = useMemo(() => {
    const dbPeople = effectiveRecipientsByAudience[audienceTab] || [];
    const scopedManual = manualRecipients.filter(
      (m) => m.audience === audienceTab,
    );
    return [...scopedManual, ...dbPeople];
  }, [effectiveRecipientsByAudience, manualRecipients, audienceTab]);

  const handleAudienceSwitch = (nextAudience: Audience) => {
    setAudienceTab(nextAudience);
    setSelectedPeople([]);
    setDispatchResult(null);
  };

  const handleTogglePerson = (id: string) => {
    setSelectedPeople((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  };

  const handleAddManualRecipient = () => {
    const trimmedName = manualName.trim();
    const trimmedPhone = manualPhone.trim();
    const trimmedEmail = manualEmail.trim();
    if (!trimmedName) {
      toast.error("Enter recipient name first");
      return;
    }
    if (!trimmedPhone && !trimmedEmail) {
      toast.error("Enter a mobile/WhatsApp number or email");
      return;
    }
    const id = `manual_${Date.now()}`;
    const contact = [trimmedPhone, trimmedEmail].filter(Boolean).join(" · ");
    const manualItem: MessagingRecipient = {
      id,
      name: trimmedName,
      phone: trimmedPhone,
      email: trimmedEmail,
      contact,
      summary: `${audienceTab} · Manual · ${contact}`,
      audience: audienceTab,
      available: true,
      isManual: true,
    };
    setManualRecipients((prev) => [manualItem, ...prev]);
    setSelectedPeople((prev) => [id, ...prev]);
    setManualName("");
    setManualPhone("");
    setManualEmail("");
    toast.success(`Added ${trimmedName}`);
  };

  const handleQuickList = (listLabel: string) => {
    const lower = listLabel.toLowerCase();
    let matched: MessagingRecipient[] = [];
    if (lower.includes("everyone") || lower.includes("all")) {
      matched = visiblePeople.filter((p) => p.available);
    } else if (lower.includes("whatsapp") || lower.includes("saved")) {
      matched = visiblePeople.filter((p) => Boolean(p.phone));
    } else if (lower.includes("email")) {
      matched = visiblePeople.filter((p) => Boolean(p.email));
    } else if (lower.includes("live") || lower.includes("order") || lower.includes("yes")) {
      matched = visiblePeople.filter(
        (p) => p.available && ((p.ordersCount || 0) > 0 || p.marketingOptIn),
      );
      if (matched.length === 0) {
        matched = visiblePeople.filter((p) => p.available);
      }
    } else {
      matched = visiblePeople.filter((p) => p.available);
    }
    setSelectedPeople(matched.map((p) => p.id));
    toast.success(`Selected ${matched.length} recipient${matched.length === 1 ? "" : "s"}`);
  };

  const handleClear = () => {
    setSelectedPeople([]);
  };

  const selectedPeopleData = useMemo(
    () => visiblePeople.filter((p) => selectedPeople.includes(p.id)),
    [visiblePeople, selectedPeople],
  );

  const handleDispatchNow = async () => {
    const channels: Array<"whatsapp" | "sms" | "email"> = [];
    if (sendWhatsapp) channels.push("whatsapp");
    if (sendSms) channels.push("sms");
    if (sendEmail) channels.push("email");

    if (channels.length === 0) {
      toast.error("Choose WhatsApp, SMS, or Email");
      return;
    }
    if (selectedPeopleData.length === 0) {
      toast.error("Select at least one recipient first");
      return;
    }
    if (!customBody.trim()) {
      toast.error("Message text cannot be empty");
      return;
    }

    setSending(true);
    try {
      const result = await messageService.dispatchMessages({
        messageId: activeMessage?.id || "",
        messageName: activeMessage?.name || "Message",
        wordingName: activeMessage?.wordings?.[0]?.name || "Default",
        audience: audienceTab,
        channels,
        subject: customSubject.trim() || activeMessage?.name || "House of Kaira",
        emailBody: customBody,
        whatsappBody: customBody,
        promoCode: promoCode === "No promotion" ? "" : promoCode,
        attachments: activeMessage?.travelsWith || [],
        recipients: selectedPeopleData.map((p) => ({
          id: p.id,
          name: p.name,
          email: p.email,
          phone: p.phone,
        })),
      });

      setDispatchResult(result);
      onSentComplete?.(activeMessage?.id || "", selectedPeopleData.length);

      // For a single direct WhatsApp send (when Meta Cloud API isn't configured), open wa.me immediately
      const directWaLinks = result.results
        .map((r) => r.channels.whatsapp)
        .filter(
          (w): w is NonNullable<typeof w> =>
            Boolean(w?.whatsappUrl && w.provider === "whatsapp-direct"),
        );

      if (directWaLinks.length === 1 && directWaLinks[0].whatsappUrl) {
        window.open(directWaLinks[0].whatsappUrl, "_blank", "noopener,noreferrer");
      }

      if (
        result.summary.deliveredCount > 0 &&
        result.summary.failedOrHeldCount === 0
      ) {
        toast.success(
          `Processed ${selectedPeopleData.length} recipient${selectedPeopleData.length === 1 ? "" : "s"} cleanly!`,
        );
      } else if (
        (sendEmail && !result.summary.emailConfigured) ||
        (sendSms && !result.summary.smsConfigured)
      ) {
        toast(
          "Dispatched! Missing gateway credentials can be added in Messaging → Setup.",
        );
      } else {
        toast.success("Send completed — review channel statuses below");
      }
    } catch (err: any) {
      toast.error(err?.message || "Dispatch failed");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="msg-send-tab">
      <NoteBar heading="Choose the message, choose the people, read it back, send">
        Pick any message and target Customers, Listers, Designers, or Your Own
        Desk. Each recipient gets personalized wording on their mobile WhatsApp,
        SMS, and Email, and every attempt is recorded in Send Log.
      </NoteBar>

      <div className="msg-send-grid">
        <div className="msg-send-left">
          <Card header="1 - What to send">
            <FormField label="Message">
              <MessageSelect
                value={activeMessage?.id || ""}
                onChange={handleSelectMsg}
                options={messageOptions}
                hint={
                  activeMessage
                    ? `Default audience: ${activeMessage.audience} · ${activeMessage.class}`
                    : undefined
                }
              />
            </FormField>

            <FormField label="Attach a promotion">
              <select
                className="msg-select"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
              >
                <option value="No promotion">No promotion</option>
                {promotions.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.label}
                    {p.validUntil ? ` — until ${p.validUntil}` : ""}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Send on">
              <div className="msg-send-chips">
                <button
                  type="button"
                  className={`msg-chip msg-chip--wordgroup ${sendWhatsapp ? "msg-chip--selected" : ""}`}
                  onClick={() => setSendWhatsapp((v) => !v)}
                >
                  {sendWhatsapp ? "✓ " : ""}WhatsApp (Mobile)
                </button>
                <button
                  type="button"
                  className={`msg-chip msg-chip--wordgroup ${sendSms ? "msg-chip--selected" : ""}`}
                  onClick={() => setSendSms((v) => !v)}
                >
                  {sendSms ? "✓ " : ""}SMS (Mobile)
                </button>
                <button
                  type="button"
                  className={`msg-chip msg-chip--wordgroup ${sendEmail ? "msg-chip--selected" : ""}`}
                  onClick={() => setSendEmail((v) => !v)}
                >
                  {sendEmail ? "✓ " : ""}Email
                </button>
              </div>
            </FormField>

            <div className="msg-send-composer-box">
              {sendEmail && (
                <FormField label="Email Subject">
                  <input
                    type="text"
                    className="msg-send-manual-input"
                    style={{ width: "100%" }}
                    value={customSubject}
                    onChange={(e) => {
                      setHasEditedText(true);
                      setCustomSubject(e.target.value);
                    }}
                    placeholder="Subject line..."
                  />
                </FormField>
              )}
              <FormField label="Message Body (supports {{customer_name}}, {{promo_code}})">
                <textarea
                  className="msg-send-textarea"
                  value={customBody}
                  onChange={(e) => {
                    setHasEditedText(true);
                    setCustomBody(e.target.value);
                  }}
                  placeholder="Write message text..."
                />
              </FormField>
            </div>
          </Card>

          <Card
            header="2 - Who to send it to"
            headerRight={
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span>
                  {selectedPeopleData.length} chosen · {audienceTab}
                </span>
                <Button
                  variant="secondary"
                  size="small"
                  onClick={() => loadRecipients(true)}
                  disabled={loadingRecipients}
                >
                  {loadingRecipients ? "Loading..." : "↻ Refresh"}
                </Button>
              </div>
            }
          >
            <FormField label="Audience group">
              <div className="msg-send-audience-pills">
                {AUDIENCES.map((aud) => {
                  const audCount = (effectiveRecipientsByAudience[aud] || []).length;
                  const countDisplay = loadingRecipients && audCount === 0 ? "…" : audCount;
                  return (
                    <button
                      key={aud}
                      type="button"
                      className={`msg-chip msg-chip--wordgroup ${audienceTab === aud ? "msg-chip--selected" : ""}`}
                      onClick={() => handleAudienceSwitch(aud)}
                    >
                      {aud} ({countDisplay})
                    </button>
                  );
                })}
              </div>
            </FormField>

            <FormField label="Quick select">
              <QuickLists
                recordKind={getAudienceRecordKind(audienceTab)}
                onSelect={handleQuickList}
                onClear={handleClear}
              />
            </FormField>

            {loadingRecipients && visiblePeople.length === 0 ? (
              <div className="msg-send-people-empty">
                Loading {audienceTab.toLowerCase()} records...
              </div>
            ) : (
              <PeopleList
                people={visiblePeople}
                selectedIds={selectedPeople}
                onToggle={handleTogglePerson}
                searchPlaceholder={`Search ${audienceTab.toLowerCase()} by name, mobile, or email...`}
              />
            )}

            <div className="msg-send-manual-box">
              <input
                type="text"
                className="msg-send-manual-input"
                placeholder="Name (ad-hoc)"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
              />
              <input
                type="text"
                className="msg-send-manual-input"
                placeholder="WhatsApp (+91...)"
                value={manualPhone}
                onChange={(e) => setManualPhone(e.target.value)}
              />
              <input
                type="email"
                className="msg-send-manual-input"
                placeholder="Email"
                value={manualEmail}
                onChange={(e) => setManualEmail(e.target.value)}
              />
              <Button
                variant="secondary"
                size="small"
                onClick={handleAddManualRecipient}
              >
                + Add
              </Button>
            </div>
          </Card>
        </div>

        <div className="msg-send-right">
          <Card
            header="3 - Read it back & Send"
            headerSubtitle="Personalized per recipient before dispatch"
          >
            {selectedPeopleData.length === 0 ? (
              <div className="msg-send-readback-empty">
                Choose recipients on the left and their personalized WhatsApp &
                Email previews will appear here.
              </div>
            ) : (
              <>
                <div className="msg-send-readback-list">
                  {selectedPeopleData.map((person) => {
                    const personalizedSubject = substitutePreviewVars(
                      customSubject,
                      person,
                      promoCode,
                      senderConfig,
                    );
                    const personalizedBody = substitutePreviewVars(
                      customBody,
                      person,
                      promoCode,
                      senderConfig,
                    );
                    const missingPhone = (sendWhatsapp || sendSms) && !person.phone;
                    const missingEm = sendEmail && !person.email;
                    const status: "ready" | "standin" | "held" =
                      missingPhone && missingEm
                        ? "held"
                        : missingPhone || missingEm
                          ? "standin"
                          : "ready";

                    return (
                      <SendCardItem
                        key={person.id}
                        name={person.name}
                        contact={person.contact}
                        status={status}
                        wordingName={activeMessage?.wordings?.[0]?.name}
                        subject={sendEmail ? personalizedSubject : undefined}
                        body={personalizedBody}
                        attachments={activeMessage?.travelsWith || []}
                      />
                    );
                  })}
                </div>

                <div className="msg-send-actions-bar">
                  <div style={{ fontSize: "11px", color: "#786e65" }}>
                    Sending via{" "}
                    {[
                      sendWhatsapp ? "WhatsApp" : "",
                      sendSms ? "SMS" : "",
                      sendEmail ? "Email" : "",
                    ]
                      .filter(Boolean)
                      .join(" + ")}{" "}
                    to {selectedPeopleData.length}{" "}
                    {selectedPeopleData.length === 1 ? "person" : "people"}
                  </div>
                  <Button
                    variant="primary"
                    onClick={handleDispatchNow}
                    disabled={sending || (!sendWhatsapp && !sendSms && !sendEmail)}
                  >
                    {sending
                      ? "Sending..."
                      : `Send Now (${selectedPeopleData.length})`}
                  </Button>
                </div>
              </>
            )}

            {dispatchResult && (
              <div className="msg-send-results-box">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: "12px",
                    fontWeight: 700,
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <span>
                    Dispatch Summary · {dispatchResult.summary.deliveredCount}{" "}
                    delivered / {dispatchResult.summary.failedOrHeldCount}{" "}
                    held or failed
                  </span>
                  {((sendEmail && !dispatchResult.summary.emailConfigured) ||
                    (sendSms && !dispatchResult.summary.smsConfigured)) &&
                    onOpenSetup && (
                      <Button
                        variant="secondary"
                        size="small"
                        onClick={onOpenSetup}
                      >
                        Configure Gateways in Setup →
                      </Button>
                    )}
                </div>

                {dispatchResult.results.map((r) => {
                  const wa = r.channels.whatsapp;
                  const sm = r.channels.sms;
                  const em = r.channels.email;
                  return (
                    <div key={r.recipientId} className="msg-send-result-row">
                      <div>
                        <strong>{r.name}</strong>
                        <div style={{ fontSize: "10.5px", color: "#786e65" }}>
                          {wa && (
                            <span>
                              WhatsApp:{" "}
                              {wa.provider === "whatsapp-cloud-api"
                                ? wa.delivered
                                  ? "Sent via API"
                                  : wa.error
                                : wa.delivered
                                  ? "Ready to open"
                                  : wa.error}
                            </span>
                          )}
                          {wa && (sm || em) ? " · " : ""}
                          {sm && (
                            <span>
                              SMS:{" "}
                              {sm.delivered
                                ? `Sent via ${sm.provider.toUpperCase()}`
                                : sm.error}
                            </span>
                          )}
                          {sm && em ? " · " : ""}
                          {em && (
                            <span>
                              Email: {em.delivered ? "Delivered via SMTP" : em.error}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="msg-send-result-links">
                        {wa?.whatsappUrl && (
                          <a
                            href={wa.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="msg-send-action-link msg-send-action-link--wa"
                          >
                            Open WhatsApp ↗
                          </a>
                        )}
                        {sm && !sm.delivered && sm.smsUrl && r.phone && (
                          <a
                            href={sm.smsUrl}
                            className="msg-send-action-link"
                          >
                            Open SMS App ↗
                          </a>
                        )}
                        {em && !em.delivered && em.mailtoUrl && r.email && (
                          <a
                            href={em.mailtoUrl}
                            className="msg-send-action-link"
                          >
                            Open Mail App ↗
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
