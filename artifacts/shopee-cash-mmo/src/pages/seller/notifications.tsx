import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { Bell, BellOff, Link2, Banknote, Info, ShoppingBag } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }
function apiFetch(path: string, opts?: RequestInit) {
  const t = getToken();
  return fetch(`${BASE}/api/seller-links${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(opts?.headers || {}) },
  });
}

const TYPE_CONFIG: Record<string, { icon: any; color: string; bg: string }> = {
  link_created: { icon: Link2,     color: "text-orange-600", bg: "bg-orange-50" },
  withdrawal:   { icon: Banknote,  color: "text-green-600",  bg: "bg-green-50" },
  order:        { icon: ShoppingBag, color: "text-blue-600", bg: "bg-blue-50" },
  info:         { icon: Info,      color: "text-gray-600",   bg: "bg-gray-50" },
};

function formatDate(s: string) {
  const d = new Date(s);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Vừa xong";
  if (diffMins < 60) return `${diffMins} phút trước`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}

export default function SellerNotifications() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/notifications");
      if (res.ok) {
        const d = await res.json();
        setNotifications(d.notifications);
        setUnreadCount(d.unreadCount);
      }
    } finally {
      setLoading(false);
    }
  };

  const markAllRead = async () => {
    await apiFetch("/notifications/read", { method: "POST" });
    setNotifications(n => n.map(x => ({ ...x, read: true })));
    setUnreadCount(0);
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
            Thông báo
            {unreadCount > 0 && (
              <span className="bg-orange-500 text-white text-xs font-black px-2 py-0.5 rounded-full">{unreadCount}</span>
            )}
          </h1>
          <p className="text-sm text-gray-500 mt-1">Cập nhật về link, đơn hàng và rút tiền</p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllRead} className="text-xs">
            Đánh dấu đã đọc tất cả
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader size="lg" /></div>
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-20 text-center">
          <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <BellOff className="w-8 h-8 text-gray-300" />
          </div>
          <h3 className="text-lg font-bold text-gray-500 mb-2">Không có thông báo</h3>
          <p className="text-sm text-gray-400">Thông báo về link và đơn hàng sẽ xuất hiện ở đây.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map(n => {
            const cfg = TYPE_CONFIG[n.type] || TYPE_CONFIG.info;
            const Icon = cfg.icon;
            return (
              <Card key={n.id} className={`border-gray-100 shadow-sm transition-all ${!n.read ? "border-l-4 border-l-orange-400 bg-orange-50/30" : ""}`}>
                <CardContent className="p-4 flex items-start gap-3">
                  <div className={`w-9 h-9 rounded-xl ${cfg.bg} flex items-center justify-center shrink-0 mt-0.5`}>
                    <Icon className={`w-4 h-4 ${cfg.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm font-semibold ${!n.read ? "text-gray-900" : "text-gray-700"}`}>{n.title}</p>
                      <span className="text-[11px] text-gray-400 shrink-0 mt-0.5">{formatDate(n.createdAt || n.created_at)}</span>
                    </div>
                    <p className="text-sm text-gray-500 mt-0.5 leading-relaxed">{n.message}</p>
                  </div>
                  {!n.read && <div className="w-2 h-2 rounded-full bg-orange-500 shrink-0 mt-2" />}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
