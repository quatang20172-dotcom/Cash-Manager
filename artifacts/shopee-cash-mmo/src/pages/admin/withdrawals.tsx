import { useEffect, useState, useCallback } from "react";
import { adminApi, TwoFaRequiredError } from "@/lib/admin-api";
import { formatCurrency } from "@/lib/format";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { TwoFaPromptModal } from "@/components/admin/TwoFaPromptModal";
import {
  CheckCircle2, XCircle, ChevronLeft, ChevronRight, Search, Filter as FilterIcon,
  Settings2, Zap, Bot, Wallet, Clock, AlertTriangle, X, ChevronDown,
} from "lucide-react";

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

const ALL_METHODS = ["momo", "zalopay", "bank_transfer", "shopee_pay"];

export default function AdminWithdrawals() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [status, setStatus] = useState("pending");
  const [search, setSearch] = useState("");
  const [accountType, setAccountType] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [page, setPage] = useState(1);
  const [actionModal, setActionModal] = useState<{ wd: any; action: "approve" | "reject" } | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  // Bulk select
  const [selected, setSelected] = useState<Set<number>>(new Set());

  // Auto-payout settings panel
  const [showAutoPanel, setShowAutoPanel] = useState(false);
  const [autoSettings, setAutoSettings] = useState<any>(null);

  // 2FA gate
  const [twoFaModal, setTwoFaModal] = useState<{ retry: () => Promise<void> } | null>(null);

  const showToast = (msg: string, ok = true) => { setToast({ msg, ok }); setTimeout(() => setToast(null), 3000); };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { status, page: String(page), limit: "20" };
      if (search.trim()) params.search = search.trim();
      if (accountType) params.accountType = accountType;
      if (minAmount) params.minAmount = minAmount;
      if (maxAmount) params.maxAmount = maxAmount;
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;
      const res = await adminApi.getWithdrawals(params);
      setData(res);
      setSelected(new Set());
    } finally { setLoading(false); }
  }, [status, page, search, accountType, minAmount, maxAmount, dateFrom, dateTo]);

  useEffect(() => { load(); }, [load]);

  const loadAutoSettings = async () => {
    try { setAutoSettings(await adminApi.getAutoPayoutSettings()); }
    catch (e: any) { showToast(e.message, false); }
  };

  useEffect(() => { if (showAutoPanel && !autoSettings) loadAutoSettings(); }, [showAutoPanel, autoSettings]);

  // Generic 2FA-aware action wrapper
  const run2faAware = async (fn: () => Promise<void>) => {
    try { await fn(); }
    catch (e: any) {
      if (e instanceof TwoFaRequiredError) {
        setTwoFaModal({ retry: fn });
      } else { showToast(e.message, false); }
    }
  };

  const handleAction = async () => {
    if (!actionModal) return;
    setSaving(true);
    await run2faAware(async () => {
      await adminApi.updateWithdrawal(actionModal.wd.id, actionModal.action, note);
      showToast(actionModal.action === "approve" ? "Đã duyệt lệnh rút" : "Đã từ chối lệnh rút");
      setActionModal(null); setNote("");
      load();
    });
    setSaving(false);
  };

  const toggleSelect = (id: number) => {
    setSelected(prev => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  const toggleSelectAll = () => {
    const pendingIds = (data?.withdrawals ?? []).filter((w: any) => w.status === "pending").map((w: any) => w.id);
    if (selected.size === pendingIds.length) setSelected(new Set());
    else setSelected(new Set(pendingIds));
  };

  const handleBulkApprove = async () => {
    if (selected.size === 0) return;
    if (!confirm(`Duyệt ${selected.size} lệnh rút đã chọn?`)) return;
    setSaving(true);
    await run2faAware(async () => {
      const r = await adminApi.bulkApproveWithdrawals(Array.from(selected), "Duyệt hàng loạt từ admin");
      showToast(`Đã duyệt ${r.approvedCount}/${r.requestedCount} lệnh · Tổng ${formatCurrency(r.totalAmount)}`);
      load();
    });
    setSaving(false);
  };

  const saveAutoSettings = async () => {
    setSaving(true);
    await run2faAware(async () => {
      const r = await adminApi.updateAutoPayoutSettings(autoSettings);
      setAutoSettings(r);
      showToast(r.enabled ? "Đã bật tự động thanh toán" : "Đã tắt tự động thanh toán");
    });
    setSaving(false);
  };

  const clearFilters = () => {
    setSearch(""); setAccountType(""); setMinAmount(""); setMaxAmount(""); setDateFrom(""); setDateTo("");
    setPage(1);
  };

  const totalPages = Math.ceil((data?.total ?? 0) / 20);
  const stats = data?.stats;
  const pendingInPage = (data?.withdrawals ?? []).filter((w: any) => w.status === "pending");
  const allPendingSelected = pendingInPage.length > 0 && selected.size === pendingInPage.length;

  return (
    <AdminLayout>
      {toast && (
        <div className={`fixed top-4 right-4 z-50 text-white text-sm px-4 py-2.5 rounded-xl shadow-lg ${toast.ok ? "bg-green-600" : "bg-red-600"}`}>
          {toast.msg}
        </div>
      )}

      <TwoFaPromptModal
        open={!!twoFaModal}
        onClose={() => setTwoFaModal(null)}
        onVerified={() => { twoFaModal?.retry(); }}
        title="Xác thực 2FA để duyệt"
        description="Thao tác thanh toán cần mã 2FA gần đây để bảo mật."
      />

      {/* Approve/Reject Modal */}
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
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Quản lý thanh toán</h1>
            <p className="text-sm text-gray-500 mt-0.5">Bộ lọc nâng cao · Duyệt hàng loạt · Tự động thanh toán</p>
          </div>
          <button onClick={() => setShowAutoPanel(s => !s)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border transition-colors ${
              showAutoPanel ? "bg-orange-50 border-orange-300 text-orange-700" : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
            }`}>
            <Settings2 className="w-4 h-4" /> Tự động thanh toán
          </button>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard icon={Clock} label="Chờ duyệt" count={stats.pendingCount} sum={stats.pendingSum} color="yellow" />
            <StatCard icon={CheckCircle2} label="Đã chuyển" count={stats.completedCount} sum={stats.completedSum} color="green" />
            <StatCard icon={XCircle} label="Từ chối" count={stats.rejectedCount} sum={stats.rejectedSum} color="red" />
            <StatCard icon={Bot} label="Tự động duyệt" count={stats.autoProcessedCount} color="orange" />
          </div>
        )}

        {/* Auto-payout settings */}
        {showAutoPanel && (
          <div className="bg-white rounded-xl border-2 border-orange-200 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-9 h-9 rounded-lg bg-orange-100 flex items-center justify-center">
                <Zap className="w-5 h-5 text-orange-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-gray-900">Cấu hình tự động thanh toán</h3>
                <p className="text-xs text-gray-500">Lệnh rút thoả điều kiện sẽ được duyệt tức thì khi user gửi yêu cầu</p>
              </div>
              <button onClick={() => setShowAutoPanel(false)} className="p-1.5 rounded-lg hover:bg-gray-100">
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>
            {!autoSettings ? <div className="text-sm text-gray-400 py-4">Đang tải...</div> : (
              <div className="space-y-4">
                <label className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg cursor-pointer">
                  <input type="checkbox" checked={autoSettings.enabled}
                    onChange={e => setAutoSettings({ ...autoSettings, enabled: e.target.checked })}
                    className="w-4 h-4 accent-orange-500" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-800">Bật tự động duyệt thanh toán</p>
                    <p className="text-xs text-gray-500">Khi BẬT: lệnh rút thoả mọi điều kiện sẽ được duyệt ngay không cần admin xác nhận</p>
                  </div>
                </label>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <NumberField label="Giới hạn mỗi giao dịch (VND)" value={autoSettings.maxAmountPerTx}
                    hint="Lệnh trên ngưỡng này sẽ KHÔNG được tự động duyệt"
                    onChange={v => setAutoSettings({ ...autoSettings, maxAmountPerTx: v })} />
                  <NumberField label="Tổng giới hạn 1 ngày (VND)" value={autoSettings.dailyTotalLimit}
                    hint="Tổng tiền tự động duyệt mỗi ngày trên toàn hệ thống"
                    onChange={v => setAutoSettings({ ...autoSettings, dailyTotalLimit: v })} />
                  <NumberField label="Tuổi tài khoản tối thiểu (ngày)" value={autoSettings.minAccountAgeDays}
                    hint="User mới hơn ngưỡng này phải duyệt thủ công"
                    onChange={v => setAutoSettings({ ...autoSettings, minAccountAgeDays: v })} />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-2 block">Phương thức được phép tự động</label>
                  <div className="flex flex-wrap gap-2">
                    {ALL_METHODS.map(m => {
                      const on = autoSettings.allowedAccountTypes.includes(m);
                      return (
                        <button key={m} onClick={() => setAutoSettings({
                          ...autoSettings,
                          allowedAccountTypes: on
                            ? autoSettings.allowedAccountTypes.filter((x: string) => x !== m)
                            : [...autoSettings.allowedAccountTypes, m],
                        })} className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          on ? "bg-orange-500 text-white border-orange-500" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                        }`}>{METHOD_LABELS[m]}</button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p>Mọi thay đổi cấu hình & duyệt thanh toán đều cần xác thực 2FA nếu admin đã bật. Cấu hình hiện tại cập nhật lần cuối: {autoSettings.updatedAt ? new Date(autoSettings.updatedAt).toLocaleString("vi-VN") : "—"}</p>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t">
                  <button onClick={loadAutoSettings} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg">Đặt lại</button>
                  <button onClick={saveAutoSettings} disabled={saving}
                    className="px-5 py-2 bg-orange-500 text-white text-sm font-semibold rounded-lg hover:bg-orange-600 disabled:opacity-50">
                    {saving ? "Đang lưu..." : "Lưu cấu hình"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          <div className="p-4 flex gap-2 flex-wrap items-center border-b">
            {STATUSES.map(s => (
              <button key={s.value} onClick={() => { setStatus(s.value); setPage(1); }}
                className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors ${status === s.value ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                {s.label}
              </button>
            ))}
            <div className="flex-1 min-w-[200px] relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
                placeholder="Tìm theo email, tên, SĐT, số TK..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-300" />
            </div>
            <button onClick={() => setShowAdvanced(v => !v)}
              className="flex items-center gap-1 px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50 rounded-lg border border-gray-200">
              <FilterIcon className="w-3.5 h-3.5" /> Bộ lọc nâng cao <ChevronDown className={`w-3 h-3 transition-transform ${showAdvanced ? "rotate-180" : ""}`} />
            </button>
          </div>
          {showAdvanced && (
            <div className="p-4 grid grid-cols-2 md:grid-cols-5 gap-3 bg-gray-50 border-b text-xs">
              <div>
                <label className="text-gray-500 mb-1 block">Phương thức</label>
                <select value={accountType} onChange={e => { setAccountType(e.target.value); setPage(1); }}
                  className="w-full border border-gray-200 rounded-lg px-2 py-1.5 bg-white">
                  <option value="">Tất cả</option>
                  {ALL_METHODS.map(m => <option key={m} value={m}>{METHOD_LABELS[m]}</option>)}
                </select>
              </div>
              <div>
                <label className="text-gray-500 mb-1 block">Số tiền tối thiểu</label>
                <input type="number" value={minAmount} onChange={e => { setMinAmount(e.target.value); setPage(1); }}
                  placeholder="0" className="w-full border border-gray-200 rounded-lg px-2 py-1.5 bg-white" />
              </div>
              <div>
                <label className="text-gray-500 mb-1 block">Số tiền tối đa</label>
                <input type="number" value={maxAmount} onChange={e => { setMaxAmount(e.target.value); setPage(1); }}
                  placeholder="∞" className="w-full border border-gray-200 rounded-lg px-2 py-1.5 bg-white" />
              </div>
              <div>
                <label className="text-gray-500 mb-1 block">Từ ngày</label>
                <input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(1); }}
                  className="w-full border border-gray-200 rounded-lg px-2 py-1.5 bg-white" />
              </div>
              <div>
                <label className="text-gray-500 mb-1 block">Đến ngày</label>
                <input type="date" value={dateTo} onChange={e => { setDateTo(e.target.value); setPage(1); }}
                  className="w-full border border-gray-200 rounded-lg px-2 py-1.5 bg-white" />
              </div>
              <div className="col-span-2 md:col-span-5 flex justify-end">
                <button onClick={clearFilters} className="text-orange-600 hover:text-orange-700 font-semibold">Xoá bộ lọc</button>
              </div>
            </div>
          )}
          {selected.size > 0 && (
            <div className="px-4 py-2.5 bg-orange-50 border-b border-orange-100 flex items-center justify-between gap-3">
              <span className="text-xs text-orange-800 font-semibold">Đã chọn {selected.size} lệnh</span>
              <div className="flex gap-2">
                <button onClick={() => setSelected(new Set())} className="text-xs text-gray-600 hover:text-gray-800">Bỏ chọn</button>
                <button onClick={handleBulkApprove} disabled={saving}
                  className="px-3 py-1.5 bg-green-600 text-white text-xs font-semibold rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt {selected.size} lệnh
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-3 py-3 w-8">
                    {pendingInPage.length > 0 && (
                      <input type="checkbox" checked={allPendingSelected} onChange={toggleSelectAll} className="accent-orange-500" />
                    )}
                  </th>
                  {["ID","Người dùng","Số tiền","Phương thức","Tài khoản","Ngày yêu cầu","Trạng thái","Thao tác"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  <tr><td colSpan={9} className="text-center py-12 text-gray-400">Đang tải...</td></tr>
                ) : !data?.withdrawals?.length ? (
                  <tr><td colSpan={9} className="text-center py-12 text-gray-400">
                    <Wallet className="w-10 h-10 mx-auto mb-2 text-gray-200" />
                    Không có lệnh rút phù hợp
                  </td></tr>
                ) : data.withdrawals.map((w: any) => (
                  <tr key={w.id} className={`hover:bg-gray-50/50 transition-colors ${w.status === "pending" ? "bg-yellow-50/30" : ""}`}>
                    <td className="px-3 py-3">
                      {w.status === "pending" && (
                        <input type="checkbox" checked={selected.has(w.id)} onChange={() => toggleSelect(w.id)} className="accent-orange-500" />
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs">
                      #{w.id}
                      {w.auto_processed && <span className="ml-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-orange-100 text-orange-700 rounded text-[9px] font-bold"><Bot className="w-2.5 h-2.5" />AUTO</span>}
                    </td>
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
                      {new Date(w.created_at).toLocaleString("vi-VN")}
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

function StatCard({ icon: Icon, label, count, sum, color }: { icon: any; label: string; count: number; sum?: number; color: string }) {
  const colors: Record<string, string> = {
    yellow: "bg-yellow-50 text-yellow-700 border-yellow-100",
    green: "bg-green-50 text-green-700 border-green-100",
    red: "bg-red-50 text-red-700 border-red-100",
    orange: "bg-orange-50 text-orange-700 border-orange-100",
  };
  return (
    <div className={`rounded-xl border p-3 ${colors[color]}`}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className="w-4 h-4" />
        <p className="text-[11px] font-semibold uppercase tracking-wide">{label}</p>
      </div>
      <p className="text-xl font-bold">{count.toLocaleString("vi-VN")}</p>
      {sum !== undefined && <p className="text-[11px] opacity-80">{formatCurrency(sum)}</p>}
    </div>
  );
}

function NumberField({ label, value, hint, onChange }: { label: string; value: any; hint: string; onChange: (n: number) => void }) {
  return (
    <div>
      <label className="text-xs font-semibold text-gray-700 mb-1 block">{label}</label>
      <input type="number" value={value} onChange={e => onChange(Number(e.target.value))}
        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300" />
      <p className="text-[11px] text-gray-400 mt-1">{hint}</p>
    </div>
  );
}
