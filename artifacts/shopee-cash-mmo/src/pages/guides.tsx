import { useState, useEffect } from "react";
import { Link } from "wouter";
import { BookOpen, Clock, ChevronRight, Search, Sparkles } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface Guide {
  id: number; title: string; slug: string; excerpt: string | null;
  icon: string; category: string; readingTimeMinutes: number | null;
}

const CATEGORIES = [
  { key: "all", label: "Tất cả", emoji: "📚" },
  { key: "bat-dau", label: "Bắt đầu", emoji: "🚀" },
  { key: "kiem-tien", label: "Kiếm tiền", emoji: "💰" },
  { key: "affiliate", label: "Affiliate", emoji: "🔗" },
  { key: "rut-tien", label: "Rút tiền", emoji: "💳" },
  { key: "meo-hay", label: "Mẹo hay", emoji: "💡" },
];

const CAT_COLORS: Record<string, string> = {
  "bat-dau": "bg-blue-50 text-blue-700 border-blue-100",
  "kiem-tien": "bg-green-50 text-green-700 border-green-100",
  "affiliate": "bg-purple-50 text-purple-700 border-purple-100",
  "rut-tien": "bg-orange-50 text-orange-700 border-orange-100",
  "meo-hay": "bg-yellow-50 text-yellow-700 border-yellow-100",
};

export default function GuidesPage() {
  const [guides, setGuides] = useState<Guide[]>([]);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch(`${BASE}/api/guides`)
      .then(r => r.json())
      .then(setGuides)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const catLabel = (key: string) => CATEGORIES.find(c => c.key === key)?.label ?? key;
  const catEmoji = (key: string) => CATEGORIES.find(c => c.key === key)?.emoji ?? "📖";

  const filtered = guides.filter(g => {
    const matchCat = cat === "all" || g.category === cat;
    const matchSearch = !search || g.title.toLowerCase().includes(search.toLowerCase()) ||
      (g.excerpt ?? "").toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <div className="max-w-5xl mx-auto pb-16">
      {/* Hero */}
      <div className="bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-100 rounded-2xl p-8 mb-8 text-center">
        <div className="text-4xl mb-3">📚</div>
        <h1 className="text-2xl font-black text-gray-900 mb-2">Trung tâm Hướng dẫn</h1>
        <p className="text-gray-500 text-sm max-w-md mx-auto">
          Mọi thứ bạn cần biết để bắt đầu kiếm tiền với ShopeeCash MMO — từ cơ bản đến nâng cao.
        </p>
        {/* Search */}
        <div className="mt-5 relative max-w-sm mx-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tìm hướng dẫn..."
            className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 shadow-sm"
          />
        </div>
      </div>

      <div className="flex gap-6">
        {/* Sidebar categories */}
        <aside className="hidden md:flex flex-col w-44 shrink-0 gap-1">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2 mb-1">Danh mục</p>
          {CATEGORIES.map(c => (
            <button key={c.key} onClick={() => setCat(c.key)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-left transition-all ${
                cat === c.key ? "bg-orange-500 text-white shadow-md shadow-orange-100" : "text-gray-600 hover:bg-gray-100"
              }`}>
              <span>{c.emoji}</span> {c.label}
            </button>
          ))}
          <div className="mt-4 p-3 bg-orange-50 rounded-xl border border-orange-100">
            <p className="text-xs font-bold text-orange-700 mb-1">💬 Cần hỗ trợ?</p>
            <p className="text-[10px] text-orange-600">Xem thêm tại trang FAQ</p>
            <Link href="/faq">
              <button className="mt-2 text-[10px] font-semibold text-orange-600 hover:text-orange-700 underline">
                Đến trang FAQ →
              </button>
            </Link>
          </div>
        </aside>

        {/* Main content */}
        <div className="flex-1 min-w-0">
          {/* Mobile category tabs */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-5 md:hidden pb-1">
            {CATEGORIES.map(c => (
              <button key={c.key} onClick={() => setCat(c.key)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                  cat === c.key ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600"
                }`}>
                {c.emoji} {c.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid sm:grid-cols-2 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-36 bg-gray-100 rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Không tìm thấy hướng dẫn nào.</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {filtered.map(g => (
                <Link key={g.id} href={`/huong-dan/${g.slug}`}>
                  <div className="group bg-white border border-gray-100 rounded-2xl p-5 hover:border-orange-200 hover:shadow-lg hover:shadow-orange-50 transition-all cursor-pointer h-full">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-orange-50 flex items-center justify-center text-2xl shrink-0 group-hover:bg-orange-100 transition-colors">
                        {g.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${CAT_COLORS[g.category] ?? "bg-gray-50 text-gray-600 border-gray-100"}`}>
                            {catEmoji(g.category)} {catLabel(g.category)}
                          </span>
                        </div>
                        <h3 className="font-bold text-sm text-gray-900 mb-1 group-hover:text-orange-600 transition-colors line-clamp-2">
                          {g.title}
                        </h3>
                        {g.excerpt && (
                          <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">{g.excerpt}</p>
                        )}
                        <div className="flex items-center gap-3 mt-2">
                          {g.readingTimeMinutes && (
                            <span className="text-[10px] text-gray-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {g.readingTimeMinutes} phút
                            </span>
                          )}
                          <span className="text-[10px] text-orange-500 font-semibold flex items-center gap-0.5 ml-auto">
                            Đọc ngay <ChevronRight className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
