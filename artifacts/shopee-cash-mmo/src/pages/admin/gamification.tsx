import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Zap, Plus, Trash2, Edit2, Check, ToggleLeft, ToggleRight, Trophy } from "lucide-react";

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
  isActive: boolean; sortOrder: number;
}

const CAT_LABELS: Record<string, { label: string; emoji: string; color: string }> = {
  link: { label: "Tạo link", emoji: "🔗", color: "bg-orange-100 text-orange-700" },
  checkin: { label: "Check-in", emoji: "📅", color: "bg-blue-100 text-blue-700" },
  spin: { label: "Quay vòng", emoji: "🎡", color: "bg-purple-100 text-purple-700" },
  cashback: { label: "Hoàn tiền", emoji: "💰", color: "bg-green-100 text-green-700" },
};

const EMPTY_FORM = {
  title: "", description: "", type: "daily", category: "link",
  targetValue: 1, rewardXp: 50, rewardCoins: 30, isActive: true, sortOrder: 0,
};

export default function AdminGamification() {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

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
    setForm({ title: m.title, description: m.description, type: m.type, category: m.category, targetValue: m.targetValue, rewardXp: m.rewardXp, rewardCoins: m.rewardCoins, isActive: m.isActive, sortOrder: m.sortOrder });
    setShowForm(true);
  }

  function cancelForm() { setShowForm(false); setEditId(null); setForm(EMPTY_FORM); }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editId ? api(`/admin/missions/${editId}`) : api("/admin/missions");
      const method = editId ? "PUT" : "POST";
      const res = await fetch(url, { method, headers: authH(), body: JSON.stringify(form) });
      if (res.ok) { cancelForm(); load(); }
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
            <p className="text-sm text-gray-500 mt-0.5">Cấu hình nhiệm vụ hàng ngày cho người dùng</p>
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
              <p className="text-xs text-gray-500 mt-0.5">Mỗi ngày hệ thống tự tạo 3 nhiệm vụ đầu tiên cho từng user</p>
            </div>
            <button
              onClick={() => { setShowForm(true); setEditId(null); setForm(EMPTY_FORM); }}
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Tên nhiệm vụ</label>
                  <input required value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="Tạo link hôm nay"
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300" />
                </div>
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Mô tả</label>
                  <input required value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="Tạo ít nhất 1 link hoàn tiền"
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300" />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Danh mục</label>
                  <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                    className="w-full text-sm border border-gray-200 rounded-lg px-2 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-orange-300">
                    <option value="link">🔗 Tạo link</option>
                    <option value="checkin">📅 Check-in</option>
                    <option value="spin">🎡 Quay vòng</option>
                    <option value="cashback">💰 Hoàn tiền</option>
                  </select>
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
                return (
                  <div key={m.id} className={`px-5 py-3.5 flex items-start gap-3 ${m.isActive ? "" : "opacity-50 bg-gray-50"}`}>
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold mt-0.5 ${cat.color}`}>
                      {cat.emoji} {cat.label}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800">{m.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{m.description}</p>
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
