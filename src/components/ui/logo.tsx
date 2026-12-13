import React from "react";
import Link from "next/link";

export function OrteyoLogo({ href = "/", size = "md" }: { href?: string; size?: "sm" | "md" }) {
  const iconSize = size === "sm" ? "h-6 w-6" : "h-7 w-7";
  const textSize = size === "sm" ? "text-base" : "text-lg";

  const content = (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`${iconSize} relative flex items-center justify-center rounded-[10px] bg-[#e7f3e9] text-[#348550]`}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M12 3L4 7v5c0 5 3.4 8.6 8 9.9 4.6-1.3 8-4.9 8-9.9V7l-8-4z" />
          <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className={`${textSize} font-semibold tracking-tight text-[#1a1d1a]`}>
        Orteyo
      </span>
    </span>
  );

  return href ? (
    <Link href={href} className="inline-flex items-center focus:outline-none">
      {content}
    </Link>
  ) : (
    content
  );
}
