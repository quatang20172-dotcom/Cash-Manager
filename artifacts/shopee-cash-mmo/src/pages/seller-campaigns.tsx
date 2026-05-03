import { useState } from "react";
import {
  useListSellerCampaigns,
  useCreateCampaign,
  useUpdateCampaign,
  useDeleteCampaign,
  getListSellerCampaignsQueryKey,
} from "@workspace/api-client-react";
import { formatCurrency, formatPercent } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  MoreVertical,
  Play,
  Pause,
  Trash2,
  ExternalLink,
  Calendar,
  Clock,
  Megaphone,
  Pencil,
} from "lucide-react";

type CampaignStatus = "active" | "scheduled" | "paused" | "ended" | "draft";

interface Campaign {
  id: number;
  sellerId: number;
  productTitle: string;
  productImageUrl?: string | null;
  productUrl: string;
  category: string;
  originalPrice: number;
  cashbackPercent: number;
  budget: number;
  spent: number;
  totalOrders: number;
  status: CampaignStatus;
  startDate?: Date | string | null;
  endDate?: Date | string | null;
  createdAt: Date | string;
}

function StatusBadge({ status }: { status: CampaignStatus | string }) {
  if (status === "active")    return <Badge className="bg-green-500 hover:bg-green-600 text-white text-[11px]">✅ Đang chạy</Badge>;
  if (status === "scheduled") return <Badge className="bg-blue-500 hover:bg-blue-600 text-white text-[11px]">⏰ Đã lên lịch</Badge>;
  if (status === "paused")    return <Badge variant="secondary" className="text-[11px]">⏸ Tạm dừng</Badge>;
  if (status === "ended")     return <Badge variant="outline" className="text-[11px] text-gray-500">🔴 Đã kết thúc</Badge>;
  if (status === "draft")     return <Badge variant="outline" className="text-[11px] text-gray-400">📝 Nháp</Badge>;
  return <Badge className="text-[11px]">{status}</Badge>;
}

function CountdownBadge({ endDate }: { endDate?: Date | string | null }) {
  if (!endDate) return null;
  const end = new Date(endDate);
  const now = new Date();
  const diff = end.getTime() - now.getTime();
  if (diff <= 0) return null;
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const label = days > 0 ? `Còn ${days}n ${hours}h` : `Còn ${hours}h`;
  return (
    <span className="flex items-center gap-1 text-[11px] text-orange-500 font-semibold">
      <Clock className="w-3 h-3" /> {label}
    </span>
  );
}

function toDatetimeLocal(d?: Date | string | null): string {
  if (!d) return "";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "";
  return dt.toISOString().slice(0, 16);
}

export default function SellerCampaigns() {
  const { data: campaigns, isLoading } = useListSellerCampaigns();

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-10">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold mb-2">Quản lý Chiến dịch</h1>
          <p className="text-muted-foreground">
            Tạo deal hoàn tiền để thu hút người mua từ SCM. Lên lịch trước để chạy đúng thời điểm.
          </p>
        </div>
        <CreateCampaignDialog />
      </div>

      {/* Status legend */}
      <div className="flex gap-2 flex-wrap">
        {(["active", "scheduled", "paused", "ended"] as CampaignStatus[]).map(s => (
          <StatusBadge key={s} status={s} />
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><Loader size="lg" /></div>
      ) : campaigns?.length === 0 ? (
        <Card className="border-dashed shadow-none">
          <CardContent className="py-20 text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Megaphone className="w-8 h-8 text-orange-400" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Chưa có chiến dịch nào</h3>
            <p className="text-muted-foreground mb-6">
              Tạo chiến dịch hoàn tiền đầu tiên để tăng doanh số. Có thể lên lịch trước.
            </p>
            <CreateCampaignDialog />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {(campaigns as Campaign[]).map(campaign => (
            <CampaignCard key={campaign.id} campaign={campaign} />
          ))}
        </div>
      )}
    </div>
  );
}

function CampaignCard({ campaign }: { campaign: Campaign }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);

  const updateMutation = useUpdateCampaign({
    mutation: {
      onSuccess: () => {
        toast({ title: "Cập nhật thành công" });
        queryClient.invalidateQueries({ queryKey: getListSellerCampaignsQueryKey() });
      },
    },
  });

  const deleteMutation = useDeleteCampaign({
    mutation: {
      onSuccess: () => {
        toast({ title: "Đã xóa chiến dịch" });
        queryClient.invalidateQueries({ queryKey: getListSellerCampaignsQueryKey() });
      },
    },
  });

  const budgetPct = Math.min(100, campaign.budget > 0 ? (campaign.spent / campaign.budget) * 100 : 0);
  const canToggle = campaign.status !== "ended";

  return (
    <>
      <Card className="overflow-hidden flex flex-col">
        <div className="h-32 bg-muted relative border-b overflow-hidden">
          {campaign.productImageUrl ? (
            <img src={campaign.productImageUrl} alt={campaign.productTitle} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center font-bold text-muted-foreground">SCM Deal</div>
          )}
          <div className="absolute top-2 right-2"><StatusBadge status={campaign.status} /></div>
          <div className="absolute bottom-2 left-2 bg-primary text-primary-foreground font-bold px-2 py-1 rounded text-xs shadow-sm">
            Hoàn {formatPercent(campaign.cashbackPercent)}
          </div>
        </div>

        <CardContent className="p-4 flex-1 flex flex-col">
          <h3 className="font-semibold line-clamp-2 mb-1" title={campaign.productTitle}>{campaign.productTitle}</h3>
          <p className="text-sm font-bold text-foreground mb-3">{formatCurrency(campaign.originalPrice)}</p>

          {(campaign.startDate || campaign.endDate) && (
            <div className="flex gap-3 text-xs text-gray-500 mb-3 bg-gray-50 rounded-lg px-3 py-2 flex-wrap">
              {campaign.startDate && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Bắt đầu: {new Date(campaign.startDate).toLocaleDateString("vi-VN")}
                </span>
              )}
              {campaign.endDate && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Kết thúc: {new Date(campaign.endDate).toLocaleDateString("vi-VN")}
                </span>
              )}
            </div>
          )}

          <div className="mt-auto space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Ngân sách:</span>
              <span className="font-medium">{formatCurrency(campaign.budget)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Đã chi:</span>
              <span className="font-medium text-orange-600">{formatCurrency(campaign.spent)}</span>
            </div>
            <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
              <div className="bg-orange-500 h-1.5 rounded-full transition-all" style={{ width: `${budgetPct}%` }} />
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{campaign.totalOrders} đơn</span>
              <span className="flex items-center gap-2">
                <CountdownBadge endDate={campaign.endDate} />
                Còn: {formatCurrency(campaign.budget - campaign.spent)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 mt-4 pt-4 border-t">
            <Button variant="outline" size="sm" className="flex-1" asChild>
              <a href={campaign.productUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="w-3 h-3 mr-2" /> Xem sản phẩm
              </a>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setEditOpen(true)} className="flex items-center gap-2 cursor-pointer">
                  <Pencil className="w-4 h-4" /> Chỉnh sửa lịch
                </DropdownMenuItem>
                {canToggle && (
                  campaign.status === "active" || campaign.status === "scheduled" ? (
                    <DropdownMenuItem
                      onClick={() => updateMutation.mutate({ id: campaign.id, data: { status: "paused" } })}
                      className="cursor-pointer"
                    >
                      <Pause className="w-4 h-4 mr-2" /> Tạm dừng
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      onClick={() => updateMutation.mutate({ id: campaign.id, data: { status: "active" } })}
                      className="cursor-pointer"
                    >
                      <Play className="w-4 h-4 mr-2 text-green-600" /> Tiếp tục
                    </DropdownMenuItem>
                  )
                )}
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive cursor-pointer"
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

      <EditCampaignDialog campaign={campaign} open={editOpen} onOpenChange={setEditOpen} />
    </>
  );
}

function EditCampaignDialog({ campaign, open, onOpenChange }: { campaign: Campaign; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [startDate, setStartDate] = useState(toDatetimeLocal(campaign.startDate));
  const [endDate, setEndDate] = useState(toDatetimeLocal(campaign.endDate));
  const [budget, setBudget] = useState(String(campaign.budget));
  const [cashbackPercent, setCashbackPercent] = useState(String(campaign.cashbackPercent));

  const updateMutation = useUpdateCampaign({
    mutation: {
      onSuccess: () => {
        toast({ title: "Đã cập nhật chiến dịch" });
        queryClient.invalidateQueries({ queryKey: getListSellerCampaignsQueryKey() });
        onOpenChange(false);
      },
      onError: (err: Error) => toast({ title: "Lỗi", description: err.message, variant: "destructive" }),
    },
  });

  const isScheduled = startDate && new Date(startDate) > new Date();

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Always include startDate/endDate so clearing the field sends null to the server
    const data: {
      budget: number;
      cashbackPercent: number;
      startDate: string | null;
      endDate: string | null;
    } = {
      budget: Number(budget),
      cashbackPercent: Number(cashbackPercent),
      startDate: startDate ? new Date(startDate).toISOString() : null,
      endDate: endDate ? new Date(endDate).toISOString() : null,
    };
    updateMutation.mutate({ id: campaign.id, data });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa chiến dịch</DialogTitle>
        </DialogHeader>
        {/* noValidate: datetime-local fields are optional; empty = null (sent to server to clear) */}
        <form onSubmit={onSubmit} noValidate className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Tỷ lệ hoàn (%)</Label>
              <Input type="number" min={1} max={80} value={cashbackPercent}
                onChange={e => setCashbackPercent(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Ngân sách (VND)</Label>
              <Input type="number" min={100000} value={budget}
                onChange={e => setBudget(e.target.value)} required />
            </div>
          </div>

          <div className="p-4 border rounded-lg bg-blue-50 border-blue-200 space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <h4 className="font-semibold text-blue-900 text-sm">Lịch chạy</h4>
              <span className="text-xs text-blue-500">(xoá trắng để bỏ lịch)</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-blue-900 text-xs">Ngày bắt đầu</Label>
                <Input type="datetime-local" className="bg-white text-sm" value={startDate}
                  onChange={e => setStartDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label className="text-blue-900 text-xs">Ngày kết thúc</Label>
                <Input type="datetime-local" className="bg-white text-sm" value={endDate}
                  onChange={e => setEndDate(e.target.value)} min={startDate || undefined} />
              </div>
            </div>
            {isScheduled && (
              <p className="text-xs text-blue-700 font-semibold flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Sẽ chuyển sang "Đang chạy" lúc {new Date(startDate).toLocaleString("vi-VN")}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>Hủy</Button>
            <Button type="submit" disabled={updateMutation.isPending}>Lưu thay đổi</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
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
    budget: "1000000",
    startDate: "",
    endDate: "",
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
          category: "Thời trang", originalPrice: "", cashbackPercent: "10",
          budget: "1000000", startDate: "", endDate: "",
        });
      },
      onError: (err: Error) => toast({ title: "Lỗi", description: err.message, variant: "destructive" }),
    },
  });

  const isScheduled = formData.startDate && new Date(formData.startDate) > new Date();

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data: {
      productTitle: string;
      productUrl: string;
      productImageUrl?: string;
      category: string;
      originalPrice: number;
      cashbackPercent: number;
      budget: number;
      startDate?: string;
      endDate?: string;
    } = {
      productTitle: formData.productTitle,
      productUrl: formData.productUrl,
      productImageUrl: formData.productImageUrl || undefined,
      category: formData.category,
      originalPrice: Number(formData.originalPrice),
      cashbackPercent: Number(formData.cashbackPercent),
      budget: Number(formData.budget),
    };
    if (formData.startDate) data.startDate = new Date(formData.startDate).toISOString();
    if (formData.endDate)   data.endDate   = new Date(formData.endDate).toISOString();
    createMutation.mutate({ data });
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
            <Label>Tên sản phẩm *</Label>
            <Input required value={formData.productTitle}
              onChange={e => setFormData({ ...formData, productTitle: e.target.value })}
              placeholder="VD: Áo thun nam basic" />
          </div>
          <div className="space-y-2">
            <Label>Link sản phẩm *</Label>
            <Input required type="url" value={formData.productUrl}
              onChange={e => setFormData({ ...formData, productUrl: e.target.value })}
              placeholder="https://shopee.vn/..." />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Giá bán (VND) *</Label>
              <Input required type="number" min={1000} value={formData.originalPrice}
                onChange={e => setFormData({ ...formData, originalPrice: e.target.value })}
                placeholder="250000" />
            </div>
            <div className="space-y-2">
              <Label>Danh mục *</Label>
              <Input required value={formData.category}
                onChange={e => setFormData({ ...formData, category: e.target.value })} />
            </div>
          </div>

          <div className="p-4 border rounded-lg bg-orange-50 border-orange-200 space-y-4">
            <h4 className="font-semibold text-orange-900">Thiết lập hoàn tiền</h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-orange-900">Tỷ lệ hoàn (%)</Label>
                <div className="flex items-center gap-2">
                  <Input required type="number" min={1} max={80} className="bg-white"
                    value={formData.cashbackPercent}
                    onChange={e => setFormData({ ...formData, cashbackPercent: e.target.value })} />
                  <span className="font-bold text-orange-700 text-xs whitespace-nowrap">
                    {formData.originalPrice
                      ? formatCurrency((Number(formData.originalPrice) * Number(formData.cashbackPercent)) / 100)
                      : "0đ"}/đơn
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-orange-900">Ngân sách (VND)</Label>
                <Input required type="number" min={100000} className="bg-white" value={formData.budget}
                  onChange={e => setFormData({ ...formData, budget: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="p-4 border rounded-lg bg-blue-50 border-blue-200 space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <h4 className="font-semibold text-blue-900">
                Lịch chạy chiến dịch <span className="text-xs font-normal text-blue-500">(tuỳ chọn)</span>
              </h4>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-blue-900 text-xs">Ngày bắt đầu</Label>
                <Input type="datetime-local" className="bg-white text-sm" value={formData.startDate}
                  onChange={e => setFormData({ ...formData, startDate: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label className="text-blue-900 text-xs">Ngày kết thúc</Label>
                <Input type="datetime-local" className="bg-white text-sm" value={formData.endDate}
                  onChange={e => setFormData({ ...formData, endDate: e.target.value })}
                  min={formData.startDate || undefined} />
              </div>
            </div>
            {isScheduled ? (
              <p className="text-xs text-blue-700 font-semibold flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Chiến dịch sẽ ở trạng thái "Đã lên lịch" cho đến {new Date(formData.startDate).toLocaleString("vi-VN")}
              </p>
            ) : (
              <p className="text-xs text-blue-600">
                Nếu không chọn, chiến dịch sẽ bắt đầu chạy ngay khi tạo
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="submit" disabled={createMutation.isPending}>
              {isScheduled ? "⏰ Lên lịch chiến dịch" : "🚀 Tạo & chạy ngay"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
