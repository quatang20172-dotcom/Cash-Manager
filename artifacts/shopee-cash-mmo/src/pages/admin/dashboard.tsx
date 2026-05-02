import { useEffect, useState } from "react";
import { adminApi } from "@/lib/admin-api";
import { formatCurrency } from "@/lib/format";
import { AdminLayout } from "@/components/admin/AdminLayout";
import {
  Users, Link2, CreditCard, ShoppingBag, TrendingUp,
  Clock, CheckCircle2, MousePointerClick, ArrowUpRight, ArrowDownRight
} from "lucide-react";

interface DashboardData {
  stats: {
    totalUsers: number; totalShoppers: number; totalLinks: number;
    totalClicks: number; pendingWithdrawals: number;
    pendingWithdrawalAmount: number; completedWithdrawalAmount: number;
    pendingOrders: number; totalCashbackPaid: number;
  };
  recentWithdrawals: any[];
  recentUsers: any[];
  dailyRevenue: { day: string; cashback: number; withdrawals: number }[];
}

function StatCard({ title, value, sub, icon: Icon, color, badge }: {
  title: string; value: string | number; sub?: string;
  icon: any; color: string; badge?: { label: string; urgent?: boolean };
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-5 flex items-start gap-4 shadow-sm">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-gray-500 mb-0.5">{title}</p>
        <p className="text-2xl font-bold text-gray-900 leading-tight">{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
      {badge && (
        <span className={`text-[10px] font-bold px-2 py-1 rounded-full shrink-0 ${
          badge.urgent ? "bg-red-100 text-red-600" : "bg-green-100 text-green-600"
        }`}>
          {badge.label}
        </span>
      )}
    </div>
  );
}

function MiniBar({ data }: { data: { day: string; cashback: number; withdrawals: number }[] }) {
  if (!data.length) return <div className="text-center text-gray-400 text-sm py-8">Chưa có dữ liệu</div>;
  const max = Math.max(...data.map(d => d.cashback + d.withdrawals), 1);
  const days = ["CN","T2","T3","T4","T5","T6","T7"];
  return (
    <div className="flex items-end gap-1.5 h-24 w-full">
      {data.map((d, i) => {
        const cashH = (d.cashback / max) * 100;
        const wdH = (d.withdrawals / max) * 100;
        const date = new Date(d.day);
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-0.5" title={`${d.day}\nCashback: ${formatCurrency(d.cashback)}\nRút: ${formatCurrency(d.withdrawals)}`}>
            <div className="w-full flex flex-col justify-end" style={{ height: "80px" }}>
              <div className="w-full bg-green-400 rounded-sm" style={{ height: `${cashH}%`, minHeight: cashH > 0 ? 2 : 0 }} />
              <div className="w-full bg-orange-300 rounded-sm mt-0.5" style={{ height: `${wdH}%`, minHeight: wdH > 0 ? 2 : 0 }} />
            </div>
            <span className="text-[9px] text-gray-400">{days[date.getDay()]}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function AdminDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.getDashboard().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <AdminLayout>
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    </AdminLayout>
  );

  const s = data?.stats;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Tổng quan</h1>
          <p className="text-sm text-gray-500 mt-0.5">Dữ liệu thời gian thực của nền tảng ShopeeCash</p>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Người dùng" value={s?.totalUsers ?? 0}
            sub={`${s?.totalShoppers ?? 0} shopper`}
            icon={Users} color="bg-blue-100 text-blue-600" />
          <StatCard title="Link đã tạo" value={s?.totalLinks ?? 0}
            sub={`${(s?.totalClicks ?? 0).toLocaleString()} lượt click`}
            icon={Link2} color="bg-purple-100 text-purple-600" />
          <StatCard title="Chờ rút tiền" value={formatCurrency(s?.pendingWithdrawalAmount ?? 0)}
            sub={`${s?.pendingWithdrawals ?? 0} lệnh`}
            icon={CreditCard} color="bg-orange-100 text-orange-600"
            badge={s?.pendingWithdrawals ? { label: `${s.pendingWithdrawals} chờ`, urgent: true } : undefined} />
          <StatCard title="Đã thanh toán" value={formatCurrency(s?.completedWithdrawalAmount ?? 0)}
            sub="Tổng cộng" icon={CheckCircle2} color="bg-green-100 text-green-600" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Revenue chart */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="font-semibold text-gray-900 text-sm">Doanh thu 7 ngày</p>
                <p className="text-xs text-gray-400 mt-0.5">Cashback phát sinh & tiền đã rút</p>
              </div>
              <div className="flex items-center gap-3 text-[10px]">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-400 inline-block" /> Cashback</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-300 inline-block" /> Rút</span>
              </div>
            </div>
            <MiniBar data={data?.dailyRevenue ?? []} />
          </div>

          {/* Quick stats */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
            <p className="font-semibold text-gray-900 text-sm mb-4">Chỉ số nhanh</p>
            <div className="space-y-3">
              {[
                { label: "Tổng cashback đã phát", value: formatCurrency(s?.totalCashbackPaid ?? 0), up: true },
                { label: "Đơn hàng đang xử lý", value: `${s?.pendingOrders ?? 0} đơn`, up: false },
                { label: "Lượt click affiliate", value: (s?.totalClicks ?? 0).toLocaleString(), up: true },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                  <span className="text-xs text-gray-500">{item.label}</span>
                  <div className="flex items-center gap-1">
                    {item.up ? <ArrowUpRight className="w-3 h-3 text-green-500" /> : <ArrowDownRight className="w-3 h-3 text-orange-400" />}
                    <span className="text-xs font-bold text-gray-800">{item.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Recent withdrawals */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
              <p className="font-semibold text-gray-900 text-sm">Yêu cầu rút tiền gần nhất</p>
              <a href="/admin/withdrawals" className="text-xs text-orange-500 hover:underline">Xem tất cả →</a>
            </div>
            <div className="divide-y divide-gray-50">
              {data?.recentWithdrawals.length === 0 && (
                <p className="text-center text-sm text-gray-400 py-6">Chưa có yêu cầu</p>
              )}
              {data?.recentWithdrawals.map((w: any) => (
                <div key={w.id} className="px-5 py-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-800">{w.user_name}</p>
                    <p className="text-xs text-gray-400">{w.account_type} · {w.account_number}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-gray-900">{formatCurrency(w.amount)}</p>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                      w.status === "pending" ? "bg-yellow-100 text-yellow-700"
                      : w.status === "completed" ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
                    }`}>{w.status === "pending" ? "Chờ" : w.status === "completed" ? "Đã xử lý" : "Từ chối"}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent users */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
              <p className="font-semibold text-gray-900 text-sm">Người dùng mới nhất</p>
              <a href="/admin/users" className="text-xs text-orange-500 hover:underline">Xem tất cả →</a>
            </div>
            <div className="divide-y divide-gray-50">
              {data?.recentUsers.map((u: any) => (
                <div key={u.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold text-xs shrink-0">
                    {u.name?.[0] ?? "?"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{u.name}</p>
                    <p className="text-xs text-gray-400 truncate">{u.email}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                    u.role === "admin" ? "bg-purple-100 text-purple-700"
                    : u.role === "seller" ? "bg-blue-100 text-blue-700"
                    : "bg-gray-100 text-gray-600"
                  }`}>{u.role}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
