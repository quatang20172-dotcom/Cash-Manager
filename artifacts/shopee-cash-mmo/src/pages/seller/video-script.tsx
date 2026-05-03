import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Copy, CheckCircle2, Video, Play, Sparkles, ChevronRight, RefreshCw } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }
function authH() { return { Authorization: `Bearer ${getToken()}` }; }

type Template = {
  id: number; type: string; platform: string | null; category: string | null;
  title: string; body: string; emoji: string;
};

const VIDEO_TYPES = [
  { key: "tiktok", label: "TikTok / Reels", emoji: "🎵", color: "bg-gray-900 text-white" },
  { key: "youtube", label: "YouTube Shorts", emoji: "▶️", color: "bg-red-500 text-white" },
  { key: "facebook", label: "Facebook Video", emoji: "📘", color: "bg-blue-600 text-white" },
];

const HOOKS = [
  "POV: Mình vừa tìm được deal ngon nhất {year}...",
  "Ai cần {sản phẩm} giá tốt không? Mình có link hoàn tiền nè!",
  "{Tên sản phẩm} này có thật sự đáng mua không? Để mình review thật nhé.",
  "Đừng mua {sản phẩm} trước khi xem video này!",
  "Mình tiết kiệm được {số tiền} nhờ mẹo mua sắm này...",
  "So sánh {sản phẩm} trước và sau khi mua qua link hoàn tiền: chênh lệch {%}!",
];

const CTAS = [
  "Link hoàn tiền [{HOA_HONG}%] ở bio nhé! Click vào và mua bình thường, tiền hoàn về ví tự động 🔥",
  "Bấm link bio → mua bình thường → nhận {HOA_HONG}% hoàn tiền mà không cần làm gì thêm!",
  "Muốn hoàn {HOA_HONG}% không? Link ở bio, ủng hộ mình một cái nhé 🙏",
  "Nhớ dùng link của mình ở bio để được hoàn tiền tự động nha! Cảm ơn mọi người ❤️",
];

function fillTemplate(body: string, productName: string, commission: string, platform: string) {
  return body
    .replace(/\[TÊN SẢN PHẨM\]/g, productName || "[TÊN SẢN PHẨM]")
    .replace(/\[HOA_HONG\]/g, commission || "[HOA_HONG]")
    .replace(/\[LINK\]/g, "[LINK]")
    .replace(/\[PLATFORM\]/g, platform);
}

export default function SellerVideoScript() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Template | null>(null);
  const [productName, setProductName] = useState("");
  const [commission, setCommission] = useState("12");
  const [selectedPlatform, setSelectedPlatform] = useState("TikTok Shop");
  const [copied, setCopied] = useState(false);
  const [hookIdx, setHookIdx] = useState(0);
  const [ctaIdx, setCtaIdx] = useState(0);

  useEffect(() => {
    fetch(`${BASE}/api/content/templates?type=video_script`, { headers: authH() })
      .then(r => r.ok ? r.json() : [])
      .then(d => { setTemplates(d); if (d.length) setSelected(d[0]); })
      .finally(() => setLoading(false));
  }, []);

  const copyScript = () => {
    if (!selected) return;
    const text = fillTemplate(selected.body, productName, commission, selectedPlatform);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Đã copy kịch bản!" });
    fetch(`${BASE}/api/content/templates/${selected.id}/use`, { method: "POST", headers: authH() }).catch(() => {});
  };

  const shuffleHook = () => setHookIdx(i => (i + 1) % HOOKS.length);
  const shuffleCta = () => setCtaIdx(i => (i + 1) % CTAS.length);

  const currentHook = HOOKS[hookIdx]
    .replace("{sản phẩm}", productName || "sản phẩm")
    .replace("{Tên sản phẩm}", productName || "Sản phẩm")
    .replace("{Tên sản phẩm}", productName || "Sản phẩm")
    .replace("{year}", "2026")
    .replace("{số tiền}", "200k")
    .replace("{%}", `${commission}%`);

  const currentCta = CTAS[ctaIdx].replace(/\{HOA_HONG\}/g, commission);

  if (!user) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center shadow-lg">
          <Video className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-xl font-black text-gray-900">Kịch bản Video</h1>
          <p className="text-sm text-gray-500">Tạo kịch bản TikTok / Reels / Shorts chuyên nghiệp trong 30 giây</p>
        </div>
      </div>

      {/* Quick params */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <h2 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-pink-500" />
          Thông tin sản phẩm
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Tên sản phẩm</label>
            <Input value={productName} onChange={e => setProductName(e.target.value)}
              placeholder="VD: Váy đầm hoa nhí" className="rounded-xl text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">% Hoàn tiền</label>
            <Input value={commission} onChange={e => setCommission(e.target.value)}
              placeholder="VD: 12" type="number" min={1} max={50} className="rounded-xl text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Nền tảng</label>
            <select value={selectedPlatform} onChange={e => setSelectedPlatform(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-pink-400">
              <option>TikTok Shop</option>
              <option>Shopee</option>
              <option>Lazada</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Template list */}
        <div className="space-y-3">
          <h2 className="font-bold text-gray-800 text-sm">Chọn loại kịch bản</h2>
          {loading ? (
            <div className="space-y-2">
              {[1,2,3].map(i => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}
            </div>
          ) : templates.map(t => (
            <button
              key={t.id}
              onClick={() => setSelected(t)}
              className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                selected?.id === t.id
                  ? "border-pink-400 bg-pink-50"
                  : "border-gray-100 bg-white hover:border-pink-200"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-lg">{t.emoji}</span>
                <div>
                  <p className="text-sm font-semibold text-gray-800">{t.title}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{t.platform ?? "Đa nền tảng"}</p>
                </div>
                {selected?.id === t.id && <ChevronRight className="w-4 h-4 text-pink-500 ml-auto" />}
              </div>
            </button>
          ))}
        </div>

        {/* Script preview */}
        <div className="lg:col-span-2 space-y-4">
          {/* Hook generator */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Play className="w-4 h-4 text-pink-500" />
                <h3 className="font-bold text-gray-800 text-sm">Hook câu mở đầu</h3>
              </div>
              <button onClick={shuffleHook}
                className="flex items-center gap-1 text-xs text-pink-500 hover:text-pink-600 font-medium">
                <RefreshCw className="w-3 h-3" /> Thử câu khác
              </button>
            </div>
            <div className="bg-pink-50 rounded-xl p-3 text-sm text-pink-900 font-medium italic">
              "{currentHook}"
            </div>
            <button onClick={() => { navigator.clipboard.writeText(currentHook); toast({ title: "Đã copy hook!" }); }}
              className="mt-2 text-xs text-gray-400 hover:text-pink-500 flex items-center gap-1">
              <Copy className="w-3 h-3" /> Copy hook này
            </button>
          </div>

          {/* Main script */}
          {selected && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{selected.emoji}</span>
                  <h3 className="font-bold text-gray-800">{selected.title}</h3>
                </div>
                <div className="flex gap-2">
                  {selected.platform && (
                    <Badge className="bg-gray-900 text-white text-[10px]">{selected.platform}</Badge>
                  )}
                  <Button size="sm" onClick={copyScript}
                    className={`rounded-xl text-xs ${copied ? "bg-green-500" : "bg-pink-500 hover:bg-pink-600"} text-white`}>
                    {copied ? <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                    {copied ? "Đã copy!" : "Copy kịch bản"}
                  </Button>
                </div>
              </div>
              <pre className="text-xs text-gray-700 whitespace-pre-wrap bg-gray-50 rounded-xl p-4 font-sans leading-relaxed max-h-80 overflow-y-auto">
                {fillTemplate(selected.body, productName, commission, selectedPlatform)}
              </pre>
            </div>
          )}

          {/* CTA generator */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-orange-500" />
                <h3 className="font-bold text-gray-800 text-sm">Câu CTA kết thúc video</h3>
              </div>
              <button onClick={shuffleCta}
                className="flex items-center gap-1 text-xs text-orange-500 hover:text-orange-600 font-medium">
                <RefreshCw className="w-3 h-3" /> CTA khác
              </button>
            </div>
            <div className="bg-orange-50 rounded-xl p-3 text-sm text-orange-900">
              {currentCta}
            </div>
            <button onClick={() => { navigator.clipboard.writeText(currentCta); toast({ title: "Đã copy CTA!" }); }}
              className="mt-2 text-xs text-gray-400 hover:text-orange-500 flex items-center gap-1">
              <Copy className="w-3 h-3" /> Copy CTA này
            </button>
          </div>

          {/* Platform tips */}
          <div className="grid grid-cols-3 gap-3">
            {VIDEO_TYPES.map(pt => (
              <div key={pt.key} className="bg-white rounded-xl border border-gray-100 p-3 text-center">
                <span className="text-2xl">{pt.emoji}</span>
                <p className="text-xs font-bold text-gray-700 mt-1">{pt.label}</p>
                <p className="text-[10px] text-gray-400 mt-1">
                  {pt.key === "tiktok" ? "9-60 giây tối ưu" : pt.key === "youtube" ? "30-60 giây" : "15-30 giây"}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
