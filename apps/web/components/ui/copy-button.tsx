"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/cn";

/** Copy-to-clipboard with a transient 1.5s "Copied" state. */
export function CopyButton({
  value,
  label,
  className,
}: {
  value: string;
  label: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return; // Clipboard unavailable — do not fake success.
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={copied ? "Copied" : `Copy ${label}`}
      className={cn(
        "inline-grid size-7 place-items-center rounded-md border border-edge text-ink-muted transition-colors duration-100 hover:border-edge-strong hover:text-ink",
        className,
      )}
    >
      {copied ? <Check className="size-3.5 text-phosphor" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
    </button>
  );
}
