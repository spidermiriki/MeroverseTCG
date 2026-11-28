"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence, useMotionValue, PanInfo } from "framer-motion";
import { X, Zap } from "lucide-react";
import { RARITY_LABELS, type Rarity } from "@/lib/pack-odds";
import { CardBack } from "./CardBack";
import { play, startRumble, stopRumble, unlockSounds, RARITY_REVEAL_SOUND } from "@/lib/sounds";

interface DrawnCard {
  id: string;
  number: number;
  name: string;
  rarity: string;
  imageUrl: string;
  isSecret: boolean;
  isNew: boolean;
}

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

type Phase =
  | { tag: "ready" }
  | { tag: "opening" }
  | { tag: "pile"; cardIndex: number; cards: DrawnCard[]; orbsEarned: number }
  | { tag: "suspense"; cardIndex: number; cards: DrawnCard[]; orbsEarned: number }
  | { tag: "recap"; cards: DrawnCard[]; orbsEarned: number };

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

const SPECIAL_RARITIES = new Set(["LEGENDAIRE", "CHROMATIQUE", "RAINBOW"]);

function getSpecialTitleStyle(rarity: string): React.CSSProperties {
  if (rarity === "LEGENDAIRE") return { background: "linear-gradient(135deg, #fde68a, #eab308, #f59e0b)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" };
  if (rarity === "CHROMATIQUE") return { background: "linear-gradient(135deg, #f9a8d4, #ec4899, #a855f7)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" };
  return { background: "linear-gradient(90deg, #f00, #f80, #ff0, #0f0, #0bf, #00f, #f0f)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" };
}

function getSpecialBg(rarity: string): string {
  if (rarity === "LEGENDAIRE") return "radial-gradient(ellipse at center, rgba(234,179,8,0.2) 0%, transparent 65%)";
  if (rarity === "CHROMATIQUE") return "radial-gradient(ellipse at 50% 60%, rgba(236,72,153,0.4) 0%, rgba(168,85,247,0.2) 40%, transparent 70%)";
  return "radial-gradient(ellipse at center, rgba(150,100,255,0.2) 0%, rgba(255,100,0,0.1) 50%, transparent 70%)";
}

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
  const [progress, setProgress] = useState(0); // 0–1
  const [torn, setTorn] = useState(false);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!boosterRef.current) return;
    const rect = boosterRef.current.getBoundingClientRect();
    const relY = e.clientY - rect.top;
    if (relY > rect.height * 0.3) return; // only top 30%
    setCutting(true);
    setCutY(relY);
    setProgress(0);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!cutting || !boosterRef.current) return;
    const rect = boosterRef.current.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setProgress(relX);
    if (relX >= 0.85 && !torn) {
      setTorn(true);
      setCutting(false);
      onCut();
    }
  };

  const handlePointerUp = () => {
    if (!torn) {
      setCutting(false);
      setProgress(0);
    }
  };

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
          <div
            ref={boosterRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            style={{ position: "relative", width: "100%", height: "100%", touchAction: "none", cursor: "crosshair" }}
          >
            {/* Glow behind */}
            <div style={{ position: "absolute", inset: "-20%", background: "radial-gradient(ellipse at center, rgba(234,67,22,0.3) 0%, rgba(109,220,253,0.2) 50%, transparent 70%)", filter: "blur(20px)", borderRadius: "50%" }} />
            <div style={{ position: "relative", zIndex: 1, width: "100%", height: "100%", borderRadius: 12, overflow: "hidden", boxShadow: "0 0 20px rgba(255,255,255,0.2), 0 16px 32px rgba(0,0,0,0.5)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pack.imageUrl} alt={pack.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>

            {/* Cut guide line */}
            <div style={{ position: "absolute", top: "15%", left: 8, right: 8, height: 1, background: "rgba(109,220,253,0.25)", borderRadius: 1, pointerEvents: "none" }}>
              {/* Dashes */}
              <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(to right, rgba(109,220,253,0.4) 0px, rgba(109,220,253,0.4) 6px, transparent 6px, transparent 12px)" }} />
            </div>

            {/* Luminous trail */}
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

function CardPileScreen({ cards, cardIndex, onCardPulled, onRevealAll }: {
  cards: DrawnCard[]; cardIndex: number; onCardPulled: () => void; onRevealAll: () => void;
}) {
  const remaining = cards.length - cardIndex;
  const dragY = useMotionValue(0);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y < -70 || info.velocity.y < -400) {
      onCardPulled();
    } else {
      dragY.set(0);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", paddingTop: 20, paddingBottom: 32 }}>
      <div style={{ display: "flex", justifyContent: "center", padding: "12px 0 20px" }}>
        <ProgressDots total={cards.length} current={cardIndex} />
      </div>
      <p style={{ textAlign: "center", color: "rgba(255,255,255,0.5)", fontSize: 12, fontWeight: 700, letterSpacing: 1, marginBottom: 4 }}>
        Carte {cardIndex + 1} / {cards.length}
      </p>

      <div style={{ flex: 1, display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 48 }}>
        <div style={{ position: "relative", width: 180, height: 270 }}>
          {/* Stack layers */}
          {Array.from({ length: Math.min(remaining - 1, 2) }).map((_, i) => (
            <div key={i} style={{
              position: "absolute", width: 180, height: 270, borderRadius: 12,
              background: "linear-gradient(135deg, #122129, #0a1419)", border: "1.5px solid #22394a",
              transform: `translateX(${(i + 1) * 5}px) translateY(${(i + 1) * -4}px) rotate(${(i + 1) * 2}deg)`,
              zIndex: -1 - i,
            }} />
          ))}

          {/* Top card — draggable up or tappable */}
          <motion.div
            drag="y"
            dragConstraints={{ top: -400, bottom: 0 }}
            dragElastic={0.15}
            onDragEnd={handleDragEnd}
            style={{ y: dragY, cursor: "grab", touchAction: "none", zIndex: 2 }}
            whileTap={{ cursor: "grabbing", scale: 1.02 }}
            onClick={onCardPulled}
          >
            <CardBack width={180} height={270} borderRadius={12} />
          </motion.div>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, padding: "0 20px" }}>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 12, fontWeight: 600 }}>
          Glisse vers le haut ou touche ↑
        </p>
        <button onClick={onRevealAll} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.35)", fontSize: 13, fontWeight: 700, fontFamily: "var(--font-inter)" }}>
          Tout révéler &gt;&gt;
        </button>
      </div>
    </div>
  );
}

// ─── Card Suspense + Flip + Reveal Screen ─────────────────────────────────────

function CardSuspenseScreen({ card, cardIndex, totalCards, onNext, onRevealAll, soundEnabled }: {
  card: DrawnCard; cardIndex: number; totalCards: number;
  onNext: () => void; onRevealAll: () => void; soundEnabled: boolean;
}) {
  const [flipped, setFlipped] = useState(false);
  const [revealReady, setRevealReady] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [secretStep, setSecretStep] = useState<0 | 1 | 2 | 3>(card.isSecret ? 1 : 0);
  const dragX = useMotionValue(0);

  const isSpecialRarity = SPECIAL_RARITIES.has(card.rarity);
  const rarity = card.rarity as Rarity;
  const glowColor = RARITY_GLOW[card.rarity] ?? "rgba(255,255,255,0.3)";
  const borderColor = RARITY_BORDER[card.rarity] ?? "#ffffff";
  const remaining = totalCards - cardIndex - 1;

  useEffect(() => {
    if (secretStep === 1) {
      startRumble(soundEnabled);
      const t = setTimeout(() => setSecretStep(2), 2000);
      return () => clearTimeout(t);
    }
    if (secretStep === 2) {
      const t = setTimeout(() => setSecretStep(3), 1800);
      return () => clearTimeout(t);
    }
  }, [secretStep, soundEnabled]);

  const handleRevealDone = () => {
    if (!revealReady) {
      setRevealReady(true);
      play(RARITY_REVEAL_SOUND[card.rarity] ?? "reveal-common", soundEnabled);
      if (card.isNew) play("new-card", soundEnabled);
    }
  };

  // Single tap handler for the whole screen
  const handleTap = () => {
    if (revealReady) { onNext(); return; }
    if (!flipped) {
      if (card.isSecret) {
        if (secretStep < 3) {
          setSecretStep((s) => Math.min(3, (s as number) + 1) as 1 | 2 | 3);
        } else {
          stopRumble();
          setFlipped(true);
          play("card-flip", soundEnabled);
          play("secret-reveal", soundEnabled);
        }
      } else {
        setFlipped(true);
        play("card-flip", soundEnabled);
      }
    }
  };

  const handleSwipeEnd = (_: unknown, info: PanInfo) => {
    if (!revealReady) return;
    if (Math.abs(info.offset.x) > 60 || Math.abs(info.velocity.x) > 300) {
      onNext();
    } else {
      dragX.set(0);
    }
  };

  // Both faces need -webkit-backface-visibility for iOS Safari
  const faceStyle: React.CSSProperties = {
    position: "absolute", inset: 0,
    backfaceVisibility: "hidden",
    WebkitBackfaceVisibility: "hidden",
  };

  return (
    <motion.div
      style={{
        display: "flex", flexDirection: "column", height: "100%",
        paddingTop: 16, paddingBottom: 32, position: "relative",
        x: dragX, touchAction: "pan-y",
      }}
      drag={revealReady ? "x" : false}
      dragConstraints={{ left: -300, right: 300 }}
      dragElastic={0.15}
      onDragEnd={handleSwipeEnd}
      onTap={handleTap}
    >
      {/* Background glow for special revealed */}
      {revealReady && isSpecialRarity && (
        <div style={{ position: "absolute", inset: 0, background: getSpecialBg(card.rarity), pointerEvents: "none" }} />
      )}

      {/* Top bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px", marginBottom: 12 }}>
        <div style={{ width: 40 }} />
        <ProgressDots total={totalCards} current={cardIndex} />
        <span style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, fontWeight: 700, minWidth: 60, textAlign: "right" }}>
          {cardIndex + 1}/{totalCards}
        </span>
      </div>

      {/* WTF title (secret steps 1-3, before flip) */}
      {card.isSecret && secretStep >= 1 && !flipped && (
        <div style={{ textAlign: "center", padding: "16px 0 12px" }}>
          <motion.h1
            animate={secretStep <= 2 ? { x: [-2, 2, -2, 2, 0] } : {}}
            transition={{ duration: 0.3, repeat: secretStep <= 2 ? Infinity : 0, repeatDelay: 0.4 }}
            style={{ fontFamily: "var(--font-unbounded)", fontWeight: 900, fontSize: 36, color: "#fff", textShadow: "2px 0 0 #f9232f, -2px 0 0 #6ddcfd", letterSpacing: 2 }}
          >
            WTF ?!
          </motion.h1>
        </div>
      )}

      {/* Special rarity title (after reveal) */}
      {revealReady && isSpecialRarity && (
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} style={{ textAlign: "center", marginBottom: 16 }}>
          <span style={{ fontFamily: "var(--font-unbounded)", fontWeight: 900, fontSize: 32, letterSpacing: 3, ...getSpecialTitleStyle(card.rarity) }}>
            {card.rarity === "LEGENDAIRE" ? "LÉGENDAIRE" : RARITY_LABELS[rarity]?.toUpperCase()}
          </span>
        </motion.div>
      )}

      {/* Card area */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
        {/* Rarity pulse glow — special non-secret before flip */}
        {!flipped && !card.isSecret && isSpecialRarity && (
          <motion.div animate={{ opacity: [0.3, 0.8, 0.3] }} transition={{ duration: 1.4, repeat: Infinity }}
            style={{ position: "absolute", inset: -40, background: `radial-gradient(ellipse at center, ${glowColor} 0%, transparent 55%)`, filter: "blur(20px)", pointerEvents: "none" }} />
        )}
        {/* Secret glow step 2+ */}
        {card.isSecret && secretStep >= 2 && !flipped && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            style={{ position: "absolute", inset: -40, background: `radial-gradient(ellipse at center, ${glowColor} 0%, transparent 55%)`, filter: "blur(30px)", pointerEvents: "none" }} />
        )}
        {/* Post-flip rarity glow */}
        {revealReady && (
          <div style={{ position: "absolute", inset: -24, background: `radial-gradient(ellipse at center, ${glowColor} 0%, transparent 65%)`, filter: "blur(16px)", borderRadius: "50%", pointerEvents: "none" }} />
        )}

        {/* Tremble wrapper (independent from flip axis) */}
        <motion.div
          animate={!flipped && card.isSecret && secretStep >= 1 && secretStep <= 2
            ? { x: [-4, 4, -4], rotate: [-2, 2, -2] }
            : { x: 0, rotate: 0 }}
          transition={{ duration: 0.3, repeat: !flipped && card.isSecret && secretStep <= 2 ? Infinity : 0 }}
          style={{ position: "relative" }}
        >
          {/* CardStack behind */}
          {!flipped && remaining > 0 && (
            <div style={{ position: "absolute", right: -18, top: 10, pointerEvents: "none" }}>
              {Array.from({ length: Math.min(remaining, 2) }).map((_, i) => (
                <div key={i} style={{ position: "absolute", width: 220, height: 330, borderRadius: 14, background: "linear-gradient(135deg, #122129, #0a1419)", border: "1.5px solid #22394a", transform: `rotate(${(i + 1) * 5}deg) translateX(${(i + 1) * 8}px)`, zIndex: -1 - i }} />
              ))}
            </div>
          )}

          {/* perspective wrapper + flip container */}
          <div style={{ perspective: "1200px" }}>
            <motion.div
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={{ duration: 0.5, ease: "easeInOut" }}
              style={{ transformStyle: "preserve-3d", position: "relative", width: 220, height: 330 }}
              onAnimationComplete={() => { if (flipped) handleRevealDone(); }}
            >
              {/* Back face — CardBack, faces camera at rotateY=0 */}
              <div style={faceStyle}>
                <CardBack width={220} height={330} borderRadius={14} />
              </div>

              {/* Front face — pre-rotated 180° with plain CSS, NO Framer Motion.
                  Critical: do NOT use motion.div here or Framer Motion will override
                  the transform and break the flip. */}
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
        {revealReady ? (
          <span style={{ color: "rgba(255,255,255,0.65)", fontSize: 13, fontWeight: 700 }}>
            {remaining > 0 ? "← Glisse ou touche →" : "Voir le récap"}
          </span>
        ) : card.isSecret ? (
          <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, fontWeight: 600 }}>
            {secretStep < 3 ? `${secretStep}/3 · Touche pour accélérer` : "Touche pour révéler"}
          </span>
        ) : (
          <span style={{ color: "rgba(255,255,255,0.4)", fontSize: 12, fontWeight: 600 }}>Touche pour révéler</span>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); onRevealAll(); }}
          style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.3)", fontSize: 13, fontWeight: 700, fontFamily: "var(--font-inter)" }}
        >
          Tout révéler &gt;&gt;
        </button>
      </div>
    </motion.div>
  );
}

// ─── Recap Screen ─────────────────────────────────────────────────────────────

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
      {card.isNew && (
        <div style={{ position: "absolute", top: -7, left: -5, background: "#f9232f", color: "#fff", fontSize: 8, fontWeight: 900, fontFamily: "var(--font-unbounded)", padding: "2px 5px", borderRadius: 100, boxShadow: "0 0 6px rgba(249,35,47,0.6)", letterSpacing: 0.5, zIndex: 2 }}>NEW</div>
      )}
      <div style={{ position: "absolute", top: -7, right: -5, background: "#0a1419", border: `1px solid ${borderColor}`, color: borderColor, fontSize: 7, fontWeight: 800, fontFamily: "var(--font-unbounded)", padding: "2px 5px", borderRadius: 100, letterSpacing: 0.3, zIndex: 2, maxWidth: 60, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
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
  useEffect(() => {
    if (orbsEarned > 0) play("orbs", soundEnabled);
  }, [orbsEarned, soundEnabled]);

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
          {cards.slice(0, 3).map((card, i) => <RecapCard key={card.id + i} card={card} delay={i * 0.08} />)}
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          {cards.slice(3, 5).map((card, i) => <RecapCard key={card.id + i + 3} card={card} delay={(i + 3) * 0.08} />)}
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
  const [phase, setPhase] = useState<Phase>({ tag: "ready" });

  // Block body scroll while modal is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const openBooster = useCallback(async () => {
    setPhase({ tag: "opening" });
    try {
      let cards: DrawnCard[];
      let orbsEarned: number;
      if (mockFetch) {
        const data = await mockFetch();
        cards = data.cards;
        orbsEarned = data.orbsEarned;
      } else {
        const res = await fetch("/api/packs/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ packId: pack.id, isFree }) });
        const data = await res.json();
        if (!res.ok) { setPhase({ tag: "ready" }); return; }
        cards = data.cards;
        orbsEarned = data.orbsEarned ?? 0;
      }
      setPhase({ tag: "pile", cardIndex: 0, cards, orbsEarned });
    } catch {
      setPhase({ tag: "ready" });
    }
  }, [pack.id, isFree, mockFetch]);

  const startCut = useCallback(() => {
    play("booster-tear", soundEnabled);
    openBooster();
  }, [soundEnabled, openBooster]);

  const handleCardPulled = useCallback(() => {
    if (phase.tag !== "pile") return;
    play("tap", soundEnabled);
    setPhase({ tag: "suspense", cardIndex: phase.cardIndex, cards: phase.cards, orbsEarned: phase.orbsEarned });
  }, [phase, soundEnabled]);

  const handleNext = useCallback(() => {
    if (phase.tag !== "suspense") return;
    const { cardIndex, cards, orbsEarned } = phase;
    const nextIndex = cardIndex + 1;
    if (nextIndex >= cards.length) {
      setPhase({ tag: "recap", cards, orbsEarned });
    } else {
      // Return to pile so user pulls the next card manually
      setPhase({ tag: "pile", cardIndex: nextIndex, cards, orbsEarned });
    }
  }, [phase]);

  const revealAll = useCallback(() => {
    if (phase.tag === "suspense" || phase.tag === "pile") {
      stopRumble();
      setPhase({ tag: "recap", cards: phase.cards, orbsEarned: phase.orbsEarned });
    }
  }, [phase]);

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "stretch", justifyContent: "center", background: "#070c10" }}
      onPointerDown={() => unlockSounds()}
    >
      {/* Stars */}
      <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(1px 1px at 20% 30%, rgba(255,255,255,0.4) 0%, transparent 100%), radial-gradient(1px 1px at 55% 15%, rgba(255,255,255,0.3) 0%, transparent 100%), radial-gradient(1px 1px at 70% 50%, rgba(255,255,255,0.35) 0%, transparent 100%), radial-gradient(1px 1px at 85% 25%, rgba(255,255,255,0.25) 0%, transparent 100%), radial-gradient(1px 1px at 10% 65%, rgba(255,255,255,0.3) 0%, transparent 100%), radial-gradient(1px 1px at 40% 80%, rgba(255,255,255,0.2) 0%, transparent 100%)", pointerEvents: "none" }} />

      <div style={{ width: "100%", maxWidth: 430, position: "relative" }}>
        <AnimatePresence mode="wait">
          {phase.tag === "ready" && (
            <motion.div key="ready" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ height: "100dvh" }}>
              <BoosterCutScreen pack={pack} energy={energy} onCut={startCut} onClose={onClose} />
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
                onCardPulled={handleCardPulled}
                onRevealAll={revealAll}
              />
            </motion.div>
          )}
          {phase.tag === "suspense" && (
            <motion.div key={`suspense-${phase.cardIndex}`} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ height: "100dvh" }}>
              <CardSuspenseScreen
                card={phase.cards[phase.cardIndex]}
                cardIndex={phase.cardIndex}
                totalCards={phase.cards.length}
                onNext={handleNext}
                onRevealAll={revealAll}
                soundEnabled={soundEnabled}
              />
            </motion.div>
          )}
          {phase.tag === "recap" && (
            <motion.div key="recap" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ height: "100dvh" }}>
              <RecapScreen
                cards={phase.cards}
                orbsEarned={phase.orbsEarned}
                onClose={onClose}
                onOpenAgain={onOpenAgain}
                soundEnabled={soundEnabled}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
