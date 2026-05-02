import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Banknote, Clock, CheckCircle2, XCircle, AlertCircle } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }
function apiFetch(path: string, opts?: RequestInit) {
  const t = getToken();
  return fetch(`${BASE}/api${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(opts?.headers || {}) },
  });
}

const ACCOUNT_TYPES = [
  { value: "momo", label: "Ví MoMo" },
  { value: "zalopay", label: "ZaloPay" },
  { value: "bank_transfer", label: "Chuyển khoản ngân hàng" },
  { value: "shopee_pay", label: "ShopeePay" },
];

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  pending:    { label: "Đang chờ",    color: "bg-yellow-50 text-yellow-700 border-yellow-200", icon: Clock },
  processing: { label: "Đang xử lý", color: "bg-blue-50 text-blue-700 border-blue-200",       icon: AlertCircle },
  completed:  { label: "Hoàn thành", color: "bg-green-50 text-green-700 border-green-200",    icon: CheckCircle2 },
  rejected:   { label: "Bị từ chối", color: "bg-red-50 text-red-700 border-red-200",          icon: XCircle },
};

function formatDate(s: string) {
  return new Date(s).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function RequestDialog({ onCreated }: { onCreated: () => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ amount: "", accountType: "momo", accountNumber: "", accountName: "" });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(form.amount) < 50000) { toast({ title: "Tối thiểu 50.000đ", variant: "destructive" }); return; }
    setLoading(true);
    try {
      const res = await apiFetch("/seller-links/withdrawals", {
        method: "POST",
        body: JSON.stringify({ amount: Number(form.amount), accountType: form.accountType, accountNumber: form.accountNumber, accountName: form.accountName }),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      toast({ title: "Gửi yêu cầu thành công!", description: "Thời gian xử lý 1-3 ngày làm việc." });
      setOpen(false);
      setForm({ amount: "", accountType: "momo", accountNumber: "", accountName: "" });
      onCreated();
    } catch (e: any) {
      toast({ title: "Lỗi", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-orange-500 hover:bg-orange-600"><Plus className="w-4 h-4 mr-2" /> Yêu cầu rút tiền</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Rút tiền hoa hồng</DialogTitle>
          <DialogDescription>Tối thiểu 50.000đ · Xử lý trong 1-3 ngày làm việc</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>Số tiền rút (VNĐ)</Label>
            <Input type="number" min={50000} step={1000} value={form.amount}
              onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="50,000" required />
          </div>
          <div className="space-y-2">
            <Label>Phương thức nhận tiền</Label>
            <Select value={form.accountType} onValueChange={v => setForm(f => ({ ...f, accountType: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ACCOUNT_TYPES.map(a => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Số tài khoản / SĐT *</Label>
            <Input value={form.accountNumber} onChange={e => setForm(f => ({ ...f, accountNumber: e.target.value }))}
              placeholder="Nhập số tài khoản hoặc SĐT" required />
          </div>
          <div className="space-y-2">
            <Label>Tên chủ tài khoản *</Label>
            <Input value={form.accountName} onChange={e => setForm(f => ({ ...f, accountName: e.target.value }))}
              placeholder="Nhập họ tên" required />
          </div>
          <div className="bg-amber-50 rounded-xl p-3 text-xs text-amber-700">
            ⚠️ Đảm bảo thông tin chính xác. SCM không chịu trách nhiệm nếu thông tin sai.
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading} className="w-full bg-orange-500 hover:bg-orange-600">
              {loading ? "Đang gửi..." : "Gửi yêu cầu"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function SellerWithdrawals() {
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/seller-links/withdrawals");
      if (res.ok) setWithdrawals(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const totalPending = withdrawals.filter(w => w.status === "pending" || w.status === "processing").reduce((s, w) => s + Number(w.amount), 0);
  const totalCompleted = withdrawals.filter(w => w.status === "completed").reduce((s, w) => s + Number(w.amount), 0);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900">Rút tiền hoa hồng</h1>
          <p className="text-sm text-gray-500 mt-1">Yêu cầu rút hoa hồng kiếm được từ các link shop</p>
        </div>
        <RequestDialog onCreated={load} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="border-green-100 bg-green-50/50 shadow-sm">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-xl font-black text-green-700">{totalCompleted.toLocaleString("vi-VN")}đ</p>
              <p className="text-xs text-green-600">Đã nhận thành công</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-yellow-100 bg-yellow-50/50 shadow-sm">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-100 flex items-center justify-center">
              <Clock className="w-5 h-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-xl font-black text-yellow-700">{totalPending.toLocaleString("vi-VN")}đ</p>
              <p className="text-xs text-yellow-600">Đang chờ xử lý</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-20"><Loader size="lg" /></div>
      ) : withdrawals.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-20 text-center">
          <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Banknote className="w-8 h-8 text-orange-400" />
          </div>
          <h3 className="text-lg font-bold text-gray-700 mb-2">Chưa có yêu cầu nào</h3>
          <p className="text-sm text-gray-400 mb-6">Tạo yêu cầu rút tiền khi bạn đã có hoa hồng tích lũy.</p>
          <RequestDialog onCreated={load} />
        </div>
      ) : (
        <div className="space-y-3">
          {withdrawals.map(w => {
            const cfg = STATUS_CONFIG[w.status] || STATUS_CONFIG.pending;
            const Icon = cfg.icon;
            const accountLabel = ACCOUNT_TYPES.find(a => a.value === w.account_type)?.label || w.account_type;
            return (
              <Card key={w.id} className="border-gray-100 shadow-sm">
                <CardContent className="p-4 flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${w.status === "completed" ? "bg-green-50" : w.status === "rejected" ? "bg-red-50" : "bg-yellow-50"}`}>
                    <Icon className={`w-5 h-5 ${w.status === "completed" ? "text-green-600" : w.status === "rejected" ? "text-red-600" : "text-yellow-600"}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-gray-800">{Number(w.amount).toLocaleString("vi-VN")}đ</p>
                        <p className="text-xs text-gray-400">{accountLabel} · {w.account_number} · {w.account_name}</p>
                      </div>
                      <Badge variant="outline" className={`text-xs shrink-0 ${cfg.color}`}>{cfg.label}</Badge>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1">{formatDate(w.created_at)}</p>
                    {w.note && <p className="text-xs text-gray-500 mt-1 bg-gray-50 rounded-lg px-2 py-1">{w.note}</p>}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
