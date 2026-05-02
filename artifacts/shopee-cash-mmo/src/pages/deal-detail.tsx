import { useRoute, useLocation } from "wouter";
import { useGetDeal, useCreateOrder, getGetDealQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatPercent } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader } from "@/components/ui/loader";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, ExternalLink, ShieldCheck, Clock, RefreshCcw, Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function DealDetail() {
  const [, params] = useRoute("/deals/:id");
  const dealId = Number(params?.id);
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const { data: deal, isLoading, isError } = useGetDeal(dealId, {
    query: {
      enabled: !!dealId,
      queryKey: getGetDealQueryKey(dealId)
    }
  });

  const createOrder = useCreateOrder({
    mutation: {
      onSuccess: () => {
        // Just record that they clicked, actual tracking happens via affiliate link
      }
    }
  });

  const handleBuyNow = () => {
    if (!isAuthenticated) {
      toast({
        title: "Đăng nhập để nhận hoàn tiền",
        description: "Vui lòng đăng nhập trước khi mua sắm để hệ thống ghi nhận hoàn tiền cho bạn.",
      });
      setLocation("/login");
      return;
    }

    if (deal) {
      // Record the intent
      createOrder.mutate({
        data: {
          dealId: deal.id,
          orderAmount: deal.discountedPrice || deal.originalPrice,
        }
      });
      
      // Redirect to Shopee
      window.open(deal.shopeeUrl, "_blank");
    }
  };

  if (isLoading) {
    return <div className="flex justify-center py-20"><Loader size="lg" /></div>;
  }

  if (isError || !deal) {
    return (
      <div className="text-center py-20">
        <h2 className="text-2xl font-bold text-muted-foreground mb-4">Không tìm thấy sản phẩm</h2>
        <Button onClick={() => setLocation("/")} variant="outline">
          <ArrowLeft className="mr-2 h-4 w-4" /> Quay lại trang chủ
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto pb-20">
      <Button 
        variant="ghost" 
        className="mb-6 -ml-4 text-muted-foreground hover:text-foreground"
        onClick={() => window.history.back()}
      >
        <ArrowLeft className="mr-2 h-4 w-4" /> Quay lại
      </Button>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
        {/* Left: Image */}
        <div className="space-y-4">
          <div className="aspect-square bg-white rounded-2xl overflow-hidden border shadow-sm relative">
            <img 
              src={deal.imageUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(deal.title)}&background=random`}
              alt={deal.title}
              className="w-full h-full object-contain"
            />
            {deal.isTrending && (
              <Badge className="absolute top-4 left-4 bg-red-500 text-white font-bold border-none shadow-md">
                HOT DEAL
              </Badge>
            )}
          </div>
          
          {/* Shop Info */}
          <Card>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center overflow-hidden border">
                {deal.shopImageUrl ? (
                  <img src={deal.shopImageUrl} alt={deal.shopName} className="w-full h-full object-cover" />
                ) : (
                  <span className="font-bold text-muted-foreground">{deal.shopName.charAt(0)}</span>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Người bán</p>
                <p className="font-bold">{deal.shopName}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Info */}
        <div className="flex flex-col">
          <Badge variant="outline" className="w-fit mb-4">{deal.category}</Badge>
          <h1 className="text-2xl md:text-3xl font-bold leading-tight mb-4">{deal.title}</h1>
          
          <div className="flex items-end gap-3 mb-6">
            <span className="text-3xl md:text-4xl font-bold text-primary">
              {formatCurrency(deal.discountedPrice || deal.originalPrice)}
            </span>
            {deal.discountedPrice && (
              <span className="text-lg text-muted-foreground line-through pb-1">
                {formatCurrency(deal.originalPrice)}
              </span>
            )}
          </div>

          <Card className="bg-orange-50 border-orange-200 mb-8 shadow-none relative overflow-hidden">
            <div className="absolute right-0 top-0 w-32 h-32 bg-orange-100 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
            <CardContent className="p-6 relative z-10">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-orange-900">Mức hoàn tiền SCM</span>
                <span className="text-2xl font-black text-orange-600 bg-white px-3 py-1 rounded-lg border border-orange-100 shadow-sm">
                  {formatPercent(deal.cashbackPercent)}
                </span>
              </div>
              <p className="text-orange-800 text-sm mb-4">
                Bạn sẽ nhận được khoản tiền hoàn này vào ví SCM sau khi đơn hàng giao thành công trên Shopee.
              </p>
              
              <div className="bg-white/60 p-3 rounded-lg border border-orange-100 flex items-center justify-between">
                <span className="text-sm font-medium text-orange-900">Hoàn tiền dự kiến:</span>
                <span className="font-bold text-orange-700">
                  {formatCurrency(deal.cashbackAmount || ((deal.discountedPrice || deal.originalPrice) * deal.cashbackPercent / 100))}
                </span>
              </div>
            </CardContent>
          </Card>

          <Button 
            size="lg" 
            className="w-full h-14 text-lg font-bold shadow-lg shadow-primary/30 hover:shadow-primary/50 transition-shadow mb-8"
            onClick={handleBuyNow}
          >
            Đến Shopee Mua Ngay <ExternalLink className="ml-2 h-5 w-5" />
          </Button>

          <Separator className="mb-8" />

          {/* How it works */}
          <div className="space-y-6">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Info className="h-5 w-5 text-primary" /> Hướng dẫn nhận hoàn tiền
            </h3>
            
            <div className="grid gap-4">
              <div className="flex gap-4">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0 font-bold text-primary">1</div>
                <div>
                  <p className="font-semibold">Nhấn nút Mua Ngay ở trên</p>
                  <p className="text-sm text-muted-foreground">Bạn sẽ được chuyển hướng sang ứng dụng hoặc website Shopee.</p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0 font-bold text-primary">2</div>
                <div>
                  <p className="font-semibold">Hoàn tất thanh toán trên Shopee</p>
                  <p className="text-sm text-muted-foreground">Mua sắm và thanh toán như bình thường, không thoát app.</p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0 font-bold text-primary">3</div>
                <div>
                  <p className="font-semibold">Hệ thống ghi nhận đơn hàng</p>
                  <p className="text-sm text-muted-foreground">Trong vòng 24h, đơn hàng sẽ xuất hiện ở trạng thái "Chờ duyệt".</p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0 font-bold text-primary">4</div>
                <div>
                  <p className="font-semibold">Nhận tiền hoàn</p>
                  <p className="text-sm text-muted-foreground">Tiền được cộng vào ví SCM sau khi đơn hàng hoàn thành (thường 7-15 ngày).</p>
                </div>
              </div>
            </div>
          </div>
          
          <Alert className="mt-8 bg-blue-50 border-blue-200 text-blue-800">
            <ShieldCheck className="h-4 w-4 text-blue-600" />
            <AlertTitle className="text-blue-900">Cam kết từ ShopeeCash</AlertTitle>
            <AlertDescription className="text-blue-800/80">
              Hoàn tiền 100% minh bạch. Nếu hệ thống sót đơn, bạn có thể gửi yêu cầu hỗ trợ kèm mã đơn hàng Shopee để được xử lý.
            </AlertDescription>
          </Alert>

        </div>
      </div>
    </div>
  );
}
