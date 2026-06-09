"use client";

import { Check, Copy } from "lucide-react";
import { useCopyToClipboard } from "@/lib/hooks";
import { useToast } from "../ToastProvider";
import { cn } from "@/lib/utils";

export function CopyButton({
  value,
  label,
  className,
  silent = false,
}: {
  value: string;
  label?: string;
  className?: string;
  silent?: boolean;
}) {
  const { copied, copy } = useCopyToClipboard();
  const toast = useToast();
  const isCopied = copied !== null;

  return (
    <button
      type="button"
      onClick={async (e) => {
        e.preventDefault();
        const ok = await copy(value, label ?? value);
        if (!silent) {
          if (ok) toast.success("Copied to clipboard");
          else toast.error("Couldn't copy. Try again.");
        }
      }}
      aria-label={isCopied ? "Copied" : "Copy to clipboard"}
      className={cn(
        "text-ink-subtle hover:text-ink p-1.5 rounded transition-colors",
        isCopied && "text-emerald-400",
        className
      )}
    >
      {isCopied ? (
        <Check className="w-3.5 h-3.5" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
    </button>
  );
}
