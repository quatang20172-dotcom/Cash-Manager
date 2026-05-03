import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Lightbulb, Plus, Trash2, Edit2, Calendar, Check, Clock,
  ChevronLeft, ChevronRight, Sparkles, Facebook, MessageCircle, Zap
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }
function authH() { return { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" }; }

type Idea = {
  id: number; title: string; description: string | null;
  platform: string; status: string; scheduled_for: string | null;
  created_at: string;
};
type ContentEvent = {
  id: number; title: string; description: string | null; event_date: string;
  event_type: string; platforms: string[]; content_ideas: string[];
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  draft:       { label: "Nháp", color: "text-gray-600", bg: "bg-gray-100" },
  in_progress: { label: "Đang làm", color: "text-blue-600", bg: "bg-blue-100" },
  done:        { label: "Đã đăng", color: "text-green-600", bg: "bg-green-100" },
};
const PLATFORM_CONFIG: Record<string, { label: string; emoji: string; color: string }> = {
  facebook: { label: "Facebook", emoji: "📘", color: "text-blue-600" },
  tiktok:   { label: "TikTok",   emoji: "🎵", color: "text-gray-900" },
  zalo:     { label: "Zalo",     emoji: "💬", color: "text-sky-500" },
  youtube:  { label: "YouTube",  emoji: "▶️", color: "text-red-500" },
  shopee:   { label: "Shopee",   emoji: "🛒", color: "text-orange-500" },
};
const EVENT_TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  promotion: { label: "Sale / Khuyến mãi", color: "bg-orange-100 text-orange-700" },
  holiday:   { label: "Ngày lễ", color: "bg-pink-100 text-pink-700" },
  trend:     { label: "Xu hướng", color: "bg-purple-100 text-purple-700" },
};

const MONTHS = ["Tháng 1","Tháng 2","Tháng 3","Tháng 4","Tháng 5","Tháng 6","Tháng 7","Tháng 8","Tháng 9","Tháng 10","Tháng 11","Tháng 12"];

export default function SellerContentIdeas() {
  const { user } = useAuth();
  const { toast } = useToast();

  const now = new Date();
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [calYear, setCalYear]   = useState(now.getFullYear());

  const [events, setEvents] = useState<ContentEvent[]>([]);
  const [ideas, setIdeas]   = useState<Idea[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Idea | null>(null);
  const [form, setForm] = useState({ title: "", description: "", platform: "facebook", scheduledFor: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [evRes, idRes] = await Promise.all([
      fetch(`${BASE}/api/content/events?month=${calMonth + 1}&year=${calYear}`, { headers: authH() }),
      fetch(`${BASE}/api/content/ideas`, { headers: authH() }),
    ]);
    if (evRes.ok) setEvents(await evRes.json());
    if (idRes.ok) setIdeas(await idRes.json());
    setLoading(false);
  }, [calMonth, calYear]);

  useEffect(() => { load(); }, [load]);

  const saveIdea = async () => {
    if (!form.title.trim()) { toast({ title: "Nhập tiêu đề ý tưởng", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const url = editing ? `${BASE}/api/content/ideas/${editing.id}` : `${BASE}/api/content/ideas`;
      const method = editing ? "PATCH" : "POST";
      const body = { title: form.title, description: form.description || null, platform: form.platform, scheduledFor: form.scheduledFor || null };
      const r = await fetch(url, { method, headers: authH(), body: JSON.stringify(body) });
      if (!r.ok) throw new Error();
      toast({ title: editing ? "Đã cập nhật ý tưởng" : "Đã thêm ý tưởng!" });
      setForm({ title: "", description: "", platform: "facebook", scheduledFor: "" });
      setShowAdd(false); setEditing(null);
      await load();
    } catch {
      toast({ title: "Lỗi, thử lại", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const deleteIdea = async (id: number) => {
    await fetch(`${BASE}/api/content/ideas/${id}`, { method: "DELETE", headers: authH() });
    setIdeas(prev => prev.filter(i => i.id !== id));
    toast({ title: "Đã xóa" });
  };

  const updateStatus = async (idea: Idea, status: string) => {
    const r = await fetch(`${BASE}/api/content/ideas/${idea.id}`, {
      method: "PATCH", headers: authH(), body: JSON.stringify({ status }),
    });
    if (r.ok) setIdeas(prev => prev.map(i => i.id === idea.id ? { ...i, status } : i));
  };

  const openEdit = (idea: Idea) => {
    setEditing(idea);
    setForm({ title: idea.title, description: idea.description ?? "", platform: idea.platform, scheduledFor: idea.scheduled_for ?? "" });
    setShowAdd(true);
  };

  if (!user) return null;

  const draftCount = ideas.filter(i => i.status === "draft").length;
  const inProgressCount = ideas.filter(i => i.status === "in_progress").length;
  const doneCount = ideas.filter(i => i.status === "done").length;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg">
            <Lightbulb className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-black text-gray-900">Gợi ý Ý tưởng Nội dung</h1>
            <p className="text-sm text-gray-500">Lịch sự kiện marketing & ngân hàng ý tưởng cá nhân</p>
          </div>
        </div>
        <Button onClick={() => { setEditing(null); setForm({ title:"",description:"",platform:"facebook",scheduledFor:"" }); setShowAdd(true); }}
          className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl gap-2 shrink-0">
          <Plus className="w-4 h-4" /> Thêm ý tưởng
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Nháp", count: draftCount, color: "bg-gray-50 border-gray-200", text: "text-gray-600" },
          { label: "Đang làm", count: inProgressCount, color: "bg-blue-50 border-blue-200", text: "text-blue-600" },
          { label: "Đã đăng", count: doneCount, color: "bg-green-50 border-green-200", text: "text-green-600" },
        ].map(s => (
          <div key={s.label} className={`${s.color} border rounded-xl p-4 text-center`}>
            <div className={`text-2xl font-black ${s.text}`}>{s.count}</div>
            <div className="text-xs text-gray-500 mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Event Calendar */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-gray-800 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-orange-500" />
                Lịch Sự kiện Marketing
              </h2>
              <div className="flex items-center gap-1">
                <button onClick={() => { if (calMonth === 0) { setCalMonth(11); setCalYear(y => y-1); } else setCalMonth(m => m-1); }}
                  className="p-1 hover:bg-gray-100 rounded-lg"><ChevronLeft className="w-4 h-4" /></button>
                <span className="text-xs font-semibold text-gray-600 w-20 text-center">{MONTHS[calMonth]} {calYear}</span>
                <button onClick={() => { if (calMonth === 11) { setCalMonth(0); setCalYear(y => y+1); } else setCalMonth(m => m+1); }}
                  className="p-1 hover:bg-gray-100 rounded-lg"><ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>

            {loading ? (
              <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}</div>
            ) : events.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <Calendar className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Không có sự kiện tháng này</p>
              </div>
            ) : events.map(ev => {
              const cfg = EVENT_TYPE_CONFIG[ev.event_type] ?? EVENT_TYPE_CONFIG.promotion;
              const d = new Date(ev.event_date);
              return (
                <div key={ev.id} className="border border-gray-100 rounded-xl p-4 mb-3">
                  <div className="flex items-start gap-3">
                    <div className="bg-orange-100 rounded-lg p-2 text-center min-w-[44px]">
                      <div className="text-xs font-bold text-orange-600">{MONTHS[d.getMonth()].slice(-2)}</div>
                      <div className="text-lg font-black text-orange-700">{d.getDate()}</div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-gray-800">{ev.title}</p>
                        <Badge className={`text-[10px] ${cfg.color} border-0`}>{cfg.label}</Badge>
                      </div>
                      {ev.description && <p className="text-xs text-gray-500 mt-0.5">{ev.description}</p>}
                      {ev.content_ideas && ev.content_ideas.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {ev.content_ideas.slice(0, 3).map((idea, i) => (
                            <div key={i} className="flex items-start gap-1.5">
                              <Sparkles className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />
                              <span className="text-xs text-gray-600">{idea}</span>
                            </div>
                          ))}
                          {ev.content_ideas.length > 3 && (
                            <span className="text-[10px] text-gray-400">+{ev.content_ideas.length - 3} ý tưởng nữa</span>
                          )}
                        </div>
                      )}
                      {ev.platforms.length > 0 && (
                        <div className="flex gap-1 mt-2">
                          {ev.platforms.map(p => {
                            const pc = PLATFORM_CONFIG[p];
                            return pc ? (
                              <span key={p} className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">{pc.emoji} {pc.label}</span>
                            ) : null;
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Content formulas */}
          <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl border border-purple-100 p-5">
            <h3 className="font-bold text-purple-800 mb-3 flex items-center gap-2">
              <Zap className="w-4 h-4" />Công thức nội dung
            </h3>
            {[
              { f: "AIDA", d: "Attention → Interest → Desire → Action", e: "🎯" },
              { f: "PAS",  d: "Problem → Agitate → Solution", e: "💡" },
              { f: "FOMO", d: "Fear Of Missing Out — khan hiếm, deadline", e: "⏰" },
            ].map(c => (
              <div key={c.f} className="flex items-center gap-3 mb-2 last:mb-0">
                <span className="text-lg">{c.e}</span>
                <div>
                  <span className="text-xs font-black text-purple-700">{c.f}: </span>
                  <span className="text-xs text-purple-600">{c.d}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Idea bank */}
        <div className="lg:col-span-3 space-y-4">
          {/* Add/Edit form */}
          {showAdd && (
            <div className="bg-white rounded-2xl border border-orange-200 shadow-sm p-5">
              <h3 className="font-bold text-gray-800 mb-4">{editing ? "Sửa ý tưởng" : "Thêm ý tưởng mới"}</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">Tiêu đề ý tưởng *</label>
                  <Input value={form.title} onChange={e => setForm(f => ({...f, title: e.target.value}))}
                    placeholder="VD: Video review váy đầm summer collection" className="rounded-xl text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1 block">Nền tảng</label>
                    <select value={form.platform} onChange={e => setForm(f => ({...f, platform: e.target.value}))}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400">
                      {Object.entries(PLATFORM_CONFIG).map(([k, v]) => (
                        <option key={k} value={k}>{v.emoji} {v.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1 block">Ngày dự kiến đăng</label>
                    <Input type="date" value={form.scheduledFor} onChange={e => setForm(f => ({...f, scheduledFor: e.target.value}))}
                      className="rounded-xl text-sm" />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">Ghi chú (tùy chọn)</label>
                  <Textarea value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))}
                    placeholder="Nội dung, ý chính, references..." rows={2} className="rounded-xl text-sm resize-none" />
                </div>
                <div className="flex gap-2">
                  <Button onClick={saveIdea} disabled={saving}
                    className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-sm">
                    {saving ? "Đang lưu..." : editing ? "Lưu thay đổi" : "Thêm ý tưởng"}
                  </Button>
                  <Button variant="outline" onClick={() => { setShowAdd(false); setEditing(null); }}
                    className="rounded-xl text-sm">Hủy</Button>
                </div>
              </div>
            </div>
          )}

          {/* Ideas list */}
          <div className="space-y-3">
            {loading ? (
              <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />)}</div>
            ) : ideas.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
                <Lightbulb className="w-10 h-10 mx-auto mb-3 text-gray-200" />
                <p className="text-gray-500 font-medium">Chưa có ý tưởng nào</p>
                <p className="text-sm text-gray-400 mt-1">Nhấn "Thêm ý tưởng" để bắt đầu xây dựng ngân hàng nội dung</p>
              </div>
            ) : ideas.map(idea => {
              const st = STATUS_CONFIG[idea.status] ?? STATUS_CONFIG.draft;
              const pl = PLATFORM_CONFIG[idea.platform] ?? PLATFORM_CONFIG.facebook;
              return (
                <div key={idea.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      <span className="text-xl">{pl.emoji}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-gray-800">{idea.title}</p>
                        <Badge className={`text-[10px] ${st.bg} ${st.color} border-0`}>{st.label}</Badge>
                      </div>
                      {idea.description && (
                        <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{idea.description}</p>
                      )}
                      <div className="flex items-center gap-3 mt-2">
                        <span className={`text-[10px] font-medium ${pl.color}`}>{pl.label}</span>
                        {idea.scheduled_for && (
                          <span className="text-[10px] text-gray-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(idea.scheduled_for).toLocaleDateString("vi-VN")}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {idea.status !== "done" && (
                        <button onClick={() => updateStatus(idea, idea.status === "draft" ? "in_progress" : "done")}
                          title={idea.status === "draft" ? "Bắt đầu làm" : "Đánh dấu đã đăng"}
                          className="p-1.5 hover:bg-green-50 text-gray-400 hover:text-green-500 rounded-lg transition-colors">
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      <button onClick={() => openEdit(idea)}
                        className="p-1.5 hover:bg-blue-50 text-gray-400 hover:text-blue-500 rounded-lg transition-colors">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteIdea(idea.id)}
                        className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
