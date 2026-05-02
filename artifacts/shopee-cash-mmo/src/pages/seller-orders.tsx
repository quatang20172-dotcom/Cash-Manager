import { useState } from "react";
import { useListSellerOrders } from "@workspace/api-client-react";
import { formatCurrency, formatPercent, formatDate } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader } from "@/components/ui/loader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function SellerOrders() {
  const [status, setStatus] = useState<string>("all");
  
  const { data, isLoading } = useListSellerOrders({
    status: status === "all" ? undefined : status,
    limit: 50
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending": return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">Chờ đối soát</Badge>;
      case "approved": return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Đã xác nhận</Badge>;
      case "completed": return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Hoàn thành</Badge>;
      case "rejected": return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">Bị hủy</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-10">
      <div>
        <h1 className="text-3xl font-bold mb-2">Đơn hàng từ SCM</h1>
        <p className="text-muted-foreground">
          Thống kê các đơn hàng phát sinh từ chiến dịch hoàn tiền của bạn.
        </p>
      </div>

      <Tabs defaultValue="all" value={status} onValueChange={setStatus}>
        <TabsList className="grid grid-cols-5 w-full max-w-2xl mb-6">
          <TabsTrigger value="all">Tất cả</TabsTrigger>
          <TabsTrigger value="pending">Chờ đối soát</TabsTrigger>
          <TabsTrigger value="approved">Đã xác nhận</TabsTrigger>
          <TabsTrigger value="completed">Hoàn thành</TabsTrigger>
          <TabsTrigger value="rejected">Bị hủy</TabsTrigger>
        </TabsList>

        <TabsContent value={status} className="mt-0">
          {isLoading ? (
             <div className="flex justify-center py-20"><Loader size="lg" /></div>
          ) : !data?.orders?.length ? (
            <Card className="border-dashed shadow-none">
              <CardContent className="py-16 text-center text-muted-foreground">
                Không tìm thấy đơn hàng nào.
              </CardContent>
            </Card>
          ) : (
            <div className="rounded-md border bg-card">
              <div className="grid grid-cols-12 gap-4 p-4 font-medium border-b bg-muted/50 text-sm text-muted-foreground">
                <div className="col-span-4">Sản phẩm / Ngày tạo</div>
                <div className="col-span-3 text-right">Giá trị đơn</div>
                <div className="col-span-3 text-right">Tiền hoàn (SCM)</div>
                <div className="col-span-2 text-right">Trạng thái</div>
              </div>
              <div className="divide-y">
                {data.orders.map((order) => (
                  <div key={order.id} className="grid grid-cols-12 gap-4 p-4 items-center text-sm hover:bg-muted/20">
                    <div className="col-span-4">
                      <p className="font-semibold line-clamp-1">{order.dealTitle}</p>
                      <p className="text-xs text-muted-foreground mt-1">{formatDate(order.createdAt)}</p>
                      <p className="text-xs text-muted-foreground">Mã: {order.shopeeOrderId || `SCM-${order.id}`}</p>
                    </div>
                    <div className="col-span-3 text-right font-medium">
                      {formatCurrency(order.orderAmount)}
                    </div>
                    <div className="col-span-3 text-right">
                      <p className="font-bold text-orange-600">{formatCurrency(order.cashbackAmount)}</p>
                      <p className="text-xs text-muted-foreground">({formatPercent(order.cashbackPercent)})</p>
                    </div>
                    <div className="col-span-2 text-right">
                      {getStatusBadge(order.status)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
