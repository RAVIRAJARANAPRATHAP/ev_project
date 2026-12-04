import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  HelpCircle,
  Loader2,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  User,
  X,
  Zap,
} from 'lucide-react';

export interface SupportChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  isError?: boolean;
  retryPrompt?: string;
}

interface SupportChatbotProps {
  currentRoute: string;
  activeLocationLabel?: string;
  locationSource?: string;
  nearbyStationCount?: number;
  isAuthenticated?: boolean;
  userRole?: string;
}

const INITIAL_WELCOME_MESSAGE: SupportChatMessage = {
  id: 'welcome-msg',
  role: 'model',
  text: "Hi! I'm the ChargeSpot Support & Guide Assistant. Ask me anything about discovering nearby EV chargers, using the My Location GPS button, understanding connector types (CCS2, Type 2, CHAdeMO), or booking a charging slot and getting your QR pass.",
  timestamp: 'Just now',
};

const QUICK_SUPPORT_PROMPTS: string[] = [
  'What is ChargeSpot and how does it work?',
  'How do I use the My Location GPS button?',
  'How do I book a charging slot & get my QR pass?',
  'Which EV connector (CCS2 vs Type 2) do I need?',
];

const SESSION_STORAGE_KEY = 'chargespot_support_chat_history_v2';

/**
 * Ensures history sent to /api/chat only contains valid completed user -> model pairs.
 */
export function buildCleanHistoryForApi(
  messages: SupportChatMessage[]
): Array<{ role: 'user' | 'model'; text: string }> {
  const valid = messages.filter(
    (m) => !m.isError && m.id !== 'welcome-msg' && m.text.trim().length > 0
  );

  const normalized: Array<{ role: 'user' | 'model'; text: string }> = [];
  for (const item of valid) {
    if (normalized.length === 0) {
      if (item.role === 'user') {
        normalized.push({ role: 'user', text: item.text.trim() });
      }
      continue;
    }

    const prev = normalized[normalized.length - 1];
    if (prev.role === item.role) {
      prev.text = item.text.trim();
    } else {
      normalized.push({ role: item.role, text: item.text.trim() });
    }
  }

  if (normalized.length > 0 && normalized[normalized.length - 1].role === 'user') {
    normalized.pop();
  }

  return normalized;
}

function loadInitialMessages(): SupportChatMessage[] {
  if (typeof window === 'undefined') return [INITIAL_WELCOME_MESSAGE];
  try {
    sessionStorage.removeItem('chargespot_support_chat_history_v1');
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return [INITIAL_WELCOME_MESSAGE];
    const parsed = JSON.parse(raw) as SupportChatMessage[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Filter out any transient error bubbles from a prior page load
      const cleaned = parsed.filter((m) => !m.isError);
      return cleaned.length > 0 ? cleaned : [INITIAL_WELCOME_MESSAGE];
    }
  } catch {
    // Ignore storage read errors
  }
  return [INITIAL_WELCOME_MESSAGE];
}

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const trimmed = line.trim();
    const isBullet =
      trimmed.startsWith('* ') ||
      trimmed.startsWith('- ') ||
      trimmed.startsWith('• ');
    const contentLine = isBullet ? trimmed.slice(2) : line;

    // Parse **bold** segments safely without dangerouslySetInnerHTML
    const parts = contentLine.split(/(\*\*[^*]+\*\*)/g);
    const renderedParts = parts.map((part, partIdx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={partIdx} className="font-bold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={partIdx}>{part}</React.Fragment>;
    });

    if (isBullet) {
      return (
        <div key={lineIdx} className="flex items-start gap-1.5 pl-1 my-0.5">
          <span className="text-emerald-500 font-bold select-none">•</span>
          <span className="flex-1">{renderedParts}</span>
        </div>
      );
    }

    return (
      <React.Fragment key={lineIdx}>
        {renderedParts}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export const SupportChatbot: React.FC<SupportChatbotProps> = ({
  currentRoute,
  activeLocationLabel,
  locationSource,
  nearbyStationCount,
  isAuthenticated,
  userRole,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [chatMode, setChatMode] = useState<'general' | 'fast'>('fast');
  const [messages, setMessages] = useState<SupportChatMessage[]>(
    loadInitialMessages
  );
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage write errors
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen && threadEndRef.current) {
      threadEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isSending]);

  const handleSendMessage = async (
    textToSend?: string,
    options?: { isRetry?: boolean }
  ) => {
    const promptText = (textToSend ?? inputValue).trim();
    if (!promptText || isSending) return;

    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    // Remove trailing error messages before building history or appending retry
    const baseMessages = messages.filter((m) => !m.isError);
    const historyForApi = buildCleanHistoryForApi(baseMessages);

    if (options?.isRetry) {
      // Keep existing user prompt if it's already the last message, otherwise append
      const lastMsg = baseMessages[baseMessages.length - 1];
      if (!lastMsg || lastMsg.role !== 'user' || lastMsg.text !== promptText) {
        baseMessages.push({
          id: `user-${Date.now()}`,
          role: 'user',
          text: promptText,
          timestamp: nowTime,
        });
      }
      setMessages(baseMessages);
    } else {
      const userMsg: SupportChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        text: promptText,
        timestamp: nowTime,
      };
      setMessages([...baseMessages, userMsg]);
      if (!textToSend) {
        setInputValue('');
      }
    }

    setIsSending(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: promptText,
          history: historyForApi,
          mode: chatMode,
          context: {
            currentRoute,
            activeLocationLabel,
            locationSource,
            nearbyStationCount,
            isAuthenticated,
            userRole,
          },
        }),
      });

      const rawText = await response.text();
      let data: { reply?: string; error?: string } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as { reply?: string; error?: string }) : {};
      } catch {
        throw new Error(
          'The support assistant took too long to respond. Please click Retry.'
        );
      }

      if (!response.ok || data.error) {
        throw new Error(
          data.error ||
            `Support service returned status ${response.status}. Please click Retry.`
        );
      }

      const modelMsg: SupportChatMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        text:
          data.reply ||
          'I am here to help with ChargeSpot. Let me know what you need!',
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setMessages((prev) => [...prev.filter((m) => !m.isError), modelMsg]);
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : 'Unable to reach ChargeSpot Support Assistant right now.';
      setMessages((prev) => [
        ...prev.filter((m) => !m.isError),
        {
          id: `err-${Date.now()}`,
          role: 'model',
          text: errMsg,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          isError: true,
          retryPrompt: promptText,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleResetConversation = () => {
    setMessages([INITIAL_WELCOME_MESSAGE]);
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  };

  return (
    <div className="fixed bottom-16 md:bottom-5 right-3 sm:right-4 z-40 flex flex-col items-end max-w-[calc(100vw-1.5rem)]">
      {/* EXPANDED MULTI-TURN CHAT WINDOW */}
      {isOpen && (
        <section
          aria-label="ChargeSpot Support & Guide Assistant"
          data-testid="support-chat-panel"
          className="mb-3 w-[calc(100vw-1.5rem)] sm:w-[400px] max-w-[calc(100vw-1.5rem)] h-[460px] sm:h-[520px] max-h-[calc(100vh-9rem)] md:max-h-[75vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold tracking-tight truncate flex items-center gap-1.5">
                  <span>ChargeSpot Guide & Support</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  App help, EV charger info & booking support
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {/* Model Speed Toggle (General gemini-4-hydrogen vs Fast gemini-3.1-flash-lite) */}
              <button
                type="button"
                data-testid="toggle-chat-mode-btn"
                onClick={() =>
                  setChatMode((prev) =>
                    prev === 'general' ? 'fast' : 'general'
                  )
                }
                title={
                  chatMode === 'general'
                    ? 'Using Smart Support (gemini-4-hydrogen with auto-failover) — click for Fast mode'
                    : 'Using Fast Reply (gemini-3.1-flash-lite) — click for Smart mode'
                }
                className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                  chatMode === 'fast'
                    ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                    : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                }`}
              >
                {chatMode === 'fast' ? '⚡ Fast' : '✦ Smart'}
              </button>

              <button
                type="button"
                onClick={handleResetConversation}
                aria-label="Reset conversation"
                title="Clear conversation history"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                data-testid="close-support-chat-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Close support chat"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Multi-Turn Message Thread */}
          <div
            data-testid="support-chat-thread"
            className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/60"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${
                    isUser ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      isUser
                        ? 'bg-slate-800 dark:bg-slate-700 text-white'
                        : msg.isError
                        ? 'bg-rose-600 text-white'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {isUser ? (
                      <User className="w-3.5 h-3.5" />
                    ) : msg.isError ? (
                      <AlertCircle className="w-3.5 h-3.5" />
                    ) : (
                      <Zap className="w-3.5 h-3.5" />
                    )}
                  </div>

                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-emerald-600 text-white rounded-tr-xs'
                        : msg.isError
                        ? 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 rounded-tl-xs'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-tl-xs shadow-2xs'
                    }`}
                  >
                    <div className="break-words">
                      {isUser ? msg.text : renderFormattedText(msg.text)}
                    </div>

                    {msg.isError && msg.retryPrompt && (
                      <div className="mt-2 pt-2 border-t border-rose-200/70 dark:border-rose-800/70 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-rose-600 dark:text-rose-300">
                          Temporary connection issue
                        </span>
                        <button
                          type="button"
                          data-testid="retry-support-chat-btn"
                          disabled={isSending}
                          onClick={() =>
                            void handleSendMessage(msg.retryPrompt, {
                              isRetry: true,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-[10px] transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Retry</span>
                        </button>
                      </div>
                    )}

                    <div
                      className={`text-[10px] mt-1 ${
                        isUser
                          ? 'text-emerald-100 text-right'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {msg.timestamp}
                    </div>
                  </div>
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl rounded-tl-xs px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <span>ChargeSpot Support is typing...</span>
                </div>
              </div>
            )}

            {/* Quick Suggested Support Questions */}
            {messages.length <= 2 && !isSending && (
              <div className="pt-2 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                  <HelpCircle className="w-3 h-3 text-emerald-600" />
                  <span>Quick Topics:</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_SUPPORT_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void handleSendMessage(q)}
                      className="text-left px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 text-[11px] font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={threadEndRef} />
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendMessage();
            }}
            className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              data-testid="support-chat-input"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask about ChargeSpot, GPS, or bookings..."
              aria-label="Message ChargeSpot Support"
              disabled={isSending}
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              data-testid="support-chat-send-btn"
              disabled={isSending || !inputValue.trim()}
              aria-label="Send support message"
              className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </section>
      )}

      {/* FLOATING LAUNCHER BUTTON */}
      <button
        type="button"
        data-testid="open-support-chat-btn"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Hide ChargeSpot Support' : 'Open ChargeSpot Support'}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-lg border border-emerald-500 transition-transform hover:scale-102 cursor-pointer"
      >
        {isOpen ? (
          <>
            <X className="w-4 h-4" />
            <span>Close Support</span>
          </>
        ) : (
          <>
            <MessageSquareText className="w-4 h-4" />
            <span>Help & Support</span>
            <Sparkles className="w-3.5 h-3.5 text-lime-300" />
          </>
        )}
      </button>
    </div>
  );
};
