"use client";

import { useState } from "react";

interface CardBackProps {
  width?: number;
  height?: number;
  borderRadius?: number;
  style?: React.CSSProperties;
}

export function CardBack({ width = 220, height = 330, borderRadius = 14, style }: CardBackProps) {
  const [imgError, setImgError] = useState(false);

  if (!imgError) {
    return (
      <div style={{ width, height, borderRadius, overflow: "hidden", ...style }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/card-back.png"
          alt=""
          onError={() => setImgError(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        width,
        height,
        borderRadius,
        background: "linear-gradient(135deg, #122129, #0a1419)",
        border: "1.5px solid #22394a",
        position: "relative",
        overflow: "hidden",
        ...style,
      }}
    >
      <div style={{ position: "absolute", top: "15%", left: 0, right: 0, height: 2, background: "rgba(234,67,22,0.5)" }} />
      <div style={{ position: "absolute", top: "45%", left: 0, right: 0, height: 1, background: "rgba(109,220,253,0.4)" }} />
      <div style={{ position: "absolute", top: "60%", left: 0, right: 0, height: 1, background: "rgba(51,65,85,0.6)" }} />
    </div>
  );
}
