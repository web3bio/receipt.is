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
          className="capsule capsule-primary"
          disabled={!trimmed}
          style={!trimmed ? { opacity: 0.45, cursor: "default" } : undefined}
        >
          <span>Open receipt</span>
          <span className="capsule-arrow" aria-hidden="true">→</span>
        </button>
      </div>
    </form>
  );
}
