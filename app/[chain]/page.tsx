import type { Metadata } from "next";
import { notFound } from "next/navigation";
import TxPage, { generateMetadata as generateTxMetadata } from "@/app/[chain]/[hash]/page";
import { isValidTxHash } from "@/lib/chain";

type PageProps = {
  params: Promise<{
    chain: string;
  }>;
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

function isEthereumHashPath(value: string) {
  return isValidTxHash(value) || value.startsWith("0x");
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { chain: hash } = await params;
  if (!isEthereumHashPath(hash)) {
    return {};
  }
  return generateTxMetadata({
    params: Promise.resolve({ chain: "ethereum", hash }),
  });
}

export default async function EthereumTxPage({ params }: PageProps) {
  const { chain: hash } = await params;
  if (!isEthereumHashPath(hash)) {
    notFound();
  }
  return TxPage({
    params: Promise.resolve({ chain: "ethereum", hash }),
  });
}
