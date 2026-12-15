"use client";

import React from "react";

const AVATAR_POSITIONS: Record<string, string> = {
  "avatar-1": "6% 12%",
  "avatar-2": "28% 12%",
  "avatar-3": "50% 12%",
  "avatar-4": "72% 12%",
  "avatar-5": "94% 12%",
  "avatar-6": "6% 88%",
  "avatar-7": "28% 88%",
  "avatar-8": "50% 88%",
  "avatar-9": "72% 88%",
  "avatar-10": "94% 88%",
  // Legacy fallbacks
  "cyber-knight": "6% 12%",
  "neural-phantom": "28% 12%",
  "quantum-viper": "50% 12%",
  "neon-valkyrie": "72% 12%",
  "shadow-ronin": "94% 12%",
};

export default function CartoonAvatar({
  avatar = "avatar-1",
  size = 48,
}: {
  avatar?: string;
  size?: number;
}) {
  const pos = AVATAR_POSITIONS[avatar] || AVATAR_POSITIONS["avatar-1"];

  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundImage: "url('/images/avatars.jpg')",
        backgroundSize: "540% 230%",
        backgroundPosition: pos,
        backgroundRepeat: "no-repeat",
      }}
      className="rounded-xl border border-cyan-400/40 bg-white shadow-[0_4px_12px_rgba(0,240,255,0.25)] shrink-0"
    />
  );
}
