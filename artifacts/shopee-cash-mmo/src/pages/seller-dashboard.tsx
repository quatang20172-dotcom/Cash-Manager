import { useGetSellerDashboard, useAddSellerFunds, getGetSellerDashboardQueryKey } from "@workspace/api-client-react";
import { formatCurrency, formatPercent } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader } from "@/components/ui/loader";
import { TrendingUp, ShoppingBag, Banknote, Percent, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export default function SellerDashboard() {
  const { data: stats, isLoading } = useGetSellerDashboard();
  
  if (isLoading) return <div className="flex justify-center py-20"><Loader size="lg" /></div>;
  if (!stats) return null;

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-10">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold mb-2">Tổng quan Người Bán</h1>
          <p className="text-muted-foreground">
            Theo dõi hiệu quả chiến dịch hoàn tiền.
          </p>
        </div>
        <AddFundsDialog />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border-primary/20">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2 text-muted-foreground">
              <Banknote className="h-5 w-5 text-primary" />
              <p className="font-medium">Ngân sách khả dụng</p>
            </div>
            <h2 className="text-3xl font-bold text-primary">{formatCurrency(stats.availableFunds)}</h2>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2 text-muted-foreground">
              <ShoppingBag className="h-5 w-5" />
              <p className="font-medium">Đơn hàng tháng này</p>
            </div>
            <h2 className="text-3xl font-bold">{stats.ordersThisMonth}</h2>
            <p className="text-xs text-muted-foreground mt-2">Tổng: {stats.totalOrders} đơn</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2 text-muted-foreground">
              <TrendingUp className="h-5 w-5 text-green-500" />
              <p className="font-medium">Doanh thu tháng này</p>
            </div>
            <h2 className="text-3xl font-bold">{formatCurrency(stats.revenueThisMonth)}</h2>
            <p className="text-xs text-muted-foreground mt-2">Tổng: {formatCurrency(stats.totalRevenue)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2 text-muted-foreground">
              <Percent className="h-5 w-5 text-blue-500" />
              <p className="font-medium">Tỷ lệ ROI</p>
            </div>
            <h2 className="text-3xl font-bold">{formatPercent(stats.roi * 100)}</h2>
            <p className="text-xs text-muted-foreground mt-2">Doanh thu / Hoàn tiền</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>Xu hướng Đơn hàng</CardTitle>
            <CardDescription>Số lượng đơn hàng qua hệ thống SCM 30 ngày qua</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {stats.ordersTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.ordersTrend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                  <XAxis dataKey="date" tickFormatter={(val) => val.slice(5, 10)} stroke="#888" fontSize={12} />
                  <YAxis stroke="#888" fontSize={12} />
                  <Tooltip 
                    formatter={(value: number) => [`${value} đơn`, 'Đơn hàng']}
                    labelFormatter={(label) => `Ngày ${label}`}
                  />
                  <Line type="monotone" dataKey="value" stroke="hsl(var(--primary))" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground">Chưa có dữ liệu</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sản phẩm nổi bật</CardTitle>
            <CardDescription>Top chiến dịch có doanh số cao nhất</CardDescription>
          </CardHeader>
          <CardContent>
            {stats.topProducts.length > 0 ? (
              <div className="space-y-4">
                {stats.topProducts.map((product, i) => (
                  <div key={i} className="flex justify-between items-center border-b pb-4 last:border-0 last:pb-0">
                    <div className="flex-1 min-w-0 pr-4">
                      <p className="font-medium text-sm truncate">{product.productTitle}</p>
                      <p className="text-xs text-muted-foreground">{product.orders} đơn</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-sm text-primary">{formatCurrency(product.revenue)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-32 flex items-center justify-center text-muted-foreground text-sm">Chưa có dữ liệu</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function AddFundsDialog() {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<string>("bank_transfer");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const addFundsMutation = useAddSellerFunds({
    mutation: {
      onSuccess: () => {
        toast({ title: "Nạp tiền thành công", description: "Ngân sách đã được cộng vào tài khoản." });
        setOpen(false);
        queryClient.invalidateQueries({ queryKey: getGetSellerDashboardQueryKey() });
      },
      onError: () => toast({ title: "Lỗi", description: "Không thể nạp tiền", variant: "destructive" })
    }
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(amount) < 100000) {
      toast({ title: "Số tiền tối thiểu 100.000đ", variant: "destructive" });
      return;
    }
    addFundsMutation.mutate({ data: { amount: Number(amount), paymentMethod: method as any } });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="w-4 h-4 mr-2" /> Nạp ngân sách</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nạp ngân sách chạy chiến dịch</DialogTitle>
          <DialogDescription>Tối thiểu 100.000đ</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Số tiền nạp (VND)</Label>
            <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} min={100000} required />
          </div>
          <div className="space-y-2">
            <Label>Phương thức thanh toán</Label>
            <Select value={method} onValueChange={setMethod}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bank_transfer">Chuyển khoản Ngân hàng</SelectItem>
                <SelectItem value="momo">Ví MoMo</SelectItem>
                <SelectItem value="zalopay">ZaloPay</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={addFundsMutation.isPending}>Xác nhận nạp</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
