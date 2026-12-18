import { ALCHEMY_SUBDOMAIN } from "@/lib/evm-rpc";
import { parseBlockTimestampSeconds } from "@/lib/format";
import type { TokenInfo } from "@/lib/types";

const PRICES_BASE = "https://api.g.alchemy.com/prices/v1";
const TIMEOUT_MS = 4_000;

const SYMBOL_OVERRIDES: Record<string, string> = {
  XDAI: "DAI",
  WETH: "ETH",
  WSOL: "SOL",
};

function getAlchemyKey() {
  return process.env.ALCHEMY_API_KEY?.trim() || null;
}

function normalizePrice(raw: unknown): string | null {
  if (raw == null) return null;
  const str = String(raw).trim();
  if (!str) return null;
  const n = Number.parseFloat(str);
  return Number.isFinite(n) && n > 0 ? String(n) : null;
}

function pickClosestPoint(
  points: Array<{ value?: string; timestamp?: string }>,
  targetSec: number,
): string | null {
  let bestPrice: string | null = null;
  let bestDiff = Infinity;
  for (const point of points) {
    const price = normalizePrice(point.value);
    if (!price) continue;
    const tsMs = point.timestamp ? Date.parse(point.timestamp) : NaN;
    const diff = Number.isFinite(tsMs) ? Math.abs(tsMs / 1000 - targetSec) : Infinity;
    if (diff < bestDiff) {
      bestDiff = diff;
      bestPrice = price;
    }
  }
  return bestPrice;
}

async function fetchHistoricalPrice(
  apiKey: string,
  target: { symbol: string } | { network: string; address: string },
  timestampSec: number,
): Promise<string | null> {
  const nowSec = Math.floor(Date.now() / 1000);
  const ageSec = Math.max(0, nowSec - timestampSec);
  const useHourly = ageSec <= 30 * 24 * 60 * 60;
  const windowSec = useHourly ? 2 * 3600 : 24 * 3600;
  const startTime = new Date((timestampSec - windowSec) * 1000).toISOString();
  const endTime = new Date(Math.min(nowSec, timestampSec + windowSec) * 1000).toISOString();

  try {
    const response = await fetch(`${PRICES_BASE}/${encodeURIComponent(apiKey)}/tokens/historical`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        ...target,
        startTime,
        endTime,
        interval: useHourly ? "1h" : "1d",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      data?: Array<{ value?: string; timestamp?: string }>;
    };
    if (!Array.isArray(payload.data) || payload.data.length === 0) return null;
    return pickClosestPoint(payload.data, timestampSec);
  } catch {
    return null;
  }
}

async function fetchSpotByAddress(
  apiKey: string,
  network: string,
  address: string,
): Promise<string | null> {
  try {
    const response = await fetch(`${PRICES_BASE}/${encodeURIComponent(apiKey)}/tokens/by-address`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ addresses: [{ network, address }] }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      data?: Array<{ prices?: Array<{ currency?: string; value?: string }> }>;
    };
    const usd = payload.data?.[0]?.prices?.find((p) => p.currency?.toLowerCase() === "usd");
    return normalizePrice(usd?.value);
  } catch {
    return null;
  }
}

async function fetchSpotBySymbol(apiKey: string, symbol: string): Promise<string | null> {
  try {
    const url = `${PRICES_BASE}/${encodeURIComponent(apiKey)}/tokens/by-symbol?symbols=${encodeURIComponent(symbol)}`;
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      data?: Array<{ prices?: Array<{ currency?: string; value?: string }> }>;
    };
    const usd = payload.data?.[0]?.prices?.find((p) => p.currency?.toLowerCase() === "usd");
    return normalizePrice(usd?.value);
  } catch {
    return null;
  }
}

export function hasAlchemyApiKey() {
  return Boolean(getAlchemyKey());
}

export async function fetchAlchemyTokenUsd(
  chain: string,
  contractAddress: string,
  blockTimestamp?: string | null,
): Promise<string | null> {
  const apiKey = getAlchemyKey();
  const network = ALCHEMY_SUBDOMAIN[chain];
  if (!apiKey || !network) return null;
  const address = contractAddress.toLowerCase();
  const tsSec = parseBlockTimestampSeconds(blockTimestamp ?? undefined);
  if (tsSec !== null) {
    const historical = await fetchHistoricalPrice(apiKey, { network, address }, tsSec);
    if (historical) return historical;
  }
  return fetchSpotByAddress(apiKey, network, address);
}

export async function fetchAlchemySymbolUsd(
  symbolRaw: string,
  blockTimestamp?: string | null,
): Promise<string | null> {
  const apiKey = getAlchemyKey();
  if (!apiKey) return null;
  const clean = symbolRaw.trim().toUpperCase();
  if (!clean || clean.length > 16 || /\s/.test(clean)) return null;
  const symbol = SYMBOL_OVERRIDES[clean] ?? clean;
  const tsSec = parseBlockTimestampSeconds(blockTimestamp ?? undefined);
  if (tsSec !== null) {
    const historical = await fetchHistoricalPrice(apiKey, { symbol }, tsSec);
    if (historical) return historical;
  }
  return fetchSpotBySymbol(apiKey, symbol);
}

export async function fetchAlchemyTokenMetadata(
  chain: string,
  contractAddress: string,
): Promise<TokenInfo | null> {
  const apiKey = getAlchemyKey();
  const network = ALCHEMY_SUBDOMAIN[chain];
  if (!apiKey || !network) return null;
  const address = contractAddress.toLowerCase();
  try {
    const response = await fetch(`https://${network}.g.alchemy.com/v2/${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "alchemy_getTokenMetadata",
        params: [address],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      result?: {
        name?: string | null;
        symbol?: string | null;
        decimals?: number | null;
        logo?: string | null;
      };
    };
    const r = payload.result;
    if (!r) return null;
    const name = r.name?.trim() || undefined;
    const sym = r.symbol?.trim();
    const symbol = sym ? sym.toUpperCase() : undefined;
    const divisor =
      typeof r.decimals === "number" && Number.isFinite(r.decimals) && r.decimals >= 0 && r.decimals <= 80
        ? String(Math.trunc(r.decimals))
        : undefined;
    const image = r.logo?.trim() || undefined;
    if (!name && !symbol && !divisor && !image) return null;
    return {
      contractAddress: address,
      tokenName: name,
      symbol,
      divisor,
      tokenType: "ERC-20",
      image,
    };
  } catch {
    return null;
  }
}
