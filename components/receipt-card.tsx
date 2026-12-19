"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  getChainDisplayName,
  getExplorerTxUrl,
  getNativeSymbol,
  getSmoldappTokenLogoUrl,
  normalizeAddress,
} from "@/lib/chain";
import {
  formatAmount,
  formatBlockNumberReadable,
  formatBlockTimestamp,
  formatGwei,
  formatIntegerGrouped,
  formatOverviewContractMethodPhrase,
  formatText,
  formatUsdFromDecimal,
  formatUsdFromTokenRaw,
  getStatusClass,
  getStatusLabel,
  normalizeUsdText,
  parseQuantityBigInt,
  type BlockTimestampMode,
  type ParsedProfile,
} from "@/lib/format";
import { classifyReceiptKind, isZeroAddress, receiptKindLabel } from "@/lib/receipt-kind";
import { receiptParties, selectReceiptTransfer } from "@/lib/receipt-transfer";
import type {
  ReceiptMovement,
  SwapToken,
  TokenInfo,
  TxReceiptData,
} from "@/lib/types";
import OverviewSection from "@/components/receipt-overview";
import AddressSection from "@/components/receipt-address";
import ReceiptFooter from "@/components/receipt-footer";
import ReceiptSurface from "@/components/receipt-surface";
import ReceiptTokenAmount from "@/components/receipt-token-amount";

type ProfileView = {
  identityText: string;
  partyName?: string;
  partyHandle?: string;
  addressValue?: string;
  avatarUrl?: string | null;
};

function formatAddressDisplay(value: string | undefined, compact: boolean) {
  if (!value) return "-";
  return compact || /^0x[a-fA-F0-9]+$/.test(value)
    ? formatText(value, 12)
    : value;
}

function isSameAsAddress(
  candidate: string | undefined,
  address: string | undefined,
) {
  if (!candidate) return true;
  const trimmed = candidate.trim();
  if (!trimmed) return true;
  if (/^0x[a-fA-F0-9]{16,}$/.test(trimmed)) return true;
  if (address && trimmed.toLowerCase() === address.trim().toLowerCase())
    return true;
  return false;
}

function buildProfileView(
  profile: ParsedProfile | undefined,
  fallbackAddress?: string,
  native = false,
): ProfileView {
  const addressValue = fallbackAddress ?? profile?.address ?? undefined;
  const identityText = formatAddressDisplay(
    profile?.identity ?? fallbackAddress,
    native,
  );
  const avatarIdentity = fallbackAddress || profile?.identity;
  const fallbackAvatar =
    !native && avatarIdentity
      ? `https://api.web3.bio/avatar/${encodeURIComponent(avatarIdentity)}`
      : null;
  const rawDisplayName = profile?.displayName?.trim();
  const rawIdentity = profile?.identity?.trim();
  const cleanDisplayName = !isSameAsAddress(rawDisplayName, addressValue)
    ? rawDisplayName
    : undefined;
  const cleanHandle = !isSameAsAddress(rawIdentity, addressValue)
    ? rawIdentity
    : undefined;
  const partyName = cleanDisplayName ?? cleanHandle;
  const partyHandle =
    cleanDisplayName &&
    cleanHandle &&
    cleanDisplayName.toLowerCase() !== cleanHandle.toLowerCase()
      ? cleanHandle
      : undefined;

  return {
    identityText,
    partyName,
    partyHandle,
    addressValue,
    avatarUrl: profile?.avatar ?? fallbackAvatar,
  };
}

function ShareButton() {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const onShare = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2500);
  };

  return (
    <button
      type="button"
      className="capsule capsule-quiet capsule--sm"
      onClick={onShare}
    >
      {copied ? (
        <svg
          className="capsule-icon"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3.5 8.5 6.5 11.5 12.5 4.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg
          className="capsule-icon"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M8 2.5v7.5M5.25 5.25 8 2.5l2.75 2.75"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M3 9.5v2.75A1.25 1.25 0 0 0 4.25 13.5h7.5A1.25 1.25 0 0 0 13 12.25V9.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      <span>{copied ? "Link copied" : "Share receipt"}</span>
    </button>
  );
}

function CopyIconButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const onCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2500);
  };

  return (
    <button
      type="button"
      className="receipt-icon-copy-btn"
      onClick={onCopy}
      aria-label={copied ? `Copied ${label}` : `Copy ${label}`}
      title={copied ? "Copied" : `Copy ${label}`}
    >
      {copied ? (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M3.5 8.5 6.5 11.5 12.5 4.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect
            x="5.5"
            y="5.5"
            width="7.5"
            height="7.5"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
      )}
    </button>
  );
}

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <li className="receipt-detail-row" data-detail={label}>
      <span className="receipt-detail-label">{label}</span>
      <span className="receipt-detail-value">{value}</span>
    </li>
  );
}

function DetailAmount({ value }: { value: string }) {
  const match = /^([+-]?\d+(?:\.\d+)?)(.*)$/.exec(value);
  if (!match) return <>{value}</>;
  const [, amount, unit] = match;
  return (
    <>
      <ReceiptTokenAmount amount={amount} />
      {unit}
    </>
  );
}

function contractLabelForTo(
  toAddress: string,
  data: TxReceiptData,
  fallback: string,
) {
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

function avatarForTo(
  toAddress: string,
  data: TxReceiptData,
  fallback: string | null | undefined,
) {
  const t = normalizeAddress(toAddress);
  const fromMeta = (meta?: TokenInfo | null) => {
    if (!meta?.image?.trim()) return null;
    const c = normalizeAddress(meta.contractAddress);
    const alt = normalizeAddress(data.tokenInfoContractAddress ?? undefined);
    if (c === t || (!c && alt === t)) return meta.image;
    return null;
  };
  return fromMeta(data.calledContract) ?? fromMeta(data.tokenInfo) ?? fallback;
}

// The browser's timezone becomes available after the first render hydrates.
const subscribeToHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const TIME_MODES: { value: BlockTimestampMode; label: string }[] = [
  { value: "local", label: "Local" },
  { value: "utc", label: "UTC" },
  { value: "unix", label: "Unix" },
];

function TimeDropdown({
  blockTs,
  hydrated,
  mode,
  onChange,
}: {
  blockTs?: string;
  hydrated: boolean;
  mode: BlockTimestampMode;
  onChange: (mode: BlockTimestampMode) => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const values: Record<BlockTimestampMode, string> = {
    local: hydrated ? formatBlockTimestamp(blockTs, "local") : "-",
    utc: formatBlockTimestamp(blockTs, "utc"),
    unix: formatBlockTimestamp(blockTs, "unix"),
  };

  const activeMode =
    TIME_MODES.find((item) => item.value === mode) ?? TIME_MODES[0];
  const currentText = values[mode].trim() || "-";

  const onCopyTime = async () => {
    if (!currentText || currentText === "-") return;
    await navigator.clipboard.writeText(currentText);
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 2000);
  };

  if (!blockTs) {
    return <span className="receipt-detail-time-main">-</span>;
  }

  return (
    <div className="receipt-time-menu" ref={rootRef}>
      <button
        type="button"
        className="receipt-time-copy"
        onClick={onCopyTime}
        aria-label={
          copied ? "Copied timestamp" : `Copy ${activeMode.label} timestamp`
        }
        title={copied ? "Copied" : "Click to copy"}
      >
        <span className="receipt-detail-time-main">
          {copied ? "Copied" : currentText}
        </span>
      </button>
      <button
        type="button"
        className="receipt-time-trigger-badge"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Time format: ${activeMode.label}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>{activeMode.label}</span>
        <svg
          className="receipt-time-trigger-chevron"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3 4.5 6 7.5 9 4.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open ? (
        <div
          className="receipt-time-popover"
          role="menu"
          aria-label="Time display mode"
        >
          {TIME_MODES.map((item) => {
            const active = item.value === mode;
            return (
              <button
                key={item.value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                className="receipt-time-option"
                onClick={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
              >
                <span className="receipt-time-option-label">{item.label}</span>
                <span
                  className={
                    item.value === "unix"
                      ? "receipt-time-option-value receipt-time-option-value--mono"
                      : "receipt-time-option-value"
                  }
                >
                  {values[item.value]}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export default function ReceiptCard({
  chain,
  hash,
  data,
  relativeTime,
}: {
  chain: string;
  hash: string;
  data: TxReceiptData;
  relativeTime: string;
}) {
  const [timeMode, setTimeMode] = useState<BlockTimestampMode>("local");
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    getClientSnapshot,
    getServerSnapshot,
  );
  const tx = data.transaction;
  const txStatus = data.txStatus;
  const pricingTransfer = selectReceiptTransfer(
    data.transfers,
    data.tokenInfoContractAddress,
  );
  const transfer =
    data.type === "contract_call" && !data.swap ? pricingTransfer : undefined;
  const details = data.nativeDetails;
  const primaryMove =
    details?.movements.length === 1 ? details.movements[0] : undefined;
  const movements =
    details?.movements ??
    (txStatus === "success"
      ? data.transfers.flatMap((item): ReceiptMovement[] => {
          const { from, to, value, contractAddress } = item;
          if (!from || !to || !value || !contractAddress) return [];
          const contract = normalizeAddress(contractAddress);
          const matchesToken =
            contract ===
            normalizeAddress(
              data.tokenInfo?.contractAddress ??
                data.tokenInfoContractAddress ??
                undefined,
            );
          const swapToken = [data.swap?.fromToken, data.swap?.toToken].find(
            (token) => token?.contractAddress === contract,
          );
          const decimals =
            item.tokenDecimal ??
            swapToken?.decimals ??
            (matchesToken ? data.tokenInfo?.divisor : undefined);
          if (
            !decimals ||
            !/^\d{1,2}$/.test(decimals) ||
            Number(decimals) > 80
          ) {
            return [
              {
                from,
                to,
                amount: value,
                symbol: `base units (${contractAddress})`,
              },
            ];
          }
          const symbol =
            item.tokenSymbol ||
            swapToken?.symbol ||
            (matchesToken ? data.tokenInfo?.symbol : undefined);
          return [
            {
              from,
              to,
              amount: formatAmount(value, decimals),
              symbol: symbol || contractAddress,
            },
          ];
        })
      : []);
  const transferCount = movements.length;
  const hasMultipleTransfers = transferCount > 1;
  const entries = details?.entries ?? [];
  const inputs = entries.filter(
    ({ label }) => label === "Input" || label === "Coinbase input",
  ).length;
  const outputs = entries.filter(({ label }) => label === "Output").length;
  const balanceChanges = entries.filter(
    ({ label }) => label === "Balance change",
  ).length;
  const transactionSummary = hasMultipleTransfers
    ? `${transferCount} transfers`
    : inputs || outputs
      ? `${inputs} ${inputs === 1 ? "input" : "inputs"} · ${outputs} ${outputs === 1 ? "output" : "outputs"}`
      : balanceChanges > 0
        ? `${balanceChanges} balance ${balanceChanges === 1 ? "change" : "changes"}`
        : undefined;
  const { from: fromAddress, to: toAddress } = details
    ? {
        from: primaryMove?.from ?? details.from,
        to: primaryMove?.to ?? details.to,
      }
    : receiptParties(tx, transfer);
  const nativeTransfer = data.type === "native_transfer";
  const contract = normalizeAddress(pricingTransfer?.contractAddress);
  const tokenInfo =
    contract &&
    contract ===
      normalizeAddress(
        data.tokenInfo?.contractAddress ??
          data.tokenInfoContractAddress ??
          undefined,
      )
      ? data.tokenInfo
      : null;
  const tokenSymbol =
    primaryMove?.symbol ??
    (nativeTransfer
      ? getNativeSymbol(chain)
      : (tokenInfo?.symbol ?? pricingTransfer?.tokenSymbol ?? "TOKEN"));
  const tokenDecimals = [
    pricingTransfer?.tokenDecimal,
    tokenInfo?.divisor,
  ].find(
    (value) =>
      value !== undefined && /^\d{1,2}$/.test(value) && Number(value) <= 80,
  );
  const amount =
    primaryMove?.amount ??
    (nativeTransfer
      ? formatAmount(String(tx.value), "18")
      : tokenDecimals !== undefined
        ? formatAmount(pricingTransfer?.value, tokenDecimals)
        : "-");
  const blockTs = data.blockTimestamp;
  const localTimeText = hydrated ? formatBlockTimestamp(blockTs, "local") : "";
  const blockNumRaw = tx.blockNumber as string | undefined;
  const blockNumberReadable = formatBlockNumberReadable(blockNumRaw);
  const blockNumberDisplay =
    blockNumberReadable === "-"
      ? "-"
      : txStatus === "success"
        ? `${blockNumberReadable} (Confirmed)`
        : blockNumberReadable;
  const explorerUrl = details?.explorerUrl ?? getExplorerTxUrl(chain, hash);
  const usdValue = primaryMove
    ? formatUsdFromDecimal(primaryMove.amount, data.ethUsd)
    : nativeTransfer
      ? formatUsdFromTokenRaw(String(tx.value), "18", data.ethUsd)
      : tokenDecimals === undefined
        ? ""
        : formatUsdFromTokenRaw(
            pricingTransfer?.value,
            tokenDecimals,
            tokenInfo?.tokenPriceUSD,
          );
  const tokenLogoUrl = nativeTransfer
    ? getSmoldappTokenLogoUrl(chain)
    : getSmoldappTokenLogoUrl(chain, pricingTransfer?.contractAddress);
  const tokenLogoFallbackUrl = nativeTransfer
    ? (data.tokenInfo?.image ?? null)
    : (tokenInfo?.image ?? null);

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

  const overviewVariant = isSwap
    ? "swap"
    : isContractCall || isDeploy
      ? "contract_call"
      : hasMultipleTransfers || (details && !primaryMove)
        ? "transaction"
        : "token_transfer";

  const chainDisplayName = getChainDisplayName(chain);

  const swapView = useMemo(() => {
    const swap = data.swap;
    if (!swap) return null;
    const view = (t: SwapToken) => ({
      amount: formatAmount(t.rawAmount, t.decimals),
      symbol: t.symbol,
      imageUrl: getSmoldappTokenLogoUrl(
        chain,
        t.isNative ? null : t.contractAddress,
      ),
      fallbackImageUrl: t.image ?? null,
    });
    return {
      from: view(swap.fromToken),
      to: view(swap.toToken),
      dexName: swap.dexName,
      dexIcon: swap.dexIcon,
      routerAddress: swap.routerAddress,
    };
  }, [chain, data.swap]);

  const swapUsd = useMemo(() => {
    const swap = data.swap;
    if (!swap) return null;
    const STABLES = new Set(["USDC", "USDT", "DAI", "USDS", "PYUSD", "FDUSD", "BUSD", "TUSD"]);
    const tryToken = (t: SwapToken) => {
      if (t.isNative && data.ethUsd) {
        return formatUsdFromTokenRaw(t.rawAmount, t.decimals, data.ethUsd);
      }
      if (
        t.contractAddress &&
        normalizeAddress(t.contractAddress) === normalizeAddress(data.tokenInfo?.contractAddress) &&
        data.tokenInfo?.tokenPriceUSD
      ) {
        return formatUsdFromTokenRaw(t.rawAmount, t.decimals, data.tokenInfo.tokenPriceUSD);
      }
      if (STABLES.has(t.symbol.trim().toUpperCase())) {
        return formatUsdFromTokenRaw(t.rawAmount, t.decimals, "1");
      }
      return "-";
    };
    const candidate = [tryToken(swap.fromToken), tryToken(swap.toToken)].find(
      (v) => v && v !== "-",
    );
    return candidate ? normalizeUsdText(candidate) : null;
  }, [data.ethUsd, data.swap, data.tokenInfo]);

  const batchMethodPhrase =
    overviewVariant === "transaction" && data.functionName
      ? formatOverviewContractMethodPhrase(data.functionName)
      : undefined;

  const resolvedFromAddress =
    hasMultipleTransfers
      ? (typeof tx.from === "string" ? tx.from : fromAddress)
      : receiptKind === "mint" && typeof tx.from === "string" && !isZeroAddress(tx.from)
        ? tx.from
        : fromAddress;
  const resolvedToAddress = isDeploy
    ? (data.contractAddress ?? toAddress)
    : isSwap
      ? (swapView?.routerAddress ?? toAddress)
      : hasMultipleTransfers
        ? (typeof tx.to === "string" ? tx.to : details?.to)
        : toAddress;

  const partyFromProfile = buildProfileView(
    data.from,
    resolvedFromAddress,
    Boolean(details),
  );
  const partyToProfile = buildProfileView(
    data.to,
    resolvedToAddress,
    Boolean(details),
  );

  const hasFromParty = Boolean(resolvedFromAddress);
  const hasToParty = Boolean(resolvedToAddress);
  const showParties = hasFromParty || hasToParty;
  const showActivity = hasMultipleTransfers || entries.length > 0;

  const evmFee = useMemo(() => {
    if (details) return null;
    const gasUsed = parseQuantityBigInt(data.gasUsed);
    const gasPrice = parseQuantityBigInt(data.gasPrice);
    if (gasUsed === null || gasPrice === null) return null;
    const feeWei = (gasUsed * gasPrice).toString();
    const amount = formatAmount(feeWei, "18");
    const symbol = getNativeSymbol(chain);
    const rawUsd = formatUsdFromTokenRaw(feeWei, "18", data.ethUsd);
    const usd = rawUsd && rawUsd !== "-" ? normalizeUsdText(rawUsd) : null;
    const gasUsedText = formatIntegerGrouped(data.gasUsed);
    const gasPriceGwei = formatGwei(data.gasPrice);
    return { amount, symbol, usd, gasUsedText, gasPriceGwei };
  }, [chain, data.ethUsd, data.gasPrice, data.gasUsed, details]);

  return (
    <ReceiptSurface>
      <header className="receipt-header">
        <span />
        <ShareButton />
      </header>

      <OverviewSection
        variant={overviewVariant}
        kindLabelText={receiptKindLabel(receiptKind)}
        statusLabel={getStatusLabel(txStatus)}
        statusClass={getStatusClass(txStatus)}
        methodPhrase={
          isDeploy
            ? "Contract Deploy"
            : isContractCall
              ? formatOverviewContractMethodPhrase(
                  data.functionName,
                  data.functionSelector,
                )
              : (batchMethodPhrase ??
                transactionSummary ??
                (details
                  ? formatOverviewContractMethodPhrase(data.functionName)
                  : undefined))
        }
        metaSummary={
          isSwap
            ? swapUsd
              ? `≈ ${swapUsd}`
              : undefined
            : batchMethodPhrase && transactionSummary
              ? transactionSummary
              : undefined
        }
        transactionNote={
          details &&
          !primaryMove &&
          !transactionSummary &&
          !fromAddress &&
          !toAddress
            ? "No transfer details available"
            : undefined
        }
        usdValue={
          usdValue === "-" || isSwap || isDeploy || (hasMultipleTransfers && !isSwap)
            ? ""
            : usdValue
        }
        amount={amount}
        tokenSymbol={tokenSymbol}
        tokenLogoUrl={tokenLogoUrl}
        tokenLogoFallbackUrl={tokenLogoFallbackUrl}
        relativeTime={relativeTime}
        localTimeText={localTimeText !== "-" ? localTimeText : undefined}
        chainName={chainDisplayName}
        dexName={isSwap ? (swapView?.dexName ?? null) : null}
        dexIcon={isSwap ? (swapView?.dexIcon ?? null) : null}
        swap={
          isSwap && swapView ? { from: swapView.from, to: swapView.to } : null
        }
      >
        {showParties ? (
          <>
            {hasFromParty ? (
              <AddressSection
                title={
                  isDeploy
                    ? "Deployer"
                    : receiptKind === "mint"
                      ? isZeroAddress(resolvedFromAddress)
                        ? "Origin"
                        : "Minter"
                      : "From"
                }
                name={
                  isZeroAddress(resolvedFromAddress) && !partyFromProfile.partyName
                    ? "Zero Address"
                    : partyFromProfile.partyName
                }
                handle={partyFromProfile.partyHandle}
                address={partyFromProfile.addressValue ?? resolvedFromAddress}
                avatarUrl={partyFromProfile.avatarUrl}
              />
            ) : null}
            {hasFromParty && hasToParty ? (
              <div className="receipt-flow-divider" aria-hidden="true">
                <span className="receipt-flow-line" />
                <span className="receipt-flow-arrow">
                  <svg viewBox="0 0 16 16" fill="none">
                    <path
                      d="M4.5 6.25 8 9.75 11.5 6.25"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="receipt-flow-line" />
              </div>
            ) : null}
            {hasToParty ? (
              <AddressSection
                title={
                  isSwap
                    ? "Router"
                    : isContractCall || isDeploy || (hasMultipleTransfers && !details)
                      ? "Contract"
                      : receiptKind === "mint"
                        ? "Recipient"
                        : receiptKind === "burn"
                          ? "Burn Address"
                          : "To"
                }
                name={
                  isSwap
                    ? (swapView?.dexName ?? partyToProfile.partyName)
                    : (isContractCall || (hasMultipleTransfers && !details)) && resolvedToAddress
                      ? contractLabelForTo(
                          resolvedToAddress,
                          data,
                          partyToProfile.partyName ?? "",
                        ) || undefined
                      : partyToProfile.partyName
                }
                handle={
                  isContractCall || isDeploy || isSwap || (hasMultipleTransfers && !details)
                    ? undefined
                    : partyToProfile.partyHandle
                }
                address={resolvedToAddress ?? partyToProfile.addressValue}
                avatarUrl={
                  isSwap && swapView?.dexIcon
                    ? swapView.dexIcon
                    : (isContractCall || (hasMultipleTransfers && !details)) && resolvedToAddress
                      ? avatarForTo(resolvedToAddress, data, partyToProfile.avatarUrl)
                      : partyToProfile.avatarUrl
                }
              />
            ) : null}
          </>
        ) : null}
      </OverviewSection>

      {showActivity ? (
        <section
          className="receipt-section"
          aria-labelledby="receipt-activity-heading"
        >
          <h2 id="receipt-activity-heading" className="receipt-section-title">
            {hasMultipleTransfers ? `Transfers (${transferCount})` : "Activity"}
          </h2>
          <div className="receipt-list-tile">
            <ul className="receipt-detail-list">
              {hasMultipleTransfers &&
                movements.map((move, index) => (
                  <DetailRow
                    key={`move-${index}`}
                    label={`Transfer ${index + 1}`}
                    value={
                      <>
                        <span>
                          <ReceiptTokenAmount amount={move.amount} />{" "}
                          {move.symbol}
                        </span>
                        <span className="receipt-transfer-route">
                          <span title={move.from}>{formatText(move.from, 14)}</span>
                          <svg
                            className="receipt-transfer-arrow"
                            viewBox="0 0 16 16"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M6 3.75 10.25 8 6 12.25"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                          <span title={move.to}>{formatText(move.to, 14)}</span>
                        </span>
                      </>
                    }
                  />
                ))}
              {entries.map((entry, index) => (
                <DetailRow
                  key={`entry-${index}`}
                  label={entry.label}
                  value={
                    entry.value ? (
                      <>
                        <DetailAmount value={entry.value} />
                        {entry.address && ` · ${entry.address}`}
                      </>
                    ) : (
                      entry.address || "-"
                    )
                  }
                />
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section
        className="receipt-section"
        aria-labelledby="receipt-details-heading"
      >
        <h2 id="receipt-details-heading" className="receipt-section-title">
          Details
        </h2>
        <div className="receipt-list-tile">
          <ul className="receipt-detail-list">
            <li className="receipt-detail-row">
              <span className="receipt-detail-label">Time</span>
              <div className="receipt-detail-time">
                <TimeDropdown
                  blockTs={blockTs}
                  hydrated={hydrated}
                  mode={timeMode}
                  onChange={setTimeMode}
                />
              </div>
            </li>
            <DetailRow
              label="Network"
              value={
                <span className="receipt-detail-network">
                  {chainDisplayName}
                </span>
              }
            />
            <DetailRow label="Block" value={blockNumberDisplay} />
            {details?.fee ? (
              <DetailRow
                label="Fee"
                value={<DetailAmount value={details.fee} />}
              />
            ) : evmFee ? (
              <DetailRow
                label="Fee"
                value={
                  <>
                    <span>
                      <ReceiptTokenAmount amount={evmFee.amount} />{" "}
                      {evmFee.symbol}
                      {evmFee.usd ? (
                        <span className="receipt-detail-muted">
                          {" "}
                          ({evmFee.usd})
                        </span>
                      ) : null}
                    </span>
                    {evmFee.gasUsedText ? (
                      <span className="receipt-detail-sub">
                        {evmFee.gasUsedText} gas
                        {evmFee.gasPriceGwei ? ` · ${evmFee.gasPriceGwei}` : ""}
                      </span>
                    ) : null}
                  </>
                }
              />
            ) : null}
            <li className="receipt-detail-row receipt-detail-row--hash">
              <span className="receipt-detail-label">Transaction Hash</span>
              <span className="receipt-detail-value">
                <span className="receipt-detail-hash-wrap">
                  <span
                    className="receipt-detail-hash"
                    style={
                      hash.length > 36
                        ? { maxWidth: `${Math.ceil(hash.length / 2)}ch` }
                        : undefined
                    }
                  >
                    {hash}
                  </span>
                  <CopyIconButton value={hash} label="transaction hash" />
                </span>
              </span>
            </li>
          </ul>
        </div>
      </section>

      {explorerUrl ? (
        <div className="receipt-actions receipt-actions--bottom">
          <a
            className="capsule capsule-quiet capsule--sm"
            href={explorerUrl}
            target="_blank"
            rel="noreferrer"
          >
            <svg
              className="capsule-icon"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M6.5 3.5H4.25A1.25 1.25 0 0 0 3 4.75v7A1.25 1.25 0 0 0 4.25 13h7a1.25 1.25 0 0 0 1.25-1.25V9.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M9.5 3H13v3.5M13 3 7.5 8.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>View on Explorer</span>
          </a>
        </div>
      ) : null}

      <ReceiptFooter />
    </ReceiptSurface>
  );
}
