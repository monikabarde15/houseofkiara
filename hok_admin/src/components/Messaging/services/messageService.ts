// services/messageService.ts
import { apiRequest } from "../../../services/apiClient";
import {
  Message,
  Wording,
  SendLog,
  Audience,
  MessagingRecipientsResponse,
  MessagingSenderConfig,
  DispatchResponse,
} from "../types/messaging.types";
import { mockMessages } from "../data/mockMessages";

export interface MessageDetail extends Message {
  wordings: Wording[];
}

const MESSAGES_PATH = "/messages";

const applyClientFilters = (
  list: Message[],
  params?: {
    search?: string;
    audience?: string;
    type?: string;
    status?: string;
  },
): Message[] => {
  return list.filter((m) => {
    if (params?.search) {
      const q = params.search.toLowerCase();
      const matchName = (m.name || "").toLowerCase().includes(q);
      const matchSubj = (m.subject || "").toLowerCase().includes(q);
      const matchTrig = (m.trigger || "").toLowerCase().includes(q);
      if (!matchName && !matchSubj && !matchTrig) return false;
    }
    if (params?.audience && params.audience !== "Everyone") {
      if (m.audience !== params.audience) return false;
    }
    if (params?.type && params.type !== "Required and optional") {
      if (params.type === "Required" && m.class !== "Required") return false;
      if (params.type === "Marketing" && m.class !== "Marketing") return false;
    }
    if (params?.status && params.status !== "Any status") {
      if (m.status !== params.status) return false;
    }
    return true;
  });
};

const normalizeDbMessage = (m: any): Message => ({
  ...m,
  id: m.messageId || m.id || String(m._id || ""),
});

const mergeWithCanonicalMessages = (
  dbMessages: Message[],
  deletedIds: Set<string> = new Set(),
): Message[] => {
  const canonicalIds = new Set(mockMessages.map((m) => m.id));
  const dbMap = new Map<string, Message>();
  const customMessages: Message[] = [];

  for (const raw of dbMessages) {
    const msg = normalizeDbMessage(raw);
    if (!msg.id || (raw as any).isDeleted || deletedIds.has(msg.id)) continue;
    dbMap.set(msg.id, msg);
    if (!canonicalIds.has(msg.id)) {
      customMessages.push(msg);
    }
  }

  const overlaidCanonical = mockMessages
    .filter((canonical) => !deletedIds.has(canonical.id))
    .map((canonical) => dbMap.get(canonical.id) || canonical);

  return [...customMessages, ...overlaidCanonical];
};

const buildFallbackWordings = (msg: Message): Wording[] => {
  if (Array.isArray(msg.wordings) && msg.wordings.length > 0) {
    return msg.wordings;
  }
  return [
    {
      id: `w_${msg.id}`,
      name: "Default",
      subject: msg.subject || "",
      previewLine: "",
      email: (msg as any).emailBody || "",
      whatsapp: (msg as any).whatsappBody || "",
    },
  ];
};

export const messageService = {
  // Get all messages merged cleanly with canonical system templates (respecting deletedIds)
  getMessages: async (params?: {
    search?: string;
    audience?: string;
    type?: string;
    status?: string;
  }): Promise<Message[]> => {
    try {
      const res = await apiRequest<Message[]>(MESSAGES_PATH);
      const dbList = Array.isArray(res.data) ? res.data : [];
      const rawDeleted = (res as any).deletedIds;
      const deletedIds = new Set<string>(
        Array.isArray(rawDeleted) ? rawDeleted.map((id: any) => String(id)) : [],
      );
      const merged = mergeWithCanonicalMessages(dbList, deletedIds);
      return applyClientFilters(merged, params);
    } catch {
      return applyClientFilters(mockMessages, params);
    }
  },

  // Get single message detail by ID
  getMessage: async (id: string): Promise<MessageDetail> => {
    try {
      const res = await apiRequest<Message>(`${MESSAGES_PATH}/${id}`);
      if (res.data) {
        const norm = normalizeDbMessage(res.data);
        return {
          ...norm,
          wordings: buildFallbackWordings(norm),
        };
      }
    } catch {
      // fallback to canonical template if not yet persisted in DB
    }
    const local = mockMessages.find((m) => m.id === id);
    if (!local) throw new Error("Message not found");
    return {
      ...local,
      wordings: buildFallbackWordings(local),
    };
  },

  // Create a new message
  createMessage: async (data?: Partial<Message>): Promise<Message> => {
    const res = await apiRequest<Message>(MESSAGES_PATH, {
      method: "POST",
      body: JSON.stringify(data || {}),
    });
    if (!res.data) {
      throw new Error(res.message || "Failed to create message");
    }
    return normalizeDbMessage(res.data);
  },

  // Copy a message (uses sourceMessage directly when provided to avoid extra round-trip)
  copyMessage: async (
    id: string,
    sourceMessage?: Message,
  ): Promise<Message> => {
    const original =
      sourceMessage || (await messageService.getMessage(id));
    const copyData: Partial<Message> = {
      name: `${original.name} (copy)`,
      audience: original.audience,
      class: original.class,
      channels: original.channels,
      trigger: original.trigger,
      subject: original.subject,
      ...(Array.isArray(original.wordings) && original.wordings.length > 0
        ? { wordings: original.wordings }
        : {}),
    };
    return await messageService.createMessage(copyData);
  },

  // Update a message
  updateMessage: async (
    id: string,
    data: Partial<MessageDetail> & Partial<Message>,
  ): Promise<Message> => {
    const res = await apiRequest<Message>(`${MESSAGES_PATH}/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
    if (!res.data) {
      throw new Error(res.message || "Failed to update message");
    }
    return normalizeDbMessage(res.data);
  },

  // Delete a message
  deleteMessage: async (id: string): Promise<void> => {
    await apiRequest(`${MESSAGES_PATH}/${id}`, {
      method: "DELETE",
    });
  },

  // Get real recipients (Customers, Listers, Designers, Team/You) + active promotions
  // Automatically falls back to live /customers, /listers, /designers, /team-permissions/bootstrap, /promotions if needed
  getRecipients: async (fresh = false): Promise<MessagingRecipientsResponse> => {
    try {
      const suffix = fresh ? "?fresh=1" : "";
      const res = await apiRequest<MessagingRecipientsResponse>(
        `${MESSAGES_PATH}/recipients${suffix}`,
      );
      const data = res?.data;
      if (
        data &&
        ((data.Customer?.length || 0) > 0 ||
          (data.Lister?.length || 0) > 0 ||
          (data.Designer?.length || 0) > 0 ||
          (data.You?.length || 0) > 0)
      ) {
        return data;
      }
    } catch {
      // Fall back to existing live entity endpoints below
    }

    const [custRes, listerRes, designerRes, teamRes, promoRes, senderRes] =
      await Promise.allSettled([
        apiRequest<any[]>("/customers"),
        apiRequest<any[]>("/listers"),
        apiRequest<any[]>("/designers"),
        apiRequest<any>("/team-permissions/bootstrap"),
        apiRequest<any[]>("/promotions"),
        apiRequest<MessagingSenderConfig>(`${MESSAGES_PATH}/setup/sender`),
      ]);

    const customersRaw =
      custRes.status === "fulfilled" && Array.isArray(custRes.value?.data)
        ? custRes.value.data
        : [];
    const listersRaw =
      listerRes.status === "fulfilled" && Array.isArray(listerRes.value?.data)
        ? listerRes.value.data
        : [];
    const designersRaw =
      designerRes.status === "fulfilled" && Array.isArray(designerRes.value?.data)
        ? designerRes.value.data
        : [];
    const teamRaw =
      teamRes.status === "fulfilled" &&
      Array.isArray(teamRes.value?.data?.members)
        ? teamRes.value.data.members
        : [];
    const promosRaw =
      promoRes.status === "fulfilled" && Array.isArray(promoRes.value?.data)
        ? promoRes.value.data
        : [];
    const senderConfig =
      senderRes.status === "fulfilled" && senderRes.value?.data
        ? senderRes.value.data
        : {
            fromName: "House of Kaira",
            fromAddress: "hello@houseofkaira.com",
            replyTo: "support@houseofkaira.com",
            quietCopy: "",
            yourDesk: "",
            whatsappNumber: "+91 93401 39300",
            smtpHost: "smtp.gmail.com",
            smtpPort: 465,
            smtpSecure: true,
            smtpUser: "",
            smtpPass: "",
            whatsappToken: "",
            whatsappPhoneNumberId: "",
            smsProvider: "msg91",
            smsApiKey: "",
            smsSenderId: "HOKAIR",
            emailConfigured: false,
            whatsappApiConfigured: false,
            smsConfigured: false,
          };

    const Customer = customersRaw.map((c: any) => {
      const id = c.customerId || c.id || String(c._id || "");
      const email = String(c.email || "").trim();
      const phone = String(c.phone || "").trim();
      const contact = [phone, email].filter(Boolean).join(" · ") || "No contact on file";
      const totalOrders = Number(c.ordersCount) || 0;
      return {
        id,
        name: c.name || email || "Customer",
        email,
        phone,
        contact,
        summary: `Customer · ${totalOrders} order${totalOrders === 1 ? "" : "s"}${c.location ? ` · ${c.location}` : ""}`,
        audience: "Customer" as const,
        available: true,
        marketingOptIn: Boolean(c.preferences?.marketingOptIn ?? true),
        whatsappNotifications: Boolean(c.preferences?.whatsappNotifications ?? Boolean(phone)),
        ordersCount: totalOrders,
        orderMode: "rental",
      };
    });

    const Lister = listersRaw.map((l: any) => {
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
        audience: "Lister" as const,
        available: true,
        marketingOptIn: true,
        whatsappNotifications: Boolean(phone),
        ordersCount: 0,
        orderMode: "rental",
      };
    });

    const Designer = designersRaw.map((d: any) => {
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
        audience: "Designer" as const,
        available: true,
        marketingOptIn: true,
        whatsappNotifications: Boolean(phone),
        ordersCount: 0,
        orderMode: "rental",
      };
    });

    const You = teamRaw
      .filter((tm: any) => String(tm.status || "Active").toLowerCase() !== "left")
      .map((tm: any) => {
        const email = String(tm.workEmail || "").trim();
        const phone = String(tm.whatsappNumber || "").trim();
        const contact = [phone, email].filter(Boolean).join(" · ") || "Team desk";
        return {
          id: tm.personId || String(tm._id || email),
          name: tm.fullName || tm.shownOnRecordsAs || email || "Team Member",
          email,
          phone,
          contact,
          summary: `Team · ${tm.roleId || "Staff"} · ${tm.status || "Active"}`,
          audience: "You" as const,
          available: true,
          marketingOptIn: true,
          whatsappNotifications: Boolean(phone),
          ordersCount: 0,
          orderMode: "rental",
        };
      });

    const promotions = promosRaw
      .filter((p: any) => !p.status || p.status === "Active")
      .map((p: any) => ({
        code: p.code,
        label:
          p.type === "percent"
            ? `${p.code} — ${p.value}% off`
            : p.type === "flat"
              ? `${p.code} — ₹${p.value} off`
              : `${p.code} — Free delivery`,
        validUntil: p.validUntil || "",
      }));

    return {
      Customer,
      Lister,
      Designer,
      You,
      promotions,
      senderConfig,
    };
  },

  // Dispatch personalized WhatsApp, SMS & Email messages to recipients
  dispatchMessages: async (payload: {
    messageId?: string;
    messageName: string;
    wordingName?: string;
    audience: Audience;
    channels: Array<"whatsapp" | "sms" | "email">;
    subject?: string;
    emailBody?: string;
    whatsappBody?: string;
    promoCode?: string;
    attachments?: string[];
    recipients: Array<{
      id: string;
      name: string;
      email?: string;
      phone?: string;
      customSubject?: string;
      customEmailBody?: string;
      customWhatsappBody?: string;
    }>;
  }): Promise<DispatchResponse> => {
    const res = await apiRequest<DispatchResponse>(
      `${MESSAGES_PATH}/dispatch`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
    return res.data;
  },

  // Send a test Email and/or WhatsApp preview message
  sendTestMessage: async (payload: {
    messageId?: string;
    messageName: string;
    wordingName?: string;
    subject?: string;
    emailBody?: string;
    whatsappBody?: string;
    to?: string;
    phone?: string;
    channel?: "email" | "whatsapp" | "both";
  }): Promise<{ email?: any; whatsapp?: any }> => {
    const res = await apiRequest<{ email?: any; whatsapp?: any }>(
      `${MESSAGES_PATH}/send-test`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
    return res.data;
  },

  // Fetch persisted send logs
  getSendLogs: async (params?: {
    search?: string;
    channel?: string;
    outcome?: string;
  }): Promise<SendLog[]> => {
    const qs = new URLSearchParams();
    if (params?.search) qs.append("search", params.search);
    if (params?.channel) qs.append("channel", params.channel);
    if (params?.outcome) qs.append("outcome", params.outcome);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    const res = await apiRequest<SendLog[]>(`${MESSAGES_PATH}/logs${suffix}`);
    return Array.isArray(res.data) ? res.data : [];
  },

  // Persist a hand-sent log entry
  logManualSend: async (payload: {
    who: string;
    contact?: string;
    channel: string;
    about: string;
    message?: string;
  }): Promise<SendLog> => {
    const res = await apiRequest<SendLog>(`${MESSAGES_PATH}/logs/manual`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  // Fetch & save Messaging sender + SMTP + WhatsApp API config
  getSenderConfig: async (): Promise<MessagingSenderConfig> => {
    const res = await apiRequest<MessagingSenderConfig>(
      `${MESSAGES_PATH}/setup/sender`,
    );
    return res.data;
  },

  saveSenderConfig: async (
    payload: Partial<MessagingSenderConfig>,
  ): Promise<MessagingSenderConfig> => {
    const res = await apiRequest<MessagingSenderConfig>(
      `${MESSAGES_PATH}/setup/sender`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
    );
    return res.data;
  },
};
