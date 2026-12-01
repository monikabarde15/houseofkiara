// tabs/MessagesTab.tsx (UPDATED)
import React, { useState } from "react";
import toast from "react-hot-toast";
import { Card } from "../components/Card";
import { MessagesToolbar } from "../messages/MessagesToolbar";
import { MessagesTable } from "../messages/MessagesTable";
import { MessagesFooter } from "../messages/MessagesFooter";
import { ProblemBanner } from "../messages/ProblemBanner";
import { ConfirmModal } from "../modals/ConfirmModal";
import { ALERTS } from "../utils/alerts";
import { Message } from "../types/messaging.types";
import { useMessages } from "../hooks/useMessages";
import { useMessageActions } from "../hooks/useMessageActions";
import "./styles/MessagesTab.css";

interface MessagesTabProps {
  messages?: Message[];
  setMessages?: React.Dispatch<React.SetStateAction<Message[]>>;
  onOpenEditor: (messageId: string) => void;
  onNewMessageCreated?: (newMsg: Message) => void;
  onMessageRemoved?: (removedId: string) => void;
  onSendMessage?: (messageId: string) => void;
  onSelectMessage?: (id: string) => void;
}

export const MessagesTab: React.FC<MessagesTabProps> = ({
  setMessages: propSetMessages,
  onOpenEditor,
  onNewMessageCreated,
  onMessageRemoved,
  onSendMessage,
  onSelectMessage,
}) => {
  const [search, setSearch] = useState("");
  const [audience, setAudience] = useState("Everyone");
  const [type, setType] = useState("Required and optional");
  const [status, setStatus] = useState("Any status");
  const [pendingRemoveMsg, setPendingRemoveMsg] = useState<Message | null>(
    null,
  );
  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  const { messages, setMessages, loading } = useMessages({
    search,
    audience,
    type,
    status,
  });

  React.useEffect(() => {
    if (propSetMessages) {
      propSetMessages(messages);
    }
  }, [messages, propSetMessages]);

  const {
    creating,
    busyMessageId,
    createMessage,
    copyMessage,
    removeMessage,
  } = useMessageActions({
    onSuccess: () => {
      setAlertMessage(null);
    },
    onError: (error) => {
      setAlertMessage(error);
      toast.error(error);
    },
  });

  const handleNewMessage = async () => {
    if (creating) return;
    const newMsg = await createMessage();
    if (newMsg) {
      setMessages((prev) => [
        newMsg,
        ...prev.filter((m) => m.id !== newMsg.id),
      ]);
      toast.success("New message created");
      if (onNewMessageCreated) {
        onNewMessageCreated(newMsg);
      } else {
        if (onSelectMessage) {
          onSelectMessage(newMsg.id);
        }
        onOpenEditor(newMsg.id);
      }
    }
  };

  const handleCopyMessage = async (messageId: string) => {
    if (busyMessageId === messageId) return;
    const msg = messages.find((m) => m.id === messageId);
    if (!msg) return;
    const copied = await copyMessage(msg);
    if (copied) {
      setMessages((prev) => [
        copied,
        ...prev.filter((m) => m.id !== copied.id),
      ]);
      toast.success(`Copied "${msg.name}"`);
      if (onNewMessageCreated) {
        onNewMessageCreated(copied);
      } else {
        onOpenEditor(copied.id);
      }
    }
  };

  const handleRemoveMessage = (messageId: string) => {
    const msg = messages.find((m) => m.id === messageId);
    if (!msg) return;

    if (!msg.isYours) {
      setAlertMessage(ALERTS.REMOVE_BUILTIN_MESSAGE);
      toast.error(ALERTS.REMOVE_BUILTIN_MESSAGE);
      return;
    }

    setPendingRemoveMsg(msg);
  };

  const handleConfirmRemove = async () => {
    const target = pendingRemoveMsg;
    if (!target) return;

    const previousMessages = messages;
    setPendingRemoveMsg(null);
    setMessages((prev) => prev.filter((m) => m.id !== target.id));
    if (onMessageRemoved) {
      onMessageRemoved(target.id);
    }

    const success = await removeMessage(target);
    if (success) {
      toast.success(`Removed "${target.name}"`);
    } else {
      setMessages(previousMessages);
      if (propSetMessages) {
        propSetMessages(previousMessages);
      }
      toast.error(`Could not remove "${target.name}"`);
    }
  };

  const handleExport = () => {
    // Export CSV logic
    console.log("Exporting messages...");
  };

  // UPDATED: Problem banner with Setup reference
  const hasProblems = false;
  const problems = [
    // UPDATED: Now references Setup instead of Settings
    "Care Card has no file, so it would arrive empty. Upload it in Setup.",
  ];

  return (
    <div className="msg-messages-tab">
      {alertMessage && (
        <ProblemBanner>
          <strong>Alert</strong>
          <div>{alertMessage}</div>
          <button
            className="msg-alert-dismiss"
            onClick={() => setAlertMessage(null)}
          >
            ×
          </button>
        </ProblemBanner>
      )}

      {hasProblems && (
        <ProblemBanner>
          <strong>
            {problems.length} message{problems.length > 1 ? "s" : ""} would not
            send properly
          </strong>
          {problems.slice(0, 6).map((problem, i) => (
            <div key={i}>· {problem}</div>
          ))}
        </ProblemBanner>
      )}

      <Card>
        <MessagesToolbar
          search={search}
          onSearchChange={setSearch}
          audience={audience}
          onAudienceChange={setAudience}
          type={type}
          onTypeChange={setType}
          status={status}
          onStatusChange={setStatus}
          onExport={handleExport}
          onNewMessage={handleNewMessage}
          loading={loading || creating}
        />

        <MessagesTable
          messages={messages}
          onRowClick={onOpenEditor}
          onCopy={handleCopyMessage}
          onRemove={handleRemoveMessage}
          onSend={onSendMessage}
          busyMessageId={busyMessageId}
        />
        <MessagesFooter count={messages.length} total={messages.length} />
      </Card>

      <ConfirmModal
        isOpen={Boolean(pendingRemoveMsg)}
        message={
          pendingRemoveMsg
            ? pendingRemoveMsg.sentCount && pendingRemoveMsg.sentCount > 0
              ? `Remove "${pendingRemoveMsg.name}"? Past delivery history stays in Send Log, and this template will be removed from the list.`
              : `Remove "${pendingRemoveMsg.name}"? It has never been sent, so nothing is lost.`
            : ""
        }
        confirmLabel="Remove"
        cancelLabel="Cancel"
        onConfirm={handleConfirmRemove}
        onCancel={() => setPendingRemoveMsg(null)}
        isDestructive
      />
    </div>
  );
};
