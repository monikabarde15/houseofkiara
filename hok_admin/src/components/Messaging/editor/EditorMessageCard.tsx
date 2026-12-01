// editor/EditorMessageCard.tsx
import React, { useState, useEffect } from "react";
import { Card } from "../components/Card";
import { FormField, Input } from "../components/FormField";
import { Button } from "../components/Button";
import { Pill } from "../components/Pill";
import { LiveLink } from "../components/LiveLink";
import { Message } from "../types/messaging.types";
import "./styles/EditorMessageCard.css";

interface EditorMessageCardProps {
  message: Message;
  onBack: () => void;
  onRemove?: () => void;
  onCopy?: () => void;
  onSend?: () => void;
  onSaveDetails?: (updates: Partial<Message>) => void;
  busy?: boolean;
}

const TRAVELS_DOC_OPTIONS = [
  "Rental Agreement",
  "GST Invoice",
  "Cancellation Policy",
  "Care card, rental",
  "Care card, preloved",
];

const computeDefaultNotSendNote = (msg: Message): string => {
  if (typeof msg.notSendNote === "string" && msg.notSendNote.trim()) {
    return msg.notSendNote;
  }
  if (
    msg.class === "Required" &&
    (msg.name === "Verify Email" || msg.name === "Mobile OTP")
  ) {
    return "Always sends. The account cannot be used until this is acted on.";
  }
  if (msg.class === "Required") {
    return "Always sends.";
  }
  return "Sent by hand, so nothing fires on its own.";
};

const computeDefaultWordGroups = (msg: Message): string[] => {
  if (Array.isArray(msg.wordGroups) && msg.wordGroups.length > 0) {
    return msg.wordGroups;
  }
  if (
    msg.name === "Verify Email" ||
    msg.name === "Mobile OTP" ||
    msg.name === "Password Reset" ||
    msg.name === "Password Changed" ||
    msg.name === "Welcome" ||
    msg.name === "Deletion Requested" ||
    msg.name === "Deletion Completed" ||
    msg.name === "Consent Receipt"
  ) {
    return ["GLOBAL", "CUSTOMER", "AUTH"];
  }
  if (
    msg.name.includes("Order") ||
    msg.name.includes("Dispatched") ||
    msg.name.includes("Delivered")
  ) {
    return ["GLOBAL", "CUSTOMER", "ORDER", "ITEM"];
  }
  if (msg.name.includes("Deposit")) {
    return ["GLOBAL", "CUSTOMER", "DEPOSIT"];
  }
  if (msg.name.includes("Return") || msg.name.includes("Overdue")) {
    return ["GLOBAL", "CUSTOMER", "RENTAL"];
  }
  if (msg.audience === "Lister") {
    return ["GLOBAL", "LISTER", "PAYOUT"];
  }
  if (msg.audience === "Designer") {
    return ["GLOBAL", "ITEM", "ORDER"];
  }
  if (msg.audience === "You") {
    return ["GLOBAL", "INTERNAL"];
  }
  return ["GLOBAL", "CUSTOMER"];
};

export const EditorMessageCard: React.FC<EditorMessageCardProps> = ({
  message,
  onBack,
  onRemove,
  onCopy,
  onSend,
  onSaveDetails,
  busy = false,
}) => {
  const [name, setName] = useState(message.name);
  const [trigger, setTrigger] = useState(message.trigger);
  const [audience, setAudience] = useState(message.audience);
  const [msgClass, setMsgClass] = useState(message.class);
  const [notSendNote, setNotSendNote] = useState(() =>
    computeDefaultNotSendNote(message),
  );
  const [travelsWith, setTravelsWith] = useState<string[]>(() =>
    Array.isArray(message.travelsWith) ? message.travelsWith : [],
  );
  const [docToAdd, setDocToAdd] = useState("");
  const [wordGroups, setWordGroups] = useState<string[]>(() =>
    computeDefaultWordGroups(message),
  );

  useEffect(() => {
    setName(message.name);
    setTrigger(message.trigger);
    setAudience(message.audience);
    setMsgClass(message.class);
    setNotSendNote(computeDefaultNotSendNote(message));
    setTravelsWith(Array.isArray(message.travelsWith) ? message.travelsWith : []);
    setDocToAdd("");
    setWordGroups(computeDefaultWordGroups(message));
  }, [message]);

  const groupOptions = [
    "GLOBAL",
    "CUSTOMER",
    "ORDER",
    "ITEM",
    "RENTAL",
    "DEPOSIT",
    "SHIPPING",
    "CUSTOMFIT",
    "LISTER",
    "PAYOUT",
    "OFFER",
    "AUTH",
    "RECEIVABLE",
    "INTERNAL",
  ];

  const handleToggleGroup = (group: string) => {
    setWordGroups((prev) =>
      prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group],
    );
  };

  const handleAddTravelDoc = () => {
    if (!docToAdd) return;
    setTravelsWith((prev) =>
      prev.includes(docToAdd) ? prev : [...prev, docToAdd],
    );
    setDocToAdd("");
  };

  const handleRemoveTravelDoc = (docName: string) => {
    setTravelsWith((prev) => prev.filter((d) => d !== docName));
  };

  const savedNotSendNote = computeDefaultNotSendNote(message);
  const savedTravelsWith = Array.isArray(message.travelsWith)
    ? message.travelsWith
    : [];
  const savedWordGroups = computeDefaultWordGroups(message);

  const attachmentSummary =
    travelsWith.length > 0
      ? travelsWith.join(", ")
      : "Nothing travels with this message.";

  const hasDetailChanges =
    name !== message.name ||
    trigger !== message.trigger ||
    audience !== message.audience ||
    msgClass !== message.class ||
    notSendNote !== savedNotSendNote ||
    JSON.stringify(travelsWith) !== JSON.stringify(savedTravelsWith) ||
    JSON.stringify(wordGroups) !== JSON.stringify(savedWordGroups);

  return (
    <>
      <div className="msg-editor-topbar">
        <Button variant="secondary" size="small" onClick={onBack}>
          ← Back to Messages
        </Button>
      </div>

      <Card
        header="What this message is"
        headerRight={
          <>
            <Pill
              status={
                message.status === "Live"
                  ? "green"
                  : message.status === "Paused"
                    ? "amber"
                    : "grey"
              }
            >
              {message.status}
            </Pill>
            {onSend && (
              <Button
                variant="secondary"
                size="small"
                onClick={onSend}
                disabled={busy}
              >
                Send this →
              </Button>
            )}
            {onSaveDetails && (
              <Button
                variant="primary"
                size="small"
                onClick={() =>
                  onSaveDetails({
                    name: name.trim() || message.name,
                    trigger,
                    audience,
                    class: msgClass,
                    notSendNote,
                    travelsWith,
                    wordGroups,
                  })
                }
                disabled={!hasDetailChanges || busy}
              >
                Save details
              </Button>
            )}
            {onRemove && message.isYours && (
              <Button
                variant="secondary"
                size="small"
                onClick={onRemove}
                disabled={busy}
              >
                Remove
              </Button>
            )}
            {onCopy && (
              <Button
                variant="secondary"
                size="small"
                onClick={onCopy}
                disabled={busy}
              >
                Make a copy
              </Button>
            )}
          </>
        }
      >
        <div className="msg-editor-message-grid">
          <FormField
            label="Name"
            hint="What the team calls it. Change it freely."
            className="msg-editor-message-field"
          >
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FormField
            label="When it goes out"
            hint="Sent by hand. Someone picks it from a customer or lister record."
            className="msg-editor-message-field"
          >
            <Input
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
            />
          </FormField>
        </div>

        <div className="msg-editor-message-grid msg-editor-message-grid--3">
          <FormField label="Goes to" className="msg-editor-message-field">
            <select
              className="msg-select"
              value={audience}
              onChange={(e) => setAudience(e.target.value as any)}
            >
              <option value="Customer">Customer</option>
              <option value="Lister">Lister</option>
              <option value="Designer">Designer</option>
              <option value="You">You</option>
            </select>
          </FormField>

          <FormField
            label="Required or optional"
            hint="Required covers money, deposits, security and anything the law asks for. Those cannot be switched off."
            className="msg-editor-message-field"
          >
            <select
              className="msg-select"
              value={msgClass}
              onChange={(e) => setMsgClass(e.target.value as any)}
            >
              <option value="Required">Required, always sends</option>
              <option value="Optional">Optional, needs her consent</option>
              <option value="Marketing">Marketing, promotional</option>
            </select>
          </FormField>

          <FormField
            label="Attachment"
            hint="Set below, from the rules. Nothing is typed here."
            className="msg-editor-message-field"
          >
            <div className="msg-editor-attachment-preview">
              {attachmentSummary}
            </div>
          </FormField>
        </div>

        <FormField label="Note on when it does not send">
          <Input
            value={notSendNote}
            onChange={(e) => setNotSendNote(e.target.value)}
          />
        </FormField>

        <div className="msg-travels-section">
          <label className="msg-field-label">TRAVELS WITH THIS MESSAGE</label>
          <div className="msg-travels-dashed-box">
            {travelsWith.length === 0 ? (
              "Nothing. This message goes out on its own."
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {travelsWith.map((doc) => (
                  <span
                    key={doc}
                    className="msg-word-group-checkbox is-checked"
                    style={{ gap: "6px" }}
                  >
                    <span>{doc}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTravelDoc(doc)}
                      aria-label={`Remove ${doc}`}
                      style={{
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                        color: "inherit",
                        fontWeight: 700,
                        padding: 0,
                        lineHeight: 1,
                      }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="msg-field-help">
            Worked out from the rules in{" "}
            <LiveLink to="Setup → Documents" section="Setup">
              Setup → Documents
            </LiveLink>
            , read against this record and this wording. Cross one off to stop
            it going with this message. Tax documents cannot be crossed off.
          </div>
          <div className="msg-travels-add-row">
            <select
              className="msg-select msg-travels-select"
              value={docToAdd}
              onChange={(e) => setDocToAdd(e.target.value)}
            >
              <option value="">Also attach...</option>
              {TRAVELS_DOC_OPTIONS.filter(
                (doc) => !travelsWith.includes(doc),
              ).map((doc) => (
                <option key={doc} value={doc}>
                  {doc}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              size="small"
              onClick={handleAddTravelDoc}
              disabled={!docToAdd}
            >
              Add
            </Button>
          </div>
          <div className="msg-field-help">
            Chosen from the master, never typed, so the system knows what to
            attach. A document that does not exist yet is created in{" "}
            <LiveLink to="Setup → Documents" section="Setup">
              Setup → Documents
            </LiveLink>{" "}
            first.
          </div>
        </div>

        <div className="msg-word-groups-section">
          <label className="msg-field-label">
            WORD-GROUPS THIS MESSAGE MAY USE
          </label>
          <div className="msg-word-groups-grid">
            {groupOptions.map((group) => {
              const isChecked = wordGroups.includes(group);
              return (
                <label
                  key={group}
                  className={`msg-word-group-checkbox ${isChecked ? "is-checked" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => handleToggleGroup(group)}
                    style={{ display: "none" }}
                  />
                  <span className="msg-checkbox-box">
                    {isChecked ? "✓" : ""}
                  </span>
                  <span className="msg-checkbox-label">{group}</span>
                </label>
              );
            })}
          </div>
          <div className="msg-field-help">
            Tick a group and its words become available below. Untick one and
            any word from it has to come out of the wording first.
          </div>
        </div>
      </Card>
    </>
  );
};
