// tabs/SendLogTab.tsx (Persisted PostgreSQL Send Log + Hand Log + CSV Export)
import React, { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { Card } from "../components/Card";
import { Toolbar, SearchField, FilterSelect } from "../components/Toolbar";
import { Button } from "../components/Button";
import { Pill } from "../components/Pill";
import { ProblemBanner } from "../messages/ProblemBanner";
import { messageService } from "../services/messageService";
import { SendLog } from "../types/messaging.types";
import "./styles/SendLogTab.css";

const OUTCOME_PILL_MAP = {
  Delivered: "blue" as const,
  Opened: "green" as const,
  Bounced: "terracotta" as const,
  Held: "amber" as const,
  "Not sent": "grey" as const,
};

export const SendLogTab: React.FC = () => {
  const [search, setSearch] = useState("");
  const [channel, setChannel] = useState("All channels");
  const [outcome, setOutcome] = useState("All outcomes");
  const [logs, setLogs] = useState<SendLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [savingHandLog, setSavingHandLog] = useState(false);

  const [showHandLogPrompt, setShowHandLogPrompt] = useState(false);
  const [handLogStep, setHandLogStep] = useState(0);
  const [handLogData, setHandLogData] = useState({
    name: "",
    channel: "WhatsApp",
    about: "",
  });
  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const data = await messageService.getSendLogs({
        search,
        channel,
        outcome,
      });
      setLogs(data);
    } catch (err: any) {
      console.error("Failed to fetch send logs:", err);
      toast.error(err?.message || "Could not load send logs");
    } finally {
      setLoadingLogs(false);
    }
  }, [search, channel, outcome]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // K8 - Logging a message sent by hand
  const handleLogHandSent = () => {
    setAlertMessage(null);
    setShowHandLogPrompt(true);
    setHandLogStep(0);
    setHandLogData({ name: "", channel: "WhatsApp", about: "" });
  };

  const handleHandLogNext = async () => {
    if (handLogStep === 0 && !handLogData.name.trim()) {
      setAlertMessage("Please enter a name.");
      return;
    }
    if (handLogStep === 0) {
      setAlertMessage(null);
      setHandLogStep(1);
      return;
    }
    if (handLogStep === 1 && !handLogData.channel.trim()) {
      setAlertMessage("Please enter a channel.");
      return;
    }
    if (handLogStep === 1) {
      setAlertMessage(null);
      setHandLogStep(2);
      return;
    }
    if (handLogStep === 2 && !handLogData.about.trim()) {
      setAlertMessage("Please enter what it was about.");
      return;
    }
    if (handLogStep === 2) {
      setSavingHandLog(true);
      try {
        const created = await messageService.logManualSend({
          who: handLogData.name.trim(),
          channel: handLogData.channel.trim(),
          about: handLogData.about.trim(),
          message: "Hand-sent message",
        });
        setLogs((prev) => [created, ...prev]);
        setShowHandLogPrompt(false);
        setHandLogStep(0);
        setHandLogData({ name: "", channel: "WhatsApp", about: "" });
        setAlertMessage(null);
        toast.success("Hand-sent message logged");
      } catch (err: any) {
        const msg = err?.message || "Failed to log message";
        setAlertMessage(msg);
        toast.error(msg);
      } finally {
        setSavingHandLog(false);
      }
    }
  };

  const handleHandLogCancel = () => {
    setShowHandLogPrompt(false);
    setHandLogStep(0);
    setHandLogData({ name: "", channel: "WhatsApp", about: "" });
    setAlertMessage(null);
  };

  const handleExportCsv = () => {
    if (logs.length === 0) {
      toast("No send log entries to export");
      return;
    }
    const headers = ["When", "Message", "Wording", "Who", "Contact", "Channel", "Outcome", "About", "Sent By"];
    const escapeCell = (val: string) =>
      `"${String(val || "").replace(/"/g, '""')}"`;
    const rows = logs.map((l) =>
      [
        l.when,
        l.message,
        l.wording,
        l.who,
        l.contact,
        l.channel,
        l.outcome,
        l.about,
        l.sentBy,
      ]
        .map(escapeCell)
        .join(","),
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hok-send-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Send log CSV exported");
  };

  const renderHandLogPrompt = () => {
    const steps = [
      {
        label: "Who did you speak to? Type their name.",
        field: "name" as const,
        placeholder: "Enter name",
      },
      {
        label:
          "Which channel? Type one of: WhatsApp, Instagram, In Person, Email",
        field: "channel" as const,
        placeholder: "WhatsApp",
      },
      {
        label:
          "What was it about? A short note, and an order number if there is one.",
        field: "about" as const,
        placeholder: "Enter details",
      },
    ];

    const step = steps[handLogStep];
    if (!step) return null;

    return (
      <div className="msg-handlog-prompt">
        <div className="msg-handlog-prompt-label">{step.label}</div>
        <input
          type="text"
          className="msg-handlog-prompt-input"
          placeholder={step.placeholder}
          value={handLogData[step.field]}
          onChange={(e) =>
            setHandLogData({ ...handLogData, [step.field]: e.target.value })
          }
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              handleHandLogNext();
            }
            if (e.key === "Escape") {
              handleHandLogCancel();
            }
          }}
          autoFocus
        />
        <div className="msg-handlog-prompt-actions">
          <Button
            variant="secondary"
            size="small"
            onClick={handleHandLogCancel}
            disabled={savingHandLog}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            size="small"
            onClick={handleHandLogNext}
            disabled={savingHandLog}
          >
            {handLogStep === 2 ? (savingHandLog ? "Saving..." : "Log") : "Next"}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="msg-sendlog-tab">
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

      {showHandLogPrompt && (
        <div className="msg-handlog-overlay">
          <div className="msg-handlog-panel">{renderHandLogPrompt()}</div>
        </div>
      )}

      <Card>
        <Toolbar>
          <SearchField
            placeholder="Search a name, message or order..."
            value={search}
            onChange={setSearch}
          />
          <FilterSelect
            options={[
              "All channels",
              "Email",
              "WhatsApp",
              "SMS",
              "Instagram",
              "In Person",
              "Website",
            ]}
            value={channel}
            onChange={setChannel}
          />
          <FilterSelect
            options={[
              "All outcomes",
              "Delivered",
              "Opened",
              "Bounced",
              "Held",
              "Not sent",
            ]}
            value={outcome}
            onChange={setOutcome}
          />
          <Button
            variant="secondary"
            size="small"
            onClick={handleLogHandSent}
            disabled={savingHandLog}
          >
            + Log a message sent by hand
          </Button>
          <Button variant="secondary" size="small" onClick={handleExportCsv}>
            Export CSV
          </Button>
        </Toolbar>

        <div className="msg-sendlog-table-wrapper">
          <table className="msg-table">
            <thead>
              <tr>
                <th>WHEN</th>
                <th>MESSAGE</th>
                <th>WHO</th>
                <th>CHANNEL</th>
                <th>OUTCOME</th>
                <th>ABOUT</th>
                <th>SENT BY</th>
              </tr>
            </thead>
            <tbody>
              {loadingLogs ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: "24px", color: "#8a7e72" }}>
                    Loading send log...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: "24px", color: "#8a7e72" }}>
                    No messages logged yet. Use the Send tab to dispatch via WhatsApp or Email.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="msg-sendlog-row">
                    <td>{log.when}</td>
                    <td>
                      <div className="msg-sendlog-message-name">
                        {log.message}
                      </div>
                      {log.wording && log.wording !== "Default" && (
                        <div className="msg-sendlog-wording">{log.wording}</div>
                      )}
                    </td>
                    <td>
                      <div className="msg-sendlog-who">{log.who}</div>
                      <div className="msg-sendlog-contact">{log.contact}</div>
                    </td>
                    <td>{log.channel}</td>
                    <td>
                      <Pill status={OUTCOME_PILL_MAP[log.outcome] || "grey"}>
                        {log.outcome}
                      </Pill>
                      {log.error && (
                        <div style={{ fontSize: "10px", color: "#9c4e3c", marginTop: "2px" }}>
                          {log.error}
                        </div>
                      )}
                    </td>
                    <td>{log.about}</td>
                    <td>{log.sentBy}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="msg-footer">
          <span className="msg-footer-count">
            {logs.length} of {logs.length} sends
          </span>
          <span className="msg-footer-hint">
            Every send is persisted in PostgreSQL and mirrored to customer communication logs.
          </span>
        </div>
      </Card>
    </div>
  );
};
