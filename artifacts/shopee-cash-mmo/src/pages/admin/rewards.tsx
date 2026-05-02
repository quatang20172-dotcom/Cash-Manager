import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Gift, Plus, Pencil, Trash2, X, Users, ShoppingBag, Store, CheckCircle2, XCircle } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("admin_token") || localStorage.getItem("token"); }
function authH(): Record<string, string> {
  const t = getToken();
  return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) };
}
async function apiFetch(path: string, opts: RequestInit = {}) {
  const r = await fetch(`${BASE}${path}`, { ...opts, headers: { ...authH(), ...(opts.headers as any) } });
  return r;
}

const ITEM_TYPES = ["voucher", "badge", "feature", "cosmetic", "spin_ticket"] as const;
const ROLE_TARGETS = ["all", "shopper", "seller"] as const;
const ROLE_LABEL: Record<string, string> = { all: "Tất cả", shopper: "Shopper", seller: "Seller" };
const TYPE_LABEL: Record<string, string> = {
  voucher: "Voucher", badge: "Huy hiệu", feature: "Tính năng", cosmetic: "Trang trí", spin_ticket: "Vé quay thưởng"
};
const TYPE_EMOJI: Record<string, string> = {
  voucher: "🎟️", badge: "🏅", feature: "⚡", cosmetic: "✨", spin_ticket: "🎰"
};

const EMPTY = {
  title: "", description: "", xpCost: 100, roleTarget: "all", itemType: "voucher",
  stock: "", isActive: true, sortOrder: 0, iconEmoji: "", metadata: "",
};

type RewardItem = {
  id: number; title: string; description: string; xpCost: number;
  roleTarget: string; itemType: string; stock: number | null;
  isActive: boolean; sortOrder: number; iconEmoji: string | null;
  metadata: string | null; createdAt: string;
};

export default function AdminRewards() {
  const [items, setItems] = useState<RewardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<RewardItem | null>(null);
  const [form, setForm] = useState({ ...EMPTY });
  const [tab, setTab] = useState<"items" | "redemptions">("items");
  const [redemptions, setRedemptions] = useState<any[]>([]);
  const [loadingRedemptions, setLoadingRedemptions] = useState(false);

  const showToast = (msg: string, ok = true) => { setToast({ msg, ok }); setTimeout(() => setToast(null), 3000); };

  const load = async () => {
    setLoading(true);
    try {
      const r = await apiFetch("/api/gamification/admin/rewards");
      if (r.ok) setItems(await r.json());
    } finally { setLoading(false); }
  };

  const loadRedemptions = async () => {
    setLoadingRedemptions(true);
    try {
      const r = await apiFetch("/api/gamification/admin/redemptions");
      if (r.ok) setRedemptions(await r.json());
    } finally { setLoadingRedemptions(false); }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => { if (tab === "redemptions") loadRedemptions(); }, [tab]);

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY }); setShowForm(true); };
  const openEdit = (item: RewardItem) => {
    setEditing(item);
    setForm({
      title: item.title, description: item.description, xpCost: item.xpCost,
      roleTarget: item.roleTarget, itemType: item.itemType,
      stock: item.stock == null ? "" : String(item.stock),
      isActive: item.isActive, sortOrder: item.sortOrder,
      iconEmoji: item.iconEmoji ?? "", metadata: item.metadata ?? "",
    });
    setShowForm(true);
  };

  const submit = async () => {
    const body = {
      ...form,
      xpCost: Number(form.xpCost),
      sortOrder: Number(form.sortOrder),
      stock: form.stock === "" ? null : Number(form.stock),
      iconEmoji: form.iconEmoji || null,
      metadata: form.metadata || null,
    };
    const r = editing
      ? await apiFetch(`/api/gamification/admin/rewards/${editing.id}`, { method: "PUT", body: JSON.stringify(body) })
      : await apiFetch("/api/gamification/admin/rewards", { method: "POST", body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { showToast(j.message ?? "Lỗi", false); return; }
    showToast(editing ? "Đã cập nhật" : "Đã tạo mới");
    setShowForm(false); load();
  };

  const del = async (id: number, title: string) => {
    if (!confirm(`Xóa "${title}"?`)) return;
    const r = await apiFetch(`/api/gamification/admin/rewards/${id}`, { method: "DELETE" });
    if (r.ok || r.status === 204) { showToast("Đã xóa"); load(); }
    else showToast("Lỗi xóa", false);
  };

  const F = (key: keyof typeof form, val: any) => setForm(f => ({ ...f, [key]: val }));

  return (
    <AdminLayout>
      {toast && (
        <div className={`fixed top-4 right-4 z-50 text-white px-4 py-2.5 rounded-xl shadow-lg text-sm ${toast.ok ? "bg-green-600" : "bg-red-600"}`}>
          {toast.msg}
        </div>
      )}

      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2"><Gift className="w-5 h-5 text-orange-500" /> Cửa hàng thưởng XP</h1>
          <p className="text-sm text-gray-500 mt-0.5">Quản lý phần thưởng người dùng đổi bằng XP</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white text-sm font-semibold rounded-lg hover:bg-orange-600">
          <Plus className="w-4 h-4" /> Thêm phần thưởng
        </button>
      </div>

      <div className="flex gap-1 mb-4 bg-gray-100 rounded-lg p-1 w-fit">
        {([["items", "Phần thưởng"], ["redemptions", "Lịch sử đổi"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-4 py-1.5 rounded-md text-sm font-medium transition ${tab === k ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"}`}>{l}</button>
        ))}
      </div>

      {tab === "items" && (
        loading ? (
          <div className="bg-white rounded-xl border p-10 text-center text-gray-400">Đang tải...</div>
        ) : (
          <div className="bg-white rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  {["Phần thưởng", "XP", "Loại", "Đối tượng", "Kho", "Trạng thái", "Hành động"].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.length === 0 && (
                  <tr><td colSpan={7} className="text-center py-12 text-gray-400">Chưa có phần thưởng nào</td></tr>
                )}
                {items.map(item => (
                  <tr key={item.id} className="border-b last:border-0 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{item.iconEmoji ?? TYPE_EMOJI[item.itemType] ?? "🎁"}</span>
                        <div>
                          <p className="font-medium text-gray-900">{item.title}</p>
                          <p className="text-xs text-gray-400 line-clamp-1">{item.description}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-orange-600">{item.xpCost.toLocaleString("vi-VN")} XP</td>
                    <td className="px-4 py-3 text-gray-600 text-xs">{TYPE_LABEL[item.itemType] ?? item.itemType}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${item.roleTarget === "all" ? "bg-blue-100 text-blue-700" : item.roleTarget === "seller" ? "bg-purple-100 text-purple-700" : "bg-green-100 text-green-700"}`}>
                        {item.roleTarget === "all" ? <Users className="w-3 h-3" /> : item.roleTarget === "seller" ? <Store className="w-3 h-3" /> : <ShoppingBag className="w-3 h-3" />}
                        {ROLE_LABEL[item.roleTarget]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 text-xs">{item.stock == null ? "∞" : item.stock}</td>
                    <td className="px-4 py-3">
                      {item.isActive
                        ? <span className="inline-flex items-center gap-1 text-xs text-green-700 bg-green-100 px-2 py-0.5 rounded-full"><CheckCircle2 className="w-3 h-3" />Hiện</span>
                        : <span className="inline-flex items-center gap-1 text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full"><XCircle className="w-3 h-3" />Ẩn</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => openEdit(item)} className="p-1.5 rounded-lg hover:bg-orange-50 text-gray-500 hover:text-orange-600"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => del(item.id, item.title)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === "redemptions" && (
        loadingRedemptions ? (
          <div className="bg-white rounded-xl border p-10 text-center text-gray-400">Đang tải...</div>
        ) : (
          <div className="bg-white rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  {["Người dùng", "Phần thưởng", "Loại", "XP đã dùng", "Thời gian"].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {redemptions.length === 0 && (
                  <tr><td colSpan={5} className="text-center py-12 text-gray-400">Chưa có lịch sử đổi thưởng</td></tr>
                )}
                {redemptions.map(r => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{r.userName}</p>
                      <p className="text-xs text-gray-400">{r.userEmail}</p>
                    </td>
                    <td className="px-4 py-3 font-medium">{r.itemTitle}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{TYPE_LABEL[r.itemType] ?? r.itemType}</td>
                    <td className="px-4 py-3 font-semibold text-orange-600">{Number(r.xpSpent).toLocaleString("vi-VN")} XP</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{new Date(r.redeemedAt).toLocaleString("vi-VN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b px-5 py-4 flex items-center justify-between">
              <h2 className="font-bold text-gray-900">{editing ? "Sửa phần thưởng" : "Thêm phần thưởng"}</h2>
              <button onClick={() => setShowForm(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Tên phần thưởng *</label>
                  <input value={form.title} onChange={e => F("title", e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300" placeholder="VD: Voucher giảm 5%" />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Mô tả *</label>
                  <textarea rows={2} value={form.description} onChange={e => F("description", e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300 resize-none" placeholder="Mô tả ngắn về phần thưởng" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Chi phí XP *</label>
                  <input type="number" min={1} value={form.xpCost} onChange={e => F("xpCost", e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Kho (để trống = vô hạn)</label>
                  <input type="number" min={0} value={form.stock} onChange={e => F("stock", e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300" placeholder="Vô hạn" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Loại</label>
                  <select value={form.itemType} onChange={e => F("itemType", e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300">
                    {ITEM_TYPES.map(t => <option key={t} value={t}>{TYPE_EMOJI[t]} {TYPE_LABEL[t]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Đối tượng</label>
                  <select value={form.roleTarget} onChange={e => F("roleTarget", e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300">
                    {ROLE_TARGETS.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Emoji icon</label>
                  <input value={form.iconEmoji} onChange={e => F("iconEmoji", e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300" placeholder="🎁" maxLength={8} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Thứ tự</label>
                  <input type="number" value={form.sortOrder} onChange={e => F("sortOrder", e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300" />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Metadata (JSON, tùy chọn)</label>
                  <input value={form.metadata} onChange={e => F("metadata", e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300 font-mono" placeholder='{"tickets": 2}' />
                </div>
                <div className="col-span-2 flex items-center gap-2">
                  <input type="checkbox" id="isActive" checked={form.isActive} onChange={e => F("isActive", e.target.checked)} className="w-4 h-4 accent-orange-500" />
                  <label htmlFor="isActive" className="text-sm text-gray-700">Hiển thị (cho phép đổi)</label>
                </div>
              </div>
            </div>
            <div className="sticky bottom-0 bg-white border-t px-5 py-3 flex gap-2">
              <button onClick={() => setShowForm(false)} className="flex-1 py-2.5 border rounded-lg text-sm text-gray-600 hover:bg-gray-50">Hủy</button>
              <button onClick={submit} className="flex-1 py-2.5 bg-orange-500 text-white text-sm font-semibold rounded-lg hover:bg-orange-600">{editing ? "Cập nhật" : "Tạo mới"}</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
