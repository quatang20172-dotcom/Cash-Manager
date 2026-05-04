import { logger } from "./logger";

const VNSI_API_URL = process.env.VNSI_API_URL || "https://apis.vnsi.app";
const VNSI_PASSWORD = process.env.VNSI_API_PASSWORD || "";

let cachedToken: string | null = null;
let tokenExpiresAt = 0;

async function getToken(): Promise<string | null> {
  if (!VNSI_PASSWORD) {
    logger.warn("VNSI_API_PASSWORD not configured — affiliate link conversion disabled");
    return null;
  }

  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  try {
    const res = await fetch(`${VNSI_API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: VNSI_PASSWORD }),
      signal: AbortSignal.timeout(10000),
    });

    const data = await res.json() as any;
    if (!data.ok || !data.token) {
      logger.error({ data }, "VNSI login failed");
      return null;
    }

    cachedToken = data.token;
    tokenExpiresAt = Date.now() + 6 * 24 * 60 * 60 * 1000;
    return cachedToken;
  } catch (err) {
    logger.error({ err }, "VNSI login request failed");
    return null;
  }
}

export interface VnsiConvertResult {
  shortLink: string;
  product?: {
    name?: string;
    price?: string;
    image?: string;
    shopName?: string;
  };
}

export async function convertShopeeLink(
  originalUrl: string,
  subIds?: string[],
): Promise<VnsiConvertResult | null> {
  try {
    const host = new URL(originalUrl).hostname.toLowerCase();
    const isShopee = host.includes("shopee") || host === "shp.ee";
    if (!isShopee) return null;
  } catch {
    return null;
  }

  const token = await getToken();
  if (!token) return null;

  try {
    const res = await fetch(`${VNSI_API_URL}/api/convert`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify({
        links: [originalUrl],
        subIds: subIds ?? ["scmmo"],
      }),
      signal: AbortSignal.timeout(30000),
    });

    const data = await res.json() as any;
    if (!data.ok || !data.mapping) {
      logger.warn({ data, originalUrl }, "VNSI convert returned non-ok");
      return null;
    }

    const entry = data.mapping[originalUrl];
    if (!entry?.shortLink) {
      logger.warn({ mapping: data.mapping, originalUrl }, "VNSI convert: no shortLink in mapping");
      return null;
    }

    return {
      shortLink: entry.shortLink,
      product: entry.product ?? undefined,
    };
  } catch (err) {
    logger.warn({ err, originalUrl }, "VNSI convert request failed");
    return null;
  }
}

export async function convertShopeeLinks(
  urls: string[],
  subIds?: string[],
): Promise<Record<string, VnsiConvertResult>> {
  const shopeeUrls = urls.filter(u => {
    try {
      const host = new URL(u).hostname.toLowerCase();
      return host.includes("shopee") || host === "shp.ee";
    } catch { return false; }
  });

  if (shopeeUrls.length === 0) return {};

  const token = await getToken();
  if (!token) return {};

  try {
    const res = await fetch(`${VNSI_API_URL}/api/convert`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify({
        links: shopeeUrls,
        subIds: subIds ?? ["scmmo"],
      }),
      signal: AbortSignal.timeout(30000),
    });

    const data = await res.json() as any;
    if (!data.ok || !data.mapping) return {};

    const result: Record<string, VnsiConvertResult> = {};
    for (const [url, entry] of Object.entries(data.mapping as Record<string, any>)) {
      if (entry?.shortLink) {
        result[url] = { shortLink: entry.shortLink, product: entry.product };
      }
    }
    return result;
  } catch (err) {
    logger.warn({ err }, "VNSI batch convert failed");
    return {};
  }
}
