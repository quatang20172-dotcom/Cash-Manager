import { useEffect, useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useAuth } from "@/hooks/use-auth";
import { Gift, Star, Clock, ShoppingBag, Store, Users, ChevronRight, History, Package, ShieldCheck } from "lucide-react";
import { User2faPromptModal, UserTwoFaRequiredError, userApiFetch } from "@/components/User2faPromptModal";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }
function authFetch(path: string, opts: RequestInit = {}) {
  const t = getToken();
  return fetch(`${BASE}${path}`, { ...opts, headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(opts.headers as any) } });
}

type RewardItem = {
  id: number; title: string; description: string; xpCost: number;
  roleTarget: string; itemType: string; stock: number | null;
  isActive: boolean; iconEmoji: string | null;
};
type Redemption = {
  id: number; xpSpent: number; status: string; redeemedAt: string;
  itemTitle: string; itemEmoji: string | null; itemType: string;
};

const ITEM_TYPE_LABEL: Record<string, string> = {
  voucher: "Voucher", badge: "Huy hiệu", feature: "Tính năng", cosmetic: "Trang trí", spin_ticket: "Vé quay"
};
const ITEM_TYPE_COLOR: Record<string, string> = {
  voucher: "bg-blue-100 text-blue-700", badge: "bg-yellow-100 text-yellow-700",
  feature: "bg-purple-100 text-purple-700", cosmetic: "bg-pink-100 text-pink-700",
  spin_ticket: "bg-orange-100 text-orange-700",
};
const DEFAULT_EMOJI: Record<string, string> = {
  voucher: "🎟️", badge: "🏅", feature: "⚡", cosmetic: "✨", spin_ticket: "🎰"
};

export default function RewardsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<RewardItem[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [xp, setXp] = useState(0);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"shop" | "history">("shop");
  const [filter, setFilter] = useState<"all" | string>("all");
  const [busy, setBusy] = useState<number | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const [show2fa, setShow2fa] = useState(false);
  const [pending2faItemId, setPending2faItemId] = useState<number | null>(null);

  const showToast = (msg: string, ok = true) => { setToast({ msg, ok }); setTimeout(() => setToast(null), 3500); };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rItems, rStatus, rHistory] = await Promise.all([
        authFetch("/api/gamification/rewards"),
        authFetch("/api/gamification/status"),
        authFetch("/api/gamification/redemptions"),
      ]);
      if (rItems.ok) setItems(await rItems.json());
      if (rStatus.ok) { const d = await rStatus.json(); setXp(d.xp ?? 0); }
      if (rHistory.ok) setRedemptions(await rHistory.json());
    } finally { setLoading(false); }
  };
  useEffect(() => { loadAll(); }, []);

  const redeem = async (itemId: number) => {
    if (busy !== null) return;
    setBusy(itemId);
    try {
      const r = await userApiFetch(`/api/gamification/rewards/${itemId}/redeem`, { method: "POST" });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        showToast(j.message ?? "Lỗi đổi thưởng", false);
        return;
      }
      const j = await r.json();
      setXp(j.xpRemaining ?? 0);
      showToast(`🎉 Đổi thưởng "${j.itemTitle}" thành công! -${j.xpSpent.toLocaleString("vi-VN")} XP`);
      loadAll();
    } catch (err: any) {
      if (err instanceof UserTwoFaRequiredError) {
        setPending2faItemId(itemId);
        setShow2fa(true);
      } else {
        showToast(err.message ?? "Lỗi", false);
      }
    } finally { setBusy(null); }
  };

  const on2faVerified = () => {
    if (pending2faItemId !== null) {
      setTimeout(() => { redeem(pending2faItemId); setPending2faItemId(null); }, 100);
    }
  };

  const filteredItems = filter === "all" ? items : items.filter(i => i.itemType === filter);
  const itemTypes = Array.from(new Set(items.map(i => i.itemType)));

  return (
    <AppLayout>
      <User2faPromptModal
        open={show2fa}
        onClose={() => setShow2fa(false)}
        onVerified={on2faVerified}
        title="Xác thực 2FA để đổi thưởng"
        description="Phần thưởng này có giá trị cao — xác thực 2FA để tiếp tục."
      />
      {toast && (
        <div className={`fixed top-4 right-4 z-50 text-white text-sm px-4 py-2.5 rounded-xl shadow-lg max-w-xs ${toast.ok ? "bg-green-600" : "bg-red-600"}`}>
          {toast.msg}
        </div>
      )}

      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <Gift className="w-6 h-6 text-orange-500" /> Cửa hàng thưởng XP
            </h1>
            <p className="text-sm text-gray-500 mt-1">Dùng XP tích lũy từ nhiệm vụ để đổi phần thưởng hấp dẫn</p>
          </div>
          <div className="flex items-center gap-3 bg-orange-50 border border-orange-200 rounded-xl px-4 py-3">
            <Star className="w-5 h-5 text-orange-500 fill-orange-500" />
            <div>
              <p className="text-xs text-orange-600">XP hiện có</p>
              <p className="text-xl font-bold text-orange-600">{xp.toLocaleString("vi-VN")}</p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit mb-6">
          <button onClick={() => setTab("shop")} className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-medium transition ${tab === "shop" ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"}`}>
            <Package className="w-4 h-4" /> Cửa hàng
          </button>
          <button onClick={() => setTab("history")} className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-medium transition ${tab === "history" ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"}`}>
            <History className="w-4 h-4" /> Lịch sử đổi
          </button>
        </div>

        {loading ? (
          <div className="py-20 text-center text-gray-400">Đang tải...</div>
        ) : tab === "shop" ? (
          <>
            {/* Type filter */}
            {itemTypes.length > 1 && (
              <div className="flex flex-wrap gap-2 mb-5">
                <button onClick={() => setFilter("all")} className={`px-3 py-1 rounded-full text-xs font-medium border transition ${filter === "all" ? "bg-orange-500 text-white border-orange-500" : "border-gray-200 text-gray-600 hover:border-orange-300"}`}>
                  Tất cả
                </button>
                {itemTypes.map(t => (
                  <button key={t} onClick={() => setFilter(t)} className={`px-3 py-1 rounded-full text-xs font-medium border transition ${filter === t ? "bg-orange-500 text-white border-orange-500" : "border-gray-200 text-gray-600 hover:border-orange-300"}`}>
                    {DEFAULT_EMOJI[t]} {ITEM_TYPE_LABEL[t] ?? t}
                  </button>
                ))}
              </div>
            )}

            {filteredItems.length === 0 ? (
              <div className="py-20 text-center">
                <Gift className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">Chưa có phần thưởng nào</p>
                <p className="text-sm text-gray-400 mt-1">Hoàn thành nhiệm vụ để kiếm XP và chờ phần thưởng mới!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredItems.map(item => {
                  const canAfford = xp >= item.xpCost;
                  const outOfStock = item.stock !== null && item.stock <= 0;
                  const emoji = item.iconEmoji ?? DEFAULT_EMOJI[item.itemType] ?? "🎁";
                  return (
                    <div key={item.id} className={`bg-white rounded-2xl border shadow-sm overflow-hidden hover:shadow-md transition group ${outOfStock ? "opacity-60" : ""}`}>
                      <div className="bg-gradient-to-br from-orange-50 to-amber-50 h-28 flex items-center justify-center text-5xl">
                        {emoji}
                      </div>
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h3 className="font-semibold text-gray-900 text-sm leading-snug">{item.title}</h3>
                          <span className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded-full font-medium ${ITEM_TYPE_COLOR[item.itemType] ?? "bg-gray-100 text-gray-600"}`}>
                            {ITEM_TYPE_LABEL[item.itemType] ?? item.itemType}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mb-3 line-clamp-2">{item.description}</p>

                        <div className="flex items-center justify-between">
                          <div>
                            <p className={`text-lg font-bold ${canAfford ? "text-orange-600" : "text-gray-400"}`}>
                              ⭐ {item.xpCost.toLocaleString("vi-VN")} XP
                            </p>
                            {item.stock !== null && (
                              <p className="text-[11px] text-gray-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Còn {item.stock}
                              </p>
                            )}
                            <p className="text-[10px] text-gray-400 mt-0.5 flex items-center gap-1">
                              {item.roleTarget === "all" ? <><Users className="w-3 h-3" /> Tất cả</> : item.roleTarget === "seller" ? <><Store className="w-3 h-3" /> Seller</> : <><ShoppingBag className="w-3 h-3" /> Shopper</>}
                            </p>
                          </div>
                          <button
                            onClick={() => redeem(item.id)}
                            disabled={busy !== null || !canAfford || outOfStock}
                            className={`flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-semibold transition ${canAfford && !outOfStock ? "bg-orange-500 hover:bg-orange-600 text-white" : "bg-gray-100 text-gray-400 cursor-not-allowed"}`}
                          >
                            {busy === item.id ? "..." : outOfStock ? "Hết" : !canAfford ? "Thiếu XP" : <>Đổi <ChevronRight className="w-4 h-4" /></>}
                          </button>
                        </div>
                        {item.xpCost >= 1000 && (
                          <p className="mt-2 text-[10px] text-orange-500 flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" /> Cần xác thực 2FA
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          redemptions.length === 0 ? (
            <div className="py-20 text-center">
              <History className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">Chưa có lịch sử đổi thưởng</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border overflow-hidden">
              {redemptions.map((r, i) => (
                <div key={r.id} className={`flex items-center gap-4 px-4 py-3 ${i !== 0 ? "border-t" : ""}`}>
                  <span className="text-2xl">{r.itemEmoji ?? DEFAULT_EMOJI[r.itemType] ?? "🎁"}</span>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900 text-sm">{r.itemTitle}</p>
                    <p className="text-xs text-gray-400">{new Date(r.redeemedAt).toLocaleString("vi-VN")}</p>
                  </div>
                  <p className="text-sm font-semibold text-orange-600">-{Number(r.xpSpent).toLocaleString("vi-VN")} XP</p>
                  <span className="text-[11px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full">{r.status}</span>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </AppLayout>
  );
}
