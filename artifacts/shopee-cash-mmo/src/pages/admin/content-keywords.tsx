import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Edit2, Save, X, Search, TrendingUp, RefreshCw } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const api = (p: string) => `${BASE}/api/content${p}`;
const authH = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" });

type Keyword = {
  id: number; keyword: string; category: string;
  volume: string; competition: string; platform: string;
  tips: string | null; is_active: boolean; created_at: string;
};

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

const VOLUME_CONFIG: Record<string, { label: string; color: string }> = {
  high:   { label: "Cao",   color: "bg-green-100 text-green-700" },
  medium: { label: "TB",    color: "bg-yellow-100 text-yellow-700" },
  low:    { label: "Thấp",  color: "bg-gray-100 text-gray-600" },
};

const COMP_CONFIG: Record<string, { label: string; color: string }> = {
  high:   { label: "Cao",  color: "text-red-500" },
  medium: { label: "TB",   color: "text-yellow-600" },
  low:    { label: "Thấp", color: "text-green-600" },
};

const PLATFORMS = ["shopee", "lazada", "tiktok", "google", "facebook"];
const EMPTY_FORM = { keyword: "", category: "thoi-trang", volume: "medium", competition: "medium", platform: "shopee", tips: "" };

export default function AdminContentKeywords() {
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const r = await fetch(api("/admin/keywords"), { headers: authH() });
    if (r.ok) setKeywords(await r.json());
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!form.keyword.trim()) return;
    setSaving(true);
    try {
      const r = await fetch(api("/admin/keywords"), { method: "POST", headers: authH(), body: JSON.stringify(form) });
      if (r.ok) { setForm(EMPTY_FORM); setShowAdd(false); await load(); }
    } finally { setSaving(false); }
  };

  const save = async (id: number) => {
    setSaving(true);
    try {
      const r = await fetch(api(`/admin/keywords/${id}`), { method: "PUT", headers: authH(), body: JSON.stringify(editForm) });
      if (r.ok) { setEditingId(null); await load(); }
    } finally { setSaving(false); }
  };

  const remove = async (id: number) => {
    if (!confirm("Xóa từ khóa này?")) return;
    await fetch(api(`/admin/keywords/${id}`), { method: "DELETE", headers: authH() });
    setKeywords(prev => prev.filter(k => k.id !== id));
  };

  const startEdit = (kw: Keyword) => {
    setEditingId(kw.id);
    setEditForm({ keyword: kw.keyword, category: kw.category, volume: kw.volume, competition: kw.competition, platform: kw.platform, tips: kw.tips ?? "" });
  };

  const filtered = keywords.filter(k => {
    const matchSearch = !search || k.keyword.toLowerCase().includes(search.toLowerCase());
    const matchCat = !catFilter || k.category === catFilter;
    return matchSearch && matchCat;
  });

  const grouped = CATEGORIES.reduce((acc, cat) => {
    const kws = filtered.filter(k => k.category === cat.key);
    if (kws.length) acc[cat.key] = { label: cat.label, keywords: kws };
    return acc;
  }, {} as Record<string, { label: string; keywords: Keyword[] }>);

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black text-gray-900">Cơ sở Từ khóa SEO</h1>
            <p className="text-sm text-gray-500 mt-0.5">{keywords.length} từ khóa · {keywords.filter(k => k.is_active).length} đang hoạt động</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={load} variant="outline" size="sm" className="rounded-xl gap-1">
              <RefreshCw className="w-3.5 h-3.5" />
            </Button>
            <Button onClick={() => setShowAdd(true)} className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl gap-2">
              <Plus className="w-4 h-4" /> Thêm từ khóa
            </Button>
          </div>
        </div>

        {/* Add form */}
        {showAdd && (
          <div className="bg-white rounded-2xl border border-orange-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-gray-800">Thêm từ khóa mới</h2>
              <button onClick={() => setShowAdd(false)}><X className="w-4 h-4 text-gray-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Từ khóa *</label>
                <Input value={form.keyword} onChange={e => setForm(f => ({...f, keyword: e.target.value}))}
                  placeholder="VD: váy đầm dự tiệc giá rẻ" className="rounded-xl text-sm" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Ngành hàng</label>
                <select value={form.category} onChange={e => setForm(f => ({...f, category: e.target.value}))}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
                  {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Nền tảng</label>
                <select value={form.platform} onChange={e => setForm(f => ({...f, platform: e.target.value}))}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
                  {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Lượng tìm kiếm</label>
                <select value={form.volume} onChange={e => setForm(f => ({...f, volume: e.target.value}))}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
                  <option value="high">Cao</option>
                  <option value="medium">Trung bình</option>
                  <option value="low">Thấp</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Mức cạnh tranh</label>
                <select value={form.competition} onChange={e => setForm(f => ({...f, competition: e.target.value}))}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
                  <option value="high">Cao</option>
                  <option value="medium">Trung bình</option>
                  <option value="low">Thấp</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Mẹo sử dụng từ khóa</label>
                <Input value={form.tips} onChange={e => setForm(f => ({...f, tips: e.target.value}))}
                  placeholder="VD: Đặt từ khóa trong 40 ký tự đầu tiêu đề" className="rounded-xl text-sm" />
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={add} disabled={saving}
                className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl gap-2">
                <Save className="w-4 h-4" /> {saving ? "Đang lưu..." : "Thêm từ khóa"}
              </Button>
              <Button variant="outline" onClick={() => setShowAdd(false)} className="rounded-xl">Hủy</Button>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Tìm từ khóa..." className="pl-9 rounded-xl" />
          </div>
          <select value={catFilter} onChange={e => setCatFilter(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
            <option value="">Tất cả ngành</option>
            {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </div>

        {/* Keywords by category */}
        {loading ? (
          <div className="space-y-4">{[1,2,3].map(i => <div key={i} className="h-32 bg-gray-100 rounded-2xl animate-pulse" />)}</div>
        ) : Object.keys(grouped).length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-12 text-center text-gray-400">
            <TrendingUp className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p>Không tìm thấy từ khóa nào</p>
          </div>
        ) : Object.entries(grouped).map(([catKey, { label, keywords: catKws }]) => (
          <div key={catKey} className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
              <span className="font-semibold text-sm text-gray-700">{label}</span>
              <span className="ml-2 text-xs text-gray-400">{catKws.length} từ khóa</span>
            </div>
            <table className="w-full text-sm">
              <tbody>
                {catKws.map(kw => {
                  const vol = VOLUME_CONFIG[kw.volume] ?? VOLUME_CONFIG.medium;
                  const comp = COMP_CONFIG[kw.competition] ?? COMP_CONFIG.medium;
                  const isEdit = editingId === kw.id;
                  return (
                    <tr key={kw.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50">
                      {isEdit ? (
                        <td colSpan={5} className="px-4 py-3">
                          <div className="grid grid-cols-5 gap-2 items-end">
                            <Input value={editForm.keyword} onChange={e => setEditForm(f => ({...f, keyword: e.target.value}))}
                              className="rounded-lg text-xs" placeholder="Từ khóa" />
                            <select value={editForm.volume} onChange={e => setEditForm(f => ({...f, volume: e.target.value}))}
                              className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none">
                              <option value="high">Cao</option><option value="medium">TB</option><option value="low">Thấp</option>
                            </select>
                            <select value={editForm.competition} onChange={e => setEditForm(f => ({...f, competition: e.target.value}))}
                              className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none">
                              <option value="high">Cạnh tranh cao</option><option value="medium">TB</option><option value="low">Thấp</option>
                            </select>
                            <Input value={editForm.tips ?? ""} onChange={e => setEditForm(f => ({...f, tips: e.target.value}))}
                              className="rounded-lg text-xs" placeholder="Mẹo..." />
                            <div className="flex gap-1">
                              <Button onClick={() => save(kw.id)} disabled={saving} size="sm"
                                className="bg-green-500 hover:bg-green-600 text-white rounded-lg text-xs px-2">
                                <Save className="w-3 h-3" />
                              </Button>
                              <Button onClick={() => setEditingId(null)} variant="outline" size="sm"
                                className="rounded-lg text-xs px-2"><X className="w-3 h-3" /></Button>
                            </div>
                          </div>
                        </td>
                      ) : (
                        <>
                          <td className="px-4 py-3">
                            <span className="font-medium text-gray-800">{kw.keyword}</span>
                            {kw.tips && <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{kw.tips}</p>}
                          </td>
                          <td className="px-3 py-3">
                            <Badge className={`text-[10px] ${vol.color} border-0`}>{vol.label}</Badge>
                          </td>
                          <td className="px-3 py-3">
                            <span className={`text-xs font-medium ${comp.color}`}>{comp.label}</span>
                          </td>
                          <td className="px-3 py-3">
                            <span className="text-xs text-gray-400">{kw.platform}</span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-1">
                              <button onClick={() => startEdit(kw)}
                                className="p-1.5 hover:bg-blue-50 text-gray-400 hover:text-blue-500 rounded-lg transition-colors">
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => remove(kw.id)}
                                className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg transition-colors">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </AdminLayout>
  );
}
