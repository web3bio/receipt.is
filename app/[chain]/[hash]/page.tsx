import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { cache, Suspense, type CSSProperties } from "react";
import ReceiptCard from "@/components/receipt-card";
import ReceiptSkeleton from "@/components/receipt-skeleton";
import {
  getChainDisplayName,
  getReceiptNetwork,
  isNativeChain,
  isValidTransactionId,
  normalizeChain,
  normalizeTransactionId,
  SUPPORTED_CHAINS,
} from "@/lib/chain";
import { getPublicRpcUrl } from "@/lib/evm-rpc";
import { formatBlockTimestampRelative } from "@/lib/format";
import {
  buildFallbackReceiptMetadata,
  buildReceiptMetadata,
  SITE_NAME,
} from "@/lib/receipt-metadata";
import { NETWORK_UNAVAILABLE_ERROR, receiptErrorMessage } from "@/lib/tx-errors";
import { getCachedTxReceipt } from "@/lib/tx-receipt-cache";
import { toReceiptData, type TxReceiptData } from "@/lib/types";

type PageProps = {
  params: Promise<{
    chain: string;
    hash: string;
  }>;
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

const loadReceiptForRequest = cache(
  async (chainKey: string, normalizedHash: string): Promise<TxReceiptData> => {
    const apiKey = process.env.ETHERSCAN_API_KEY;
    const host = (await headers()).get("host");
    return toReceiptData(await getCachedTxReceipt(chainKey, normalizedHash, apiKey, host));
  },
);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { chain, hash } = await params;
  const chainKey = normalizeChain(chain);

  if (!getReceiptNetwork(chainKey)) {
    return {
      title: "Unsupported Network",
      description: `Network '${chain}' is not supported by ${SITE_NAME}.`,
      robots: { index: false, follow: false },
    };
  }

  const chainName = getChainDisplayName(chainKey);
  if (!isValidTransactionId(chainKey, hash)) {
    return {
      title: `Invalid ${chainName} Transaction`,
      description: `The provided transaction ID is not valid for ${chainName}.`,
      robots: { index: false, follow: false },
    };
  }

  const normalizedHash = normalizeTransactionId(chainKey, hash);
  const canonicalPath = `/${encodeURIComponent(chainKey)}/${encodeURIComponent(normalizedHash)}`;
  const apiKey = process.env.ETHERSCAN_API_KEY;

  if (!isNativeChain(chainKey) && !getPublicRpcUrl(chainKey) && !apiKey) {
    return buildFallbackReceiptMetadata(chainKey, hash, canonicalPath);
  }

  try {
    const receiptData = await loadReceiptForRequest(chainKey, normalizedHash);
    return buildReceiptMetadata(chainKey, hash, receiptData, canonicalPath);
  } catch {
    return buildFallbackReceiptMetadata(chainKey, hash, canonicalPath);
  }
}

function ErrorState({ message }: { message: string }) {
  return (
    <article className="receipt-document">
      <section className="receipt-error-tile" role="alert">
        <h1 className="receipt-error-title">Unable to load receipt</h1>
        <p className="receipt-error-message">{message}</p>
        <Link href="/" className="capsule capsule-quiet capsule--sm">
          <svg className="capsule-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M12.5 8h-9m0 0 3.5-3.5M3.5 8 7 11.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Back to home</span>
        </Link>
      </section>
    </article>
  );
}

async function TxContent({ chain, hash }: { chain: string; hash: string }) {
  const chainKey = normalizeChain(chain);

  if (!getReceiptNetwork(chainKey)) {
    return (
      <ErrorState
        message={`Unsupported chain '${chain}'. Supported: ${SUPPORTED_CHAINS.join(", ")}.`}
      />
    );
  }

  if (!isValidTransactionId(chainKey, hash)) {
    return <ErrorState message="Invalid transaction ID for this network." />;
  }

  const apiKey = process.env.ETHERSCAN_API_KEY;
  if (!isNativeChain(chainKey) && !getPublicRpcUrl(chainKey) && !apiKey) {
    return <ErrorState message={NETWORK_UNAVAILABLE_ERROR} />;
  }

  let receiptData: TxReceiptData;
  try {
    const normalizedHash = normalizeTransactionId(chainKey, hash);
    receiptData = await loadReceiptForRequest(chainKey, normalizedHash);
  } catch (error) {
    return <ErrorState message={receiptErrorMessage(error)} />;
  }

  const relativeTime = formatBlockTimestampRelative(receiptData.blockTimestamp);
  return <ReceiptCard chain={chainKey} hash={hash} data={receiptData} relativeTime={relativeTime} />;
}

export default async function TxPage({ params }: PageProps) {
  const { chain, hash } = await params;

  const chainKey = normalizeChain(chain);
  const network = getReceiptNetwork(chainKey);
  const theme = network
    ? ({
        "--receipt-chain-color": network.primaryColor,
        "--receipt-chain-bg": network.bgColor,
        "--receipt-network-icon": `url("/kit/${network.icon}")`,
      } as CSSProperties)
    : undefined;

  return (
    <div className="receipt-chain-scope" data-chain={chainKey} style={theme}>
      <div className="receipt-band receipt-band--chain" aria-hidden="true" />
      {network ? (
        <div className="receipt-chain-crest" aria-hidden="true">
          <span className="receipt-chain-crest-icon" />
        </div>
      ) : null}
      <main className="receipt-main">
        <Suspense fallback={<ReceiptSkeleton />}>
          <TxContent chain={chain} hash={hash} />
        </Suspense>
      </main>
    </div>
  );
}
