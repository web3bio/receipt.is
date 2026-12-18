import Link from "next/link";

export default function ReceiptFooter() {
  return (
    <footer className="receipt-page-footer">
      <Link href="/">Receipt.is</Link>
      <span>
        Built by{" "}
        <a href="https://web3.bio" target="_blank" rel="noreferrer">
          Web3.bio
        </a>
      </span>
    </footer>
  );
}
