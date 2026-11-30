import { useState, useRef, useEffect, useCallback } from "react";
import {
  useGetWallet,
  useListTransactions,
  useListWithdrawals,
  useCreateWithdrawal,
  getGetWalletQueryKey,
  getListWithdrawalsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { formatCurrency, formatDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader } from "@/components/ui/loader";
import {
  Wallet as WalletIcon, ArrowDownRight, ArrowUpRight, Clock, CheckCircle2, XCircle,
  Banknote, Smartphone, Shield, ChevronRight, RefreshCcw, LogIn
} from "lucide-react";
import { useLocation } from "wouter";

// ─── OTP session helpers ────────────────────────────────────────────────────

interface OtpSession {
  token: string;
  phone: string;
  userName: string;
  expiresAt: string;
}

function getOtpSession(): OtpSession | null {
  try {
    const raw = localStorage.getItem("otp_session");
    if (!raw) return null;
    const s: OtpSession = JSON.parse(raw);
    if (new Date(s.expiresAt) < new Date()) {
      localStorage.removeItem("otp_session");
      return null;
    }
    return s;
  } catch { return null; }
}

function saveOtpSession(s: OtpSession) {
  localStorage.setItem("otp_session", JSON.stringify(s));
}

function clearOtpSession() {
  localStorage.removeItem("otp_session");
}

// Fetch wrapper that injects OTP session token
async function otpFetch(url: string, options: RequestInit = {}, token: string) {
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers as Record<string, string> ?? {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message || "Lỗi kết nối");
  }
  return res.json();
}

// ─── OTP Gate component ─────────────────────────────────────────────────────

interface OtpGateProps {
  onVerified: (session: OtpSession) => void;
}

function OtpGate({ onVerified }: OtpGateProps) {
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [userName, setUserName] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  // Countdown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown(c => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone || !/^0\d{9}$/.test(phone)) {
      setError("Nhập số điện thoại 10 chữ số bắt đầu bằng 0");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Có lỗi xảy ra");
        return;
      }
      setUserName(data.userName || "");
      if (data._devCode) setDevCode(data._devCode);
      setStep("code");
      setCooldown(60);
      toast({ title: "Đã gửi OTP", description: data.message });
    } catch {
      setError("Không kết nối được server. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  const handleOtpInput = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...otp];
    next[index] = value.slice(-1);
    setOtp(next);
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
    if (next.every(d => d !== "")) {
      handleVerify(next.join(""));
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (text.length === 6) {
      setOtp(text.split(""));
      handleVerify(text);
    }
    e.preventDefault();
  };

  const handleVerify = useCallback(async (code: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Mã OTP không đúng");
        setOtp(["", "", "", "", "", ""]);
        inputRefs.current[0]?.focus();
        return;
      }
      const session: OtpSession = {
        token: data.sessionToken,
        phone: data.phone,
        userName: data.userName || userName,
        expiresAt: data.expiresAt,
      };
      saveOtpSession(session);
      onVerified(session);
    } catch {
      setError("Không kết nối được server. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, [phone, userName, onVerified]);

  return (
    <div className="max-w-md mx-auto pt-8 pb-20 px-4">
      {/* Header */}
      <div className="flex flex-col items-center mb-8">
        <div className="w-16 h-16 rounded-2xl bg-orange-100 flex items-center justify-center mb-4">
          <Shield className="w-8 h-8 text-orange-500" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-1">Xác thực để rút tiền</h1>
        <p className="text-gray-500 text-sm text-center">
          {step === "phone"
            ? "Nhập SĐT đăng ký để nhận mã OTP qua Zalo"
            : `Nhập mã 6 chữ số đã gửi đến Zalo ${phone.slice(0, 3)}****${phone.slice(-3)}`}
        </p>
      </div>

      {/* Step indicators */}
      <div className="flex items-center justify-center gap-2 mb-8">
        <div className={`flex items-center gap-1.5 text-sm font-medium ${step === "phone" ? "text-orange-500" : "text-green-500"}`}>
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${step === "phone" ? "bg-orange-500 text-white" : "bg-green-500 text-white"}`}>
            {step === "code" ? "✓" : "1"}
          </div>
          Số điện thoại
        </div>
        <div className="w-8 h-px bg-gray-200" />
        <div className={`flex items-center gap-1.5 text-sm font-medium ${step === "code" ? "text-orange-500" : "text-gray-300"}`}>
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${step === "code" ? "bg-orange-500 text-white" : "bg-gray-200 text-gray-400"}`}>
            2
          </div>
          Mã OTP
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        {step === "phone" ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <label className="text-sm font-semibold text-gray-700 mb-1.5 block">
                Số điện thoại đăng ký
              </label>
              <div className="relative">
                <Smartphone className="absolute left-3 top-3.5 h-4 w-4 text-gray-400" />
                <input
                  type="tel"
                  value={phone}
                  onChange={e => { setPhone(e.target.value); setError(""); }}
                  placeholder="0912 345 678"
                  className="w-full pl-9 pr-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent"
                  autoFocus
                  inputMode="numeric"
                />
              </div>
              {error && <p className="text-red-500 text-xs mt-1.5">{error}</p>}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>Gửi mã OTP qua Zalo <ChevronRight className="w-4 h-4" /></>
              )}
            </button>
          </form>
        ) : (
          <div className="space-y-5">
            {userName && (
              <div className="bg-green-50 rounded-xl px-4 py-3 text-center">
                <p className="text-xs text-green-600">Tài khoản tìm thấy</p>
                <p className="font-semibold text-green-800 text-sm mt-0.5">{userName}</p>
              </div>
            )}

            {/* Dev mode hint */}
            {devCode && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3 text-center">
                <p className="text-xs text-yellow-700 font-medium">🧪 Dev mode — mã OTP:</p>
                <p className="font-mono font-bold text-yellow-900 text-xl tracking-widest mt-1">{devCode}</p>
              </div>
            )}

            <div>
              <label className="text-sm font-semibold text-gray-700 mb-3 block text-center">
                Nhập mã OTP 6 chữ số
              </label>
              <div className="flex gap-2 justify-center" onPaste={handleOtpPaste}>
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    ref={el => { inputRefs.current[i] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={e => handleOtpInput(i, e.target.value)}
                    onKeyDown={e => handleOtpKeyDown(i, e)}
                    className={`w-11 h-13 text-center text-xl font-bold border-2 rounded-xl focus:outline-none transition-colors ${
                      digit ? "border-orange-500 bg-orange-50 text-orange-700" : "border-gray-200 focus:border-orange-400"
                    }`}
                    style={{ height: "52px" }}
                    autoFocus={i === 0}
                    disabled={loading}
                  />
                ))}
              </div>
              {error && <p className="text-red-500 text-xs mt-2 text-center">{error}</p>}
            </div>

            {loading && (
              <div className="flex justify-center">
                <span className="w-6 h-6 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
              </div>
            )}

            <div className="flex items-center justify-between text-xs">
              <button
                onClick={() => { setStep("phone"); setOtp(["","","","","",""]); setError(""); setDevCode(null); }}
                className="text-gray-400 hover:text-gray-600"
              >
                ← Đổi SĐT
              </button>
              {cooldown > 0 ? (
                <span className="text-gray-400">Gửi lại sau {cooldown}s</span>
              ) : (
                <button
                  onClick={() => handleRequestOtp({ preventDefault: () => {} } as any)}
                  className="text-orange-500 font-semibold flex items-center gap-1"
                >
                  <RefreshCcw className="w-3 h-3" /> Gửi lại OTP
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="flex items-center gap-3 my-6">
        <div className="flex-1 h-px bg-gray-200" />
        <span className="text-xs text-gray-400">hoặc</span>
        <div className="flex-1 h-px bg-gray-200" />
      </div>

      <button
        onClick={() => setLocation("/login?redirect=/wallet")}
        className="w-full h-11 rounded-xl border-2 border-gray-200 text-gray-700 font-semibold text-sm hover:border-orange-400 hover:text-orange-600 transition-colors flex items-center justify-center gap-2"
      >
        <LogIn className="w-4 h-4" /> Đăng nhập tài khoản
      </button>

      <p className="text-center text-xs text-gray-400 mt-4">
        OTP hết hạn sau 5 phút · Phiên xác thực có hiệu lực 24 giờ
      </p>
    </div>
  );
}

// ─── Guest wallet (OTP-verified) ────────────────────────────────────────────

interface WalletData {
  balance: number;
  pendingCashback: number;
  totalWithdrawn: number;
  totalEarned: number;
}

interface Transaction {
  id: number;
  type: string;
  amount: number;
  description: string;
  status: string;
  createdAt: string;
}

interface Withdrawal {
  id: number;
  amount: number;
  accountType: string;
  accountNumber: string;
  accountName: string;
  status: string;
  note?: string;
  createdAt: string;
}

function GuestWallet({ session, onLogout }: { session: OtpSession; onLogout: () => void }) {
  const { toast } = useToast();
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [loadingWallet, setLoadingWallet] = useState(true);

  const loadAll = useCallback(async () => {
    setLoadingWallet(true);
    try {
      const [w, t, wd] = await Promise.all([
        otpFetch("/api/wallet", {}, session.token),
        otpFetch("/api/transactions?limit=20", {}, session.token),
        otpFetch("/api/withdrawals", {}, session.token),
      ]);
      setWallet(w);
      setTransactions(t.transactions ?? []);
      setWithdrawals(wd);
    } catch (e: any) {
      if (e.message?.includes("hết hạn")) {
        toast({ title: "Phiên hết hạn", description: "Vui lòng xác thực OTP lại", variant: "destructive" });
        onLogout();
      }
    } finally {
      setLoadingWallet(false);
    }
  }, [session.token, onLogout, toast]);

  useEffect(() => { loadAll(); }, [loadAll]);

  if (loadingWallet) {
    return <div className="flex justify-center py-20"><Loader size="lg" /></div>;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-10">
      {/* Header + OTP badge */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-1">Ví ShopCash</h1>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-green-50 border border-green-200 rounded-full px-3 py-1 text-xs text-green-700 font-medium">
              <Shield className="w-3 h-3" />
              Đã xác thực OTP · {session.phone.slice(0, 3)}****{session.phone.slice(-3)}
            </div>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="text-xs text-gray-400 hover:text-gray-600 underline underline-offset-2 mt-1"
        >
          Thoát phiên
        </button>
      </div>

      {/* Balance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-primary text-primary-foreground shadow-lg border-primary/20 relative overflow-hidden">
          <div className="absolute right-0 top-0 opacity-10 pointer-events-none translate-x-1/4 -translate-y-1/4">
            <WalletIcon size={120} />
          </div>
          <CardContent className="p-6 relative z-10">
            <p className="text-primary-foreground/80 font-medium mb-2">Số dư có thể rút</p>
            <h2 className="text-4xl font-extrabold mb-1">{formatCurrency(wallet?.balance ?? 0)}</h2>
            <p className="text-sm text-primary-foreground/70 mt-4">Tối thiểu 50.000đ để rút</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 flex flex-col justify-center h-full">
            <div className="flex items-center gap-3 mb-2 text-muted-foreground">
              <Clock className="h-5 w-5" />
              <p className="font-medium">Chờ duyệt</p>
            </div>
            <h2 className="text-2xl font-bold">{formatCurrency(wallet?.pendingCashback ?? 0)}</h2>
            <p className="text-xs text-muted-foreground mt-2">Tiền hoàn từ đơn hàng chưa hoàn thành</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 flex flex-col justify-center h-full">
            <div className="flex items-center gap-3 mb-2 text-muted-foreground">
              <Banknote className="h-5 w-5" />
              <p className="font-medium">Tổng đã rút</p>
            </div>
            <h2 className="text-2xl font-bold text-green-600">{formatCurrency(wallet?.totalWithdrawn ?? 0)}</h2>
            <p className="text-xs text-muted-foreground mt-2">Toàn thời gian</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="withdraw" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="transactions">Lịch sử GD</TabsTrigger>
          <TabsTrigger value="withdraw">Rút tiền</TabsTrigger>
          <TabsTrigger value="history">Lịch sử rút</TabsTrigger>
        </TabsList>

        <TabsContent value="transactions" className="mt-6">
          <GuestTransactionList transactions={transactions} />
        </TabsContent>

        <TabsContent value="withdraw" className="mt-6">
          <GuestWithdrawForm
            balance={wallet?.balance ?? 0}
            token={session.token}
            onSuccess={() => { loadAll(); toast({ title: "Tạo lệnh rút tiền thành công!", description: "Sẽ được xử lý trong 24-48 giờ." }); }}
          />
        </TabsContent>

        <TabsContent value="history" className="mt-6">
          <GuestWithdrawalHistory withdrawals={withdrawals} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function GuestTransactionList({ transactions }: { transactions: Transaction[] }) {
  if (!transactions.length) {
    return (
      <Card className="border-dashed shadow-none">
        <CardContent className="py-16 text-center text-muted-foreground">Chưa có giao dịch nào phát sinh.</CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardContent className="p-0">
        <div className="divide-y">
          {transactions.map(tx => (
            <div key={tx.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${tx.type === "withdrawal" ? "bg-orange-100 text-orange-600" : "bg-green-100 text-green-600"}`}>
                  {tx.type === "withdrawal" ? <ArrowUpRight size={20} /> : <ArrowDownRight size={20} />}
                </div>
                <div>
                  <p className="font-medium">{tx.description}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(tx.createdAt)}</p>
                </div>
              </div>
              <div className="text-right">
                <p className={`font-bold ${tx.type === "withdrawal" ? "text-foreground" : "text-green-600"}`}>
                  {tx.type === "withdrawal" ? "-" : "+"}{formatCurrency(tx.amount)}
                </p>
                <div className="mt-1">
                  {tx.status === "completed" && <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded">Thành công</span>}
                  {tx.status === "pending" && <span className="text-[10px] bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded">Đang xử lý</span>}
                  {tx.status === "failed" && <span className="text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded">Thất bại</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function GuestWithdrawalHistory({ withdrawals }: { withdrawals: Withdrawal[] }) {
  if (!withdrawals.length) {
    return (
      <Card className="border-dashed shadow-none">
        <CardContent className="py-16 text-center text-muted-foreground">Chưa có yêu cầu rút tiền nào.</CardContent>
      </Card>
    );
  }
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending": return <Badge variant="outline" className="bg-yellow-50 text-yellow-700"><Clock className="w-3 h-3 mr-1" /> Chờ duyệt</Badge>;
      case "completed": return <Badge variant="outline" className="bg-green-50 text-green-700"><CheckCircle2 className="w-3 h-3 mr-1" /> Đã chuyển</Badge>;
      case "rejected": return <Badge variant="outline" className="bg-red-50 text-red-700"><XCircle className="w-3 h-3 mr-1" /> Bị từ chối</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };
  return (
    <Card>
      <CardContent className="p-0">
        <div className="divide-y">
          {withdrawals.map(wd => (
            <div key={wd.id} className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="font-bold text-lg">{formatCurrency(wd.amount)}</h3>
                  {getStatusBadge(wd.status)}
                </div>
                <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm text-muted-foreground">
                  <div><span className="font-medium mr-1">Phương thức:</span>{wd.accountType}</div>
                  <div><span className="font-medium mr-1">Ngày:</span>{formatDate(wd.createdAt)}</div>
                  <div><span className="font-medium mr-1">Tài khoản:</span>{wd.accountNumber}</div>
                  <div><span className="font-medium mr-1">Tên:</span>{wd.accountName}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function GuestWithdrawForm({ balance, token, onSuccess }: { balance: number; token: string; onSuccess: () => void }) {
  const [amount, setAmount] = useState("");
  const [accountType, setAccountType] = useState("bank_transfer");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (numAmount < 50000) { toast({ title: "Lỗi", description: "Tối thiểu 50.000đ", variant: "destructive" }); return; }
    if (numAmount > balance) { toast({ title: "Lỗi", description: "Số dư không đủ", variant: "destructive" }); return; }
    setSubmitting(true);
    try {
      await otpFetch("/api/withdrawals", {
        method: "POST",
        body: JSON.stringify({ amount: numAmount, accountType, accountNumber, accountName }),
      }, token);
      setAmount("");
      setAccountNumber("");
      setAccountName("");
      onSuccess();
    } catch (e: any) {
      toast({ title: "Lỗi", description: e.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Tạo lệnh rút tiền mới</CardTitle>
        <CardDescription>Số tiền sẽ được chuyển trong vòng 24-48 giờ làm việc.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label>Số dư khả dụng: <span className="font-bold text-primary">{formatCurrency(balance)}</span></Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-3 text-muted-foreground">đ</span>
                <Input type="number" className="pl-8 text-lg font-medium h-12" value={amount}
                  onChange={e => setAmount(e.target.value)} placeholder="50000" min={50000} max={balance} required />
              </div>
              <Button type="button" variant="outline" className="h-12" onClick={() => setAmount(balance.toString())}>Rút toàn bộ</Button>
            </div>
            <p className="text-xs text-muted-foreground">Rút tối thiểu 50.000đ</p>
          </div>

          <div className="grid gap-6 p-4 bg-muted/20 border rounded-lg">
            <div className="space-y-2">
              <Label>Phương thức nhận tiền</Label>
              <Select value={accountType} onValueChange={setAccountType}>
                <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">Chuyển khoản Ngân hàng</SelectItem>
                  <SelectItem value="momo">Ví MoMo</SelectItem>
                  <SelectItem value="zalopay">ZaloPay</SelectItem>
                  <SelectItem value="shopee_pay">ShopeePay</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{accountType === "bank_transfer" ? "Số tài khoản" : "Số điện thoại"}</Label>
                <Input className="h-11" value={accountNumber} onChange={e => setAccountNumber(e.target.value)}
                  placeholder={accountType === "bank_transfer" ? "VD: 1903..." : "VD: 09..."} required />
              </div>
              <div className="space-y-2">
                <Label>Tên chủ tài khoản</Label>
                <Input className="h-11 uppercase" value={accountName}
                  onChange={e => setAccountName(e.target.value.toUpperCase())}
                  placeholder="NGUYEN VAN A" required />
              </div>
            </div>
          </div>

          <Button type="submit" className="w-full h-12 text-base font-semibold"
            disabled={submitting || balance < 50000}>
            {submitting && <Loader className="mr-2 w-4 h-4 p-0" />}
            Tạo Lệnh Rút Tiền
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

// ─── Logged-in wallet (existing, unchanged) ─────────────────────────────────

function AuthenticatedWallet() {
  const { data: wallet, isLoading } = useGetWallet();
  if (isLoading) return <div className="flex justify-center py-20"><Loader size="lg" /></div>;
  if (!wallet) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-10">
      <div>
        <h1 className="text-3xl font-bold mb-2">Ví ShopCash</h1>
        <p className="text-muted-foreground">Quản lý số dư, theo dõi lịch sử hoàn tiền và rút tiền.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-primary text-primary-foreground shadow-lg border-primary/20 relative overflow-hidden">
          <div className="absolute right-0 top-0 opacity-10 pointer-events-none translate-x-1/4 -translate-y-1/4"><WalletIcon size={120} /></div>
          <CardContent className="p-6 relative z-10">
            <p className="text-primary-foreground/80 font-medium mb-2">Số dư có thể rút</p>
            <h2 className="text-4xl font-extrabold mb-1">{formatCurrency(wallet.balance)}</h2>
            <p className="text-sm text-primary-foreground/70 mt-4">Tối thiểu 50.000đ để rút</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 flex flex-col justify-center h-full">
            <div className="flex items-center gap-3 mb-2 text-muted-foreground"><Clock className="h-5 w-5" /><p className="font-medium">Chờ duyệt</p></div>
            <h2 className="text-2xl font-bold">{formatCurrency(wallet.pendingCashback)}</h2>
            <p className="text-xs text-muted-foreground mt-2">Tiền hoàn từ đơn hàng chưa hoàn thành</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 flex flex-col justify-center h-full">
            <div className="flex items-center gap-3 mb-2 text-muted-foreground"><Banknote className="h-5 w-5" /><p className="font-medium">Tổng đã rút</p></div>
            <h2 className="text-2xl font-bold text-green-600">{formatCurrency(wallet.totalWithdrawn)}</h2>
            <p className="text-xs text-muted-foreground mt-2">Toàn thời gian</p>
          </CardContent>
        </Card>
      </div>
      <Tabs defaultValue="transactions" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="transactions">Lịch sử GD</TabsTrigger>
          <TabsTrigger value="withdraw">Rút tiền</TabsTrigger>
          <TabsTrigger value="history">Lịch sử rút</TabsTrigger>
        </TabsList>
        <TabsContent value="transactions" className="mt-6"><AuthTransactionList /></TabsContent>
        <TabsContent value="withdraw" className="mt-6"><WithdrawForm balance={wallet.balance} /></TabsContent>
        <TabsContent value="history" className="mt-6"><WithdrawalHistory /></TabsContent>
      </Tabs>
    </div>
  );
}

function AuthTransactionList() {
  const { data, isLoading } = useListTransactions({ limit: 20 });
  if (isLoading) return <div className="py-10"><Loader /></div>;
  if (!data?.transactions.length) {
    return (
      <Card className="border-dashed shadow-none">
        <CardContent className="py-16 text-center text-muted-foreground">Chưa có giao dịch nào phát sinh.</CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardContent className="p-0">
        <div className="divide-y">
          {data.transactions.map(tx => (
            <div key={tx.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${tx.type === "withdrawal" ? "bg-orange-100 text-orange-600" : "bg-green-100 text-green-600"}`}>
                  {tx.type === "withdrawal" ? <ArrowUpRight size={20} /> : <ArrowDownRight size={20} />}
                </div>
                <div>
                  <p className="font-medium">{tx.description}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(tx.createdAt)}</p>
                </div>
              </div>
              <div className="text-right">
                <p className={`font-bold ${tx.type === "withdrawal" ? "text-foreground" : "text-green-600"}`}>
                  {tx.type === "withdrawal" ? "-" : "+"}{formatCurrency(tx.amount)}
                </p>
                <div className="mt-1">
                  {tx.status === "completed" && <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded">Thành công</span>}
                  {tx.status === "pending" && <span className="text-[10px] bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded">Đang xử lý</span>}
                  {tx.status === "failed" && <span className="text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded">Thất bại</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function WithdrawalHistory() {
  const { data, isLoading } = useListWithdrawals();
  if (isLoading) return <div className="py-10"><Loader /></div>;
  if (!data?.length) {
    return (
      <Card className="border-dashed shadow-none">
        <CardContent className="py-16 text-center text-muted-foreground">Chưa có yêu cầu rút tiền nào.</CardContent>
      </Card>
    );
  }
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending": return <Badge variant="outline" className="bg-yellow-50 text-yellow-700"><Clock className="w-3 h-3 mr-1" /> Chờ duyệt</Badge>;
      case "processing": return <Badge variant="outline" className="bg-blue-50 text-blue-700">Đang chuyển</Badge>;
      case "completed": return <Badge variant="outline" className="bg-green-50 text-green-700"><CheckCircle2 className="w-3 h-3 mr-1" /> Đã chuyển</Badge>;
      case "rejected": return <Badge variant="outline" className="bg-red-50 text-red-700"><XCircle className="w-3 h-3 mr-1" /> Bị từ chối</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };
  const getMethodName = (type: string) => ({ bank_transfer: "Chuyển khoản Ngân hàng", momo: "Ví MoMo", zalopay: "ZaloPay", shopee_pay: "ShopeePay" }[type] ?? type);

  return (
    <Card>
      <CardContent className="p-0">
        <div className="divide-y">
          {data.map(wd => (
            <div key={wd.id} className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="font-bold text-lg">{formatCurrency(wd.amount)}</h3>
                  {getStatusBadge(wd.status)}
                </div>
                <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm text-muted-foreground">
                  <div><span className="font-medium mr-1">Phương thức:</span>{getMethodName(wd.accountType)}</div>
                  <div><span className="font-medium mr-1">Ngày yêu cầu:</span>{formatDate(wd.createdAt)}</div>
                  <div><span className="font-medium mr-1">Tài khoản:</span>{wd.accountNumber}</div>
                  <div><span className="font-medium mr-1">Người nhận:</span>{wd.accountName}</div>
                </div>
                {wd.note && <p className="text-sm mt-2 p-2 bg-muted/50 rounded border text-muted-foreground"><span className="font-medium">Ghi chú:</span> {wd.note}</p>}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function WithdrawForm({ balance }: { balance: number }) {
  const [amount, setAmount] = useState("");
  const [accountType, setAccountType] = useState<string>("bank_transfer");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createMutation = useCreateWithdrawal({
    mutation: {
      onSuccess: () => {
        toast({ title: "Tạo lệnh rút tiền thành công", description: "Yêu cầu đang được xử lý (thường trong 24h)." });
        setAmount("");
        queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListWithdrawalsQueryKey() });
      },
      onError: (err: any) => {
        toast({ title: "Lỗi tạo lệnh rút", description: err?.message || "Vui lòng kiểm tra lại.", variant: "destructive" });
      },
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (numAmount < 50000) { toast({ title: "Lỗi", description: "Tối thiểu 50.000đ", variant: "destructive" }); return; }
    if (numAmount > balance) { toast({ title: "Lỗi", description: "Số dư không đủ", variant: "destructive" }); return; }
    createMutation.mutate({ data: { amount: numAmount, accountType: accountType as any, accountNumber, accountName } });
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Tạo lệnh rút tiền mới</CardTitle>
        <CardDescription>Số tiền sẽ được chuyển trong vòng 24-48 giờ làm việc.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label>Số dư khả dụng: <span className="font-bold text-primary">{formatCurrency(balance)}</span></Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-3 text-muted-foreground">đ</span>
                <Input type="number" className="pl-8 text-lg font-medium h-12" value={amount}
                  onChange={e => setAmount(e.target.value)} placeholder="50000" min={50000} max={balance} required />
              </div>
              <Button type="button" variant="outline" className="h-12" onClick={() => setAmount(balance.toString())}>Rút toàn bộ</Button>
            </div>
            <p className="text-xs text-muted-foreground">Rút tối thiểu 50.000đ</p>
          </div>
          <div className="grid gap-6 p-4 bg-muted/20 border rounded-lg">
            <div className="space-y-2">
              <Label>Phương thức nhận tiền</Label>
              <Select value={accountType} onValueChange={setAccountType}>
                <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">Chuyển khoản Ngân hàng</SelectItem>
                  <SelectItem value="momo">Ví MoMo</SelectItem>
                  <SelectItem value="zalopay">ZaloPay</SelectItem>
                  <SelectItem value="shopee_pay">ShopeePay</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{accountType === "bank_transfer" ? "Số tài khoản" : "Số điện thoại"}</Label>
                <Input className="h-11" value={accountNumber} onChange={e => setAccountNumber(e.target.value)}
                  placeholder={accountType === "bank_transfer" ? "VD: 1903..." : "VD: 09..."} required />
              </div>
              <div className="space-y-2">
                <Label>Tên chủ tài khoản</Label>
                <Input className="h-11 uppercase" value={accountName}
                  onChange={e => setAccountName(e.target.value.toUpperCase())} placeholder="NGUYEN VAN A" required />
              </div>
            </div>
          </div>
          <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={createMutation.isPending || balance < 50000}>
            {createMutation.isPending && <Loader className="mr-2 w-4 h-4 p-0" />}
            Tạo Lệnh Rút Tiền
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

// ─── Root export ─────────────────────────────────────────────────────────────

export default function Wallet() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <div className="flex justify-center py-20"><Loader size="lg" /></div>;
  }

  // Logged-in users always get the full wallet
  if (isAuthenticated) {
    return <AuthenticatedWallet />;
  }

  return (
    <div className="mx-auto max-w-md py-16 text-center space-y-4">
      <h1 className="text-2xl font-bold">Đăng nhập để xem ví</h1>
      <p className="text-muted-foreground">Ví và lịch sử giao dịch chỉ hiển thị sau khi xác thực tài khoản. OTP cũ chưa có dịch vụ gửi tin đã được ngừng sử dụng.</p>
      <a href={`${import.meta.env.BASE_URL}login`} className="inline-block rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground">
        Đăng nhập hoặc xác thực SMS
      </a>
    </div>
  );
}
