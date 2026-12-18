import type { Metadata } from "next";
import Image from "next/image";
import {
  getChainDisplayName,
  getReceiptNetwork,
  SUPPORTED_CHAINS,
} from "@/lib/chain";
import ReceiptFooter from "@/components/receipt-footer";
import ReceiptLookup from "@/components/receipt-lookup";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default function Home() {
  const chains = SUPPORTED_CHAINS.map((key) => {
    const network = getReceiptNetwork(key);
    return {
      key,
      label: getChainDisplayName(key),
      icon: network?.icon ? `/kit/${network.icon}` : null,
    };
  });

  return (
    <>
      <div className="receipt-band" aria-hidden="true" />
      <main className="receipt-main">
        <header className="receipt-header">
          <h1 className="receipt-brand">Receipt.is</h1>
          <span className="receipt-header-link">{chains.length} networks</span>
        </header>

        <div className="receipt-intro-copy">
          <p>
            <strong>
              Clean, human-readable receipts for on-chain transactions.
            </strong>{" "}
            Open any transaction at <code>/[chain]/[transactionId]</code> to
            view resolved identities, token amounts, USD values, and swap
            summaries.
          </p>
          <p>
            For example, <code>/ethereum/0xabc...64-hex-chars</code> or paste a
            transaction ID below to inspect it directly.
          </p>
        </div>

        <ReceiptLookup
          chains={chains.map(({ key, label }) => ({ key, label }))}
        />

        <section
          className="receipt-section"
          aria-labelledby="supported-networks-heading"
        >
          <h2 id="supported-networks-heading" className="receipt-section-title">
            Supported networks
          </h2>
          <ul className="receipt-chains-grid">
            {chains.map((item) => (
              <li key={item.key} className="receipt-chain-chip">
                {item.icon ? (
                  <Image
                    src={item.icon}
                    alt=""
                    width={14}
                    height={14}
                    unoptimized
                  />
                ) : null}
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </section>

        <ReceiptFooter />
      </main>
    </>
  );
}
