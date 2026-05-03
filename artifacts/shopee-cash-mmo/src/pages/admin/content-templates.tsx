import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Plus, Trash2, Edit2, Save, ArrowLeft, Search, Filter,
  FileText, Video, Hash, MessageSquare, Eye, EyeOff, BarChart2
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const api = (p: string) => `${BASE}/api/content${p}`;
const authH = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" });

type Template = {
  id: number; type: string; platform: string | null; category: string | null;
  title: string; body: string; emoji: string; tags: string[];
  is_active: boolean; sort_order: number; use_count: number; created_at: string;
};

const TYPE_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  caption:      { label: "Caption MXH",   icon: <MessageSquare className="w-3.5 h-3.5" />, color: "bg-blue-100 text-blue-700" },
  description:  { label: "Mô tả SP",      icon: <FileText className="w-3.5 h-3.5" />,      color: "bg-green-100 text-green-700" },
  video_script: { label: "Kịch bản Video", icon: <Video className="w-3.5 h-3.5" />,         color: "bg-pink-100 text-pink-700" },
  hashtag:      { label: "Hashtag",        icon: <Hash className="w-3.5 h-3.5" />,          color: "bg-purple-100 text-purple-700" },
};

const PLATFORMS = ["facebook", "zalo", "tiktok", "shopee", "lazada", "youtube"];
const CATEGORIES = [
  { key: "thoi-trang", label: "Thời trang" },
  { key: "dien-tu", label: "Điện tử" },
  { key: "lam-dep", label: "Làm đẹp" },
  { key: "phu-kien", label: "Phụ kiện" },
  { key: "gia-dung", label: "Gia dụng" },
  { key: "the-thao", label: "Thể thao" },
];

const EMPTY_FORM = {
  type: "caption", platform: "", category: "", title: "", body: "",
  emoji: "✨", tags: "", sortOrder: 0, isActive: true,
};

function TemplateEditor({ template, onDone }: { template: Template | null; onDone: () => void }) {
  const [form, setForm] = useState(template ? {
    type: template.type, platform: template.platform ?? "", category: template.category ?? "",
    title: template.title, body: template.body, emoji: template.emoji,
    tags: template.tags.join(", "), sortOrder: template.sort_order, isActive: template.is_active,
  } : EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!form.title.trim() || !form.body.trim()) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        platform: form.platform || null,
        category: form.category || null,
        tags: form.tags.split(",").map(t => t.trim()).filter(Boolean),
      };
      const url = template ? api(`/admin/templates/${template.id}`) : api("/admin/templates");
      const method = template ? "PUT" : "POST";
      const r = await fetch(url, { method, headers: authH(), body: JSON.stringify(payload) });
      if (r.ok) onDone();
    } finally { setSaving(false); }
  };

  const f = (k: keyof typeof form, v: unknown) => setForm(prev => ({ ...prev, [k]: v }));

  return (
    <div className="space-y-4">
      <button onClick={onDone} className="flex items-center gap-2 text-sm text-gray-500 hover:text-orange-500 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Quay lại
      </button>
      <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
        <h2 className="font-bold text-gray-800">{template ? "Sửa template" : "Thêm template mới"}</h2>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Loại template *</label>
            <select value={form.type} onChange={e => f("type", e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
              {Object.entries(TYPE_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Emoji / Icon</label>
            <Input value={form.emoji} onChange={e => f("emoji", e.target.value)}
              placeholder="✨" className="rounded-xl text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Nền tảng (để trống = tất cả)</label>
            <select value={form.platform} onChange={e => f("platform", e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
              <option value="">Tất cả nền tảng</option>
              {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Ngành hàng (để trống = tất cả)</label>
            <select value={form.category} onChange={e => f("category", e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
              <option value="">Tất cả ngành</option>
              {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-gray-600 mb-1 block">Tiêu đề template *</label>
          <Input value={form.title} onChange={e => f("title", e.target.value)}
            placeholder="VD: Flash Sale + Hoàn tiền" className="rounded-xl text-sm" />
        </div>

        <div>
          <label className="text-xs font-semibold text-gray-600 mb-1 block">
            Nội dung *{" "}
            <span className="font-normal text-gray-400">
              (dùng [TÊN SẢN PHẨM], [HOA_HONG], [LINK], [PLATFORM])
            </span>
          </label>
          <Textarea value={form.body} onChange={e => f("body", e.target.value)}
            rows={10} className="rounded-xl text-sm font-mono resize-none" />
          <div className="text-[10px] text-gray-400 mt-1">{form.body.length} ký tự</div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Tags (phân cách bằng ,)</label>
            <Input value={form.tags} onChange={e => f("tags", e.target.value)}
              placeholder="sale, review, viral" className="rounded-xl text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Thứ tự hiển thị</label>
            <Input type="number" value={form.sortOrder} onChange={e => f("sortOrder", parseInt(e.target.value))}
              className="rounded-xl text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Trạng thái</label>
            <select value={form.isActive ? "1" : "0"} onChange={e => f("isActive", e.target.value === "1")}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
              <option value="1">Đang hiện</option>
              <option value="0">Ẩn</option>
            </select>
          </div>
        </div>

        <div className="flex gap-2">
          <Button onClick={submit} disabled={saving}
            className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl gap-2">
            <Save className="w-4 h-4" /> {saving ? "Đang lưu..." : template ? "Lưu thay đổi" : "Tạo template"}
          </Button>
          <Button variant="outline" onClick={onDone} className="rounded-xl">Hủy</Button>
        </div>
      </div>
    </div>
  );
}

export default function AdminContentTemplates() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Template | null | "new">(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const r = await fetch(api("/admin/templates"), { headers: authH() });
    if (r.ok) setTemplates(await r.json());
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const deleteTemplate = async (id: number) => {
    if (!confirm("Xóa template này?")) return;
    await fetch(api(`/admin/templates/${id}`), { method: "DELETE", headers: authH() });
    setTemplates(prev => prev.filter(t => t.id !== id));
  };

  const filtered = templates.filter(t => {
    const matchSearch = !search || t.title.toLowerCase().includes(search.toLowerCase());
    const matchType = !typeFilter || t.type === typeFilter;
    return matchSearch && matchType;
  });

  if (editing !== null) {
    return (
      <AdminLayout>
        <TemplateEditor template={editing === "new" ? null : editing} onDone={() => { setEditing(null); load(); }} />
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black text-gray-900">Quản lý Template Nội dung</h1>
            <p className="text-sm text-gray-500 mt-0.5">{templates.length} templates · {templates.filter(t => t.is_active).length} đang hiện</p>
          </div>
          <Button onClick={() => setEditing("new")} className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl gap-2">
            <Plus className="w-4 h-4" /> Thêm template
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-3">
          {Object.entries(TYPE_CONFIG).map(([k, v]) => {
            const count = templates.filter(t => t.type === k).length;
            return (
              <div key={k} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg ${v.color} flex items-center justify-center`}>{v.icon}</div>
                <div>
                  <div className="text-lg font-black text-gray-800">{count}</div>
                  <div className="text-[10px] text-gray-400">{v.label}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Filters */}
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Tìm template..." className="pl-9 rounded-xl" />
          </div>
          <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
            <option value="">Tất cả loại</option>
            {Object.entries(TYPE_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Template</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 hidden md:table-cell">Loại</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 hidden lg:table-cell">Nền tảng</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 hidden md:table-cell">Dùng</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500">Trạng thái</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="text-center py-12 text-gray-400">Đang tải...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-12 text-gray-400">Không có template nào</td></tr>
              ) : filtered.map(t => {
                const tc = TYPE_CONFIG[t.type] ?? TYPE_CONFIG.caption;
                return (
                  <tr key={t.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{t.emoji}</span>
                        <div>
                          <p className="font-medium text-gray-800">{t.title}</p>
                          <p className="text-xs text-gray-400 line-clamp-1 max-w-xs">{t.body.slice(0, 60)}...</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <Badge className={`text-[10px] ${tc.color} border-0 gap-1`}>{tc.icon}{tc.label}</Badge>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-xs text-gray-500">
                      {t.platform ?? "Tất cả"}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-right">
                      <div className="flex items-center justify-end gap-1 text-xs text-gray-500">
                        <BarChart2 className="w-3 h-3" />{t.use_count}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {t.is_active
                        ? <Eye className="w-4 h-4 text-green-500 mx-auto" />
                        : <EyeOff className="w-4 h-4 text-gray-300 mx-auto" />}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setEditing(t)}
                          className="p-1.5 hover:bg-blue-50 text-gray-400 hover:text-blue-500 rounded-lg transition-colors">
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => deleteTemplate(t.id)}
                          className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}
