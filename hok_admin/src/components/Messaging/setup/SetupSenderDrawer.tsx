// setup/SetupSenderDrawer.tsx (Persisted Sender, SMTP Email, WhatsApp Cloud & Mobile SMS API Config)
import React, { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { SetupDrawer } from "./SetupDrawer";
import { Button } from "../components/Button";
import { FormField, Input } from "../components/FormField";
import { LiveLink } from "../components/LiveLink";
import { messageService } from "../services/messageService";
import "./styles/SetupSenderDrawer.css";

export const SetupSenderDrawer: React.FC = () => {
  const [fromName, setFromName] = useState("House of Kaira");
  const [fromAddress, setFromAddress] = useState("hello@houseofkaira.com");
  const [replyTo, setReplyTo] = useState("support@houseofkaira.com");
  const [quietCopy, setQuietCopy] = useState("");
  const [yourDesk, setYourDesk] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("+91 93401 39300");

  // SMTP Email Config
  const [smtpHost, setSmtpHost] = useState("smtp.gmail.com");
  const [smtpPort, setSmtpPort] = useState("465");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [emailConfigured, setEmailConfigured] = useState(false);

  // Meta WhatsApp Cloud API Config (Optional — Direct WhatsApp works even without this)
  const [whatsappPhoneNumberId, setWhatsappPhoneNumberId] = useState("");
  const [whatsappToken, setWhatsappToken] = useState("");
  const [whatsappApiConfigured, setWhatsappApiConfigured] = useState(false);

  // Mobile SMS API Config (MSG91 / Fast2SMS / Twilio / Custom HTTP API)
  const [smsProvider, setSmsProvider] = useState("msg91");
  const [smsApiKey, setSmsApiKey] = useState("");
  const [smsSenderId, setSmsSenderId] = useState("HOKAIR");
  const [smsTemplateId, setSmsTemplateId] = useState("");
  const [smsApiUrl, setSmsApiUrl] = useState("");
  const [smsAccountSid, setSmsAccountSid] = useState("");
  const [smsFromNumber, setSmsFromNumber] = useState("");
  const [smsConfigured, setSmsConfigured] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    let active = true;
    messageService
      .getSenderConfig()
      .then((cfg) => {
        if (!active || !cfg) return;
        setFromName(cfg.fromName || "House of Kaira");
        setFromAddress(cfg.fromAddress || "hello@houseofkaira.com");
        setReplyTo(cfg.replyTo || "support@houseofkaira.com");
        setQuietCopy(cfg.quietCopy || "");
        setYourDesk(cfg.yourDesk || "");
        setWhatsappNumber(cfg.whatsappNumber || "+91 93401 39300");
        setSmtpHost(cfg.smtpHost || "smtp.gmail.com");
        setSmtpPort(String(cfg.smtpPort || 465));
        setSmtpUser(cfg.smtpUser || "");
        setSmtpPass(cfg.smtpPass || "");
        setEmailConfigured(Boolean(cfg.emailConfigured));
        setWhatsappPhoneNumberId(cfg.whatsappPhoneNumberId || "");
        setWhatsappToken(cfg.whatsappToken || "");
        setWhatsappApiConfigured(Boolean(cfg.whatsappApiConfigured));
        setSmsProvider(cfg.smsProvider || "msg91");
        setSmsApiKey(cfg.smsApiKey || "");
        setSmsSenderId(cfg.smsSenderId || "HOKAIR");
        setSmsTemplateId(cfg.smsTemplateId || "");
        setSmsApiUrl(cfg.smsApiUrl || "");
        setSmsAccountSid(cfg.smsAccountSid || "");
        setSmsFromNumber(cfg.smsFromNumber || "");
        setSmsConfigured(Boolean(cfg.smsConfigured));
      })
      .catch((err) => {
        console.warn("Could not load sender settings:", err);
      });
    return () => {
      active = false;
    };
  }, []);

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!fromAddress.includes("@")) {
      newErrors.fromAddress =
        "The from address is not an email address — it would fail at the gateway";
    }
    if (replyTo && !replyTo.includes("@")) {
      newErrors.replyTo = "The reply-to is given and is not an email address";
    }
    if (quietCopy && !quietCopy.includes("@")) {
      newErrors.quietCopy =
        "The quiet copy address is given and is not an email address";
    }
    if (yourDesk && !yourDesk.includes("@") && !yourDesk.includes(",")) {
      newErrors.yourDesk = "A desk address is not an email address";
    }
    if (!whatsappNumber.replace(/[^0-9]/g, "")) {
      newErrors.whatsappNumber =
        "The WhatsApp number contains no digits — it is quoted inside message wording";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate() || saving) return;
    setSaving(true);
    try {
      const portNum = Number(smtpPort) || 465;
      const updated = await messageService.saveSenderConfig({
        fromName: fromName.trim(),
        fromAddress: fromAddress.trim(),
        replyTo: replyTo.trim(),
        quietCopy: quietCopy.trim(),
        yourDesk: yourDesk.trim(),
        whatsappNumber: whatsappNumber.trim(),
        smtpHost: smtpHost.trim() || "smtp.gmail.com",
        smtpPort: portNum,
        smtpSecure: portNum === 465,
        smtpUser: smtpUser.trim(),
        smtpPass,
        whatsappPhoneNumberId: whatsappPhoneNumberId.trim(),
        whatsappToken,
        smsProvider,
        smsApiKey,
        smsSenderId: smsSenderId.trim() || "HOKAIR",
        smsTemplateId: smsTemplateId.trim(),
        smsApiUrl: smsApiUrl.trim(),
        smsAccountSid: smsAccountSid.trim(),
        smsFromNumber: smsFromNumber.trim(),
      });
      setEmailConfigured(Boolean(updated.emailConfigured));
      setWhatsappApiConfigured(Boolean(updated.whatsappApiConfigured));
      setSmsConfigured(Boolean(updated.smsConfigured));
      setSmtpPass(updated.smtpPass || "");
      setWhatsappToken(updated.whatsappToken || "");
      setSmsApiKey(updated.smsApiKey || "");
      setJustSaved(true);
      toast.success("Sender & delivery settings saved");
      setTimeout(() => setJustSaved(false), 2000);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save sender settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SetupDrawer
      title="Who messages come from"
      summary={
        <>
          {fromName} · Email: {emailConfigured ? "Connected" : "Needs SMTP"} ·
          WhatsApp: {whatsappApiConfigured ? "Cloud API" : "Direct Mobile"} ·
          SMS: {smsConfigured ? `Connected (${smsProvider.toUpperCase()})` : "Ready for API Key"}
        </>
      }
      defaultOpen={false}
      footer={
        <>
          <Button
            variant="primary"
            size="small"
            onClick={handleSave}
            saved={justSaved}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save"}
          </Button>
          <span className="msg-drawer-footer-hint">
            Saved in PostgreSQL and used for live Email, WhatsApp & Mobile SMS sends.
          </span>
        </>
      }
    >
      <div className="msg-sender-grid">
        <FormField label="From Name">
          <Input
            value={fromName}
            onChange={(e) => setFromName(e.target.value)}
          />
        </FormField>

        <FormField label="From Address">
          <Input
            value={fromAddress}
            onChange={(e) => setFromAddress(e.target.value)}
            className={errors.fromAddress ? "msg-input--error" : ""}
          />
          {errors.fromAddress && (
            <div className="msg-field-error">{errors.fromAddress}</div>
          )}
        </FormField>
      </div>

      <div className="msg-sender-grid">
        <FormField
          label="Reply-To"
          hint="A real inbox, not no-reply. Replies will matter."
        >
          <Input
            value={replyTo}
            onChange={(e) => setReplyTo(e.target.value)}
            className={errors.replyTo ? "msg-input--error" : ""}
          />
          {errors.replyTo && (
            <div className="msg-field-error">{errors.replyTo}</div>
          )}
        </FormField>

        <FormField label="Quiet Copy To (BCC)">
          <Input
            value={quietCopy}
            onChange={(e) => setQuietCopy(e.target.value)}
            placeholder="operations@houseofkaira.com"
            className={errors.quietCopy ? "msg-input--error" : ""}
          />
          {errors.quietCopy && (
            <div className="msg-field-error">{errors.quietCopy}</div>
          )}
        </FormField>
      </div>

      <FormField
        label="Your Desk"
        hint="Where team/test emails land. Comma separated."
      >
        <Input
          value={yourDesk}
          onChange={(e) => setYourDesk(e.target.value)}
          placeholder="founder@houseofkaira.com"
          className={errors.yourDesk ? "msg-input--error" : ""}
        />
        {errors.yourDesk && (
          <div className="msg-field-error">{errors.yourDesk}</div>
        )}
      </FormField>

      <FormField
        label="WhatsApp Number"
        hint={
          <>
            Quoted inside message wording as{" "}
            <code className="msg-inline-var">{"{{support_whatsapp}}"}</code>.
            Reads from{" "}
            <LiveLink to="Site Settings" section="Site Settings">
              Site Settings
            </LiveLink>
            .
          </>
        }
      >
        <Input
          value={whatsappNumber}
          onChange={(e) => setWhatsappNumber(e.target.value)}
          className={errors.whatsappNumber ? "msg-input--error" : ""}
        />
        {errors.whatsappNumber && (
          <div className="msg-field-error">{errors.whatsappNumber}</div>
        )}
      </FormField>

      <div className="msg-sender-section-box">
        <div className="msg-sender-section-head">
          <span className="msg-sender-section-title">
            Email Delivery Gateway (SMTP)
          </span>
          <span
            className={`msg-sender-status-pill ${emailConfigured ? "is-ok" : "is-warn"}`}
          >
            {emailConfigured ? "Connected" : "Not configured"}
          </span>
        </div>
        <div className="msg-sender-grid">
          <FormField label="SMTP Host" hint="e.g. smtp.gmail.com">
            <Input
              value={smtpHost}
              onChange={(e) => setSmtpHost(e.target.value)}
              placeholder="smtp.gmail.com"
            />
          </FormField>
          <FormField label="SMTP Port" hint="465 (SSL) or 587 (TLS)">
            <Input
              value={smtpPort}
              onChange={(e) => setSmtpPort(e.target.value)}
              placeholder="465"
            />
          </FormField>
          <FormField label="SMTP Email / Username">
            <Input
              value={smtpUser}
              onChange={(e) => setSmtpUser(e.target.value)}
              placeholder="your-gmail@gmail.com"
            />
          </FormField>
          <FormField
            label="SMTP App Password"
            hint="For Gmail, create a 16-char Google App Password"
          >
            <Input
              type="password"
              value={smtpPass}
              onChange={(e) => setSmtpPass(e.target.value)}
              placeholder="16-char app password"
            />
          </FormField>
        </div>
      </div>

      <div className="msg-sender-section-box">
        <div className="msg-sender-section-head">
          <span className="msg-sender-section-title">
            Mobile SMS API Gateway
          </span>
          <span
            className={`msg-sender-status-pill ${smsConfigured ? "is-ok" : "is-warn"}`}
          >
            {smsConfigured
              ? `Connected (${smsProvider.toUpperCase()})`
              : "Ready for API Key"}
          </span>
        </div>
        <div className="msg-sender-grid">
          <FormField
            label="SMS Provider"
            hint="Auto-sends immediately once key is added"
          >
            <select
              className="msg-select"
              value={smsProvider}
              onChange={(e) => setSmsProvider(e.target.value)}
            >
              <option value="msg91">MSG91 (India)</option>
              <option value="fast2sms">Fast2SMS (India)</option>
              <option value="twilio">Twilio (Global)</option>
              <option value="custom">Custom HTTP SMS API</option>
            </select>
          </FormField>
          <FormField label="Sender ID" hint="6-letter DLT header e.g. HOKAIR">
            <Input
              value={smsSenderId}
              onChange={(e) => setSmsSenderId(e.target.value)}
              placeholder="HOKAIR"
            />
          </FormField>
          <FormField
            label={smsProvider === "twilio" ? "Twilio Auth Token" : "SMS API Key"}
            hint="Paste key here or set SMS_API_KEY in backend .env"
          >
            <Input
              type="password"
              value={smsApiKey}
              onChange={(e) => setSmsApiKey(e.target.value)}
              placeholder="Enter SMS API Key / AuthKey"
            />
          </FormField>

          {smsProvider === "msg91" && (
            <FormField
              label="DLT Template / Flow ID"
              hint="Required for MSG91 v5 Flow (leave blank for v2)"
            >
              <Input
                value={smsTemplateId}
                onChange={(e) => setSmsTemplateId(e.target.value)}
                placeholder="MSG91 Flow / DLT Template ID"
              />
            </FormField>
          )}

          {smsProvider === "twilio" && (
            <>
              <FormField label="Twilio Account SID">
                <Input
                  value={smsAccountSid}
                  onChange={(e) => setSmsAccountSid(e.target.value)}
                  placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                />
              </FormField>
              <FormField label="Twilio From Number">
                <Input
                  value={smsFromNumber}
                  onChange={(e) => setSmsFromNumber(e.target.value)}
                  placeholder="+1..."
                />
              </FormField>
            </>
          )}

          {smsProvider === "custom" && (
            <FormField
              label="SMS Webhook POST URL"
              hint="Receives JSON { to, mobile, localMobile, senderId, message }"
            >
              <Input
                value={smsApiUrl}
                onChange={(e) => setSmsApiUrl(e.target.value)}
                placeholder="https://api.example.com/sms/send"
              />
            </FormField>
          )}
        </div>
      </div>

      <div className="msg-sender-section-box">
        <div className="msg-sender-section-head">
          <span className="msg-sender-section-title">
            WhatsApp Cloud API (Optional)
          </span>
          <span
            className={`msg-sender-status-pill ${whatsappApiConfigured ? "is-ok" : "is-warn"}`}
          >
            {whatsappApiConfigured
              ? "Cloud API Active"
              : "Direct WhatsApp Mode Active"}
          </span>
        </div>
        <div className="msg-sender-grid">
          <FormField
            label="Phone Number ID"
            hint="Leave blank to send directly via WhatsApp Web / Mobile"
          >
            <Input
              value={whatsappPhoneNumberId}
              onChange={(e) => setWhatsappPhoneNumberId(e.target.value)}
              placeholder="Meta Phone Number ID"
            />
          </FormField>
          <FormField label="Permanent Access Token">
            <Input
              type="password"
              value={whatsappToken}
              onChange={(e) => setWhatsappToken(e.target.value)}
              placeholder="Meta Graph API Token"
            />
          </FormField>
        </div>
      </div>
    </SetupDrawer>
  );
};
