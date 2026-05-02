import { useState } from "react";
import { useListOrders } from "@workspace/api-client-react";
import { formatCurrency, formatPercent, formatDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader } from "@/components/ui/loader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ShoppingBag, Clock, CheckCircle2, XCircle, ChevronRight } from "lucide-react";
import { Link } from "wouter";

export default function Orders() {
  const [status, setStatus] = useState<string | undefined>("all");
  
  const { data: ordersData, isLoading } = useListOrders(
    { 
      status: status === "all" ? undefined : status as any,
      limit: 50
    },
    { query: { keepPreviousData: true } }
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200"><Clock className="w-3 h-3 mr-1" /> Chờ duyệt</Badge>;
      case "approved":
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200"><CheckCircle2 className="w-3 h-3 mr-1" /> Đã duyệt</Badge>;
      case "completed":
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200"><CheckCircle2 className="w-3 h-3 mr-1" /> Hoàn thành</Badge>;
      case "rejected":
        return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200"><XCircle className="w-3 h-3 mr-1" /> Đã hủy</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-10">
      <div>
        <h1 className="text-3xl font-bold mb-2">Đơn hàng của tôi</h1>
        <p className="text-muted-foreground">
          Theo dõi trạng thái các đơn hàng Shopee và tiền hoàn tương ứng.
        </p>
      </div>

      <Tabs defaultValue="all" value={status} onValueChange={setStatus}>
        <TabsList className="grid grid-cols-5 w-full max-w-2xl mb-8">
          <TabsTrigger value="all">Tất cả</TabsTrigger>
          <TabsTrigger value="pending">Chờ duyệt</TabsTrigger>
          <TabsTrigger value="approved">Đã duyệt</TabsTrigger>
          <TabsTrigger value="completed">Hoàn thành</TabsTrigger>
          <TabsTrigger value="rejected">Đã hủy</TabsTrigger>
        </TabsList>

        <TabsContent value={status || "all"} className="mt-0">
          {isLoading ? (
            <div className="flex justify-center py-20"><Loader size="lg" /></div>
          ) : !ordersData?.orders.length ? (
            <Card className="border-dashed shadow-none bg-muted/30">
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <ShoppingBag className="w-12 h-12 text-muted-foreground mb-4 opacity-50" />
                <h3 className="text-lg font-semibold mb-2">Chưa có đơn hàng nào</h3>
                <p className="text-muted-foreground mb-6 max-w-sm">
                  Bạn chưa mua sản phẩm nào qua ShopeeCash. Hãy khám phá các deal hot để nhận hoàn tiền!
                </p>
                <Button asChild>
                  <Link href="/">Khám phá Deal ngay</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {ordersData.orders.map((order) => (
                <Card key={order.id} className="overflow-hidden transition-all hover:shadow-md">
                  <CardContent className="p-0">
                    <div className="flex flex-col md:flex-row">
                      <div className="p-6 flex-1 border-b md:border-b-0 md:border-r border-border">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">
                              Mã đơn: {order.shopeeOrderId || `SCM-${order.id.toString().padStart(6, '0')}`}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Ngày tạo: {formatDate(order.createdAt)}
                            </p>
                          </div>
                          {getStatusBadge(order.status)}
                        </div>
                        
                        <h3 className="font-semibold text-lg mb-2 line-clamp-2">{order.dealTitle}</h3>
                        <p className="text-sm text-muted-foreground flex items-center gap-2">
                          <Store className="w-4 h-4" /> {order.shopName}
                        </p>
                      </div>
                      
                      <div className="bg-muted/10 p-6 md:w-64 flex flex-col justify-center">
                        <div className="space-y-3">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Giá trị đơn:</span>
                            <span className="font-medium">{formatCurrency(order.orderAmount)}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Tỷ lệ hoàn:</span>
                            <span className="font-medium">{formatPercent(order.cashbackPercent)}</span>
                          </div>
                          <div className="pt-3 border-t flex justify-between items-center">
                            <span className="font-semibold text-primary">Tiền hoàn:</span>
                            <span className="text-lg font-bold text-primary">{formatCurrency(order.cashbackAmount)}</span>
                          </div>
                        </div>
                        <Link href={`/deals/${order.dealId}`}>
                          <Button variant="outline" className="w-full mt-4 text-xs h-8">
                            Xem lại deal
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

// Quick component polyfill
function Store(props: any) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="m2 7 4.41-2.21a2 2 0 0 1 1.79 0L12 7l3.8-1.9a2 2 0 0 1 1.79 0L22 7v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7Z"/><path d="M2 11h20"/><path d="M7 11v4"/><path d="M12 11v4"/><path d="M17 11v4"/></svg>;
}

import { Button } from "@/components/ui/button";
