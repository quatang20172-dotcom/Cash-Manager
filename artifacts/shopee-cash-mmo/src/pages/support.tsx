import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import {
  HeadphonesIcon, Send, ChevronDown, ChevronUp, Clock, CheckCircle2,
  AlertCircle, XCircle, MessageSquare, FileText, Loader2, ExternalLink,
  CreditCard, ShoppingBag, Link2, User, Info, HelpCircle
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function api(p: string) { return `${BASE}/api/support${p}`; }
function authH() { return { Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" }; }

interface Ticket {
  id: number; subject: string; category: string; message: string;
  status: string; priority: string; adminNote: string | null; createdAt: string;
}

const CATEGORIES = [
  { key: "cashback", label: "Hoàn tiền", icon: "💸", desc: "Không nhận được tiền hoàn, tỷ lệ sai" },
  { key: "payment", label: "Thanh toán", icon: "💳", desc: "Rút tiền, ngân hàng, Momo" },
  { key: "orders", label: "Đơn hàng", icon: "📦", desc: "Đơn không được ghi nhận, sai trạng thái" },
  { key: "affiliate", label: "Link affiliate", icon: "🔗", desc: "Lỗi link, không track được click" },
  { key: "account", label: "Tài khoản", icon: "👤", desc: "Đăng nhập, thông tin, bảo mật" },
  { key: "other", label: "Khác", icon: "💬", desc: "Góp ý, báo lỗi, khác" },
];

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  open:        { label: "Mới gửi",     color: "text-blue-600",  bg: "bg-blue-50",  icon: AlertCircle },
  in_progress: { label: "Đang xử lý", color: "text-orange-600", bg: "bg-orange-50", icon: Clock },
  resolved:    { label: "Đã giải quyết", color: "text-green-600", bg: "bg-green-50", icon: CheckCircle2 },
  closed:      { label: "Đã đóng",    color: "text-gray-500",   bg: "bg-gray-100", icon: XCircle },
};

function TicketRow({ ticket }: { ticket: Ticket }) {
  const [open, setOpen] = useState(false);
  const sc = STATUS_CONFIG[ticket.status] ?? STATUS_CONFIG.open;
  const Icon = sc.icon;
  const cat = CATEGORIES.find(c => c.key === ticket.category);

  return (
    <div className={`border rounded-xl overflow-hidden transition-all ${open ? "border-orange-200 shadow-sm" : "border-gray-100 hover:border-gray-200"}`}>
      <button className="w-full flex items-center gap-3 p-4 text-left" onClick={() => setOpen(!open)}>
        <span className="text-xl">{cat?.icon ?? "💬"}</span>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm text-gray-800 truncate">{ticket.subject}</p>
          <p className="text-xs text-gray-400 mt-0.5">{new Date(ticket.createdAt).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
        </div>
        <span className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${sc.bg} ${sc.color} shrink-0`}>
          <Icon className="w-3 h-3" /> {sc.label}
        </span>
        {open ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />}
      </button>

      {open && (
        <div className="border-t border-gray-100 p-4 space-y-3 bg-gray-50/50">
          <div>
            <p className="text-xs text-gray-400 mb-1">Nội dung khiếu nại</p>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{ticket.message}</p>
          </div>
          {ticket.adminNote && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-3">
              <p className="text-xs font-bold text-green-700 mb-1 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" /> Phản hồi từ hỗ trợ viên
              </p>
              <p className="text-sm text-green-800 whitespace-pre-wrap">{ticket.adminNote}</p>
            </div>
          )}
          {ticket.status === "open" && !ticket.adminNote && (
            <p className="text-xs text-gray-400 italic">⏳ Chúng tôi sẽ phản hồi trong vòng 24 giờ làm việc.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function SupportPage() {
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();

  const [selectedCat, setSelectedCat] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState("normal");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [myTickets, setMyTickets] = useState<Ticket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);

  useEffect(() => {
    if (user) { setEmail(user.email ?? ""); setName(user.name ?? ""); }
  }, [user]);

  const loadTickets = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingTickets(true);
    try {
      const res = await fetch(api("/tickets"), { headers: authH() });
      if (res.ok) setMyTickets(await res.json());
    } finally { setLoadingTickets(false); }
  }, [isAuthenticated]);

  useEffect(() => { loadTickets(); }, [loadTickets]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCat || !subject || !message) {
      toast({ title: "Thiếu thông tin", description: "Vui lòng chọn danh mục, nhập tiêu đề và nội dung.", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (isAuthenticated) headers.Authorization = `Bearer ${localStorage.getItem("token")}`;
      const res = await fetch(api("/tickets"), {
        method: "POST", headers,
        body: JSON.stringify({ email, name, subject, category: selectedCat, message, priority }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast({ title: "Lỗi", description: d.message, variant: "destructive" });
        return;
      }
      setSubmitted(true);
      toast({ title: "Gửi thành công! 🎉", description: "Chúng tôi sẽ phản hồi trong vòng 24 giờ." });
      await loadTickets();
    } finally { setSubmitting(false); }
  }

  return (
    <div className="max-w-3xl mx-auto pb-16 space-y-8">
      {/* Hero */}
      <div className="text-center py-8">
        <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <HeadphonesIcon className="w-8 h-8 text-orange-500" />
        </div>
        <h1 className="text-2xl font-black text-gray-900 mb-2">Trung tâm Hỗ trợ</h1>
        <p className="text-gray-500 text-sm max-w-md mx-auto">
          Gặp sự cố? Chúng tôi luôn sẵn sàng giúp đỡ bạn. Mô tả vấn đề và chúng tôi sẽ phản hồi sớm nhất.
        </p>
        <div className="flex items-center justify-center gap-4 mt-4 text-xs text-gray-400">
          <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-green-400" /> Phản hồi trong 24h</span>
          <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-blue-400" /> Hỗ trợ 7 ngày/tuần</span>
          <span className="flex items-center gap-1.5"><HelpCircle className="w-3.5 h-3.5 text-orange-400" /></span>
          <Link href="/faq" className="text-orange-500 font-semibold hover:underline flex items-center gap-1">Xem FAQ <ExternalLink className="w-3 h-3" /></Link>
        </div>
      </div>

      {/* Category picker */}
      <div>
        <p className="text-sm font-bold text-gray-700 mb-3">Vấn đề của bạn thuộc loại nào?</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {CATEGORIES.map(cat => (
            <button key={cat.key} onClick={() => setSelectedCat(cat.key)}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                selectedCat === cat.key
                  ? "border-orange-400 bg-orange-50 shadow-sm shadow-orange-100"
                  : "border-gray-100 bg-white hover:border-orange-200 hover:bg-orange-50/50"
              }`}>
              <div className="text-2xl mb-1.5">{cat.icon}</div>
              <p className="font-bold text-sm text-gray-800">{cat.label}</p>
              <p className="text-[11px] text-gray-400 mt-0.5 leading-tight">{cat.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Form */}
      {submitted ? (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-8 text-center">
          <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-3" />
          <h3 className="font-black text-gray-800 text-lg mb-2">Đã gửi khiếu nại!</h3>
          <p className="text-sm text-gray-500 mb-5">Chúng tôi sẽ phản hồi qua email <strong>{email}</strong> trong vòng 24 giờ làm việc.</p>
          <button onClick={() => { setSubmitted(false); setSubject(""); setMessage(""); setSelectedCat(""); }}
            className="px-5 py-2.5 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 transition-colors">
            Gửi thêm vấn đề khác
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white border border-gray-100 rounded-2xl p-6 space-y-4 shadow-sm">
          <h2 className="font-black text-gray-800 text-base flex items-center gap-2">
            <FileText className="w-4 h-4 text-orange-500" /> Chi tiết vấn đề
          </h2>

          {!isAuthenticated && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Họ tên *</label>
                <input value={name} onChange={e => setName(e.target.value)} placeholder="Nguyễn Văn A" required
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Email *</label>
                <input value={email} onChange={e => setEmail(e.target.value)} type="email" placeholder="email@example.com" required
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Tiêu đề *</label>
            <input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Mô tả ngắn vấn đề của bạn..." required
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Nội dung chi tiết *</label>
            <textarea value={message} onChange={e => setMessage(e.target.value)} rows={5}
              placeholder="Mô tả chi tiết vấn đề: thời gian xảy ra, mã đơn hàng (nếu có), các bước bạn đã làm..."
              required className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 resize-none" />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Mức độ ưu tiên</label>
              <div className="flex gap-2">
                {[["low","Thấp"],["normal","Bình thường"],["high","Cao"],["urgent","Khẩn"]].map(([k,l]) => (
                  <button key={k} type="button" onClick={() => setPriority(k)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      priority === k ? "bg-orange-500 text-white border-orange-500" : "bg-gray-50 text-gray-600 border-gray-200 hover:border-orange-200"
                    }`}>{l}</button>
                ))}
              </div>
            </div>
            <button type="submit" disabled={submitting || !selectedCat}
              className="flex items-center gap-2 px-5 py-2.5 bg-orange-500 text-white rounded-xl font-bold text-sm hover:bg-orange-600 disabled:opacity-50 transition-colors shadow-sm shadow-orange-100">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {submitting ? "Đang gửi..." : "Gửi khiếu nại"}
            </button>
          </div>
        </form>
      )}

      {/* My tickets */}
      {isAuthenticated && (
        <div>
          <h2 className="font-black text-gray-800 text-base mb-3 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-orange-500" /> Lịch sử khiếu nại của bạn
            {myTickets.length > 0 && <span className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full font-bold">{myTickets.length}</span>}
          </h2>
          {loadingTickets ? (
            <div className="flex items-center justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-orange-400" /></div>
          ) : myTickets.length === 0 ? (
            <div className="text-center py-8 text-gray-400 bg-gray-50 rounded-2xl border border-gray-100">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">Chưa có khiếu nại nào.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {myTickets.map(t => <TicketRow key={t.id} ticket={t} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
