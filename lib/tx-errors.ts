export const NETWORK_UNAVAILABLE_ERROR =
  "This network is temporarily unavailable.";

const RATE_LIMIT_RE = /rate\s*limit|too many requests|http 429/i;
const CREDENTIAL_RE = /etherscan_api_key|api\s*key|apikey|missing transaction data source/i;

export function receiptErrorStatus(error: unknown): number {
  if (!(error instanceof Error)) return 502;
  if (error.message === "Transaction not found.") return 404;
  if (RATE_LIMIT_RE.test(error.message)) return 429;
  if (
    error.message === "Transaction receipt or block is temporarily unavailable." ||
    CREDENTIAL_RE.test(error.message)
  ) {
    return 503;
  }
  return 502;
}

export function receiptErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) {
    return "Unable to fetch transaction data from the network right now. Please try again later.";
  }
  if (error.message === "Transaction not found.") {
    return error.message;
  }
  if (error.message === "Transaction receipt or block is temporarily unavailable.") {
    return error.message;
  }
  if (RATE_LIMIT_RE.test(error.message)) {
    return "The network data provider is temporarily rate-limited. Please try again shortly.";
  }
  if (CREDENTIAL_RE.test(error.message)) {
    return NETWORK_UNAVAILABLE_ERROR;
  }
  return "Unable to fetch transaction data from the network right now. Please try again later.";
}
