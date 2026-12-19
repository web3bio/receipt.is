import type { Metadata } from "next";
import {
  getChainDisplayName,
  getNativeSymbol,
  normalizeAddress,
  SUPPORTED_CHAINS,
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
  type ParsedProfile,
} from "@/lib/format";
import { classifyReceiptKind, receiptKindLabel } from "@/lib/receipt-kind";
import { receiptParties, selectReceiptTransfer } from "@/lib/receipt-transfer";
import type { TokenInfo, TxReceiptData } from "@/lib/types";

export const SITE_NAME = "Receipt.is";
export const SITE_URL = "https://receipt.is";
export const SITE_TITLE = "Receipt.is — Human-Readable On-Chain Transaction Receipts";
export const SITE_DESCRIPTION = `Clean, shareable receipts for on-chain transactions across ${SUPPORTED_CHAINS.length} networks — with resolved Web3 identities, token amounts, USD values, and swap summaries.`;

function normalizeUsd(raw: string) {
  return raw
    .trim()
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^<\s*US\$/i, "< $")
    .replace(/^US\$/i, "$");
}

function isSameAsAddress(candidate: string | undefined, address: string | undefined) {
  if (!candidate) return true;
  const trimmed = candidate.trim();
  if (!trimmed) return true;
  if (/^0x[a-fA-F0-9]{16,}$/.test(trimmed)) return true;
  if (address && trimmed.toLowerCase() === address.trim().toLowerCase()) return true;
  return false;
}

function formatPartyLabel(profile: ParsedProfile | undefined, fallbackAddress?: string, native = false) {
  const addressValue = fallbackAddress ?? profile?.address ?? undefined;
  const rawIdentity = profile?.identity?.trim();
  const rawDisplayName = profile?.displayName?.trim();
  if (!isSameAsAddress(rawIdentity, addressValue) && rawIdentity) return rawIdentity;
  if (!isSameAsAddress(rawDisplayName, addressValue) && rawDisplayName) return rawDisplayName;
  if (!addressValue) return undefined;
  return native || /^0x[a-fA-F0-9]+$/.test(addressValue)
    ? formatText(addressValue, 12)
    : addressValue;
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
    if (name) return name;
    if (sym) return sym;
    return null;
  };
  return tryMeta(data.calledContract) ?? tryMeta(data.tokenInfo) ?? fallback;
}

function formatReadableAmount(raw: string) {
  if (!raw || raw === "-") return "";
  return formatTokenAmount(raw).text;
}

function buildSocialMetadata(title: string, description: string, canonicalPath?: string): Metadata {
  return {
    title,
    description,
    ...(canonicalPath ? { alternates: { canonical: canonicalPath } } : {}),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      ...(canonicalPath ? { url: canonicalPath } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export function buildFallbackReceiptMetadata(
  chainKey: string,
  hash: string,
  canonicalPath?: string,
): Metadata {
  const chainName = getChainDisplayName(chainKey);
  const shortHash = formatText(hash, 14);
  const title = `${chainName} Transaction ${shortHash}`;
  const description = `View transaction ${shortHash} on ${chainName} with ${SITE_NAME} — resolved identities, token amounts, USD values, and swap summaries.`;
  return buildSocialMetadata(title, description, canonicalPath);
}

export function buildReceiptMetadata(
  chainKey: string,
  hash: string,
  data: TxReceiptData,
  canonicalPath: string,
): Metadata {
  const chainName = getChainDisplayName(chainKey);
  const shortHash = formatText(hash, 14);
  const tx = data.transaction;
  const statusLabel = getStatusLabel(data.txStatus);
  const details = data.nativeDetails;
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
  const readableAmount = formatReadableAmount(rawAmount);

  const rawUsd = primaryMove
    ? formatUsdFromDecimal(primaryMove.amount, data.ethUsd)
    : nativeTransfer
      ? formatUsdFromTokenRaw(String(tx.value), "18", data.ethUsd)
      : tokenDecimals === undefined
        ? ""
        : formatUsdFromTokenRaw(pricingTransfer?.value, tokenDecimals, tokenInfo?.tokenPriceUSD);
  const usdValue = rawUsd && rawUsd !== "-" ? normalizeUsd(rawUsd) : "";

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

  const fromLabel = formatPartyLabel(data.from, fromAddress, Boolean(details));
  const toLabel = formatPartyLabel(data.to, toAddress, Boolean(details));

  const utcTime = formatBlockTimestamp(data.blockTimestamp, "utc");
  const timeSuffix = utcTime && utcTime !== "-" ? ` · ${utcTime} UTC` : "";

  if (isDeploy) {
    const deployedAddr = data.contractAddress ? formatText(data.contractAddress, 14) : undefined;
    const title = `Contract Deploy on ${chainName}`;
    const byPart = fromLabel ? ` by ${fromLabel}` : "";
    const contractPart = deployedAddr ? ` (${deployedAddr})` : "";
    const description = `${statusLabel} contract deployment${contractPart}${byPart} on ${chainName}${timeSuffix}.`;
    return buildSocialMetadata(title, description, canonicalPath);
  }

  if (isSwap && data.swap) {
    const fromAmt = formatReadableAmount(formatAmount(data.swap.fromToken.rawAmount, data.swap.fromToken.decimals));
    const toAmt = formatReadableAmount(formatAmount(data.swap.toToken.rawAmount, data.swap.toToken.decimals));
    const fromPair = `${fromAmt ? `${fromAmt} ` : ""}${data.swap.fromToken.symbol}`;
    const toPair = `${toAmt ? `${toAmt} ` : ""}${data.swap.toToken.symbol}`;
    const dexPart = data.swap.dexName?.trim() ? ` on ${data.swap.dexName.trim()}` : "";
    const byPart = fromLabel ? ` by ${fromLabel}` : "";
    const title = `Swap ${fromPair} → ${toPair} on ${chainName}`;
    const description = `${statusLabel} swap of ${fromPair} for ${toPair}${dexPart}${byPart} on ${chainName}${timeSuffix}.`;
    return buildSocialMetadata(title, description, canonicalPath);
  }

  if (isContractCall) {
    const methodPhrase = formatOverviewContractMethodPhrase(data.functionName, data.functionSelector);
    const targetLabel = toAddress ? contractLabelForTo(toAddress, data, toLabel) : toLabel;
    const kindWord = receiptKindLabel(receiptKind);
    const title = methodPhrase !== "Contract"
      ? `${methodPhrase} on ${chainName}`
      : `${kindWord} on ${chainName}`;
    const callerPart = fromLabel ? ` by ${fromLabel}` : "";
    const targetPart = targetLabel ? ` on ${targetLabel}` : "";
    const methodDetail = methodPhrase !== "Contract" ? ` (${methodPhrase})` : "";
    const description = `${statusLabel} ${kindWord.toLowerCase()}${methodDetail}${callerPart}${targetPart} on ${chainName}${timeSuffix}.`;
    return buildSocialMetadata(title, description, canonicalPath);
  }

  if (hasMultipleTransfers || (details && !primaryMove)) {
    const methodPhrase = data.functionName
      ? formatOverviewContractMethodPhrase(data.functionName)
      : undefined;
    const summary = transactionSummary ?? methodPhrase;
    const title = methodPhrase
      ? `${methodPhrase} on ${chainName}`
      : `${chainName} Transaction ${shortHash}`;
    const summaryPart = summary ? ` (${summary})` : "";
    const partyPart = fromLabel && toLabel
      ? ` from ${fromLabel} to ${toLabel}`
      : fromLabel
        ? ` by ${fromLabel}`
        : "";
    const description = `${statusLabel} ${chainName} transaction${summaryPart}${partyPart}${timeSuffix}.`;
    return buildSocialMetadata(title, description, canonicalPath);
  }

  const amountPart = readableAmount ? `${readableAmount} ${tokenSymbol}` : tokenSymbol;
  const usdPart = usdValue ? ` (${usdValue})` : "";
  const actionWord = receiptKindLabel(receiptKind);
  const title = readableAmount
    ? `${amountPart} ${actionWord} on ${chainName}`
    : `${chainName} ${actionWord} ${shortHash}`;
  const partyPart = fromLabel && toLabel
    ? ` from ${fromLabel} to ${toLabel}`
    : fromLabel
      ? ` from ${fromLabel}`
      : toLabel
        ? ` to ${toLabel}`
        : "";
  const description = `${statusLabel} ${actionWord.toLowerCase()} of ${amountPart}${usdPart}${partyPart} on ${chainName}${timeSuffix}.`;
  return buildSocialMetadata(title, description, canonicalPath);
}
