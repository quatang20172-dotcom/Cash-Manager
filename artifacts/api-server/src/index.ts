import app from "./app";
import { logger } from "./lib/logger";
import { db, campaignsTable, sellerNotificationsTable } from "@workspace/db";
import { and, gt, isNull, lt, lte, eq, inArray, or, gte } from "drizzle-orm";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});

// Campaign status scheduler: persists status transitions every 5 minutes
async function syncCampaignStatuses() {
  try {
    const now = new Date();

    // scheduled → active: start_date has passed and campaign hasn't ended yet
    await db.update(campaignsTable)
      .set({ status: "active" })
      .where(
        and(
          eq(campaignsTable.status, "scheduled"),
          lte(campaignsTable.startDate, now),
          or(isNull(campaignsTable.endDate), gt(campaignsTable.endDate, now)),
        )
      );

    // active/scheduled/paused → ended: end_date has passed
    // Mirrors computeEffectiveStatus() which treats expiry as overriding all statuses
    await db.update(campaignsTable)
      .set({ status: "ended" })
      .where(
        and(
          inArray(campaignsTable.status, ["active", "scheduled", "paused"]),
          lt(campaignsTable.endDate, now),
        )
      );
  } catch (e) {
    logger.error({ err: e }, "campaign status sync error");
  }
}

// Campaign scheduled-post reminders: notify sellers 30 min before and at campaign start
async function sendCampaignScheduledNotifications() {
  try {
    const now = new Date();

    // --- 30-minute reminder ---
    // Find scheduled campaigns whose startDate falls in the window [now+25min, now+35min]
    const reminderWindowStart = new Date(now.getTime() + 25 * 60 * 1000);
    const reminderWindowEnd = new Date(now.getTime() + 35 * 60 * 1000);

    const upcomingCampaigns = await db
      .select()
      .from(campaignsTable)
      .where(
        and(
          eq(campaignsTable.status, "scheduled"),
          gte(campaignsTable.startDate, reminderWindowStart),
          lte(campaignsTable.startDate, reminderWindowEnd),
        )
      );

    for (const campaign of upcomingCampaigns) {
      const notifType = `campaign_reminder_30min_${campaign.id}`;
      const existing = await db
        .select({ id: sellerNotificationsTable.id })
        .from(sellerNotificationsTable)
        .where(
          and(
            eq(sellerNotificationsTable.sellerId, campaign.sellerId),
            eq(sellerNotificationsTable.type, notifType),
          )
        )
        .limit(1);

      if (existing.length === 0) {
        await db.insert(sellerNotificationsTable).values({
          sellerId: campaign.sellerId,
          type: notifType,
          title: "Chiến dịch sắp bắt đầu",
          message: `Chiến dịch '${campaign.productTitle}' sẽ bắt đầu trong 30 phút`,
        });
        logger.info({ campaignId: campaign.id }, "sent 30-min campaign reminder");
      }
    }

    // --- Campaign started notification ---
    // Find active campaigns whose startDate is within the last 10 minutes (just went live)
    const startedWindowStart = new Date(now.getTime() - 10 * 60 * 1000);

    const startedCampaigns = await db
      .select()
      .from(campaignsTable)
      .where(
        and(
          eq(campaignsTable.status, "active"),
          gte(campaignsTable.startDate, startedWindowStart),
          lte(campaignsTable.startDate, now),
        )
      );

    for (const campaign of startedCampaigns) {
      const notifType = `campaign_started_${campaign.id}`;
      const existing = await db
        .select({ id: sellerNotificationsTable.id })
        .from(sellerNotificationsTable)
        .where(
          and(
            eq(sellerNotificationsTable.sellerId, campaign.sellerId),
            eq(sellerNotificationsTable.type, notifType),
          )
        )
        .limit(1);

      if (existing.length === 0) {
        await db.insert(sellerNotificationsTable).values({
          sellerId: campaign.sellerId,
          type: notifType,
          title: "Chiến dịch đã bắt đầu",
          message: `Chiến dịch '${campaign.productTitle}' đã bắt đầu chạy`,
        });
        logger.info({ campaignId: campaign.id }, "sent campaign started notification");
      }
    }
  } catch (e) {
    logger.error({ err: e }, "campaign notification scheduler error");
  }
}

// Run once at startup, then every 5 minutes
syncCampaignStatuses();
setInterval(syncCampaignStatuses, 5 * 60 * 1000);

sendCampaignScheduledNotifications();
setInterval(sendCampaignScheduledNotifications, 5 * 60 * 1000);
