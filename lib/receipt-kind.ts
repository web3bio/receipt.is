import { normalizeAddress } from "@/lib/chain";
import type { TxReceiptData } from "@/lib/types";

export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
export const DEAD_ADDRESS = "0x000000000000000000000000000000000000dead";

export type ReceiptKind =
  | "transfer"
  | "swap"
  | "approve"
  | "mint"
  | "burn"
  | "wrap"
  | "unwrap"
  | "deploy"
  | "contract_call"
  | "transaction";

const APPROVE_SELECTORS = new Set([
  "0x095ea7b3", // approve(address,uint256)
  "0xa22cb465", // setApprovalForAll(address,bool)
  "0x39509351", // increaseAllowance(address,uint256)
  "0xa457c2d7", // decreaseAllowance(address,uint256)
  "0xd505accf", // permit(...)
]);

const WRAP_SELECTORS = new Set(["0xd0e30db0"]); // deposit()
const UNWRAP_SELECTORS = new Set(["0x2e1a7d4d"]); // withdraw(uint256)

export function isZeroAddress(address?: string | null) {
  return normalizeAddress(address ?? undefined) === ZERO_ADDRESS;
}

export function isBurnAddress(address?: string | null) {
  const norm = normalizeAddress(address ?? undefined);
  return norm === ZERO_ADDRESS || norm === DEAD_ADDRESS;
}

export function classifyReceiptKind({
  data,
  isSwap,
  isContractCall,
  isDeploy,
  hasMultipleTransfers,
  hasPrimaryMove,
  fromAddress,
  toAddress,
}: {
  data: TxReceiptData;
  isSwap: boolean;
  isContractCall: boolean;
  isDeploy: boolean;
  hasMultipleTransfers: boolean;
  hasPrimaryMove: boolean;
  fromAddress?: string;
  toAddress?: string;
}): ReceiptKind {
  if (isDeploy) return "deploy";
  if (isSwap) return "swap";
  if (hasMultipleTransfers || (Boolean(data.nativeDetails) && !hasPrimaryMove)) {
    return "transaction";
  }

  const fnLower = (data.functionName ?? "").split("(")[0].trim().toLowerCase();
  const selector = (data.functionSelector ?? "").trim().toLowerCase();

  if (isContractCall) {
    if (
      APPROVE_SELECTORS.has(selector) ||
      fnLower === "approve" ||
      fnLower === "setapprovalforall" ||
      fnLower === "permit" ||
      fnLower === "increaseallowance" ||
      fnLower === "decreaseallowance"
    ) {
      return "approve";
    }
    if (WRAP_SELECTORS.has(selector) && data.transaction.value && data.transaction.value !== "0x0" && data.transaction.value !== "0") {
      return "wrap";
    }
    if (UNWRAP_SELECTORS.has(selector)) {
      return "unwrap";
    }
    return "contract_call";
  }

  if (isZeroAddress(fromAddress)) return "mint";
  if (isBurnAddress(toAddress)) return "burn";

  return "transfer";
}

export function receiptKindLabel(kind: ReceiptKind): string {
  switch (kind) {
    case "swap":
      return "Swap";
    case "approve":
      return "Approve";
    case "mint":
      return "Mint";
    case "burn":
      return "Burn";
    case "wrap":
      return "Wrap";
    case "unwrap":
      return "Unwrap";
    case "deploy":
      return "Deploy";
    case "contract_call":
      return "Contract call";
    case "transaction":
      return "Transaction";
    default:
      return "Transfer";
  }
}
