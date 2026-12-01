import crypto from "crypto";
import { safeQuery } from "../db/postgresAdapter.js";

const MASKED_SECRET = "••••••••";
let tablesEnsured = false;
let nodemailerMod = null;

async function getNodemailer() {
  if (!nodemailerMod) {
    const imported = await import("nodemailer");
    nodemailerMod = imported.default || imported;
  }
  return nodemailerMod;
}

export async function ensureMessagingTables() {
  if (tablesEnsured) return;
  try {
    await safeQuery(`
      CREATE TABLE IF NOT EXISTS message_send_logs (
        _id VARCHAR(64) PRIMARY KEY,
        log_id VARCHAR(100) UNIQUE NOT NULL,
        message_id VARCHAR(255),
        channel VARCHAR(50),
        outcome VARCHAR(50),
        data JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await safeQuery(`
      CREATE TABLE IF NOT EXISTS messaging_sender_config (
        key VARCHAR(100) PRIMARY KEY,
        data JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    tablesEnsured = true;
  } catch (err) {
    console.warn("[Messaging] Table check note:", err?.message || err);
  }
}

export function normalizePhoneDigits(rawPhone) {
  const digitsOnly = String(rawPhone || "").replace(/[^0-9]/g, "");
  if (!digitsOnly) return "";
  if (digitsOnly.length === 10) {
    return `91${digitsOnly}`;
  }
  if (digitsOnly.length === 11 && digitsOnly.startsWith("0")) {
    return `91${digitsOnly.slice(1)}`;
  }
  return digitsOnly;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatTextAsHtml(text) {
  const safe = escapeHtml(text || "");
  return `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #2d2926; font-size: 14px; line-height: 1.65; white-space: pre-wrap;">${safe.replace(/\r?\n/g, "<br/>")}</div>`;
}

function getDefaultSenderConfig() {
  return {
    fromName: process.env.SMTP_FROM_NAME || "House of Kaira",
    fromAddress: process.env.SMTP_FROM || process.env.SMTP_USER || "hello@houseofkaira.com",
    replyTo: process.env.SMTP_REPLY_TO || "support@houseofkaira.com",
    quietCopy: process.env.SMTP_BCC || "",
    yourDesk: process.env.ADMIN_DESK_EMAIL || process.env.SMTP_USER || "",
    whatsappNumber: process.env.HOK_WHATSAPP_NUMBER || "+91 93401 39300",
    smtpHost: process.env.SMTP_HOST || "",
    smtpPort: Number(process.env.SMTP_PORT) || 465,
    smtpSecure:
      process.env.SMTP_SECURE !== undefined
        ? String(process.env.SMTP_SECURE).toLowerCase() === "true"
        : true,
    smtpUser: process.env.SMTP_USER || "",
    smtpPass: process.env.SMTP_PASS || "",
    resendApiKey: process.env.RESEND_API_KEY || "",
    whatsappToken: process.env.WHATSAPP_TOKEN || "",
    whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || "",
    smsProvider: process.env.SMS_PROVIDER || "msg91",
    smsApiKey: process.env.SMS_API_KEY || "",
    smsSenderId: process.env.SMS_SENDER_ID || "HOKAIR",
    smsTemplateId: process.env.SMS_TEMPLATE_ID || "",
    smsApiUrl: process.env.SMS_API_URL || "",
    smsAccountSid: process.env.TWILIO_ACCOUNT_SID || process.env.SMS_ACCOUNT_SID || "",
    smsFromNumber: process.env.TWILIO_FROM_NUMBER || process.env.SMS_FROM_NUMBER || "",
  };
}

export async function getSenderConfig({ maskSecrets = false } = {}) {
  const base = getDefaultSenderConfig();
  let stored = {};

  try {
    const res = await safeQuery(
      `SELECT data FROM messaging_sender_config WHERE key = $1 LIMIT 1`,
      ["default"],
    );
    if (res.rows && res.rows[0] && res.rows[0].data) {
      stored = res.rows[0].data;
    }
  } catch (err) {
    if (err?.code === "42P01") {
      await ensureMessagingTables();
    } else {
      console.warn("[Messaging] Could not load stored sender config:", err?.message || err);
    }
  }

  const merged = {
    ...base,
    ...stored,
  };

  // Preserve .env fallback if stored value is blank
  if (!merged.smtpUser && base.smtpUser) merged.smtpUser = base.smtpUser;
  if (!merged.smtpPass && base.smtpPass) merged.smtpPass = base.smtpPass;
  if (!merged.smtpHost && base.smtpHost) merged.smtpHost = base.smtpHost;
  if (!merged.whatsappToken && base.whatsappToken) merged.whatsappToken = base.whatsappToken;
  if (!merged.whatsappPhoneNumberId && base.whatsappPhoneNumberId) {
    merged.whatsappPhoneNumberId = base.whatsappPhoneNumberId;
  }
  if (!merged.smsApiKey && base.smsApiKey) merged.smsApiKey = base.smsApiKey;
  if (!merged.smsSenderId && base.smsSenderId) merged.smsSenderId = base.smsSenderId;
  if (!merged.smsTemplateId && base.smsTemplateId) merged.smsTemplateId = base.smsTemplateId;
  if (!merged.smsApiUrl && base.smsApiUrl) merged.smsApiUrl = base.smsApiUrl;
  if (!merged.smsAccountSid && base.smsAccountSid) merged.smsAccountSid = base.smsAccountSid;
  if (!merged.smsFromNumber && base.smsFromNumber) merged.smsFromNumber = base.smsFromNumber;

  const emailConfigured = Boolean(
    (merged.smtpUser && merged.smtpPass) || merged.resendApiKey,
  );
  const whatsappApiConfigured = Boolean(
    merged.whatsappToken && merged.whatsappPhoneNumberId,
  );
  const smsProvider = String(merged.smsProvider || "msg91").toLowerCase();
  const smsConfigured =
    smsProvider === "twilio"
      ? Boolean(merged.smsAccountSid && merged.smsApiKey && merged.smsFromNumber)
      : smsProvider === "custom"
        ? Boolean(merged.smsApiUrl && merged.smsApiKey)
        : Boolean(merged.smsApiKey);

  if (maskSecrets) {
    return {
      ...merged,
      smtpPass: merged.smtpPass ? MASKED_SECRET : "",
      hasSmtpPass: Boolean(merged.smtpPass),
      whatsappToken: merged.whatsappToken ? MASKED_SECRET : "",
      hasWhatsappToken: Boolean(merged.whatsappToken),
      smsApiKey: merged.smsApiKey ? MASKED_SECRET : "",
      hasSmsApiKey: Boolean(merged.smsApiKey),
      resendApiKey: undefined,
      emailConfigured,
      whatsappApiConfigured,
      smsConfigured,
    };
  }

  return {
    ...merged,
    emailConfigured,
    whatsappApiConfigured,
    smsConfigured,
  };
}

export async function saveSenderConfig(updates = {}) {
  await ensureMessagingTables();
  const current = await getSenderConfig({ maskSecrets: false });

  const next = {
    fromName:
      updates.fromName !== undefined ? String(updates.fromName).trim() : current.fromName,
    fromAddress:
      updates.fromAddress !== undefined
        ? String(updates.fromAddress).trim()
        : current.fromAddress,
    replyTo:
      updates.replyTo !== undefined ? String(updates.replyTo).trim() : current.replyTo,
    quietCopy:
      updates.quietCopy !== undefined ? String(updates.quietCopy).trim() : current.quietCopy,
    yourDesk:
      updates.yourDesk !== undefined ? String(updates.yourDesk).trim() : current.yourDesk,
    whatsappNumber:
      updates.whatsappNumber !== undefined
        ? String(updates.whatsappNumber).trim()
        : current.whatsappNumber,
    smtpHost:
      updates.smtpHost !== undefined ? String(updates.smtpHost).trim() : current.smtpHost,
    smtpPort:
      updates.smtpPort !== undefined && Number(updates.smtpPort) > 0
        ? Number(updates.smtpPort)
        : current.smtpPort || 465,
    smtpSecure:
      updates.smtpSecure !== undefined ? Boolean(updates.smtpSecure) : current.smtpSecure,
    smtpUser:
      updates.smtpUser !== undefined ? String(updates.smtpUser).trim() : current.smtpUser,
    smtpPass:
      updates.smtpPass && updates.smtpPass !== MASKED_SECRET
        ? String(updates.smtpPass)
        : updates.smtpPass === ""
          ? current.smtpPass
          : current.smtpPass,
    whatsappToken:
      updates.whatsappToken && updates.whatsappToken !== MASKED_SECRET
        ? String(updates.whatsappToken).trim()
        : updates.whatsappToken === ""
          ? current.whatsappToken
          : current.whatsappToken,
    whatsappPhoneNumberId:
      updates.whatsappPhoneNumberId !== undefined
        ? String(updates.whatsappPhoneNumberId).trim()
        : current.whatsappPhoneNumberId,
    smsProvider:
      updates.smsProvider !== undefined
        ? String(updates.smsProvider).trim().toLowerCase() || "msg91"
        : current.smsProvider || "msg91",
    smsApiKey:
      updates.smsApiKey && updates.smsApiKey !== MASKED_SECRET
        ? String(updates.smsApiKey).trim()
        : current.smsApiKey,
    smsSenderId:
      updates.smsSenderId !== undefined
        ? String(updates.smsSenderId).trim()
        : current.smsSenderId,
    smsTemplateId:
      updates.smsTemplateId !== undefined
        ? String(updates.smsTemplateId).trim()
        : current.smsTemplateId,
    smsApiUrl:
      updates.smsApiUrl !== undefined
        ? String(updates.smsApiUrl).trim()
        : current.smsApiUrl,
    smsAccountSid:
      updates.smsAccountSid !== undefined
        ? String(updates.smsAccountSid).trim()
        : current.smsAccountSid,
    smsFromNumber:
      updates.smsFromNumber !== undefined
        ? String(updates.smsFromNumber).trim()
        : current.smsFromNumber,
  };

  await safeQuery(
    `INSERT INTO messaging_sender_config (key, data, created_at, updated_at)
     VALUES ($1, $2::jsonb, NOW(), NOW())
     ON CONFLICT (key) DO UPDATE SET data = $2::jsonb, updated_at = NOW()`,
    ["default", JSON.stringify(next)],
  );

  return await getSenderConfig({ maskSecrets: true });
}

export async function sendRealEmail({ to, subject, text, html, config: passedConfig }) {
  const recipientEmail = String(to || "").trim();
  const mailtoUrl = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject || "Message from House of Kaira")}&body=${encodeURIComponent(text || "")}`;

  if (!recipientEmail || !recipientEmail.includes("@")) {
    return {
      delivered: false,
      outcome: "Not sent",
      provider: "validation",
      needsConfig: false,
      error: "Recipient does not have a valid email address.",
      mailtoUrl,
    };
  }

  const config = passedConfig || (await getSenderConfig({ maskSecrets: false }));
  const mailHtml = html || formatTextAsHtml(text || "");

  // 1. Resend HTTP API if configured
  if (config.resendApiKey && !(config.smtpUser && config.smtpPass)) {
    try {
      const fromHeader = `${config.fromName || "House of Kaira"} <${config.fromAddress || "onboarding@resend.dev"}>`;
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromHeader,
          to: [recipientEmail],
          subject: subject || "House of Kaira",
          text: text || "",
          html: mailHtml,
          ...(config.replyTo ? { reply_to: config.replyTo } : {}),
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        return {
          delivered: false,
          outcome: "Bounced",
          provider: "resend",
          error: json?.message || `Resend failed (${response.status})`,
          mailtoUrl,
        };
      }
      return {
        delivered: true,
        outcome: "Delivered",
        provider: "resend",
        messageId: json?.id || "",
      };
    } catch (err) {
      return {
        delivered: false,
        outcome: "Bounced",
        provider: "resend",
        error: err?.message || "Email request failed",
        mailtoUrl,
      };
    }
  }

  // 2. Nodemailer SMTP if credentials configured
  if (config.smtpUser && config.smtpPass) {
    try {
      const nodemailer = await getNodemailer();
      const isGmail = config.smtpUser.toLowerCase().endsWith("@gmail.com");
      const host = config.smtpHost || (isGmail ? "smtp.gmail.com" : "smtp.gmail.com");
      const port = Number(config.smtpPort) || (config.smtpSecure === false ? 587 : 465);
      const secure = port === 465 ? true : Boolean(config.smtpSecure);

      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {
          user: config.smtpUser,
          pass: config.smtpPass,
        },
      });

      const fromAddress =
        config.fromAddress && config.fromAddress.includes("@")
          ? config.fromAddress
          : config.smtpUser;
      const info = await transporter.sendMail({
        from: `"${config.fromName || "House of Kaira"}" <${fromAddress}>`,
        to: recipientEmail,
        ...(config.replyTo ? { replyTo: config.replyTo } : {}),
        ...(config.quietCopy ? { bcc: config.quietCopy } : {}),
        subject: subject || "Message from House of Kaira",
        text: text || "",
        html: mailHtml,
      });

      return {
        delivered: true,
        outcome: "Delivered",
        provider: "smtp",
        messageId: info?.messageId || "",
      };
    } catch (err) {
      return {
        delivered: false,
        outcome: "Bounced",
        provider: "smtp",
        error: err?.message || "SMTP send failed",
        mailtoUrl,
      };
    }
  }

  return {
    delivered: false,
    outcome: "Held",
    provider: "unconfigured",
    needsConfig: true,
    error:
      "Email SMTP is not configured yet. Add Gmail/SMTP details in Messaging → Setup → Who messages come from (or in backend .env).",
    mailtoUrl,
  };
}

export async function sendRealWhatsApp({ phone, text, config: passedConfig }) {
  const digits = normalizePhoneDigits(phone);
  if (!digits || digits.length < 10) {
    return {
      delivered: false,
      outcome: "Not sent",
      provider: "validation",
      error: "Recipient does not have a valid mobile / WhatsApp number.",
    };
  }

  const whatsappUrl = `https://wa.me/${digits}?text=${encodeURIComponent(text || "")}`;
  const config = passedConfig || (await getSenderConfig({ maskSecrets: false }));

  if (config.whatsappToken && config.whatsappPhoneNumberId) {
    try {
      const response = await fetch(
        `https://graph.facebook.com/v20.0/${config.whatsappPhoneNumberId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.whatsappToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: digits,
            type: "text",
            text: {
              preview_url: false,
              body: text || "",
            },
          }),
        },
      );
      const json = await response.json().catch(() => ({}));
      if (!response.ok || json.error) {
        return {
          delivered: false,
          outcome: "Bounced",
          provider: "whatsapp-cloud-api",
          phone: digits,
          whatsappUrl,
          error:
            json?.error?.message ||
            `WhatsApp Cloud API error (${response.status})`,
        };
      }
      return {
        delivered: true,
        outcome: "Delivered",
        provider: "whatsapp-cloud-api",
        phone: digits,
        whatsappUrl,
        messageId: json?.messages?.[0]?.id || "",
      };
    } catch (err) {
      return {
        delivered: false,
        outcome: "Bounced",
        provider: "whatsapp-cloud-api",
        phone: digits,
        whatsappUrl,
        error: err?.message || "WhatsApp Cloud API request failed",
      };
    }
  }

  return {
    delivered: true,
    outcome: "Delivered",
    provider: "whatsapp-direct",
    phone: digits,
    whatsappUrl,
  };
}

export async function sendRealSMS({ phone, text, config: passedConfig }) {
  const digits = normalizePhoneDigits(phone);
  const local10 = digits.slice(-10);
  const smsUrl = digits ? `sms:+${digits}?body=${encodeURIComponent(text || "")}` : "";

  if (!digits || digits.length < 10) {
    return {
      delivered: false,
      outcome: "Not sent",
      provider: "validation",
      error: "Recipient does not have a valid 10-digit mobile number.",
    };
  }

  const config = passedConfig || (await getSenderConfig({ maskSecrets: false }));
  const provider = String(config.smsProvider || "msg91").toLowerCase();

  if (!config.smsConfigured) {
    return {
      delivered: false,
      outcome: "Held",
      provider: "unconfigured",
      needsConfig: true,
      phone: digits,
      smsUrl,
      error:
        "SMS API is not configured yet. Add your SMS API key (MSG91 / Fast2SMS / Twilio / Custom) in Messaging → Setup or backend .env.",
    };
  }

  try {
    if (provider === "fast2sms") {
      const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: config.smsApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          route: "q",
          message: text || "",
          language: "english",
          flash: 0,
          numbers: local10,
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || json.return === false) {
        return {
          delivered: false,
          outcome: "Bounced",
          provider: "fast2sms",
          phone: digits,
          smsUrl,
          error:
            (Array.isArray(json?.message) ? json.message.join(", ") : json?.message) ||
            `Fast2SMS error (${response.status})`,
        };
      }
      return {
        delivered: true,
        outcome: "Delivered",
        provider: "fast2sms",
        phone: digits,
        messageId: json?.request_id || "",
      };
    }

    if (provider === "twilio") {
      const authHeader = Buffer.from(
        `${config.smsAccountSid}:${config.smsApiKey}`,
      ).toString("base64");
      const formBody = new URLSearchParams({
        To: `+${digits}`,
        From: config.smsFromNumber,
        Body: text || "",
      });
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${config.smsAccountSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${authHeader}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: formBody.toString(),
        },
      );
      const json = await response.json().catch(() => ({}));
      if (!response.ok || json.error_code) {
        return {
          delivered: false,
          outcome: "Bounced",
          provider: "twilio",
          phone: digits,
          smsUrl,
          error: json?.message || `Twilio error (${response.status})`,
        };
      }
      return {
        delivered: true,
        outcome: "Delivered",
        provider: "twilio",
        phone: digits,
        messageId: json?.sid || "",
      };
    }

    if (provider === "custom") {
      const response = await fetch(config.smsApiUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.smsApiKey}`,
          "x-api-key": config.smsApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to: `+${digits}`,
          mobile: digits,
          localMobile: local10,
          senderId: config.smsSenderId || "HOKAIR",
          templateId: config.smsTemplateId || undefined,
          message: text || "",
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || json.success === false) {
        return {
          delivered: false,
          outcome: "Bounced",
          provider: "custom-sms",
          phone: digits,
          smsUrl,
          error: json?.message || `Custom SMS API error (${response.status})`,
        };
      }
      return {
        delivered: true,
        outcome: "Delivered",
        provider: "custom-sms",
        phone: digits,
        messageId: json?.id || json?.messageId || "",
      };
    }

    // Default: MSG91 (Flow v5 if DLT template_id is given, else v2 sendsms)
    if (config.smsTemplateId) {
      const response = await fetch("https://control.msg91.com/api/v5/flow/", {
        method: "POST",
        headers: {
          authkey: config.smsApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          template_id: config.smsTemplateId,
          sender: config.smsSenderId || "HOKAIR",
          short_url: "0",
          recipients: [
            {
              mobiles: digits,
              message: text || "",
              var1: text || "",
            },
          ],
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || json.type === "error") {
        return {
          delivered: false,
          outcome: "Bounced",
          provider: "msg91",
          phone: digits,
          smsUrl,
          error: json?.message || `MSG91 error (${response.status})`,
        };
      }
      return {
        delivered: true,
        outcome: "Delivered",
        provider: "msg91",
        phone: digits,
        messageId: json?.request_id || "",
      };
    }

    const msg91V2 = await fetch("https://api.msg91.com/api/v2/sendsms", {
      method: "POST",
      headers: {
        authkey: config.smsApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: config.smsSenderId || "HOKAIR",
        route: "4",
        country: "91",
        sms: [
          {
            message: text || "",
            to: [local10],
          },
        ],
      }),
    });
    const v2Json = await msg91V2.json().catch(() => ({}));
    if (!msg91V2.ok || v2Json.type === "error") {
      return {
        delivered: false,
        outcome: "Bounced",
        provider: "msg91",
        phone: digits,
        smsUrl,
        error: v2Json?.message || `MSG91 error (${msg91V2.status})`,
      };
    }
    return {
      delivered: true,
      outcome: "Delivered",
      provider: "msg91",
      phone: digits,
      messageId: v2Json?.request_id || "",
    };
  } catch (err) {
    return {
      delivered: false,
      outcome: "Bounced",
      provider: provider || "sms",
      phone: digits,
      smsUrl,
      error: err?.message || "SMS API request failed",
    };
  }
}

function formatNowDisplay() {
  const now = new Date();
  const datePart = now.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = now.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${datePart}, ${timePart}`;
}

export async function insertSendLog(entry) {
  await ensureMessagingTables();
  const id = entry.id || `log_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const doc = {
    id,
    when: entry.when || formatNowDisplay(),
    messageId: entry.messageId || "",
    message: entry.message || "Message",
    wording: entry.wording || "Default",
    who: entry.who || "Recipient",
    contact: entry.contact || "—",
    channel: entry.channel || "WhatsApp",
    outcome: entry.outcome || "Delivered",
    about: entry.about || "",
    sentBy: entry.sentBy || "Admin",
    error: entry.error || "",
    whatsappUrl: entry.whatsappUrl || "",
    provider: entry.provider || "",
  };

  try {
    await safeQuery(
      `INSERT INTO message_send_logs (_id, log_id, message_id, channel, outcome, data, created_at, updated_at)
       VALUES ($1, $1, $2, $3, $4, $5::jsonb, NOW(), NOW())
       ON CONFLICT (_id) DO UPDATE SET data = $5::jsonb, updated_at = NOW()`,
      [id, doc.messageId, doc.channel, doc.outcome, JSON.stringify(doc)],
    );
  } catch (err) {
    console.warn("[Messaging] Failed to persist send log:", err?.message || err);
  }

  return doc;
}

export async function listSendLogs({ search, channel, outcome } = {}) {
  let rows = [];
  try {
    const res = await safeQuery(
      `SELECT data, created_at FROM message_send_logs ORDER BY created_at DESC LIMIT 300`,
    );
    rows = (res.rows || []).map((r) => ({
      ...(r.data || {}),
      createdAt: r.created_at,
    }));
  } catch (err) {
    if (err?.code === "42P01") {
      await ensureMessagingTables();
    } else {
      console.warn("[Messaging] Failed to list send logs:", err?.message || err);
    }
  }

  const q = String(search || "").trim().toLowerCase();
  return rows.filter((log) => {
    if (q) {
      const hay = `${log.who || ""} ${log.contact || ""} ${log.message || ""} ${log.about || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (channel && channel !== "All channels" && log.channel !== channel) {
      return false;
    }
    if (outcome && outcome !== "All outcomes" && log.outcome !== outcome) {
      return false;
    }
    return true;
  });
}
