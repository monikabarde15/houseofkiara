// tabs/EditorTab.tsx (UPDATED)
import React, { useState } from "react";
import toast from "react-hot-toast";
import { Button } from "../components/Button";
import { EditorHeader } from "../editor/EditorHeader";
import { EditorMessageCard } from "../editor/EditorMessageCard";
import { EditorWordingCard } from "../editor/EditorWordingCard";
import { useMessageActions } from "../hooks/useMessageActions";
import { messageService } from "../services/messageService";
import { ConfirmModal } from "../modals/ConfirmModal";
import { ProblemBanner } from "../messages/ProblemBanner";
import { ALERTS } from "../utils/alerts";
import { Message, Wording } from "../types/messaging.types";
import "./styles/EditorTab.css";

interface EditorTabProps {
  message: Message | null;
  onBack: () => void;
  onSelectMessage?: (id: string) => void;
  onNewMessageCreated?: (newMsg: Message) => void;
  onMessageRemoved?: (removedId: string) => void;
  onMessageUpdated?: (updatedMsg: Message) => void;
  onSendMessage?: (messageId: string) => void;
}

export const EditorTab: React.FC<EditorTabProps> = ({
  message,
  onBack,
  onSelectMessage,
  onNewMessageCreated,
  onMessageRemoved,
  onMessageUpdated,
  onSendMessage,
}) => {
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [showTestConfirm, setShowTestConfirm] = useState(false);
  const [showSendConfirm, setShowSendConfirm] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [wordingContent, setWordingContent] = useState("");

  const {
    loading,
    creating,
    busyMessageId,
    sendTest,
    createMessage,
    copyMessage,
    removeMessage,
  } = useMessageActions({
    onError: (error) => {
      setAlertMessage(error);
    },
  });

  const handleNewMessage = async () => {
    if (creating) return;
    const newMsg = await createMessage();
    if (newMsg) {
      toast.success("New message created");
      if (onNewMessageCreated) {
        onNewMessageCreated(newMsg);
      } else if (onSelectMessage) {
        onSelectMessage(newMsg.id);
      }
    }
  };

  const handleCopyCurrent = async () => {
    if (!message || busyMessageId === message.id) return;
    const copied = await copyMessage(message);
    if (copied) {
      toast.success(`Copied "${message.name}"`);
      if (onNewMessageCreated) {
        onNewMessageCreated(copied);
      } else if (onSelectMessage) {
        onSelectMessage(copied.id);
      }
    }
  };

  const handleRequestRemove = () => {
    if (!message) return;
    if (!message.isYours) {
      setAlertMessage(ALERTS.REMOVE_BUILTIN_MESSAGE);
      toast.error(ALERTS.REMOVE_BUILTIN_MESSAGE);
      return;
    }
    setShowRemoveConfirm(true);
  };

  const handleConfirmRemove = async () => {
    if (!message) return;
    setShowRemoveConfirm(false);
    const success = await removeMessage(message);
    if (success) {
      toast.success(`Removed "${message.name}"`);
      if (onMessageRemoved) {
        onMessageRemoved(message.id);
      } else {
        onBack();
      }
    }
  };

  const handleSaveDetails = async (updates: Partial<Message>) => {
    if (!message || saving) return;
    setSaving(true);
    try {
      const updated = await messageService.updateMessage(message.id, updates);
      onMessageUpdated?.(updated);
      setAlertMessage(null);
      toast.success("Message details saved");
    } catch (err: any) {
      const msg = err?.message || "Failed to save message details";
      setAlertMessage(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWordings = async (payload: {
    wordings: Wording[];
    channels: Array<"email" | "whatsapp" | "website">;
    subject: string;
    status: "Live";
  }) => {
    if (!message) return;
    const updated = await messageService.updateMessage(message.id, {
      wordings: payload.wordings,
      wordingCount: payload.wordings.length,
      channels: payload.channels,
      subject: payload.subject,
      status: payload.status,
    });
    onMessageUpdated?.(updated);
  };

  // K9 - Sending a test via real Email / WhatsApp preview
  const handleSendTest = () => {
    if (!wordingContent.trim()) {
      setAlertMessage("Write some wording first before sending a test.");
      return;
    }
    setShowTestConfirm(true);
  };

  const handleConfirmTest = async () => {
    if (!message) return;
    setShowTestConfirm(false);
    try {
      const parts = wordingContent.split("\n");
      const result = await messageService.sendTestMessage({
        messageId: message.id,
        messageName: message.name,
        subject: message.subject || `[Test] ${message.name}`,
        emailBody: parts[0] || wordingContent,
        whatsappBody: parts.slice(1).join("\n") || wordingContent,
        channel: "both",
      });
      if (result.email?.delivered) {
        toast.success("Test email sent!");
        setAlertMessage("Test sent successfully via SMTP email!");
      } else {
        const msg =
          result.email?.error ||
          "Email SMTP not configured — add Gmail/SMTP details in Messaging → Setup.";
        toast(msg);
        setAlertMessage(msg);
      }
    } catch (err: any) {
      const msg = err?.message || "Failed to send test";
      toast.error(msg);
      setAlertMessage(msg);
    }
  };

  // Send This To Someone - opens Send tab directly with this message selected
  const handleSendToSomeone = () => {
    if (message && onSendMessage) {
      onSendMessage(message.id);
    }
  };

  if (!message) {
    return (
      <div className="msg-editor-empty">
        <div className="msg-editor-empty-text">
          Pick a message from the list to change what it says.
        </div>
        <div className="msg-editor-empty-actions">
          <Button variant="secondary" size="small" onClick={onBack}>
            See all messages
          </Button>
          <Button
            variant="primary"
            size="small"
            onClick={handleNewMessage}
            disabled={loading || creating}
          >
            + New Message
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="msg-editor-tab">
      {alertMessage && (
        <ProblemBanner>
          <strong>
            {alertMessage.includes("Test sent") ? "Success" : "Alert"}
          </strong>
          <div>{alertMessage}</div>
          <button
            className="msg-alert-dismiss"
            onClick={() => setAlertMessage(null)}
          >
            ×
          </button>
        </ProblemBanner>
      )}

      <EditorMessageCard
        message={message}
        onBack={onBack}
        onRemove={handleRequestRemove}
        onCopy={handleCopyCurrent}
        onSend={onSendMessage ? () => onSendMessage(message.id) : undefined}
        onSaveDetails={handleSaveDetails}
        busy={busyMessageId === message.id || saving}
      />
      <EditorWordingCard
        message={message}
        messageRequired={message.class === "Required"}
        onSendTest={handleSendTest}
        onSendToSomeone={handleSendToSomeone}
        onWordingChange={setWordingContent}
        onSaveWordings={handleSaveWordings}
      />

      <ConfirmModal
        isOpen={showRemoveConfirm}
        message={
          message.sentCount && message.sentCount > 0
            ? `Remove "${message.name}"? Past delivery history stays in Send Log, and this template will be removed from the list.`
            : `Remove "${message.name}"? It has never been sent, so nothing is lost.`
        }
        confirmLabel="Remove"
        cancelLabel="Cancel"
        onConfirm={handleConfirmRemove}
        onCancel={() => setShowRemoveConfirm(false)}
        isDestructive
      />

      <ConfirmModal
        isOpen={showTestConfirm}
        message="Send test email to the test address? The wording will be filled in against real seed data."
        confirmLabel="Send Test"
        cancelLabel="Cancel"
        onConfirm={handleConfirmTest}
        onCancel={() => setShowTestConfirm(false)}
      />

      <ConfirmModal
        isOpen={showSendConfirm}
        message="Send this message to the selected recipients?"
        confirmLabel="Send"
        cancelLabel="Cancel"
        onConfirm={() => {
          setShowSendConfirm(false);
          setAlertMessage("Message sent successfully!");
          setTimeout(() => setAlertMessage(null), 3000);
        }}
        onCancel={() => setShowSendConfirm(false)}
      />
    </div>
  );
};
