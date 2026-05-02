import { useState } from "react";
import { 
  useGetWallet, 
  useListTransactions, 
  useListWithdrawals, 
  useCreateWithdrawal,
  getGetWalletQueryKey,
  getListWithdrawalsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader } from "@/components/ui/loader";
import { Wallet as WalletIcon, ArrowDownRight, ArrowUpRight, Clock, CheckCircle2, XCircle, CreditCard, Banknote } from "lucide-react";

export default function Wallet() {
  const { data: wallet, isLoading: isWalletLoading } = useGetWallet();
  
  if (isWalletLoading) {
    return <div className="flex justify-center py-20"><Loader size="lg" /></div>;
  }

  if (!wallet) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-10">
      <div>
        <h1 className="text-3xl font-bold mb-2">Ví ShopeeCash</h1>
        <p className="text-muted-foreground">
          Quản lý số dư, theo dõi lịch sử hoàn tiền và rút tiền.
        </p>
      </div>

      {/* Balance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-primary text-primary-foreground shadow-lg border-primary/20 relative overflow-hidden">
          <div className="absolute right-0 top-0 opacity-10 pointer-events-none translate-x-1/4 -translate-y-1/4">
            <WalletIcon size={120} />
          </div>
          <CardContent className="p-6 relative z-10">
            <p className="text-primary-foreground/80 font-medium mb-2">Số dư có thể rút</p>
            <h2 className="text-4xl font-extrabold mb-1">{formatCurrency(wallet.balance)}</h2>
            <p className="text-sm text-primary-foreground/70 mt-4">
              Tối thiểu 50.000đ để rút
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 flex flex-col justify-center h-full">
            <div className="flex items-center gap-3 mb-2 text-muted-foreground">
              <Clock className="h-5 w-5" />
              <p className="font-medium">Chờ duyệt</p>
            </div>
            <h2 className="text-2xl font-bold">{formatCurrency(wallet.pendingCashback)}</h2>
            <p className="text-xs text-muted-foreground mt-2">Tiền hoàn từ đơn hàng chưa hoàn thành</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 flex flex-col justify-center h-full">
            <div className="flex items-center gap-3 mb-2 text-muted-foreground">
              <Banknote className="h-5 w-5" />
              <p className="font-medium">Tổng đã rút</p>
            </div>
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
        
        <TabsContent value="transactions" className="mt-6">
          <TransactionList />
        </TabsContent>
        
        <TabsContent value="withdraw" className="mt-6">
          <WithdrawForm balance={wallet.balance} />
        </TabsContent>
        
        <TabsContent value="history" className="mt-6">
          <WithdrawalHistory />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function TransactionList() {
  const { data, isLoading } = useListTransactions({ limit: 20 });

  if (isLoading) return <div className="py-10"><Loader /></div>;
  
  if (!data?.transactions.length) {
    return (
      <Card className="border-dashed shadow-none">
        <CardContent className="py-16 text-center text-muted-foreground">
          Chưa có giao dịch nào phát sinh.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <div className="divide-y">
          {data.transactions.map((tx) => (
            <div key={tx.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  tx.type === 'withdrawal' ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'
                }`}>
                  {tx.type === 'withdrawal' ? <ArrowUpRight size={20} /> : <ArrowDownRight size={20} />}
                </div>
                <div>
                  <p className="font-medium">{tx.description}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(tx.createdAt)}</p>
                </div>
              </div>
              <div className="text-right">
                <p className={`font-bold ${
                  tx.type === 'withdrawal' ? 'text-foreground' : 'text-green-600'
                }`}>
                  {tx.type === 'withdrawal' ? '-' : '+'}{formatCurrency(tx.amount)}
                </p>
                <div className="mt-1">
                  {tx.status === 'completed' && <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded">Thành công</span>}
                  {tx.status === 'pending' && <span className="text-[10px] bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded">Đang xử lý</span>}
                  {tx.status === 'failed' && <span className="text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded">Thất bại</span>}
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
        <CardContent className="py-16 text-center text-muted-foreground">
          Chưa có yêu cầu rút tiền nào.
        </CardContent>
      </Card>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending": return <Badge variant="outline" className="bg-yellow-50 text-yellow-700"><Clock className="w-3 h-3 mr-1"/> Chờ duyệt</Badge>;
      case "processing": return <Badge variant="outline" className="bg-blue-50 text-blue-700"><Loader className="w-3 h-3 mr-1 animate-spin p-0"/> Đang chuyển</Badge>;
      case "completed": return <Badge variant="outline" className="bg-green-50 text-green-700"><CheckCircle2 className="w-3 h-3 mr-1"/> Đã chuyển</Badge>;
      case "rejected": return <Badge variant="outline" className="bg-red-50 text-red-700"><XCircle className="w-3 h-3 mr-1"/> Bị từ chối</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  const getMethodName = (type: string) => {
    const map: Record<string, string> = {
      bank_transfer: "Chuyển khoản Ngân hàng",
      momo: "Ví MoMo",
      zalopay: "ZaloPay",
      shopee_pay: "ShopeePay"
    };
    return map[type] || type;
  };

  return (
    <Card>
      <CardContent className="p-0">
        <div className="divide-y">
          {data.map((wd) => (
            <div key={wd.id} className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="font-bold text-lg">{formatCurrency(wd.amount)}</h3>
                  {getStatusBadge(wd.status)}
                </div>
                <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm text-muted-foreground">
                  <div>
                    <span className="font-medium mr-1">Phương thức:</span> 
                    {getMethodName(wd.accountType)}
                  </div>
                  <div>
                    <span className="font-medium mr-1">Ngày yêu cầu:</span> 
                    {formatDate(wd.createdAt)}
                  </div>
                  <div>
                    <span className="font-medium mr-1">Tài khoản:</span> 
                    {wd.accountNumber}
                  </div>
                  <div>
                    <span className="font-medium mr-1">Người nhận:</span> 
                    {wd.accountName}
                  </div>
                </div>
                {wd.note && (
                  <p className="text-sm mt-2 p-2 bg-muted/50 rounded border text-muted-foreground">
                    <span className="font-medium">Ghi chú:</span> {wd.note}
                  </p>
                )}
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
        toast({
          title: "Tạo lệnh rút tiền thành công",
          description: "Yêu cầu của bạn đang được xử lý (thường trong 24h).",
        });
        setAmount("");
        queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListWithdrawalsQueryKey() });
      },
      onError: (err: any) => {
        toast({
          title: "Lỗi tạo lệnh rút",
          description: err?.message || "Vui lòng kiểm tra lại số dư và thông tin.",
          variant: "destructive"
        });
      }
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    
    if (numAmount < 50000) {
      toast({ title: "Lỗi", description: "Số tiền rút tối thiểu là 50.000đ", variant: "destructive" });
      return;
    }
    if (numAmount > balance) {
      toast({ title: "Lỗi", description: "Số dư không đủ", variant: "destructive" });
      return;
    }
    
    createMutation.mutate({
      data: {
        amount: numAmount,
        accountType: accountType as any,
        accountNumber,
        accountName
      }
    });
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Tạo lệnh rút tiền mới</CardTitle>
        <CardDescription>
          Nhập thông tin tài khoản để nhận tiền. Số tiền sẽ được chuyển trong vòng 24-48 giờ làm việc.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label>Số dư khả dụng: <span className="font-bold text-primary">{formatCurrency(balance)}</span></Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-3 text-muted-foreground">đ</span>
                <Input 
                  type="number" 
                  className="pl-8 text-lg font-medium h-12"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="50000"
                  min={50000}
                  max={balance}
                  required
                />
              </div>
              <Button 
                type="button" 
                variant="outline" 
                className="h-12"
                onClick={() => setAmount(balance.toString())}
              >
                Rút toàn bộ
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Rút tối thiểu 50.000đ</p>
          </div>

          <div className="grid gap-6 p-4 bg-muted/20 border rounded-lg">
            <div className="space-y-2">
              <Label>Phương thức nhận tiền</Label>
              <Select value={accountType} onValueChange={setAccountType}>
                <SelectTrigger className="h-11">
                  <SelectValue placeholder="Chọn phương thức" />
                </SelectTrigger>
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
                <Label>{accountType === 'bank_transfer' ? 'Số tài khoản' : 'Số điện thoại'}</Label>
                <Input 
                  className="h-11"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder={accountType === 'bank_transfer' ? "VD: 1903..." : "VD: 09..."}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Tên chủ tài khoản</Label>
                <Input 
                  className="h-11 uppercase"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value.toUpperCase())}
                  placeholder="NGUYEN VAN A"
                  required
                />
                {accountType === 'bank_transfer' && (
                  <p className="text-xs text-muted-foreground">Viết HOA không dấu kèm tên Ngân hàng ở sau nếu cần</p>
                )}
              </div>
            </div>
          </div>

          <Button 
            type="submit" 
            className="w-full h-12 text-base font-semibold"
            disabled={createMutation.isPending || balance < 50000}
          >
            {createMutation.isPending && <Loader className="mr-2 w-4 h-4 p-0" />}
            Tạo Lệnh Rút Tiền
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
