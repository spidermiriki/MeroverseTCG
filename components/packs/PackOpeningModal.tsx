"use client";

import { useReducer, useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence, useMotionValue, PanInfo } from "framer-motion";
import { X, Zap } from "lucide-react";
import { RARITY_LABELS, type Rarity } from "@/lib/pack-odds";
import { CardBack } from "./CardBack";
import {
  reducer,
  getTensionSteps,
  type DrawnCard,
} from "@/lib/pack-opening-reducer";
import {
  play,
  startRumble,
  stopRumble,
  unlockSounds,
  RARITY_REVEAL_SOUND,
} from "@/lib/sounds";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Pack {
  id: string;
  name: string;
  collection: string;
  imageUrl: string;
  price: number;
}

interface PackOpeningModalProps {
  pack: Pack;
  energy: number;
  isFree: boolean;
  onClose: () => void;
  onOpenAgain: () => void;
  soundEnabled?: boolean;
  mockFetch?: () => Promise<{ cards: DrawnCard[]; orbsEarned: number }>;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ORB_VALUES: Record<string, number> = {
  COMMUN: 5, RARE: 10, EPIQUE: 25, MYTHIQUE: 50, LEGENDAIRE: 100, CHROMATIQUE: 200, RAINBOW: 500,
};

const RARITY_GLOW: Record<string, string> = {
  COMMUN: "rgba(156,163,175,0.4)",
  RARE: "rgba(59,130,246,0.5)",
  EPIQUE: "rgba(168,85,247,0.5)",
  MYTHIQUE: "rgba(249,115,22,0.6)",
  LEGENDAIRE: "rgba(234,179,8,0.7)",
  CHROMATIQUE: "rgba(236,72,153,0.7)",
  RAINBOW: "rgba(255,255,255,0.7)",
};

const RARITY_BORDER: Record<string, string> = {
  COMMUN: "#9ca3af",
  RARE: "#3b82f6",
  EPIQUE: "#a855f7",
  MYTHIQUE: "#f97316",
  LEGENDAIRE: "#eab308",
  CHROMATIQUE: "#ec4899",
  RAINBOW: "#ffffff",
};

// Rarity-specific aura color (taps ≥ 2 for 3-step, taps = 1 for 2-step)
const RARITY_AURA: Record<string, string> = {
  MYTHIQUE: "radial-gradient(ellipse at center, rgba(249,115,22,0.6) 0%, transparent 65%)",
  LEGENDAIRE: "radial-gradient(ellipse at center, rgba(234,179,8,0.7) 0%, rgba(234,179,8,0.3) 40%, transparent 70%)",
  CHROMATIQUE: "radial-gradient(ellipse at center, rgba(236,72,153,0.7) 0%, rgba(168,85,247,0.4) 40%, transparent 70%)",
  RAINBOW: "conic-gradient(from 0deg, #f00 0%, #f80 15%, #ff0 30%, #0f0 45%, #0bf 60%, #00f 75%, #f0f 90%, #f00 100%)",
};

function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try { navigator.vibrate(pattern); } catch {}
  }
}

function getSpecialTitleStyle(rarity: string): React.CSSProperties {
  if (rarity === "LEGENDAIRE") return { background: "linear-gradient(135deg, #fde68a, #eab308, #f59e0b)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" };
  if (rarity === "CHROMATIQUE") return { background: "linear-gradient(135deg, #f9a8d4, #ec4899, #a855f7)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" };
  return { background: "linear-gradient(90deg, #f00, #f80, #ff0, #0f0, #0bf, #00f, #f0f)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" };
}

// ─── Light Rays Effect (LEGENDAIRE / CHROMATIQUE / RAINBOW) ───────────────────

function LightRaysEffect({ rarity }: { rarity: string }) {
  const isRainbow = rarity === "RAINBOW";
  const rayColor = rarity === "LEGENDAIRE" ? "#fbbf24" : rarity === "CHROMATIQUE" ? "#f472b6" : "#ffffff";

  return (
    <div style={{ position: "absolute", inset: "-90px", pointerEvents: "none", zIndex: 0, overflow: "hidden" }}>
      {/* Rotating rays */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
        style={{ position: "absolute", inset: 0 }}
      >
        <svg viewBox="0 0 400 400" style={{ width: "100%", height: "100%", position: "absolute" }}>
          {Array.from({ length: 16 }).map((_, i) => {
            const angle = (i * 22.5 * Math.PI) / 180;
            const r1 = 50;
            const r2 = i % 2 === 0 ? 190 : 130;
            const x1 = 200 + Math.cos(angle) * r1;
            const y1 = 200 + Math.sin(angle) * r1;
            const x2 = 200 + Math.cos(angle) * r2;
            const y2 = 200 + Math.sin(angle) * r2;
            const c = isRainbow ? `hsl(${i * 22.5}, 100%, 65%)` : rayColor;
            const opacity = i % 2 === 0 ? 0.6 : 0.3;
            const w = i % 4 === 0 ? 3 : 1.5;
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={w} strokeOpacity={opacity} />;
          })}
        </svg>
      </motion.div>

      {/* Halo */}
      <div style={{
        position: "absolute", inset: "15%", borderRadius: "50%",
        background: isRainbow
          ? "conic-gradient(#f00, #f80, #ff0, #0f0, #0bf, #00f, #f0f, #f00)"
          : `radial-gradient(ellipse at center, ${rayColor}55 0%, ${rayColor}22 50%, transparent 70%)`,
        filter: "blur(24px)",
        opacity: isRainbow ? 0.35 : 0.9,
      }} />

      {/* Sparkles */}
      {Array.from({ length: 12 }).map((_, i) => {
        const angle = (i * 30 * Math.PI) / 180;
        const radius = 90 + (i % 3) * 25;
        const size = i % 3 === 0 ? 6 : 4;
        const sc = isRainbow ? `hsl(${i * 30}, 100%, 70%)` : rayColor;
        return (
          <motion.div
            key={i}
            animate={{ opacity: [0, 1, 0], scale: [0, 1.5, 0] }}
            transition={{ duration: 1.1 + (i % 3) * 0.4, repeat: Infinity, delay: i * 0.1 }}
            style={{
              position: "absolute",
              left: `calc(50% + ${Math.cos(angle) * radius * 0.52}px)`,
              top: `calc(50% + ${Math.sin(angle) * radius * 0.52}px)`,
              width: size, height: size,
              borderRadius: "50%",
              background: sc,
              transform: "translate(-50%, -50%)",
              boxShadow: `0 0 ${size * 2}px ${sc}`,
            }}
          />
        );
      })}
    </div>
  );
}

// ─── Progress Dots ─────────────────────────────────────────────────────────────

function ProgressDots({ total, current }: { total: number; current: number }) {
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} style={{ width: i === current ? 20 : 8, height: 8, borderRadius: 4, background: i <= current ? "var(--color-accent, #ea4316)" : "rgba(255,255,255,0.2)", transition: "all 0.3s" }} />
      ))}
    </div>
  );
}

// ─── Booster Cut Screen ────────────────────────────────────────────────────────

function BoosterCutScreen({ pack, energy, onCut, onClose }: {
  pack: Pack; energy: number; onCut: () => void; onClose: () => void;
}) {
  const boosterRef = useRef<HTMLDivElement>(null);
  const [cutting, setCutting] = useState(false);
  const [cutY, setCutY] = useState(0);
  const [progress, setProgress] = useState(0);
  const [torn, setTorn] = useState(false);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!boosterRef.current) return;
    const rect = boosterRef.current.getBoundingClientRect();
    const relY = e.clientY - rect.top;
    if (relY > rect.height * 0.3) return;
    setCutting(true); setCutY(relY); setProgress(0);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!cutting || !boosterRef.current) return;
    const rect = boosterRef.current.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setProgress(relX);
    if (relX >= 0.85 && !torn) { setTorn(true); setCutting(false); onCut(); }
  };

  const handlePointerUp = () => { if (!torn) { setCutting(false); setProgress(0); } };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", paddingTop: 20, paddingBottom: 32 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px", marginBottom: 16 }}>
        <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", padding: 8 }}>
          <X size={22} color="rgba(255,255,255,0.7)" />
        </button>
        <div style={{ color: "#fff", fontFamily: "var(--font-unbounded)", fontWeight: 700, fontSize: 13, letterSpacing: 2 }}>BOOSTER</div>
        <div style={{ display: "flex", alignItems: "center", gap: 4, background: "rgba(18,33,41,0.85)", border: "1px solid #22394a", borderRadius: 100, padding: "5px 10px" }}>
          <Zap size={12} style={{ color: "#6ddcfd" }} />
          <span style={{ color: "#fff", fontSize: 12, fontWeight: 700 }}>{energy}/10</span>
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <motion.div
          animate={torn ? { y: -60, opacity: 0, scale: 0.9 } : { y: [0, -6, 0] }}
          transition={torn ? { duration: 0.4 } : { duration: 4, repeat: Infinity, ease: "easeInOut" }}
          style={{ position: "relative", width: 220, height: 330 }}
        >
          <div ref={boosterRef} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp}
            style={{ position: "relative", width: "100%", height: "100%", touchAction: "none", cursor: "crosshair" }}>
            <div style={{ position: "absolute", inset: "-20%", background: "radial-gradient(ellipse at center, rgba(234,67,22,0.3) 0%, rgba(109,220,253,0.2) 50%, transparent 70%)", filter: "blur(20px)", borderRadius: "50%" }} />
            <div style={{ position: "relative", zIndex: 1, width: "100%", height: "100%", borderRadius: 12, overflow: "hidden", boxShadow: "0 0 20px rgba(255,255,255,0.2), 0 16px 32px rgba(0,0,0,0.5)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pack.imageUrl} alt={pack.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
            <div style={{ position: "absolute", top: "15%", left: 8, right: 8, height: 1, background: "rgba(109,220,253,0.25)", borderRadius: 1, pointerEvents: "none" }}>
              <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(to right, rgba(109,220,253,0.4) 0px, rgba(109,220,253,0.4) 6px, transparent 6px, transparent 12px)" }} />
            </div>
            {cutting && progress > 0 && (
              <div style={{ position: "absolute", top: `${(cutY / 330) * 100}%`, left: 8, width: `calc(${progress * 100}% - 16px)`, height: 2, background: "linear-gradient(to right, rgba(109,220,253,0.6), #fff)", boxShadow: "0 0 8px rgba(109,220,253,0.9)", pointerEvents: "none", borderRadius: 1 }} />
            )}
          </div>
        </motion.div>
      </div>

      <div style={{ textAlign: "center", padding: "0 32px" }}>
        <p style={{ color: "rgba(255,255,255,0.65)", fontSize: 14, fontWeight: 600, lineHeight: 1.5 }}>
          Trace une ligne en haut du booster →
        </p>
      </div>
    </div>
  );
}

// ─── Opening Screen ────────────────────────────────────────────────────────────

function OpeningScreen() {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 24 }}>
      <motion.div animate={{ scale: [1, 1.08, 1], opacity: [0.7, 1, 0.7] }} transition={{ duration: 1.2, repeat: Infinity }}>
        <span style={{ fontSize: 48 }}>✨</span>
      </motion.div>
      <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 15, fontWeight: 600 }}>Ouverture en cours...</p>
    </div>
  );
}

// ─── Card Pile Screen ──────────────────────────────────────────────────────────

function CardPileScreen({ cards, cardIndex, pileSlid, onPileSlide, onCardPulled, onRevealAll }: {
  cards: DrawnCard[]; cardIndex: number; pileSlid: boolean;
  onPileSlide: () => void; onCardPulled: () => void; onRevealAll: () => void;
}) {
  const remaining = cards.length - cardIndex;
  const topCardDragX = useMotionValue(0);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -80 || info.velocity.x < -400) {
      onCardPulled();
    } else {
      topCardDragX.set(0);
    }
  };

  const W = 220;
  const H = 330;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", paddingTop: 20, paddingBottom: 32 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "12px 0 8px" }}>
        <ProgressDots total={cards.length} current={cardIndex} />
      </div>

      {/* Pile — slides from center to right on first touch */}
      <div style={{ flex: 1, position: "relative" }}>
        <motion.div
          animate={{ x: pileSlid ? 95 : 0 }}
          initial={false}
          transition={{ type: "spring", stiffness: 350, damping: 28 }}
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            marginLeft: -(W / 2),
            marginTop: -(H / 2),
            width: W,
            height: H,
            cursor: !pileSlid ? "pointer" : "default",
          }}
          onClick={!pileSlid ? onPileSlide : undefined}
        >
          {/* Depth layers — fan to lower-left as the stack goes deeper */}
          {Array.from({ length: Math.min(remaining - 1, 3) }).map((_, i) => (
            <div key={i} style={{
              position: "absolute", width: W, height: H, borderRadius: 14,
              background: "linear-gradient(135deg, #122129, #0a1419)",
              border: "1.5px solid #22394a",
              transform: `translateX(${-(i + 1) * 5}px) translateY(${(i + 1) * 5}px) rotate(${-(i + 1) * 1.5}deg)`,
              zIndex: remaining - i - 2,
              boxShadow: `${(i + 1) * 3}px ${(i + 1) * 3}px ${(i + 1) * 8}px rgba(0,0,0,0.5)`,
            }} />
          ))}

          {/* Top card */}
          <motion.div
            drag={pileSlid ? "x" : false}
            dragConstraints={{ left: -400, right: 0 }}
            dragElastic={0.15}
            style={{ x: pileSlid ? topCardDragX : undefined, position: "absolute", zIndex: remaining, touchAction: "none" }}
            onDragEnd={pileSlid ? handleDragEnd : undefined}
            onClick={pileSlid ? onCardPulled : undefined}
            whileTap={pileSlid ? { scale: 1.03 } : undefined}
          >
            <CardBack width={W} height={H} borderRadius={14} />
          </motion.div>

          {/* Pulsing draw prompt — shown when pile is on the right, waiting for user */}
          {pileSlid && (
            <motion.p
              animate={{ opacity: [0.35, 0.8, 0.35] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
              style={{
                position: "absolute",
                bottom: -26,
                left: "50%",
                transform: "translateX(-50%)",
                whiteSpace: "nowrap",
                margin: 0,
                color: "rgba(255,255,255,0.65)",
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: 2,
                pointerEvents: "none",
              }}
            >
              TOUCHE POUR PIOCHER
            </motion.p>
          )}
        </motion.div>
      </div>

      {/* Instructions */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, padding: "0 20px" }}>
        {!pileSlid && (
          <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 12, fontWeight: 600, textAlign: "center" }}>
            Touche la pile
          </p>
        )}
        <button onClick={onRevealAll} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.3)", fontSize: 13, fontWeight: 700, fontFamily: "var(--font-inter)" }}>
          Tout révéler &gt;&gt;
        </button>
      </div>
    </div>
  );
}

// ─── Card Tension Screen ───────────────────────────────────────────────────────

function CardTensionScreen({ card, cardIndex, totalCards, taps, flipped, onTap, onNext, onRevealAll, soundEnabled }: {
  card: DrawnCard; cardIndex: number; totalCards: number; taps: number; flipped: boolean;
  onTap: () => void; onNext: () => void; onRevealAll: () => void; soundEnabled: boolean;
}) {
  const [revealReady, setRevealReady] = useState(false);
  const [imgError, setImgError] = useState(false);
  const dragX = useMotionValue(0);

  const maxTaps = getTensionSteps(card);
  const remaining = totalCards - cardIndex - 1;
  const isSpecial = ["LEGENDAIRE", "CHROMATIQUE", "RAINBOW"].includes(card.rarity);
  const rarity = card.rarity as Rarity;
  const glowColor = RARITY_GLOW[card.rarity] ?? "rgba(255,255,255,0.3)";
  const borderColor = RARITY_BORDER[card.rarity] ?? "#ffffff";

  // Sound + vibration side effects on tap escalation
  useEffect(() => {
    if (taps === 0) return;
    if (taps === 1 && maxTaps >= 2) {
      play("tension-1", soundEnabled);
      vibrate(20);
      if (card.isSecret) startRumble(soundEnabled);
    }
    if (taps === 2 && maxTaps >= 3) {
      play("tension-2", soundEnabled);
      vibrate([30, 10, 30]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taps]);

  // Sound + vibration on flip
  useEffect(() => {
    if (!flipped) return;
    stopRumble();
    play("card-flip", soundEnabled);
    if (card.isSecret) play("secret-reveal", soundEnabled);
    vibrate([50, 20, 50, 20, 100]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipped]);

  const handleRevealDone = () => {
    if (!revealReady) {
      setRevealReady(true);
      play(RARITY_REVEAL_SOUND[card.rarity] ?? "reveal-common", soundEnabled);
      if (card.isNew) play("new-card", soundEnabled);
    }
  };

  const handleSwipeEnd = (_: unknown, info: PanInfo) => {
    if (!revealReady) return;
    if (Math.abs(info.offset.x) > 60 || Math.abs(info.velocity.x) > 300) onNext();
    else dragX.set(0);
  };

  const handleScreenTap = () => {
    if (revealReady) { onNext(); return; }
    if (!flipped) onTap();
  };

  // Aura logic
  const auraType: "none" | "white" | "color" =
    taps === 0 || taps >= maxTaps ? "none" :
    maxTaps >= 3 && taps === 1 ? "white" :
    "color";

  const shouldTremble = !flipped && taps > 0 && taps < maxTaps && maxTaps >= 3;
  const bigTremble = shouldTremble && card.isSecret;
  const showZoom = !flipped && taps === 1 && maxTaps >= 3;

  const hintText = (() => {
    if (revealReady) return remaining > 0 ? "← Glisse ou touche →" : "Voir le récap";
    if (flipped) return "";
    if (taps === 0 || taps === maxTaps - 1) return "Touche pour révéler";
    return "Encore…";
  })();

  const faceStyle: React.CSSProperties = {
    position: "absolute", inset: 0,
    backfaceVisibility: "hidden",
    WebkitBackfaceVisibility: "hidden",
  };

  return (
    <motion.div
      style={{ display: "flex", flexDirection: "column", height: "100%", paddingTop: 16, paddingBottom: 32, position: "relative", x: dragX, touchAction: "pan-y" }}
      drag={revealReady ? "x" : false}
      dragConstraints={{ left: -300, right: 300 }}
      dragElastic={0.15}
      onDragEnd={handleSwipeEnd}
      onTap={handleScreenTap}
    >
      {/* Background glow (after reveal for special) */}
      {revealReady && isSpecial && (
        <div style={{ position: "absolute", inset: 0, pointerEvents: "none",
          background: card.rarity === "LEGENDAIRE" ? "radial-gradient(ellipse at center, rgba(234,179,8,0.15) 0%, transparent 65%)" :
            card.rarity === "CHROMATIQUE" ? "radial-gradient(ellipse at 50% 60%, rgba(236,72,153,0.3) 0%, rgba(168,85,247,0.15) 40%, transparent 70%)" :
            "radial-gradient(ellipse at center, rgba(150,100,255,0.15) 0%, transparent 70%)" }} />
      )}

      {/* Top bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px", marginBottom: 12 }}>
        <div style={{ width: 40 }} />
        <ProgressDots total={totalCards} current={cardIndex} />
        <span style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, fontWeight: 700, minWidth: 60, textAlign: "right" }}>
          {cardIndex + 1}/{totalCards}
        </span>
      </div>

      {/* WTF (secret cards, taps 1–2, before flip) */}
      {card.isSecret && taps >= 1 && !flipped && (
        <div style={{ textAlign: "center", padding: "12px 0 8px" }}>
          <motion.h1
            animate={{ x: [-2, 2, -2, 2, 0], rotate: [-1, 1, -1, 1, 0] }}
            transition={{ duration: 0.35, repeat: Infinity, repeatDelay: 0.3 }}
            style={{ fontFamily: "var(--font-unbounded)", fontWeight: 900, fontSize: 36, color: "#fff", textShadow: "2px 0 0 #f9232f, -2px 0 0 #6ddcfd", letterSpacing: 2, margin: 0 }}
          >
            WTF ?!
          </motion.h1>
        </div>
      )}

      {/* Special rarity title (after reveal) */}
      {revealReady && isSpecial && (
        <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} style={{ textAlign: "center", marginBottom: 12 }}>
          <span style={{ fontFamily: "var(--font-unbounded)", fontWeight: 900, fontSize: 30, letterSpacing: 3, ...getSpecialTitleStyle(card.rarity) }}>
            {card.rarity === "LEGENDAIRE" ? "LÉGENDAIRE" : RARITY_LABELS[rarity]?.toUpperCase()}
          </span>
        </motion.div>
      )}

      {/* Card area */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>

        {/* Pre-flip aura (white or color) */}
        {auraType !== "none" && !flipped && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.5, 1, 0.5], scale: [1, 1.05, 1] }}
            transition={{ duration: 1.4, repeat: Infinity }}
            style={{
              position: "absolute", inset: -48, borderRadius: "50%", filter: "blur(22px)", pointerEvents: "none", zIndex: 0,
              background: auraType === "white"
                ? "radial-gradient(ellipse at center, rgba(255,255,255,0.5) 0%, transparent 65%)"
                : (RARITY_AURA[card.rarity] ?? "radial-gradient(ellipse at center, rgba(255,255,255,0.4) 0%, transparent 65%)"),
            }}
          />
        )}

        {/* Post-flip rarity halo */}
        {revealReady && (
          <div style={{ position: "absolute", inset: -24, background: `radial-gradient(ellipse at center, ${glowColor} 0%, transparent 65%)`, filter: "blur(16px)", borderRadius: "50%", pointerEvents: "none", zIndex: 0 }} />
        )}

        {/* Small pile indicator — right side, while cards remain */}
        {remaining > 0 && (
          <div style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", zIndex: 3 }}>
            <div style={{ position: "relative", width: 54, height: 80 }}>
              {Array.from({ length: Math.min(remaining - 1, 2) }).map((_, i) => (
                <div key={i} style={{
                  position: "absolute", width: 54, height: 80, borderRadius: 6,
                  background: "linear-gradient(135deg, #122129, #0a1419)", border: "1px solid #22394a",
                  transform: `translateX(${-(i + 1) * 3}px) translateY(${(i + 1) * 3}px) rotate(${-(i + 1) * 1.5}deg)`,
                  zIndex: -i,
                }} />
              ))}
              <CardBack width={54} height={80} borderRadius={6} />
            </div>
            <div style={{ textAlign: "center", color: "rgba(255,255,255,0.4)", fontSize: 10, fontWeight: 700, marginTop: 4 }}>
              ×{remaining}
            </div>
          </div>
        )}

        {/* Entry animation + tremble + zoom + flip */}
        <motion.div
          initial={{ x: 90 }}
          animate={{ x: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
          style={{ position: "relative", zIndex: 2 }}
        >
          <motion.div
            animate={{
              x: shouldTremble ? (bigTremble ? [-5, 5, -5, 5] : [-3, 3, -3]) : 0,
              rotate: shouldTremble ? (bigTremble ? [-2, 2, -2, 2] : [-1, 1, -1]) : 0,
            }}
            transition={{
              x: shouldTremble ? { duration: 0.3, repeat: Infinity } : { duration: 0.2 },
              rotate: shouldTremble ? { duration: 0.3, repeat: Infinity } : { duration: 0.2 },
            }}
          >
            <motion.div
              animate={{ scale: showZoom ? 1.05 : 1 }}
              transition={{ duration: 0.3 }}
            >
              {/* Light rays (behind, special rarities after flip) */}
              {revealReady && isSpecial && <LightRaysEffect rarity={card.rarity} />}

              {/* Flip container */}
              <div style={{ perspective: "1200px" }}>
                <motion.div
                  animate={{ rotateY: flipped ? 180 : 0 }}
                  transition={{ duration: 0.55, ease: "easeInOut" }}
                  style={{ transformStyle: "preserve-3d", position: "relative", width: 220, height: 330 }}
                  onAnimationComplete={() => { if (flipped) handleRevealDone(); }}
                >
                  {/* Back face */}
                  <div style={faceStyle}>
                    <CardBack width={220} height={330} borderRadius={14} />
                  </div>

                  {/* Front face — NEVER motion.div here (Framer Motion overrides rotateY) */}
                  <div style={{ ...faceStyle, transform: "rotateY(180deg)" }}>
                    {imgError ? (
                      <CardBack width={220} height={330} borderRadius={14} />
                    ) : card.rarity === "RAINBOW" ? (
                      <div style={{ padding: 3, borderRadius: 16, width: "100%", height: "100%", background: "linear-gradient(135deg, #f00, #f80, #ff0, #0f0, #0bf, #00f, #f0f, #f00)", boxShadow: "0 0 30px rgba(255,255,255,0.5)" }}>
                        <div style={{ borderRadius: 13, overflow: "hidden", width: "100%", height: "100%" }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={card.imageUrl} alt={card.name} onError={() => setImgError(true)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                        </div>
                      </div>
                    ) : (
                      <div style={{ width: "100%", height: "100%", borderRadius: 14, overflow: "hidden", border: `2.5px solid ${borderColor}`, boxShadow: `0 0 20px ${glowColor}, 0 8px 24px rgba(0,0,0,0.5)` }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={card.imageUrl} alt={card.name} onError={() => setImgError(true)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                      </div>
                    )}

                    {revealReady && card.isNew && (
                      <div style={{ position: "absolute", top: -10, left: -8, background: "#f9232f", color: "#fff", fontSize: 11, fontWeight: 900, fontFamily: "var(--font-unbounded)", padding: "3px 8px", borderRadius: 100, boxShadow: "0 0 10px rgba(249,35,47,0.6)", letterSpacing: 1, zIndex: 2 }}>NEW</div>
                    )}
                    {revealReady && (
                      <div style={{ position: "absolute", top: -10, right: -8, background: "#0a1419", border: `1.5px solid ${borderColor}`, color: borderColor, fontSize: 10, fontWeight: 800, fontFamily: "var(--font-unbounded)", padding: "3px 8px", borderRadius: 100, letterSpacing: 0.5, zIndex: 2 }}>
                        {card.rarity === "LEGENDAIRE" ? "LÉGENDAIRE" : RARITY_LABELS[rarity]?.toUpperCase() ?? card.rarity}
                      </div>
                    )}
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

      {/* Rainbow unlock banner */}
      {revealReady && card.rarity === "RAINBOW" && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ textAlign: "center", marginBottom: 12 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(18,33,41,0.85)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 100, padding: "6px 14px", color: "rgba(255,255,255,0.8)", fontSize: 12, fontWeight: 600 }}>
            🔓 Cases #033 → #038 révélées dans ta collection
          </div>
        </motion.div>
      )}

      {/* Bottom bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 20px 0" }}>
        <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, fontWeight: 600 }}>{hintText}</span>
        <button onClick={(e) => { e.stopPropagation(); onRevealAll(); }}
          style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.3)", fontSize: 13, fontWeight: 700, fontFamily: "var(--font-inter)" }}>
          Tout révéler &gt;&gt;
        </button>
      </div>
    </motion.div>
  );
}

// ─── Recap ─────────────────────────────────────────────────────────────────────

function RecapCard({ card, delay }: { card: DrawnCard; delay: number }) {
  const rarity = card.rarity as Rarity;
  const borderColor = RARITY_BORDER[card.rarity] ?? "#ffffff";
  const orbValue = ORB_VALUES[card.rarity] ?? 5;
  return (
    <motion.div initial={{ scale: 0, opacity: 0, rotateY: -90 }} animate={{ scale: 1, opacity: 1, rotateY: 0 }} transition={{ delay, type: "spring", stiffness: 200, damping: 20 }} style={{ position: "relative", width: 90, flexShrink: 0 }}>
      <div style={{ position: "absolute", inset: -6, background: `radial-gradient(ellipse at center, ${RARITY_GLOW[card.rarity] ?? "rgba(255,255,255,0.2)"} 0%, transparent 65%)`, filter: "blur(8px)", borderRadius: "50%", pointerEvents: "none" }} />
      <div style={{ position: "relative", width: 90, height: 135, borderRadius: 10, overflow: "hidden", border: `2px solid ${borderColor}`, boxShadow: `0 0 10px ${RARITY_GLOW[card.rarity] ?? "rgba(255,255,255,0.2)"}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={card.imageUrl} alt={card.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      </div>
      {card.isNew && <div style={{ position: "absolute", top: -7, left: -5, background: "#f9232f", color: "#fff", fontSize: 8, fontWeight: 900, fontFamily: "var(--font-unbounded)", padding: "2px 5px", borderRadius: 100, zIndex: 2 }}>NEW</div>}
      <div style={{ position: "absolute", top: -7, right: -5, background: "#0a1419", border: `1px solid ${borderColor}`, color: borderColor, fontSize: 7, fontWeight: 800, fontFamily: "var(--font-unbounded)", padding: "2px 5px", borderRadius: 100, zIndex: 2, maxWidth: 60, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {RARITY_LABELS[rarity] ?? card.rarity}
      </div>
      {!card.isNew && (
        <div style={{ position: "absolute", bottom: -8, left: "50%", transform: "translateX(-50%)", background: "rgba(18,33,41,0.9)", border: "1px solid #22c55e", color: "#22c55e", fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: 100, whiteSpace: "nowrap", zIndex: 2 }}>
          +{orbValue} 🟢
        </div>
      )}
    </motion.div>
  );
}

function RecapScreen({ cards, orbsEarned, onClose, onOpenAgain, soundEnabled }: {
  cards: DrawnCard[]; orbsEarned: number; onClose: () => void; onOpenAgain: () => void; soundEnabled: boolean;
}) {
  useEffect(() => { if (orbsEarned > 0) play("orbs", soundEnabled); }, [orbsEarned, soundEnabled]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", paddingTop: 16, paddingBottom: 32 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px", marginBottom: 20 }}>
        <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer" }}>
          <X size={22} color="rgba(255,255,255,0.7)" />
        </button>
        <div style={{ textAlign: "center" }}>
          <div style={{ color: "rgba(255,255,255,0.5)", fontSize: 10, fontWeight: 700, letterSpacing: 2 }}>BLACK VS WHITE</div>
          <div style={{ color: "#fff", fontSize: 13, fontWeight: 700 }}>{cards.length} cartes obtenues</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <div style={{ width: 18, height: 18, borderRadius: "50%", background: "#22c55e", boxShadow: "0 0 8px rgba(34,197,94,0.6)" }} />
          <span style={{ color: "#22c55e", fontSize: 15, fontWeight: 900 }}>{orbsEarned}</span>
        </div>
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: "0 16px" }}>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          {cards.slice(0, 3).map((c, i) => <RecapCard key={c.id + i} card={c} delay={i * 0.08} />)}
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          {cards.slice(3, 5).map((c, i) => <RecapCard key={c.id + i + 3} card={c} delay={(i + 3) * 0.08} />)}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "0 20px" }}>
        <button onClick={onOpenAgain} style={{ padding: "16px", borderRadius: 18, border: "none", cursor: "pointer", background: "linear-gradient(to right, #ea4316, #f9232f)", boxShadow: "0 10px 20px rgba(234,67,22,0.4)", color: "#fff", fontFamily: "var(--font-unbounded)", fontWeight: 700, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          Ouvrir encore avec une <Zap size={16} />
        </button>
        <button onClick={onClose} style={{ padding: "16px", borderRadius: 18, border: "1.5px solid #22394a", cursor: "pointer", background: "rgba(18,33,41,0.85)", color: "rgba(255,255,255,0.75)", fontFamily: "var(--font-unbounded)", fontWeight: 700, fontSize: 13 }}>
          Voir ma collection
        </button>
      </div>
    </div>
  );
}

// ─── Orchestrator ─────────────────────────────────────────────────────────────

export function PackOpeningModal({ pack, energy, isFree, onClose, onOpenAgain, soundEnabled = true, mockFetch }: PackOpeningModalProps) {
  const [phase, dispatch] = useReducer(reducer, { tag: "ready" });

  // Block body scroll
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const openBooster = useCallback(async () => {
    dispatch({ type: "CUT" });
    try {
      let cards: DrawnCard[];
      let orbsEarned: number;
      if (mockFetch) {
        const data = await mockFetch();
        cards = data.cards; orbsEarned = data.orbsEarned;
      } else {
        const res = await fetch("/api/packs/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ packId: pack.id, isFree }) });
        const data = await res.json();
        if (!res.ok) { dispatch({ type: "OPEN_FAIL" }); return; }
        cards = data.cards; orbsEarned = data.orbsEarned ?? 0;
      }
      dispatch({ type: "OPEN_SUCCESS", cards, orbsEarned });
    } catch {
      dispatch({ type: "OPEN_FAIL" });
    }
  }, [pack.id, isFree, mockFetch]);

  const handleCut = useCallback(() => {
    play("booster-tear", soundEnabled);
    openBooster();
  }, [soundEnabled, openBooster]);

  const handlePileSlide = useCallback(() => {
    dispatch({ type: "PILE_SLIDE" });
  }, []);

  const handleCardPulled = useCallback(() => {
    play("tap", soundEnabled);
    dispatch({ type: "CARD_PULLED" });
  }, [soundEnabled]);

  const handleTap = useCallback(() => {
    dispatch({ type: "TAP" });
  }, []);

  const handleNext = useCallback(() => {
    dispatch({ type: "NEXT_CARD" });
  }, []);

  const revealAll = useCallback(() => {
    stopRumble();
    dispatch({ type: "REVEAL_ALL" });
  }, []);

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "stretch", justifyContent: "center", background: "#070c10" }}
      onPointerDown={() => unlockSounds()}
    >
      {/* Stars bg */}
      <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(1px 1px at 20% 30%, rgba(255,255,255,0.4) 0%, transparent 100%), radial-gradient(1px 1px at 55% 15%, rgba(255,255,255,0.3) 0%, transparent 100%), radial-gradient(1px 1px at 70% 50%, rgba(255,255,255,0.35) 0%, transparent 100%), radial-gradient(1px 1px at 85% 25%, rgba(255,255,255,0.25) 0%, transparent 100%), radial-gradient(1px 1px at 10% 65%, rgba(255,255,255,0.3) 0%, transparent 100%), radial-gradient(1px 1px at 40% 80%, rgba(255,255,255,0.2) 0%, transparent 100%)", pointerEvents: "none" }} />

      <div style={{ width: "100%", maxWidth: 430, position: "relative" }}>
        <AnimatePresence mode="wait">
          {phase.tag === "ready" && (
            <motion.div key="ready" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ height: "100dvh" }}>
              <BoosterCutScreen pack={pack} energy={energy} onCut={handleCut} onClose={onClose} />
            </motion.div>
          )}
          {phase.tag === "opening" && (
            <motion.div key="opening" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ height: "100dvh" }}>
              <OpeningScreen />
            </motion.div>
          )}
          {phase.tag === "pile" && (
            <motion.div key={`pile-${phase.cardIndex}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ height: "100dvh" }}>
              <CardPileScreen
                cards={phase.cards}
                cardIndex={phase.cardIndex}
                pileSlid={phase.pileSlid}
                onPileSlide={handlePileSlide}
                onCardPulled={handleCardPulled}
                onRevealAll={revealAll}
              />
            </motion.div>
          )}
          {phase.tag === "tension" && (
            <motion.div
              key={`tension-${phase.cardIndex}`}
              initial={{ opacity: 1 }}
              animate={{ opacity: 1 }}
              exit={{ x: -300, opacity: 0 }}
              transition={{ duration: 0.25 }}
              style={{ height: "100dvh", position: "absolute", inset: 0 }}
            >
              <CardTensionScreen
                card={phase.cards[phase.cardIndex]}
                cardIndex={phase.cardIndex}
                totalCards={phase.cards.length}
                taps={phase.taps}
                flipped={phase.flipped}
                onTap={handleTap}
                onNext={handleNext}
                onRevealAll={revealAll}
                soundEnabled={soundEnabled}
              />
            </motion.div>
          )}
          {phase.tag === "recap" && (
            <motion.div key="recap" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ height: "100dvh" }}>
              <RecapScreen cards={phase.cards} orbsEarned={phase.orbsEarned} onClose={onClose} onOpenAgain={onOpenAgain} soundEnabled={soundEnabled} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
