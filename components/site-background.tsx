"use client";

import dynamic from "next/dynamic";

const HeroShader = dynamic(
  () =>
    import("@/components/hero-shader").then((module) => module.HeroShader),
  { ssr: false },
);

// Fixed gradient behind the whole page, with a paper scrim so text stays readable.
export function SiteBackground() {
  return (
    <>
      <div className="site-shader" aria-hidden="true">
        <HeroShader />
      </div>
      <div className="site-scrim" aria-hidden="true" />
    </>
  );
}
