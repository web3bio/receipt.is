import { headers } from "next/headers";
import { ImageResponse } from "next/og";
import {
  getChainDisplayName,
  getNativeSymbol,
  getReceiptNetwork,
  isValidTransactionId,
  normalizeAddress,
  normalizeChain,
  normalizeTransactionId,
} from "@/lib/chain";
import {
  formatAmount,
  formatBlockTimestamp,
  formatOverviewContractMethodPhrase,
  formatText,
  formatTokenAmount,
  formatUsdFromDecimal,
  formatUsdFromTokenRaw,
  getStatusLabel,
  normalizeUsdText,
  type ParsedProfile,
} from "@/lib/format";
import { classifyReceiptKind, isZeroAddress, receiptKindLabel } from "@/lib/receipt-kind";
import { SITE_NAME } from "@/lib/receipt-metadata";
import { receiptParties, selectReceiptTransfer } from "@/lib/receipt-transfer";
import { getCachedTxReceipt } from "@/lib/tx-receipt-cache";
import { toReceiptData, type TokenInfo, type TxReceiptData } from "@/lib/types";

export const dynamic = "force-dynamic";
export const alt = "Transaction Receipt — Receipt.is";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const OG_TEXT = {
  sm: 20,
  base: 28,
  display: 76,
  displaySub: 52,
} as const;

type OgFont = {
  name: string;
  data: ArrayBuffer;
  style: "normal";
  weight: 500 | 700;
};

let cachedFontsPromise: Promise<OgFont[]> | null = null;

async function fetchGoogleFontTtf(weight: 500 | 700): Promise<OgFont | null> {
  try {
    const cssRes = await fetch(
      `https://fonts.googleapis.com/css2?family=Inter:wght@${weight}&display=swap`,
      {
        headers: {
          // Older UA makes Google Fonts serve .ttf directly (required by Satori).
          "User-Agent": "Mozilla/5.0 (compatible; MSIE 10.0; Windows NT 6.1; Trident/6.0)",
        },
        signal: AbortSignal.timeout(3_000),
      },
    );
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = /src:\s*url\(([^)]+\.(?:ttf|otf))\)/i.exec(css);
    if (!match?.[1]) return null;
    const fontRes = await fetch(match[1], { signal: AbortSignal.timeout(3_000) });
    if (!fontRes.ok) return null;
    return { name: "Inter", data: await fontRes.arrayBuffer(), style: "normal", weight };
  } catch {
    return null;
  }
}

function loadOgFonts(): Promise<OgFont[]> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = Promise.all([fetchGoogleFontTtf(500), fetchGoogleFontTtf(700)])
      .then((list) => list.filter((item): item is OgFont => item !== null))
      .catch(() => []);
  }
  return cachedFontsPromise;
}

type StatusTheme = {
  bg: string;
  ink: string;
  dot: string;
};

function getStatusTheme(txStatus?: string): StatusTheme {
  if (txStatus === "success") {
    return { bg: "#e8f5ec", ink: "#166534", dot: "#16a34a" };
  }
  if (txStatus === "failed") {
    return { bg: "#fee9e7", ink: "#991b1b", dot: "#ef4444" };
  }
  return { bg: "#fef3d6", ink: "#854d0e", dot: "#eab308" };
}

function isSameAsAddress(candidate: string | undefined, address: string | undefined) {
  if (!candidate) return true;
  const trimmed = candidate.trim();
  if (!trimmed) return true;
  if (/^0x[a-fA-F0-9]{16,}$/.test(trimmed)) return true;
  if (address && trimmed.toLowerCase() === address.trim().toLowerCase()) return true;
  return false;
}

function shortenAddress(value?: string) {
  if (!value) return "";
  if (value.length <= 14) return value;
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

function formatParty(profile: ParsedProfile | undefined, fallbackAddress?: string) {
  const address = fallbackAddress ?? profile?.address ?? undefined;
  const rawName = profile?.displayName?.trim();
  const rawIdentity = profile?.identity?.trim();
  const name =
    (!isSameAsAddress(rawName, address) ? rawName : undefined) ??
    (!isSameAsAddress(rawIdentity, address) ? rawIdentity : undefined);
  return {
    name,
    shortAddress: shortenAddress(address),
  };
}

function contractLabelForTo(toAddress: string, data: TxReceiptData, fallback?: string) {
  const t = normalizeAddress(toAddress);
  const tryMeta = (meta?: TokenInfo | null) => {
    if (!meta) return null;
    const c = normalizeAddress(meta.contractAddress);
    const alt = normalizeAddress(data.tokenInfoContractAddress ?? undefined);
    if (c !== t && c && alt !== t) return null;
    const name = meta.tokenName?.trim();
    const sym = meta.symbol?.trim();
    if (name && sym) return `${name} (${sym})`;
    return name || sym || null;
  };
  return tryMeta(data.calledContract) ?? tryMeta(data.tokenInfo) ?? fallback;
}

function renderFallbackImage(chainName: string, subtitle: string, accent: string) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#ffffff",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div style={{ width: "100%", height: 14, background: accent, opacity: 0.35 }} />
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "48px 72px",
          }}
        >
          <div
            style={{
              width: "100%",
              flex: 1,
              background: "#f5f5f7",
              borderRadius: 36,
              padding: "44px 52px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 18,
            }}
          >
            <div style={{ fontSize: OG_TEXT.base, fontWeight: 600, color: "#737373" }}>{chainName}</div>
            <div style={{ fontSize: OG_TEXT.displaySub, fontWeight: 700, color: "#0a0a0a", letterSpacing: "-0.03em" }}>
              {subtitle}
            </div>
          </div>
          <div style={{ marginTop: 22, fontSize: OG_TEXT.sm, fontWeight: 500, color: "#737373" }}>
            {SITE_NAME}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}

export default async function Image({
  params,
}: {
  params: Promise<{ chain: string; hash: string }>;
}) {
  const { chain, hash } = await params;
  const chainKey = normalizeChain(chain);
  const network = getReceiptNetwork(chainKey);
  const chainName = getChainDisplayName(chainKey);
  const accent = network?.primaryColor ?? "#414b5c";

  if (!network || !isValidTransactionId(chainKey, hash)) {
    return renderFallbackImage(chainName, formatText(hash, 16) || SITE_NAME, accent);
  }

  let data: TxReceiptData;
  try {
    const normalizedHash = normalizeTransactionId(chainKey, hash);
    const host = (await headers()).get("host");
    data = toReceiptData(await getCachedTxReceipt(chainKey, normalizedHash, host));
  } catch {
    return renderFallbackImage(chainName, formatText(hash, 16), accent);
  }

  const tx = data.transaction;
  const details = data.nativeDetails;
  const statusLabel = getStatusLabel(data.txStatus);
  const statusTheme = getStatusTheme(data.txStatus);
  const pricingTransfer = selectReceiptTransfer(data.transfers, data.tokenInfoContractAddress);
  const transfer = data.type === "contract_call" && !data.swap ? pricingTransfer : undefined;
  const primaryMove = details?.movements.length === 1 ? details.movements[0] : undefined;

  const movementCount = details
    ? details.movements.length
    : data.txStatus === "success"
      ? data.transfers.filter((item) => item.from && item.to && item.value && item.contractAddress).length
      : 0;
  const hasMultipleTransfers = movementCount > 1;
  const entries = details?.entries ?? [];
  const inputs = entries.filter(({ label }) => label === "Input" || label === "Coinbase input").length;
  const outputs = entries.filter(({ label }) => label === "Output").length;
  const balanceChanges = entries.filter(({ label }) => label === "Balance change").length;
  const transactionSummary = hasMultipleTransfers
    ? `${movementCount} transfers`
    : inputs || outputs
      ? `${inputs} ${inputs === 1 ? "input" : "inputs"} · ${outputs} ${outputs === 1 ? "output" : "outputs"}`
      : balanceChanges > 0
        ? `${balanceChanges} balance ${balanceChanges === 1 ? "change" : "changes"}`
        : undefined;

  const { from: fromAddress, to: toAddress } = details
    ? { from: primaryMove?.from ?? details.from, to: primaryMove?.to ?? details.to }
    : receiptParties(tx, transfer);

  const nativeTransfer = data.type === "native_transfer";
  const contract = normalizeAddress(pricingTransfer?.contractAddress);
  const tokenInfo = contract && contract === normalizeAddress(
    data.tokenInfo?.contractAddress ?? data.tokenInfoContractAddress ?? undefined,
  )
    ? data.tokenInfo
    : null;
  const tokenSymbol = primaryMove?.symbol ?? (nativeTransfer
    ? getNativeSymbol(chainKey)
    : (tokenInfo?.symbol ?? pricingTransfer?.tokenSymbol ?? "TOKEN"));
  const tokenDecimals = [pricingTransfer?.tokenDecimal, tokenInfo?.divisor].find(
    (value) => value !== undefined && /^\d{1,2}$/.test(value) && Number(value) <= 80,
  );
  const rawAmount = primaryMove?.amount ?? (nativeTransfer
    ? formatAmount(String(tx.value), "18")
    : tokenDecimals !== undefined
      ? formatAmount(pricingTransfer?.value, tokenDecimals)
      : "-");
  const readableAmount = rawAmount && rawAmount !== "-" ? formatTokenAmount(rawAmount).text : "";

  const rawUsd = primaryMove
    ? formatUsdFromDecimal(primaryMove.amount, data.ethUsd)
    : nativeTransfer
      ? formatUsdFromTokenRaw(String(tx.value), "18", data.ethUsd)
      : tokenDecimals === undefined
        ? ""
        : formatUsdFromTokenRaw(pricingTransfer?.value, tokenDecimals, tokenInfo?.tokenPriceUSD);
  const usdValue = rawUsd && rawUsd !== "-" && !(hasMultipleTransfers && !data.swap)
    ? normalizeUsdText(rawUsd)
    : "";

  const isDeploy = !details && data.type === "contract_creation";
  const isSwap = data.type === "contract_call" && Boolean(data.swap);
  const isTransferLayout = !isSwap && !isDeploy && (nativeTransfer || Boolean(transfer));
  const isContractCall =
    !details &&
    !hasMultipleTransfers &&
    !isDeploy &&
    data.type === "contract_call" &&
    Boolean((toAddress ?? "").trim()) &&
    !isSwap &&
    !isTransferLayout;

  const receiptKind = classifyReceiptKind({
    data,
    isSwap,
    isContractCall,
    isDeploy,
    hasMultipleTransfers,
    hasPrimaryMove: Boolean(primaryMove),
    fromAddress,
    toAddress: isDeploy ? (data.contractAddress ?? toAddress) : toAddress,
  });

  const variant = isSwap
    ? "swap"
    : isContractCall || isDeploy
      ? "contract_call"
      : hasMultipleTransfers || (details && !primaryMove)
        ? "transaction"
        : "token_transfer";

  const kindText = receiptKindLabel(receiptKind);

  const batchMethod = variant === "transaction" && data.functionName
    ? formatOverviewContractMethodPhrase(data.functionName)
    : undefined;
  const methodTitle = isDeploy
    ? "Contract Deploy"
    : isContractCall
      ? formatOverviewContractMethodPhrase(data.functionName, data.functionSelector)
      : batchMethod ?? transactionSummary ?? (details && data.functionName ? formatOverviewContractMethodPhrase(data.functionName) : "Transaction");
  const batchSubtitle = batchMethod && transactionSummary ? transactionSummary : "";

  const resolvedFromAddress =
    hasMultipleTransfers
      ? (typeof tx.from === "string" ? tx.from : fromAddress)
      : receiptKind === "mint" && typeof tx.from === "string" && !isZeroAddress(tx.from)
        ? tx.from
        : fromAddress;
  const resolvedToAddress = isDeploy
    ? (data.contractAddress ?? toAddress)
    : isSwap
      ? (data.swap?.routerAddress ?? toAddress)
      : hasMultipleTransfers
        ? (typeof tx.to === "string" ? tx.to : details?.to)
        : toAddress;

  const fromParty = formatParty(data.from, resolvedFromAddress);
  const rawToParty = formatParty(data.to, resolvedToAddress);
  const toParty = {
    name: isSwap
      ? (data.swap?.dexName ?? rawToParty.name)
      : (isContractCall || (hasMultipleTransfers && !details)) && resolvedToAddress
        ? contractLabelForTo(resolvedToAddress, data, rawToParty.name)
        : rawToParty.name,
    shortAddress: rawToParty.shortAddress,
  };
  const hasFromParty = Boolean(resolvedFromAddress);
  const hasToParty = Boolean(resolvedToAddress);
  const showParties = hasFromParty || hasToParty;
  const utcTime = formatBlockTimestamp(data.blockTimestamp, "utc");
  const timeDisplay = utcTime && utcTime !== "-" ? `${utcTime} UTC` : "";

  const swapFrom = isSwap && data.swap
    ? `${formatTokenAmount(formatAmount(data.swap.fromToken.rawAmount, data.swap.fromToken.decimals)).text} ${data.swap.fromToken.symbol}`
    : "";
  const swapTo = isSwap && data.swap
    ? `${formatTokenAmount(formatAmount(data.swap.toToken.rawAmount, data.swap.toToken.decimals)).text} ${data.swap.toToken.symbol}`
    : "";

  const fonts = await loadOgFonts();
  const fontFamily = fonts.length > 0 ? "Inter, system-ui, sans-serif" : "system-ui, -apple-system, sans-serif";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#ffffff",
          fontFamily,
        }}
      >
        <div
          style={{
            width: "100%",
            height: 14,
            background: accent,
            opacity: 0.4,
          }}
        />
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "42px 72px 32px",
          }}
        >
          <div
            style={{
              width: "100%",
              flex: 1,
              background: "#f5f5f7",
              borderRadius: 36,
              padding: "38px 48px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            {/* Top bar */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "6px 16px",
                    borderRadius: 999,
                    background: statusTheme.bg,
                    color: statusTheme.ink,
                    fontSize: OG_TEXT.sm,
                    fontWeight: 600,
                  }}
                >
                  <div
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: 999,
                      background: statusTheme.dot,
                    }}
                  />
                  <span>{statusLabel}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: OG_TEXT.sm, fontWeight: 500, color: "#737373" }}>
                  <span>{chainName}</span>
                  <span>·</span>
                  <span>{kindText}</span>
                </div>
              </div>
              {timeDisplay ? (
                <div style={{ fontSize: OG_TEXT.sm, fontWeight: 500, color: "#737373" }}>
                  {timeDisplay}
                </div>
              ) : null}
            </div>

            {/* Center headline */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                padding: "16px 0",
              }}
            >
              {variant === "swap" && data.swap ? (
                <>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 18,
                      fontSize: OG_TEXT.displaySub,
                      fontWeight: 700,
                      color: "#0a0a0a",
                      letterSpacing: "-0.03em",
                    }}
                  >
                    <span>{swapFrom}</span>
                    <svg width="32" height="32" viewBox="0 0 16 16" fill="none">
                      <path
                        d="M6 3.75 10.25 8 6 12.25"
                        stroke="#737373"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>{swapTo}</span>
                  </div>
                  {data.swap.dexName?.trim() ? (
                    <div style={{ display: "flex", fontSize: OG_TEXT.sm, fontWeight: 500, color: "#737373" }}>
                      {`on ${data.swap.dexName.trim()}`}
                    </div>
                  ) : null}
                </>
              ) : variant === "contract_call" || variant === "transaction" ? (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontSize: OG_TEXT.displaySub,
                      fontWeight: 700,
                      color: "#0a0a0a",
                      letterSpacing: "-0.03em",
                    }}
                  >
                    {methodTitle}
                  </div>
                  {batchSubtitle ? (
                    <div style={{ display: "flex", fontSize: OG_TEXT.sm, fontWeight: 500, color: "#737373" }}>
                      {batchSubtitle}
                    </div>
                  ) : null}
                </div>
              ) : usdValue ? (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 14,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontSize: OG_TEXT.display,
                      fontWeight: 700,
                      color: "#0a0a0a",
                      letterSpacing: "-0.04em",
                      lineHeight: 1.02,
                    }}
                  >
                    {usdValue}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      gap: 10,
                      fontSize: OG_TEXT.base,
                      fontWeight: 600,
                      color: "#0a0a0a",
                    }}
                  >
                    <span>{readableAmount || "-"}</span>
                    <span style={{ color: "#737373", fontWeight: 500 }}>{tokenSymbol}</span>
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontSize: OG_TEXT.display,
                      fontWeight: 700,
                      color: "#0a0a0a",
                      letterSpacing: "-0.04em",
                      lineHeight: 1.04,
                    }}
                  >
                    {readableAmount || "-"}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontSize: OG_TEXT.base,
                      color: "#737373",
                      fontWeight: 500,
                    }}
                  >
                    {tokenSymbol}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom From -> To */}
            {showParties ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  borderTop: "2px dashed rgba(0, 0, 0, 0.12)",
                  paddingTop: 26,
                  gap: 24,
                  width: "100%",
                }}
              >
                {hasFromParty ? (
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ fontSize: OG_TEXT.sm, fontWeight: 500, color: "#737373" }}>
                      {isDeploy
                        ? "Deployer"
                        : receiptKind === "mint"
                          ? isZeroAddress(resolvedFromAddress)
                            ? "Origin"
                            : "Minter"
                          : "From"}
                    </div>
                    {fromParty.name ? (
                      <div style={{ fontSize: OG_TEXT.base, fontWeight: 600, color: "#0a0a0a" }}>
                        {fromParty.name}
                      </div>
                    ) : null}
                    {fromParty.shortAddress ? (
                      <div
                        style={{
                          fontSize: OG_TEXT.sm,
                          fontWeight: 500,
                          color: fromParty.name ? "#737373" : "#0a0a0a",
                          fontFamily: "monospace",
                        }}
                      >
                        {fromParty.shortAddress}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {hasFromParty && hasToParty ? (
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 999,
                      background: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
                      <path
                        d="M6.25 4.5 9.75 8 6.25 11.5"
                        stroke="#737373"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                ) : null}

                {hasToParty ? (
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: hasFromParty ? "flex-end" : "flex-start",
                      gap: 6,
                    }}
                  >
                    <div style={{ fontSize: OG_TEXT.sm, fontWeight: 500, color: "#737373" }}>
                      {isSwap
                        ? "Router"
                        : isContractCall || isDeploy || (hasMultipleTransfers && !details)
                          ? "Contract"
                          : receiptKind === "mint"
                            ? "Recipient"
                            : receiptKind === "burn"
                              ? "Burn Address"
                              : "To"}
                    </div>
                    {toParty.name ? (
                      <div style={{ fontSize: OG_TEXT.base, fontWeight: 600, color: "#0a0a0a" }}>
                        {toParty.name}
                      </div>
                    ) : null}
                    {toParty.shortAddress ? (
                      <div
                        style={{
                          fontSize: OG_TEXT.sm,
                          fontWeight: 500,
                          color: toParty.name ? "#737373" : "#0a0a0a",
                          fontFamily: "monospace",
                        }}
                      >
                        {toParty.shortAddress}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : (
              <div style={{ height: 8 }} />
            )}
          </div>

          {/* Quiet footer brand */}
          <div
            style={{
              marginTop: 18,
              fontSize: OG_TEXT.sm,
              fontWeight: 500,
              color: "#737373",
            }}
          >
            {SITE_NAME}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      ...(fonts.length > 0 ? { fonts } : {}),
    },
  );
}
