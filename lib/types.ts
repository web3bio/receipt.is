import { parseProfile, type ParsedProfile } from "@/lib/format";

export type JsonRecord = Record<string, unknown>;

export type Erc20Transfer = {
  blockNumber?: string;
  timeStamp?: string;
  hash?: string;
  from?: string;
  to?: string;
  value?: string;
  contractAddress?: string;
  tokenName?: string;
  tokenSymbol?: string;
  tokenDecimal?: string;
  transactionIndex?: string;
};

export type TokenInfo = {
  contractAddress?: string;
  tokenName?: string;
  symbol?: string;
  divisor?: string;
  tokenType?: string;
  tokenPriceUSD?: string;
  image?: string;
};

export type SwapToken = {
  isNative: boolean;
  contractAddress: string | null;
  symbol: string;
  decimals: string;
  rawAmount: string;
  tokenName?: string | null;
  image?: string | null;
};

export type SwapInfo = {
  dexName: string | null;
  dexIcon: string | null;
  routerAddress: string;
  fromToken: SwapToken;
  toToken: SwapToken;
};

export type TxReceiptPayload = {
  chain: string;
  chainId: string;
  hash: string;
  type: string;
  txStatus: string;
  nativeDetails?: NativeReceiptDetails;
  functionName: string | null;
  functionSelector: string | null;
  contractAddress: string | null;
  transaction: JsonRecord;
  receipt: JsonRecord | null;
  block: JsonRecord | null;
  erc20Transfers: { total: number; transfers: Erc20Transfer[] };
  tokenInfo: TokenInfo | null;
  tokenInfoContractAddress: string | null;
  calledContract: TokenInfo | null;
  ethUsd: string | null;
  swap: SwapInfo | null;
  from: JsonRecord;
  to: JsonRecord;
};

type ReceiptTransferData = Pick<Erc20Transfer, "from" | "to" | "value" | "contractAddress" | "tokenSymbol" | "tokenDecimal">;

export type TxReceiptData = Pick<TxReceiptPayload,
  "type" | "txStatus" | "functionName" | "functionSelector" | "contractAddress" |
  "tokenInfo" | "tokenInfoContractAddress" | "calledContract" | "ethUsd" | "swap"
> & {
  transaction: Pick<JsonRecord, "from" | "to" | "value" | "blockNumber">;
  blockTimestamp?: string;
  gasUsed?: string;
  gasPrice?: string;
  transfers: ReceiptTransferData[];
  nativeDetails?: Omit<NativeReceiptDetails, "finalized">;
  from?: ParsedProfile;
  to?: ParsedProfile;
};

function asQuantityString(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

export function toReceiptData(payload: TxReceiptPayload): TxReceiptData {
  const {
    type, txStatus, functionName, functionSelector, contractAddress, tokenInfo,
    tokenInfoContractAddress, calledContract, ethUsd, swap,
  } = payload;
  const { from, to, value, blockNumber } = payload.transaction;
  const details = payload.nativeDetails;
  const timestamp = payload.block?.timestamp;
  return {
    type, txStatus, functionName, functionSelector, contractAddress, tokenInfo,
    tokenInfoContractAddress, calledContract, ethUsd, swap,
    transaction: { from, to, value, blockNumber },
    blockTimestamp: typeof timestamp === "string" ? timestamp : undefined,
    gasUsed: asQuantityString(payload.receipt?.gasUsed),
    gasPrice:
      asQuantityString(payload.receipt?.effectiveGasPrice) ??
      asQuantityString(payload.transaction.gasPrice),
    transfers: payload.erc20Transfers.transfers.map(transfer => {
      const { from, to, value, contractAddress, tokenSymbol, tokenDecimal } = transfer;
      return { from, to, value, contractAddress, tokenSymbol, tokenDecimal };
    }),
    nativeDetails: details && {
      from: details.from,
      to: details.to,
      fee: details.fee,
      explorerUrl: details.explorerUrl,
      movements: details.movements,
      entries: details.entries,
    },
    from: Object.keys(payload.from).length ? parseProfile(payload.from) : undefined,
    to: Object.keys(payload.to).length ? parseProfile(payload.to) : undefined,
  };
}

export type ReceiptMovement = {
  from: string;
  to: string;
  amount: string;
  symbol: string;
};

export type ReceiptEntry = {
  label: string;
  address?: string;
  value?: string;
};

export type NativeReceiptDetails = {
  from?: string;
  to?: string;
  fee?: string;
  explorerUrl?: string;
  movements: ReceiptMovement[];
  entries?: ReceiptEntry[];
  finalized: boolean;
};
