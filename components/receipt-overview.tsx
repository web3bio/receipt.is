"use client";

import ReceiptAvatar from "@/components/receipt-avatar";
import ReceiptTokenAmount from "@/components/receipt-token-amount";

type OverviewVariant = "contract_call" | "token_transfer" | "swap" | "transaction";

export type SwapTokenView = {
  amount: string;
  symbol: string;
  imageUrl?: string | null;
};

export type OverviewCardProps = {
  variant: OverviewVariant;
  statusLabel: string;
  statusClass: string;
  methodPhrase?: string;
  transactionNote?: string;
  usdValue: string;
  amount: string;
  tokenSymbol: string;
  tokenLogoUrl?: string | null;
  relativeTime: string;
  localTimeText?: string;
  fromIdentityText: string;
  fromAvatarUrl?: string | null;
  toIdentityText: string;
  toAvatarUrl?: string | null;
  chainName?: string;
  dexName?: string | null;
  dexIcon?: string | null;
  swap?: { from: SwapTokenView; to: SwapTokenView } | null;
};

function IdentityInline({
  label,
  avatarUrl,
}: {
  label: string;
  avatarUrl?: string | null;
}) {
  return (
    <span className="receipt-identity">
      <ReceiptAvatar
        className="receipt-avatar-inline"
        label={label}
        avatarUrl={avatarUrl}
      />
      <span className="receipt-identity-text">{label}</span>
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
      {token.imageUrl ? (
        <span className="receipt-token-strip">
          <img src={token.imageUrl} alt="" width={20} height={20} />
        </span>
      ) : null}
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
  statusLabel,
  statusClass,
  methodPhrase,
  transactionNote,
  usdValue,
  amount,
  tokenSymbol,
  tokenLogoUrl,
  relativeTime,
  localTimeText,
  fromIdentityText,
  fromAvatarUrl,
  toIdentityText,
  toAvatarUrl,
  chainName,
  dexName,
  dexIcon,
  swap,
}: OverviewCardProps) {
  const price = usdValue.trim();
  const hasPrice = Boolean(price && price !== "-");
  const hasRelativeTime = Boolean(relativeTime && relativeTime !== "-");
  const title = (methodPhrase ?? "").trim() || "Contract";

  return (
    <section className="receipt-hero" data-variant={variant}>
      <div className="receipt-hero-top">
        <span className="receipt-hero-kind">
          <span className="receipt-hero-network-icon" aria-hidden="true" />
          {chainName ? <span>{chainName}</span> : null}
          <span>{chainName ? `· ${kindLabel(variant)}` : kindLabel(variant)}</span>
        </span>
        <span className={`receipt-status ${statusClass}`}>{statusLabel}</span>
      </div>

      <div className="receipt-hero-headline">
        {hasPrice ? <UsdPriceRow value={price} /> : null}

        {variant === "swap" && swap ? (
          <div
            className={`receipt-hero-primary-row${hasPrice ? "" : " receipt-hero-primary-row--standalone"}`}
          >
            <SwapTokenInline token={swap.from} />
            <span className="receipt-overview-swap-arrow" aria-hidden="true">
              →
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
            <span className="receipt-overview-method-badge">Function</span>
          </div>
        ) : (
          <div
            className={`receipt-hero-primary-row${hasPrice ? "" : " receipt-hero-primary-row--standalone"}`}
          >
            <span className="receipt-overview-amount">
              {tokenLogoUrl ? (
                <span className="receipt-token-strip">
                  <img src={tokenLogoUrl} alt="" width={20} height={20} />
                </span>
              ) : null}
              <strong>
                <ReceiptTokenAmount amount={amount} />
              </strong>
              <span className="receipt-overview-symbol">{tokenSymbol}</span>
            </span>
          </div>
        )}
      </div>

      {variant === "swap" && swap ? (
        <p className="receipt-hero-copy">
          <span className="receipt-overview-prep">Swapped by</span>
          <IdentityInline label={fromIdentityText} avatarUrl={fromAvatarUrl} />
          {dexName?.trim() ? (
            <>
              <span className="receipt-overview-prep">on</span>
              <span className="receipt-overview-dex">
                {dexIcon ? (
                  <img
                    className="receipt-overview-dex-icon"
                    src={dexIcon}
                    alt=""
                    width={15}
                    height={15}
                  />
                ) : null}
                <span className="receipt-overview-chain">{dexName}</span>
              </span>
            </>
          ) : null}
          {hasRelativeTime ? (
            <RelativeTime relativeTime={relativeTime} localTimeText={localTimeText} />
          ) : null}
        </p>
      ) : variant === "transaction" ? (
        transactionNote || hasRelativeTime ? (
          <p className="receipt-hero-copy">
            {transactionNote ? <span>{transactionNote}</span> : null}
            {hasRelativeTime ? (
              <RelativeTime relativeTime={relativeTime} localTimeText={localTimeText} />
            ) : null}
          </p>
        ) : null
      ) : variant === "contract_call" ? (
        <p className="receipt-hero-copy">
          <span className="receipt-overview-prep">Called by</span>
          <IdentityInline label={fromIdentityText} avatarUrl={fromAvatarUrl} />
          <span className="receipt-overview-prep">on</span>
          <IdentityInline label={toIdentityText} avatarUrl={toAvatarUrl} />
          {hasRelativeTime ? (
            <RelativeTime relativeTime={relativeTime} localTimeText={localTimeText} />
          ) : null}
        </p>
      ) : (
        <p className="receipt-hero-copy">
          <span className="receipt-overview-prep">Sent from</span>
          <IdentityInline label={fromIdentityText} avatarUrl={fromAvatarUrl} />
          <span className="receipt-overview-prep">to</span>
          <IdentityInline label={toIdentityText} avatarUrl={toAvatarUrl} />
          {hasRelativeTime ? (
            <RelativeTime relativeTime={relativeTime} localTimeText={localTimeText} />
          ) : null}
        </p>
      )}
    </section>
  );
}
