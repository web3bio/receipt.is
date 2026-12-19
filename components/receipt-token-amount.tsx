import { formatTokenAmount } from "@/lib/format";

export default function ReceiptTokenAmount({ amount }: { amount: string }) {
  const { text, smallZeros } = formatTokenAmount(amount);

  if (smallZeros) {
    return (
      <span title={amount}>
        {smallZeros.sign}0.0
        <sub className="receipt-zero-sub">{smallZeros.zeroCount}</sub>
        {smallZeros.significant}
      </span>
    );
  }

  return <span title={text !== amount ? amount : undefined}>{text}</span>;
}
