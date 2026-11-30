import { useState, useEffect, useCallback, useRef } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Link } from "wouter";
import MDEditor from "@uiw/react-md-editor";
import "@uiw/react-md-editor/markdown-editor.css";
import "@uiw/react-markdown-preview/markdown.css";
import {
  Plus, Trash2, Edit2, Eye, Globe, FileText, Archive,
  ArrowLeft, Save, Sparkles, Search, Tag, Image as ImageIcon,
  Info, CheckCircle2, AlertCircle, Clock, BarChart2, X
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function api(path: string) { return `${BASE}/api/blog${path}`; }
function getToken() { return localStorage.getItem("token"); }
function authH() { return { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" }; }

interface Post {
  id: number; title: string; slug: string; status: string;
  viewCount: number; publishedAt: string | null; updatedAt: string;
  authorName: string | null; categoryId: number | null;
  readingTimeMinutes: number | null; seoTitle: string | null;
}
interface Category { id: number; name: string; slug: string; color: string; }

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  published: { label: "Đã đăng", color: "bg-green-100 text-green-700" },
  draft: { label: "Nháp", color: "bg-yellow-100 text-yellow-700" },
  archived: { label: "Lưu trữ", color: "bg-gray-100 text-gray-600" },
};

// ── SEO Score Indicator ──────────────────────────────────────────
function SeoScore({ title, description, keywords }: { title: string; description: string; keywords: string }) {
  const checks = [
    { label: "SEO Title (50-60 ký tự)", pass: title.length >= 50 && title.length <= 60, val: `${title.length} ký tự` },
    { label: "Meta Description (140-160 ký tự)", pass: description.length >= 140 && description.length <= 160, val: `${description.length} ký tự` },
    { label: "Keywords (≥3 từ khóa)", pass: keywords.split(",").filter(k => k.trim()).length >= 3, val: `${keywords.split(",").filter(k => k.trim()).length} từ khóa` },
  ];
  const score = Math.round((checks.filter(c => c.pass).length / checks.length) * 100);
  const color = score >= 67 ? "text-green-600" : score >= 33 ? "text-yellow-600" : "text-red-500";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-bold text-gray-600">SEO Score</span>
        <span className={`text-lg font-black ${color}`}>{score}%</span>
      </div>
      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${score}%`, background: score >= 67 ? "#22c55e" : score >= 33 ? "#eab308" : "#ef4444" }} />
      </div>
      <div className="space-y-1.5 mt-3">
        {checks.map(c => (
          <div key={c.label} className="flex items-start gap-2 text-xs">
            {c.pass
              ? <CheckCircle2 className="w-3.5 h-3.5 text-green-500 shrink-0 mt-0.5" />
              : <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />}
            <span className={c.pass ? "text-gray-600" : "text-red-500"}>{c.label} ({c.val})</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Google Snippet Preview ───────────────────────────────────────
function SnippetPreview({ title, description, slug }: { title: string; description: string; slug: string }) {
  const displayTitle = title || "Tiêu đề SEO...";
  const displayDesc = description || "Mô tả meta của bài viết sẽ xuất hiện ở đây...";
  const displayUrl = `${window.location.origin}/blog/${slug || "url-bai-viet"}`;

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-1">
      <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wide mb-2">Google Snippet Preview</p>
      <p className="text-[13px] text-blue-700 font-medium leading-snug line-clamp-1 hover:underline cursor-default">{displayTitle}</p>
      <p className="text-[11px] text-green-700">{displayUrl}</p>
      <p className="text-[12px] text-gray-600 leading-snug line-clamp-2">{displayDesc}</p>
    </div>
  );
}

// ── Keyword Tag Input ────────────────────────────────────────────
function KeywordInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [input, setInput] = useState("");
  const tags = value.split(",").map(k => k.trim()).filter(Boolean);

  function addTag(tag: string) {
    const t = tag.trim();
    if (!t || tags.includes(t)) return;
    onChange([...tags, t].join(", "));
    setInput("");
  }

  function removeTag(tag: string) {
    onChange(tags.filter(t => t !== tag).join(", "));
  }

  return (
    <div className="border border-gray-200 rounded-xl p-2 flex flex-wrap gap-1.5 min-h-[42px] focus-within:ring-2 focus-within:ring-orange-200">
      {tags.map(t => (
        <span key={t} className="flex items-center gap-1 bg-orange-50 text-orange-700 text-xs font-medium px-2 py-0.5 rounded-full">
          {t}
          <button type="button" onClick={() => removeTag(t)} className="hover:text-red-500"><X className="w-2.5 h-2.5" /></button>
        </span>
      ))}
      <input
        value={input}
        onChange={e => setInput(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(input); } }}
        placeholder={tags.length === 0 ? "Nhập keyword, nhấn Enter..." : ""}
        className="flex-1 min-w-[120px] text-xs outline-none bg-transparent"
      />
    </div>
  );
}

// ── Post Editor (full page) ──────────────────────────────────────
function PostEditor({ postId, categories, onDone }: { postId: number | null; categories: Category[]; onDone: () => void }) {
  const [form, setForm] = useState({
    title: "", content: "", excerpt: "", coverImageUrl: "",
    categoryId: "", status: "draft",
    seoTitle: "", seoDescription: "", seoKeywords: "", ogImageUrl: "",
  });
  const [activeTab, setActiveTab] = useState<"content" | "seo">("content");
  const [saving, setSaving] = useState(false);
  const [loadingPost, setLoadingPost] = useState(!!postId);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [aiReadability, setAiReadability] = useState<{ score: number; note: string } | null>(null);
  const [aiSuccess, setAiSuccess] = useState(false);

  useEffect(() => {
    if (!postId) return;
    fetch(api(`/admin/posts/${postId}`), { headers: authH() })
      .then(r => r.json())
      .then(d => {
        setForm({
          title: d.title ?? "",
          content: d.content ?? "",
          excerpt: d.excerpt ?? "",
          coverImageUrl: d.coverImageUrl ?? "",
          categoryId: d.categoryId ? String(d.categoryId) : "",
          status: d.status ?? "draft",
          seoTitle: d.seoTitle ?? "",
          seoDescription: d.seoDescription ?? "",
          seoKeywords: d.seoKeywords ?? "",
          ogImageUrl: d.ogImageUrl ?? "",
        });
      })
      .finally(() => setLoadingPost(false));
  }, [postId]);

  async function submit(publishNow = false) {
    setSaving(true);
    try {
      const body = {
        ...form,
        categoryId: form.categoryId ? parseInt(form.categoryId) : null,
        status: publishNow ? "published" : form.status,
      };
      const url = postId ? api(`/admin/posts/${postId}`) : api("/admin/posts");
      const method = postId ? "PUT" : "POST";
      const res = await fetch(url, { method, headers: authH(), body: JSON.stringify(body) });
      if (res.ok) onDone();
    } finally { setSaving(false); }
  }

  async function generateAiSeo() {
    if (!form.title && !form.content) return;
    setAiLoading(true);
    setAiSuccess(false);
    try {
      const catName = categories.find(c => String(c.id) === form.categoryId)?.name;
      const res = await fetch(api("/admin/ai-seo"), {
        method: "POST",
        headers: authH(),
        body: JSON.stringify({ title: form.title, content: form.content, category: catName }),
      });
      if (!res.ok) throw new Error("AI error");
      const data = await res.json();
      setForm(f => ({
        ...f,
        seoTitle: data.seoTitle || f.seoTitle,
        seoDescription: data.seoDescription || f.seoDescription,
        seoKeywords: data.keywords?.join(", ") || f.seoKeywords,
      }));
      setAiSuggestions(data.suggestions ?? []);
      setAiReadability(data.readabilityScore ? { score: data.readabilityScore, note: data.readabilityNote } : null);
      setAiSuccess(true);
      setActiveTab("seo");
    } catch {
      alert("AI SEO gặp lỗi, vui lòng thử lại.");
    } finally { setAiLoading(false); }
  }

  const wordCount = form.content.trim().split(/\s+/).filter(Boolean).length;
  const readingTime = Math.max(1, Math.round(wordCount / 200));

  if (loadingPost) return <div className="py-16 text-center text-gray-400 animate-pulse">Đang tải bài viết...</div>;

  return (
    <div className="space-y-4">
      {/* Top bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <button onClick={onDone} className="flex items-center gap-2 text-sm text-gray-500 hover:text-orange-500 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Quay lại danh sách
        </button>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-gray-400 bg-gray-50 px-2 py-1 rounded-lg">
            <Clock className="inline w-3 h-3 mr-1" />{readingTime} phút đọc · {wordCount} từ
          </span>
          <button onClick={generateAiSeo} disabled={aiLoading || (!form.title && !form.content)}
            className="flex items-center gap-1.5 px-3 py-2 border border-purple-200 bg-purple-50 text-purple-700 rounded-xl text-xs font-bold hover:bg-purple-100 disabled:opacity-50 transition-colors">
            <Sparkles className="w-3.5 h-3.5" />
            {aiLoading ? "Đang phân tích..." : aiSuccess ? "✓ AI SEO done" : "🤖 AI tạo SEO"}
          </button>
          <button onClick={() => submit(false)} disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors">
            <Save className="w-3.5 h-3.5" /> {saving ? "Đang lưu..." : "Lưu nháp"}
          </button>
          <button onClick={() => submit(true)} disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 disabled:opacity-50 transition-colors shadow-md shadow-orange-100">
            <Globe className="w-3.5 h-3.5" /> Xuất bản
          </button>
        </div>
      </div>

      {/* Title */}
      <input
        value={form.title}
        onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
        placeholder="Tiêu đề bài viết..."
        className="w-full text-2xl font-black text-gray-900 placeholder-gray-300 border-0 border-b border-gray-100 pb-3 focus:outline-none focus:border-orange-300 bg-transparent"
      />

      {/* Meta row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Danh mục</label>
          <select value={form.categoryId} onChange={e => setForm(f => ({ ...f, categoryId: e.target.value }))}
            className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-orange-200">
            <option value="">Không có</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Ảnh bìa (URL)</label>
          <input value={form.coverImageUrl} onChange={e => setForm(f => ({ ...f, coverImageUrl: e.target.value }))}
            placeholder="https://..."
            className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200" />
        </div>
        <div className="col-span-2">
          <label className="text-xs text-gray-500 mb-1 block">Mô tả ngắn (excerpt)</label>
          <input value={form.excerpt} onChange={e => setForm(f => ({ ...f, excerpt: e.target.value }))}
            placeholder="Tóm tắt ngắn hiện trên listing..."
            className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200" />
        </div>
      </div>

      {/* Cover preview */}
      {form.coverImageUrl && (
        <div className="h-28 rounded-xl overflow-hidden border border-gray-100">
          <img src={form.coverImageUrl} alt="Cover" className="w-full h-full object-cover" onError={e => (e.currentTarget.style.display = "none")} />
        </div>
      )}

      {/* Content / SEO Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
        <button onClick={() => setActiveTab("content")}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${activeTab === "content" ? "bg-white text-gray-800 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
          ✍️ Nội dung
        </button>
        <button onClick={() => setActiveTab("seo")}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 ${activeTab === "seo" ? "bg-white text-gray-800 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
          🔍 SEO {aiSuccess && <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block" />}
        </button>
      </div>

      {/* Content Editor */}
      {activeTab === "content" && (
        <div data-color-mode="light">
          <MDEditor
            value={form.content}
            onChange={v => setForm(f => ({ ...f, content: v ?? "" }))}
            height={480}
            preview="live"
            style={{ borderRadius: 12, overflow: "hidden" }}
          />
        </div>
      )}

      {/* SEO Panel */}
      {activeTab === "seo" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: inputs */}
          <div className="space-y-4">
            {/* AI Suggestions */}
            {aiSuggestions.length > 0 && (
              <div className="bg-purple-50 border border-purple-100 rounded-xl p-4">
                <p className="text-xs font-bold text-purple-700 flex items-center gap-1.5 mb-2">
                  <Sparkles className="w-3.5 h-3.5" /> Gợi ý từ AI
                </p>
                <ul className="space-y-1.5">
                  {aiSuggestions.map((s, i) => (
                    <li key={i} className="text-xs text-purple-700 flex items-start gap-1.5">
                      <span className="shrink-0 font-bold">{i + 1}.</span> {s}
                    </li>
                  ))}
                </ul>
                {aiReadability && (
                  <div className="mt-3 pt-3 border-t border-purple-100 flex items-center gap-2">
                    <BarChart2 className="w-3.5 h-3.5 text-purple-600" />
                    <span className="text-xs text-purple-700">Độ dễ đọc: <strong>{aiReadability.score}/100</strong> — {aiReadability.note}</span>
                  </div>
                )}
              </div>
            )}

            {/* SEO Title */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-gray-500 font-medium">SEO Title</label>
                <span className={`text-[10px] font-bold ${form.seoTitle.length > 60 ? "text-red-500" : form.seoTitle.length >= 50 ? "text-green-500" : "text-gray-400"}`}>
                  {form.seoTitle.length}/60
                </span>
              </div>
              <input value={form.seoTitle} onChange={e => setForm(f => ({ ...f, seoTitle: e.target.value }))}
                placeholder="Tiêu đề xuất hiện trên Google (50-60 ký tự)..."
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200" />
            </div>

            {/* SEO Description */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-gray-500 font-medium">Meta Description</label>
                <span className={`text-[10px] font-bold ${form.seoDescription.length > 160 ? "text-red-500" : form.seoDescription.length >= 140 ? "text-green-500" : "text-gray-400"}`}>
                  {form.seoDescription.length}/160
                </span>
              </div>
              <textarea value={form.seoDescription} onChange={e => setForm(f => ({ ...f, seoDescription: e.target.value }))}
                rows={3} placeholder="Mô tả hiện trên kết quả Google (140-160 ký tự)..."
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200 resize-none" />
            </div>

            {/* Keywords */}
            <div>
              <label className="text-xs text-gray-500 font-medium mb-1 block">Từ khóa SEO</label>
              <KeywordInput value={form.seoKeywords} onChange={v => setForm(f => ({ ...f, seoKeywords: v }))} />
              <p className="text-[10px] text-gray-400 mt-1">Nhấn Enter hoặc dấu phẩy để thêm từ khóa</p>
            </div>

            {/* OG Image */}
            <div>
              <label className="text-xs text-gray-500 font-medium mb-1 block">OG Image (dùng cho share Facebook/Zalo)</label>
              <input value={form.ogImageUrl} onChange={e => setForm(f => ({ ...f, ogImageUrl: e.target.value }))}
                placeholder="https://... (để trống sẽ dùng ảnh bìa)"
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200" />
              {(form.ogImageUrl || form.coverImageUrl) && (
                <div className="mt-2 h-20 rounded-lg overflow-hidden border border-gray-100">
                  <img src={form.ogImageUrl || form.coverImageUrl} alt="OG Image preview" className="w-full h-full object-cover"
                    onError={e => (e.currentTarget.style.display = "none")} />
                </div>
              )}
            </div>
          </div>

          {/* Right: previews + score */}
          <div className="space-y-4">
            <SnippetPreview
              title={form.seoTitle || form.title}
              description={form.seoDescription}
              slug={form.title ? form.title.toLowerCase().replace(/\s+/g, "-").slice(0, 50) : ""}
            />
            <SeoScore title={form.seoTitle} description={form.seoDescription} keywords={form.seoKeywords} />

            {/* AI button in SEO tab too */}
            <button onClick={generateAiSeo} disabled={aiLoading || (!form.title && !form.content)}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl text-sm font-bold hover:opacity-90 disabled:opacity-50 transition-all shadow-md shadow-purple-100">
              <Sparkles className="w-4 h-4" />
              {aiLoading ? "AI đang phân tích nội dung..." : "🤖 AI tự động tạo SEO"}
            </button>
            <p className="text-[10px] text-gray-400 text-center">AI sẽ phân tích tiêu đề & nội dung bài viết để đề xuất SEO tối ưu</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Admin Blog Page ──────────────────────────────────────────
export default function AdminBlog() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [view, setView] = useState<"list" | "editor">("list");
  const [editingId, setEditingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const params = statusFilter !== "all" ? `?status=${statusFilter}` : "";
    const [postsRes, catsRes] = await Promise.all([
      fetch(api(`/admin/posts${params}`), { headers: authH() }),
      fetch(api("/admin/categories"), { headers: authH() }),
    ]);
    if (postsRes.ok) setPosts(await postsRes.json());
    if (catsRes.ok) setCategories(await catsRes.json());
  }, [statusFilter]);

  useEffect(() => { if (view === "list") load(); }, [view, load]);

  async function deletePost(id: number) {
    if (!confirm("Xoá bài viết này?")) return;
    await fetch(api(`/admin/posts/${id}`), { method: "DELETE", headers: authH() });
    setPosts(prev => prev.filter(p => p.id !== id));
  }

  if (view === "editor") {
    return (
      <AdminLayout>
        <div className="max-w-5xl mx-auto">
          <PostEditor postId={editingId} categories={categories} onDone={() => { setView("list"); setEditingId(null); }} />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">📝 Quản lý Blog</h1>
            <p className="text-sm text-gray-500 mt-0.5">{posts.length} bài viết</p>
          </div>
          <button onClick={() => { setEditingId(null); setView("editor"); }}
            className="flex items-center gap-1.5 px-4 py-2 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 transition-colors shadow-md shadow-orange-100">
            <Plus className="w-4 h-4" /> Bài viết mới
          </button>
        </div>

        <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
          {["all", "published", "draft", "archived"].map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${statusFilter === s ? "bg-white text-gray-800 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
              {s === "all" ? "Tất cả" : STATUS_CONFIG[s]?.label}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
          {posts.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Chưa có bài viết nào.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {posts.map(p => {
                const sc = STATUS_CONFIG[p.status] ?? { label: p.status, color: "bg-gray-100 text-gray-600" };
                const cat = categories.find(c => c.id === p.categoryId);
                const hasSeo = !!p.seoTitle;
                return (
                  <div key={p.id} className="px-5 py-4 flex items-start gap-4 hover:bg-gray-50 transition-colors group">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${sc.color}`}>{sc.label}</span>
                        {cat && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: cat.color }}>{cat.name}</span>}
                        {hasSeo
                          ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-50 text-green-600">✓ SEO</span>
                          : <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-50 text-gray-400">Chưa có SEO</span>}
                      </div>
                      <h3 className="font-semibold text-sm text-gray-800 truncate group-hover:text-orange-600 transition-colors">{p.title}</h3>
                      <div className="flex items-center gap-3 mt-1 text-[10px] text-gray-400">
                        <span>✍️ {p.authorName}</span>
                        <span>👁 {p.viewCount}</span>
                        {p.readingTimeMinutes ? <span><Clock className="inline w-2.5 h-2.5 mr-0.5" />{p.readingTimeMinutes} phút</span> : null}
                        <span>🕐 {new Date(p.updatedAt).toLocaleDateString("vi-VN")}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {p.status === "published" && (
                        <a href={`${BASE}/blog/${p.slug}`} target="_blank" rel="noopener"
                          className="p-1.5 rounded-lg text-gray-400 hover:text-blue-500 hover:bg-blue-50 transition-colors">
                          <Eye className="w-4 h-4" />
                        </a>
                      )}
                      <button onClick={() => { setEditingId(p.id); setView("editor"); }}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-orange-500 hover:bg-orange-50 transition-colors">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => deletePost(p.id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <CategoryManager categories={categories} onRefresh={load} />
      </div>
    </AdminLayout>
  );
}

function CategoryManager({ categories, onRefresh }: { categories: Category[]; onRefresh: () => void }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", color: "#f97316" });
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(api("/admin/categories"), { method: "POST", headers: authH(), body: JSON.stringify(form) });
      if (res.ok) { setShowForm(false); setForm({ name: "", description: "", color: "#f97316" }); onRefresh(); }
    } finally { setSaving(false); }
  }

  async function deleteCategory(id: number) {
    if (!confirm("Xoá danh mục này?")) return;
    await fetch(api(`/admin/categories/${id}`), { method: "DELETE", headers: authH() });
    onRefresh();
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
        <h2 className="font-bold text-sm text-gray-800">🏷️ Danh mục Blog</h2>
        <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-1 text-xs font-semibold text-orange-500 hover:text-orange-600">
          <Plus className="w-3.5 h-3.5" /> Thêm
        </button>
      </div>
      {showForm && (
        <form onSubmit={submit} className="px-5 py-4 border-b border-gray-50 bg-orange-50 flex items-end gap-3">
          <div className="flex-1">
            <label className="text-xs text-gray-500 mb-1 block">Tên danh mục</label>
            <input required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200" />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Màu</label>
            <input type="color" value={form.color} onChange={e => setForm(f => ({ ...f, color: e.target.value }))}
              className="w-10 h-9 rounded-lg border border-gray-200 cursor-pointer" />
          </div>
          <button type="submit" disabled={saving}
            className="px-4 py-2 bg-orange-500 text-white text-sm font-bold rounded-lg hover:bg-orange-600 disabled:opacity-50">
            {saving ? "..." : "Lưu"}
          </button>
        </form>
      )}
      <div className="divide-y divide-gray-50">
        {categories.map(c => (
          <div key={c.id} className="px-5 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full" style={{ background: c.color }} />
              <span className="text-sm font-medium text-gray-700">{c.name}</span>
            </div>
            <button onClick={() => deleteCategory(c.id)} className="text-gray-300 hover:text-red-500 transition-colors">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {categories.length === 0 && <p className="px-5 py-4 text-sm text-gray-400">Chưa có danh mục nào.</p>}
      </div>
    </div>
  );
}
