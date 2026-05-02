import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useToast } from "@/hooks/use-toast";
import {
  AlertCircle, Clock, CheckCircle2, XCircle, ChevronDown, ChevronUp,
  Search, Filter, MessageSquare, User, Mail, Tag, Flag, Save, Loader2, RefreshCw
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function api(p: string) { return `${BASE}/api/support${p}`; }
function authH() { return { Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" }; }

interface Ticket {
  id: number; userId: number | null; email: string; name: string;
  subject: string; category: string; message: string;
  status: string; priority: string; adminNote: string | null;
  createdAt: string; updatedAt: string;
}

const STATUS_OPTIONS = [
  { key: "open",        label: "Mới gửi",      color: "text-blue-600",   bg: "bg-blue-50",   icon: AlertCircle },
  { key: "in_progress", label: "Đang xử lý",  color: "text-orange-600", bg: "bg-orange-50", icon: Clock },
  { key: "resolved",    label: "Đã giải quyết",color: "text-green-600", bg: "bg-green-50",  icon: CheckCircle2 },
  { key: "closed",      label: "Đã đóng",      color: "text-gray-500",  bg: "bg-gray-100",  icon: XCircle },
];

const PRIORITY_OPTIONS = [
  { key: "low",    label: "Thấp",      color: "text-gray-500",   bg: "bg-gray-100"  },
  { key: "normal", label: "Bình thường",color: "text-blue-600",  bg: "bg-blue-50"   },
  { key: "high",   label: "Cao",       color: "text-orange-600", bg: "bg-orange-50" },
  { key: "urgent", label: "Khẩn",      color: "text-red-600",    bg: "bg-red-50"    },
];

const CATEGORY_LABELS: Record<string, string> = {
  cashback:"💸 Hoàn tiền", payment:"💳 Thanh toán", orders:"📦 Đơn hàng",
  affiliate:"🔗 Affiliate", account:"👤 Tài khoản", other:"💬 Khác", general:"📋 Chung",
};

function statusConf(key: string) { return STATUS_OPTIONS.find(s => s.key === key) ?? STATUS_OPTIONS[0]; }
function priorityConf(key: string) { return PRIORITY_OPTIONS.find(p => p.key === key) ?? PRIORITY_OPTIONS[1]; }

function TicketRow({ ticket, onUpdate }: { ticket: Ticket; onUpdate: (t: Ticket) => void }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(ticket.status);
  const [priority, setPriority] = useState(ticket.priority);
  const [adminNote, setAdminNote] = useState(ticket.adminNote ?? "");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const sc = statusConf(status);
  const pc = priorityConf(priority);
  const StatusIcon = sc.icon;

  async function save() {
    setSaving(true);
    try {
      const res = await fetch(api(`/admin/tickets/${ticket.id}`), {
        method: "PATCH", headers: authH(),
        body: JSON.stringify({ status, priority, adminNote: adminNote || null }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      onUpdate(updated);
      toast({ title: "Đã lưu!", description: "Cập nhật ticket thành công." });
    } catch {
      toast({ title: "Lỗi", description: "Không thể lưu.", variant: "destructive" });
    } finally { setSaving(false); }
  }

  const hasChanges = status !== ticket.status || priority !== ticket.priority || adminNote !== (ticket.adminNote ?? "");

  return (
    <div className={`border rounded-xl overflow-hidden transition-all ${open ? "border-orange-200 shadow-md" : "border-gray-100 hover:border-gray-200"}`}>
      <button className="w-full flex items-center gap-3 p-4 text-left bg-white" onClick={() => setOpen(!open)}>
        <div className="shrink-0">
          <span className={`flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${sc.bg} ${sc.color}`}>
            <StatusIcon className="w-3 h-3" /> {sc.label}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-sm text-gray-800 truncate">{ticket.subject}</p>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${pc.bg} ${pc.color}`}>{pc.label}</span>
            <span className="text-[10px] text-gray-400">{CATEGORY_LABELS[ticket.category] ?? ticket.category}</span>
          </div>
          <div className="flex items-center gap-3 mt-0.5">
            <span className="text-xs text-gray-400 flex items-center gap-1"><User className="w-3 h-3" />{ticket.name}</span>
            <span className="text-xs text-gray-400 flex items-center gap-1"><Mail className="w-3 h-3" />{ticket.email}</span>
            <span className="text-xs text-gray-400">{new Date(ticket.createdAt).toLocaleString("vi-VN", { day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit" })}</span>
          </div>
        </div>
        {ticket.adminNote && <MessageSquare className="w-4 h-4 text-green-400 shrink-0" />}
        {open ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />}
      </button>

      {open && (
        <div className="border-t border-gray-100 bg-gray-50/50 p-5 space-y-4">
          {/* Message */}
          <div>
            <p className="text-xs font-bold text-gray-400 mb-1.5">NỘI DUNG KHIẾU NẠI</p>
            <div className="bg-white border border-gray-100 rounded-xl p-3">
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{ticket.message}</p>
            </div>
          </div>

          {/* Controls */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-bold text-gray-400 mb-1.5">TRẠNG THÁI</p>
              <div className="flex flex-wrap gap-2">
                {STATUS_OPTIONS.map(s => (
                  <button key={s.key} onClick={() => setStatus(s.key)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      status === s.key ? `${s.bg} ${s.color} border-current` : "bg-white border-gray-200 text-gray-500 hover:border-gray-300"
                    }`}>
                    <s.icon className="w-3 h-3" /> {s.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-400 mb-1.5">ƯU TIÊN</p>
              <div className="flex flex-wrap gap-2">
                {PRIORITY_OPTIONS.map(p => (
                  <button key={p.key} onClick={() => setPriority(p.key)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      priority === p.key ? `${p.bg} ${p.color} border-current` : "bg-white border-gray-200 text-gray-500 hover:border-gray-300"
                    }`}>{p.label}</button>
                ))}
              </div>
            </div>
          </div>

          {/* Admin note */}
          <div>
            <p className="text-xs font-bold text-gray-400 mb-1.5">GHI CHÚ / PHẢN HỒI CHO NGƯỜI DÙNG</p>
            <textarea value={adminNote} onChange={e => setAdminNote(e.target.value)} rows={3}
              placeholder="Phản hồi này sẽ hiển thị cho người dùng..."
              className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 resize-none" />
          </div>

          <div className="flex justify-end">
            <button onClick={save} disabled={saving || !hasChanges}
              className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 disabled:opacity-40 transition-colors">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {saving ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const LIMIT = 20;

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (statusFilter) params.set("status", statusFilter);
    if (priorityFilter) params.set("priority", priorityFilter);
    if (categoryFilter) params.set("category", categoryFilter);
    if (search) params.set("q", search);
    try {
      const [ticketsRes, statsRes] = await Promise.all([
        fetch(api(`/admin/tickets?${params}`), { headers: authH() }),
        fetch(api("/admin/stats"), { headers: authH() }),
      ]);
      if (ticketsRes.ok) { const d = await ticketsRes.json(); setTickets(d.tickets); setTotal(d.total); }
      if (statsRes.ok) setStats(await statsRes.json());
    } finally { setLoading(false); }
  }, [page, statusFilter, priorityFilter, categoryFilter, search]);

  useEffect(() => { load(); }, [load]);

  function handleUpdate(updated: Ticket) {
    setTickets(prev => prev.map(t => t.id === updated.id ? updated : t));
    setStats(prev => {
      const next = { ...prev };
      next[updated.status] = (next[updated.status] ?? 0) + 1;
      return next;
    });
  }

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto space-y-6 pb-12">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black text-gray-900">Hỗ trợ & Khiếu nại</h1>
            <p className="text-sm text-gray-400 mt-0.5">{total} ticket · quản lý tất cả yêu cầu hỗ trợ</p>
          </div>
          <button onClick={load} className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 rounded-xl text-sm text-gray-500 hover:bg-gray-50">
            <RefreshCw className="w-4 h-4" /> Tải lại
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STATUS_OPTIONS.map(s => {
            const Icon = s.icon;
            return (
              <button key={s.key} onClick={() => setStatusFilter(statusFilter === s.key ? "" : s.key)}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  statusFilter === s.key ? `${s.bg} border-current ${s.color}` : "bg-white border-gray-100 hover:border-gray-200"
                }`}>
                <div className="flex items-center gap-2 mb-1">
                  <Icon className={`w-4 h-4 ${statusFilter === s.key ? s.color : "text-gray-400"}`} />
                  <span className={`text-xs font-semibold ${statusFilter === s.key ? s.color : "text-gray-500"}`}>{s.label}</span>
                </div>
                <p className="text-2xl font-black text-gray-800">{stats[s.key] ?? 0}</p>
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Tìm theo tiêu đề, email..."
              className="w-full pl-8 pr-3 py-2 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-orange-200" />
          </div>
          <select value={priorityFilter} onChange={e => { setPriorityFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-orange-200 bg-white">
            <option value="">Tất cả ưu tiên</option>
            {PRIORITY_OPTIONS.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
          <select value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-orange-200 bg-white">
            <option value="">Tất cả danh mục</option>
            {Object.entries(CATEGORY_LABELS).map(([k,l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {(statusFilter || priorityFilter || categoryFilter || search) && (
            <button onClick={() => { setStatusFilter(""); setPriorityFilter(""); setCategoryFilter(""); setSearch(""); setPage(1); }}
              className="px-3 py-2 text-xs text-orange-500 font-semibold border border-orange-200 rounded-xl hover:bg-orange-50">
              Xóa lọc
            </button>
          )}
        </div>

        {/* Ticket list */}
        {loading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}
          </div>
        ) : tickets.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">Không có ticket nào.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {tickets.map(t => <TicketRow key={t.id} ticket={t} onUpdate={handleUpdate} />)}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-4">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
              className="px-3 py-2 border border-gray-200 rounded-xl text-xs disabled:opacity-40 hover:bg-gray-50">← Trước</button>
            <span className="text-xs text-gray-500">{page} / {totalPages}</span>
            <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)}
              className="px-3 py-2 border border-gray-200 rounded-xl text-xs disabled:opacity-40 hover:bg-gray-50">Sau →</button>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
