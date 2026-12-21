import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  Loader2,
  Send,
  Sprout,
  Trash2,
  User,
} from 'lucide-react';
import type { ChatMessage, UserProfile } from '../types/agri';

interface AgriBotProps {
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  profile: UserProfile;
  pendingPrompt?: string;
  onConsumePendingPrompt?: () => void;
}

const TOPIC_STARTERS: Array<{ topic: string; prompt: string }> = [
  {
    topic: 'Crop Cultivation',
    prompt: 'What spacing, planting depth, and trellising schedule work best for heirloom tomatoes in warm loam soil?',
  },
  {
    topic: 'Plant Diseases',
    prompt: 'How do I tell the difference between early blight and magnesium deficiency on lower tomato leaves?',
  },
  {
    topic: 'Irrigation',
    prompt: 'How should I schedule morning drip irrigation during high heat to conserve water and avoid root stress?',
  },
  {
    topic: 'Fertilizers',
    prompt: 'When should I shift from nitrogen-rich vegetative feeding to phosphorus and potassium for flowering crops?',
  },
  {
    topic: 'Soil Management',
    prompt: 'How can I raise soil organic matter and stabilize a slightly acidic pH of 5.6 before spring planting?',
  },
  {
    topic: 'Seed Selection',
    prompt: 'What traits should I prioritize when picking disease-tolerant maize and wheat seeds for humid summers?',
  },
  {
    topic: 'Weather Guidance',
    prompt: 'A sudden late spring frost is forecast tonight—what practical field steps protect emerging seedlings?',
  },
  {
    topic: 'Modern Techniques',
    prompt: 'How does Alternate Wetting and Drying (AWD) irrigation work and when should rice fields be re-flooded?',
  },
];

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedAdvice({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={i} className="h-1" />;
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="text-emerald-500 mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        if (/^\d+\.\s/.test(trimmed)) {
          const match = trimmed.match(/^(\d+\.)\s(.*)$/);
          if (match) {
            return (
              <div key={i} className="flex items-start gap-2 pl-1">
                <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0">
                  {match[1]}
                </span>
                <span>{renderInlineBold(match[2])}</span>
              </div>
            );
          }
        }
        return <p key={i}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export function AgriBot({
  messages,
  onMessagesChange,
  profile,
  pendingPrompt,
  onConsumePendingPrompt,
}: AgriBotProps) {
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const consumedRef = useRef<string>('');
  const streamAbortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);
  messagesRef.current = messages;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (pendingPrompt && pendingPrompt !== consumedRef.current) {
      consumedRef.current = pendingPrompt;
      onConsumePendingPrompt?.();
      void sendMessage(pendingPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  const sendMessage = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || isStreaming) return;

    setErrorMsg('');
    if (!textOverride) setInput('');

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    const assistantId = `msg-${Date.now()}-a`;
    const placeholderAssistant: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...messagesRef.current, userMsg];
    onMessagesChange([...nextHistory, placeholderAssistant]);
    setIsStreaming(true);

    streamAbortRef.current?.abort();
    const controller = new AbortController();
    streamAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 45000);

    const farmContext = `Farmer: ${profile.farmerName}, Farm: ${profile.farmName}, Region: ${profile.region}, Soil: ${profile.soilType}, Crops: ${profile.primaryCrops}, Units: ${profile.unitSystem}`;

    try {
      const response = await fetch('/api/agribot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          farmContext,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(errPayload.error || 'Unable to connect to AgriBot.');
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Streaming response unavailable.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let lastUiFlush = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() ?? '';

        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          try {
            const event = JSON.parse(jsonStr) as {
              type: string;
              text?: string;
              error?: string;
            };
            if (event.type === 'delta' && event.text) {
              accumulated += event.text;
              const now = performance.now();
              if (now - lastUiFlush > 75) {
                lastUiFlush = now;
                onMessagesChange([
                  ...nextHistory,
                  { ...placeholderAssistant, content: accumulated },
                ]);
              }
            } else if (event.type === 'error') {
              throw new Error(event.error || 'AgriBot encountered a streaming error.');
            }
          } catch (parseErr) {
            if (parseErr instanceof SyntaxError) continue;
            throw parseErr;
          }
        }
      }

      if (accumulated.trim()) {
        onMessagesChange([
          ...nextHistory,
          { ...placeholderAssistant, content: accumulated },
        ]);
      } else {
        onMessagesChange([
          ...nextHistory,
          {
            ...placeholderAssistant,
            content: 'I did not receive a complete response. Please ask your farming question again.',
          },
        ]);
      }
    } catch (err) {
      if (controller.signal.aborted) {
        if (streamAbortRef.current === controller) {
          setErrorMsg('AgriBot took longer than expected. Please try sending your question again.');
          onMessagesChange(nextHistory);
        }
      } else {
        const msg = err instanceof Error ? err.message : 'Unexpected AgriBot error.';
        setErrorMsg(msg);
        onMessagesChange(nextHistory);
      }
    } finally {
      clearTimeout(timeoutId);
      if (streamAbortRef.current === controller) {
        streamAbortRef.current = null;
      }
      setIsStreaming(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Topic Sidebar */}
        <aside className="lg:col-span-4 rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-5">
          <div className="space-y-2 border-b border-emerald-950/10 dark:border-emerald-500/10 pb-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <Bot className="w-4 h-4" />
              <span>AI Agronomic Advisor</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              AgriBot – Your Smart Farming Assistant
            </h1>
            <p className="text-xs text-slate-600 dark:text-emerald-100/70 leading-relaxed">
              Tailored to {profile.farmName} ({profile.region}) · Soil: {profile.soilType}
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-700 dark:text-emerald-200">
              Ask by Farming Topic
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {TOPIC_STARTERS.map((item) => (
                <button
                  key={item.topic}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => void sendMessage(item.prompt)}
                  className="text-left p-3 rounded-xl border border-emerald-950/10 dark:border-emerald-500/15 bg-emerald-50/40 dark:bg-[#08120C] hover:border-emerald-500/40 hover:bg-emerald-500/10 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    {item.topic}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-emerald-100/65 line-clamp-2 mt-0.5">
                    {item.prompt}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Chat Workspace */}
        <section className="lg:col-span-8 rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] flex flex-col h-[74vh] min-h-[540px]">
          {/* Chat Header */}
          <div className="px-6 py-4 border-b border-emerald-950/10 dark:border-emerald-500/15 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                <Sprout className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  AgriBot Advisory Thread
                </div>
                <div className="text-xs text-slate-500 dark:text-emerald-100/60">
                  Cultivation, pathology, irrigation, soil & weather guidance
                </div>
              </div>
            </div>

            {messages.length > 0 && (
              <button
                type="button"
                disabled={isStreaming}
                onClick={() => {
                  onMessagesChange([]);
                  setErrorMsg('');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-950/15 dark:border-emerald-500/20 text-xs font-medium text-slate-600 dark:text-emerald-100/75 hover:text-rose-500 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Chat</span>
              </button>
            )}
          </div>

          {/* Messages Viewport */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-6 space-y-5">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <Bot className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Ask anything about your crops or soil
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-emerald-100/70">
                    Pick a quick farming topic on the left or describe what you are seeing in the field below.
                  </p>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3.5 break-words overflow-hidden ${
                        isUser
                          ? 'bg-emerald-600 text-white'
                          : 'bg-emerald-50/60 dark:bg-[#08120C] border border-emerald-950/10 dark:border-emerald-500/15 text-slate-800 dark:text-emerald-50'
                      }`}
                    >
                      {isUser ? (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                      ) : msg.content ? (
                        <div className="space-y-2">
                          <FormattedAdvice content={msg.content} />
                          {!isStreaming && (
                            <div className="flex justify-end pt-1">
                              <button
                                type="button"
                                onClick={() => handleCopy(msg.id, msg.content)}
                                className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-emerald-100/50 hover:text-emerald-600 dark:hover:text-emerald-300 transition-colors cursor-pointer"
                              >
                                {copiedId === msg.id ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copy advice</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 py-1">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Preparing agronomic guidance...</span>
                        </div>
                      )}
                    </div>

                    {isUser && (
                      <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-emerald-500/20 text-slate-700 dark:text-emerald-200 flex items-center justify-center shrink-0 mt-0.5">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-4 border-t border-emerald-950/10 dark:border-emerald-500/15 flex items-end gap-3"
          >
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="Ask about crop rotation, yellowing leaves, drip schedules, fertilizer ratios, or frost prep..."
              className="flex-1 resize-none rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-emerald-50/40 dark:bg-[#07110B] px-4 py-2.5 text-sm text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-100/35 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || isStreaming}
              className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 disabled:pointer-events-none text-white text-sm font-semibold transition-colors shrink-0 cursor-pointer"
            >
              {isStreaming ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
