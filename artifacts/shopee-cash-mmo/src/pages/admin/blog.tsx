import { useState, useEffect, useCallback, useRef } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Link, useRoute, useLocation } from "wouter";
import {
  Plus, Trash2, Edit2, Eye, Globe, FileText, Archive,
  ArrowLeft, Bold, Italic, Heading, List, Code, Link as LinkIcon, ImageIcon, Quote, Save
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function api(path: string) { return `${BASE}/api/blog${path}`; }
function getToken() { return localStorage.getItem("token"); }
function authH() { return { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" }; }

interface Post {
  id: number; title: string; slug: string; status: string;
  viewCount: number; publishedAt: string | null; updatedAt: string;
  authorName: string | null; categoryId: number | null;
}
interface Category { id: number; name: string; slug: string; color: string; }

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof Globe }> = {
  published: { label: "Đã đăng", color: "bg-green-100 text-green-700", icon: Globe },
  draft: { label: "Nháp", color: "bg-yellow-100 text-yellow-700", icon: FileText },
  archived: { label: "Lưu trữ", color: "bg-gray-100 text-gray-600", icon: Archive },
};

// ── Markdown Editor Component ─────────────────────────────────────
function MarkdownEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [tab, setTab] = useState<"write" | "preview">("write");
  const taRef = useRef<HTMLTextAreaElement>(null);

  function insert(before: string, after = "") {
    const ta = taRef.current;
    if (!ta) return;
    const s = ta.selectionStart, e = ta.selectionEnd;
    const selected = value.slice(s, e);
    const newVal = value.slice(0, s) + before + selected + after + value.slice(e);
    onChange(newVal);
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(s + before.length, s + before.length + selected.length);
    }, 0);
  }

  function insertLine(prefix: string) {
    const ta = taRef.current;
    if (!ta) return;
    const s = ta.selectionStart;
    const lineStart = value.lastIndexOf("\n", s - 1) + 1;
    const newVal = value.slice(0, lineStart) + prefix + value.slice(lineStart);
    onChange(newVal);
  }

  // Simple markdown-to-HTML for preview
  function renderMd(md: string) {
    return md
      .replace(/^######\s(.+)$/gm, "<h6 class='text-xs font-bold mt-3 mb-1'>$1</h6>")
      .replace(/^#####\s(.+)$/gm, "<h5 class='text-sm font-bold mt-3 mb-1'>$1</h5>")
      .replace(/^####\s(.+)$/gm, "<h4 class='text-base font-bold mt-4 mb-2'>$1</h4>")
      .replace(/^###\s(.+)$/gm, "<h3 class='text-lg font-bold mt-4 mb-2'>$1</h3>")
      .replace(/^##\s(.+)$/gm, "<h2 class='text-xl font-bold mt-5 mb-2'>$1</h2>")
      .replace(/^#\s(.+)$/gm, "<h1 class='text-2xl font-black mt-5 mb-2'>$1</h1>")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/`(.+?)`/g, "<code class='bg-gray-100 px-1.5 py-0.5 rounded text-sm font-mono'>$1</code>")
      .replace(/\[(.+?)\]\((.+?)\)/g, "<a href='$2' class='text-orange-500 hover:underline'>$1</a>")
      .replace(/^>\s(.+)$/gm, "<blockquote class='border-l-4 border-orange-300 pl-4 py-2 bg-orange-50 rounded-r-lg text-gray-600 my-2'>$1</blockquote>")
      .replace(/^- (.+)$/gm, "<li class='ml-4 list-disc'>$1</li>")
      .replace(/^\d+\.\s(.+)$/gm, "<li class='ml-4 list-decimal'>$1</li>")
      .replace(/!\[(.+?)\]\((.+?)\)/g, "<img src='$2' alt='$1' class='rounded-xl shadow-md max-w-full my-3' />")
      .replace(/\n\n/g, "</p><p class='mb-3 text-gray-700 leading-relaxed'>")
      .replace(/^(.+)$/gm, (line) => {
        if (line.startsWith("<")) return line;
        return line;
      });
  }

  const toolbarBtns = [
    { icon: Heading, label: "Tiêu đề", action: () => insertLine("## ") },
    { icon: Bold, label: "In đậm", action: () => insert("**", "**") },
    { icon: Italic, label: "Nghiêng", action: () => insert("*", "*") },
    { icon: Quote, label: "Trích dẫn", action: () => insertLine("> ") },
    { icon: List, label: "Danh sách", action: () => insertLine("- ") },
    { icon: Code, label: "Code", action: () => insert("`", "`") },
    { icon: LinkIcon, label: "Link", action: () => insert("[", "](https://)") },
    { icon: ImageIcon, label: "Ảnh", action: () => insert("![alt](", ")") },
  ];

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100 bg-gray-50">
        <div className="flex items-center gap-0.5">
          {toolbarBtns.map(btn => (
            <button key={btn.label} type="button" onClick={btn.action}
              title={btn.label}
              className="p-1.5 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-white transition-colors">
              <btn.icon className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>
        <div className="flex items-center bg-white border border-gray-200 rounded-lg overflow-hidden text-xs">
          <button type="button" onClick={() => setTab("write")}
            className={`px-3 py-1.5 font-medium transition-colors ${tab === "write" ? "bg-orange-500 text-white" : "text-gray-500 hover:text-gray-800"}`}>
            ✍️ Viết
          </button>
          <button type="button" onClick={() => setTab("preview")}
            className={`px-3 py-1.5 font-medium transition-colors ${tab === "preview" ? "bg-orange-500 text-white" : "text-gray-500 hover:text-gray-800"}`}>
            👁 Xem trước
          </button>
        </div>
      </div>

      {/* Content */}
      {tab === "write" ? (
        <textarea
          ref={taRef}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder="Viết nội dung bài viết bằng Markdown...

# Tiêu đề lớn
## Tiêu đề phụ

**In đậm**, *nghiêng*, `code`

- Danh sách
- Mục 2

> Trích dẫn nổi bật"
          className="w-full min-h-[420px] p-4 text-sm font-mono text-gray-800 focus:outline-none resize-y leading-relaxed"
          onKeyDown={e => {
            if (e.key === "Tab") {
              e.preventDefault();
              const s = taRef.current!.selectionStart;
              const newVal = value.slice(0, s) + "  " + value.slice(s);
              onChange(newVal);
            }
          }}
        />
      ) : (
        <div
          className="min-h-[420px] p-4 text-sm leading-relaxed text-gray-800"
          dangerouslySetInnerHTML={{ __html: value ? `<p class='mb-3 text-gray-700 leading-relaxed'>${renderMd(value)}</p>` : "<span class='text-gray-400'>Chưa có nội dung...</span>" }}
        />
      )}

      {/* Footer: word count */}
      <div className="px-3 py-1.5 border-t border-gray-100 bg-gray-50 text-[10px] text-gray-400 flex justify-between">
        <span>{value.split(/\s+/).filter(Boolean).length} từ · {value.length} ký tự</span>
        <span>Markdown supported</span>
      </div>
    </div>
  );
}

// ── Post Editor ───────────────────────────────────────────────────
function PostEditor({ postId, categories, onDone }: { postId: number | null; categories: Category[]; onDone: () => void }) {
  const [form, setForm] = useState({
    title: "", content: "", excerpt: "", coverImageUrl: "", categoryId: "", status: "draft"
  });
  const [saving, setSaving] = useState(false);
  const [loadingPost, setLoadingPost] = useState(!!postId);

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

  if (loadingPost) return <div className="py-16 text-center text-gray-400 animate-pulse">Đang tải bài viết...</div>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button onClick={onDone} className="flex items-center gap-2 text-sm text-gray-500 hover:text-orange-500 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Quay lại danh sách
        </button>
        <div className="flex gap-2">
          <button onClick={() => submit(false)} disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors">
            <Save className="w-3.5 h-3.5" /> {saving ? "Đang lưu..." : "Lưu nháp"}
          </button>
          <button onClick={() => submit(true)} disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 disabled:opacity-50 transition-colors">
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
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Danh mục</label>
          <select value={form.categoryId} onChange={e => setForm(f => ({ ...f, categoryId: e.target.value }))}
            className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-orange-200">
            <option value="">Không có danh mục</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Ảnh bìa (URL)</label>
          <input value={form.coverImageUrl} onChange={e => setForm(f => ({ ...f, coverImageUrl: e.target.value }))}
            placeholder="https://..."
            className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200" />
        </div>
      </div>

      {/* Excerpt */}
      <div>
        <label className="text-xs text-gray-500 mb-1 block">Mô tả ngắn (hiện trên listing)</label>
        <textarea value={form.excerpt} onChange={e => setForm(f => ({ ...f, excerpt: e.target.value }))}
          rows={2} placeholder="Tóm tắt ngắn gọn về bài viết..."
          className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200 resize-none" />
      </div>

      {/* Cover preview */}
      {form.coverImageUrl && (
        <div className="h-32 rounded-xl overflow-hidden border border-gray-100">
          <img src={form.coverImageUrl} alt="Cover preview" className="w-full h-full object-cover" onError={e => (e.currentTarget.style.display = "none")} />
        </div>
      )}

      {/* Content editor */}
      <div>
        <label className="text-xs text-gray-500 mb-2 block font-medium">Nội dung bài viết</label>
        <MarkdownEditor value={form.content} onChange={v => setForm(f => ({ ...f, content: v }))} />
      </div>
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
  const [, setLocation] = useLocation();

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
        <div className="max-w-4xl mx-auto">
          <PostEditor
            postId={editingId}
            categories={categories}
            onDone={() => { setView("list"); setEditingId(null); }}
          />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">📝 Quản lý Blog</h1>
            <p className="text-sm text-gray-500 mt-0.5">{posts.length} bài viết</p>
          </div>
          <button onClick={() => { setEditingId(null); setView("editor"); }}
            className="flex items-center gap-1.5 px-4 py-2 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 transition-colors shadow-md shadow-orange-100">
            <Plus className="w-4 h-4" /> Bài viết mới
          </button>
        </div>

        {/* Status tabs */}
        <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
          {["all", "published", "draft", "archived"].map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${statusFilter === s ? "bg-white text-gray-800 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
              {s === "all" ? "Tất cả" : STATUS_CONFIG[s]?.label}
            </button>
          ))}
        </div>

        {/* Posts list */}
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
                return (
                  <div key={p.id} className="px-5 py-4 flex items-start gap-4 hover:bg-gray-50 transition-colors group">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${sc.color}`}>{sc.label}</span>
                        {cat && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: cat.color }}>
                            {cat.name}
                          </span>
                        )}
                      </div>
                      <h3 className="font-semibold text-sm text-gray-800 truncate group-hover:text-orange-600 transition-colors">
                        {p.title}
                      </h3>
                      <div className="flex items-center gap-3 mt-1 text-[10px] text-gray-400">
                        <span>✍️ {p.authorName}</span>
                        <span>👁 {p.viewCount} lượt xem</span>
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

        {/* Categories management */}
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
        <button onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-1 text-xs font-semibold text-orange-500 hover:text-orange-600">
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
