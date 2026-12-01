// hooks/useMessages.ts
import { useState, useEffect, useCallback, useRef } from "react";
import { messageService } from "../services/messageService";
import { Message } from "../types/messaging.types";

interface UseMessagesOptions {
  search?: string;
  audience?: string;
  type?: string;
  status?: string;
}

export const useMessages = (options: UseMessagesOptions = {}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const fetchMessages = useCallback(
    async (opts?: { silent?: boolean }) => {
      const isSilent = opts?.silent ?? hasLoadedRef.current;
      if (!isSilent) {
        setLoading(true);
      }
      try {
        const data = await messageService.getMessages({
          search: options.search,
          audience: options.audience,
          type: options.type,
          status: options.status,
        });
        setMessages(data);
        setError(null);
        hasLoadedRef.current = true;
      } catch (err: any) {
        console.error("Error in useMessages:", err);
        setError(err.message || "Failed to load messages");
      } finally {
        if (!isSilent) {
          setLoading(false);
        }
      }
    },
    [options.search, options.audience, options.type, options.status],
  );

  useEffect(() => {
    fetchMessages({ silent: hasLoadedRef.current });
  }, [fetchMessages]);

  return {
    messages,
    setMessages,
    allMessages: messages,
    loading,
    error,
    refetch: fetchMessages,
  };
};
