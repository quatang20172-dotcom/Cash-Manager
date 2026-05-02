import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Plus, Trash2, Edit2, Eye, ArrowLeft, Save, Globe, BookOpen, Clock } from "lucide-react";
import MDEditor from "@uiw/react-md-editor";
import "@uiw/react-md-editor/markdown-editor.css";
import "@uiw/react-markdown-preview/markdown.css";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const api = (p: string) => `${BASE}/api/guides${p}`;
const authH = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" });

interface Guide {
  id: number; title: string; slug: string; icon: string; category: string;
  status: string; order: number; readingTimeMinutes: number | null; excerpt: string | null;
}

const CATEGORIES = [
  { key: "bat-dau", label: "🚀 Bắt đầu" },
  { key: "kiem-tien", label: "💰 Kiếm tiền" },
  { key: "affiliate", label: "🔗 Affiliate" },
  { key: "rut-tien", label: "💳 Rút tiền" },
  { key: "meo-hay", label: "💡 Mẹo hay" },
];

const COMMON_ICONS = ["🚀","📖","🔗","💳","💡","🏆","⭐","🎯","💰","🛒","📊","🔥","✅","⚡","🌟"];

function GuideEditor({ guideId, onDone }: { guideId: number | null; onDone: () => void }) {
  const [form, setForm] = useState({
    title: "", content: "", excerpt: "", icon: "📖",
    category: "bat-dau", coverImageUrl: "", order: 0, status: "published",
  });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!!guideId);

  useEffect(() => {
    if (!guideId) return;
    fetch(api(`/admin/guides/${guideId}`), { headers: authH() })
      .then(r => r.json())
      .then(d => setForm({
        title: d.title ?? "", content: d.content ?? "",
        excerpt: d.excerpt ?? "", icon: d.icon ?? "📖",
        category: d.category ?? "bat-dau", coverImageUrl: d.coverImageUrl ?? "",
        order: d.order ?? 0, status: d.status ?? "published",
      }))
      .finally(() => setLoading(false));
  }, [guideId]);

  async function submit() {
    setSaving(true);
    try {
      const url = guideId ? api(`/admin/guides/${guideId}`) : api("/admin/guides");
      const method = guideId ? "PUT" : "POST";
      const res = await fetch(url, { method, headers: authH(), body: JSON.stringify(form) });
      if (res.ok) onDone();
    } finally { setSaving(false); }
  }

  const wordCount = form.content.trim().split(/\s+/).filter(Boolean).length;
  const readingTime = Math.max(1, Math.round(wordCount / 200));

  if (loading) return <div className="py-16 text-center text-gray-400 animate-pulse">Đang tải...</div>;

  return (
    <div className="space-y-4">
      {/* Top bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <button onClick={onDone} className="flex items-center gap-2 text-sm text-gray-500 hover:text-orange-500 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Quay lại
        </button>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 bg-gray-50 px-2 py-1 rounded-lg">
            <Clock className="inline w-3 h-3 mr-1" />{readingTime} phút · {wordCount} từ
          </span>
          <button onClick={submit} disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 disabled:opacity-50 transition-colors shadow-md shadow-orange-100">
            <Save className="w-3.5 h-3.5" /> {saving ? "Đang lưu..." : "Lưu hướng dẫn"}
          </button>
        </div>
      </div>

      {/* Title + meta */}
      <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
        placeholder="Tiêu đề hướng dẫn..."
        className="w-full text-2xl font-black text-gray-900 placeholder-gray-300 border-0 border-b border-gray-100 pb-3 focus:outline-none focus:border-orange-300 bg-transparent" />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Icon</label>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center text-xl">{form.icon}</div>
            <div className="flex flex-wrap gap-1 flex-1">
              {COMMON_ICONS.map(ic => (
                <button key={ic} onClick={() => setForm(f => ({ ...f, icon: ic }))}
                  className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center transition-colors ${form.icon === ic ? "bg-orange-100 ring-2 ring-orange-300" : "hover:bg-gray-100"}`}>
                  {ic}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Danh mục</label>
          <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
            className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-orange-200">
            {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Trạng thái</label>
          <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
            className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-orange-200">
            <option value="published">Đã xuất bản</option>
            <option value="draft">Nháp</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Thứ tự</label>
          <input type="number" value={form.order} onChange={e => setForm(f => ({ ...f, order: parseInt(e.target.value) || 0 }))}
            className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200" />
        </div>
        <div className="col-span-2 sm:col-span-4">
          <label className="text-xs text-gray-500 mb-1 block">Mô tả ngắn</label>
          <input value={form.excerpt} onChange={e => setForm(f => ({ ...f, excerpt: e.target.value }))}
            placeholder="Mô tả ngắn về hướng dẫn này..."
            className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200" />
        </div>
      </div>

      {/* Editor */}
      <div data-color-mode="light">
        <MDEditor
          value={form.content}
          onChange={v => setForm(f => ({ ...f, content: v ?? "" }))}
          height={500}
          preview="live"
          style={{ borderRadius: 12, overflow: "hidden" }}
        />
      </div>
    </div>
  );
}

export default function AdminGuides() {
  const [guides, setGuides] = useState<Guide[]>([]);
  const [view, setView] = useState<"list" | "editor">("list");
  const [editingId, setEditingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(api("/admin/guides"), { headers: authH() });
    if (res.ok) setGuides(await res.json());
  }, []);

  useEffect(() => { if (view === "list") load(); }, [view, load]);

  async function del(id: number) {
    if (!confirm("Xoá hướng dẫn này?")) return;
    await fetch(api(`/admin/guides/${id}`), { method: "DELETE", headers: authH() });
    setGuides(p => p.filter(g => g.id !== id));
  }

  if (view === "editor") {
    return (
      <AdminLayout>
        <div className="max-w-5xl mx-auto">
          <GuideEditor guideId={editingId} onDone={() => { setView("list"); setEditingId(null); }} />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">📚 Quản lý Hướng dẫn</h1>
            <p className="text-sm text-gray-500 mt-0.5">{guides.length} hướng dẫn</p>
          </div>
          <button onClick={() => { setEditingId(null); setView("editor"); }}
            className="flex items-center gap-1.5 px-4 py-2 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 transition-colors shadow-md shadow-orange-100">
            <Plus className="w-4 h-4" /> Thêm hướng dẫn
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
          {guides.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Chưa có hướng dẫn nào.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {guides.map(g => (
                <div key={g.id} className="px-5 py-4 flex items-center gap-4 hover:bg-gray-50 transition-colors group">
                  <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-xl shrink-0">{g.icon}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${g.status === "published" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
                        {g.status === "published" ? "Đã xuất bản" : "Nháp"}
                      </span>
                      <span className="text-[10px] text-gray-400">#{g.order}</span>
                    </div>
                    <p className="font-semibold text-sm text-gray-800 truncate group-hover:text-orange-600 transition-colors">{g.title}</p>
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] text-gray-400">
                      <span>{CATEGORIES.find(c => c.key === g.category)?.label}</span>
                      {g.readingTimeMinutes ? <span><Clock className="inline w-2.5 h-2.5 mr-0.5" />{g.readingTimeMinutes} phút</span> : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {g.status === "published" && (
                      <a href={`${BASE}/huong-dan/${g.slug}`} target="_blank" rel="noopener"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-blue-500 hover:bg-blue-50 transition-colors">
                        <Eye className="w-4 h-4" />
                      </a>
                    )}
                    <button onClick={() => { setEditingId(g.id); setView("editor"); }}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-orange-500 hover:bg-orange-50 transition-colors">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => del(g.id)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
