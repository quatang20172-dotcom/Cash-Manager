import { useState, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Search, CheckCircle2, AlertCircle, TrendingUp, Zap, Copy, ChevronDown, ChevronUp,
  BarChart2, Star, Clock, RefreshCw, Target, Eye, FileText
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }
function authH() { return { Authorization: `Bearer ${getToken()}` }; }

const CATEGORIES = [
  { key: "thoi-trang", label: "👗 Thời trang" },
  { key: "dien-tu", label: "📱 Điện tử" },
  { key: "lam-dep", label: "💄 Làm đẹp" },
  { key: "phu-kien", label: "👜 Phụ kiện" },
  { key: "gia-dung", label: "🏠 Gia dụng" },
  { key: "the-thao", label: "⚽ Thể thao" },
  { key: "sach", label: "📚 Sách" },
  { key: "do-an", label: "🍜 Đồ ăn" },
];

const VOLUME_CONFIG: Record<string, { label: string; color: string; bar: string }> = {
  high:   { label: "Cao", color: "text-green-600", bar: "bg-green-500" },
  medium: { label: "TB", color: "text-yellow-600", bar: "bg-yellow-400" },
  low:    { label: "Thấp", color: "text-gray-400", bar: "bg-gray-300" },
};
const COMP_CONFIG: Record<string, { label: string; color: string }> = {
  high:   { label: "Cạnh tranh cao", color: "text-red-500" },
  medium: { label: "Cạnh tranh TB", color: "text-yellow-600" },
  low:    { label: "Ít cạnh tranh", color: "text-green-600" },
};

type Keyword = {
  id: number; keyword: string; category: string;
  volume: string; competition: string; platform: string; tips: string | null;
};

function seoScore(title: string, description: string, content: string) {
  const checks = [
    { label: "Tiêu đề 30-60 ký tự", pass: title.length >= 30 && title.length <= 60, val: `${title.length} ký tự` },
    { label: "Tiêu đề có từ khóa", pass: title.trim().split(/\s+/).length >= 3, val: title.trim().split(/\s+/).length >= 3 ? "✓" : "Cần thêm từ khóa" },
    { label: "Mô tả 80-160 ký tự", pass: description.length >= 80 && description.length <= 160, val: `${description.length} ký tự` },
    { label: "Nội dung ≥ 200 ký tự", pass: content.length >= 200, val: `${content.length} ký tự` },
    { label: "Có emoji trong tiêu đề", pass: /\p{Emoji}/u.test(title), val: /\p{Emoji}/u.test(title) ? "✓" : "Thêm emoji thu hút" },
    { label: "Có giá / % hoàn tiền", pass: /\d+[\d%,.]/.test(content + description), val: /\d+[\d%,.]/.test(content + description) ? "✓" : "Thêm số liệu cụ thể" },
  ];
  const score = Math.round((checks.filter(c => c.pass).length / checks.length) * 100);
  return { checks, score };
}

export default function SellerSeo() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [kwCategory, setKwCategory] = useState("thoi-trang");
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [kwLoading, setKwLoading] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");

  const loadKeywords = useCallback(async () => {
    setKwLoading(true);
    try {
      const r = await fetch(`${BASE}/api/content/keywords?category=${kwCategory}`, { headers: authH() });
      if (r.ok) setKeywords(await r.json());
    } finally { setKwLoading(false); }
  }, [kwCategory]);

  const copyKw = (kw: string) => {
    navigator.clipboard.writeText(kw);
    toast({ title: "Đã copy từ khóa!" });
  };

  const { checks, score } = seoScore(title, description, content);
  const scoreColor = score >= 80 ? "text-green-600" : score >= 50 ? "text-yellow-600" : "text-red-500";
  const scoreBg = score >= 80 ? "from-green-400 to-green-600" : score >= 50 ? "from-yellow-400 to-yellow-600" : "from-red-400 to-red-500";

  if (!user) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg">
          <Search className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-xl font-black text-gray-900">Công cụ SEO Nội dung</h1>
          <p className="text-sm text-gray-500">Tối ưu hóa nội dung sản phẩm & caption để tăng tìm kiếm tự nhiên</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT: Keyword suggestions */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="w-4 h-4 text-blue-500" />
              <h2 className="font-bold text-gray-800">Từ khóa gợi ý theo ngành</h2>
            </div>

            <div className="flex gap-2 mb-4">
              <select
                value={kwCategory}
                onChange={e => setKwCategory(e.target.value)}
                className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
              >
                {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
              <Button onClick={loadKeywords} disabled={kwLoading} size="sm"
                className="bg-blue-500 hover:bg-blue-600 text-white rounded-xl">
                {kwLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              </Button>
            </div>

            {keywords.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <Search className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Chọn ngành hàng và nhấn tìm kiếm</p>
              </div>
            ) : (
              <div className="space-y-2">
                {keywords.map(kw => {
                  const vol = VOLUME_CONFIG[kw.volume] ?? VOLUME_CONFIG.medium;
                  const comp = COMP_CONFIG[kw.competition] ?? COMP_CONFIG.medium;
                  const isOpen = expanded === kw.id;
                  return (
                    <div key={kw.id} className="border border-gray-100 rounded-xl overflow-hidden">
                      <button
                        onClick={() => setExpanded(isOpen ? null : kw.id)}
                        className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 transition-colors text-left"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm text-gray-800 truncate">{kw.keyword}</span>
                            <Badge className={`text-[10px] px-1.5 py-0 ${vol.color} bg-opacity-10 border-0`}>
                              {vol.label}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-3 mt-1">
                            <div className="flex items-center gap-1">
                              <div className={`w-12 h-1.5 rounded-full bg-gray-100`}>
                                <div className={`h-full rounded-full ${vol.bar}`}
                                  style={{ width: kw.volume === "high" ? "100%" : kw.volume === "medium" ? "60%" : "30%" }} />
                              </div>
                              <span className={`text-[10px] ${vol.color}`}>Lượng tìm</span>
                            </div>
                            <span className={`text-[10px] ${comp.color}`}>{comp.label}</span>
                            <span className="text-[10px] text-gray-400">{kw.platform}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={e => { e.stopPropagation(); copyKw(kw.keyword); }}
                            className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-400 hover:text-blue-500 transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {isOpen ? <ChevronUp className="w-3.5 h-3.5 text-gray-400" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400" />}
                        </div>
                      </button>
                      {isOpen && kw.tips && (
                        <div className="px-3 pb-3">
                          <div className="bg-blue-50 rounded-lg p-2.5 flex items-start gap-2">
                            <Zap className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
                            <p className="text-xs text-blue-700">{kw.tips}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Best time tips */}
          <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-2xl border border-indigo-100 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-indigo-500" />
              <h3 className="font-bold text-indigo-800 text-sm">Giờ vàng đăng bài</h3>
            </div>
            {[
              { platform: "Facebook", times: "7-9h, 12h, 19-22h", emoji: "📘" },
              { platform: "TikTok", times: "6-9h, 12-13h, 19-23h", emoji: "🎵" },
              { platform: "Zalo", times: "8-10h, 12h, 20-21h", emoji: "💬" },
            ].map(t => (
              <div key={t.platform} className="flex items-center gap-2 mb-2">
                <span className="text-lg w-6">{t.emoji}</span>
                <div>
                  <span className="text-xs font-semibold text-indigo-700">{t.platform}: </span>
                  <span className="text-xs text-indigo-600">{t.times}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT: Content Scorer */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-orange-500" />
                <h2 className="font-bold text-gray-800">Chấm điểm SEO nội dung</h2>
              </div>
              <div className="flex items-center gap-2">
                <div className={`text-2xl font-black ${scoreColor}`}>{score}</div>
                <div className="text-xs text-gray-400">/100</div>
              </div>
            </div>

            <div className="w-full h-2 bg-gray-100 rounded-full mb-4 overflow-hidden">
              <div className={`h-full rounded-full bg-gradient-to-r ${scoreBg} transition-all duration-500`}
                style={{ width: `${score}%` }} />
            </div>

            <div className="space-y-3 mb-4">
              {checks.map(c => (
                <div key={c.label} className="flex items-start gap-2">
                  {c.pass
                    ? <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                    : <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />}
                  <div className="flex-1">
                    <span className={`text-xs font-medium ${c.pass ? "text-gray-700" : "text-red-600"}`}>{c.label}</span>
                    <span className="text-[10px] text-gray-400 ml-1">({c.val})</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">
                  <FileText className="inline w-3 h-3 mr-1" />Tiêu đề sản phẩm/bài đăng
                </label>
                <Input
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Ví dụ: 🔥 Váy đầm dự tiệc cao cấp - Hoàn 12% qua SCM"
                  className="text-sm rounded-xl"
                />
                <div className="flex justify-between mt-1">
                  <span className="text-[10px] text-gray-400">Tối ưu: 30-60 ký tự</span>
                  <span className={`text-[10px] font-medium ${title.length > 60 ? "text-red-500" : title.length >= 30 ? "text-green-600" : "text-gray-400"}`}>
                    {title.length}/60
                  </span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">
                  <Eye className="inline w-3 h-3 mr-1" />Meta description / Caption ngắn
                </label>
                <Textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Mô tả ngắn 80-160 ký tự xuất hiện trong kết quả tìm kiếm..."
                  rows={3}
                  className="text-sm rounded-xl resize-none"
                />
                <div className="flex justify-between mt-1">
                  <span className="text-[10px] text-gray-400">Tối ưu: 80-160 ký tự</span>
                  <span className={`text-[10px] font-medium ${description.length > 160 ? "text-red-500" : description.length >= 80 ? "text-green-600" : "text-gray-400"}`}>
                    {description.length}/160
                  </span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">
                  <BarChart2 className="inline w-3 h-3 mr-1" />Nội dung đầy đủ
                </label>
                <Textarea
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  placeholder="Dán toàn bộ nội dung bài đăng hoặc mô tả sản phẩm vào đây..."
                  rows={5}
                  className="text-sm rounded-xl resize-none"
                />
                <div className="text-[10px] text-gray-400 mt-1">{content.length} ký tự · {content.trim().split(/\s+/).filter(Boolean).length} từ</div>
              </div>
            </div>

            {score === 100 && (
              <div className="mt-4 bg-green-50 border border-green-200 rounded-xl p-3 flex items-center gap-2">
                <Star className="w-4 h-4 text-green-500" />
                <p className="text-xs text-green-700 font-semibold">Nội dung đã tối ưu SEO hoàn hảo! 🎉</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SEO Tips */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h2 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-orange-500" />
          Mẹo SEO cho Seller Affiliate
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { t: "Đặt từ khóa ở đầu tiêu đề", d: "Từ khóa chính nên xuất hiện trong 3 từ đầu của tiêu đề. VD: 'Váy đầm dự tiệc cao cấp...' thay vì 'Sản phẩm thời trang mới...'", icon: "🎯" },
            { t: "Sử dụng con số cụ thể", d: "Tiêu đề có số liệu cụ thể thu hút click hơn 36%. VD: 'Hoàn 12% tiền mặt', 'Giao trong 2 giờ', 'Giảm 50%'.", icon: "🔢" },
            { t: "Thêm emoji chiến lược", d: "Emoji đầu tiêu đề tăng CTR 25-30%. Dùng emoji liên quan đến sản phẩm và cảm xúc: 🔥 hot, 💎 cao cấp, ⚡ nhanh.", icon: "✨" },
            { t: "Hashtag đúng số lượng", d: "Facebook: 2-3 hashtag. TikTok: 3-5 hashtag (mix trending + niche). Zalo: không cần hashtag. Nhiều quá sẽ bị giảm reach.", icon: "#️⃣" },
          ].map(tip => (
            <div key={tip.t} className="flex gap-3 p-4 bg-gray-50 rounded-xl">
              <span className="text-2xl shrink-0">{tip.icon}</span>
              <div>
                <p className="text-sm font-semibold text-gray-800">{tip.t}</p>
                <p className="text-xs text-gray-500 mt-1">{tip.d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
