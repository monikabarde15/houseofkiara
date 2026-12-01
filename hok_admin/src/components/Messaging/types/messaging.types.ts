// types/messaging.types.ts

export type MessageStatus =
  "Live" | "Paused" | "Not written" | "Delivered" | "Bounced";
export type Audience = "Customer" | "Lister" | "Designer" | "You";
export type MessageClass = "Required" | "Optional" | "Marketing";
export type Channel = "email" | "whatsapp" | "website";
export type PillStatus = "green" | "amber" | "grey" | "blue" | "terracotta";

export interface Message {
  id: string;
  name: string;
  wordingCount: number;
  isYours: boolean;
  trigger: string;
  subject: string;
  audience: Audience;
  class: MessageClass;
  channels: Channel[];
  status: MessageStatus;
  lastEdited: string;
  editor: string;
  sentCount?: number;
  notSendNote?: string;
  travelsWith?: string[];
  wordGroups?: string[];
  wordings?: Wording[];
}

export interface Wording {
  id: string;
  name: string;
  subject: string;
  previewLine: string;
  email: string;
  whatsapp: string;
}

export interface SendLog {
  id: string;
  when: string;
  messageId?: string;
  message: string;
  wording: string;
  who: string;
  contact: string;
  channel: string;
  outcome: "Delivered" | "Opened" | "Bounced" | "Held" | "Not sent";
  about: string;
  sentBy: string;
  error?: string;
  whatsappUrl?: string;
  provider?: string;
}

export interface MessagingRecipient {
  id: string;
  name: string;
  email: string;
  phone: string;
  contact: string;
  summary: string;
  audience: Audience;
  available: boolean;
  unavailableReason?: string;
  marketingOptIn?: boolean;
  whatsappNotifications?: boolean;
  ordersCount?: number;
  orderMode?: string;
  isManual?: boolean;
}

export interface MessagingPromotionOption {
  code: string;
  label: string;
  validUntil?: string;
}

export interface MessagingSenderConfig {
  fromName: string;
  fromAddress: string;
  replyTo: string;
  quietCopy: string;
  yourDesk: string;
  whatsappNumber: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  hasSmtpPass?: boolean;
  whatsappToken: string;
  hasWhatsappToken?: boolean;
  whatsappPhoneNumberId: string;
  smsProvider?: string;
  smsApiKey?: string;
  hasSmsApiKey?: boolean;
  smsSenderId?: string;
  smsTemplateId?: string;
  smsApiUrl?: string;
  smsAccountSid?: string;
  smsFromNumber?: string;
  emailConfigured: boolean;
  whatsappApiConfigured: boolean;
  smsConfigured?: boolean;
}

export interface MessagingRecipientsResponse {
  Customer: MessagingRecipient[];
  Lister: MessagingRecipient[];
  Designer: MessagingRecipient[];
  You: MessagingRecipient[];
  promotions: MessagingPromotionOption[];
  senderConfig: MessagingSenderConfig;
}

export interface ChannelDeliveryResult {
  delivered: boolean;
  outcome: "Delivered" | "Held" | "Bounced" | "Not sent";
  provider: string;
  needsConfig?: boolean;
  error?: string;
  whatsappUrl?: string;
  smsUrl?: string;
  mailtoUrl?: string;
  phone?: string;
  messageId?: string;
}

export interface DispatchRecipientResult {
  recipientId: string;
  name: string;
  email: string;
  phone: string;
  channels: {
    whatsapp?: ChannelDeliveryResult;
    sms?: ChannelDeliveryResult;
    email?: ChannelDeliveryResult;
  };
}

export interface DispatchResponse {
  results: DispatchRecipientResult[];
  logs: SendLog[];
  summary: {
    recipientCount: number;
    deliveredCount: number;
    whatsappReadyCount: number;
    failedOrHeldCount: number;
    emailConfigured: boolean;
    whatsappApiConfigured: boolean;
    smsConfigured?: boolean;
  };
}

export interface Document {
  id: string;
  name: string;
  kind: string;
  description: string;
  source: string;
  required: boolean;
  travelsWith: Array<{ message: string; condition: string }>;
}

export interface Variable {
  id: string;
  group: string;
  word: string;
  description: string;
  standIn: string;
  needed: boolean;
}

export interface StatTile {
  label: string;
  number: string | number;
  numberColor: "charcoal" | "sage" | "gold";
  caption: string;
  onClick?: () => void;
}

export interface Tab {
  id: string;
  label: string;
}
