"use client";

import { useState } from "react";
import { formatTokenAmount } from "@/lib/format";

export default function ReceiptTokenAmount({ amount }: { amount: string }) {
  const [expanded, setExpanded] = useState(false);
  const { text, approximate, smallZeros } = formatTokenAmount(amount);

  if (smallZeros) {
    return (
      <span title={amount}>
        {approximate ? "≈" : null}
        {smallZeros.sign}0.0
        <sub className="receipt-zero-sub">{smallZeros.zeroCount}</sub>
        {smallZeros.significant}
      </span>
    );
  }

  const shortened = approximate || (text.includes("e") && text !== amount);
  if (!shortened) return <>{text}</>;

  const displayLabel = approximate ? `≈${text}` : text;
  return (
    <button
      type="button"
      className="receipt-token-amount-toggle"
      aria-expanded={expanded}
      aria-label={expanded ? `Show shortened amount, ${amount}` : `Show exact amount, ${displayLabel}`}
      title={amount}
      onClick={() => setExpanded((value) => !value)}
    >
      {expanded ? amount : displayLabel}
    </button>
  );
}
