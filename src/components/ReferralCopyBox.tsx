"use client";

import React, { useState } from "react";
import { Check, Copy } from "@/components/icons";
import { copyText } from "@/lib/clipboard";

export function ReferralCopyBox({ referralUrl }: { referralUrl: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void copyText(referralUrl).then((ok) => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => { setCopied(false); }, 1800);
    });
  };

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <div className="gloss-surface squircle-sm flex-1 truncate px-3.5 py-2.5 text-xs font-semibold text-[var(--ink)]">
        {referralUrl}
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? "Copied Link" : "Copy Referral Link"}
      </button>
    </div>
  );
}
