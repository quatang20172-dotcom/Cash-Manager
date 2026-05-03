import app from "./app";
import { logger } from "./lib/logger";
import { db, campaignsTable } from "@workspace/db";
import { and, gt, isNull, lt, lte, eq, inArray, or } from "drizzle-orm";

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

// Run once at startup, then every 5 minutes
syncCampaignStatuses();
setInterval(syncCampaignStatuses, 5 * 60 * 1000);
