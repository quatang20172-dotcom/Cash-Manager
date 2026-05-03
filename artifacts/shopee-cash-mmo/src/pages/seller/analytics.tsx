import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader } from "@/components/ui/loader";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";
import { MousePointerClick, ShoppingBag, TrendingUp, Link2, Activity, Wallet, QrCode, Layers, Hand } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }

const PLATFORM_COLORS: Record<string, string> = { shopee: "#EE4D2D", lazada: "#0F146D", tiktok: "#010101" };
const PLATFORM_LABELS: Record<string, string> = { shopee: "Shopee", lazada: "Lazada", tiktok: "TikTok Shop" };

const SOURCE_COLORS: Record<string, string> = { manual: "#6366f1", bulk: "#f59e0b", qr: "#10b981" };
const SOURCE_LABELS: Record<string, string> = { manual: "Thêm thủ công", bulk: "Tạo hàng loạt", qr: "QR Code" };
const SOURCE_ICONS: Record<string, React.ElementType> = { manual: Hand, bulk: Layers, qr: QrCode };

type SourceBreakdown = { source: string; count: number; clicks: number; orders: number | null; revenue: number | null };

type Analytics = {
  summary: {
    totalLinks: number; activeLinks: number; totalClicks: number; totalOrders: number;
    totalRevenue: number; totalCommission: number; conversionRate: number; totalQrClicks: number;
  };
  topLinks: any[];
  trend: { date: string; clicks: number; orders: number }[];
  platformBreakdown: { platform: string; count: number; clicks: number }[];
  sourceBreakdown: SourceBreakdown[];
};

export default function SellerAnalytics() {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"overview" | "links" | "platform" | "source">("overview");

  useEffect(() => {
    const t = getToken();
    fetch(`${BASE}/api/seller-links/analytics`, { headers: { Authorization: `Bearer ${t}` } })
      .then(r => r.ok ? r.json() : null)
      .then(d => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-20"><Loader size="lg" /></div>;
  if (!data) return <div className="text-center py-20 text-gray-400">Không thể tải dữ liệu</div>;

  const { summary, topLinks, trend, platformBreakdown, sourceBreakdown = [] } = data;
  const totalSourceClicks = sourceBreakdown.reduce((s, x) => s + x.clicks, 0);
  const qrClickCount = summary.totalQrClicks ?? 0;
  const nonQrClickCount = summary.totalClicks - qrClickCount;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      <div>
        <h1 className="text-2xl font-black text-gray-900">Phân tích hiệu suất</h1>
        <p className="text-sm text-gray-500 mt-1">Theo dõi hiệu quả & hoa hồng kiếm được từ link affiliate của shop</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Link đang hoạt động", value: `${summary.activeLinks}/${summary.totalLinks}`, icon: Link2, color: "text-orange-600", bg: "bg-orange-50" },
          { label: "Tổng lượt click", value: summary.totalClicks.toLocaleString("vi-VN"), icon: MousePointerClick, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Click từ QR", value: qrClickCount.toLocaleString("vi-VN"), icon: QrCode, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Tổng đơn hàng", value: summary.totalOrders.toLocaleString("vi-VN"), icon: ShoppingBag, color: "text-green-600", bg: "bg-green-50" },
          { label: "Tỉ lệ chuyển đổi", value: `${summary.conversionRate.toFixed(1)}%`, icon: Activity, color: "text-purple-600", bg: "bg-purple-50" },
          { label: "Hoa hồng nhận được", value: `${(summary.totalCommission || 0).toLocaleString("vi-VN")}đ`, icon: Wallet, color: "text-emerald-600", bg: "bg-emerald-50" },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <Card key={label} className="border-gray-100 shadow-sm">
            <CardContent className="p-4">
              <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center mb-3`}>
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
              <p className={`text-xl font-black ${color}`}>{value}</p>
              <p className="text-[11px] text-gray-400 mt-0.5 leading-tight">{label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tab nav */}
      <div className="flex gap-2 flex-wrap">
        {([
          { id: "overview", label: "Xu hướng 7 ngày" },
          { id: "links", label: "Top links" },
          { id: "platform", label: "Theo sàn" },
          { id: "source", label: "Theo nguồn tạo" },
        ] as const).map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === t.id ? "bg-orange-500 text-white" : "bg-white border border-gray-100 text-gray-600 hover:bg-gray-50"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="border-gray-100 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Lượt click theo ngày</CardTitle>
            </CardHeader>
            <CardContent className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="date" tickFormatter={v => v.slice(5)} fontSize={11} stroke="#999" />
                  <YAxis fontSize={11} stroke="#999" />
                  <Tooltip labelFormatter={l => `Ngày ${l}`} formatter={(v: number) => [`${v} clicks`, "Clicks"]} />
                  <Line type="monotone" dataKey="clicks" stroke="#EE4D2D" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-gray-100 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Đơn hàng theo ngày</CardTitle>
            </CardHeader>
            <CardContent className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="date" tickFormatter={v => v.slice(5)} fontSize={11} stroke="#999" />
                  <YAxis fontSize={11} stroke="#999" />
                  <Tooltip labelFormatter={l => `Ngày ${l}`} formatter={(v: number) => [`${v} đơn`, "Đơn hàng"]} />
                  <Bar dataKey="orders" fill="#22c55e" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "links" && (
        <Card className="border-gray-100 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Top link hoạt động tốt nhất</CardTitle>
            <CardDescription>Xếp theo lượt click</CardDescription>
          </CardHeader>
          <CardContent>
            {topLinks.length === 0 ? (
              <div className="text-center py-12 text-gray-400 text-sm">Chưa có dữ liệu</div>
            ) : (
              <div className="space-y-3">
                {topLinks.map((link, i) => {
                  const src = link.source || "manual";
                  const SourceIcon = SOURCE_ICONS[src] || Hand;
                  return (
                    <div key={link.id} className="flex items-center gap-4 p-3 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors">
                      <span className="w-6 h-6 rounded-full bg-orange-100 text-orange-600 text-xs font-black flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800 truncate">{link.productTitle}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <p className="text-[11px] text-gray-400">{PLATFORM_LABELS[link.platform]} · Hoa hồng {link.commissionPercent ?? link.cashbackPercent}%</p>
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                            style={{ backgroundColor: SOURCE_COLORS[src] + "20", color: SOURCE_COLORS[src] }}>
                            <SourceIcon className="w-2.5 h-2.5" />
                            {SOURCE_LABELS[src]}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-black text-blue-600">{link.clickCount.toLocaleString()} clicks</p>
                        <div className="flex items-center justify-end gap-1 mt-0.5">
                          {link.qrClickCount > 0 && (
                            <span className="text-[10px] text-emerald-600 font-semibold">
                              <QrCode className="w-2.5 h-2.5 inline mr-0.5" />{link.qrClickCount} QR
                            </span>
                          )}
                          <p className="text-[11px] text-gray-400">{link.orderCount} đơn</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "platform" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="border-gray-100 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Phân bổ theo sàn</CardTitle>
            </CardHeader>
            <CardContent className="h-56">
              {platformBreakdown.some(p => p.count > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={platformBreakdown.filter(p => p.count > 0)} dataKey="count" nameKey="platform"
                      cx="50%" cy="50%" outerRadius={80} label={({ platform, percent }) => `${PLATFORM_LABELS[platform]} ${(percent * 100).toFixed(0)}%`}
                      labelLine={false} fontSize={11}>
                      {platformBreakdown.map(p => <Cell key={p.platform} fill={PLATFORM_COLORS[p.platform]} />)}
                    </Pie>
                    <Tooltip formatter={(v: number, name: string) => [v, PLATFORM_LABELS[name]]} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-gray-400 text-sm">Chưa có dữ liệu</div>
              )}
            </CardContent>
          </Card>

          <Card className="border-gray-100 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Click theo sàn</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 mt-2">
                {platformBreakdown.map(p => (
                  <div key={p.platform}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-semibold text-gray-700">{PLATFORM_LABELS[p.platform]}</span>
                      <span className="text-gray-500">{p.clicks.toLocaleString()} clicks · {p.count} link</span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{
                        width: `${summary.totalClicks > 0 ? (p.clicks / summary.totalClicks * 100) : 0}%`,
                        backgroundColor: PLATFORM_COLORS[p.platform],
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "source" && (
        <div className="space-y-4">
          {/* QR vs Regular click split */}
          <Card className="border-gray-100 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">QR Scan vs. Click thường</CardTitle>
              <CardDescription>Phân bổ click từ QR code và truy cập trực tiếp</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                  <div className="flex items-center gap-2 mb-1">
                    <QrCode className="w-4 h-4 text-emerald-600" />
                    <span className="text-sm font-bold text-emerald-700">Click từ QR</span>
                  </div>
                  <p className="text-2xl font-black text-emerald-600">{qrClickCount.toLocaleString("vi-VN")}</p>
                  <p className="text-xs text-emerald-500 mt-0.5">
                    {summary.totalClicks > 0 ? ((qrClickCount / summary.totalClicks) * 100).toFixed(1) : 0}% tổng clicks
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-blue-50 border border-blue-100">
                  <div className="flex items-center gap-2 mb-1">
                    <MousePointerClick className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-bold text-blue-700">Click trực tiếp</span>
                  </div>
                  <p className="text-2xl font-black text-blue-600">{nonQrClickCount.toLocaleString("vi-VN")}</p>
                  <p className="text-xs text-blue-500 mt-0.5">
                    {summary.totalClicks > 0 ? ((nonQrClickCount / summary.totalClicks) * 100).toFixed(1) : 0}% tổng clicks
                  </p>
                </div>
              </div>
              {summary.totalClicks > 0 && (
                <div className="h-3 bg-blue-100 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full transition-all"
                    style={{ width: `${(qrClickCount / summary.totalClicks) * 100}%` }} />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Source creation breakdown */}
          <Card className="border-gray-100 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Hiệu suất theo nguồn tạo link</CardTitle>
              <CardDescription>
                Thủ công / Hàng loạt: click trực tiếp (không qua QR). QR Code: tổng lượt quét QR trên mọi link.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {sourceBreakdown.map(src => {
                  const Icon = SOURCE_ICONS[src.source] || Hand;
                  const color = SOURCE_COLORS[src.source] || "#999";
                  return (
                    <div key={src.source} className="p-4 rounded-2xl border border-gray-100 bg-gray-50 space-y-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: color + "20" }}>
                          <Icon className="w-4 h-4" style={{ color }} />
                        </div>
                        <span className="font-bold text-gray-800 text-sm">{SOURCE_LABELS[src.source]}</span>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Số link</span>
                          <span className="font-semibold text-gray-800">{src.count}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Lượt click</span>
                          <span className="font-bold" style={{ color }}>{src.clicks.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Đơn hàng</span>
                          <span className="font-semibold text-gray-800">
                            {src.orders !== null ? src.orders : <span className="text-gray-400 text-xs italic">N/A</span>}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Doanh thu</span>
                          <span className="font-semibold text-gray-800">
                            {src.revenue !== null ? `${src.revenue.toLocaleString("vi-VN")}đ` : <span className="text-gray-400 text-xs italic">N/A</span>}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{
                          width: `${totalSourceClicks > 0 ? (src.clicks / totalSourceClicks * 100) : 0}%`,
                          backgroundColor: color,
                        }} />
                      </div>
                      <p className="text-[11px] text-gray-400 text-right">
                        {totalSourceClicks > 0 ? ((src.clicks / totalSourceClicks) * 100).toFixed(1) : 0}% tổng clicks
                      </p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Source clicks bar chart */}
          <Card className="border-gray-100 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Click theo nguồn tạo link</CardTitle>
            </CardHeader>
            <CardContent className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sourceBreakdown} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f0f0f0" />
                  <XAxis type="number" fontSize={11} stroke="#999" />
                  <YAxis dataKey="source" type="category" tickFormatter={v => SOURCE_LABELS[v] || v} fontSize={11} stroke="#999" width={100} />
                  <Tooltip formatter={(v: number) => [`${v} clicks`, "Clicks"]} labelFormatter={l => SOURCE_LABELS[l] || l} />
                  <Bar dataKey="clicks" radius={[0, 4, 4, 0]}>
                    {sourceBreakdown.map(s => <Cell key={s.source} fill={SOURCE_COLORS[s.source]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
