"use client";

import React from "react";

export interface AvatarPackItem {
  id: string;
  src: string;
}

export const DEFAULT_AVATAR_PACKS: AvatarPackItem[] = [
  { id: "av-1", src: "/avatars/av-1.jpg" },
  { id: "av-2", src: "/avatars/av-2.jpg" },
  { id: "av-3", src: "/avatars/av-3.jpg" },
  { id: "av-4", src: "/avatars/av-4.jpg" },
  { id: "av-5", src: "/brand/1-logo.png" },
];

export function PackAvatar({
  packId = "av-1",
  size = 40,
  className = "",
}: {
  packId?: string;
  size?: number;
  className?: string;
}) {
  const pack = DEFAULT_AVATAR_PACKS.find((p) => p.id === packId) ?? DEFAULT_AVATAR_PACKS[0];

  return (
    <img
      src={pack.src}
      alt="Avatar"
      width={size}
      height={size}
      className={`shrink-0 rounded-full object-cover ring-1 ring-white/15 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
