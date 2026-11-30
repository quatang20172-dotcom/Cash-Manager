import { useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  ArrowDownToLine, ArrowLeft, ArrowRight, BadgeCheck, Banknote,
  CircleAlert, Clock3, FileText, LockKeyhole, RefreshCw, Send,
  ShieldCheck, WalletCards,
} from "lucide-react";
import {
  getGetAccountingSummaryQueryKey,
  getListAccountingRequestsQueryKey,
  getListAccountingReportsQueryKey,
  useCreateAccountingRequest,
  useGetAccountingSummary,
  useListAccountingReports,
  useListAccountingRequests,
  useReviewAccountingRequest,
} from "@workspace/api-client-react";
import type { AccountingReport, AccountingRequest } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { AdminLayout } from "@/components/admin/AdminLayout";
import "./accounting.css";

const PAGE_SIZE = 20;
const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });
const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" });

function formatMoney(value: number | null) {
  return value === null ? "Không nêu" : money.format(value);
}
function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateTime.format(date);
}
function errorMessage(error: unknown) {
  if (error && typeof error === "object" && "message" in error) return String(error.message);
  return "Đã có lỗi xảy ra. Vui lòng thử lại.";
}
function isTwoFaError(error: unknown) {
  const message = errorMessage(error).toUpperCase();
  return message.includes("TWO_FA_REQUIRED") || message.includes("2FA");
}
function getValidAdmin2faToken() {
  if (typeof window === "undefined") return "";
  const token = localStorage.getItem("admin_2fa_token") ?? "";
  const expiresAt = Number(localStorage.getItem("admin_2fa_exp") ?? "0");
  if (!token || !expiresAt || Date.now() > expiresAt) {
    if (token) {
      localStorage.removeItem("admin_2fa_token");
      localStorage.removeItem("admin_2fa_exp");
    }
    return "";
  }
  return token;
}
function csvCell(value: unknown) {
  let safe = String(value ?? "");
  if (/^[\s]*[=+\-@]/.test(safe)) safe = `'${safe}`;
  return `"${safe.replace(/"/g, '""')}"`;
}
function downloadCurrentPage(items: AccountingReport[], page: number) {
  const rows: unknown[][] = [
    ["Mã giao dịch", "Mã người dùng", "Tên người dùng", "Loại giao dịch", "Số tiền (VND)", "Mô tả", "Trạng thái", "Thời gian"],
    ...items.map((item) => [
      item.id, item.userId, item.userName, reportType(item.type), item.amount,
      item.description, reportStatus(item.status), formatDate(item.createdAt),
    ]),
  ];
  const csv = "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `shopcash-bao-cao-trang-${page}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}
function reportType(type: AccountingReport["type"]) {
  return ({ cashback: "Hoàn tiền", withdrawal: "Rút tiền", referral: "Giới thiệu", bonus: "Thưởng" })[type];
}
function reportStatus(status: AccountingReport["status"]) {
  return ({ pending: "Đang chờ", completed: "Hoàn tất", failed: "Thất bại" })[status];
}
function requestStatus(status: AccountingRequest["status"]) {
  return ({ pending: "Đang chờ duyệt", approved: "Đã chấp thuận", rejected: "Đã từ chối" })[status];
}

function PageControls({ page, total, onPage }: { page: number; total: number; onPage: (next: number) => void }) {
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e8ebe4] px-4 py-4 sm:px-5">
      <span className="text-xs text-[#74817b]" data-testid="text-pagination-count">
        {total ? `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} trong ${total}` : "0 mục"}
      </span>
      <div className="flex items-center gap-2">
        <button type="button" data-testid="button-previous-page" disabled={page <= 1} onClick={() => onPage(page - 1)}
          className="ledger-action flex h-9 items-center gap-1.5 rounded-lg border border-[#dfe5dc] px-3 text-xs font-semibold text-[#40544e] disabled:cursor-not-allowed disabled:opacity-40">
          <ArrowLeft className="h-3.5 w-3.5" /> Trước
        </button>
        <span className="min-w-[72px] text-center text-xs font-medium text-[#53645e]" data-testid="text-current-page">Trang {page}/{totalPages}</span>
        <button type="button" data-testid="button-next-page" disabled={page >= totalPages} onClick={() => onPage(page + 1)}
          className="ledger-action flex h-9 items-center gap-1.5 rounded-lg border border-[#dfe5dc] px-3 text-xs font-semibold text-[#40544e] disabled:cursor-not-allowed disabled:opacity-40">
          Sau <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function LoadingPanel({ lines = 4 }: { lines?: number }) {
  return <div className="space-y-3 p-5" aria-label="Đang tải dữ liệu">
    {Array.from({ length: lines }, (_, index) => <div key={index} className="ledger-skeleton h-10 rounded-lg" />)}
  </div>;
}

function RequestCard({ request, admin, reviewerId, onReview, busy, twoFaRequired, note, setNote }: {
  request: AccountingRequest;
  admin: boolean;
  reviewerId?: number;
  onReview: (request: AccountingRequest, decision: "approved" | "rejected") => void;
  busy: boolean;
  twoFaRequired: boolean;
  note: string;
  setNote: (value: string) => void;
}) {
  const [validation, setValidation] = useState("");
  const canReview = admin && request.status === "pending" && request.createdBy !== reviewerId;
  const submitDecision = (decision: "approved" | "rejected") => {
    if (note.trim().length < 3 || note.trim().length > 1000) {
      setValidation("Ghi chú cần từ 3 đến 1.000 ký tự.");
      return;
    }
    setValidation("");
    onReview(request, decision);
  };
  return (
    <article className="border-b border-[#e8ebe4] px-4 py-5 last:border-0 sm:px-6" data-testid={`card-accounting-request-${request.id}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="break-words text-[15px] font-semibold leading-6 text-[#263b36]" data-testid={`text-request-title-${request.id}`}>{request.title}</h3>
            <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${
              request.status === "pending" ? "bg-[#fff0db] text-[#9b5b14]" : request.status === "approved" ? "bg-[#e5f3ea] text-[#34704d]" : "bg-[#fbe9e5] text-[#a84c39]"
            }`} data-testid={`status-request-${request.id}`}>{requestStatus(request.status)}</span>
          </div>
          <p className="mt-1 text-xs text-[#74817b]">
            {admin ? `Từ ${request.creatorName}` : "Đề xuất của bạn"} <span className="mx-1.5 text-[#bdc6bf]">·</span> {formatDate(request.createdAt)}
          </p>
        </div>
        <div className="shrink-0 rounded-lg bg-[#f4f5ef] px-3 py-2 text-sm font-semibold tabular-nums text-[#354c45]">
          {formatMoney(request.amount)}
        </div>
      </div>
      <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-[#52635d]" data-testid={`text-request-description-${request.id}`}>{request.description}</p>
      {request.status !== "pending" && (
        <div className="mt-4 rounded-xl border border-[#e7ebe4] bg-[#f8f9f5] px-4 py-3" data-testid={`text-decision-metadata-${request.id}`}>
          <p className="text-xs font-semibold text-[#465a53]">
            {request.status === "approved" ? "Đã chấp thuận" : "Đã từ chối"}
            {request.reviewerName ? ` bởi ${request.reviewerName}` : ""}
            {request.reviewedAt ? ` · ${formatDate(request.reviewedAt)}` : ""}
          </p>
          {request.reviewNote && <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-5 text-[#687871]">{request.reviewNote}</p>}
        </div>
      )}
      {canReview && (
        <div className="mt-5 rounded-xl border border-[#e5e9e1] bg-[#f8f9f5] p-4">
          <label htmlFor={`review-note-${request.id}`} className="mb-2 block text-xs font-semibold text-[#43564f]">Ghi chú quyết định <span className="font-normal text-[#7b8983]">(3–1.000 ký tự)</span></label>
          <textarea id={`review-note-${request.id}`} data-testid={`input-review-note-${request.id}`} value={note} onChange={(event) => setNote(event.target.value)}
            maxLength={1000} rows={3} placeholder="Nêu căn cứ và bối cảnh quyết định" className="ledger-focus w-full resize-y rounded-lg border border-[#dfe5dc] bg-white px-3 py-2.5 text-sm text-[#263b36] placeholder:text-[#9aa59f]" />
          <div className="mt-2 flex justify-between text-[11px] text-[#89958f]"><span>{validation}</span><span>{note.length}/1.000</span></div>
          {twoFaRequired && <p className="mt-2 text-xs font-medium text-[#a84c39]">Phiên xác thực 2FA đã hết hạn. Xác thực lại để tiếp tục.</p>}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button type="button" data-testid={`button-reject-request-${request.id}`} onClick={() => submitDecision("rejected")} disabled={busy}
              className="ledger-action h-10 rounded-lg border border-[#e6c9c1] px-4 text-xs font-semibold text-[#a44f3e] hover:bg-[#fff2ee] disabled:opacity-50">Từ chối</button>
            <button type="button" data-testid={`button-approve-request-${request.id}`} onClick={() => submitDecision("approved")} disabled={busy}
              className="ledger-action h-10 rounded-lg bg-[#df542f] px-4 text-xs font-semibold text-white hover:bg-[#c74725] disabled:opacity-50">{busy ? "Đang gửi…" : "Chấp thuận đề xuất"}</button>
          </div>
        </div>
      )}
    </article>
  );
}

function AccountingContent({ admin }: { admin: boolean }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [reportPage, setReportPage] = useState(1);
  const [requestPage, setRequestPage] = useState(1);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [twoFaError, setTwoFaError] = useState(false);
  const [activeReviewId, setActiveReviewId] = useState<number | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});
  const valid2faToken = getValidAdmin2faToken();
  const summaryQuery = useGetAccountingSummary({
    query: { queryKey: getGetAccountingSummaryQueryKey(), refetchInterval: 20000 },
  });
  const reportParams = useMemo(() => ({ page: reportPage, limit: PAGE_SIZE }), [reportPage]);
  const requestParams = useMemo(() => ({ page: requestPage, limit: PAGE_SIZE }), [requestPage]);
  const reportsQuery = useListAccountingReports(reportParams, {
    query: { queryKey: getListAccountingReportsQueryKey(reportParams), refetchInterval: 20000 },
  });
  const requestsQuery = useListAccountingRequests(requestParams, {
    query: { queryKey: getListAccountingRequestsQueryKey(requestParams), refetchInterval: 20000 },
  });
  const createRequest = useCreateAccountingRequest();
  const reviewRequest = useReviewAccountingRequest({
    request: { headers: valid2faToken ? { "X-2FA-Token": valid2faToken } : {} },
  });
  const summary = summaryQuery.data;
  const reports = reportsQuery.data?.items ?? [];
  const requests = requestsQuery.data?.items ?? [];

  const invalidateAccounting = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: getListAccountingRequestsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetAccountingSummaryQueryKey() }),
    ]);
  };
  const submitRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    setFormSuccess("");
    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    const numericAmount = amount.trim() === "" ? null : Number(amount);
    if (cleanTitle.length < 3 || cleanTitle.length > 160) return setFormError("Tiêu đề cần từ 3 đến 160 ký tự.");
    if (cleanDescription.length < 10 || cleanDescription.length > 3000) return setFormError("Mô tả cần từ 10 đến 3.000 ký tự.");
    if (numericAmount !== null && (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 1_000_000_000_000)) {
      return setFormError("Số tiền phải lớn hơn 0 và không vượt quá 1.000.000.000.000 ₫.");
    }
    try {
      await createRequest.mutateAsync({ data: { title: cleanTitle, description: cleanDescription, amount: numericAmount } });
      await invalidateAccounting();
      setTitle("");
      setDescription("");
      setAmount("");
      setFormSuccess("Đề xuất đã được gửi và sẽ xuất hiện trong danh sách.");
      setRequestPage(1);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  };
  const submitReview = async (request: AccountingRequest, decision: "approved" | "rejected") => {
    if (request.status !== "pending") return;
    setReviewError("");
    setTwoFaError(false);
    setActiveReviewId(request.id);
    try {
      await reviewRequest.mutateAsync({
        id: request.id,
        data: { decision, note: (reviewNotes[request.id] ?? "").trim() },
      });
      await invalidateAccounting();
      setReviewNotes((current) => ({ ...current, [request.id]: "" }));
    } catch (error) {
      if (isTwoFaError(error)) setTwoFaError(true);
      else setReviewError(errorMessage(error));
    } finally {
      setActiveReviewId(null);
    }
  };

  return (
    <div className="accounting-workspace min-h-full bg-[#f6f7f1]">
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 xl:px-9">
        <header className="ledger-enter mb-7 flex flex-col gap-4 border-b border-[#dfe5dc] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.18em] text-[#df542f]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#df542f]" /> Sổ cái ShopCash
            </div>
            <h1 className="text-[27px] font-semibold tracking-[-.045em] text-[#243a36] sm:text-[34px]">Đối soát tài chính</h1>
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-[#708078]">Số liệu giao dịch và đề xuất nội bộ, được cập nhật định kỳ mỗi 20 giây.</p>
          </div>
          <div className="flex items-center gap-2 self-start rounded-full border border-[#dfe7de] bg-[#fffefa] px-3 py-2 text-[11px] font-medium text-[#5a7167] sm:self-auto">
            <ShieldCheck className="h-4 w-4 text-[#538267]" /> Chỉ đọc dữ liệu tài chính
          </div>
        </header>

        <section aria-label="Tổng quan tài chính" className="mb-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#344a43]">Tổng quan toàn thời gian</h2>
            <span className="text-[10px] uppercase tracking-[.12em] text-[#89958e]">VND · Tất cả thời gian</span>
          </div>
          {summaryQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => <div key={i} className="ledger-panel h-[118px] p-5"><div className="ledger-skeleton h-3 w-28 rounded" /><div className="ledger-skeleton mt-5 h-7 w-40 rounded" /></div>)}
            </div>
          ) : summaryQuery.isError ? (
            <div className="ledger-panel flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center">
              <CircleAlert className="h-5 w-5 text-[#c65337]" /><p className="flex-1 text-sm text-[#55675f]">Không tải được tổng quan: {errorMessage(summaryQuery.error)}</p>
              <button className="ledger-action flex h-9 items-center gap-2 rounded-lg border border-[#dfe5dc] px-3 text-xs font-semibold" onClick={() => summaryQuery.refetch()}><RefreshCw className="h-3.5 w-3.5" /> Thử lại</button>
            </div>
          ) : summary ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <SummaryMetric label="Tổng hoàn tiền" value={money.format(summary.cashbackTotal)} detail="Lũy kế cashback" icon={<WalletCards className="h-4 w-4" />} featured />
              <SummaryMetric label="Đã rút hoàn tất" value={money.format(summary.withdrawalsCompleted)} detail="Đã xử lý thành công" icon={<BadgeCheck className="h-4 w-4" />} />
              <SummaryMetric label="Rút tiền đang chờ" value={money.format(summary.withdrawalsPending)} detail={`${summary.pendingWithdrawalCount.toLocaleString("vi-VN")} giao dịch chờ`} icon={<Clock3 className="h-4 w-4" />} />
              <SummaryMetric label="Giao dịch toàn hệ thống" value={summary.transactionCount.toLocaleString("vi-VN")} detail={`${summary.pendingRequestCount.toLocaleString("vi-VN")} đề xuất đang chờ`} icon={<FileText className="h-4 w-4" />} />
            </div>
          ) : <EmptyState title="Chưa có dữ liệu tổng quan" detail="Tổng hợp sẽ hiển thị khi hệ thống có số liệu." />}
        </section>

        <section className="ledger-panel ledger-enter mb-7 overflow-hidden" aria-labelledby="reports-heading">
          <div className="flex flex-col gap-4 border-b border-[#e8ebe4] px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#df542f]">Báo cáo sổ cái</p>
              <h2 id="reports-heading" className="mt-1 text-lg font-semibold tracking-[-.03em] text-[#263b36]">Giao dịch</h2>
              <p className="mt-1 text-xs text-[#7a8982]">Danh sách phân trang · 20 giao dịch mỗi trang</p>
            </div>
            <button type="button" data-testid="button-export-current-page" disabled={!reports.length || reportsQuery.isLoading}
              onClick={() => downloadCurrentPage(reports, reportPage)}
              className="ledger-action flex h-10 items-center justify-center gap-2 rounded-lg border border-[#dbe3d9] bg-white px-3.5 text-xs font-semibold text-[#40564e] hover:border-[#cbd7ca] hover:bg-[#f7f8f3] disabled:cursor-not-allowed disabled:opacity-45">
              <ArrowDownToLine className="h-4 w-4" /> Tải CSV trang {reportPage}
            </button>
          </div>
          <div className="flex items-center gap-2 bg-[#f8f9f5] px-4 py-2.5 text-[11px] text-[#65766e] sm:px-6">
            <FileText className="h-3.5 w-3.5" /> Tệp CSV chỉ chứa trang hiện tại ({reports.length} giao dịch), không phải toàn bộ báo cáo.
          </div>
          {reportsQuery.isLoading ? <LoadingPanel /> : reportsQuery.isError ? (
            <ErrorState message={errorMessage(reportsQuery.error)} onRetry={() => reportsQuery.refetch()} />
          ) : reports.length ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[850px] border-collapse text-left">
                  <thead><tr className="border-b border-[#e8ebe4] text-[10px] font-semibold uppercase tracking-[.11em] text-[#819088]">
                    <th className="px-6 py-3">Giao dịch</th><th className="px-4 py-3">Người dùng</th><th className="px-4 py-3">Loại</th><th className="px-4 py-3 text-right">Số tiền</th><th className="px-4 py-3">Trạng thái</th><th className="px-6 py-3 text-right">Thời gian</th>
                  </tr></thead>
                  <tbody>{reports.map((item) => <ReportRow key={item.id} report={item} />)}</tbody>
                </table>
              </div>
              <div className="divide-y divide-[#e8ebe4] md:hidden">
                {reports.map((item) => <ReportMobileCard key={item.id} report={item} />)}
              </div>
              <PageControls page={reportPage} total={reportsQuery.data?.total ?? 0} onPage={setReportPage} />
            </>
          ) : <EmptyState title="Chưa có giao dịch" detail="Không có giao dịch nào trong báo cáo hiện tại." />}
        </section>

        {!admin && (
          <section className="ledger-panel ledger-enter mb-7 overflow-hidden" aria-labelledby="proposal-form-heading">
            <div className="border-b border-[#e8ebe4] px-4 py-5 sm:px-6">
              <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#df542f]">Đề xuất nội bộ</p>
              <h2 id="proposal-form-heading" className="mt-1 text-lg font-semibold tracking-[-.03em] text-[#263b36]">Gửi đề xuất tài chính</h2>
              <p className="mt-1 text-xs leading-5 text-[#76847d]">Gửi yêu cầu để quản trị viên xem xét. Đề xuất không thực hiện thanh toán.</p>
            </div>
            <form onSubmit={submitRequest} className="grid gap-4 px-4 py-5 sm:px-6 lg:grid-cols-[1fr_1fr]">
              <div className="space-y-4">
                <div>
                  <label htmlFor="accounting-title" className="mb-1.5 block text-xs font-semibold text-[#465a53]">Tiêu đề <span className="font-normal text-[#87938d]">3–160 ký tự</span></label>
                  <input id="accounting-title" data-testid="input-request-title" value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={160}
                    placeholder="Ví dụ: Đối soát khoản hoàn tiền tháng này" className="ledger-focus h-11 w-full rounded-lg border border-[#dfe5dc] bg-white px-3 text-sm text-[#263b36] placeholder:text-[#9aa59f]" />
                  <p className="mt-1 text-right text-[10px] text-[#97a19b]">{title.length}/160</p>
                </div>
                <div>
                  <label htmlFor="accounting-amount" className="mb-1.5 block text-xs font-semibold text-[#465a53]">Số tiền đề xuất <span className="font-normal text-[#87938d]">không bắt buộc · VND</span></label>
                  <div className="relative"><input id="accounting-amount" data-testid="input-request-amount" type="number" min="0.01" max="1000000000000" step="any" value={amount} onChange={(e) => setAmount(e.target.value)}
                    placeholder="Để trống nếu không áp dụng" className="ledger-focus h-11 w-full rounded-lg border border-[#dfe5dc] bg-white px-3 pr-14 text-sm text-[#263b36] placeholder:text-[#9aa59f]" /><span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#829088]">VND</span></div>
                </div>
              </div>
              <div className="flex flex-col">
                <label htmlFor="accounting-description" className="mb-1.5 block text-xs font-semibold text-[#465a53]">Nội dung đề xuất <span className="font-normal text-[#87938d]">10–3.000 ký tự</span></label>
                <textarea id="accounting-description" data-testid="input-request-description" value={description} onChange={(e) => setDescription(e.target.value)} minLength={10} maxLength={3000} rows={5}
                  placeholder="Mô tả bối cảnh, căn cứ và nội dung cần xem xét…" className="ledger-focus min-h-[132px] w-full flex-1 resize-y rounded-lg border border-[#dfe5dc] bg-white px-3 py-2.5 text-sm leading-6 text-[#263b36] placeholder:text-[#9aa59f]" />
                <div className="mt-1 text-right text-[10px] text-[#97a19b]">{description.length}/3.000</div>
              </div>
              {formError && <p role="alert" data-testid="text-request-error" className="rounded-lg border border-[#f0d2ca] bg-[#fff4f0] px-3 py-2.5 text-xs leading-5 text-[#a34c39] lg:col-span-2">{formError}</p>}
              {formSuccess && <p role="status" data-testid="text-request-success" className="rounded-lg border border-[#d5e8d8] bg-[#f0f8f1] px-3 py-2.5 text-xs leading-5 text-[#386b4c]">{formSuccess}</p>}
              <div className="flex flex-col gap-3 border-t border-[#e8ebe4] pt-4 sm:flex-row sm:items-center sm:justify-between lg:col-span-2">
                <p className="max-w-xl text-[11px] leading-5 text-[#74827b]"><LockKeyhole className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />Đề xuất chỉ ghi nhận yêu cầu xem xét; không chuyển tiền và không thay đổi ví người dùng.</p>
                <button type="submit" data-testid="button-submit-accounting-request" disabled={createRequest.isPending}
                  className="ledger-action inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#df542f] px-5 text-sm font-semibold text-white hover:bg-[#c74725] disabled:cursor-wait disabled:opacity-60">
                  <Send className="h-4 w-4" /> {createRequest.isPending ? "Đang gửi đề xuất…" : "Gửi đề xuất"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="ledger-panel ledger-enter overflow-hidden" aria-labelledby="requests-heading">
          <div className="flex flex-col gap-2 border-b border-[#e8ebe4] px-4 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-6">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#df542f]">{admin ? "Hộp thư đề xuất" : "Theo dõi yêu cầu"}</p>
              <h2 id="requests-heading" className="mt-1 text-lg font-semibold tracking-[-.03em] text-[#263b36]">Đề xuất tài chính</h2>
              <p className="mt-1 text-xs text-[#7a8982]">{admin ? "Tất cả đề xuất · nội dung và lịch sử quyết định" : "Các đề xuất do bạn gửi"}</p>
            </div>
            <span className="flex items-center gap-1.5 text-[10px] text-[#87948d]"><RefreshCw className="h-3 w-3" /> Tự làm mới mỗi 20 giây</span>
          </div>
          {admin && <div className="flex items-start gap-2.5 border-b border-[#ead9c6] bg-[#fff8eb] px-4 py-3.5 text-xs leading-5 text-[#786344] sm:px-6">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#a87937]" />
            <p><strong>Quyết định đề xuất không chuyển tiền.</strong> Chấp thuận chỉ ghi nhận quyết định quản trị; không chuyển tiền, không cập nhật ví và không duyệt rút tiền.</p>
          </div>}
          {requestsQuery.isLoading ? <LoadingPanel lines={3} /> : requestsQuery.isError ? (
            <ErrorState message={errorMessage(requestsQuery.error)} onRetry={() => requestsQuery.refetch()} />
          ) : requests.length ? (
            <>
              {reviewError && <p role="alert" className="mx-4 mt-4 rounded-lg bg-[#fff2ee] px-3 py-2 text-xs text-[#a34c39] sm:mx-6">{reviewError}</p>}
              {admin && twoFaError && <div role="alert" className="mx-4 mt-4 flex flex-col gap-2 rounded-xl border border-[#edd9c4] bg-[#fff8ee] p-4 sm:mx-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-5 text-[#785b39]">Cần xác thực 2FA gần đây để xử lý đề xuất. Không có quyết định nào được gửi.</p>
                <Link href="/admin/security" data-testid="link-accounting-2fa" className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#536b60] px-3 text-xs font-semibold text-white hover:bg-[#40574d]"><LockKeyhole className="h-3.5 w-3.5" /> Xác thực 2FA</Link>
              </div>}
              {requests.map((request) => <RequestCard key={request.id} request={request} admin={admin} reviewerId={user?.id}
                onReview={submitReview} busy={activeReviewId === request.id}
                twoFaRequired={admin && twoFaError && request.status === "pending"}
                note={reviewNotes[request.id] ?? ""}
                setNote={(value) => setReviewNotes((current) => ({ ...current, [request.id]: value }))} />)}
              <PageControls page={requestPage} total={requestsQuery.data?.total ?? 0} onPage={setRequestPage} />
            </>
          ) : <EmptyState title={admin ? "Chưa có đề xuất" : "Chưa gửi đề xuất nào"} detail={admin ? "Đề xuất mới sẽ xuất hiện tại đây." : "Khi gửi đề xuất, trạng thái xử lý sẽ được theo dõi tại đây."} />}
        </section>
        <footer className="mt-5 flex flex-col gap-2 px-1 pb-2 text-[10px] leading-5 text-[#8a9690] sm:flex-row sm:items-center sm:justify-between">
          <span>{user?.name ? `Đang đăng nhập: ${user.name}` : "Khu vực tài chính"}</span>
          <span className="flex items-center gap-1.5"><LockKeyhole className="h-3 w-3" /> Thông tin tài chính nội bộ · quyền hạn theo vai trò</span>
        </footer>
      </div>
    </div>
  );
}

function SummaryMetric({ label, value, detail, icon, featured = false }: { label: string; value: string; detail: string; icon: ReactNode; featured?: boolean }) {
  return <div className={`ledger-panel ledger-enter min-w-0 p-4 sm:p-5 ${featured ? "border-[#e9c4b5] bg-[#fff8f3]" : ""}`} data-testid={`metric-${label.toLowerCase().replace(/ /g, "-")}`}>
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-medium text-[#718078]">{label}</span>
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${featured ? "bg-[#fce6dc] text-[#c94d2c]" : "bg-[#edf2eb] text-[#557367]"}`}>{icon}</span>
    </div>
    <p className="mt-3 break-words text-[22px] font-semibold tracking-[-.04em] text-[#263b36] sm:text-[25px]" data-testid={`value-${label.toLowerCase().replace(/ /g, "-")}`}>{value}</p>
    <p className="mt-1 text-[10px] text-[#8a9690]">{detail}</p>
  </div>;
}

function ReportRow({ report }: { report: AccountingReport }) {
  return <tr className="border-b border-[#eff1eb] last:border-0 hover:bg-[#fbfcf8]" data-testid={`row-accounting-report-${report.id}`}>
    <td className="max-w-[260px] px-6 py-4"><p className="truncate text-xs font-semibold text-[#344a43]">{report.description}</p><p className="mt-1 text-[10px] text-[#929d97]">#{report.id}</p></td>
    <td className="px-4 py-4"><p className="text-xs font-medium text-[#50615a]">{report.userName}</p><p className="mt-1 text-[10px] text-[#929d97]">ID {report.userId}</p></td>
    <td className="px-4 py-4 text-xs text-[#596b63]">{reportType(report.type)}</td>
    <td className="px-4 py-4 text-right text-xs font-semibold tabular-nums text-[#344a43]">{money.format(report.amount)}</td>
    <td className="px-4 py-4"><ReportStatus status={report.status} /></td>
    <td className="whitespace-nowrap px-6 py-4 text-right text-[10px] text-[#7e8b84]">{formatDate(report.createdAt)}</td>
  </tr>;
}

function ReportMobileCard({ report }: { report: AccountingReport }) {
  return <article className="px-4 py-4" data-testid={`card-accounting-report-${report.id}`}>
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0"><p className="break-words text-xs font-semibold leading-5 text-[#344a43]">{report.description}</p><p className="mt-1 text-[10px] text-[#929d97]">{report.userName} · ID {report.userId} · #{report.id}</p></div>
      <span className="shrink-0 text-xs font-semibold tabular-nums text-[#344a43]">{money.format(report.amount)}</span>
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
      <span className="text-[10px] text-[#7c8982]">{reportType(report.type)} · {formatDate(report.createdAt)}</span><ReportStatus status={report.status} />
    </div>
  </article>;
}

function ReportStatus({ status }: { status: AccountingReport["status"] }) {
  const styles = status === "completed" ? "bg-[#e8f3e9] text-[#44724f]" : status === "failed" ? "bg-[#fbeae5] text-[#a44e3b]" : "bg-[#fff1dd] text-[#9a671f]";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${styles}`} data-testid={`status-report-${status}`}>{reportStatus(status)}</span>;
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="flex flex-col items-center px-5 py-12 text-center" data-testid="empty-accounting-state">
    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#edf2eb] text-[#60796d]"><Banknote className="h-5 w-5" /></div>
    <h3 className="mt-3 text-sm font-semibold text-[#3f554d]">{title}</h3>
    <p className="mt-1 max-w-sm text-xs leading-5 text-[#87948d]">{detail}</p>
  </div>;
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="flex flex-col items-start gap-3 px-5 py-7 sm:flex-row sm:items-center" role="alert" data-testid="error-accounting-list">
    <CircleAlert className="h-5 w-5 shrink-0 text-[#c65337]" />
    <p className="flex-1 text-xs leading-5 text-[#6c5e58]">Không tải được dữ liệu: {message}</p>
    <button type="button" onClick={onRetry} className="ledger-action flex h-9 items-center gap-2 rounded-lg border border-[#dfe5dc] px-3 text-xs font-semibold text-[#40564e]"><RefreshCw className="h-3.5 w-3.5" /> Thử lại</button>
  </div>;
}

export default function AccountingWorkspace() {
  const { user } = useAuth();
  const admin = user?.role === "admin";
  if (user?.role !== "admin" && user?.role !== "accountant") {
    return <div className="accounting-workspace flex min-h-[60vh] items-center justify-center bg-[#f6f7f1] px-5">
      <div className="ledger-panel max-w-md p-7 text-center"><LockKeyhole className="mx-auto h-6 w-6 text-[#df542f]" /><h1 className="mt-3 text-lg font-semibold">Không có quyền truy cập</h1><p className="mt-2 text-sm leading-6 text-[#718078]">Khu vực kế toán chỉ dành cho nhân sự kế toán và quản trị viên.</p></div>
    </div>;
  }
  const content = <AccountingContent admin={admin} />;
  return admin ? <AdminLayout>{content}</AdminLayout> : content;
}
