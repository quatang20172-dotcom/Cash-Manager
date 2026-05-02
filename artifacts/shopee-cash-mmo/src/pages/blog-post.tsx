import { useState, useEffect } from "react";
import { Link, useRoute } from "wouter";
import ReactMarkdown from "react-markdown";
import { ArrowLeft, Eye, Calendar, BookOpen, Clock } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface Post {
  id: number; title: string; slug: string; content: string;
  excerpt: string | null; coverImageUrl: string | null;
  publishedAt: string | null; viewCount: number; authorName: string | null;
  readingTimeMinutes: number | null;
  seoTitle: string | null; seoDescription: string | null;
  seoKeywords: string | null; ogImageUrl: string | null;
  category: { id: number; name: string; color: string } | null;
}

function fmtDate(d: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("vi-VN", { day: "numeric", month: "long", year: "numeric" });
}

export default function BlogPost() {
  const [, params] = useRoute("/blog/:slug");
  const slug = params?.slug;
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    fetch(`${BASE}/api/blog/posts/${slug}`)
      .then(r => { if (r.status === 404) { setNotFound(true); return null; } return r.json(); })
      .then(d => {
        if (!d) return;
        setPost(d);
        // SEO meta tags
        document.title = d.seoTitle || d.title;
        setMeta("description", d.seoDescription || d.excerpt || "");
        setMeta("keywords", d.seoKeywords || "");
        setOgMeta("og:title", d.seoTitle || d.title);
        setOgMeta("og:description", d.seoDescription || d.excerpt || "");
        setOgMeta("og:image", d.ogImageUrl || d.coverImageUrl || "");
        setOgMeta("og:type", "article");
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));

    return () => {
      document.title = "ShopeeCash MMO";
      removeMeta("description"); removeMeta("keywords");
      removeOgMeta("og:title"); removeOgMeta("og:description");
      removeOgMeta("og:image"); removeOgMeta("og:type");
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto py-16 space-y-4">
        <div className="h-8 bg-gray-100 rounded-xl animate-pulse w-3/4" />
        <div className="h-4 bg-gray-100 rounded-xl animate-pulse w-full" />
        <div className="h-4 bg-gray-100 rounded-xl animate-pulse w-5/6" />
        <div className="h-64 bg-gray-100 rounded-2xl animate-pulse mt-6" />
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="max-w-3xl mx-auto py-20 text-center">
        <BookOpen className="w-14 h-14 mx-auto text-gray-200 mb-4" />
        <h2 className="text-xl font-bold text-gray-700">Bài viết không tồn tại</h2>
        <p className="text-gray-400 mt-2 text-sm">Bài viết này có thể đã bị xóa hoặc chưa được xuất bản.</p>
        <Link href="/blog">
          <button className="mt-6 px-6 py-2.5 bg-orange-500 text-white rounded-xl font-semibold hover:bg-orange-600 transition-colors">
            ← Quay lại Blog
          </button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto pb-16">
      <Link href="/blog">
        <button className="flex items-center gap-2 text-sm text-gray-500 hover:text-orange-500 transition-colors mb-6 mt-2">
          <ArrowLeft className="w-4 h-4" /> Quay lại Blog
        </button>
      </Link>

      {post.coverImageUrl && (
        <div className="h-64 md:h-80 rounded-2xl overflow-hidden mb-6">
          <img src={post.coverImageUrl} alt={post.title} className="w-full h-full object-cover" />
        </div>
      )}

      <div className="flex items-center gap-3 flex-wrap mb-4">
        {post.category && (
          <span className="text-xs font-bold px-3 py-1 rounded-full text-white" style={{ background: post.category.color }}>
            {post.category.name}
          </span>
        )}
        <span className="flex items-center gap-1 text-xs text-gray-400">
          <Calendar className="w-3.5 h-3.5" /> {fmtDate(post.publishedAt)}
        </span>
        <span className="flex items-center gap-1 text-xs text-gray-400">
          <Eye className="w-3.5 h-3.5" /> {post.viewCount} lượt xem
        </span>
        {post.readingTimeMinutes && (
          <span className="flex items-center gap-1 text-xs text-gray-400">
            <Clock className="w-3.5 h-3.5" /> {post.readingTimeMinutes} phút đọc
          </span>
        )}
        {post.authorName && <span className="text-xs text-gray-400">✍️ {post.authorName}</span>}
      </div>

      <h1 className="text-2xl md:text-3xl font-black text-gray-900 leading-tight mb-6">{post.title}</h1>

      {/* Keywords strip */}
      {post.seoKeywords && (
        <div className="flex flex-wrap gap-1.5 mb-6">
          {post.seoKeywords.split(",").map(k => k.trim()).filter(Boolean).map(k => (
            <span key={k} className="text-[10px] font-medium bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">#{k}</span>
          ))}
        </div>
      )}

      <div className="prose prose-sm max-w-none
        prose-headings:font-bold prose-headings:text-gray-900
        prose-h1:text-2xl prose-h2:text-xl prose-h3:text-lg
        prose-p:text-gray-700 prose-p:leading-relaxed
        prose-a:text-orange-500 prose-a:no-underline hover:prose-a:underline
        prose-code:bg-gray-100 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-code:font-mono
        prose-pre:bg-gray-900 prose-pre:text-gray-100 prose-pre:rounded-xl prose-pre:p-4
        prose-blockquote:border-l-4 prose-blockquote:border-orange-300 prose-blockquote:pl-4 prose-blockquote:text-gray-600 prose-blockquote:bg-orange-50 prose-blockquote:py-2 prose-blockquote:rounded-r-lg prose-blockquote:not-italic
        prose-ul:list-disc prose-ol:list-decimal
        prose-img:rounded-xl prose-img:shadow-md
        prose-strong:text-gray-900
        prose-table:text-sm prose-th:bg-gray-50 prose-th:font-bold prose-td:border prose-td:border-gray-200 prose-td:px-3 prose-td:py-2">
        <ReactMarkdown>{post.content}</ReactMarkdown>
      </div>

      <div className="mt-10 pt-6 border-t border-gray-100">
        <Link href="/blog">
          <button className="flex items-center gap-2 text-sm text-orange-500 font-semibold hover:underline">
            <ArrowLeft className="w-4 h-4" /> Xem tất cả bài viết
          </button>
        </Link>
      </div>
    </div>
  );
}

// Helpers for managing meta tags
function setMeta(name: string, content: string) {
  let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement;
  if (!el) { el = document.createElement("meta"); el.name = name; document.head.appendChild(el); }
  el.content = content;
}
function removeMeta(name: string) {
  document.querySelector(`meta[name="${name}"]`)?.remove();
}
function setOgMeta(property: string, content: string) {
  let el = document.querySelector(`meta[property="${property}"]`) as HTMLMetaElement;
  if (!el) { el = document.createElement("meta"); el.setAttribute("property", property); document.head.appendChild(el); }
  el.content = content;
}
function removeOgMeta(property: string) {
  document.querySelector(`meta[property="${property}"]`)?.remove();
}
