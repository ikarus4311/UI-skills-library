"use client";

import { useEffect, useState } from "react";
import {
  ShaderGradient,
  ShaderGradientCanvas,
} from "@shadergradient/react";

type AnimateSetting = "on" | "off";

export function HeroShader() {
  const [animate, setAnimate] = useState<AnimateSetting>("on");

  // Keep the gradient, but stop the motion for visitors who ask for less.
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setAnimate(query.matches ? "off" : "on");
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return (
    <ShaderGradientCanvas
      style={{ width: "100%", height: "100%" }}
      pixelDensity={1}
      fov={45}
      pointerEvents="none"
    >
      <ShaderGradient
        animate={animate}
        brightness={1.2}
        cAzimuthAngle={180}
        cDistance={3.6}
        cPolarAngle={90}
        cameraZoom={1}
        color1="#ff5005"
        color2="#dbba95"
        color3="#5199e1"
        envPreset="city"
        grain="on"
        lightType="env"
        positionX={-1.4}
        positionY={0}
        positionZ={0}
        range="disabled"
        rangeEnd={40}
        rangeStart={0}
        reflection={0.1}
        rotationX={0}
        rotationY={10}
        rotationZ={50}
        shader="defaults"
        type="plane"
        uAmplitude={1}
        uDensity={1.3}
        uFrequency={5.5}
        uSpeed={0.4}
        uStrength={4}
        uTime={0}
        wireframe={false}
      />
    </ShaderGradientCanvas>
  );
}
