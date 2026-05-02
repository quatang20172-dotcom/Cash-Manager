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
import { Wallet, ShoppingBag, LogOut, LayoutDashboard, Megaphone, User, Link2, ShoppingCart } from "lucide-react";

export function Navbar() {
  const { user, logout, isAuthenticated } = useAuth();
  const [location] = useLocation();

  const isSeller = user?.role === "seller";

  // Shopper: 3 main tabs only (A+C direction)
  const shopperLinks = [
    { href: "/", label: "Khám phá", icon: ShoppingBag },
    { href: "/affiliate", label: "Tạo link", icon: Link2 },
    { href: "/wallet", label: "Ví", icon: Wallet },
  ];

  const sellerLinks = [
    { href: "/seller", label: "Tổng quan", icon: LayoutDashboard },
    { href: "/seller/campaigns", label: "Chiến dịch", icon: Megaphone },
    { href: "/seller/orders", label: "Đơn hàng", icon: ShoppingBag },
  ];

  const links = isSeller ? sellerLinks : shopperLinks;

  return (
    <nav className="sticky top-0 z-50 w-full border-b bg-white shadow-sm">
      <div className="container mx-auto px-4 h-14 flex items-center justify-between">
        {/* Logo */}
        <Link href={isSeller ? "/seller" : "/"} className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center shadow-sm">
            <span className="text-white font-black text-base">S</span>
          </div>
          <span className="font-bold text-lg tracking-tight text-gray-900 hidden sm:inline-block">
            ShopeeCash<span className="text-orange-500">MMO</span>
          </span>
        </Link>

        {/* Center nav tabs */}
        <div className="flex items-center gap-1">
          {isAuthenticated ? (
            links.map((link) => {
              const isActive = location === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? "bg-orange-50 text-orange-600 font-semibold"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  }`}
                >
                  <link.icon className={`h-4 w-4 ${isActive ? "text-orange-500" : ""}`} />
                  <span className="hidden sm:inline">{link.label}</span>
                </Link>
              );
            })
          ) : (
            /* Guest: show Khám phá + Tạo link */
            <>
              {[
                { href: "/", label: "Khám phá", icon: ShoppingBag },
                { href: "/affiliate", label: "Tạo link", icon: Link2 },
              ].map((link) => {
                const isActive = location === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                      isActive
                        ? "bg-orange-50 text-orange-600 font-semibold"
                        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                    }`}
                  >
                    <link.icon className={`h-4 w-4 ${isActive ? "text-orange-500" : ""}`} />
                    <span className="hidden sm:inline">{link.label}</span>
                  </Link>
                );
              })}
            </>
          )}
        </div>

        {/* Right: auth */}
        <div className="flex items-center gap-2 shrink-0">
          {!isAuthenticated ? (
            <div className="flex items-center gap-2">
              <Link href="/login">
                <Button variant="ghost" size="sm">Đăng nhập</Button>
              </Link>
              <Link href="/register">
                <Button size="sm" className="bg-orange-500 hover:bg-orange-600">Đăng ký</Button>
              </Link>
            </div>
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
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-0.5">
                    <p className="text-sm font-semibold">{user?.name}</p>
                    <p className="text-xs text-muted-foreground">{user?.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {!isSeller && (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/orders" className="w-full cursor-pointer flex items-center">
                        <ShoppingCart className="mr-2 h-4 w-4" />
                        <span>Đơn hàng</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/profile" className="w-full cursor-pointer flex items-center">
                        <User className="mr-2 h-4 w-4" />
                        <span>Tài khoản</span>
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}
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
