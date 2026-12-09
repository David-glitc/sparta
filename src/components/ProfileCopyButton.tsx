"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Copy } from "@/components/icons";
import { currentHandle } from "@/lib/session";

const CopySheet = dynamic(() => import("./CopySheet").then((m) => m.CopySheet), { ssr: false });

export function ProfileCopyButton({ leaderHandle }: { leaderHandle: string }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const openSheet = () => {
    const handle = currentHandle();
    if (!handle) {
      setNotice("Sign in to copy a trader.");
      return;
    }
    setMe(handle);
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={openSheet}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--accent-2)] px-4 text-xs font-bold text-white hover:brightness-110"
      >
        <Copy className="h-3.5 w-3.5" />
        {saved ? "Copying" : `Copy @${leaderHandle}`}
      </button>
      {(saved ?? notice) && (
        <span role="status" className="text-xs font-semibold text-[var(--ink-2)]">
          {saved ?? notice}
        </span>
      )}
      {open && me && (
        <CopySheet
          leaderHandle={leaderHandle}
          followerHandle={me}
          onClose={() => { setOpen(false); }}
          onSaved={(summary) => {
            setSaved(summary);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
