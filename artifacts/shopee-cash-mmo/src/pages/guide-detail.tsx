import { useState, useEffect } from "react";
import { Link, useRoute } from "wouter";
import ReactMarkdown from "react-markdown";
import { ArrowLeft, Clock, ChevronRight, BookOpen } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface Guide {
  id: number; title: string; slug: string; content: string;
  excerpt: string | null; icon: string; category: string;
  readingTimeMinutes: number | null; coverImageUrl: string | null;
}

const CATEGORIES: Record<string, { label: string; emoji: string; color: string }> = {
  "bat-dau": { label: "Bắt đầu", emoji: "🚀", color: "bg-blue-50 text-blue-700" },
  "kiem-tien": { label: "Kiếm tiền", emoji: "💰", color: "bg-green-50 text-green-700" },
  "affiliate": { label: "Affiliate", emoji: "🔗", color: "bg-purple-50 text-purple-700" },
  "rut-tien": { label: "Rút tiền", emoji: "💳", color: "bg-orange-50 text-orange-700" },
  "meo-hay": { label: "Mẹo hay", emoji: "💡", color: "bg-yellow-50 text-yellow-700" },
};

export default function GuideDetail() {
  const [, params] = useRoute("/huong-dan/:slug");
  const slug = params?.slug;
  const [guide, setGuide] = useState<Guide | null>(null);
  const [related, setRelated] = useState<Guide[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    fetch(`${BASE}/api/guides/${slug}`)
      .then(r => { if (r.status === 404) { setNotFound(true); return null; } return r.json(); })
      .then(d => {
        if (!d) return;
        setGuide(d);
        document.title = `${d.title} — ShopeeCash MMO`;
        fetch(`${BASE}/api/guides`).then(r => r.json()).then(all => {
          setRelated((all as Guide[]).filter((g: Guide) => g.slug !== slug && g.category === d.category).slice(0, 3));
        });
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
    return () => { document.title = "ShopeeCash MMO"; };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto py-10 space-y-3">
        <div className="h-6 bg-gray-100 rounded-xl animate-pulse w-1/4" />
        <div className="h-8 bg-gray-100 rounded-xl animate-pulse w-3/4" />
        <div className="h-4 bg-gray-100 rounded-xl animate-pulse w-full" />
        <div className="h-4 bg-gray-100 rounded-xl animate-pulse w-5/6" />
      </div>
    );
  }

  if (notFound || !guide) {
    return (
      <div className="max-w-3xl mx-auto py-20 text-center">
        <BookOpen className="w-14 h-14 mx-auto text-gray-200 mb-4" />
        <h2 className="text-xl font-bold text-gray-700">Hướng dẫn không tồn tại</h2>
        <Link href="/huong-dan">
          <button className="mt-6 px-6 py-2.5 bg-orange-500 text-white rounded-xl font-semibold hover:bg-orange-600 transition-colors">
            ← Quay lại Hướng dẫn
          </button>
        </Link>
      </div>
    );
  }

  const catInfo = CATEGORIES[guide.category];

  return (
    <div className="max-w-3xl mx-auto pb-16">
      <Link href="/huong-dan">
        <button className="flex items-center gap-2 text-sm text-gray-500 hover:text-orange-500 transition-colors mb-6 mt-2">
          <ArrowLeft className="w-4 h-4" /> Quay lại Hướng dẫn
        </button>
      </Link>

      {/* Header card */}
      <div className="bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-100 rounded-2xl p-6 mb-8">
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center text-3xl shrink-0">
            {guide.icon}
          </div>
          <div className="flex-1">
            {catInfo && (
              <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${catInfo.color} mb-2 inline-block`}>
                {catInfo.emoji} {catInfo.label}
              </span>
            )}
            <h1 className="text-xl font-black text-gray-900 leading-snug">{guide.title}</h1>
            {guide.excerpt && <p className="text-sm text-gray-500 mt-1">{guide.excerpt}</p>}
            {guide.readingTimeMinutes && (
              <span className="flex items-center gap-1 text-xs text-gray-400 mt-2">
                <Clock className="w-3.5 h-3.5" /> {guide.readingTimeMinutes} phút đọc
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="prose prose-sm max-w-none
        prose-headings:font-bold prose-headings:text-gray-900
        prose-h2:text-xl prose-h2:mt-8 prose-h2:mb-3
        prose-h3:text-base prose-h3:mt-5 prose-h3:mb-2
        prose-p:text-gray-700 prose-p:leading-relaxed
        prose-a:text-orange-500 prose-a:no-underline hover:prose-a:underline
        prose-code:bg-gray-100 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-sm
        prose-pre:bg-gray-900 prose-pre:text-gray-100 prose-pre:rounded-xl prose-pre:p-4
        prose-blockquote:border-l-4 prose-blockquote:border-orange-300 prose-blockquote:pl-4 prose-blockquote:bg-orange-50 prose-blockquote:py-2 prose-blockquote:rounded-r-lg prose-blockquote:not-italic prose-blockquote:text-gray-700
        prose-ul:list-disc prose-ol:list-decimal
        prose-strong:text-gray-900 prose-strong:font-bold
        prose-table:text-sm prose-th:bg-orange-50 prose-th:font-bold prose-td:border prose-td:border-gray-200 prose-td:px-3 prose-td:py-2
        prose-img:rounded-xl">
        <ReactMarkdown>{guide.content}</ReactMarkdown>
      </div>

      {/* Related guides */}
      {related.length > 0 && (
        <div className="mt-12">
          <h3 className="text-base font-bold text-gray-900 mb-4">📚 Hướng dẫn liên quan</h3>
          <div className="grid sm:grid-cols-3 gap-3">
            {related.map(r => (
              <Link key={r.id} href={`/huong-dan/${r.slug}`}>
                <div className="group bg-white border border-gray-100 rounded-xl p-4 hover:border-orange-200 hover:shadow-md transition-all cursor-pointer">
                  <div className="text-xl mb-2">{r.icon}</div>
                  <p className="text-xs font-semibold text-gray-800 group-hover:text-orange-600 transition-colors line-clamp-2">{r.title}</p>
                  <span className="text-[10px] text-orange-500 font-semibold flex items-center gap-0.5 mt-2">
                    Đọc <ChevronRight className="w-2.5 h-2.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="mt-10 pt-6 border-t border-gray-100">
        <Link href="/huong-dan">
          <button className="flex items-center gap-2 text-sm text-orange-500 font-semibold hover:underline">
            <ArrowLeft className="w-4 h-4" /> Xem tất cả hướng dẫn
          </button>
        </Link>
      </div>
    </div>
  );
}
