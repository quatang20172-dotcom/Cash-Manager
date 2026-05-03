import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, Edit2, Save, ArrowLeft, Calendar, Sparkles, X } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const api = (p: string) => `${BASE}/api/content${p}`;
const authH = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" });

type ContentEvent = {
  id: number; title: string; description: string | null; event_date: string;
  event_type: string; platforms: string[]; content_ideas: string[];
  is_active: boolean; created_at: string;
};

const EVENT_TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  promotion: { label: "Sale / Khuyến mãi", color: "bg-orange-100 text-orange-700" },
  holiday:   { label: "Ngày lễ",           color: "bg-pink-100 text-pink-700" },
  trend:     { label: "Xu hướng",          color: "bg-purple-100 text-purple-700" },
};

const PLATFORM_OPTIONS = [
  { key: "facebook", label: "📘 Facebook" },
  { key: "tiktok",   label: "🎵 TikTok" },
  { key: "zalo",     label: "💬 Zalo" },
  { key: "youtube",  label: "▶️ YouTube" },
  { key: "shopee",   label: "🛒 Shopee" },
];

const MONTHS = ["T1","T2","T3","T4","T5","T6","T7","T8","T9","T10","T11","T12"];

const EMPTY_FORM = {
  title: "", description: "", eventDate: "", eventType: "promotion",
  platforms: [] as string[], contentIdeas: [] as string[], isActive: true,
};

function EventEditor({ event, onDone }: { event: ContentEvent | null; onDone: () => void }) {
  const [form, setForm] = useState(event ? {
    title: event.title, description: event.description ?? "",
    eventDate: event.event_date?.slice(0, 10) ?? "",
    eventType: event.event_type,
    platforms: [...event.platforms],
    contentIdeas: [...event.content_ideas],
    isActive: event.is_active,
  } : EMPTY_FORM);
  const [newIdea, setNewIdea] = useState("");
  const [saving, setSaving] = useState(false);

  const togglePlatform = (p: string) =>
    setForm(f => ({ ...f, platforms: f.platforms.includes(p) ? f.platforms.filter(x => x !== p) : [...f.platforms, p] }));

  const addIdea = () => {
    if (!newIdea.trim()) return;
    setForm(f => ({ ...f, contentIdeas: [...f.contentIdeas, newIdea.trim()] }));
    setNewIdea("");
  };

  const removeIdea = (i: number) =>
    setForm(f => ({ ...f, contentIdeas: f.contentIdeas.filter((_, j) => j !== i) }));

  const submit = async () => {
    if (!form.title.trim() || !form.eventDate) return;
    setSaving(true);
    try {
      const url = event ? api(`/admin/events/${event.id}`) : api("/admin/events");
      const method = event ? "PUT" : "POST";
      const r = await fetch(url, { method, headers: authH(), body: JSON.stringify(form) });
      if (r.ok) onDone();
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <button onClick={onDone} className="flex items-center gap-2 text-sm text-gray-500 hover:text-orange-500 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Quay lại
      </button>
      <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
        <h2 className="font-bold text-gray-800">{event ? "Sửa sự kiện" : "Thêm sự kiện mới"}</h2>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Tên sự kiện *</label>
            <Input value={form.title} onChange={e => setForm(f => ({...f, title: e.target.value}))}
              placeholder="VD: 11.11 Mega Sale" className="rounded-xl text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Ngày diễn ra *</label>
            <Input type="date" value={form.eventDate} onChange={e => setForm(f => ({...f, eventDate: e.target.value}))}
              className="rounded-xl text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Loại sự kiện</label>
            <select value={form.eventType} onChange={e => setForm(f => ({...f, eventType: e.target.value}))}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
              {Object.entries(EVENT_TYPE_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1 block">Trạng thái</label>
            <select value={form.isActive ? "1" : "0"} onChange={e => setForm(f => ({...f, isActive: e.target.value === "1"}))}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
              <option value="1">Đang hiện</option>
              <option value="0">Ẩn</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-gray-600 mb-1 block">Mô tả (tùy chọn)</label>
          <Textarea value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))}
            rows={2} className="rounded-xl text-sm resize-none" />
        </div>

        <div>
          <label className="text-xs font-semibold text-gray-600 mb-2 block">Nền tảng áp dụng</label>
          <div className="flex gap-2 flex-wrap">
            {PLATFORM_OPTIONS.map(p => (
              <button key={p.key} onClick={() => togglePlatform(p.key)}
                className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-all border ${
                  form.platforms.includes(p.key)
                    ? "bg-orange-500 text-white border-orange-500"
                    : "bg-white text-gray-600 border-gray-200 hover:border-orange-300"
                }`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-gray-600 mb-2 block">
            <Sparkles className="inline w-3 h-3 mr-1 text-amber-500" />
            Gợi ý ý tưởng nội dung
          </label>
          <div className="space-y-2 mb-2">
            {form.contentIdeas.map((idea, i) => (
              <div key={i} className="flex items-center gap-2 bg-amber-50 rounded-xl px-3 py-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="text-sm flex-1">{idea}</span>
                <button onClick={() => removeIdea(i)} className="text-gray-400 hover:text-red-500">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Input value={newIdea} onChange={e => setNewIdea(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addIdea(); }}}
              placeholder="Nhập ý tưởng và Enter để thêm..." className="rounded-xl text-sm" />
            <Button onClick={addIdea} variant="outline" className="rounded-xl shrink-0">Thêm</Button>
          </div>
        </div>

        <div className="flex gap-2">
          <Button onClick={submit} disabled={saving}
            className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl gap-2">
            <Save className="w-4 h-4" /> {saving ? "Đang lưu..." : event ? "Lưu thay đổi" : "Tạo sự kiện"}
          </Button>
          <Button variant="outline" onClick={onDone} className="rounded-xl">Hủy</Button>
        </div>
      </div>
    </div>
  );
}

export default function AdminContentEvents() {
  const [events, setEvents] = useState<ContentEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ContentEvent | null | "new">(null);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await fetch(api("/admin/events"), { headers: authH() });
    if (r.ok) setEvents(await r.json());
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const deleteEvent = async (id: number) => {
    if (!confirm("Xóa sự kiện này?")) return;
    await fetch(api(`/admin/events/${id}`), { method: "DELETE", headers: authH() });
    setEvents(prev => prev.filter(e => e.id !== id));
  };

  if (editing !== null) {
    return (
      <AdminLayout>
        <EventEditor event={editing === "new" ? null : editing} onDone={() => { setEditing(null); load(); }} />
      </AdminLayout>
    );
  }

  const upcoming = events.filter(e => new Date(e.event_date) >= new Date());
  const past = events.filter(e => new Date(e.event_date) < new Date());

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black text-gray-900">Lịch Sự kiện Marketing</h1>
            <p className="text-sm text-gray-500 mt-0.5">{upcoming.length} sắp diễn ra · {past.length} đã qua</p>
          </div>
          <Button onClick={() => setEditing("new")} className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl gap-2">
            <Plus className="w-4 h-4" /> Thêm sự kiện
          </Button>
        </div>

        {/* Upcoming */}
        <div>
          <h2 className="font-bold text-gray-700 text-sm mb-3 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-orange-500" /> Sắp diễn ra ({upcoming.length})
          </h2>
          {loading ? (
            <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />)}</div>
          ) : upcoming.length === 0 ? (
            <div className="bg-white rounded-xl border border-dashed border-gray-200 p-8 text-center text-gray-400 text-sm">
              Không có sự kiện nào sắp diễn ra
            </div>
          ) : upcoming.map(ev => {
            const d = new Date(ev.event_date);
            const cfg = EVENT_TYPE_CONFIG[ev.event_type] ?? EVENT_TYPE_CONFIG.promotion;
            const daysLeft = Math.ceil((d.getTime() - Date.now()) / 86400000);
            return (
              <div key={ev.id} className="bg-white rounded-xl border border-gray-200 p-4 mb-3 flex items-start gap-4">
                <div className="bg-orange-100 rounded-xl p-2 text-center min-w-[52px]">
                  <div className="text-xs font-bold text-orange-600">{MONTHS[d.getMonth()]}</div>
                  <div className="text-xl font-black text-orange-700">{d.getDate()}</div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-gray-800">{ev.title}</span>
                    <Badge className={`text-[10px] ${cfg.color} border-0`}>{cfg.label}</Badge>
                    {!ev.is_active && <Badge className="text-[10px] bg-gray-100 text-gray-500 border-0">Ẩn</Badge>}
                    <span className="text-[10px] text-orange-500 font-semibold ml-auto">{daysLeft} ngày nữa</span>
                  </div>
                  {ev.description && <p className="text-xs text-gray-500 mt-0.5">{ev.description}</p>}
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {ev.platforms.map(p => (
                      <span key={p} className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">{p}</span>
                    ))}
                    {ev.content_ideas.length > 0 && (
                      <span className="text-[10px] text-amber-600 font-medium">
                        <Sparkles className="inline w-2.5 h-2.5 mr-0.5" />{ev.content_ideas.length} ý tưởng
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => setEditing(ev)}
                    className="p-1.5 hover:bg-blue-50 text-gray-400 hover:text-blue-500 rounded-lg">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteEvent(ev.id)}
                    className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Past events (collapsed) */}
        {past.length > 0 && (
          <details className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <summary className="px-4 py-3 cursor-pointer text-sm font-semibold text-gray-500 hover:text-gray-700">
              Đã qua ({past.length} sự kiện)
            </summary>
            <div className="px-4 pb-4 space-y-2">
              {past.map(ev => {
                const d = new Date(ev.event_date);
                const cfg = EVENT_TYPE_CONFIG[ev.event_type] ?? EVENT_TYPE_CONFIG.promotion;
                return (
                  <div key={ev.id} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0 opacity-60">
                    <span className="text-xs font-semibold text-gray-400 w-16 shrink-0">{d.getDate()}/{d.getMonth()+1}/{d.getFullYear()}</span>
                    <span className="text-sm text-gray-600 flex-1">{ev.title}</span>
                    <Badge className={`text-[10px] ${cfg.color} border-0`}>{cfg.label}</Badge>
                    <div className="flex gap-1">
                      <button onClick={() => setEditing(ev)} className="p-1 hover:bg-blue-50 text-gray-300 hover:text-blue-500 rounded">
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button onClick={() => deleteEvent(ev.id)} className="p-1 hover:bg-red-50 text-gray-300 hover:text-red-500 rounded">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </details>
        )}
      </div>
    </AdminLayout>
  );
}
