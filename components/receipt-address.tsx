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

function formatSymmetricalParts(value: string, sideChars: number | null) {
  const has0x = value.startsWith("0x");
  const body = has0x ? value.slice(2) : value;
  const edge = 4;

  if (body.length <= edge * 2) {
    return {
      prefix: value,
      leftMid: "",
      truncated: false,
      rightMid: "",
      suffix: "",
    };
  }

  const prefix = (has0x ? "0x" : "") + body.slice(0, edge);
  const suffix = body.slice(-edge);

  if (sideChars === null || sideChars * 2 >= body.length) {
    return {
      prefix,
      leftMid: body.slice(edge, -edge),
      truncated: false,
      rightMid: "",
      suffix,
    };
  }

  const side = Math.max(edge, sideChars);
  return {
    prefix,
    leftMid: body.slice(edge, side),
    truncated: true,
    rightMid: body.slice(-side, -edge),
    suffix,
  };
}

function FormattedAddress({ value }: { value: string }) {
  const rowRef = useRef<HTMLSpanElement | null>(null);
  const [sideChars, setSideChars] = useState<number | null>(8);

  useEffect(() => {
    const el = rowRef.current;
    if (!el || !value) return;
    const container = el.parentElement?.parentElement;
    if (!container) return;

    let cancelled = false;
    const update = () => {
      if (cancelled) return;
      const style = getComputedStyle(el);
      const fontSize = Number.parseFloat(style.fontSize) || 12;
      const letterSpacing = Number.parseFloat(style.letterSpacing) || 0;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      let charWidth = fontSize * 0.6 + letterSpacing;
      if (ctx) {
        ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        charWidth = ctx.measureText("0123456789abcdef").width / 16 + letterSpacing;
      }
      if (charWidth <= 0) return;

      // Reserve space for the adjacent copy button (20px) + row gap (4px).
      const available = Math.max(0, container.clientWidth - 24);
      const maxChars = Math.floor(available / charWidth);
      const has0x = value.startsWith("0x");
      const bodyLen = has0x ? value.length - 2 : value.length;

      if (maxChars >= value.length) {
        setSideChars(null);
        return;
      }
      const overhead = (has0x ? 2 : 0) + 1; // "0x" + "…"
      const nextSide = Math.max(4, Math.min(Math.floor(bodyLen / 2), Math.floor((maxChars - overhead) / 2)));
      setSideChars(nextSide);
    };

    update();
    document.fonts?.ready.then(update).catch(() => {});
    const observer = new ResizeObserver(update);
    observer.observe(container);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [value]);

  if (!value) return <>-</>;
  const { prefix, leftMid, truncated, rightMid, suffix } = formatSymmetricalParts(value, sideChars);

  return (
    <span ref={rowRef} className="receipt-address-inner">
      <span className="receipt-address-edge">{prefix}</span>
      {leftMid ? <span className="receipt-address-mid">{leftMid}</span> : null}
      {truncated ? <span className="receipt-address-mid">…</span> : null}
      {rightMid ? <span className="receipt-address-mid">{rightMid}</span> : null}
      {suffix ? <span className="receipt-address-edge">{suffix}</span> : null}
    </span>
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
