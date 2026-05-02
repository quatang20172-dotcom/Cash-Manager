import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Plus, Trash2, Edit2, Save, X, MessageCircle, ChevronDown } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const api = (p: string) => `${BASE}/api/guides${p}`;
const authH = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" });

interface Faq { id: number; question: string; answer: string; category: string; order: number; isActive: boolean; }

const CATEGORIES = [
  { key: "tong-quan", label: "ℹ️ Tổng quan" },
  { key: "cashback", label: "💸 Cashback" },
  { key: "thanh-toan", label: "💳 Thanh toán" },
  { key: "tai-khoan", label: "👤 Tài khoản" },
  { key: "seller", label: "🏪 Seller" },
];

const blankForm = { question: "", answer: "", category: "tong-quan", order: 0 };

export default function AdminFaqs() {
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [catFilter, setCatFilter] = useState("all");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ ...blankForm });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(api("/admin/faqs"), { headers: authH() });
    if (res.ok) setFaqs(await res.json());
  }, []);

  useEffect(() => { load(); }, [load]);

  async function submitNew(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(api("/admin/faqs"), { method: "POST", headers: authH(), body: JSON.stringify(form) });
      if (res.ok) { setShowNew(false); setForm({ ...blankForm }); load(); }
    } finally { setSaving(false); }
  }

  async function submitEdit(id: number, data: Partial<Faq>) {
    const res = await fetch(api(`/admin/faqs/${id}`), { method: "PUT", headers: authH(), body: JSON.stringify(data) });
    if (res.ok) { setEditingId(null); load(); }
  }

  async function del(id: number) {
    if (!confirm("Xoá câu hỏi này?")) return;
    await fetch(api(`/admin/faqs/${id}`), { method: "DELETE", headers: authH() });
    setFaqs(p => p.filter(f => f.id !== id));
  }

  const filtered = catFilter === "all" ? faqs : faqs.filter(f => f.category === catFilter);

  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">❓ Quản lý FAQ</h1>
            <p className="text-sm text-gray-500 mt-0.5">{faqs.length} câu hỏi</p>
          </div>
          <button onClick={() => { setShowNew(true); setEditingId(null); }}
            className="flex items-center gap-1.5 px-4 py-2 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 transition-colors shadow-md shadow-orange-100">
            <Plus className="w-4 h-4" /> Thêm câu hỏi
          </button>
        </div>

        {/* Add form */}
        {showNew && (
          <form onSubmit={submitNew} className="bg-white rounded-2xl border border-orange-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-gray-800">Thêm câu hỏi mới</h3>
              <button type="button" onClick={() => setShowNew(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs text-gray-500 mb-1 block">Câu hỏi</label>
                <input required value={form.question} onChange={e => setForm(f => ({ ...f, question: e.target.value }))}
                  placeholder="Nhập câu hỏi..."
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-gray-500 mb-1 block">Câu trả lời</label>
                <textarea required rows={3} value={form.answer} onChange={e => setForm(f => ({ ...f, answer: e.target.value }))}
                  placeholder="Nhập câu trả lời..."
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200 resize-none" />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Danh mục</label>
                <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-orange-200">
                  {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Thứ tự</label>
                <input type="number" value={form.order} onChange={e => setForm(f => ({ ...f, order: parseInt(e.target.value) || 0 }))}
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200" />
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setShowNew(false)}
                className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50">
                Hủy
              </button>
              <button type="submit" disabled={saving}
                className="px-4 py-2 text-sm font-bold bg-orange-500 text-white rounded-xl hover:bg-orange-600 disabled:opacity-50 flex items-center gap-1.5">
                <Save className="w-3.5 h-3.5" /> {saving ? "Đang lưu..." : "Lưu"}
              </button>
            </div>
          </form>
        )}

        {/* Category filter */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          <button onClick={() => setCatFilter("all")}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${catFilter === "all" ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
            Tất cả ({faqs.length})
          </button>
          {CATEGORIES.map(c => {
            const count = faqs.filter(f => f.category === c.key).length;
            return (
              <button key={c.key} onClick={() => setCatFilter(c.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${catFilter === c.key ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                {c.label} ({count})
              </button>
            );
          })}
        </div>

        {/* FAQ list */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <MessageCircle className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Chưa có câu hỏi nào.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {filtered.map(f => (
                <div key={f.id} className="group">
                  {editingId === f.id ? (
                    <InlineEditor faq={f} onSave={(data) => submitEdit(f.id, data)} onCancel={() => setEditingId(null)} />
                  ) : (
                    <div className="px-5 py-4 hover:bg-gray-50 transition-colors">
                      <div className="flex items-start gap-3">
                        <ChevronDown className="w-4 h-4 text-gray-300 mt-0.5 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${f.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                              {f.isActive ? "Hiển thị" : "Ẩn"}
                            </span>
                            <span className="text-[10px] text-gray-400">{CATEGORIES.find(c => c.key === f.category)?.label}</span>
                            <span className="text-[10px] text-gray-400">#{f.order}</span>
                          </div>
                          <p className="font-semibold text-sm text-gray-800">{f.question}</p>
                          <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{f.answer}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => setEditingId(f.id)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-orange-500 hover:bg-orange-50 transition-colors">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button onClick={() => del(f.id)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}

function InlineEditor({ faq, onSave, onCancel }: { faq: Faq; onSave: (d: Partial<Faq>) => void; onCancel: () => void }) {
  const [form, setForm] = useState({ question: faq.question, answer: faq.answer, category: faq.category, order: faq.order, isActive: faq.isActive });
  return (
    <div className="px-5 py-4 bg-orange-50 space-y-3">
      <input value={form.question} onChange={e => setForm(f => ({ ...f, question: e.target.value }))}
        className="w-full text-sm font-semibold border border-orange-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-orange-200" />
      <textarea rows={3} value={form.answer} onChange={e => setForm(f => ({ ...f, answer: e.target.value }))}
        className="w-full text-sm border border-orange-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-orange-200 resize-none" />
      <div className="flex items-center gap-2 flex-wrap">
        <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
          className="text-xs border border-orange-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none">
          {[{ key: "tong-quan", label: "Tổng quan" }, { key: "cashback", label: "Cashback" }, { key: "thanh-toan", label: "Thanh toán" }, { key: "tai-khoan", label: "Tài khoản" }, { key: "seller", label: "Seller" }].map(c => (
            <option key={c.key} value={c.key}>{c.label}</option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer">
          <input type="checkbox" checked={form.isActive} onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))} />
          Hiển thị
        </label>
        <div className="ml-auto flex gap-2">
          <button onClick={onCancel} className="px-3 py-1.5 text-xs text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">Hủy</button>
          <button onClick={() => onSave(form)} className="px-3 py-1.5 text-xs font-bold bg-orange-500 text-white rounded-lg hover:bg-orange-600 flex items-center gap-1">
            <Save className="w-3 h-3" /> Lưu
          </button>
        </div>
      </div>
    </div>
  );
}
