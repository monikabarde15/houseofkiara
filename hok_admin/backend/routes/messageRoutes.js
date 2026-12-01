import express from "express";
import Message from "../models/Message.js";
import Customer from "../models/Customer.js";
import Lister from "../models/Lister.js";
import Designer from "../models/Designer.js";
import Admin from "../models/Admin.js";
import TeamMember from "../models/TeamMember.js";
import Order from "../models/Order.js";
import PromoCode from "../models/PromoCode.js";
import { enforceSectionIfAdmin } from "../middleware/authMiddleware.js";
import {
  getSenderConfig,
  saveSenderConfig,
  sendRealEmail,
  sendRealWhatsApp,
  sendRealSMS,
  insertSendLog,
  listSendLogs,
  normalizePhoneDigits,
} from "../services/messagingDeliveryService.js";

const router = express.Router();
const isCanonicalMessageId = (id) => /^msg_\d{1,3}$/.test(String(id || ""));

function substituteTemplateVariables(text, { recipient, senderConfig, promoCode }) {
  if (!text) return "";
  const fullName = String(recipient?.name || "").trim() || "there";
  const firstName = fullName.split(/\s+/)[0] || fullName;

  const replacements = {
    customer_name: fullName,
    first_name: firstName,
    recipient_name: fullName,
    lister_name: fullName,
    designer_name: fullName,
    promo_code: promoCode && promoCode !== "No promotion" ? promoCode : "",
    support_whatsapp: senderConfig?.whatsappNumber || "+91 93401 39300",
    brand_name: senderConfig?.fromName || "House of Kaira",
  };

  let output = String(text);
  for (const [key, value] of Object.entries(replacements)) {
    output = output.split(`{{${key}}}`).join(value);
  }
  return output;
}

// ============================================================================
// GET /messages — All active messages + soft-deleted canonical IDs
// ============================================================================
router.get("/messages", enforceSectionIfAdmin("messaging", "View"), async (req, res) => {
  try {
    const { search, audience, type, status } = req.query;
    const allDocs = await Message.find({}).sort({ createdAt: -1 });

    const deletedIds = [];
    const activeDocs = [];
    for (const doc of allDocs) {
      const msgId = doc.messageId || doc.id || String(doc._id || "");
      if (doc.isDeleted) {
        if (msgId) deletedIds.push(msgId);
        continue;
      }
      activeDocs.push(doc);
    }

    const searchLower = search ? String(search).toLowerCase() : "";
    const filteredActiveRows = activeDocs.filter((doc) => {
      if (searchLower && !String(doc.name || "").toLowerCase().includes(searchLower)) {
        return false;
      }
      if (audience && audience !== "Everyone" && doc.audience !== audience) {
        return false;
      }
      if (type && type !== "Required and optional") {
        if (type === "Required" && doc.class !== "Required") return false;
        if (type === "Marketing" && doc.class !== "Marketing") return false;
      }
      if (status && status !== "Any status" && doc.status !== status) {
        return false;
      }
      return true;
    });

    res.json({ success: true, data: filteredActiveRows, deletedIds });
  } catch (error) {
    console.error("Get messages error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================================
// GET /messages/recipients — Live Customer, Lister, Designer, You & Promotions
// (Must stay ABOVE /messages/:id)
// ============================================================================
const safeLoad = async (label, fn, fallback) => {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[Messaging recipients] ${label} load failed:`, err?.message || err);
    return fallback;
  }
};

let recipientsCache = { data: null, timestamp: 0 };
const RECIPIENTS_CACHE_TTL_MS = 20000;

router.get("/messages/recipients", enforceSectionIfAdmin("messaging", "View"), async (req, res) => {
  try {
    const forceFresh = req.query.fresh === "1" || req.query.fresh === "true";
    if (
      !forceFresh &&
      recipientsCache.data &&
      Date.now() - recipientsCache.timestamp < RECIPIENTS_CACHE_TTL_MS
    ) {
      return res.json({ success: true, data: recipientsCache.data, cached: true });
    }

    const [customers, listers, designers, teamMembers, admins, orders, promos, senderConfig] =
      await Promise.all([
        safeLoad("customers", () => Customer.find({}).sort({ createdAt: -1 }), []),
        safeLoad("listers", () => Lister.find({}).sort({ createdAt: -1 }), []),
        safeLoad("designers", () => Designer.find({}).sort({ name: 1 }), []),
        safeLoad("teamMembers", () => TeamMember.find({}).sort({ fullName: 1 }), []),
        safeLoad("admins", () => Admin.find({}), []),
        safeLoad("orders", () => Order.find({}).sort({ createdAt: -1 }), []),
        safeLoad("promos", () => PromoCode.find({ status: "Active" }).sort({ createdAt: -1 }), []),
        safeLoad("senderConfig", () => getSenderConfig({ maskSecrets: true }), null),
      ]);

    const latestOrderModeByCustomer = new Map();
    const orderCountByCustomer = new Map();
    for (const o of orders) {
      const custKey = String(o.customerId || o.customerEmail || "").toLowerCase();
      if (!custKey) continue;
      orderCountByCustomer.set(custKey, (orderCountByCustomer.get(custKey) || 0) + 1);
      if (!latestOrderModeByCustomer.has(custKey)) {
        const modeRaw = String(o.mode || "rental").toLowerCase().replace(/[\s_-]+/g, "");
        latestOrderModeByCustomer.set(custKey, modeRaw || "rental");
      }
    }

    const mappedCustomers = customers.map((c) => {
      const id = c.customerId || String(c._id || "");
      const email = String(c.email || "").trim();
      const phone = String(c.phone || "").trim();
      const lookupId = id.toLowerCase();
      const lookupEmail = email.toLowerCase();
      const totalOrders =
        Number(c.ordersCount) ||
        orderCountByCustomer.get(lookupId) ||
        orderCountByCustomer.get(lookupEmail) ||
        0;
      const orderMode =
        latestOrderModeByCustomer.get(lookupId) ||
        latestOrderModeByCustomer.get(lookupEmail) ||
        "rental";
      const contactParts = [phone, email].filter(Boolean);

      return {
        id,
        name: c.name || email || "Customer",
        email,
        phone,
        contact: contactParts.join(" · ") || "No contact on file",
        summary: `Customer · ${totalOrders} order${totalOrders === 1 ? "" : "s"}${c.location ? ` · ${c.location}` : ""}`,
        audience: "Customer",
        available: true,
        marketingOptIn: Boolean(c.preferences?.marketingOptIn ?? c.preferences?.newsletter ?? true),
        whatsappNotifications: Boolean(c.preferences?.whatsappNotifications ?? Boolean(phone)),
        ordersCount: totalOrders,
        orderMode,
      };
    });

    const mappedListers = listers.map((l) => {
      const id = l.listerId || String(l._id || "");
      const email = String(l.email || "").trim();
      const phone = String(l.phone || "").trim();
      const contactParts = [phone, email].filter(Boolean);
      return {
        id,
        name: l.name || email || "Lister",
        email,
        phone,
        contact: contactParts.join(" · ") || "No contact on file",
        summary: `Lister · ${l.status || "Verified"}${l.city || l.location ? ` · ${l.city || l.location}` : ""}`,
        audience: "Lister",
        available: true,
        marketingOptIn: true,
        whatsappNotifications: Boolean(phone),
        ordersCount: 0,
        orderMode: "rental",
      };
    });

    const mappedDesigners = designers.map((d) => {
      const id = d.designerId || d.slug || String(d._id || "");
      const terms = d.commercialTerms || {};
      const email = String(terms.contactEmail || "").trim();
      const phone = String(terms.contactPhone || "").trim();
      const contactParts = [phone, email].filter(Boolean);
      const manager = terms.accountManagerName ? ` · Mgr: ${terms.accountManagerName}` : "";
      return {
        id,
        name: d.name || "Designer",
        email,
        phone,
        contact: contactParts.join(" · ") || "No contact on file",
        summary: `Designer · ${d.type || "Partner"}${manager}`,
        audience: "Designer",
        available: true,
        marketingOptIn: true,
        whatsappNotifications: Boolean(phone),
        ordersCount: 0,
        orderMode: "rental",
      };
    });

    const teamByEmail = new Map();
    const mappedTeam = [];
    for (const tm of teamMembers) {
      if (String(tm.status || "Active").toLowerCase() === "left") continue;
      const email = String(tm.workEmail || "").trim();
      const phone = String(tm.whatsappNumber || "").trim();
      const contactParts = [phone, email].filter(Boolean);
      if (email) teamByEmail.set(email.toLowerCase(), true);
      mappedTeam.push({
        id: tm.personId || String(tm._id || ""),
        name: tm.fullName || tm.shownOnRecordsAs || email || "Team Member",
        email,
        phone,
        contact: contactParts.join(" · ") || "Team desk",
        summary: `Team · ${tm.roleId || "Staff"} · ${tm.status || "Active"}`,
        audience: "You",
        available: true,
        marketingOptIn: true,
        whatsappNotifications: Boolean(phone),
        ordersCount: 0,
        orderMode: "rental",
      });
    }

    for (const a of admins) {
      const email = String(a.email || "").trim();
      if (!email || teamByEmail.has(email.toLowerCase())) continue;
      teamByEmail.set(email.toLowerCase(), true);
      mappedTeam.push({
        id: `adm_${String(a._id || email)}`,
        name: a.name || "Admin",
        email,
        phone: senderConfig?.whatsappNumber || "",
        contact: [senderConfig?.whatsappNumber, email].filter(Boolean).join(" · "),
        summary: `Admin Desk · ${a.roleId || "Founder"}`,
        audience: "You",
        available: true,
        marketingOptIn: true,
        whatsappNotifications: Boolean(senderConfig?.whatsappNumber),
        ordersCount: 0,
        orderMode: "rental",
      });
    }

    const deskEmails = String(senderConfig?.yourDesk || "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.includes("@"));
    for (const deskEmail of deskEmails) {
      if (teamByEmail.has(deskEmail.toLowerCase())) continue;
      mappedTeam.push({
        id: `desk_${deskEmail}`,
        name: "Operations Desk",
        email: deskEmail,
        phone: senderConfig?.whatsappNumber || "",
        contact: [senderConfig?.whatsappNumber, deskEmail].filter(Boolean).join(" · "),
        summary: "Configured Desk Inbox",
        audience: "You",
        available: true,
        marketingOptIn: true,
        whatsappNotifications: Boolean(senderConfig?.whatsappNumber),
        ordersCount: 0,
        orderMode: "rental",
      });
    }

    const mappedPromos = promos.map((p) => ({
      code: p.code,
      label:
        p.type === "percent"
          ? `${p.code} — ${p.value}% off`
          : p.type === "flat"
            ? `${p.code} — ₹${p.value} off`
            : `${p.code} — Free delivery`,
      validUntil: p.validUntil || "",
    }));

    const responsePayload = {
      Customer: mappedCustomers,
      Lister: mappedListers,
      Designer: mappedDesigners,
      You: mappedTeam,
      promotions: mappedPromos,
      senderConfig,
    };

    if (
      mappedCustomers.length > 0 ||
      mappedListers.length > 0 ||
      mappedDesigners.length > 0 ||
      mappedTeam.length > 0
    ) {
      recipientsCache = {
        data: responsePayload,
        timestamp: Date.now(),
      };
    }

    res.json({
      success: true,
      data: responsePayload,
    });
  } catch (error) {
    console.error("Get recipients error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================================
// GET / PUT /messages/setup/sender — Sender, SMTP Email & WhatsApp Cloud Config
// ============================================================================
router.get("/messages/setup/sender", enforceSectionIfAdmin("messaging", "View"), async (req, res) => {
  try {
    const config = await getSenderConfig({ maskSecrets: true });
    res.json({ success: true, data: config });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put("/messages/setup/sender", enforceSectionIfAdmin("messaging", "Edit"), async (req, res) => {
  try {
    const updated = await saveSenderConfig(req.body || {});
    res.json({ success: true, data: updated, message: "Sender settings saved" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================================
// GET /messages/logs & POST /messages/logs/manual — Persistent Send Log
// ============================================================================
router.get("/messages/logs", enforceSectionIfAdmin("messaging", "View"), async (req, res) => {
  try {
    const { search, channel, outcome } = req.query;
    const logs = await listSendLogs({ search, channel, outcome });
    res.json({ success: true, data: logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/messages/logs/manual", enforceSectionIfAdmin("messaging", "Edit"), async (req, res) => {
  try {
    const { who, name, contact, channel, about, message } = req.body || {};
    const personName = String(who || name || "").trim();
    const channelName = String(channel || "").trim();
    const aboutText = String(about || "").trim();
    if (!personName || !channelName || !aboutText) {
      return res.status(422).json({
        success: false,
        message: "Recipient name, channel, and details are required.",
      });
    }
    const created = await insertSendLog({
      message: message || "Hand-sent message",
      wording: "Manual",
      who: personName,
      contact: contact || "—",
      channel: channelName,
      outcome: "Delivered",
      about: aboutText,
      sentBy: req.admin?.name || "You",
      provider: "manual",
    });
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================================
// POST /messages/dispatch — Real WhatsApp + Email Multi-Recipient Dispatch
// ============================================================================
router.post("/messages/dispatch", enforceSectionIfAdmin("messaging", "Edit"), async (req, res) => {
  try {
    const {
      messageId = "",
      messageName = "Message",
      wordingName = "Default",
      audience = "Customer",
      channels = ["whatsapp"],
      subject = "",
      emailBody = "",
      whatsappBody = "",
      promoCode = "",
      attachments = [],
      recipients = [],
    } = req.body || {};

    const cleanChannels = Array.isArray(channels)
      ? channels
          .map((c) => String(c).toLowerCase())
          .filter((c) => c === "whatsapp" || c === "sms" || c === "email")
      : [];

    if (cleanChannels.length === 0) {
      return res.status(422).json({
        success: false,
        message: "Select at least one channel (WhatsApp, SMS, or Email).",
      });
    }

    if (!Array.isArray(recipients) || recipients.length === 0) {
      return res.status(422).json({
        success: false,
        message: "Select at least one recipient.",
      });
    }

    const senderConfig = await getSenderConfig({ maskSecrets: false });
    const sentBy = req.admin?.name || "Admin";
    const createdLogs = [];
    const results = [];
    let deliveredCount = 0;
    let failedOrHeldCount = 0;
    let whatsappReadyCount = 0;

    for (const recipient of recipients) {
      const rName = String(recipient?.name || "Recipient").trim();
      const rEmail = String(recipient?.email || "").trim();
      const rPhone = String(recipient?.phone || "").trim();

      const customWa = recipient?.customWhatsappBody;
      const customEm = recipient?.customEmailBody;
      const baseText = whatsappBody || emailBody || "";

      const personalizedSubject = substituteTemplateVariables(
        recipient?.customSubject || subject || messageName,
        { recipient, senderConfig, promoCode },
      );
      const personalizedWa = substituteTemplateVariables(
        customWa !== undefined ? customWa : whatsappBody || baseText,
        { recipient, senderConfig, promoCode },
      );
      const personalizedEmail = substituteTemplateVariables(
        customEm !== undefined ? customEm : emailBody || baseText,
        { recipient, senderConfig, promoCode },
      );

      const channelOutcomes = {};

      if (cleanChannels.includes("whatsapp")) {
        const waRes = await sendRealWhatsApp({
          phone: rPhone,
          text: personalizedWa,
          config: senderConfig,
        });
        channelOutcomes.whatsapp = waRes;
        if (waRes.delivered) {
          whatsappReadyCount += 1;
          deliveredCount += 1;
        } else {
          failedOrHeldCount += 1;
        }

        const logEntry = await insertSendLog({
          messageId,
          message: messageName,
          wording: wordingName,
          who: rName,
          contact: rPhone ? `+${normalizePhoneDigits(rPhone)}` : "No mobile",
          channel: "WhatsApp",
          outcome: waRes.outcome || (waRes.delivered ? "Delivered" : "Not sent"),
          about: `${audience}${promoCode && promoCode !== "No promotion" ? ` · Promo ${promoCode}` : ""}`,
          sentBy,
          error: waRes.error || "",
          whatsappUrl: waRes.whatsappUrl || "",
          provider: waRes.provider || "",
        });
        createdLogs.push(logEntry);
      }

      if (cleanChannels.includes("sms")) {
        const smsRes = await sendRealSMS({
          phone: rPhone,
          text: personalizedWa,
          config: senderConfig,
        });
        channelOutcomes.sms = smsRes;
        if (smsRes.delivered) {
          deliveredCount += 1;
        } else {
          failedOrHeldCount += 1;
        }

        const logEntry = await insertSendLog({
          messageId,
          message: messageName,
          wording: wordingName,
          who: rName,
          contact: rPhone ? `+${normalizePhoneDigits(rPhone)}` : "No mobile",
          channel: "SMS",
          outcome: smsRes.outcome || (smsRes.delivered ? "Delivered" : "Held"),
          about: `${audience}${promoCode && promoCode !== "No promotion" ? ` · Promo ${promoCode}` : ""}`,
          sentBy,
          error: smsRes.error || "",
          provider: smsRes.provider || "",
        });
        createdLogs.push(logEntry);
      }

      if (cleanChannels.includes("email")) {
        const emailRes = await sendRealEmail({
          to: rEmail,
          subject: personalizedSubject,
          text: personalizedEmail,
          config: senderConfig,
        });
        channelOutcomes.email = emailRes;
        if (emailRes.delivered) {
          deliveredCount += 1;
        } else {
          failedOrHeldCount += 1;
        }

        const logEntry = await insertSendLog({
          messageId,
          message: messageName,
          wording: wordingName,
          who: rName,
          contact: rEmail || "No email",
          channel: "Email",
          outcome: emailRes.outcome || (emailRes.delivered ? "Delivered" : "Held"),
          about: `${audience}${Array.isArray(attachments) && attachments.length > 0 ? ` · ${attachments.join(", ")}` : ""}`,
          sentBy,
          error: emailRes.error || "",
          provider: emailRes.provider || "",
        });
        createdLogs.push(logEntry);
      }

      // Best-effort Customer communicationLog audit entry
      if (audience === "Customer" && recipient?.id) {
        try {
          const customerDoc = await Customer.findOne({
            $or: [{ customerId: recipient.id }, { _id: recipient.id }],
          });
          if (customerDoc) {
            const existingLog = Array.isArray(customerDoc.communicationLog)
              ? customerDoc.communicationLog
              : [];
            existingLog.unshift({
              id: `comm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              message: `[${messageName}] Sent via ${cleanChannels.join(" & ")}`,
              channel: cleanChannels.includes("whatsapp")
                ? "WhatsApp"
                : cleanChannels.includes("sms")
                  ? "SMS"
                  : "Email",
              timestamp: new Date().toLocaleString("en-IN"),
            });
            await Customer.findOneAndUpdate(
              { $or: [{ customerId: recipient.id }, { _id: recipient.id }] },
              { $set: { communicationLog: existingLog.slice(0, 100) } },
            );
          }
        } catch {
          // Non-blocking audit update
        }
      }

      results.push({
        recipientId: recipient?.id || rName,
        name: rName,
        email: rEmail,
        phone: rPhone,
        channels: channelOutcomes,
      });
    }

    // Increment sentCount on persisted Message doc if found
    if (messageId) {
      try {
        const msgDoc = await Message.findOne({
          $or: [{ messageId }, { _id: messageId }],
        });
        if (msgDoc) {
          const prevCount = Number(msgDoc.sentCount) || 0;
          await Message.findOneAndUpdate(
            { $or: [{ messageId }, { _id: messageId }] },
            { $set: { sentCount: prevCount + recipients.length } },
          );
        }
      } catch {
        // Non-blocking counter update
      }
    }

    res.json({
      success: true,
      data: {
        results,
        logs: createdLogs,
        summary: {
          recipientCount: recipients.length,
          deliveredCount,
          whatsappReadyCount,
          failedOrHeldCount,
          emailConfigured: senderConfig.emailConfigured,
          whatsappApiConfigured: senderConfig.whatsappApiConfigured,
          smsConfigured: senderConfig.smsConfigured,
        },
      },
    });
  } catch (error) {
    console.error("Dispatch error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================================
// POST /messages/send-test — Real Test Email & WhatsApp Preview Link
// ============================================================================
router.post("/messages/send-test", enforceSectionIfAdmin("messaging", "Edit"), async (req, res) => {
  try {
    const {
      messageId = "",
      messageName = "Test Message",
      wordingName = "Default",
      subject = "",
      emailBody = "",
      whatsappBody = "",
      to = "",
      phone = "",
      channel = "email",
    } = req.body || {};

    const senderConfig = await getSenderConfig({ maskSecrets: false });
    const testEmail = String(to || senderConfig.yourDesk || senderConfig.fromAddress || "").trim();
    const testPhone = String(phone || senderConfig.whatsappNumber || "").trim();
    const sampleRecipient = {
      name: req.admin?.name || "Priya Sharma",
      email: testEmail,
      phone: testPhone,
    };

    const filledSubject = substituteTemplateVariables(subject || `[TEST] ${messageName}`, {
      recipient: sampleRecipient,
      senderConfig,
    });
    const filledEmail = substituteTemplateVariables(emailBody || whatsappBody, {
      recipient: sampleRecipient,
      senderConfig,
    });
    const filledWa = substituteTemplateVariables(whatsappBody || emailBody, {
      recipient: sampleRecipient,
      senderConfig,
    });

    const responseData = {
      email: null,
      whatsapp: null,
    };

    if (channel === "email" || channel === "both") {
      responseData.email = await sendRealEmail({
        to: testEmail,
        subject: filledSubject,
        text: filledEmail,
        config: senderConfig,
      });
      await insertSendLog({
        messageId,
        message: `${messageName} (Test)`,
        wording: wordingName,
        who: sampleRecipient.name,
        contact: testEmail || "Desk email",
        channel: "Email",
        outcome: responseData.email.delivered ? "Delivered" : responseData.email.outcome || "Held",
        about: "Test send",
        sentBy: req.admin?.name || "You",
        error: responseData.email.error || "",
        provider: responseData.email.provider || "",
      });
    }

    if (channel === "whatsapp" || channel === "both") {
      responseData.whatsapp = await sendRealWhatsApp({
        phone: testPhone,
        text: filledWa,
        config: senderConfig,
      });
    }

    res.json({ success: true, data: responseData });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================================
// GET /messages/:id — Single message by ID
// ============================================================================
router.get("/messages/:id", enforceSectionIfAdmin("messaging", "View"), async (req, res) => {
  try {
    const { id } = req.params;
    const message = await Message.findOne({
      $or: [{ messageId: id }, { _id: id }],
    });
    if (!message || message.isDeleted) {
      return res
        .status(404)
        .json({ success: false, message: "Message not found" });
    }
    res.json({ success: true, data: message });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================================
// POST /messages — Create new message
// ============================================================================
router.post("/messages", enforceSectionIfAdmin("messaging", "Edit"), async (req, res) => {
  try {
    const data = req.body || {};
    const suffix = Math.random().toString(36).slice(2, 6);
    const messageId = `msg_${Date.now()}_${suffix}`;
    const wordings =
      Array.isArray(data.wordings) && data.wordings.length > 0
        ? data.wordings
        : [
            {
              id: `w_${Date.now()}_${suffix}`,
              name: "Default",
              subject: data.subject || "",
              previewLine: "",
              email: "",
              whatsapp: "",
            },
          ];
    const newMsg = new Message({
      messageId,
      name: data.name || "New Message",
      wordingCount: wordings.length,
      isYours: true,
      trigger: data.trigger || "Sent by hand, so nothing fires on its own.",
      subject: data.subject || "",
      audience: data.audience || "Customer",
      class: data.class || "Required",
      channels: data.channels || ["email", "whatsapp"],
      status: data.status || "Not written",
      notSendNote: data.notSendNote || "",
      travelsWith: Array.isArray(data.travelsWith) ? data.travelsWith : [],
      wordGroups: Array.isArray(data.wordGroups) ? data.wordGroups : ["GLOBAL", "CUSTOMER"],
      lastEdited: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      editor: "You",
      wordings,
    });
    await newMsg.save();
    res.status(201).json({ success: true, data: newMsg });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================================
// PUT /messages/:id — Update message (or persist canonical template edit)
// ============================================================================
router.put("/messages/:id", enforceSectionIfAdmin("messaging", "Edit"), async (req, res) => {
  try {
    const { id } = req.params;
    const updates = { ...(req.body || {}) };
    delete updates.messageId;
    delete updates.id;
    updates.isDeleted = false;

    if (Array.isArray(updates.wordings)) {
      updates.wordingCount = updates.wordings.length;
    }
    updates.lastEdited = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    let message = await Message.findOneAndUpdate(
      { $or: [{ messageId: id }, { _id: id }] },
      { $set: updates },
      { new: true },
    );

    // If editing a canonical built-in message (msg_1..75) for the first time, persist it cleanly
    if (!message) {
      const created = new Message({
        messageId: id,
        name: updates.name || "Message",
        wordingCount: Array.isArray(updates.wordings) ? updates.wordings.length : 1,
        isYours: typeof updates.isYours === "boolean" ? updates.isYours : false,
        trigger: updates.trigger || "",
        subject: updates.subject || "",
        audience: updates.audience || "Customer",
        class: updates.class || "Required",
        channels:
          Array.isArray(updates.channels) && updates.channels.length > 0
            ? updates.channels
            : ["email", "whatsapp"],
        status: updates.status || "Live",
        notSendNote: updates.notSendNote || "",
        travelsWith: Array.isArray(updates.travelsWith) ? updates.travelsWith : [],
        wordGroups: Array.isArray(updates.wordGroups) ? updates.wordGroups : [],
        lastEdited: updates.lastEdited,
        editor: updates.editor || "You",
        sentCount: typeof updates.sentCount === "number" ? updates.sentCount : 0,
        wordings: Array.isArray(updates.wordings) ? updates.wordings : [],
      });
      await created.save();
      message = created;
    }

    res.json({ success: true, data: message });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================================
// DELETE /messages/:id — Hard-delete custom messages or tombstone canonical IDs
// ============================================================================
router.delete("/messages/:id", enforceSectionIfAdmin("messaging", "Edit"), async (req, res) => {
  try {
    const { id } = req.params;
    if (isCanonicalMessageId(id)) {
      const existing = await Message.findOneAndUpdate(
        { $or: [{ messageId: id }, { _id: id }] },
        { $set: { isDeleted: true } },
        { new: true },
      );
      if (!existing) {
        const tombstone = new Message({
          messageId: id,
          name: "Removed Message",
          isYours: true,
          isDeleted: true,
          status: "Paused",
        });
        await tombstone.save();
      }
    } else {
      await Message.deleteOne({ $or: [{ messageId: id }, { _id: id }] });
    }
    res.json({
      success: true,
      deletedId: id,
      message: "Message deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================================
// POST /messages/send — Legacy single delivery endpoint (now uses real providers)
// ============================================================================
router.post("/messages/send", enforceSectionIfAdmin("messaging", "Edit"), async (req, res) => {
  try {
    const { channel = "whatsapp", to, body, subject, who } = req.body || {};
    if (!to || !body) {
      return res
        .status(422)
        .json({ success: false, message: "Recipient and message are required" });
    }
    const senderConfig = await getSenderConfig({ maskSecrets: false });
    const chLower = String(channel).toLowerCase();
    const delivery =
      chLower === "email"
        ? await sendRealEmail({ to, subject: subject || "House of Kaira", text: body, config: senderConfig })
        : chLower === "sms"
          ? await sendRealSMS({ phone: to, text: body, config: senderConfig })
          : await sendRealWhatsApp({ phone: to, text: body, config: senderConfig });

    const logEntry = await insertSendLog({
      message: subject || "Direct Message",
      wording: "Direct",
      who: who || to,
      contact: to,
      channel: chLower === "email" ? "Email" : chLower === "sms" ? "SMS" : "WhatsApp",
      outcome: delivery.outcome || (delivery.delivered ? "Delivered" : "Held"),
      about: "Direct send",
      sentBy: req.admin?.name || "Admin",
      error: delivery.error || "",
      whatsappUrl: delivery.whatsappUrl || "",
      provider: delivery.provider || "",
    });

    res.status(201).json({ success: true, data: { ...delivery, log: logEntry } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
