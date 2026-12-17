import React from "react";

export default function MinimalBrandedLoader() {
  return (
    <div
      role="status"
      aria-label="Memuat PeekaBoox"
      className="min-h-dvh w-full bg-[#141414] flex flex-col items-center justify-center gap-4 px-6"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/logo-full.png"
        alt="PeekaBoox"
        className="w-36 h-36 sm:w-44 sm:h-44 object-contain select-none"
      />
      <div className="h-[2px] w-28 rounded-full bg-white/15 overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-[#ff85a2] animate-peekaboox-indeterminate" />
      </div>
    </div>
  );
}
