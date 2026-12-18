"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type ChainOption = {
  key: string;
  label: string;
};

export default function ReceiptLookup({ chains }: { chains: ChainOption[] }) {
  const router = useRouter();
  const [chain, setChain] = useState(chains[0]?.key ?? "ethereum");
  const [hash, setHash] = useState("");

  const trimmed = hash.trim();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trimmed) return;
    router.push(`/${encodeURIComponent(chain)}/${encodeURIComponent(trimmed)}`);
  }

  return (
    <form className="receipt-lookup" onSubmit={onSubmit}>
      <div className="receipt-lookup-row">
        <select
          className="receipt-select"
          aria-label="Network"
          value={chain}
          onChange={(e) => setChain(e.target.value)}
        >
          {chains.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
            </option>
          ))}
        </select>
        <input
          className="receipt-input receipt-input--mono"
          type="text"
          value={hash}
          onChange={(e) => setHash(e.target.value)}
          placeholder="Paste transaction hash or ID..."
          aria-label="Transaction hash or ID"
          spellCheck={false}
          autoComplete="off"
        />
      </div>
      <div className="receipt-lookup-foot">
        <span className="receipt-lookup-hint">
          Opens /{chain}/&lt;transactionId&gt;
        </span>
        <button
          type="submit"
          className="capsule capsule-quiet capsule--sm"
          disabled={!trimmed}
          style={!trimmed ? { opacity: 0.45, cursor: "default" } : undefined}
        >
          <svg className="capsule-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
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
          <span>Open receipt</span>
        </button>
      </div>
    </form>
  );
}
