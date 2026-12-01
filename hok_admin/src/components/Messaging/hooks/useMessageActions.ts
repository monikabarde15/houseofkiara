// hooks/useMessageActions.ts
import { useState, useCallback, useRef } from "react";
import { ALERTS } from "../utils/alerts";
import { Message } from "../types/messaging.types";
import { messageService } from "../services/messageService";

interface UseMessageActionsOptions {
  onSuccess?: () => void;
  onError?: (error: string) => void;
}

export const useMessageActions = (options: UseMessageActionsOptions = {}) => {
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busyMessageId, setBusyMessageId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const optionsRef = useRef(options);
  optionsRef.current = options;

  // Creating a new message via DB API
  const createMessage = useCallback(async () => {
    setCreating(true);
    setLoading(true);
    try {
      const newMessage = await messageService.createMessage();
      setError(null);
      optionsRef.current.onSuccess?.();
      return newMessage;
    } catch (err: any) {
      const msg = err.message || "Failed to create message";
      setError(msg);
      optionsRef.current.onError?.(msg);
      return null;
    } finally {
      setCreating(false);
      setLoading(false);
    }
  }, []);

  // Copying a message via DB API
  const copyMessage = useCallback(async (message: Message) => {
    setBusyMessageId(message.id);
    setLoading(true);
    try {
      const copiedMessage = await messageService.copyMessage(
        message.id,
        message,
      );
      setError(null);
      optionsRef.current.onSuccess?.();
      return copiedMessage;
    } catch (err: any) {
      const msg = err.message || "Failed to copy message";
      setError(msg);
      optionsRef.current.onError?.(msg);
      return null;
    } finally {
      setBusyMessageId(null);
      setLoading(false);
    }
  }, []);

  // Removing a message via DB API
  const removeMessage = useCallback(async (message: Message) => {
    if (!message.isYours) {
      optionsRef.current.onError?.(ALERTS.REMOVE_BUILTIN_MESSAGE);
      return false;
    }

    setBusyMessageId(message.id);
    setLoading(true);
    try {
      await messageService.deleteMessage(message.id);
      setError(null);
      optionsRef.current.onSuccess?.();
      return true;
    } catch (err: any) {
      const msg = err.message || "Failed to remove message";
      setError(msg);
      optionsRef.current.onError?.(msg);
      return false;
    } finally {
      setBusyMessageId(null);
      setLoading(false);
    }
  }, []);

  // Logging a message sent by hand
  const logHandSent = useCallback(
    async (data: { name: string; channel: string; about: string }) => {
      setLoading(true);
      try {
        if (!data.name || !data.channel || !data.about) {
          optionsRef.current.onError?.("All fields are required.");
          return null;
        }

        await new Promise((resolve) => setTimeout(resolve, 500));
        const logEntry = {
          id: `log_${Date.now()}`,
          when: new Date().toLocaleString(),
          message: "Hand-sent message",
          wording: "Default",
          who: data.name,
          contact: "—",
          channel: data.channel,
          outcome: "Delivered" as const,
          about: data.about,
          sentBy: "You",
        };
        optionsRef.current.onSuccess?.();
        return logEntry;
      } catch {
        const msg = "Failed to log hand-sent message";
        setError(msg);
        optionsRef.current.onError?.(msg);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Sending a test
  const sendTest = useCallback(
    async (wording: string, variables: string[]) => {
      setLoading(true);
      try {
        const unfilled = variables.filter((v) => !wording.includes(`{{${v}}}`));
        if (unfilled.length > 0) {
          const alertMsg = ALERTS.TEST_CANNOT_FILL(unfilled[0]);
          optionsRef.current.onError?.(alertMsg);
          return false;
        }

        await new Promise((resolve) => setTimeout(resolve, 1000));
        optionsRef.current.onSuccess?.();
        return true;
      } catch {
        const msg = "Failed to send test";
        setError(msg);
        optionsRef.current.onError?.(msg);
        return false;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return {
    loading,
    creating,
    busyMessageId,
    error,
    createMessage,
    copyMessage,
    removeMessage,
    logHandSent,
    sendTest,
  };
};
