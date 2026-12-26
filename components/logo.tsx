import Link from "next/link";

import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("brand", className)} aria-label="UI Finder home">
      <svg
        className="brand__mark"
        viewBox="0 0 40 40"
        aria-hidden="true"
        focusable="false"
      >
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="11"
          fill="#2d3bff"
          stroke="#17161d"
          strokeWidth="2.5"
        />
        <circle
          cx="19"
          cy="20"
          r="10"
          fill="#fcfdf9"
          stroke="#17161d"
          strokeWidth="2.5"
        />
        <circle cx="21.5" cy="18.5" r="4.6" fill="#17161d" />
        <circle cx="23.5" cy="16.2" r="1.6" fill="#fcfdf9" />
        <path
          d="M31 9.5l1.2 2.8 2.8 1.2-2.8 1.2L31 17.5l-1.2-2.8-2.8-1.2 2.8-1.2z"
          fill="#d8f36a"
          stroke="#17161d"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
      <span className="brand__text" translate="no">
        UI Finder
      </span>
    </Link>
  );
}
