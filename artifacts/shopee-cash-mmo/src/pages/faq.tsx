import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Search, ChevronDown, ChevronUp, MessageCircle, BookOpen } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface Faq { id: number; question: string; answer: string; category: string; order: number; }

const CATEGORIES = [
  { key: "all", label: "Tất cả", emoji: "💬" },
  { key: "tong-quan", label: "Tổng quan", emoji: "ℹ️" },
  { key: "cashback", label: "Cashback", emoji: "💸" },
  { key: "thanh-toan", label: "Thanh toán", emoji: "💳" },
  { key: "tai-khoan", label: "Tài khoản", emoji: "👤" },
  { key: "seller", label: "Dành cho Seller", emoji: "🏪" },
];

function FaqItem({ faq, defaultOpen = false }: { faq: Faq; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`border rounded-2xl overflow-hidden transition-all ${open ? "border-orange-200 shadow-sm shadow-orange-50" : "border-gray-100"}`}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-gray-50 transition-colors gap-3"
      >
        <span className="font-semibold text-sm text-gray-800 leading-snug">{faq.question}</span>
        <span className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center transition-colors ${open ? "bg-orange-100 text-orange-500" : "bg-gray-100 text-gray-400"}`}>
          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </span>
      </button>
      {open && (
        <div className="px-5 pb-5 pt-0">
          <div className="w-full h-px bg-orange-100 mb-4" />
          <p className="text-sm text-gray-600 leading-relaxed">{faq.answer}</p>
        </div>
      )}
    </div>
  );
}

export default function FaqPage() {
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch(`${BASE}/api/guides/faqs/list`)
      .then(r => r.json()).then(setFaqs).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const filtered = faqs.filter(f => {
    const matchCat = cat === "all" || f.category === cat;
    const matchSearch = !search || f.question.toLowerCase().includes(search.toLowerCase()) ||
      f.answer.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const groupByCat = (items: Faq[]) => {
    const groups: Record<string, Faq[]> = {};
    items.forEach(f => { (groups[f.category] ??= []).push(f); });
    return groups;
  };

  return (
    <div className="max-w-3xl mx-auto pb-16">
      {/* Hero */}
      <div className="bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-100 rounded-2xl p-8 mb-8 text-center">
        <div className="text-4xl mb-3">❓</div>
        <h1 className="text-2xl font-black text-gray-900 mb-2">Câu hỏi thường gặp</h1>
        <p className="text-gray-500 text-sm max-w-md mx-auto">
          Giải đáp nhanh những thắc mắc phổ biến về ShopeeCash MMO.
        </p>
        <div className="mt-5 relative max-w-sm mx-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tìm câu hỏi..."
            className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 shadow-sm"
          />
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-6 pb-1">
        {CATEGORIES.map(c => (
          <button key={c.key} onClick={() => setCat(c.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
              cat === c.key ? "bg-orange-500 text-white shadow-sm" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}>
            {c.emoji} {c.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => <div key={i} className="h-14 bg-gray-100 rounded-2xl animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center text-gray-400">
          <MessageCircle className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Không tìm thấy câu hỏi nào.</p>
        </div>
      ) : cat === "all" && !search ? (
        // Group by category when showing all
        <div className="space-y-8">
          {Object.entries(groupByCat(filtered)).map(([catKey, items]) => {
            const catInfo = CATEGORIES.find(c => c.key === catKey);
            return (
              <div key={catKey}>
                <h2 className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-3">
                  <span>{catInfo?.emoji}</span> {catInfo?.label ?? catKey}
                  <span className="text-xs font-normal text-gray-400">({items.length})</span>
                </h2>
                <div className="space-y-2">
                  {items.map((f, i) => <FaqItem key={f.id} faq={f} defaultOpen={i === 0 && catKey === "tong-quan"} />)}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(f => <FaqItem key={f.id} faq={f} />)}
        </div>
      )}

      {/* CTA */}
      <div className="mt-12 bg-white border border-gray-100 rounded-2xl p-6 text-center">
        <BookOpen className="w-8 h-8 mx-auto text-orange-400 mb-3" />
        <p className="font-bold text-gray-800 text-sm mb-1">Không tìm thấy câu trả lời?</p>
        <p className="text-xs text-gray-500 mb-4">Xem thêm tại Trung tâm Hướng dẫn hoặc liên hệ hỗ trợ.</p>
        <Link href="/huong-dan">
          <button className="px-5 py-2.5 bg-orange-500 text-white text-sm font-bold rounded-xl hover:bg-orange-600 transition-colors">
            Xem Hướng dẫn chi tiết
          </button>
        </Link>
      </div>
    </div>
  );
}
