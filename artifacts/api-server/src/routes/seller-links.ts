import { Router } from "express";
import { db, sellerShopLinksTable, sellerNotificationsTable, usersTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { requireAuth, requireSeller, optionalAuth, AuthRequest } from "../middlewares/auth";
import { z } from "zod";
import { Request, Response } from "express";
import { convertShopeeLink } from "../lib/vnsi-affiliate";

const router = Router();

function makeShortCode() {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}

const PLATFORM_DEFAULTS: Record<string, number> = { shopee: 12, lazada: 10, tiktok: 9 };

const PLATFORM_DOMAINS: Record<string, string[]> = {
  shopee: [
    "shopee.vn", "shopee.sg", "shopee.co.id", "shopee.com.my", "shopee.com.ph",
    "shopee.co.th", "shopee.tw", "shopee.com.br", "shopee.com.mx",
    "shp.ee", "sh.shopee.vn", "s.shopee.vn",
  ],
  lazada: [
    "lazada.vn", "lazada.sg", "lazada.com.my", "lazada.co.id",
    "lazada.co.th", "lazada.com.ph",
    "s.lazada.vn", "s.lazada.com.my", "s.lazada.co.th", "s.lazada.com.ph",
    "pages.lazada.vn", "pages.lazada.com.my",
  ],
  tiktok: [
    "tiktok.com", "www.tiktok.com", "m.tiktok.com",
    "vt.tiktok.com", "vm.tiktok.com",
    "shop.tiktok.com", "shopvn.tiktok.com",
  ],
};

function isAllowedProductUrl(url: string, platform: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const host = u.hostname.toLowerCase();
    const allowed = PLATFORM_DOMAINS[platform] || [];
    return allowed.some(d => host === d || host.endsWith("." + d));
  } catch {
    return false;
  }
}

const CreateLinkBody = z.object({
  productTitle: z.string().min(3),
  productUrl: z.string().url(),
  productImageUrl: z.string().url().optional(),
  platform: z.enum(["shopee", "lazada", "tiktok"]),
});

const UpdateLinkBody = z.object({
  status: z.enum(["active", "paused", "deleted"]).optional(),
  productTitle: z.string().min(3).optional(),
  productImageUrl: z.string().url().optional().nullable(),
});

function detectPlatformFromUrl(url: string): "shopee" | "lazada" | "tiktok" | null {
  try {
    const host = new URL(url).hostname.toLowerCase();
    for (const [p, domains] of Object.entries(PLATFORM_DOMAINS)) {
      if (domains.some(d => host === d || host.endsWith("." + d))) {
        return p as "shopee" | "lazada" | "tiktok";
      }
    }
    return null;
  } catch { return null; }
}

// List seller's own links
router.get("/", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const links = await db.select()
    .from(sellerShopLinksTable)
    .where(and(
      eq(sellerShopLinksTable.sellerId, req.userId!),
      sql`status != 'deleted'`
    ))
    .orderBy(desc(sellerShopLinksTable.createdAt));

  res.json(links.map(formatLink));
});

// Create a new shop cashback link
router.post("/", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const parsed = CreateLinkBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Dữ liệu không hợp lệ", errors: parsed.error.issues });
    return;
  }

  const { productTitle, productUrl, productImageUrl, platform } = parsed.data;

  if (!isAllowedProductUrl(productUrl, platform)) {
    res.status(400).json({ message: `URL sản phẩm phải thuộc sàn ${platform} (vd: ${PLATFORM_DOMAINS[platform].join(", ")})` });
    return;
  }

  // Commission rate is fixed per platform — seller earns this on every sale via their link
  const cashbackPercent = PLATFORM_DEFAULTS[platform];

  let shortCode = makeShortCode();
  let attempts = 0;
  while (attempts < 5) {
    const existing = await db.select({ id: sellerShopLinksTable.id })
      .from(sellerShopLinksTable).where(eq(sellerShopLinksTable.shortCode, shortCode)).limit(1);
    if (existing.length === 0) break;
    shortCode = makeShortCode();
    attempts++;
  }

  let affiliateUrl: string | null = null;
  if (platform === "shopee") {
    const result = await convertShopeeLink(productUrl, [`seller-${req.userId}`]).catch(() => null);
    if (result?.shortLink) affiliateUrl = result.shortLink;
  }

  const [link] = await db.insert(sellerShopLinksTable).values({
    sellerId: req.userId!,
    productTitle,
    productUrl,
    productImageUrl: productImageUrl || null,
    platform,
    cashbackPercent: String(cashbackPercent),
    affiliateUrl,
    shortCode,
    source: "manual",
  }).returning();

  await db.insert(sellerNotificationsTable).values({
    sellerId: req.userId!,
    type: "link_created",
    title: "Link hoàn tiền mới",
    message: `Link cho "${productTitle}" đã được tạo thành công. Mã: ${shortCode}`,
  }).catch(() => {});

  res.status(201).json(formatLink(link));
});

// Update a link
router.put("/:id", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }

  const parsed = UpdateLinkBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ message: "Dữ liệu không hợp lệ" }); return; }

  const [existing] = await db.select().from(sellerShopLinksTable)
    .where(and(eq(sellerShopLinksTable.id, id), eq(sellerShopLinksTable.sellerId, req.userId!)))
    .limit(1);

  if (!existing) { res.status(404).json({ message: "Không tìm thấy link" }); return; }

  const updates: Partial<typeof sellerShopLinksTable.$inferInsert> = {};
  if (parsed.data.status !== undefined) updates.status = parsed.data.status as "active" | "paused" | "deleted";
  if (parsed.data.productTitle !== undefined) updates.productTitle = parsed.data.productTitle;
  if (parsed.data.productImageUrl !== undefined) updates.productImageUrl = parsed.data.productImageUrl;

  const [updated] = await db.update(sellerShopLinksTable).set(updates)
    .where(eq(sellerShopLinksTable.id, id)).returning();

  res.json(formatLink(updated));
});

// Delete a link (soft delete)
router.delete("/:id", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }

  const [existing] = await db.select().from(sellerShopLinksTable)
    .where(and(eq(sellerShopLinksTable.id, id), eq(sellerShopLinksTable.sellerId, req.userId!)))
    .limit(1);

  if (!existing) { res.status(404).json({ message: "Không tìm thấy link" }); return; }

  await db.update(sellerShopLinksTable).set({ status: "deleted" })
    .where(eq(sellerShopLinksTable.id, id));

  res.json({ message: "Đã xóa link" });
});

// Bulk create links (up to 50 URLs)
router.post("/bulk", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const Body = z.object({ urls: z.array(z.string().url()).min(1).max(50) });
  const parsed = Body.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Cần mảng 1-50 URL hợp lệ", errors: parsed.error.issues });
    return;
  }

  let created = 0;
  let failed = 0;
  const results = [];

  for (const url of parsed.data.urls) {
    const platform = detectPlatformFromUrl(url);
    if (!platform || !isAllowedProductUrl(url, platform)) { failed++; continue; }

    let shortCode = makeShortCode();
    for (let i = 0; i < 5; i++) {
      const ex = await db.select({ id: sellerShopLinksTable.id }).from(sellerShopLinksTable)
        .where(eq(sellerShopLinksTable.shortCode, shortCode)).limit(1);
      if (ex.length === 0) break;
      shortCode = makeShortCode();
    }

    try {
      const hostParts = new URL(url).pathname.split("/").filter(Boolean);
      const autoTitle = hostParts[hostParts.length - 1]?.replace(/[-_]/g, " ").slice(0, 60) || `Sản phẩm ${platform}`;
      const [link] = await db.insert(sellerShopLinksTable).values({
        sellerId: req.userId!,
        productTitle: autoTitle,
        productUrl: url,
        productImageUrl: null,
        platform,
        cashbackPercent: String(PLATFORM_DEFAULTS[platform]),
        shortCode,
        source: "bulk",
      }).returning();
      results.push(formatLink(link));
      created++;
    } catch { failed++; }
  }

  res.status(201).json({ created, failed, links: results });
});

// Export seller links as CSV
router.get("/export", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const links = await db.select().from(sellerShopLinksTable)
    .where(and(eq(sellerShopLinksTable.sellerId, req.userId!), sql`status != 'deleted'`))
    .orderBy(desc(sellerShopLinksTable.createdAt));

  const origin = `${req.protocol}://${req.get("host")}`;
  const baseApiPath = "/api/seller-links/r/";

  const escape = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;

  const rows = links.map(l => {
    const revenue = Number(l.revenue);
    const commissionPct = Number(l.cashbackPercent);
    const commissionEarned = Math.round(revenue * commissionPct / 100);
    return [
      escape(String(l.id)),
      escape(l.productTitle),
      escape(l.platform),
      escape(l.productUrl),
      escape(l.shortCode),
      escape(`${origin}${baseApiPath}${l.shortCode}`),
      escape(String(commissionPct)),
      escape(String(commissionEarned)),
      escape(String(l.clickCount)),
      escape(String(l.qrClickCount)),
      escape(String(l.orderCount)),
      escape(String(revenue)),
      escape(l.status),
      escape(l.source ?? "unknown"),
      escape(l.createdAt.toISOString()),
    ].join(",");
  });

  const header = "ID,Tên sản phẩm,Sàn,URL sản phẩm,Mã link (shortCode),Link rút gọn,Hoa hồng (%),Hoa hồng đã nhận (VND),Lượt click,Click từ QR,Đơn hàng,Doanh thu (VND),Trạng thái,Nguồn tạo,Ngày tạo";
  const csv = [header, ...rows].join("\n");

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="seller-links-${Date.now()}.csv"`);
  res.send("\uFEFF" + csv); // BOM for Excel Vietnamese support
});

// Best-effort Open Graph scrape — returns title/image when available, null otherwise.
// Never throws; caller should treat fields as optional hints.
async function scrapeOpenGraph(url: string): Promise<{ title: string | null; image: string | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    // Manually follow up to 5 redirects, re-validating host against platform allowlist each hop (SSRF defence)
    let current = url;
    let r: Response | null = null;
    for (let hop = 0; hop < 6; hop++) {
      if (!detectPlatformFromUrl(current)) return { title: null, image: null };
      r = await fetch(current, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; ShopeeCashMMO/1.0; +https://shopeecashmmo.vn)",
          "Accept": "text/html,application/xhtml+xml",
          "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
        },
      });
      if (r.status >= 300 && r.status < 400) {
        const loc = r.headers.get("location");
        if (!loc) break;
        try { current = new URL(loc, current).toString(); } catch { return { title: null, image: null }; }
        continue;
      }
      break;
    }
    if (!r) return { title: null, image: null };
    if (!r.ok) return { title: null, image: null };
    const ct = r.headers.get("content-type") || "";
    if (!ct.includes("text/html")) return { title: null, image: null };
    const reader = r.body?.getReader();
    if (!reader) return { title: null, image: null };
    let html = "";
    let total = 0;
    const MAX = 256 * 1024; // 256KB cap, OG tags are usually in <head>
    const decoder = new TextDecoder();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      html += decoder.decode(value, { stream: true });
      if (total >= MAX) { try { await reader.cancel(); } catch {} break; }
    }
    const pick = (re: RegExp) => {
      const m = html.match(re);
      return m ? m[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim() : null;
    };
    const title =
      pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      pick(/<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i) ||
      pick(/<title>([^<]+)<\/title>/i);
    const image =
      pick(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      pick(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
    return {
      title: title ? title.slice(0, 200) : null,
      image: image && /^https?:\/\//.test(image) ? image : null,
    };
  } catch {
    return { title: null, image: null };
  } finally {
    clearTimeout(timer);
  }
}

// Preview product info from URL — auto-detects platform & returns commission rate
// Tries Open Graph scrape best-effort to suggest title/image (non-blocking on failure).
router.get("/preview", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const url = String(req.query.url || "");
  if (!url) { res.status(400).json({ message: "Thiếu URL" }); return; }

  const platform = detectPlatformFromUrl(url);
  if (!platform) {
    res.status(400).json({ message: "URL không thuộc sàn nào được hỗ trợ (Shopee, Lazada, TikTok Shop)" });
    return;
  }

  const og = await scrapeOpenGraph(url);

  res.json({
    platform,
    productUrl: url,
    commissionPercent: PLATFORM_DEFAULTS[platform],
    suggestedTitle: og.title,
    suggestedImage: og.image,
  });
});

// Public: track click & redirect
router.get("/r/:code", optionalAuth, async (req: Request, res: Response) => {
  const code = String(req.params.code).toUpperCase();

  const [link] = await db.select().from(sellerShopLinksTable)
    .where(and(eq(sellerShopLinksTable.shortCode, code), eq(sellerShopLinksTable.status, "active")))
    .limit(1);

  if (!link) { res.status(404).json({ message: "Link không tồn tại hoặc đã bị vô hiệu hóa" }); return; }

  // Defense-in-depth: re-validate destination at redirect time
  if (!isAllowedProductUrl(link.productUrl, link.platform)) {
    res.status(400).json({ message: "Link không hợp lệ" });
    return;
  }

  // Increment click count asynchronously.
  // If ?src=qr is present, also increment the qr_click_count counter.
  // We never mutate the link's creation source — it is set once at creation time.
  const srcParam = String(req.query.src || "");
  if (srcParam === "qr") {
    db.update(sellerShopLinksTable)
      .set({ clickCount: sql`click_count + 1`, qrClickCount: sql`qr_click_count + 1` })
      .where(eq(sellerShopLinksTable.id, link.id))
      .catch(() => {});
  } else {
    db.update(sellerShopLinksTable)
      .set({ clickCount: sql`click_count + 1` })
      .where(eq(sellerShopLinksTable.id, link.id))
      .catch(() => {});
  }

  const destination = link.affiliateUrl || link.productUrl;
  res.redirect(destination);
});

// Public: shop page data
router.get("/shop/:referralCode", async (req: Request, res: Response) => {
  const referralCode = String(req.params.referralCode);

  const [seller] = await db.select({
    id: usersTable.id,
    name: usersTable.name,
    avatarUrl: usersTable.avatarUrl,
    referralCode: usersTable.referralCode,
    createdAt: usersTable.createdAt,
  }).from(usersTable)
    .where(and(eq(usersTable.referralCode, referralCode.toUpperCase()), eq(usersTable.role, "seller")))
    .limit(1);

  if (!seller) { res.status(404).json({ message: "Shop không tồn tại" }); return; }

  const links = await db.select().from(sellerShopLinksTable)
    .where(and(eq(sellerShopLinksTable.sellerId, seller.id), eq(sellerShopLinksTable.status, "active")))
    .orderBy(desc(sellerShopLinksTable.createdAt));

  const totalClicks = links.reduce((s, l) => s + l.clickCount, 0);

  res.json({
    seller: {
      name: seller.name,
      avatarUrl: seller.avatarUrl,
      referralCode: seller.referralCode,
      memberSince: seller.createdAt,
      totalProducts: links.length,
      totalClicks,
    },
    links: links.map(formatLink),
  });
});

// Seller notifications
router.get("/notifications", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const notifications = await db.select()
    .from(sellerNotificationsTable)
    .where(eq(sellerNotificationsTable.sellerId, req.userId!))
    .orderBy(desc(sellerNotificationsTable.createdAt))
    .limit(30);

  const unreadCount = await db.select({ count: sql<number>`count(*)` })
    .from(sellerNotificationsTable)
    .where(and(
      eq(sellerNotificationsTable.sellerId, req.userId!),
      eq(sellerNotificationsTable.read, false)
    ));

  res.json({ notifications, unreadCount: Number(unreadCount[0].count) });
});

// Mark notifications as read
router.post("/notifications/read", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  await db.update(sellerNotificationsTable)
    .set({ read: true })
    .where(eq(sellerNotificationsTable.sellerId, req.userId!));
  res.json({ message: "Đã đánh dấu tất cả là đã đọc" });
});

// Seller analytics
router.get("/analytics", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const sellerId = req.userId!;

  const links = await db.select().from(sellerShopLinksTable)
    .where(and(eq(sellerShopLinksTable.sellerId, sellerId), sql`status != 'deleted'`));

  const totalLinks = links.length;
  const activeLinks = links.filter(l => l.status === "active").length;
  const totalClicks = links.reduce((s, l) => s + l.clickCount, 0);
  const totalOrders = links.reduce((s, l) => s + l.orderCount, 0);
  const totalRevenue = links.reduce((s, l) => s + Number(l.revenue), 0);
  const totalCommission = links.reduce((s, l) => s + Math.round(Number(l.revenue) * Number(l.cashbackPercent) / 100), 0);
  const conversionRate = totalClicks > 0 ? (totalOrders / totalClicks) * 100 : 0;

  // Top performing links
  const topLinks = [...links]
    .sort((a, b) => b.clickCount - a.clickCount)
    .slice(0, 5)
    .map(formatLink);

  // 7-day trend: deterministic distribution of actual totals across the week
  // (Real per-day tracking will require a click_events table — TODO when added.)
  const trend = [];
  const weights = [0.10, 0.12, 0.13, 0.14, 0.15, 0.17, 0.19]; // older → newer
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const w = weights[6 - i];
    trend.push({
      date: d.toISOString().split("T")[0],
      clicks: Math.round(totalClicks * w),
      orders: Math.round(totalOrders * w),
    });
  }

  // Platform breakdown
  const platformBreakdown = ["shopee", "lazada", "tiktok"].map(p => ({
    platform: p,
    count: links.filter(l => l.platform === p).length,
    clicks: links.filter(l => l.platform === p).reduce((s, l) => s + l.clickCount, 0),
  }));

  // QR scan clicks are tracked per-link via qrClickCount (set on any link when ?src=qr).
  // Non-QR (direct) clicks per link = clickCount - qrClickCount.
  // NULL source is treated the same as "manual" (pre-existing links before tagging was added).
  const totalQrClicks = links.reduce((s, l) => s + l.qrClickCount, 0);

  const manualLinks = links.filter(l => l.source === "manual" || l.source === null);
  const bulkLinks = links.filter(l => l.source === "bulk");

  const sourceBreakdown = [
    {
      source: "manual",
      count: manualLinks.length,
      // Direct (non-QR) clicks only
      clicks: manualLinks.reduce((s, l) => s + Math.max(0, l.clickCount - l.qrClickCount), 0),
      orders: manualLinks.reduce((s, l) => s + l.orderCount, 0),
      revenue: manualLinks.reduce((s, l) => s + Number(l.revenue), 0),
    },
    {
      source: "bulk",
      count: bulkLinks.length,
      clicks: bulkLinks.reduce((s, l) => s + Math.max(0, l.clickCount - l.qrClickCount), 0),
      orders: bulkLinks.reduce((s, l) => s + l.orderCount, 0),
      revenue: bulkLinks.reduce((s, l) => s + Number(l.revenue), 0),
    },
    {
      // QR row shows clicks from QR scans across all links (regardless of creation source)
      // Orders/revenue cannot be attributed to QR vs direct without a click_events table
      source: "qr",
      count: 0, // not a "link creation" source — represents the distribution channel
      clicks: totalQrClicks,
      orders: null as number | null,
      revenue: null as number | null,
    },
  ];

  res.json({
    summary: { totalLinks, activeLinks, totalClicks, totalOrders, totalRevenue, totalCommission, conversionRate, totalQrClicks },
    topLinks,
    trend,
    platformBreakdown,
    sourceBreakdown,
  });
});

// Seller withdrawal (reuse existing withdrawals table logic)
router.get("/withdrawals", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const { pool } = await import("@workspace/db");
  const result = await pool.query(
    `SELECT w.*, u.name as user_name FROM withdrawals w
     JOIN users u ON u.id = w.user_id
     WHERE w.user_id = $1 ORDER BY w.created_at DESC LIMIT 30`,
    [req.userId]
  );
  res.json(result.rows);
});

router.post("/withdrawals", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const Body = z.object({
    amount: z.number().min(50000),
    accountType: z.enum(["momo", "zalopay", "bank_transfer", "shopee_pay"]),
    accountNumber: z.string().min(5),
    accountName: z.string().min(2),
  });
  const parsed = Body.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ message: "Dữ liệu không hợp lệ", errors: parsed.error.issues }); return; }

  const { pool } = await import("@workspace/db");
  const { amount, accountType, accountNumber, accountName } = parsed.data;

  // Atomic: check balance, deduct, create withdrawal + transaction (mirrors /api/withdrawals)
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const walletRes = await client.query(
      "SELECT balance FROM wallets WHERE user_id = $1 FOR UPDATE",
      [req.userId]
    );
    const balance = walletRes.rows[0] ? Number(walletRes.rows[0].balance) : 0;

    if (balance < amount) {
      await client.query("ROLLBACK");
      res.status(400).json({ message: "Số dư không đủ để thực hiện rút tiền" });
      return;
    }

    const wRes = await client.query(
      `INSERT INTO withdrawals (user_id, amount, account_type, account_number, account_name, status)
       VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING *`,
      [req.userId, amount, accountType, accountNumber, accountName]
    );
    const withdrawal = wRes.rows[0];

    await client.query(
      `UPDATE wallets SET balance = balance - $1, total_withdrawn = total_withdrawn + $1
       WHERE user_id = $2`,
      [amount, req.userId]
    );

    await client.query(
      `INSERT INTO transactions (user_id, type, amount, description, status, reference_id)
       VALUES ($1, 'withdrawal', $2, $3, 'pending', $4)`,
      [req.userId, amount, `Rút tiền về ${accountType}: ${accountNumber}`, String(withdrawal.id)]
    );

    await client.query("COMMIT");

    // Notify (best-effort, outside transaction)
    await db.insert(sellerNotificationsTable).values({
      sellerId: req.userId!,
      type: "withdrawal",
      title: "Yêu cầu rút tiền đã gửi",
      message: `Yêu cầu rút ${amount.toLocaleString("vi-VN")}đ đang chờ xử lý. Thời gian: 1-3 ngày làm việc.`,
    }).catch(() => {});

    res.status(201).json(withdrawal);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    req.log.error({ err }, "seller withdrawal failed");
    res.status(500).json({ message: "Không thể tạo yêu cầu rút tiền" });
  } finally {
    client.release();
  }
});

function formatLink(l: typeof sellerShopLinksTable.$inferSelect) {
  const commissionPercent = Number(l.cashbackPercent);
  const revenue = Number(l.revenue);
  return {
    id: l.id,
    sellerId: l.sellerId,
    productTitle: l.productTitle,
    productImageUrl: l.productImageUrl,
    productUrl: l.productUrl,
    platform: l.platform,
    commissionPercent,
    cashbackPercent: commissionPercent, // backward compat alias
    affiliateUrl: l.affiliateUrl ?? null,
    shortCode: l.shortCode,
    clickCount: l.clickCount,
    orderCount: l.orderCount,
    revenue,
    commissionEarned: Math.round(revenue * commissionPercent / 100),
    status: l.status,
    source: l.source ?? null,
    qrClickCount: l.qrClickCount,
    createdAt: l.createdAt,
  };
}

export default router;
