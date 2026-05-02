import { Router } from "express";
import { db, affiliateLinksTable, usersTable, transactionsTable } from "@workspace/db";
import { eq, sql, desc } from "drizzle-orm";

const router = Router();

function anonymizeName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0) + "***";
  const first = parts[0];
  const middle = parts.slice(1, -1).map(p => p.charAt(0) + ".").join("");
  const last = parts[parts.length - 1].charAt(0) + "***";
  return [first, middle, last].filter(Boolean).join(" ");
}

// GET /api/stats/top-affiliates — public leaderboard
router.get("/top-affiliates", async (_req, res) => {
  try {
    const rows = await db
      .select({
        userId: affiliateLinksTable.userId,
        userName: usersTable.name,
        totalLinks: sql<number>`count(${affiliateLinksTable.id})::int`,
        totalClicks: sql<number>`coalesce(sum(${affiliateLinksTable.clickCount}), 0)::int`,
        totalCashback: sql<string>`coalesce(sum(
          case when ${affiliateLinksTable.productPrice} is not null
          then ${affiliateLinksTable.productPrice}::numeric * ${affiliateLinksTable.cashbackPercent}::numeric / 100
          else 0 end
        ), 0)::numeric`,
      })
      .from(affiliateLinksTable)
      .leftJoin(usersTable, eq(affiliateLinksTable.userId, usersTable.id))
      .groupBy(affiliateLinksTable.userId, usersTable.name)
      .orderBy(sql`coalesce(sum(${affiliateLinksTable.clickCount}), 0) desc nulls last`)
      .limit(10);

    const result = rows.map((r, i) => ({
      rank: i + 1,
      displayName: anonymizeName(r.userName ?? "Thành viên"),
      totalLinks: r.totalLinks,
      totalClicks: r.totalClicks,
      totalCashback: Math.round(Number(r.totalCashback)),
    }));

    res.json(result);
  } catch (err) {
    res.json([]);
  }
});

// GET /api/stats/activity — recent activity for live feed (public, anonymized)
router.get("/activity", async (_req, res) => {
  try {
    // Recent cashback transactions
    const cashbacks = await db
      .select({
        userName: usersTable.name,
        amount: transactionsTable.amount,
        createdAt: transactionsTable.createdAt,
        type: transactionsTable.type,
      })
      .from(transactionsTable)
      .leftJoin(usersTable, eq(transactionsTable.userId, usersTable.id))
      .where(sql`${transactionsTable.type} in ('cashback', 'referral', 'bonus') and ${transactionsTable.status} = 'completed'`)
      .orderBy(desc(transactionsTable.createdAt))
      .limit(10);

    // Recent affiliate link creations
    const links = await db
      .select({
        userName: usersTable.name,
        productTitle: affiliateLinksTable.productTitle,
        createdAt: affiliateLinksTable.createdAt,
      })
      .from(affiliateLinksTable)
      .leftJoin(usersTable, eq(affiliateLinksTable.userId, usersTable.id))
      .orderBy(desc(affiliateLinksTable.createdAt))
      .limit(10);

    const activities = [
      ...cashbacks.map(c => ({
        type: "cashback" as const,
        displayName: anonymizeName(c.userName ?? "Thành viên"),
        amount: Math.round(Number(c.amount)),
        productTitle: null,
        createdAt: c.createdAt,
      })),
      ...links.map(l => ({
        type: "link" as const,
        displayName: anonymizeName(l.userName ?? "Thành viên"),
        amount: null,
        productTitle: l.productTitle,
        createdAt: l.createdAt,
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 15);

    res.json(activities);
  } catch {
    res.json([]);
  }
});

export default router;
