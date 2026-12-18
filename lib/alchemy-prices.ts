import { getNativeSymbol } from "@/lib/chain";
import { ALCHEMY_SUBDOMAIN } from "@/lib/evm-rpc";
import { parseBlockTimestampSeconds } from "@/lib/format";
import type { TokenInfo } from "@/lib/types";

const PRICES_BASE = "https://api.g.alchemy.com/prices/v1";
const TIMEOUT_MS = 4_000;

const NATIVE_LOGO_TOKEN: Record<string, { chain: string; address: string }> = {
  ETH: { chain: "ethereum", address: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2" },
  BNB: { chain: "bsc", address: "0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c" },
  POL: { chain: "polygon", address: "0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270" },
  MATIC: { chain: "polygon", address: "0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270" },
  AVAX: { chain: "avalanche", address: "0xb31f66aa3c1e785363f0875a1b74e27b85fd66c7" },
  GHO: { chain: "ethereum", address: "0x40d16fc0246ad3160ccc09b8d0d3a2cd28ae6c2f" },
  MNT: { chain: "ethereum", address: "0x3c3a81e81dc49a522a592e7622a7e711c06bf354" },
  XDAI: { chain: "ethereum", address: "0x6b175474e89094c44da98b954eedeac495271d0f" },
  APE: { chain: "ethereum", address: "0x4d224452801aced8b2f0aebe155379bb5d594381" },
  FTM: { chain: "ethereum", address: "0x4e15361fd6b4bb609fa63c81a2be19d873717870" },
};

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

export async function fetchNativeUsd(
  chain: string,
  blockTimestamp?: string | null,
): Promise<string | null> {
  return fetchAlchemySymbolUsd(getNativeSymbol(chain), blockTimestamp);
}

export async function fetchTokenInfo(
  chain: string,
  contractLower: string,
): Promise<TokenInfo | null> {
  return fetchAlchemyTokenMetadata(chain, contractLower);
}

export async function resolveTokenInfoFromTransfers(
  chain: string,
  contractAddresses: string[],
  blockTimestamp?: string | null,
): Promise<{ tokenInfo: TokenInfo | null; contractAddress: string | null }> {
  if (contractAddresses.length === 0) {
    return { tokenInfo: null, contractAddress: null };
  }
  let fallback: { tokenInfo: TokenInfo; contractAddress: string } | null = null;
  for (const contract of contractAddresses) {
    const [meta, addressUsd] = await Promise.all([
      fetchAlchemyTokenMetadata(chain, contract),
      fetchAlchemyTokenUsd(chain, contract, blockTimestamp),
    ]);
    const tokenPriceUSD =
      addressUsd ?? (meta?.symbol ? await fetchAlchemySymbolUsd(meta.symbol, blockTimestamp) : null);
    if (!meta && !tokenPriceUSD) continue;
    const info: TokenInfo = {
      ...(meta ?? { contractAddress: contract.toLowerCase(), tokenType: "ERC-20" }),
      ...(tokenPriceUSD ? { tokenPriceUSD } : {}),
    };
    if (tokenPriceUSD) {
      return { tokenInfo: info, contractAddress: contract };
    }
    if (!fallback) fallback = { tokenInfo: info, contractAddress: contract };
  }
  if (fallback) {
    return {
      tokenInfo: fallback.tokenInfo,
      contractAddress: fallback.contractAddress,
    };
  }
  return { tokenInfo: null, contractAddress: contractAddresses[0] ?? null };
}

export async function fetchNativeLogoUrl(chain: string): Promise<string | null> {
  const symbol = getNativeSymbol(chain).trim().toUpperCase();
  const target = NATIVE_LOGO_TOKEN[symbol];
  if (!target) return null;
  const meta = await fetchAlchemyTokenMetadata(target.chain, target.address);
  return meta?.image ?? null;
}

export function nativeSwapToken(chain: string, rawAmount: bigint, image?: string | null) {
  return {
    isNative: true as const,
    contractAddress: null,
    symbol: getNativeSymbol(chain),
    decimals: "18",
    rawAmount: rawAmount.toString(),
    tokenName: null,
    image: image ?? null,
  };
}
