import { useState } from "react";
import { 
  useListSellerCampaigns, 
  useCreateCampaign, 
  useUpdateCampaign,
  useDeleteCampaign,
  getListSellerCampaignsQueryKey 
} from "@workspace/api-client-react";
import { formatCurrency, formatPercent, formatDate } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, MoreVertical, Play, Pause, Trash2, ExternalLink } from "lucide-react";

export default function SellerCampaigns() {
  const { data: campaigns, isLoading } = useListSellerCampaigns();

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-10">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold mb-2">Quản lý Chiến dịch</h1>
          <p className="text-muted-foreground">
            Tạo deal hoàn tiền để thu hút người mua từ SCM.
          </p>
        </div>
        <CreateCampaignDialog />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><Loader size="lg" /></div>
      ) : campaigns?.length === 0 ? (
        <Card className="border-dashed shadow-none">
          <CardContent className="py-20 text-center flex flex-col items-center">
            <h3 className="text-lg font-semibold mb-2">Chưa có chiến dịch nào</h3>
            <p className="text-muted-foreground mb-6">Tạo chiến dịch hoàn tiền đầu tiên để tăng doanh số.</p>
            <CreateCampaignDialog />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {campaigns?.map((campaign) => (
            <CampaignCard key={campaign.id} campaign={campaign} />
          ))}
        </div>
      )}
    </div>
  );
}

function CampaignCard({ campaign }: { campaign: any }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const updateMutation = useUpdateCampaign({
    mutation: {
      onSuccess: () => {
        toast({ title: "Cập nhật thành công" });
        queryClient.invalidateQueries({ queryKey: getListSellerCampaignsQueryKey() });
      }
    }
  });

  const deleteMutation = useDeleteCampaign({
    mutation: {
      onSuccess: () => {
        toast({ title: "Đã xóa chiến dịch" });
        queryClient.invalidateQueries({ queryKey: getListSellerCampaignsQueryKey() });
      }
    }
  });

  const getStatusBadge = (status: string) => {
    if (status === 'active') return <Badge className="bg-green-500 hover:bg-green-600">Đang chạy</Badge>;
    if (status === 'paused') return <Badge variant="secondary">Tạm dừng</Badge>;
    if (status === 'ended') return <Badge variant="outline">Đã kết thúc</Badge>;
    return <Badge>{status}</Badge>;
  };

  return (
    <Card className="overflow-hidden flex flex-col">
      <div className="h-32 bg-muted relative border-b overflow-hidden">
        {campaign.productImageUrl ? (
          <img src={campaign.productImageUrl} alt={campaign.productTitle} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-bold text-muted-foreground">SCM Deal</div>
        )}
        <div className="absolute top-2 right-2">{getStatusBadge(campaign.status)}</div>
        <div className="absolute bottom-2 left-2 bg-primary text-primary-foreground font-bold px-2 py-1 rounded text-xs shadow-sm">
          Hoàn {formatPercent(campaign.cashbackPercent)}
        </div>
      </div>
      
      <CardContent className="p-4 flex-1 flex flex-col">
        <h3 className="font-semibold line-clamp-2 mb-2" title={campaign.productTitle}>{campaign.productTitle}</h3>
        <p className="text-sm font-bold text-foreground mb-4">{formatCurrency(campaign.originalPrice)}</p>
        
        <div className="mt-auto space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Ngân sách:</span>
            <span className="font-medium">{formatCurrency(campaign.budget)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Đã chi:</span>
            <span className="font-medium text-orange-600">{formatCurrency(campaign.spent)}</span>
          </div>
          <div className="w-full bg-muted rounded-full h-1.5 mt-1 overflow-hidden">
            <div 
              className="bg-orange-500 h-1.5 rounded-full" 
              style={{ width: `${Math.min(100, (campaign.spent / campaign.budget) * 100)}%` }}
            ></div>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{campaign.totalOrders} đơn</span>
            <span>Còn lại: {formatCurrency(campaign.budget - campaign.spent)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-4 pt-4 border-t">
          <Button variant="outline" size="sm" className="flex-1" asChild>
            <a href={campaign.productUrl} target="_blank" rel="noreferrer"><ExternalLink className="w-3 h-3 mr-2" /> Xem Shopee</a>
          </Button>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical className="w-4 h-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {campaign.status === 'active' ? (
                <DropdownMenuItem onClick={() => updateMutation.mutate({ id: campaign.id, data: { status: 'paused' } })}>
                  <Pause className="w-4 h-4 mr-2" /> Tạm dừng
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => updateMutation.mutate({ id: campaign.id, data: { status: 'active' } })}>
                  <Play className="w-4 h-4 mr-2 text-green-600" /> Tiếp tục
                </DropdownMenuItem>
              )}
              <DropdownMenuItem 
                className="text-destructive focus:text-destructive"
                onClick={() => {
                  if (confirm("Xóa chiến dịch này?")) deleteMutation.mutate({ id: campaign.id });
                }}
              >
                <Trash2 className="w-4 h-4 mr-2" /> Xóa
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardContent>
    </Card>
  );
}

function CreateCampaignDialog() {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    productTitle: "",
    productUrl: "",
    productImageUrl: "",
    category: "Thời trang",
    originalPrice: "",
    cashbackPercent: "10",
    budget: "1000000"
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createMutation = useCreateCampaign({
    mutation: {
      onSuccess: () => {
        toast({ title: "Tạo chiến dịch thành công" });
        setOpen(false);
        queryClient.invalidateQueries({ queryKey: getListSellerCampaignsQueryKey() });
        setFormData({
          productTitle: "", productUrl: "", productImageUrl: "", 
          category: "Thời trang", originalPrice: "", cashbackPercent: "10", budget: "1000000"
        });
      },
      onError: (err: any) => toast({ title: "Lỗi", description: err.message, variant: "destructive" })
    }
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      data: {
        productTitle: formData.productTitle,
        productUrl: formData.productUrl,
        productImageUrl: formData.productImageUrl || undefined,
        category: formData.category,
        originalPrice: Number(formData.originalPrice),
        cashbackPercent: Number(formData.cashbackPercent),
        budget: Number(formData.budget)
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="w-4 h-4 mr-2" /> Tạo chiến dịch</Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Tạo chiến dịch hoàn tiền mới</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Tên sản phẩm</Label>
            <Input required value={formData.productTitle} onChange={e => setFormData({...formData, productTitle: e.target.value})} />
          </div>
          <div className="space-y-2">
            <Label>Link sản phẩm Shopee</Label>
            <Input required type="url" value={formData.productUrl} onChange={e => setFormData({...formData, productUrl: e.target.value})} placeholder="https://shopee.vn/..." />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Giá bán (VND)</Label>
              <Input required type="number" value={formData.originalPrice} onChange={e => setFormData({...formData, originalPrice: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>Danh mục</Label>
              <Input required value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} />
            </div>
          </div>
          
          <div className="p-4 border rounded-lg bg-orange-50 border-orange-200 space-y-4">
            <h4 className="font-semibold text-orange-900">Thiết lập Hoàn tiền (SCM)</h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-orange-900">Tỷ lệ hoàn (%)</Label>
                <div className="flex items-center gap-2">
                  <Input 
                    required type="number" min={1} max={80} 
                    className="bg-white"
                    value={formData.cashbackPercent} 
                    onChange={e => setFormData({...formData, cashbackPercent: e.target.value})} 
                  />
                  <span className="font-bold text-orange-700 w-24">
                    {formData.originalPrice ? formatCurrency((Number(formData.originalPrice) * Number(formData.cashbackPercent)) / 100) : "0đ"}/đơn
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-orange-900">Ngân sách tối đa (VND)</Label>
                <Input required type="number" min={100000} className="bg-white" value={formData.budget} onChange={e => setFormData({...formData, budget: e.target.value})} />
              </div>
            </div>
          </div>
          
          <DialogFooter>
            <Button type="submit" disabled={createMutation.isPending}>Tạo chiến dịch</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
