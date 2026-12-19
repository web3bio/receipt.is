"use client";

import { useState, type ReactNode } from "react";
import ReceiptTokenAmount from "@/components/receipt-token-amount";

type OverviewVariant = "contract_call" | "token_transfer" | "swap" | "transaction";

export type SwapTokenView = {
  amount: string;
  symbol: string;
  imageUrl?: string | null;
  fallbackImageUrl?: string | null;
};

export type OverviewCardProps = {
  variant: OverviewVariant;
  kindLabelText?: string;
  statusLabel: string;
  statusClass: string;
  methodPhrase?: string;
  metaSummary?: string;
  transactionNote?: string;
  usdValue: string;
  amount: string;
  tokenSymbol: string;
  tokenLogoUrl?: string | null;
  tokenLogoFallbackUrl?: string | null;
  relativeTime: string;
  localTimeText?: string;
  chainName?: string;
  dexName?: string | null;
  dexIcon?: string | null;
  swap?: { from: SwapTokenView; to: SwapTokenView } | null;
  children?: ReactNode;
};

function TokenLogo({
  src,
  fallbackSrc,
}: {
  src?: string | null;
  fallbackSrc?: string | null;
}) {
  const primary = src?.trim() || null;
  const secondary = fallbackSrc?.trim() && fallbackSrc.trim() !== primary
    ? fallbackSrc.trim()
    : null;
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const current = stage === 0 ? (primary ?? secondary) : stage === 1 ? (primary ? secondary : null) : null;

  if (!current) return null;

  return (
    <span className="receipt-token-strip">
      <img
        src={current}
        alt=""
        width={20}
        height={20}
        onError={() => setStage((prev) => (prev === 0 ? 1 : 2))}
      />
    </span>
  );
}

function normalizeUsdHeadline(raw: string) {
  return raw
    .trim()
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^<\s*US\$/i, "< $")
    .replace(/^US\$/i, "$");
}

function UsdPriceRow({ value }: { value: string }) {
  const norm = normalizeUsdHeadline(value);
  const lt = norm.match(/^<\s*\$(.*)$/);
  if (lt) {
    return (
      <p className="receipt-overview-price" aria-label={norm}>
        <span className="receipt-overview-price-prefix">&lt;</span>
        <span className="receipt-overview-price-dollar">$</span>
        <span className="receipt-overview-price-digits">{lt[1].trim()}</span>
      </p>
    );
  }
  const gt = norm.match(/^>\s*\$(.*)$/);
  if (gt) {
    return (
      <p className="receipt-overview-price" aria-label={norm}>
        <span className="receipt-overview-price-prefix">&gt;</span>
        <span className="receipt-overview-price-dollar">$</span>
        <span className="receipt-overview-price-digits">{gt[1].trim()}</span>
      </p>
    );
  }
  const approx = norm.match(/^~\s*\$(.*)$/);
  if (approx) {
    return (
      <p className="receipt-overview-price" aria-label={norm}>
        <span className="receipt-overview-price-prefix">~</span>
        <span className="receipt-overview-price-dollar">$</span>
        <span className="receipt-overview-price-digits">{approx[1].trim()}</span>
      </p>
    );
  }
  const dollars = norm.match(/^\$(.*)$/);
  if (dollars) {
    return (
      <p className="receipt-overview-price" aria-label={norm}>
        <span className="receipt-overview-price-dollar">$</span>
        <span className="receipt-overview-price-digits">{dollars[1].trim()}</span>
      </p>
    );
  }
  const dollarIdx = norm.indexOf("$");
  if (dollarIdx >= 0) {
    return (
      <p className="receipt-overview-price" aria-label={norm}>
        {dollarIdx > 0 ? (
          <span className="receipt-overview-price-digits">{norm.slice(0, dollarIdx)}</span>
        ) : null}
        <span className="receipt-overview-price-dollar">$</span>
        <span className="receipt-overview-price-digits">{norm.slice(dollarIdx + 1)}</span>
      </p>
    );
  }
  return (
    <p className="receipt-overview-price" aria-label={norm}>
      <span className="receipt-overview-price-digits">{norm}</span>
    </p>
  );
}

function SwapTokenInline({ token }: { token: SwapTokenView }) {
  return (
    <span className="receipt-overview-amount">
      <TokenLogo src={token.imageUrl} fallbackSrc={token.fallbackImageUrl} />
      <strong>
        <ReceiptTokenAmount amount={token.amount} />
      </strong>
      <span className="receipt-overview-symbol">{token.symbol}</span>
    </span>
  );
}

function kindLabel(variant: OverviewVariant) {
  switch (variant) {
    case "swap":
      return "Swap";
    case "contract_call":
      return "Contract call";
    case "transaction":
      return "Transaction";
    default:
      return "Transfer";
  }
}

function RelativeTime({
  relativeTime,
  localTimeText,
}: {
  relativeTime: string;
  localTimeText?: string;
}) {
  const tip = localTimeText?.trim();
  if (!tip) {
    return <span className="receipt-hero-time">{relativeTime}</span>;
  }
  return (
    <span className="receipt-hero-time-tip" tabIndex={0}>
      <span className="receipt-hero-time receipt-hero-time--interactive">{relativeTime}</span>
      <span className="receipt-tooltip" role="tooltip">
        {tip}
      </span>
    </span>
  );
}

export default function OverviewSection({
  variant,
  kindLabelText,
  statusLabel,
  statusClass,
  methodPhrase,
  metaSummary,
  transactionNote,
  usdValue,
  amount,
  tokenSymbol,
  tokenLogoUrl,
  tokenLogoFallbackUrl,
  relativeTime,
  localTimeText,
  chainName,
  dexName,
  dexIcon,
  swap,
  children,
}: OverviewCardProps) {
  const price = usdValue.trim();
  const hasPrice = Boolean(price && price !== "-");
  const hasRelativeTime = Boolean(relativeTime && relativeTime !== "-");
  const title = (methodPhrase ?? "").trim() || "Contract";
  const swapDex = variant === "swap" && swap ? dexName?.trim() : "";
  const summary = metaSummary?.trim() || "";
  const displayKind = kindLabelText?.trim() || kindLabel(variant);
  const showMeta = Boolean(swapDex || summary || transactionNote);

  return (
    <section className="receipt-hero" data-variant={variant}>
      <div className="receipt-hero-top">
        <span className="receipt-hero-kind">
          <span className={`receipt-status ${statusClass}`}>{statusLabel}</span>
          {chainName ? <span>{chainName}</span> : null}
          <span>{chainName ? `· ${displayKind}` : displayKind}</span>
        </span>
        {hasRelativeTime ? (
          <RelativeTime relativeTime={relativeTime} localTimeText={localTimeText} />
        ) : null}
      </div>

      <div className="receipt-hero-headline">
        {hasPrice ? <UsdPriceRow value={price} /> : null}

        {variant === "swap" && swap ? (
          <div
            className={`receipt-hero-primary-row${hasPrice ? "" : " receipt-hero-primary-row--standalone"}`}
          >
            <SwapTokenInline token={swap.from} />
            <span className="receipt-overview-swap-arrow" aria-hidden="true">
              <svg viewBox="0 0 16 16" fill="none">
                <path
                  d="M6 3.75 10.25 8 6 12.25"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <SwapTokenInline token={swap.to} />
          </div>
        ) : variant === "transaction" ? (
          <div className="receipt-hero-primary-row receipt-hero-primary-row--standalone">
            <span className="receipt-overview-method">
              {title === "Contract" ? "Transaction" : title}
            </span>
          </div>
        ) : variant === "contract_call" ? (
          <div className="receipt-hero-primary-row receipt-hero-primary-row--standalone">
            <span className="receipt-overview-method">{title}</span>
          </div>
        ) : (
          <div
            className={`receipt-hero-primary-row${hasPrice ? "" : " receipt-hero-primary-row--standalone"}`}
          >
            <span className="receipt-overview-amount">
              <TokenLogo src={tokenLogoUrl} fallbackSrc={tokenLogoFallbackUrl} />
              <strong>
                <ReceiptTokenAmount amount={amount} />
              </strong>
              <span className="receipt-overview-symbol">{tokenSymbol}</span>
            </span>
          </div>
        )}
      </div>

      {showMeta ? (
        <p className="receipt-hero-meta">
          {summary ? <span>{summary}</span> : null}
          {summary && swapDex ? <span aria-hidden="true">·</span> : null}
          {swapDex ? (
            <span className="receipt-overview-dex">
              <span>on</span>
              {dexIcon ? (
                <img
                  className="receipt-overview-dex-icon"
                  src={dexIcon}
                  alt=""
                  width={15}
                  height={15}
                />
              ) : null}
              <span className="receipt-overview-chain">{swapDex}</span>
            </span>
          ) : null}
          {transactionNote ? <span>{transactionNote}</span> : null}
        </p>
      ) : null}

      {children ? <div className="receipt-hero-parties">{children}</div> : null}
    </section>
  );
}
