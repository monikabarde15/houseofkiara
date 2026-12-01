// MessagingView.tsx (UPDATED)
import React, { useState } from "react";
import { MessagingHeader } from "./components/MessagingHeader";
import { StatTiles } from "./components/StatTiles";
import { TabBar } from "./components/TabBar";
import { MessagesTab } from "./tabs/MessagesTab";
import { EditorTab } from "./tabs/EditorTab";
import { SendTab } from "./tabs/SendTab";
import { SendLogTab } from "./tabs/SendLogTab";
import { SetupTab } from "./tabs/SetupTab"; // ✅ Changed from SettingsTab to SetupTab
import { mockMessages } from "./data/mockMessages";
import { Message } from "./types/messaging.types";
import "./MessagingView.css";
import "./styles/variables.css";

const TABS = [
  { id: "messages", label: "Messages" },
  { id: "editor", label: "Editor" },
  { id: "send", label: "Send" },
  { id: "sendlog", label: "Send Log" },
  { id: "setup", label: "Setup" }, // ✅ Changed from 'settings' to 'setup'
];

interface MessagingViewProps {
  activeTab?: string;
  setActiveTab?: (tab: string) => void;
  selectedMessageId?: string | null;
  setSelectedMessageId?: (id: string | null) => void;
  messages?: Message[];
  setMessages?: React.Dispatch<React.SetStateAction<Message[]>>;
  customers?: any[];
  listers?: any[];
  designers?: any[];
  orders?: any[];
}

export const MessagingView: React.FC<MessagingViewProps> = ({
  activeTab: propActiveTab,
  setActiveTab: propSetActiveTab,
  selectedMessageId: propSelectedMessageId,
  setSelectedMessageId: propSetSelectedMessageId,
  messages: propMessages,
  setMessages: propSetMessages,
  customers = [],
  listers = [],
  designers = [],
  orders = [],
}) => {
  const [localActiveTab, localSetActiveTab] = useState("messages");
  const [localSelectedMessageId, localSetSelectedMessageId] = useState<
    string | null
  >(null);
  const [localMessages, localSetMessages] = useState<Message[]>([]);

  const activeTab =
    propActiveTab !== undefined ? propActiveTab : localActiveTab;
  const setActiveTab =
    propSetActiveTab !== undefined ? propSetActiveTab : localSetActiveTab;
  const selectedMessageId =
    propSelectedMessageId !== undefined
      ? propSelectedMessageId
      : localSelectedMessageId;
  const setSelectedMessageId =
    propSetSelectedMessageId !== undefined
      ? propSetSelectedMessageId
      : localSetSelectedMessageId;
  const messages = propMessages !== undefined ? propMessages : localMessages;
  const setMessages =
    propSetMessages !== undefined ? propSetMessages : localSetMessages;

  // Calculate dynamic stats from real messages array
  const totalCount = messages.length;
  const liveCount = messages.filter((m) => m.status === "Live").length;
  const notWrittenCount = messages.filter(
    (m) => m.status === "Not written",
  ).length;
  const sentCountTotal = messages.reduce(
    (acc, m) => acc + (m.sentCount || 0),
    0,
  );

  const statTiles = [
    {
      label: "Messages",
      number: totalCount,
      numberColor: "charcoal" as const,
      caption: "to customers, listers and your own desk",
    },
    {
      label: "Live",
      number: liveCount,
      numberColor: "sage" as const,
      caption: "written and switched on",
    },
    {
      label: "Not Written Yet",
      number: notWrittenCount,
      numberColor: "gold" as const,
      caption: "every message has wording",
    },
    {
      label: "Sent",
      number: sentCountTotal,
      numberColor: "charcoal" as const,
      caption: `${sentCountTotal} total messages delivered`,
    },
  ];

  const handleOpenEditor = (messageId: string) => {
    setSelectedMessageId(messageId);
    setActiveTab("editor");
  };

  const handleBackToMessages = () => {
    setSelectedMessageId(null);
    setActiveTab("messages");
  };

  const handleMessageCreated = (newMsg: Message) => {
    setMessages((prev) => [
      newMsg,
      ...prev.filter((m) => m.id !== newMsg.id),
    ]);
    setSelectedMessageId(newMsg.id);
    setActiveTab("editor");
  };

  const handleMessageRemoved = (removedId: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== removedId));
    if (selectedMessageId === removedId) {
      setSelectedMessageId(null);
      setActiveTab("messages");
    }
  };

  const handleMessageUpdated = (updatedMsg: Message) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === updatedMsg.id ? { ...m, ...updatedMsg } : m)),
    );
  };

  const handleOpenSend = (messageId: string) => {
    setSelectedMessageId(messageId);
    setActiveTab("send");
  };

  const handleSentIncrement = (messageId: string, count: number) => {
    if (!messageId || !count) return;
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? { ...m, sentCount: (Number(m.sentCount) || 0) + count }
          : m,
      ),
    );
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case "messages":
        return (
          <MessagesTab
            messages={messages}
            setMessages={setMessages}
            onOpenEditor={handleOpenEditor}
            onNewMessageCreated={handleMessageCreated}
            onMessageRemoved={handleMessageRemoved}
            onSendMessage={handleOpenSend}
          />
        );
      case "editor": {
        const selectedMessage =
          messages.find((m) => m.id === selectedMessageId) || null;
        return (
          <EditorTab
            message={selectedMessage}
            onBack={handleBackToMessages}
            onSelectMessage={handleOpenEditor}
            onNewMessageCreated={handleMessageCreated}
            onMessageRemoved={handleMessageRemoved}
            onMessageUpdated={handleMessageUpdated}
            onSendMessage={handleOpenSend}
          />
        );
      }
      case "send":
        return (
          <SendTab
            messages={messages}
            selectedMessageId={selectedMessageId}
            onSelectMessage={setSelectedMessageId}
            onSentComplete={handleSentIncrement}
            onOpenSetup={() => setActiveTab("setup")}
            customers={customers}
            listers={listers}
            designers={designers}
            orders={orders}
          />
        );
      case "sendlog":
        return <SendLogTab />;
      case "setup": // ✅ Changed from 'settings' to 'setup'
        return <SetupTab />;
      default:
        return null;
    }
  };

  return (
    <div className="msg-view">
      <MessagingHeader />
      <StatTiles tiles={statTiles} />
      <TabBar tabs={TABS} activeTab={activeTab} onTabChange={setActiveTab} />
      <div className="msg-view-content">{renderTabContent()}</div>
    </div>
  );
};
