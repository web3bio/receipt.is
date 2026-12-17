import type { ReactNode } from "react";

export default function ReceiptSurface({ children }: { children: ReactNode }) {
  return <article className="receipt-document">{children}</article>;
}
