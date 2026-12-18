"use client";

import { useEffect, useRef, useState } from "react";
import ReceiptAvatar from "@/components/receipt-avatar";

type AddressCardProps = {
  title: string;
  name?: string;
  handle?: string;
  address?: string;
  avatarUrl?: string | null;
};

function CopyIconButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const onCopy = async () => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2500);
  };

  return (
    <button
      type="button"
      className="receipt-icon-copy-btn"
      onClick={onCopy}
      aria-label={copied ? "Copied address" : "Copy address"}
      title={copied ? "Copied" : "Copy address"}
    >
      {copied ? (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M3.5 8.5 6.5 11.5 12.5 4.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect
            x="5.5"
            y="5.5"
            width="7.5"
            height="7.5"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
      )}
    </button>
  );
}

function splitAddressParts(value: string) {
  if (value.length <= 12) {
    return { prefix: value, middle: "", suffix: "" };
  }
  return {
    prefix: value.slice(0, 6),
    middle: value.slice(6, -4),
    suffix: value.slice(-4),
  };
}

function FormattedAddress({ value }: { value: string }) {
  if (!value) return <>-</>;
  const { prefix, middle, suffix } = splitAddressParts(value);
  if (!middle) {
    return <span className="receipt-address-edge">{prefix}</span>;
  }
  return (
    <>
      <span className="receipt-address-edge">{prefix}</span>
      <span className="receipt-address-mid">…</span>
      <span className="receipt-address-edge">{suffix}</span>
    </>
  );
}

export default function AddressSection({
  title,
  name,
  handle,
  address,
  avatarUrl,
}: AddressCardProps) {
  const fullAddress = address?.trim() ?? "";
  const primaryName = name?.trim() || "";
  const secondaryHandle =
    handle?.trim() && handle.trim().toLowerCase() !== primaryName.toLowerCase()
      ? handle.trim()
      : "";
  const hasName = Boolean(primaryName);

  return (
    <div className="receipt-party">
      <p className="receipt-party-label">{title}</p>
      <div className="receipt-party-body">
        <ReceiptAvatar
          className="receipt-avatar-squircle"
          label={primaryName || fullAddress || "na"}
          avatarUrl={avatarUrl}
        />
        <div className="receipt-party-info">
          {hasName ? (
            <>
              <div className="receipt-party-name-row">
                <p className="receipt-party-name" title={primaryName}>
                  {primaryName}
                </p>
                {secondaryHandle ? (
                  <span className="receipt-party-handle" title={secondaryHandle}>
                    {secondaryHandle}
                  </span>
                ) : null}
              </div>
              {fullAddress ? (
                <div className="receipt-party-address-row">
                  <p className="receipt-party-address" title={fullAddress}>
                    <FormattedAddress value={fullAddress} />
                  </p>
                  <CopyIconButton value={fullAddress} />
                </div>
              ) : null}
            </>
          ) : (
            <div className="receipt-party-address-row">
              <p className="receipt-party-address receipt-party-address--solo" title={fullAddress}>
                <FormattedAddress value={fullAddress} />
              </p>
              {fullAddress ? <CopyIconButton value={fullAddress} /> : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
