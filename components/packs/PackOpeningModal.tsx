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
  type Action,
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

const RARITY_AURA: Record<string, string> = {
  MYTHIQUE: "radial-gradient(ellipse at center, rgba(249,115,22,0.6) 0%, transparent 65%)",
  LEGENDAIRE: "radial-gradient(ellipse at center, rgba(234,179,8,0.7) 0%, rgba(234,179,8,0.3) 40%, transparent 70%)",
  CHROMATIQUE: "radial-gradient(ellipse at center, rgba(236,72,153,0.7) 0%, rgba(168,85,247,0.4) 40%, transparent 70%)",
  RAINBOW: "conic-gradient(from 0deg, #f00 0%, #f80 15%, #ff0 30%, #0f0 45%, #0bf 60%, #00f 75%, #f0f 90%, #f00 100%)",
};

const W = 220;
const H = 330;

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

// ─── Light Rays Effect ────────────────────────────────────────────────────────

function LightRaysEffect({ rarity }: { rarity: string }) {
  const isRainbow = rarity === "RAINBOW";
  const rayColor = rarity === "LEGENDAIRE" ? "#fbbf24" : rarity === "CHROMATIQUE" ? "#f472b6" : "#ffffff";
  return (
    <div style={{ position: "absolute", inset: "-90px", pointerEvents: "none", zIndex: 0, overflow: "hidden" }}>
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
        style={{ position: "absolute", inset: 0 }}
      >
        <svg viewBox="0 0 400 400" style={{ width: "100%", height: "100%", position: "absolute" }}>
          {Array.from({ length: 16 }).map((_, i) => {
            const angle = (i * 22.5 * Math.PI) / 180;
            const r1 = 50, r2 = i % 2 === 0 ? 190 : 130;
            const c = isRainbow ? `hsl(${i * 22.5}, 100%, 65%)` : rayColor;
            return (
              <line key={i}
                x1={200 + Math.cos(angle) * r1} y1={200 + Math.sin(angle) * r1}
                x2={200 + Math.cos(angle) * r2} y2={200 + Math.sin(angle) * r2}
                stroke={c} strokeWidth={i % 4 === 0 ? 3 : 1.5} strokeOpacity={i % 2 === 0 ? 0.6 : 0.3}
              />
            );
          })}
        </svg>
      </motion.div>
      <div style={{
        position: "absolute", inset: "15%", borderRadius: "50%",
        background: isRainbow
          ? "conic-gradient(#f00, #f80, #ff0, #0f0, #0bf, #00f, #f0f, #f00)"
          : `radial-gradient(ellipse at center, ${rayColor}55 0%, ${rayColor}22 50%, transparent 70%)`,
        filter: "blur(24px)", opacity: isRainbow ? 0.35 : 0.9,
      }} />
      {Array.from({ length: 12 }).map((_, i) => {
        const angle = (i * 30 * Math.PI) / 180;
        const radius = 90 + (i % 3) * 25;
        const size = i % 3 === 0 ? 6 : 4;
        const sc = isRainbow ? `hsl(${i * 30}, 100%, 70%)` : rayColor;
        return (
          <motion.div key={i}
            animate={{ opacity: [0, 1, 0], scale: [0, 1.5, 0] }}
            transition={{ duration: 1.1 + (i % 3) * 0.4, repeat: Infinity, delay: i * 0.1 }}
            style={{
              position: "absolute",
              left: `calc(50% + ${Math.cos(angle) * radius * 0.52}px)`,
              top: `calc(50% + ${Math.sin(angle) * radius * 0.52}px)`,
              width: size, height: size, borderRadius: "50%",
              background: sc, transform: "translate(-50%, -50%)",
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
        <div key={i} style={{
          width: i === current ? 20 : 8, height: 8, borderRadius: 4,
          background: i <= current ? "var(--color-accent, #ea4316)" : "rgba(255,255,255,0.2)",
          transition: "all 0.3s",
        }} />
      ))}
    </div>
  );
}

// ─── Pile depth layers (réutilisable) ─────────────────────────────────────────

function PileLayer({ count }: { count: number }) {
  const displayCount = Math.min(count, 4);
  if (displayCount === 0) return null;
  return (
    <>
      {Array.from({ length: displayCount }).map((_, i) => (
        <div key={i} style={{
          position: "absolute", width: W, height: H, borderRadius: 14,
          background: "linear-gradient(135deg, #122129, #0a1419)",
          border: "1.5px solid #22394a",
          transform: `translateX(${-(i + 1) * 5}px) translateY(${(i + 1) * 5}px) rotate(${-(i + 1) * 1.5}deg)`,
          zIndex: displayCount - i,
          boxShadow: `${(i + 1) * 3}px ${(i + 1) * 3}px ${(i + 1) * 8}px rgba(0,0,0,0.5)`,
        }} />
      ))}
    </>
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
          style={{ position: "relative", width: W, height: H }}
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

// ─── Pile Intro Screen ────────────────────────────────────────────────────────
// Pile au centre, l'utilisateur touche pour démarrer.

function PileIntroScreen({ cards, onPileSlide, onRevealAll }: {
  cards: DrawnCard[]; onPileSlide: () => void; onRevealAll: () => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", paddingTop: 20, paddingBottom: 32 }}>
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <motion.div
          whileTap={{ scale: 0.97 }}
          onClick={onPileSlide}
          style={{ position: "relative", width: W, height: H, cursor: "pointer" }}
        >
          {/* Lueur d'invitation */}
          <div style={{ position: "absolute", inset: "-20%", background: "radial-gradient(ellipse at center, rgba(234,67,22,0.2) 0%, transparent 65%)", filter: "blur(24px)", borderRadius: "50%", pointerEvents: "none" }} />

          {/* Couches de profondeur (cartes du dessous) */}
          <PileLayer count={cards.length - 1} />

          {/* Carte du dessus */}
          <div style={{ position: "absolute", width: W, height: H, zIndex: cards.length + 1 }}>
            <CardBack width={W} height={H} borderRadius={14} />
          </div>

          {/* Label pulsant */}
          <motion.p
            animate={{ opacity: [0.35, 0.85, 0.35] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
            style={{
              position: "absolute", bottom: -28, left: "50%", transform: "translateX(-50%)",
              margin: 0, whiteSpace: "nowrap",
              color: "rgba(255,255,255,0.7)", fontSize: 11, fontWeight: 700, letterSpacing: 2,
              pointerEvents: "none",
            }}
          >
            TOUCHE POUR RÉVÉLER
          </motion.p>
        </motion.div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "0 20px" }}>
        <button onClick={onRevealAll} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.3)", fontSize: 13, fontWeight: 700, fontFamily: "var(--font-inter)" }}>
          Tout révéler &gt;&gt;
        </button>
      </div>
    </div>
  );
}

// ─── Card In Center ───────────────────────────────────────────────────────────
// Gère la face cachée (tension/flip) et la face visible (révélée).
// Le composant se remonte à chaque cardIndex (key= dans AnimatePresence) → reset auto du local state.

function CardInCenter({ card, taps, flipped, onTap, onNext, soundEnabled }: {
  card: DrawnCard; taps: number; flipped: boolean;
  onTap: () => void; onNext: () => void; soundEnabled: boolean;
}) {
  const [revealReady, setRevealReady] = useState(false);
  const [imgError, setImgError] = useState(false);
  const dragX = useMotionValue(0);

  const maxTaps = getTensionSteps(card);
  const isSpecial = ["LEGENDAIRE", "CHROMATIQUE", "RAINBOW"].includes(card.rarity);
  const rarity = card.rarity as Rarity;
  const glowColor = RARITY_GLOW[card.rarity] ?? "rgba(255,255,255,0.3)";
  const borderColor = RARITY_BORDER[card.rarity] ?? "#ffffff";

  // Sons + vibration à chaque montée en tension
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

  // Son + vibration au retournement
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
    if (info.offset.x < -60 || info.velocity.x < -300) onNext();
    else dragX.set(0);
  };

  // Aura pré-flip
  const auraType: "none" | "white" | "color" =
    taps === 0 || taps >= maxTaps ? "none" :
    maxTaps >= 3 && taps === 1 ? "white" : "color";

  const shouldTremble = !flipped && taps > 0 && taps < maxTaps && maxTaps >= 3;
  const bigTremble = shouldTremble && card.isSecret;
  const showZoom = !flipped && taps === 1 && maxTaps >= 3;

  const faceStyle: React.CSSProperties = {
    position: "absolute", inset: 0,
    backfaceVisibility: "hidden",
    WebkitBackfaceVisibility: "hidden",
  };

  return (
    <div style={{ position: "relative", width: W, height: H }}>

      {/* WTF (cartes secrètes, taps 1-2) */}
      {card.isSecret && taps >= 1 && !flipped && (
        <div style={{ position: "absolute", top: -52, left: 0, right: 0, textAlign: "center" }}>
          <motion.h1
            animate={{ x: [-2, 2, -2, 2, 0], rotate: [-1, 1, -1, 1, 0] }}
            transition={{ duration: 0.35, repeat: Infinity, repeatDelay: 0.3 }}
            style={{ fontFamily: "var(--font-unbounded)", fontWeight: 900, fontSize: 36, color: "#fff", textShadow: "2px 0 0 #f9232f, -2px 0 0 #6ddcfd", letterSpacing: 2, margin: 0 }}
          >
            WTF ?!
          </motion.h1>
        </div>
      )}

      {/* Titre rareté (après révélation, pour raretés spéciales) */}
      {revealReady && isSpecial && (
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
          style={{ position: "absolute", top: -44, left: 0, right: 0, textAlign: "center" }}
        >
          <span style={{ fontFamily: "var(--font-unbounded)", fontWeight: 900, fontSize: 26, letterSpacing: 3, ...getSpecialTitleStyle(card.rarity) }}>
            {card.rarity === "LEGENDAIRE" ? "LÉGENDAIRE" : RARITY_LABELS[rarity]?.toUpperCase()}
          </span>
        </motion.div>
      )}

      {/* Aura pré-flip */}
      {auraType !== "none" && !flipped && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.5, 1, 0.5], scale: [1, 1.05, 1] }}
          transition={{ duration: 1.4, repeat: Infinity }}
          style={{ position: "absolute", inset: -48, borderRadius: "50%", filter: "blur(22px)", pointerEvents: "none",
            background: auraType === "white"
              ? "radial-gradient(ellipse at center, rgba(255,255,255,0.5) 0%, transparent 65%)"
              : (RARITY_AURA[card.rarity] ?? "radial-gradient(ellipse at center, rgba(255,255,255,0.4) 0%, transparent 65%)"),
          }}
        />
      )}

      {/* Halo post-révélation */}
      {revealReady && (
        <div style={{ position: "absolute", inset: -24, background: `radial-gradient(ellipse at center, ${glowColor} 0%, transparent 65%)`, filter: "blur(16px)", borderRadius: "50%", pointerEvents: "none" }} />
      )}

      {/* Rayons lumineux (spéciaux, après révélation) */}
      {revealReady && isSpecial && <LightRaysEffect rarity={card.rarity} />}

      {/* Tremblement + zoom */}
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
        <motion.div animate={{ scale: showZoom ? 1.05 : 1 }} transition={{ duration: 0.3 }}>

          {/* Flip container + interactivité */}
          <motion.div
            drag={revealReady ? "x" : false}
            dragConstraints={{ left: -300, right: 50 }}
            dragElastic={0.1}
            style={{ x: revealReady ? dragX : undefined, cursor: "pointer", touchAction: "none" }}
            onDragEnd={revealReady ? handleSwipeEnd : undefined}
            onTap={revealReady ? onNext : onTap}
            whileTap={{ scale: 0.97 }}
          >
            <div style={{ perspective: "1200px" }}>
              <motion.div
                animate={{ rotateY: flipped ? 180 : 0 }}
                transition={{ duration: 0.55, ease: "easeInOut" }}
                style={{ transformStyle: "preserve-3d", position: "relative", width: W, height: H }}
                onAnimationComplete={() => { if (flipped) handleRevealDone(); }}
              >
                {/* Face cachée */}
                <div style={faceStyle}>
                  <CardBack width={W} height={H} borderRadius={14} />
                </div>

                {/* Face visible — JAMAIS motion.div ici (Framer Motion écraserait rotateY) */}
                <div style={{ ...faceStyle, transform: "rotateY(180deg)" }}>
                  {imgError ? (
                    <CardBack width={W} height={H} borderRadius={14} />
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

                  {/* Badges */}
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

      {/* Bannière Rainbow */}
      {revealReady && card.rarity === "RAINBOW" && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          style={{ position: "absolute", bottom: -48, left: "50%", transform: "translateX(-50%)", whiteSpace: "nowrap" }}
        >
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(18,33,41,0.85)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 100, padding: "6px 14px", color: "rgba(255,255,255,0.8)", fontSize: 12, fontWeight: 600 }}>
            🔓 Cases #033 → #038 révélées dans ta collection
          </div>
        </motion.div>
      )}

      {/* Indication post-révélation */}
      {revealReady && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.4, 0.8, 0.4] }}
          transition={{ duration: 1.4, repeat: Infinity, delay: 0.3 }}
          style={{ position: "absolute", bottom: -28, left: "50%", transform: "translateX(-50%)", margin: 0, whiteSpace: "nowrap", color: "rgba(255,255,255,0.55)", fontSize: 10, fontWeight: 700, letterSpacing: 2, pointerEvents: "none" }}
        >
          TOUCHE POUR CONTINUER
        </motion.p>
      )}
    </div>
  );
}

// ─── Card Flow Screen ─────────────────────────────────────────────────────────
// Flux principal : pile à droite + carte en centre.

function CardFlowScreen({ cardIndex, cards, taps, flipped, dispatch, soundEnabled, onRevealAll }: {
  cardIndex: number; cards: DrawnCard[]; taps: number; flipped: boolean;
  dispatch: React.Dispatch<Action>; soundEnabled: boolean; onRevealAll: () => void;
}) {
  const remaining = cards.length - cardIndex - 1; // cartes encore dans le tas
  // Pile à center+95px : marginLeft = -(W/2) + 95 = -15px
  const PILE_LEFT_OFFSET = -(W / 2) + 95;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", paddingTop: 20, paddingBottom: 32 }}>
      {/* Barre haute */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px", marginBottom: 16 }}>
        <div style={{ width: 40 }} />
        <ProgressDots total={cards.length} current={cardIndex} />
        <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, fontWeight: 700, minWidth: 40, textAlign: "right" }}>
          {cardIndex + 1}/{cards.length}
        </span>
      </div>

      {/* Zone carte + tas */}
      <div style={{ flex: 1, position: "relative" }}>

        {/* Tas à droite (z-index bas, derrière la carte) */}
        {remaining > 0 && (
          <div style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            marginLeft: PILE_LEFT_OFFSET,
            marginTop: -(H / 2),
            width: W,
            height: H,
            zIndex: 1,
          }}>
            <PileLayer count={remaining} />
            {/* Carte du dessus du tas (face cachée) */}
            <div style={{ position: "absolute", width: W, height: H, zIndex: remaining + 1 }}>
              <CardBack width={W} height={H} borderRadius={14} />
            </div>
            {/* Compteur */}
            <motion.p
              animate={{ opacity: [0.3, 0.6, 0.3] }}
              transition={{ duration: 2, repeat: Infinity }}
              style={{ position: "absolute", bottom: -22, left: "50%", transform: "translateX(-50%)", margin: 0, whiteSpace: "nowrap", color: "rgba(255,255,255,0.4)", fontSize: 10, fontWeight: 700, letterSpacing: 1, pointerEvents: "none" }}
            >
              ×{remaining}
            </motion.p>
          </div>
        )}

        {/* Carte en centre (AnimatePresence gère l'entrée/sortie par cardIndex) */}
        <div style={{ position: "absolute", left: "50%", top: "50%", marginLeft: -(W / 2), marginTop: -(H / 2), zIndex: 2 }}>
          <AnimatePresence mode="sync">
            <motion.div
              key={cardIndex}
              initial={{ x: 95, opacity: 0 }}
              animate={{ x: 0, opacity: 1, transition: { type: "spring", stiffness: 300, damping: 28 } }}
              exit={{ x: -400, opacity: 0, transition: { duration: 0.28, ease: "easeIn" } }}
            >
              <CardInCenter
                card={cards[cardIndex]}
                taps={taps}
                flipped={flipped}
                onTap={() => dispatch({ type: "TAP" })}
                onNext={() => dispatch({ type: "NEXT_CARD" })}
                soundEnabled={soundEnabled}
              />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Bas */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "0 20px" }}>
        <button onClick={onRevealAll} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.25)", fontSize: 13, fontWeight: 700, fontFamily: "var(--font-inter)" }}>
          Tout révéler &gt;&gt;
        </button>
      </div>
    </div>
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

  const revealAll = useCallback(() => {
    stopRumble();
    dispatch({ type: "REVEAL_ALL" });
  }, []);

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "stretch", justifyContent: "center", background: "#070c10" }}
      onPointerDown={() => unlockSounds()}
    >
      {/* Fond étoilé */}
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
            <motion.div key="pile" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} style={{ height: "100dvh" }}>
              <PileIntroScreen
                cards={phase.cards}
                onPileSlide={handlePileSlide}
                onRevealAll={revealAll}
              />
            </motion.div>
          )}

          {phase.tag === "card" && (
            <motion.div key="card-flow" initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ height: "100dvh" }}>
              <CardFlowScreen
                cardIndex={phase.cardIndex}
                cards={phase.cards}
                taps={phase.taps}
                flipped={phase.flipped}
                dispatch={dispatch}
                soundEnabled={soundEnabled}
                onRevealAll={revealAll}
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
