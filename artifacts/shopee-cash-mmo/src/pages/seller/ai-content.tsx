import { useState, useRef, useEffect } from "react";
import {
  Sparkles, FileText, Type, Hash, Video, HelpCircle, MessageCircle,
  Copy, Check, Loader2, Wand2,
} from "lucide-react";

type ToolKey = "description" | "title" | "caption" | "livestream" | "faq" | "chat";

const TOOLS: { key: ToolKey; label: string; icon: any; color: string; desc: string }[] = [
  { key: "description", label: "Mô tả sản phẩm",   icon: FileText,    color: "from-orange-500 to-red-500",       desc: "Mô tả chuẩn SEO, 3 phong cách" },
  { key: "title",       label: "Tối ưu tiêu đề",   icon: Type,        color: "from-blue-500 to-indigo-500",      desc: "5 biến thể title 80-120 ký tự" },
  { key: "caption",     label: "Caption MXH",      icon: Hash,        color: "from-pink-500 to-rose-500",        desc: "TikTok / FB / IG + hashtag" },
  { key: "livestream",  label: "Kịch bản Livestream", icon: Video,    color: "from-purple-500 to-fuchsia-500",   desc: "Script 30 phút theo từng phút" },
  { key: "faq",         label: "Tạo FAQ sản phẩm", icon: HelpCircle,  color: "from-green-500 to-emerald-500",    desc: "10 Q&A tăng SEO & chuyển đổi" },
  { key: "chat",        label: "Trả lời chat AI",  icon: MessageCircle, color: "from-cyan-500 to-teal-500",      desc: "3 phản hồi gợi ý cho khách" },
];

function CopyBtn({ text }: { text: string }) {
  const [c, setC] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setC(true); setTimeout(() => setC(false), 2000); }}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-600 text-xs font-semibold transition-colors"
    >
      {c ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {c ? "Đã copy!" : "Copy"}
    </button>
  );
}

function Field({ label, value, onChange, placeholder, hint, multiline }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; hint?: string; multiline?: boolean;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-gray-600 mb-1.5 block">
        {label} {hint && <span className="text-gray-400 font-normal">({hint})</span>}
      </label>
      {multiline ? (
        <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={3}
          className="w-full border border-gray-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
      ) : (
        <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
      )}
    </div>
  );
}

function Select({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-gray-600 mb-1.5 block">{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-200">
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export default function AIContent() {
  const [tool, setTool] = useState<ToolKey>("description");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const reqIdRef = useRef(0);

  useEffect(() => () => abortRef.current?.abort(), []);

  function switchTool(key: ToolKey) {
    abortRef.current?.abort();
    reqIdRef.current++;
    setTool(key);
    setResult("");
    setError("");
    setLoading(false);
  }

  // shared form fields
  const [productName, setProductName] = useState("");
  const [category, setCategory] = useState("");
  const [features, setFeatures] = useState("");
  const [tone, setTone] = useState("pro");
  const [currentTitle, setCurrentTitle] = useState("");
  const [keywords, setKeywords] = useState("");
  const [platform, setPlatform] = useState("tiktok");
  const [goal, setGoal] = useState("");
  const [duration, setDuration] = useState("30 phút");
  const [voucher, setVoucher] = useState("");
  const [customerMessage, setCustomerMessage] = useState("");
  const [productContext, setProductContext] = useState("");

  async function generate() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const myId = ++reqIdRef.current;
    setError(""); setResult(""); setLoading(true);
    try {
      let endpoint = "";
      let body: any = {};
      if (tool === "description") {
        if (!productName.trim()) throw new Error("Nhập tên sản phẩm");
        endpoint = "/api/seller-ai/description";
        body = { productName, category, features, tone };
      } else if (tool === "title") {
        if (!currentTitle.trim()) throw new Error("Nhập tiêu đề hiện tại");
        endpoint = "/api/seller-ai/optimize-title";
        body = { currentTitle, category, keywords };
      } else if (tool === "caption") {
        if (!productName.trim()) throw new Error("Nhập tên sản phẩm");
        endpoint = "/api/seller-ai/caption";
        body = { productName, platform, goal };
      } else if (tool === "livestream") {
        if (!productName.trim()) throw new Error("Nhập tên sản phẩm");
        endpoint = "/api/seller-ai/livestream";
        body = { productName, duration, voucher };
      } else if (tool === "faq") {
        if (!productName.trim()) throw new Error("Nhập tên sản phẩm");
        endpoint = "/api/seller-ai/faq";
        body = { productName, category };
      } else if (tool === "chat") {
        if (!customerMessage.trim()) throw new Error("Nhập tin nhắn khách");
        endpoint = "/api/seller-ai/chat-reply";
        body = { customerMessage, productContext };
      }
      const token = localStorage.getItem("token");
      const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${BASE}${endpoint}`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      let data: any = {};
      try { data = await res.json(); } catch { /* non-json */ }
      if (myId !== reqIdRef.current) return;
      if (!res.ok) throw new Error(data.message || `Lỗi máy chủ (${res.status})`);
      setResult(data.text || "");
    } catch (e: any) {
      if (e.name === "AbortError" || myId !== reqIdRef.current) return;
      setError(e.message || "Có lỗi xảy ra");
    } finally {
      if (myId === reqIdRef.current) setLoading(false);
    }
  }

  function renderForm() {
    if (tool === "description") return (
      <>
        <Field label="Tên sản phẩm *" value={productName} onChange={setProductName} placeholder="VD: Áo thun cotton unisex form rộng" />
        <Field label="Ngành hàng" value={category} onChange={setCategory} placeholder="VD: Thời trang nam" />
        <Field label="Tính năng / USP nổi bật" value={features} onChange={setFeatures} placeholder="VD: Cotton 100%, kháng khuẩn, 12 màu, freesize" multiline />
        <Select label="Phong cách viết" value={tone} onChange={setTone} options={[
          { value: "pro", label: "🎩 Chuyên nghiệp / Formal" },
          { value: "friendly", label: "🤝 Gần gũi / Bạn bè" },
          { value: "genz", label: "✨ Gen Z / Viral" },
        ]} />
      </>
    );
    if (tool === "title") return (
      <>
        <Field label="Tiêu đề hiện tại *" value={currentTitle} onChange={setCurrentTitle} placeholder="VD: Áo thun nam unisex" multiline />
        <Field label="Ngành hàng" value={category} onChange={setCategory} placeholder="VD: Thời trang nam" />
        <Field label="Từ khóa muốn target" value={keywords} onChange={setKeywords} placeholder="VD: áo thun trơn, áo basic, oversize" />
      </>
    );
    if (tool === "caption") return (
      <>
        <Field label="Tên sản phẩm *" value={productName} onChange={setProductName} placeholder="VD: Son lì matte 24h" />
        <Select label="Nền tảng" value={platform} onChange={setPlatform} options={[
          { value: "tiktok", label: "🎵 TikTok (video ngắn)" },
          { value: "facebook", label: "📘 Facebook" },
          { value: "instagram", label: "📷 Instagram" },
        ]} />
        <Field label="Mục tiêu chiến dịch" value={goal} onChange={setGoal} placeholder="VD: tăng đơn flash sale 11.11" multiline />
      </>
    );
    if (tool === "livestream") return (
      <>
        <Field label="Tên sản phẩm *" value={productName} onChange={setProductName} placeholder="VD: Combo skincare 5 món" />
        <Select label="Thời lượng livestream" value={duration} onChange={setDuration} options={[
          { value: "15 phút", label: "⚡ 15 phút (mini)" },
          { value: "30 phút", label: "🎯 30 phút (chuẩn)" },
          { value: "60 phút", label: "💎 60 phút (chuyên sâu)" },
          { value: "120 phút", label: "🔥 2 tiếng (mega sale)" },
        ]} />
        <Field label="Voucher / Quà tặng" value={voucher} onChange={setVoucher} placeholder="VD: giảm 100k, freeship, tặng kèm cọ trang điểm" multiline />
      </>
    );
    if (tool === "faq") return (
      <>
        <Field label="Tên sản phẩm *" value={productName} onChange={setProductName} placeholder="VD: Tai nghe bluetooth gaming" />
        <Field label="Ngành hàng" value={category} onChange={setCategory} placeholder="VD: Điện tử / Phụ kiện" />
      </>
    );
    if (tool === "chat") return (
      <>
        <Field label="Tin nhắn của khách *" value={customerMessage} onChange={setCustomerMessage}
          placeholder="VD: Sản phẩm này có size XL không shop ơi? Mình 75kg cao 1m75" multiline />
        <Field label="Bối cảnh sản phẩm" value={productContext} onChange={setProductContext}
          placeholder="VD: Áo thun unisex, có 5 size từ S-XXL" multiline />
      </>
    );
    return null;
  }

  const activeTool = TOOLS.find(t => t.key === tool)!;

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-pink-50 py-8">
      <div className="max-w-7xl mx-auto px-4 space-y-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 via-pink-500 to-purple-500 rounded-3xl p-8 text-white shadow-xl">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-black">AI Content Studio</h1>
              <p className="text-sm text-white/90">6 công cụ AI viết nội dung cho seller</p>
            </div>
          </div>
          <p className="text-sm text-white/80">
            Sinh mô tả sản phẩm, tối ưu tiêu đề SEO, viết caption viral, kịch bản livestream, FAQ và phản hồi khách hàng — tất cả bằng AI tiếng Việt.
          </p>
        </div>

        {/* Tool selector */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {TOOLS.map(t => {
            const Icon = t.icon;
            const active = tool === t.key;
            return (
              <button key={t.key}
                onClick={() => switchTool(t.key)}
                className={`p-4 rounded-2xl border-2 transition-all text-left ${active ? `bg-gradient-to-br ${t.color} text-white border-transparent shadow-lg scale-105` : "bg-white border-gray-200 hover:border-orange-200"}`}>
                <Icon className={`w-6 h-6 mb-2 ${active ? "text-white" : "text-gray-700"}`} />
                <p className={`text-sm font-bold ${active ? "text-white" : "text-gray-900"}`}>{t.label}</p>
                <p className={`text-[11px] mt-1 ${active ? "text-white/85" : "text-gray-500"}`}>{t.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Form + Result */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
              <activeTool.icon className="w-5 h-5 text-orange-500" />
              <h2 className="font-black text-gray-900">{activeTool.label}</h2>
            </div>
            {renderForm()}
            <button onClick={generate} disabled={loading}
              className={`w-full mt-2 py-3 rounded-xl font-bold text-white flex items-center justify-center gap-2 transition-all ${loading ? "bg-gray-400 cursor-wait" : `bg-gradient-to-r ${activeTool.color} hover:shadow-lg`}`}>
              {loading ? <><Loader2 className="w-5 h-5 animate-spin" /> Đang tạo...</> : <><Wand2 className="w-5 h-5" /> Tạo bằng AI</>}
            </button>
            {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg">⚠️ {error}</div>}
            <p className="text-[11px] text-gray-400 text-center">⚡ AI có thể mất 5-15 giây. Nội dung do AI sinh — luôn kiểm tra lại.</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <h2 className="font-black text-gray-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-500" /> Kết quả
              </h2>
              {result && <CopyBtn text={result} />}
            </div>
            {!result && !loading && (
              <div className="py-16 text-center text-gray-400">
                <Sparkles className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Điền thông tin và bấm "Tạo bằng AI" để bắt đầu</p>
              </div>
            )}
            {loading && (
              <div className="py-16 text-center text-gray-500">
                <Loader2 className="w-12 h-12 mx-auto mb-3 animate-spin text-orange-500" />
                <p className="text-sm font-semibold">AI đang sáng tạo nội dung cho bạn...</p>
              </div>
            )}
            {result && (
              <div className="prose prose-sm max-w-none">
                <pre className="whitespace-pre-wrap font-sans text-sm text-gray-800 leading-relaxed bg-gradient-to-br from-orange-50/50 to-pink-50/50 rounded-xl p-4 border border-orange-100">{result}</pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
