import { useEffect, useState, useCallback } from "react";
import { adminApi } from "@/lib/admin-api";
import { formatCurrency } from "@/lib/format";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { ShoppingBag, Link2, ChevronLeft, ChevronRight, Search, ExternalLink, MousePointerClick } from "lucide-react";

const ORDER_STATUSES = [
  { value: "", label: "Tất cả đơn" },
  { value: "pending", label: "Chờ" },
  { value: "confirmed", label: "Xác nhận" },
  { value: "completed", label: "Hoàn thành" },
  { value: "cancelled", label: "Hủy" },
];

export default function AdminOrders() {
  const [tab, setTab] = useState<"orders" | "links">("orders");
  const [ordersData, setOrdersData] = useState<any>(null);
  const [linksData, setLinksData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [orderStatus, setOrderStatus] = useState("");
  const [linkSearch, setLinkSearch] = useState("");
  const [page, setPage] = useState(1);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getOrders({ status: orderStatus, page: String(page), limit: "20" });
      setOrdersData(res);
    } finally { setLoading(false); }
  }, [orderStatus, page]);

  const loadLinks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getLinks({ search: linkSearch, page: String(page), limit: "20" });
      setLinksData(res);
    } finally { setLoading(false); }
  }, [linkSearch, page]);

  useEffect(() => {
    setPage(1);
  }, [tab]);

  useEffect(() => {
    if (tab === "orders") loadOrders(); else loadLinks();
  }, [tab, loadOrders, loadLinks]);

  const totalOrders = Math.ceil((ordersData?.total ?? 0) / 20);
  const totalLinks = Math.ceil((linksData?.total ?? 0) / 20);

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Đơn hàng & Link affiliate</h1>
          <p className="text-sm text-gray-500 mt-0.5">Theo dõi đơn hàng và link tracking được tạo</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          <button onClick={() => setTab("orders")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${tab === "orders" ? "bg-orange-500 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
            <ShoppingBag className="w-4 h-4" /> Đơn hàng
            {ordersData?.total ? <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${tab === "orders" ? "bg-white/20" : "bg-gray-100"}`}>{ordersData.total}</span> : null}
          </button>
          <button onClick={() => setTab("links")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${tab === "links" ? "bg-orange-500 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
            <Link2 className="w-4 h-4" /> Link Affiliate
            {linksData?.total ? <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${tab === "links" ? "bg-white/20" : "bg-gray-100"}`}>{linksData.total}</span> : null}
          </button>
        </div>

        {tab === "orders" ? (
          <>
            {/* Order filters */}
            <div className="bg-white rounded-xl border border-gray-100 p-4 flex gap-2 shadow-sm flex-wrap">
              {ORDER_STATUSES.map(s => (
                <button key={s.value} onClick={() => { setOrderStatus(s.value); setPage(1); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${orderStatus === s.value ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                  {s.label}
                </button>
              ))}
            </div>

            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      {["ID","Người dùng","Sản phẩm","Giá trị","Cashback","Trạng thái","Ngày"].map(h => (
                        <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {loading ? (
                      <tr><td colSpan={7} className="text-center py-12 text-gray-400">Đang tải...</td></tr>
                    ) : !ordersData?.orders.length ? (
                      <tr><td colSpan={7} className="text-center py-12 text-gray-400">Không có đơn hàng</td></tr>
                    ) : ordersData.orders.map((o: any) => (
                      <tr key={o.id} className="hover:bg-gray-50/50">
                        <td className="px-4 py-3 text-gray-400 text-xs">#{o.id}</td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-medium text-gray-900">{o.user_name}</p>
                          <p className="text-gray-400">{o.user_email}</p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-medium text-gray-800 max-w-[160px] truncate">{o.deal_title}</p>
                          <p className="text-gray-400">{o.shop_name}</p>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-gray-800">{formatCurrency(o.order_amount)}</td>
                        <td className="px-4 py-3 text-xs font-semibold text-green-600">
                          +{formatCurrency(o.cashback_amount)}
                          <p className="text-[10px] text-gray-400 font-normal">{o.cashback_percent}%</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                            o.status === "completed" ? "bg-green-100 text-green-700"
                            : o.status === "pending" ? "bg-yellow-100 text-yellow-700"
                            : o.status === "cancelled" ? "bg-red-100 text-red-700"
                            : "bg-blue-100 text-blue-700"
                          }`}>{o.status}</span>
                        </td>
                        <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                          {new Date(o.created_at).toLocaleDateString("vi-VN")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totalOrders > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
                  <span className="text-xs text-gray-400">Trang {page}/{totalOrders} · {ordersData?.total} đơn</span>
                  <div className="flex gap-1">
                    <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page===1} className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30"><ChevronLeft className="w-4 h-4"/></button>
                    <button onClick={() => setPage(p => Math.min(totalOrders, p+1))} disabled={page===totalOrders} className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30"><ChevronRight className="w-4 h-4"/></button>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Links filters */}
            <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                <input value={linkSearch} onChange={e => { setLinkSearch(e.target.value); setPage(1); }}
                  placeholder="Tìm theo tên SP, URL, người dùng..."
                  className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      {["Link","Người tạo","Sản phẩm","Cashback","Click","Ngày","URL gốc"].map(h => (
                        <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {loading ? (
                      <tr><td colSpan={7} className="text-center py-12 text-gray-400">Đang tải...</td></tr>
                    ) : !linksData?.links.length ? (
                      <tr><td colSpan={7} className="text-center py-12 text-gray-400">Không có link</td></tr>
                    ) : linksData.links.map((l: any) => (
                      <tr key={l.id} className="hover:bg-gray-50/50">
                        <td className="px-4 py-3 font-mono text-xs text-orange-600">{l.tracking_code}</td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-medium text-gray-900">{l.user_name ?? "Khách"}</p>
                          <p className="text-gray-400">{l.phone ?? l.user_email ?? "—"}</p>
                        </td>
                        <td className="px-4 py-3 text-xs max-w-[180px]">
                          <p className="truncate font-medium text-gray-800">{l.product_title ?? "—"}</p>
                          <p className="text-gray-400">{l.shop_name ?? ""}</p>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-green-600">{l.cashback_percent}%</td>
                        <td className="px-4 py-3 text-xs">
                          <div className="flex items-center gap-1 text-gray-600">
                            <MousePointerClick className="w-3 h-3" />{l.click_count}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                          {new Date(l.created_at).toLocaleDateString("vi-VN")}
                        </td>
                        <td className="px-4 py-3">
                          <a href={l.original_url} target="_blank" rel="noopener noreferrer"
                            className="text-gray-400 hover:text-orange-500 transition-colors">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totalLinks > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
                  <span className="text-xs text-gray-400">Trang {page}/{totalLinks} · {linksData?.total} link</span>
                  <div className="flex gap-1">
                    <button onClick={() => setPage(p => Math.max(1,p-1))} disabled={page===1} className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30"><ChevronLeft className="w-4 h-4"/></button>
                    <button onClick={() => setPage(p => Math.min(totalLinks,p+1))} disabled={page===totalLinks} className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30"><ChevronRight className="w-4 h-4"/></button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
