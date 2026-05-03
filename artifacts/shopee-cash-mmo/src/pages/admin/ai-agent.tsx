import { useState, useRef, useEffect, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Bot, Send, User, Loader2, RotateCcw, Sparkles, ChevronRight, AlertCircle, BookOpen, Scale, ShoppingBag, TrendingUp, Shield, DollarSign, Copy, Check } from "lucide-react";
import ReactMarkdown from "react-markdown";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Role = "user" | "assistant";
interface Message {
  id: string;
  role: Role;
  content: string;
  loading?: boolean;
}

const SUGGESTED_QUESTIONS = [
  { icon: DollarSign, label: "Tỷ lệ hoa hồng Shopee", q: "Cho tôi biết tỷ lệ hoa hồng affiliate của Shopee theo từng ngành hàng năm 2024?" },
  { icon: Scale, label: "Luật chống gian lận", q: "Shopee xử lý như thế nào với hành vi tạo đơn hàng giả để gian lận hoa hồng affiliate?" },
  { icon: Shield, label: "Vi phạm & chế tài", q: "Các mức xử phạt vi phạm chính sách người bán trên Shopee là gì? Khi nào thì bị khoá shop?" },
  { icon: TrendingUp, label: "Cookie & Attribution", q: "Giải thích cơ chế cookie tracking 30 ngày và last-click attribution của Shopee Affiliate?" },
  { icon: ShoppingBag, label: "Điều kiện người bán", q: "Điều kiện để trở thành Shopee Mall là gì? Khác gì với shop thường?" },
  { icon: BookOpen, label: "Chính sách hoàn tiền", q: "Chính sách hoàn tiền và đổi trả của Shopee là gì? Ảnh hưởng thế nào đến hoa hồng affiliate?" },
];

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="ml-2 p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
      title="Sao chép"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

function AssistantBubble({ msg }: { msg: Message }) {
  return (
    <div className="flex gap-3 group">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center shrink-0 shadow-sm mt-0.5">
        <Bot className="w-4 h-4 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="relative bg-white rounded-2xl rounded-tl-sm border border-gray-100 shadow-sm px-4 py-3 text-sm text-gray-800 leading-relaxed max-w-3xl">
          {msg.loading ? (
            <div className="flex items-center gap-2 text-gray-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-xs">Đang phân tích...</span>
            </div>
          ) : (
            <>
              <div className="prose prose-sm prose-gray max-w-none prose-headings:font-semibold prose-headings:text-gray-800 prose-strong:text-gray-800 prose-ul:my-1 prose-li:my-0.5 prose-p:my-1">
                <ReactMarkdown>{msg.content}</ReactMarkdown>
              </div>
              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <CopyButton text={msg.content} />
              </div>
            </>
          )}
        </div>
        <p className="text-[10px] text-gray-400 mt-1 ml-1">AI Agent • Shopee Policy</p>
      </div>
    </div>
  );
}

function UserBubble({ msg }: { msg: Message }) {
  return (
    <div className="flex gap-3 justify-end">
      <div className="max-w-xl bg-orange-500 text-white rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm shadow-sm">
        {msg.content}
      </div>
      <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center shrink-0 mt-0.5">
        <User className="w-4 h-4 text-gray-500" />
      </div>
    </div>
  );
}

export default function AdminAiAgent() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = useCallback(async (text: string) => {
    const userText = text.trim();
    if (!userText || streaming) return;

    setError(null);
    const userMsg: Message = { id: Date.now().toString(), role: "user", content: userText };
    const assistantId = (Date.now() + 1).toString();
    const assistantMsg: Message = { id: assistantId, role: "assistant", content: "", loading: true };

    setMessages(prev => [...prev, userMsg, assistantMsg]);
    setInput("");
    setStreaming(true);

    const history = [...messages, userMsg].map(m => ({ role: m.role, content: m.content }));

    abortRef.current = new AbortController();

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${BASE}/api/ai-agent/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ messages: history }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) {
        throw new Error("Lỗi kết nối AI");
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let full = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        const lines = text.split("\n");
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          try {
            const json = JSON.parse(line.slice(5).trim());
            if (json.content) {
              full += json.content;
              setMessages(prev =>
                prev.map(m => m.id === assistantId ? { ...m, content: full, loading: false } : m)
              );
            }
            if (json.error) {
              setMessages(prev =>
                prev.map(m => m.id === assistantId ? { ...m, content: json.error, loading: false } : m)
              );
            }
          } catch {}
        }
      }
    } catch (err: any) {
      if (err.name === "AbortError") return;
      setError("Không thể kết nối AI. Kiểm tra lại kết nối mạng.");
      setMessages(prev => prev.filter(m => m.id !== assistantId));
    } finally {
      setStreaming(false);
    }
  }, [messages, streaming]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const resetChat = () => {
    abortRef.current?.abort();
    setMessages([]);
    setInput("");
    setError(null);
    setStreaming(false);
    inputRef.current?.focus();
  };

  const isEmpty = messages.length === 0;

  return (
    <AdminLayout>
      <div className="flex flex-col h-screen bg-gray-50">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center shadow-sm">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-gray-900 text-base">AI Tư vấn Luật Sàn TMĐT</h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                <p className="text-xs text-gray-500">Shopee · Lazada · TikTok Shop — Chính sách & Quy định</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs bg-orange-50 text-orange-600 border border-orange-100 px-2.5 py-1 rounded-full font-medium flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> GPT-5.4
            </span>
            {!isEmpty && (
              <button
                onClick={resetChat}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 px-3 py-1.5 rounded-lg transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Cuộc trò chuyện mới
              </button>
            )}
          </div>
        </div>

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
          {isEmpty ? (
            <div className="flex flex-col items-center justify-center h-full gap-8 pb-16">
              {/* Welcome */}
              <div className="text-center space-y-2">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center shadow-lg mx-auto mb-4">
                  <Bot className="w-8 h-8 text-white" />
                </div>
                <h2 className="text-xl font-bold text-gray-900">AI Agent Chính sách TMĐT</h2>
                <p className="text-sm text-gray-500 max-w-md leading-relaxed">
                  Trợ lý AI chuyên tư vấn luật, chính sách và quy định của Shopee, Lazada, TikTok Shop —
                  giúp đội ngũ quản trị đưa ra quyết định chính xác và tuân thủ.
                </p>
              </div>

              {/* Platform badges */}
              <div className="flex gap-3">
                {[
                  { name: "Shopee", color: "bg-orange-500", text: "text-white" },
                  { name: "Lazada", color: "bg-blue-600", text: "text-white" },
                  { name: "TikTok Shop", color: "bg-black", text: "text-white" },
                ].map(p => (
                  <span key={p.name} className={`${p.color} ${p.text} text-xs font-semibold px-3 py-1.5 rounded-full shadow-sm`}>
                    {p.name}
                  </span>
                ))}
              </div>

              {/* Quick questions */}
              <div className="w-full max-w-2xl">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 text-center">Câu hỏi gợi ý</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SUGGESTED_QUESTIONS.map((sq) => (
                    <button
                      key={sq.label}
                      onClick={() => sendMessage(sq.q)}
                      className="flex items-center gap-3 bg-white hover:bg-orange-50 border border-gray-200 hover:border-orange-200 rounded-xl px-4 py-3 text-left transition-all group shadow-sm"
                    >
                      <div className="w-8 h-8 rounded-lg bg-orange-50 group-hover:bg-orange-100 flex items-center justify-center shrink-0 transition-colors">
                        <sq.icon className="w-4 h-4 text-orange-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-gray-700 group-hover:text-orange-700">{sq.label}</p>
                        <p className="text-[11px] text-gray-400 truncate mt-0.5">{sq.q}</p>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-orange-400 shrink-0 transition-colors" />
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-gray-400 text-center max-w-sm">
                Thông tin mang tính tham khảo. Luôn kiểm tra chính sách chính thức tại{" "}
                <a href="https://help.shopee.vn/portal/10" target="_blank" rel="noreferrer" className="text-orange-500 hover:underline">
                  help.shopee.vn
                </a>{" "}
                trước khi quyết định.
              </p>
            </div>
          ) : (
            <>
              {messages.map(msg =>
                msg.role === "user"
                  ? <UserBubble key={msg.id} msg={msg} />
                  : <AssistantBubble key={msg.id} msg={msg} />
              )}
              <div ref={bottomRef} />
            </>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="mx-6 mb-2 flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-2.5 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Input bar */}
        <div className="bg-white border-t border-gray-200 px-6 py-4 shrink-0">
          <form onSubmit={handleSubmit} className="flex items-end gap-3 max-w-4xl mx-auto">
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
                placeholder="Hỏi về chính sách Shopee, Lazada, TikTok Shop... (Enter để gửi)"
                disabled={streaming}
                className="w-full resize-none rounded-xl border border-gray-300 focus:border-orange-400 focus:ring-2 focus:ring-orange-100 px-4 py-3 text-sm text-gray-800 placeholder-gray-400 outline-none transition-all disabled:opacity-60 max-h-32"
                style={{ minHeight: "48px", height: "auto" }}
                onInput={e => {
                  const t = e.currentTarget;
                  t.style.height = "auto";
                  t.style.height = Math.min(t.scrollHeight, 128) + "px";
                }}
              />
            </div>
            <button
              type="submit"
              disabled={!input.trim() || streaming}
              className="w-11 h-11 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:bg-gray-200 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors shadow-sm shrink-0"
            >
              {streaming
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Send className="w-4 h-4" />
              }
            </button>
          </form>
          <p className="text-center text-[10px] text-gray-400 mt-2">
            Nhấn <kbd className="bg-gray-100 px-1 py-0.5 rounded text-gray-500 font-mono text-[9px]">Enter</kbd> để gửi •{" "}
            <kbd className="bg-gray-100 px-1 py-0.5 rounded text-gray-500 font-mono text-[9px]">Shift+Enter</kbd> xuống dòng
          </p>
        </div>
      </div>
    </AdminLayout>
  );
}
