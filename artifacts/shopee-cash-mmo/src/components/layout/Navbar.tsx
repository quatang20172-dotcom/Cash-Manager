import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Wallet, LogOut, LayoutDashboard, Megaphone, User, Link2, ShoppingCart, Tag, ShoppingBag, Trophy, BookOpen, Wrench, GraduationCap, Heart, Headphones, BarChart2, Banknote, Bell, Store, Gift, Shield, Pencil, Search, Video, Lightbulb, BookMarked, ChevronDown, FileText, DollarSign, TrendingUp, Sparkles, Image as ImageIcon, LifeBuoy, Target, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function ShopeeIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="24" height="24" rx="5" fill="#EE4D2D"/>
      <path d="M12 4C9.8 4 8 5.8 8 8H6.5C6.2 8 6 8.2 6 8.5L5.5 18C5.5 18.3 5.7 18.5 6 18.5H18C18.3 18.5 18.5 18.3 18.5 18L18 8.5C18 8.2 17.8 8 17.5 8H16C16 5.8 14.2 4 12 4ZM12 5.5C13.4 5.5 14.5 6.6 14.5 8H9.5C9.5 6.6 10.6 5.5 12 5.5ZM12 11C11 11 10.5 11.7 10.5 12.5C10.5 13.3 11 14 12 14C13 14 13.5 13.3 13.5 12.5C13.5 11.7 13 11 12 11Z" fill="white"/>
    </svg>
  );
}
function LazadaIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="24" height="24" rx="5" fill="#0F146D"/>
      <text x="12" y="16" textAnchor="middle" fill="white" fontSize="8" fontWeight="bold">Lzd</text>
    </svg>
  );
}
function TikTokIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="24" height="24" rx="5" fill="#010101"/>
      <path d="M16.5 9.2C15.8 9.2 15.2 8.9 14.8 8.4V13C14.8 14.9 13.2 16.5 11.3 16.5C9.4 16.5 7.8 14.9 7.8 13C7.8 11.1 9.4 9.5 11.3 9.5C11.5 9.5 11.6 9.5 11.8 9.6V11.3C11.6 11.3 11.5 11.2 11.3 11.2C10.4 11.2 9.7 11.9 9.7 12.8C9.7 13.7 10.4 14.4 11.3 14.4C12.2 14.4 12.9 13.7 12.9 12.8V7H14.8C14.8 8.2 15.5 9.2 16.5 9.2Z" fill="white"/>
    </svg>
  );
}

export function Navbar() {
  const { user, logout, isAuthenticated } = useAuth();
  const [location] = useLocation();

  const isSeller = user?.role === "seller";
  const isAccountant = user?.role === "accountant";

  const [levelBadge, setLevelBadge] = useState<{ emoji: string; level: number; coins: number } | null>(null);

  useEffect(() => {
    if (!isAuthenticated) { setLevelBadge(null); return; }
    const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
    const t = localStorage.getItem("token");
    fetch(`${BASE}/api/gamification/status`, { headers: t ? { Authorization: `Bearer ${t}` } : {} })
      .then(r => r.ok ? r.json() : null)
      .then(d => d && setLevelBadge({ emoji: d.levelEmoji, level: d.level, coins: d.coins }))
      .catch(() => {});
  }, [isAuthenticated]);

  const shopperLinks = [
    { href: "/products", label: "Sản phẩm", icon: ShoppingBag },
    { href: "/affiliate", label: "Hoàn tiền", icon: Link2 },
    { href: "/coupons", label: "Mã giảm giá", icon: Tag },
    { href: "/rewards", label: "Đổi thưởng XP", icon: Gift },
    { href: "/blog", label: "Blog", icon: BookOpen },
    { href: "/huong-dan", label: "Hướng dẫn", icon: GraduationCap },
    { href: "/wallet", label: "Ví tiền", icon: Wallet },
  ];

  const guestLinks = [
    { href: "/products", label: "Sản phẩm", icon: ShoppingBag },
    { href: "/affiliate", label: "Hoàn tiền", icon: Link2 },
    { href: "/coupons", label: "Mã giảm giá", icon: Tag },
    { href: "/blog", label: "Blog", icon: BookOpen },
    { href: "/huong-dan", label: "Hướng dẫn", icon: GraduationCap },
    { href: "/ho-tro", label: "Hỗ trợ", icon: Headphones },
  ];

  type NavLink = { href: string; label: string; icon: React.ElementType };
  type NavGroup = { group: string; icon: React.ElementType; items: NavLink[] };
  type NavItem = NavLink | NavGroup;

  const sellerLinks: NavItem[] = [
    { href: "/seller", label: "Tổng quan", icon: LayoutDashboard },
    { href: "/seller/links", label: "Hoàn tiền", icon: Link2 },
    { href: "/seller/price-watch", label: "Săn deal", icon: Target },
    { href: "/seller/group-buy", label: "Mua chung", icon: Users },
    { href: "/seller/analytics", label: "Phân tích", icon: BarChart2 },
    { href: "/seller/campaigns", label: "Chiến dịch", icon: Megaphone },
    { href: "/seller/orders", label: "Đơn hàng", icon: ShoppingBag },
    { href: "/seller/withdrawals", label: "Rút tiền", icon: Banknote },
    {
      group: "Hỗ trợ",
      icon: LifeBuoy,
      items: [
        { href: "/seller/ai-content", label: "AI viết nội dung", icon: Sparkles },
        { href: "/seller/ai-image", label: "AI tạo ảnh", icon: ImageIcon },
        { href: "/seller/pricing", label: "Định giá", icon: DollarSign },
        { href: "/seller/growth", label: "Tăng trưởng", icon: TrendingUp },
        { href: "/seller/content", label: "Caption & Mô tả", icon: Pencil },
        { href: "/seller/seo", label: "SEO", icon: Search },
        { href: "/seller/video-script", label: "Kịch bản Video", icon: Video },
        { href: "/seller/content-ideas", label: "Ý tưởng", icon: Lightbulb },
        { href: "/seller/knowledge", label: "Kiến thức", icon: BookMarked },
        { href: "/seller/tools", label: "Công cụ", icon: Wrench },
      ],
    },
    { href: "/rewards", label: "Đổi thưởng XP", icon: Gift },
  ];

  const accountantLinks: NavItem[] = [
    { href: "/accounting", label: "Kế toán & Báo cáo", icon: BarChart2 },
    { href: "/account/security", label: "Bảo mật", icon: Shield },
  ];
  const links: NavItem[] = isAccountant ? accountantLinks : isSeller ? sellerLinks : isAuthenticated ? shopperLinks : guestLinks;

  const isActive = (href: string) => {
    if (href === "/") return location === "/";
    return location.startsWith(href);
  };

  const isGroupActive = (items: NavLink[]) => items.some(i => isActive(i.href));

  return (
    <nav className="sticky top-0 z-50 w-full border-b bg-white shadow-sm">
      <div className="container mx-auto px-4 h-14 flex items-center justify-between gap-2">
        {/* Logo */}
        <Link href="/" aria-label="ShopCash — về trang chủ" className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center shadow-sm">
            <span className="text-white font-black text-base">S</span>
          </div>
          <span className="font-bold text-lg tracking-tight text-gray-900 hidden sm:inline-block">
            Shop<span className="text-orange-500">Cash</span>
          </span>
        </Link>

        {/* Center nav tabs */}
        <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
          {links.map((item) => {
            if ("group" in item) {
              const groupActive = isGroupActive(item.items);
              return (
                <DropdownMenu key={item.group}>
                  <DropdownMenuTrigger asChild>
                    <button
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap outline-none ${
                        groupActive
                          ? "bg-orange-50 text-orange-600 font-semibold"
                          : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                      }`}
                    >
                      <item.icon className={`h-4 w-4 shrink-0 ${groupActive ? "text-orange-500" : ""}`} />
                      <span className="hidden md:inline">{item.group}</span>
                      <ChevronDown className="h-3 w-3 hidden md:inline opacity-60" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-48">
                    {item.items.map((sub) => {
                      const active = isActive(sub.href);
                      return (
                        <DropdownMenuItem key={sub.href} asChild>
                          <Link
                            href={sub.href}
                            className={`flex items-center gap-2 cursor-pointer ${active ? "text-orange-600 font-semibold" : ""}`}
                          >
                            <sub.icon className={`h-4 w-4 shrink-0 ${active ? "text-orange-500" : "text-gray-400"}`} />
                            {sub.label}
                          </Link>
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            }
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                  active
                    ? "bg-orange-50 text-orange-600 font-semibold"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                }`}
              >
                <item.icon className={`h-4 w-4 shrink-0 ${active ? "text-orange-500" : ""}`} />
                <span className="hidden md:inline">{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Right: auth */}
        <div className="flex items-center gap-2 shrink-0">
          {!isAuthenticated ? (
            <Button asChild size="sm" className="min-h-10 gap-1.5 bg-orange-500 px-3 text-sm hover:bg-orange-600">
              <Link href="/login" aria-label="Tài khoản: đăng nhập hoặc đăng ký">
                <User className="size-4" aria-hidden="true" />
                Tài khoản
              </Link>
            </Button>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-9 w-9 rounded-full p-0">
                  <Avatar className="h-9 w-9 border-2 border-orange-100">
                    <AvatarImage src={user?.avatarUrl} alt={user?.name} />
                    <AvatarFallback className="bg-orange-50 text-orange-600 font-bold text-sm">
                      {user?.name?.charAt(0).toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                  {levelBadge && (
                    <span className="absolute -bottom-1 -right-1 bg-orange-500 text-white text-[9px] font-black rounded-full px-1 leading-4 shadow-sm">
                      {levelBadge.emoji}{levelBadge.level}
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-0.5">
                    <p className="text-sm font-semibold">{user?.name}</p>
                    <p className="text-xs text-muted-foreground">{user?.email}</p>
                    {levelBadge && (
                      <p className="text-xs text-orange-500 font-semibold mt-0.5">
                        {levelBadge.emoji} Level {levelBadge.level} · 🪙 {levelBadge.coins.toLocaleString()} xu
                      </p>
                    )}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {isAccountant ? (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/accounting" className="w-full cursor-pointer flex items-center">
                        <BarChart2 className="mr-2 h-4 w-4" />
                        <span>Kế toán & Báo cáo</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/account/security" className="w-full cursor-pointer flex items-center">
                        <Shield className="mr-2 h-4 w-4" />
                        <span>Bảo mật & 2FA</span>
                      </Link>
                    </DropdownMenuItem>
                  </>
                ) : isSeller ? (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/seller" className="w-full cursor-pointer flex items-center">
                        <LayoutDashboard className="mr-2 h-4 w-4" />
                        <span>Dashboard</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href={`/shop/${user?.referralCode || ""}`} className="w-full cursor-pointer flex items-center">
                        <Store className="mr-2 h-4 w-4 text-orange-500" />
                        <span>Trang shop của tôi</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/gamification" className="w-full cursor-pointer flex items-center">
                        <Trophy className="mr-2 h-4 w-4 text-yellow-500" />
                        <span>Nhiệm vụ & Phần thưởng</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/seller/notifications" className="w-full cursor-pointer flex items-center">
                        <Bell className="mr-2 h-4 w-4 text-blue-500" />
                        <span>Thông báo</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/seller/withdrawals" className="w-full cursor-pointer flex items-center">
                        <Wallet className="mr-2 h-4 w-4" />
                        <span>Ví & Rút tiền</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/price-watch" className="w-full cursor-pointer flex items-center">
                        <Target className="mr-2 h-4 w-4 text-orange-500" />
                        <span>Săn deal hộ</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/group-buy" className="w-full cursor-pointer flex items-center">
                        <Users className="mr-2 h-4 w-4 text-orange-500" />
                        <span>Mua chung</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/account/security" className="w-full cursor-pointer flex items-center">
                        <Shield className="mr-2 h-4 w-4 text-orange-500" />
                        <span>Bảo mật & 2FA</span>
                      </Link>
                    </DropdownMenuItem>
                  </>
                ) : (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/wishlist" className="w-full cursor-pointer flex items-center">
                        <Heart className="mr-2 h-4 w-4 text-red-400" />
                        <span>Sản phẩm yêu thích</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/price-watch" className="w-full cursor-pointer flex items-center">
                        <Target className="mr-2 h-4 w-4 text-orange-500" />
                        <span>Săn deal hộ</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/group-buy" className="w-full cursor-pointer flex items-center">
                        <Users className="mr-2 h-4 w-4 text-orange-500" />
                        <span>Mua chung</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/gamification" className="w-full cursor-pointer flex items-center">
                        <Trophy className="mr-2 h-4 w-4 text-yellow-500" />
                        <span>Nhiệm vụ & Phần thưởng</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/orders" className="w-full cursor-pointer flex items-center">
                        <ShoppingCart className="mr-2 h-4 w-4" />
                        <span>Đơn hàng</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/wallet" className="w-full cursor-pointer flex items-center">
                        <Wallet className="mr-2 h-4 w-4" />
                        <span>Ví tiền</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/profile" className="w-full cursor-pointer flex items-center">
                        <User className="mr-2 h-4 w-4" />
                        <span>Tài khoản</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/account/security" className="w-full cursor-pointer flex items-center">
                        <Shield className="mr-2 h-4 w-4 text-orange-500" />
                        <span>Bảo mật & 2FA</span>
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                {/* Platform indicators */}
                <div className="px-2 py-1.5">
                  <p className="text-[10px] text-gray-400 mb-1.5 font-medium">Sàn hỗ trợ</p>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <ShopeeIcon size={14} />
                      <span className="text-[10px] text-gray-500">12%</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <LazadaIcon size={14} />
                      <span className="text-[10px] text-gray-500">10%</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <TikTokIcon size={14} />
                      <span className="text-[10px] text-gray-500">9%</span>
                    </div>
                  </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-red-600 focus:text-red-600 cursor-pointer">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Đăng xuất</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </nav>
  );
}
