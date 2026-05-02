import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Zap, Plus, Trash2, Edit2, Check, ToggleLeft, ToggleRight, Trophy, Link2, ExternalLink, FileText } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function api(path: string) { return `${BASE}/api/gamification${path}`; }
function getToken() { return localStorage.getItem("token"); }
function authH(): Record<string, string> {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
}

interface Mission {
  id: number; title: string; description: string; type: string;
  category: string; targetValue: number; rewardXp: number; rewardCoins: number;
  isActive: boolean; sortOrder: number; targetRole: string;
  ctaUrl?: string | null; ctaLabel?: string | null;
  instructions?: string | null; iconEmoji?: string | null;
}

const CAT_LABELS: Record<string, { label: string; emoji: string; color: string }> = {
  link:     { label: "Tạo link",   emoji: "🔗", color: "bg-orange-100 text-orange-700" },
  checkin:  { label: "Check-in",   emoji: "📅", color: "bg-blue-100 text-blue-700" },
  spin:     { label: "Quay vòng",  emoji: "🎡", color: "bg-purple-100 text-purple-700" },
  cashback: { label: "Hoàn tiền",  emoji: "💰", color: "bg-green-100 text-green-700" },
  share:    { label: "Chia sẻ",    emoji: "📣", color: "bg-pink-100 text-pink-700" },
  promo:    { label: "Quảng bá",   emoji: "📢", color: "bg-amber-100 text-amber-700" },
  custom:   { label: "Tuỳ chỉnh",  emoji: "🎯", color: "bg-gray-100 text-gray-600" },
};

const EMPTY_FORM = {
  title: "", description: "", type: "daily", category: "link",
  targetValue: 1, rewardXp: 50, rewardCoins: 30, isActive: true, sortOrder: 0,
  targetRole: "all",
  ctaUrl: "", ctaLabel: "", instructions: "", iconEmoji: "",
};

const ROLE_TARGET_LABELS: Record<string, { label: string; color: string }> = {
  all:     { label: "Tất cả",  color: "bg-blue-100 text-blue-700" },
  shopper: { label: "Shopper", color: "bg-green-100 text-green-700" },
  seller:  { label: "Seller",  color: "bg-purple-100 text-purple-700" },
};

export default function AdminGamification() {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(api("/admin/missions"), { headers: authH() });
    if (res.ok) setMissions(await res.json());
  }, []);

  useEffect(() => { load(); }, [load]);

  async function toggleActive(m: Mission) {
    const res = await fetch(api(`/admin/missions/${m.id}`), {
      method: "PUT", headers: authH(),
      body: JSON.stringify({ ...m, isActive: !m.isActive }),
    });
    if (res.ok) setMissions(prev => prev.map(x => x.id === m.id ? { ...x, isActive: !x.isActive } : x));
  }

  async function deleteMission(id: number) {
    if (!confirm("Xoá nhiệm vụ này?")) return;
    await fetch(api(`/admin/missions/${id}`), { method: "DELETE", headers: authH() });
    setMissions(prev => prev.filter(m => m.id !== id));
  }

  function openEdit(m: Mission) {
    setEditId(m.id);
    setForm({
      title: m.title, description: m.description, type: m.type, category: m.category,
      targetValue: m.targetValue, rewardXp: m.rewardXp, rewardCoins: m.rewardCoins,
      isActive: m.isActive, sortOrder: m.sortOrder,
      targetRole: m.targetRole ?? "all",
      ctaUrl: m.ctaUrl ?? "", ctaLabel: m.ctaLabel ?? "",
      instructions: m.instructions ?? "", iconEmoji: m.iconEmoji ?? "",
    });
    setError(null);
    setShowForm(true);
  }

  function cancelForm() { setShowForm(false); setEditId(null); setForm(EMPTY_FORM); setError(null); }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const url = editId ? api(`/admin/missions/${editId}`) : api("/admin/missions");
      const method = editId ? "PUT" : "POST";
      const res = await fetch(url, { method, headers: authH(), body: JSON.stringify(form) });
      if (res.ok) {
        cancelForm();
        load();
      } else {
        const j = await res.json().catch(() => ({}));
        setError(j.message || "Lưu thất bại");
      }
    } finally { setSaving(false); }
  }

  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-yellow-500" /> Quản lý Gamification
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">Cấu hình nhiệm vụ hằng ngày — kèm link, hướng dẫn & nút hành động</p>
          </div>
        </div>

        {/* Level system info card */}
        <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-2xl border border-orange-100 p-5">
          <p className="text-sm font-bold text-orange-700 mb-3">🏆 Hệ thống Level & XP</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            {[
              { name: "🥉 Newbie", xp: "0 XP" },
              { name: "🥈 Member", xp: "500 XP" },
              { name: "🥇 Pro", xp: "2,000 XP" },
              { name: "💎 Elite", xp: "5,000 XP" },
              { name: "👑 Diamond", xp: "10,000 XP" },
              { name: "🌟 Legend", xp: "25,000 XP" },
            ].map(l => (
              <div key={l.name} className="bg-white rounded-lg px-3 py-2 flex justify-between items-center">
                <span className="font-semibold text-gray-700">{l.name}</span>
                <span className="text-orange-600 font-bold">{l.xp}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 text-xs text-orange-600 space-y-0.5">
            <p>• Check-in: <strong>+50 XP</strong> + xu bonus theo streak (3 ngày: 30xu, 7 ngày: 70xu, 14 ngày: 100xu, 30 ngày: 200xu)</p>
            <p>• Nhận thưởng nhiệm vụ: XP + xu theo cấu hình từng nhiệm vụ</p>
            <p>• Vòng quay: 1 lượt/ngày miễn phí, thêm lượt qua nhiệm vụ</p>
          </div>
        </div>

        {/* Missions management */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
            <div>
              <h2 className="font-bold text-gray-800 text-sm">Nhiệm vụ hằng ngày</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Mỗi ngày hệ thống tự gán 3 nhiệm vụ (theo thứ tự) cho từng user.
                Có thể đính kèm <strong>link</strong> + <strong>hướng dẫn chi tiết</strong> cho các nhiệm vụ quảng bá.
              </p>
            </div>
            <button
              onClick={() => { setShowForm(true); setEditId(null); setForm(EMPTY_FORM); setError(null); }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 transition-colors"
            >
              <Plus className="w-4 h-4" /> Thêm nhiệm vụ
            </button>
          </div>

          {/* Form */}
          {showForm && (
            <form onSubmit={submitForm} className="px-5 py-4 bg-orange-50 border-b border-orange-100 space-y-3">
              <p className="text-xs font-bold text-orange-700 uppercase tracking-wide">
                {editId ? "Chỉnh sửa nhiệm vụ" : "Tạo nhiệm vụ mới"}
              </p>

              {/* Row: title + short description */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Tên nhiệm vụ *</label>
                  <input required value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="VD: Đăng bài giới thiệu ShopeeCash lên Facebook"
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300" />
                </div>
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Mô tả ngắn *</label>
                  <input required value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="VD: Chia sẻ link giới thiệu ShopeeCash trên trang cá nhân"
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300" />
                </div>
              </div>

              {/* Row: category, targetRole, target, rewards */}
              <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Danh mục</label>
                  <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                    className="w-full text-sm border border-gray-200 rounded-lg px-2 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-orange-300">
                    <option value="link">🔗 Tạo link</option>
                    <option value="checkin">📅 Check-in</option>
                    <option value="spin">🎡 Quay vòng</option>
                    <option value="cashback">💰 Hoàn tiền</option>
                    <option value="share">📣 Chia sẻ</option>
                    <option value="promo">📢 Quảng bá</option>
                    <option value="custom">🎯 Tuỳ chỉnh</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Đối tượng</label>
                  <select value={form.targetRole} onChange={e => setForm(f => ({ ...f, targetRole: e.target.value }))}
                    className="w-full text-sm border border-gray-200 rounded-lg px-2 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-orange-300">
                    <option value="all">👥 Tất cả</option>
                    <option value="shopper">🛍️ Shopper</option>
                    <option value="seller">🏪 Seller</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Icon (emoji)</label>
                  <input maxLength={8} value={form.iconEmoji}
                    onChange={e => setForm(f => ({ ...f, iconEmoji: e.target.value }))}
                    placeholder="VD: 🚀"
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300 text-center" />
                </div>
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Mục tiêu</label>
                  <input type="number" min={1} value={form.targetValue}
                    onChange={e => setForm(f => ({ ...f, targetValue: Number(e.target.value) }))}
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300 text-center" />
                </div>
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Thưởng XP</label>
                  <input type="number" min={0} step={10} value={form.rewardXp}
                    onChange={e => setForm(f => ({ ...f, rewardXp: Number(e.target.value) }))}
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300 text-center" />
                </div>
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Thưởng Xu</label>
                  <input type="number" min={0} step={5} value={form.rewardCoins}
                    onChange={e => setForm(f => ({ ...f, rewardCoins: Number(e.target.value) }))}
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300 text-center" />
                </div>
              </div>

              {/* Row: CTA link + label */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="text-xs text-gray-600 mb-1 flex items-center gap-1">
                    <Link2 className="w-3 h-3" /> Link gắn kèm (CTA — http/https)
                  </label>
                  <input type="url" value={form.ctaUrl}
                    onChange={e => setForm(f => ({ ...f, ctaUrl: e.target.value }))}
                    placeholder="https://shopee.vn/flash_sale  hoặc  https://www.facebook.com/share/..."
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300 font-mono" />
                </div>
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Nhãn nút</label>
                  <input maxLength={60} value={form.ctaLabel}
                    onChange={e => setForm(f => ({ ...f, ctaLabel: e.target.value }))}
                    placeholder="VD: Đi tới Shopee"
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300" />
                </div>
              </div>

              {/* Instructions */}
              <div>
                <label className="text-xs text-gray-600 mb-1 flex items-center gap-1">
                  <FileText className="w-3 h-3" /> Hướng dẫn chi tiết (hiển thị cho user khi mở nhiệm vụ)
                </label>
                <textarea rows={5} maxLength={5000} value={form.instructions}
                  onChange={e => setForm(f => ({ ...f, instructions: e.target.value }))}
                  placeholder={"VD:\n1. Bấm nút bên dưới để mở Shopee\n2. Chọn 1 sản phẩm bạn thích\n3. Quay lại app, dán link sản phẩm để tạo link hoàn tiền\n4. Chia sẻ link đó lên Facebook/Zalo cá nhân\n\n💡 Mẹo: viết caption hấp dẫn để bạn bè dễ click hơn."}
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300 leading-relaxed" />
                <p className="text-[10px] text-gray-400 mt-1">{form.instructions.length} / 5000 ký tự — xuống dòng được giữ nguyên khi hiển thị</p>
              </div>

              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-xs text-gray-600">
                  <input type="checkbox" checked={form.isActive} onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))} className="accent-orange-500" />
                  Kích hoạt
                </label>
                <label className="flex items-center gap-2 text-xs text-gray-600">
                  Thứ tự:
                  <input type="number" min={0} value={form.sortOrder}
                    onChange={e => setForm(f => ({ ...f, sortOrder: Number(e.target.value) }))}
                    className="w-16 text-sm border border-gray-200 rounded-lg px-2 py-1 text-center focus:outline-none focus:ring-2 focus:ring-orange-300" />
                </label>
              </div>

              {error && (
                <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</div>
              )}

              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={saving}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600 transition-colors disabled:opacity-50">
                  <Check className="w-4 h-4" />{saving ? "Đang lưu..." : editId ? "Cập nhật" : "Tạo mới"}
                </button>
                <button type="button" onClick={cancelForm}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-colors">
                  Huỷ
                </button>
              </div>
            </form>
          )}

          {/* List */}
          {missions.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <Zap className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Chưa có nhiệm vụ nào.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {missions.map(m => {
                const cat = CAT_LABELS[m.category] ?? { label: m.category, emoji: "🎯", color: "bg-gray-100 text-gray-600" };
                const icon = m.iconEmoji || cat.emoji;
                return (
                  <div key={m.id} className={`px-5 py-3.5 flex items-start gap-3 ${m.isActive ? "" : "opacity-50 bg-gray-50"}`}>
                    <span className="text-2xl shrink-0 leading-none mt-0.5">{icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-gray-800">{m.title}</p>
                        <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${cat.color}`}>{cat.label}</span>
                        {m.ctaUrl && <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 flex items-center gap-1"><Link2 className="w-2.5 h-2.5" /> có link</span>}
                        {m.instructions && <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700 flex items-center gap-1"><FileText className="w-2.5 h-2.5" /> hướng dẫn</span>}
                        {m.targetRole && m.targetRole !== "all" && (
                          <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${ROLE_TARGET_LABELS[m.targetRole]?.color ?? "bg-gray-100 text-gray-600"}`}>
                            {ROLE_TARGET_LABELS[m.targetRole]?.label ?? m.targetRole}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{m.description}</p>
                      {m.ctaUrl && (
                        <a href={m.ctaUrl} target="_blank" rel="noreferrer"
                          className="text-[11px] text-blue-600 hover:underline mt-1 inline-flex items-center gap-1 break-all">
                          <ExternalLink className="w-3 h-3" />
                          {m.ctaLabel || m.ctaUrl}
                        </a>
                      )}
                      <div className="flex gap-3 mt-1 text-[10px] text-gray-400">
                        <span>Mục tiêu: {m.targetValue}</span>
                        <span>⭐ {m.rewardXp} XP</span>
                        <span>🪙 {m.rewardCoins} xu</span>
                        <span>#{m.sortOrder}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => toggleActive(m)}
                        className={`p-1.5 rounded-lg transition-colors ${m.isActive ? "text-green-500 hover:bg-green-50" : "text-gray-300 hover:bg-gray-100"}`}>
                        {m.isActive ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                      </button>
                      <button onClick={() => openEdit(m)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-orange-500 hover:bg-orange-50 transition-colors">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteMission(m.id)}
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
      </div>
    </AdminLayout>
  );
}
