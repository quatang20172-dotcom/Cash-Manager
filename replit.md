# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + wouter + TanStack Query + shadcn/ui

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Project: ShopCash (formerly ShopeeCash MMO)

A cashback platform connecting Vietnamese shoppers and sellers on Shopee.
Use **ShopCash** as the user-facing brand, without the MMO suffix. Existing technical package names, identifiers, and routes remain unchanged.

### Artifacts
- `artifacts/api-server` — Express API server on port 8080, routed via `/api`
- `artifacts/shopee-cash-mmo` — React + Vite frontend on port 20230, routed via `/`

### Test Accounts
- **Admin**: `nguyen.van.a@gmail.com` / `password123` (id=1, role=admin)
- **Shopper**: `tran.thi.b@gmail.com` / `password123`
- **Seller**: `shopquality@gmail.com` / `password123`
- **Seller**: `fashionhouse@gmail.com` / `password123`
- **Seller**: `techgadgets@gmail.com` / `password123`

### DB Schema (lib/db/src/schema/)
- `users` — shoppers, sellers, admins with referral codes
- `wallets` — per-user wallet with balance/pending/confirmed/withdrawn
- `deals` — products with cashback % from seller campaigns
- `orders` — shopper orders tied to deals, cashback tracking
- `transactions` — ledger entries (cashback/withdrawal/referral/bonus)
- `withdrawals` — withdrawal requests to MMO accounts (momo/zalopay/bank/shopeepay)
- `campaigns` — seller cashback campaigns with budget tracking
- `seller_funds` — seller available fund balance
- `affiliate_links` — user-created affiliate tracking links with click counting
- `otp_sessions` — legacy undelivered OTP records; no longer accepted for login or wallet access
- `platform_settings` — key/value config store (commission rates, API keys, notification settings)
- `commission_tiers` — per-platform SHARE-BASED commission split. Columns `system_percent / ref_l1_percent / ref_l2_percent / end_user_percent` are % SHARES of whatever commission a sale earns from the platform (must sum to 100, enforced by DB CHECK `commission_tiers_sum_chk`). `total_percent` is an informational reference rate (e.g. Shopee ~12%) used only for UI preview. Default seed: 70/15/10/5 for endUser/system/L1/L2 across all platforms. Admin UI at `/admin/settings` is a table editor with live preview showing effective % per tier given the reference rate. Endpoints: `GET/PUT /api/admin/commission-tiers`, `GET /api/admin/commission-tiers/preview?platform=&commissionPercent=&orderAmount=` returns the per-tier VND/% distribution for a given commission rate and order amount.
- `user_gamification` — XP, level, coins, streak, spin tickets per user
- `mission_templates` — daily mission definitions (category, target, XP/coin reward, optional `cta_url`/`cta_label`/`instructions`/`icon_emoji` for promo-style missions; `targetRole` enum `all/shopper/seller` controls who gets assigned)
- `user_daily_missions` — per-user daily mission instances with progress tracking
- `spin_results` — history of lucky wheel spins per user
- `reward_items` — XP shop items (name, description, xpCost, type enum `voucher/ticket/badge/subscription`, value, stock, isActive)
- `reward_redemptions` — user redemption records (userId, itemId, xpSpent, status enum `pending/fulfilled/cancelled`, redeemedAt)
- `user_2fa_sessions` — TOTP 2FA session tokens for regular users (10-min TTL, prefix `u2fa_`)
- `blog_categories` — blog category definitions with color labels
- `blog_posts` — blog posts with title, slug, content (markdown), excerpt, cover image, status (draft/published/archived), author, category, view count

### API Routes (artifacts/api-server/src/routes/)
- `/api/auth/*` — register, login, logout, me
- `/api/deals/*` — list, trending, categories, detail
- `/api/orders/*` — list, create, detail (auth required)
- `/api/wallet` — wallet summary (auth required)
- `/api/transactions` — transaction history (auth required)
- `/api/withdrawals/*` — list, create withdrawal (auth required)
- `/api/seller/*` — dashboard, campaigns CRUD, funds, orders (seller auth)
- `/api/affiliate/*` — preview Shopee URL, create link, list links, redirect tracker
- `/api/otp/*` — disabled legacy request/verify endpoints (503); use configured Firebase phone login instead
- `/api/admin/*` — admin-only: dashboard stats, users CRUD, withdrawals approval, orders/links, platform settings (requires role=admin)
- `/api/activity/*` — fake activity notifications (GET feed, admin CRUD)
- `/api/gamification/*` — status, checkin, missions (filtered by targetRole), mission claim, spin wheel, leaderboard, admin mission CRUD; `GET /rewards`, `POST /rewards/:id/redeem` (requireUser2fa gate for xpCost ≥ 1000), `GET /redemptions`; admin: `GET/POST/PATCH/DELETE /admin/rewards`, `GET /admin/redemptions`
- `/api/user/security/*` — user TOTP 2FA: `GET /status`, `POST /2fa/setup` (returns QR + secret), `POST /2fa/enable`, `POST /2fa/verify` (issues `u2fa_` session token), `POST /2fa/disable`
- `/api/blog/posts` — list published posts (paginated, category filter)
- `/api/blog/posts/:slug` — get single published post (increments view count)
- `/api/blog/categories` — list categories
- `/api/blog/admin/*` — admin CRUD for posts and categories (admin only)

### Frontend Pages (artifacts/shopee-cash-mmo/src/pages/)
- `/login`, `/register` — auth pages
- `/` — shopper home with hot deals, categories, search
- `/deals/:id` — deal detail + redirect to Shopee
- `/affiliate` — paste Shopee URL → get product preview + cashback estimate + generate tracking link
- `/orders` — order history with cashback status
- `/wallet` — SCM wallet balance + withdrawal form + transaction history
- `/profile` — user profile + referral code
- `/seller` — seller dashboard with charts
- `/seller/campaigns` — campaign management
- `/seller/orders` — orders from campaigns
- `/seller/links` — seller affiliate links: create link to own product → earn commission per sale (paste URL → auto-detect platform → no manual % input)
- `/seller/analytics` — link performance: clicks, orders, GMV, hoa hồng nhận được, top links, platform breakdown
- `/seller/withdrawals` — seller withdrawal requests (atomic balance check + transaction record)
- `/seller/notifications` — seller notification inbox
- `/shop/:referralCode` — public shop page showcasing seller's affiliate products
- `/admin` — admin dashboard (KPI stats, revenue chart, recent activity)
- `/admin/users` — user management with search, role filter, role edit modal
- `/admin/withdrawals` — withdrawal approval/rejection with balance refund on reject
- `/admin/orders` — orders table + affiliate links table (tab-based)
- `/admin/settings` — platform settings grouped by category (commission/payment/affiliate/notification/general)
- `/admin/activity` — manage fake activity notification templates
- `/admin/gamification` — manage mission templates (CRUD, toggle active, set rewards, targetRole badge + dropdown filter: Tất cả / Shopper / Seller)
- `/admin/rewards` — XP reward shop admin: item CRUD table + "Lịch sử đổi" tab for all redemptions
- `/rewards` — user XP shop: browse reward items (filter by type), redeem with XP, view redemption history; 2FA prompt auto-triggers for items costing ≥ 1000 XP
- `/account/security` — user TOTP 2FA settings: enable/disable 2FA, QR setup wizard, session token management
- `/gamification` — user gamification dashboard: level/XP card, check-in calendar, daily missions, lucky spin wheel, leaderboard
- `/blog` — public blog listing (featured post hero, category filter tabs, grid cards, search)
- `/blog/:slug` — blog post detail with full markdown rendering (react-markdown)
- `/admin/blog` — admin blog management: list/create/edit posts with inline markdown editor + toolbar + preview toggle; category CRUD
- `/seller/tools` — seller support hub: commission calculator, link performance stats, optimization tips, FAQ accordion

### Auth Pattern
- Random bearer sessions verified against hashed tokens in PostgreSQL; expire after 7 days and are revoked on logout. Legacy base64 tokens and old undelivered OTP sessions are rejected.
- Frontend compatibility token key is `token`; a separate HttpOnly cookie supports the same-origin OAuth flow. Auth changes clear user-scoped caches and step-up tokens.
- New passwords use salted scrypt. Legacy password hashes are verified and upgraded after successful login without replacing accounts or balances.
- Google, Facebook and real SMS OTP use Firebase; Zalo uses OAuth v4 with state, PKCE and a browser-bound one-use exchange. Existing accounts must authenticate before linking.
- Provider status: `GET /api/auth/providers`; Vietnamese setup guide: `/auth/setup`; operational details: `docs/authentication-setup.md`. Providers remain unavailable until the owner configures them.
- Auth regression command: `pnpm --filter @workspace/api-server run test:auth` against a running development API.

### Affiliate Link Feature (A+C UX direction)
- `GET /api/affiliate/preview?url=` — auto-detects platform (Shopee/Lazada/TikTok), fetches product info, returns cashback estimate
- `POST /api/affiliate/links` — saves link with unique 12-char tracking code
- `GET /api/affiliate/go/:code` — tracks click, redirects to original URL
- Cashback rates: Shopee 12%, Lazada 10%, TikTok Shop 9%
- Shopee URL formats supported: `product-i.{shopId}.{itemId}`, `/shop/{shopId}/product/{itemId}`

### Seller Affiliate Links (mirrors shopper affiliate model)
- Tables: `seller_shop_links` (shortCode, cashback_percent, click/order/revenue, status enum), `seller_notifications`
- Routes: `/api/seller-links` CRUD, `/preview?url=` (auto-detect platform), `/r/:code` public redirect with click tracking, `/shop/:referralCode` public shop, `/analytics`, `/withdrawals`, `/notifications`
- Commission rate is FIXED per platform (Shopee 12 / Lazada 10 / TikTok 9) — sellers cannot set custom %. They earn commission for every sale that goes through their own affiliate link, optimizing marketing cost vs. paid ads.
- `formatLink` returns `commissionPercent` + `commissionEarned` (= revenue × pct / 100, rounded VND)
- Analytics summary includes `totalCommission`
- URL allowlist via `PLATFORM_DOMAINS` blocks open-redirect attacks; product URL must match selected platform
- Atomic withdrawal: balance check + transaction record in single tx (mirrors `/api/withdrawals`)

### Admin 2FA Security & Enhanced Payment Management
- **2FA (TOTP) for admins**: `users.two_fa_enabled/two_fa_secret/two_fa_enabled_at` cols + `admin_2fa_sessions` table (10-min session tokens). Routes: `GET /api/admin/security/status`, `POST /api/admin/security/2fa/{setup,enable,verify,disable}`. Uses `otplib@^12.0.1` (v13 API broken) + `qrcode`.
- **`require2faRecent` middleware** (in `routes/admin-security.ts`): If admin has 2FA enabled, requires `X-2FA-Token` header from a non-expired session, else returns 401 with `code: "TWO_FA_REQUIRED"`. Gates: `PATCH /api/admin/withdrawals/:id`, `PATCH /api/admin/users/:id/role`, `PATCH /api/admin/settings`, `PUT /api/admin/commission-tiers`, `PUT /api/admin/payout/auto-settings`, `POST /api/admin/payout/bulk-approve`.
- **Auto-payout**: `auto_payout_settings` (single row id=1) — enabled, maxAmountPerTx, dailyTotalLimit, allowedAccountTypes[], minAccountAgeDays. `tryAutoApprove()` called from `POST /api/withdrawals` runs inside a transaction with `SELECT ... FOR UPDATE` on the settings row + withdrawal row → serializes concurrent requests so the daily-limit race is impossible. Daily usage is computed from `auto_processed=true AND processed_at::date = CURRENT_DATE`.
- **Bulk approve** (`POST /api/admin/payout/bulk-approve`, max 200 ids): wrapped in BEGIN/COMMIT — both withdrawal status update + transaction status update commit atomically.
- **Enhanced filters** (`GET /api/admin/withdrawals`): status, search (email/name/phone/account#), userId, accountType, minAmount, maxAmount, dateFrom/To, page/limit. Returns `{ withdrawals, total, stats }` where stats has pending/completed/rejected counts+sums + autoProcessedCount. All params parameterized ($1, $2, …).
- **Frontend**: `lib/admin-api.ts` exposes `TwoFaRequiredError` + `setAdmin2faToken/clearAdmin2faToken` helpers (localStorage `admin_2fa_token`/`admin_2fa_exp`). `<TwoFaPromptModal/>` auto-prompts when `run2faAware()` catches `TwoFaRequiredError`. New pages: `/admin/security` (QR setup + enable/disable) and rewritten `/admin/withdrawals` (stats cards + advanced filters + bulk select + auto-payout config panel). Nav adds "Bảo mật 2FA" item.

### VNSI Affiliate Integration
- External API at `https://apis.vnsi.app` converts Shopee URLs into real affiliate short links (`s.shopee.vn/xxxxx`)
- Utility: `artifacts/api-server/src/lib/vnsi-affiliate.ts` — JWT login (cached 6 days), `convertShopeeLink()` / `convertShopeeLinks()`
- `affiliate_url` column added to: `affiliate_links`, `seller_shop_links`, `curated_products`
- Affiliate URL is auto-converted on link/product creation; used as redirect destination when available
- Secrets: `VNSI_API_PASSWORD` (Replit secret), `VNSI_API_URL` env var

### Hoàn tiền 2.0 Features
- **SuccessLinkModal**: After creating seller link, prominent popup with 3 buttons: "Mua ngay" (open product), "Sao chép" (copy short URL), "Chia sẻ" (Web Share API + fallback)
- **Receipt Card**: Per-link shareable savings card rendered as PNG (html-to-image) with branding, QR code, stats — download or share via Web Share API
- **Price Watch (Săn deal hộ)**: `/seller/price-watch` — set target price for products, get notified when price drops. DB: `price_watches` table. Routes: `/api/price-watch` CRUD + trigger/refresh demo endpoints. Available to all authenticated users.
- **Group Buy (Mua chung)**: `/seller/group-buy` — create groups, invite members, bonus cashback multiplier when target reached. DB: `group_buys` + `group_buy_members` tables. Routes: `/api/group-buy` CRUD + join/leave. Atomic member counting with SQL-level capacity checks. Privacy: member list omits userId in public response.
- **Domain Detection**: Expanded `PLATFORM_DOMAINS` across all routes — covers Shopee (vn/sg/co.id/com.my/com.ph/co.th + shp.ee/sh.shopee.*/s.shopee.vn), Lazada (vn/sg/com.my/co.id/co.th/com.ph + s.lazada.*/pages.lazada.*), TikTok (tiktok.com/vt/vm/m/shop)
- **OG Scraping**: `/api/seller-links/preview?url=` scrapes og:title + og:image with SSRF-safe redirect following

### Nav Structure (simplified A+C direction)
- Shopper main nav: 3 tabs only — Khám phá · Tạo link · Ví
- Đơn hàng + Tài khoản moved to avatar dropdown menu
- Seller nav: Tổng quan · Hoàn tiền · Săn deal · Mua chung · Phân tích · Chiến dịch · ...

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
