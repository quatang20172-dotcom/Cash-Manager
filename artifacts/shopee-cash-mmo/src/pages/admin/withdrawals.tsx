import { useEffect, useState, useCallback } from "react";
import { adminApi } from "@/lib/admin-api";
import { formatCurrency } from "@/lib/format";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { CheckCircle2, XCircle, Clock, ChevronLeft, ChevronRight, Filter } from "lucide-react";

const STATUSES = [
  { value: "", label: "Tất cả" },
  { value: "pending", label: "Chờ duyệt" },
  { value: "completed", label: "Đã xử lý" },
  { value: "rejected", label: "Từ chối" },
];

const METHOD_LABELS: Record<string, string> = {
  bank_transfer: "Ngân hàng",
  momo: "MoMo",
  zalopay: "ZaloPay",
  shopee_pay: "ShopeePay",
};

export default function AdminWithdrawals() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const [actionModal, setActionModal] = useState<{ wd: any; action: "approve" | "reject" } | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok }); setTimeout(() => setToast(null), 3000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getWithdrawals({ status, page: String(page), limit: "20" });
      setData(res);
    } finally { setLoading(false); }
  }, [status, page]);

  useEffect(() => { load(); }, [load]);

  const handleAction = async () => {
    if (!actionModal) return;
    setSaving(true);
    try {
      await adminApi.updateWithdrawal(actionModal.wd.id, actionModal.action, note);
      showToast(actionModal.action === "approve" ? "Đã duyệt lệnh rút" : "Đã từ chối lệnh rút");
      setActionModal(null);
      setNote("");
      load();
    } catch (e: any) { showToast(e.message, false); }
    finally { setSaving(false); }
  };

  const totalPages = Math.ceil((data?.total ?? 0) / 20);

  return (
    <AdminLayout>
      {toast && (
        <div className={`fixed top-4 right-4 z-50 text-white text-sm px-4 py-2.5 rounded-xl shadow-lg ${toast.ok ? "bg-green-600" : "bg-red-600"}`}>
          {toast.msg}
        </div>
      )}

      {actionModal && (
        <div className="fixed inset-0 z-40 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 ${actionModal.action === "approve" ? "bg-green-100" : "bg-red-100"}`}>
              {actionModal.action === "approve"
                ? <CheckCircle2 className="w-6 h-6 text-green-600" />
                : <XCircle className="w-6 h-6 text-red-600" />}
            </div>
            <h3 className="font-bold text-center text-gray-900 mb-1">
              {actionModal.action === "approve" ? "Duyệt lệnh rút tiền" : "Từ chối lệnh rút tiền"}
            </h3>
            <div className="bg-gray-50 rounded-xl p-4 mb-4 text-sm space-y-1">
              <div className="flex justify-between"><span className="text-gray-500">Người dùng</span><span className="font-medium">{actionModal.wd.user_name}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Số tiền</span><span className="font-bold text-orange-600">{formatCurrency(actionModal.wd.amount)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Phương thức</span><span>{METHOD_LABELS[actionModal.wd.account_type] ?? actionModal.wd.account_type}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Tài khoản</span><span>{actionModal.wd.account_number}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Tên</span><span>{actionModal.wd.account_name}</span></div>
            </div>
            <div className="mb-4">
              <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Ghi chú {actionModal.action === "reject" ? "(bắt buộc)" : "(tuỳ chọn)"}</label>
              <textarea value={note} onChange={e => setNote(e.target.value)} rows={2}
                placeholder={actionModal.action === "reject" ? "Lý do từ chối..." : "Ghi chú thêm..."}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none" />
            </div>
            <div className="flex gap-2">
              <button onClick={() => { setActionModal(null); setNote(""); }}
                className="flex-1 py-2.5 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50">
                Hủy
              </button>
              <button onClick={handleAction} disabled={saving || (actionModal.action === "reject" && !note.trim())}
                className={`flex-1 py-2.5 rounded-lg text-white text-sm font-semibold disabled:opacity-50 ${actionModal.action === "approve" ? "bg-green-600 hover:bg-green-700" : "bg-red-500 hover:bg-red-600"}`}>
                {saving ? "Đang xử lý..." : actionModal.action === "approve" ? "Xác nhận duyệt" : "Xác nhận từ chối"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Quản lý thanh toán</h1>
          <p className="text-sm text-gray-500 mt-0.5">Duyệt hoặc từ chối các lệnh rút tiền</p>
        </div>

        {/* Filter */}
        <div className="bg-white rounded-xl border border-gray-100 p-4 flex gap-2 shadow-sm">
          {STATUSES.map(s => (
            <button key={s.value} onClick={() => { setStatus(s.value); setPage(1); }}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors ${status === s.value ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              {s.label}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {["ID","Người dùng","Số tiền","Phương thức","Tài khoản","Ngày yêu cầu","Trạng thái","Thao tác"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  <tr><td colSpan={8} className="text-center py-12 text-gray-400">Đang tải...</td></tr>
                ) : !data?.withdrawals.length ? (
                  <tr><td colSpan={8} className="text-center py-12 text-gray-400">Không có lệnh rút nào</td></tr>
                ) : data.withdrawals.map((w: any) => (
                  <tr key={w.id} className={`hover:bg-gray-50/50 transition-colors ${w.status === "pending" ? "bg-yellow-50/30" : ""}`}>
                    <td className="px-4 py-3 text-gray-400 text-xs">#{w.id}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900 text-xs">{w.user_name}</p>
                      <p className="text-gray-400 text-[10px]">{w.user_phone ?? w.user_email}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-orange-600 text-sm">{formatCurrency(w.amount)}</td>
                    <td className="px-4 py-3 text-gray-600 text-xs">{METHOD_LABELS[w.account_type] ?? w.account_type}</td>
                    <td className="px-4 py-3 text-xs">
                      <p className="text-gray-800 font-medium">{w.account_number}</p>
                      <p className="text-gray-400">{w.account_name}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                      {new Date(w.created_at).toLocaleDateString("vi-VN")}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-[10px] px-2 py-1 rounded-full font-semibold ${
                        w.status === "pending" ? "bg-yellow-100 text-yellow-700"
                        : w.status === "completed" ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-700"
                      }`}>
                        {w.status === "pending" ? "Chờ duyệt" : w.status === "completed" ? "Đã chuyển" : "Từ chối"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {w.status === "pending" ? (
                        <div className="flex gap-1.5">
                          <button onClick={() => setActionModal({ wd: w, action: "approve" })}
                            className="flex items-center gap-1 px-2.5 py-1.5 bg-green-50 text-green-700 rounded-lg text-[10px] font-semibold hover:bg-green-100 transition-colors">
                            <CheckCircle2 className="w-3 h-3" /> Duyệt
                          </button>
                          <button onClick={() => setActionModal({ wd: w, action: "reject" })}
                            className="flex items-center gap-1 px-2.5 py-1.5 bg-red-50 text-red-600 rounded-lg text-[10px] font-semibold hover:bg-red-100 transition-colors">
                            <XCircle className="w-3 h-3" /> Từ chối
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-gray-400">
                          {w.processed_at ? new Date(w.processed_at).toLocaleDateString("vi-VN") : "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
              <span className="text-xs text-gray-400">Trang {page}/{totalPages} · {data?.total ?? 0} lệnh</span>
              <div className="flex gap-1">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                  className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-30"><ChevronLeft className="w-4 h-4" /></button>
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                  className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-30"><ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
