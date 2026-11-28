"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence, useMotionValue, PanInfo } from "framer-motion";
import { X, Zap } from "lucide-react";
import { RARITY_LABELS, type Rarity } from "@/lib/pack-odds";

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
  // Si fourni, remplace l'appel à /api/packs/open (mode preview/dev sans écriture en base)
  mockFetch?: () => Promise<{ cards: DrawnCard[]; orbsEarned: number }>;
}

type Phase =
  | { tag: "ready" }
  | { tag: "opening" }
  | { tag: "secret"; step: 1 | 2 | 3; cardIndex: number; cards: DrawnCard[]; orbsEarned: number }
  | { tag: "reveal"; cardIndex: number; cards: DrawnCard[]; orbsEarned: number }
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
  if (rarity === "LEGENDAIRE") {
    return {
      background: "linear-gradient(135deg, #fde68a, #eab308, #f59e0b)",
      WebkitBackgroundClip: "text",
      WebkitTextFillColor: "transparent",
      backgroundClip: "text",
    };
  }
  if (rarity === "CHROMATIQUE") {
    return {
      background: "linear-gradient(135deg, #f9a8d4, #ec4899, #a855f7)",
      WebkitBackgroundClip: "text",
      WebkitTextFillColor: "transparent",
      backgroundClip: "text",
    };
  }
  // RAINBOW
  return {
    background: "linear-gradient(90deg, #f00, #f80, #ff0, #0f0, #0bf, #00f, #f0f)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    backgroundClip: "text",
  };
}

function getSpecialBg(rarity: string): string {
  if (rarity === "LEGENDAIRE") return "radial-gradient(ellipse at center, rgba(234,179,8,0.2) 0%, transparent 65%)";
  if (rarity === "CHROMATIQUE") return "radial-gradient(ellipse at 50% 60%, rgba(236,72,153,0.4) 0%, rgba(168,85,247,0.2) 40%, transparent 70%)";
  return "radial-gradient(ellipse at center, rgba(150,100,255,0.2) 0%, rgba(255,100,0,0.1) 50%, transparent 70%)";
}

// Mystery card shown during secret announcement
function MysteryCard({ glow, rotation = 0 }: { glow?: string; rotation?: number }) {
  return (
    <div
      style={{
        width: 220,
        height: 330,
        borderRadius: 16,
        overflow: "hidden",
        background: "#0d1b25",
        border: glow ? `2px solid ${glow}` : "2px solid #334155",
        boxShadow: glow ? `0 0 30px ${glow}, 0 0 60px ${glow}` : "0 0 10px rgba(109,220,253,0.3)",
        position: "relative",
        transform: `rotate(${rotation}deg)`,
      }}
    >
      {/* Top red bar */}
      <div style={{ position: "absolute", top: "15%", left: 0, right: 0, height: 10, background: "#dc2626" }} />
      {/* Middle cyan bar */}
      <div style={{ position: "absolute", top: "45%", left: 0, right: 0, height: 6, background: "#6ddcfd" }} />
      {/* Bottom dark bar */}
      <div style={{ position: "absolute", top: "60%", left: 0, right: 0, height: 6, background: "#334155" }} />
      {/* Circle with ? */}
      <div style={{
        position: "absolute",
        top: "50%", left: "50%",
        transform: "translate(-50%, -50%)",
        width: 80, height: 80,
        borderRadius: "50%",
        border: "2px solid #6ddcfd",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}>
        <span style={{ color: "#fff", fontSize: 36, fontWeight: 900 }}>?</span>
      </div>
      {/* ? ? ? at bottom */}
      <div style={{
        position: "absolute",
        bottom: 24, left: 0, right: 0,
        textAlign: "center",
        color: "rgba(255,255,255,0.5)",
        fontSize: 18,
        fontWeight: 700,
        letterSpacing: 8,
      }}>
        ? ? ?
      </div>
    </div>
  );
}

// Stack of unrevealed card backs
function CardStack({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <div style={{ position: "absolute", right: -18, top: 10, pointerEvents: "none" }}>
      {Array.from({ length: Math.min(count, 2) }).map((_, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            width: 220,
            height: 330,
            borderRadius: 14,
            background: "linear-gradient(135deg, #122129, #0a1419)",
            border: "1.5px solid #22394a",
            boxShadow: "0 4px 10px rgba(0,0,0,0.4)",
            transform: `rotate(${(i + 1) * 5}deg) translateX(${(i + 1) * 8}px)`,
            zIndex: -1 - i,
          }}
        />
      ))}
    </div>
  );
}

// Progress dots
function ProgressDots({ total, current }: { total: number; current: number }) {
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          style={{
            width: i === current ? 20 : 8,
            height: 8,
            borderRadius: 4,
            background: i <= current ? "var(--color-accent, #ea4316)" : "rgba(255,255,255,0.2)",
            transition: "all 0.3s",
          }}
        />
      ))}
    </div>
  );
}

// ─── Screens ──────────────────────────────────────────────────────────────────

function BoosterReadyScreen({
  pack,
  energy,
  onOpen,
  onClose,
}: {
  pack: Pack;
  energy: number;
  onOpen: () => void;
  onClose: () => void;
}) {
  const dragX = useMotionValue(0);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 80 || info.velocity.x > 300) {
      onOpen();
    } else {
      dragX.set(0);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", paddingTop: 20, paddingBottom: 32 }}>
      {/* Top bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px", marginBottom: 16 }}>
        <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", padding: 8 }}>
          <X size={22} color="rgba(255,255,255,0.7)" />
        </button>
        <div style={{ textAlign: "center" }}>
          <div style={{ color: "#fff", fontFamily: "var(--font-unbounded)", fontWeight: 700, fontSize: 13, letterSpacing: 2 }}>
            BOOSTER
          </div>
          <div style={{ color: "rgba(255,255,255,0.5)", fontSize: 11, fontWeight: 600 }}>
            Black vs White
          </div>
        </div>
        <div style={{
          display: "flex", alignItems: "center", gap: 4,
          background: "rgba(18,33,41,0.85)", border: "1px solid #22394a",
          borderRadius: 100, padding: "5px 10px",
        }}>
          <Zap size={12} style={{ color: "#6ddcfd" }} />
          <span style={{ color: "#fff", fontSize: 12, fontWeight: 700 }}>{energy}/10</span>
        </div>
      </div>

      {/* Booster + swipe zone */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
        {/* Swipe hint arrow */}
        <div style={{
          position: "absolute",
          right: "14%",
          top: "50%",
          transform: "translateY(-50%)",
          display: "flex",
          flexDirection: "column",
          gap: 4,
          opacity: 0.5,
          pointerEvents: "none",
        }}>
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              animate={{ x: [0, 8, 0], opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.2, ease: "easeInOut" }}
              style={{ width: 24, height: 3, borderRadius: 2, background: "rgba(255,255,255,0.6)" }}
            />
          ))}
        </div>

        <motion.div
          drag="x"
          dragConstraints={{ left: 0, right: 200 }}
          dragElastic={0.1}
          onDragEnd={handleDragEnd}
          style={{ x: dragX, cursor: "grab", touchAction: "none" }}
          whileTap={{ cursor: "grabbing" }}
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        >
          <div style={{ position: "relative", width: 220, height: 330 }}>
            {/* Glow behind */}
            <div style={{
              position: "absolute", inset: "-20%",
              background: "radial-gradient(ellipse at center, rgba(234,67,22,0.3) 0%, rgba(109,220,253,0.2) 50%, transparent 70%)",
              filter: "blur(20px)",
              borderRadius: "50%",
            }} />
            <div style={{ position: "relative", zIndex: 1, width: 220, height: 330, borderRadius: 12, overflow: "hidden", boxShadow: "0 0 20px rgba(255,255,255,0.2), 0 16px 32px rgba(0,0,0,0.5)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pack.imageUrl} alt={pack.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Bottom hint */}
      <div style={{ textAlign: "center", padding: "0 32px" }}>
        <p style={{ color: "rgba(255,255,255,0.65)", fontSize: 14, fontWeight: 600, lineHeight: 1.5 }}>
          Glisse avec ton doigt pour ouvrir ce ptn de booster 👉
        </p>
      </div>
    </div>
  );
}

function OpeningScreen() {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 24 }}>
      <motion.div
        animate={{ scale: [1, 1.08, 1], opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
        style={{ fontSize: 48 }}
      >
        ✨
      </motion.div>
      <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 15, fontWeight: 600 }}>
        Ouverture en cours...
      </p>
    </div>
  );
}

function SecretAnnounceScreen({
  step,
  rarity,
  onReveal,
  onRevealAll,
}: {
  step: 1 | 2 | 3;
  rarity: string;
  onReveal: () => void;
  onRevealAll: () => void;
}) {
  const glowColor = step >= 2 ? RARITY_BORDER[rarity] ?? "#ffffff" : undefined;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", paddingTop: 20, paddingBottom: 32 }}>
      {/* Title WTF ?! */}
      <div style={{ textAlign: "center", padding: "32px 0 24px" }}>
        <motion.h1
          animate={step === 1 ? { x: [-2, 2, -2, 2, 0] } : {}}
          transition={{ duration: 0.3, repeat: step === 1 ? Infinity : 0, repeatDelay: 0.4 }}
          style={{
            fontFamily: "var(--font-unbounded)",
            fontWeight: 900,
            fontSize: 36,
            color: "#fff",
            textShadow: "2px 0 0 #f9232f, -2px 0 0 #6ddcfd",
            letterSpacing: 2,
          }}
        >
          WTF ?!
        </motion.h1>
      </div>

      {/* Mystery card */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
        {step >= 2 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            style={{
              position: "absolute",
              inset: "-40%",
              background: `radial-gradient(ellipse at center, ${glowColor ? glowColor.replace(")", ", 0.3)").replace("rgb", "rgba") : "rgba(255,255,255,0.3)"} 0%, transparent 60%)`,
              filter: "blur(30px)",
              pointerEvents: "none",
            }}
          />
        )}
        <motion.div
          animate={
            step === 1
              ? { rotate: [-3, 3, -3], x: [-4, 4, -4] }
              : step === 2
              ? { rotate: [-1, 1, -1] }
              : { rotate: 0 }
          }
          transition={{ duration: 0.3, repeat: step <= 2 ? Infinity : 0 }}
        >
          <MysteryCard
            glow={step >= 2 ? (glowColor ?? undefined) : undefined}
            rotation={step === 1 ? -6 : step === 2 ? -3 : 0}
          />
        </motion.div>
      </div>

      {/* Bottom bar */}
      <div style={{ padding: "0 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        {step === 3 ? (
          <button
            onClick={onReveal}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "#fff",
              fontSize: 14,
              fontWeight: 700,
              fontFamily: "var(--font-inter)",
            }}
          >
            Touche pour révéler
          </button>
        ) : (
          <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, fontWeight: 600 }}>
            {step}/3 · {step === 1 ? "Tout se met à trembler" : "La lueur prend la couleur de la rareté"}
          </span>
        )}
        <button
          onClick={onRevealAll}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            color: step === 3 ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.2)",
            fontSize: 13,
            fontWeight: 700,
            fontFamily: "var(--font-inter)",
          }}
        >
          Tout révéler &gt;&gt;
        </button>
      </div>
    </div>
  );
}

function CardRevealScreen({
  card,
  cardIndex,
  totalCards,
  onNext,
  onRevealAll,
}: {
  card: DrawnCard;
  cardIndex: number;
  totalCards: number;
  onNext: () => void;
  onRevealAll: () => void;
}) {
  const isSpecial = SPECIAL_RARITIES.has(card.rarity);
  const rarity = card.rarity as Rarity;
  const glowColor = RARITY_GLOW[card.rarity] ?? "rgba(255,255,255,0.3)";
  const borderColor = RARITY_BORDER[card.rarity] ?? "#ffffff";
  const remaining = totalCards - cardIndex - 1;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", paddingTop: 16, paddingBottom: 32 }}>
      {/* Top bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px", marginBottom: 12 }}>
        <div style={{ width: 40 }} />
        <ProgressDots total={totalCards} current={cardIndex} />
        <span style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, fontWeight: 700, minWidth: 60, textAlign: "right" }}>
          Carte {cardIndex + 1}/{totalCards}
        </span>
      </div>

      {/* Special title */}
      {isSpecial && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ textAlign: "center", marginBottom: 16 }}
        >
          <span
            style={{
              fontFamily: "var(--font-unbounded)",
              fontWeight: 900,
              fontSize: 32,
              letterSpacing: 3,
              ...getSpecialTitleStyle(card.rarity),
            }}
          >
            {card.rarity === "LEGENDAIRE" ? "LÉGENDAIRE" : RARITY_LABELS[rarity]?.toUpperCase()}
          </span>
        </motion.div>
      )}

      {/* Background glow for special */}
      {isSpecial && (
        <div style={{
          position: "absolute", inset: 0,
          background: getSpecialBg(card.rarity),
          pointerEvents: "none",
        }} />
      )}

      {/* Card area */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
        <div style={{ position: "relative" }}>
          <CardStack count={remaining} />

          {/* Rarity glow */}
          <div style={{
            position: "absolute",
            inset: -24,
            background: `radial-gradient(ellipse at center, ${glowColor} 0%, transparent 65%)`,
            filter: "blur(16px)",
            borderRadius: "50%",
            pointerEvents: "none",
          }} />

          <motion.div
            key={card.id}
            initial={{ scale: 0.6, opacity: 0, rotateY: -90 }}
            animate={{ scale: 1, opacity: 1, rotateY: 0 }}
            transition={{ type: "spring", stiffness: 240, damping: 22 }}
            style={{ position: "relative", zIndex: 1, cursor: "pointer" }}
            onClick={onNext}
          >
            {/* Rainbow border wrapper */}
            {card.rarity === "RAINBOW" ? (
              <div style={{
                padding: 3,
                borderRadius: 16,
                background: "linear-gradient(135deg, #f00, #f80, #ff0, #0f0, #0bf, #00f, #f0f, #f00)",
                boxShadow: "0 0 30px rgba(255,255,255,0.5)",
              }}>
                <div style={{ borderRadius: 13, overflow: "hidden", width: 220, height: 330 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={card.imageUrl} alt={card.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                </div>
              </div>
            ) : (
              <div style={{
                width: 220,
                height: 330,
                borderRadius: 14,
                overflow: "hidden",
                border: `2.5px solid ${borderColor}`,
                boxShadow: `0 0 20px ${glowColor}, 0 8px 24px rgba(0,0,0,0.5)`,
              }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.imageUrl} alt={card.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              </div>
            )}

            {/* NEW badge */}
            {card.isNew && (
              <div style={{
                position: "absolute", top: -10, left: -8,
                background: "#f9232f",
                color: "#fff",
                fontSize: 11,
                fontWeight: 900,
                fontFamily: "var(--font-unbounded)",
                padding: "3px 8px",
                borderRadius: 100,
                boxShadow: "0 0 10px rgba(249,35,47,0.6)",
                letterSpacing: 1,
                zIndex: 2,
              }}>
                NEW
              </div>
            )}

            {/* Rarity badge */}
            <div style={{
              position: "absolute", top: -10, right: -8,
              background: "#0a1419",
              border: `1.5px solid ${borderColor}`,
              color: borderColor,
              fontSize: 10,
              fontWeight: 800,
              fontFamily: "var(--font-unbounded)",
              padding: "3px 8px",
              borderRadius: 100,
              letterSpacing: 0.5,
              zIndex: 2,
            }}>
              {card.rarity === "LEGENDAIRE" ? "LÉGENDAIRE" : RARITY_LABELS[rarity]?.toUpperCase() ?? card.rarity}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Rainbow unlock banner */}
      {card.rarity === "RAINBOW" && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ textAlign: "center", marginBottom: 12 }}
        >
          <div style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            background: "rgba(18,33,41,0.85)",
            border: "1px solid rgba(255,255,255,0.2)",
            borderRadius: 100,
            padding: "6px 14px",
            color: "rgba(255,255,255,0.8)",
            fontSize: 12,
            fontWeight: 600,
          }}>
            🔓 Cases #033 → #038 révélées dans ta collection
          </div>
        </motion.div>
      )}

      {/* Bottom nav */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px" }}>
        <button
          onClick={onNext}
          style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.65)", fontSize: 13, fontWeight: 700, fontFamily: "var(--font-inter)" }}
        >
          {remaining > 0 ? "Touche pour la suivante" : "Voir le récap"}
        </button>
        <button
          onClick={onRevealAll}
          style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.4)", fontSize: 13, fontWeight: 700, fontFamily: "var(--font-inter)" }}
        >
          Tout révéler &gt;&gt;
        </button>
      </div>
    </div>
  );
}

function RecapScreen({
  cards,
  orbsEarned,
  onClose,
  onOpenAgain,
}: {
  cards: DrawnCard[];
  orbsEarned: number;
  onClose: () => void;
  onOpenAgain: () => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", paddingTop: 16, paddingBottom: 32 }}>
      {/* Top bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px", marginBottom: 20 }}>
        <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer" }}>
          <X size={22} color="rgba(255,255,255,0.7)" />
        </button>
        <div style={{ textAlign: "center" }}>
          <div style={{ color: "rgba(255,255,255,0.5)", fontSize: 10, fontWeight: 700, letterSpacing: 2 }}>BLACK VS WHITE</div>
          <div style={{ color: "#fff", fontSize: 13, fontWeight: 700 }}>5 cartes obtenues</div>
        </div>
        {/* Orbe counter */}
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <div style={{ width: 18, height: 18, borderRadius: "50%", background: "#22c55e", boxShadow: "0 0 8px rgba(34,197,94,0.6)" }} />
          <span style={{ color: "#22c55e", fontSize: 15, fontWeight: 900 }}>{orbsEarned}</span>
        </div>
      </div>

      {/* Cards grid: 3 top + 2 bottom */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: "0 16px" }}>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          {cards.slice(0, 3).map((card, i) => <RecapCard key={card.id + i} card={card} delay={i * 0.08} />)}
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          {cards.slice(3, 5).map((card, i) => <RecapCard key={card.id + i + 3} card={card} delay={(i + 3) * 0.08} />)}
        </div>
      </div>

      {/* Buttons */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "0 20px" }}>
        <button
          onClick={onOpenAgain}
          style={{
            padding: "16px",
            borderRadius: 18,
            border: "none",
            cursor: "pointer",
            background: "linear-gradient(to right, #ea4316, #f9232f)",
            boxShadow: "0 10px 20px rgba(234,67,22,0.4)",
            color: "#fff",
            fontFamily: "var(--font-unbounded)",
            fontWeight: 700,
            fontSize: 13,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          Ouvrir encore avec une <Zap size={16} />
        </button>
        <button
          onClick={onClose}
          style={{
            padding: "16px",
            borderRadius: 18,
            border: "1.5px solid #22394a",
            cursor: "pointer",
            background: "rgba(18,33,41,0.85)",
            color: "rgba(255,255,255,0.75)",
            fontFamily: "var(--font-unbounded)",
            fontWeight: 700,
            fontSize: 13,
          }}
        >
          Voir ma collection
        </button>
      </div>
    </div>
  );
}

function RecapCard({ card, delay }: { card: DrawnCard; delay: number }) {
  const rarity = card.rarity as Rarity;
  const borderColor = RARITY_BORDER[card.rarity] ?? "#ffffff";
  const orbValue = ORB_VALUES[card.rarity] ?? 5;

  return (
    <motion.div
      initial={{ scale: 0, opacity: 0, rotateY: -90 }}
      animate={{ scale: 1, opacity: 1, rotateY: 0 }}
      transition={{ delay, type: "spring", stiffness: 200, damping: 20 }}
      style={{ position: "relative", width: 90, flexShrink: 0 }}
    >
      {/* Glow */}
      <div style={{
        position: "absolute",
        inset: -6,
        background: `radial-gradient(ellipse at center, ${RARITY_GLOW[card.rarity] ?? "rgba(255,255,255,0.2)"} 0%, transparent 65%)`,
        filter: "blur(8px)",
        borderRadius: "50%",
        pointerEvents: "none",
      }} />

      {/* Card image */}
      <div style={{
        position: "relative",
        width: 90,
        height: 135,
        borderRadius: 10,
        overflow: "hidden",
        border: `2px solid ${borderColor}`,
        boxShadow: `0 0 10px ${RARITY_GLOW[card.rarity] ?? "rgba(255,255,255,0.2)"}`,
      }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={card.imageUrl} alt={card.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      </div>

      {/* NEW badge */}
      {card.isNew && (
        <div style={{
          position: "absolute", top: -7, left: -5,
          background: "#f9232f",
          color: "#fff",
          fontSize: 8,
          fontWeight: 900,
          fontFamily: "var(--font-unbounded)",
          padding: "2px 5px",
          borderRadius: 100,
          boxShadow: "0 0 6px rgba(249,35,47,0.6)",
          letterSpacing: 0.5,
          zIndex: 2,
        }}>
          NEW
        </div>
      )}

      {/* Rarity badge */}
      <div style={{
        position: "absolute", top: -7, right: -5,
        background: "#0a1419",
        border: `1px solid ${borderColor}`,
        color: borderColor,
        fontSize: 7,
        fontWeight: 800,
        fontFamily: "var(--font-unbounded)",
        padding: "2px 5px",
        borderRadius: 100,
        letterSpacing: 0.3,
        zIndex: 2,
        maxWidth: 60,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      }}>
        {RARITY_LABELS[rarity] ?? card.rarity}
      </div>

      {/* Doublon orb badge */}
      {!card.isNew && (
        <div style={{
          position: "absolute", bottom: -8, left: "50%",
          transform: "translateX(-50%)",
          background: "rgba(18,33,41,0.9)",
          border: "1px solid #22c55e",
          color: "#22c55e",
          fontSize: 9,
          fontWeight: 700,
          padding: "2px 6px",
          borderRadius: 100,
          whiteSpace: "nowrap",
          zIndex: 2,
        }}>
          +{orbValue} 🟢
        </div>
      )}
    </motion.div>
  );
}

// ─── Orchestrator ─────────────────────────────────────────────────────────────

export function PackOpeningModal({ pack, energy, isFree, onClose, onOpenAgain, mockFetch }: PackOpeningModalProps) {
  const [phase, setPhase] = useState<Phase>({ tag: "ready" });

  const goToCard = useCallback((index: number, cards: DrawnCard[], orbsEarned: number) => {
    if (index >= cards.length) {
      setPhase({ tag: "recap", cards, orbsEarned });
      return;
    }
    const card = cards[index];
    // L'annonce secrète (WTF ?!) se déclenche sur card.isSecret (#033-#045),
    // pas sur la rareté. La lueur en étape 2 utilise card.rarity.
    if (card.isSecret) {
      setPhase({ tag: "secret", step: 1, cardIndex: index, cards, orbsEarned });
    } else {
      setPhase({ tag: "reveal", cardIndex: index, cards, orbsEarned });
    }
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
        const res = await fetch("/api/packs/open", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ packId: pack.id, isFree }),
        });
        const data = await res.json();
        if (!res.ok) {
          setPhase({ tag: "ready" });
          return;
        }
        cards = data.cards;
        orbsEarned = data.orbsEarned ?? 0;
      }
      goToCard(0, cards, orbsEarned);
    } catch {
      setPhase({ tag: "ready" });
    }
  }, [pack.id, isFree, goToCard, mockFetch]);

  const goToNextCard = () => {
    if (phase.tag !== "reveal") return;
    const { cardIndex, cards, orbsEarned } = phase;
    goToCard(cardIndex + 1, cards, orbsEarned);
  };

  const revealAll = () => {
    if (phase.tag === "secret" || phase.tag === "reveal") {
      setPhase({ tag: "recap", cards: phase.cards, orbsEarned: phase.orbsEarned });
    }
  };

  // Auto-advance secret steps 1→2→3
  useEffect(() => {
    if (phase.tag !== "secret") return;
    if (phase.step === 1) {
      const t = setTimeout(() => setPhase((p) => p.tag === "secret" && p.step === 1 ? { ...p, step: 2 } : p), 2000);
      return () => clearTimeout(t);
    }
    if (phase.step === 2) {
      const t = setTimeout(() => setPhase((p) => p.tag === "secret" && p.step === 2 ? { ...p, step: 3 } : p), 1800);
      return () => clearTimeout(t);
    }
  }, [phase]);

  const revealFromSecret = () => {
    if (phase.tag !== "secret") return;
    const { cardIndex, cards, orbsEarned } = phase;
    setPhase({ tag: "reveal", cardIndex, cards, orbsEarned });
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        display: "flex",
        alignItems: "stretch",
        justifyContent: "center",
        background: "rgba(0,0,0,0.98)",
      }}
    >
      {/* Stars layer */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "radial-gradient(1px 1px at 20% 30%, rgba(255,255,255,0.4) 0%, transparent 100%), radial-gradient(1px 1px at 55% 15%, rgba(255,255,255,0.3) 0%, transparent 100%), radial-gradient(1px 1px at 70% 50%, rgba(255,255,255,0.35) 0%, transparent 100%), radial-gradient(1px 1px at 85% 25%, rgba(255,255,255,0.25) 0%, transparent 100%), radial-gradient(1px 1px at 10% 65%, rgba(255,255,255,0.3) 0%, transparent 100%), radial-gradient(1px 1px at 40% 80%, rgba(255,255,255,0.2) 0%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Content column capped at 430px */}
      <div style={{ width: "100%", maxWidth: 430, position: "relative" }}>
        <AnimatePresence mode="wait">
          {phase.tag === "ready" && (
            <motion.div
              key="ready"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ height: "100dvh" }}
            >
              <BoosterReadyScreen pack={pack} energy={energy} onOpen={openBooster} onClose={onClose} />
            </motion.div>
          )}

          {phase.tag === "opening" && (
            <motion.div
              key="opening"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ height: "100dvh" }}
            >
              <OpeningScreen />
            </motion.div>
          )}

          {phase.tag === "secret" && (
            <motion.div
              key={`secret-${phase.step}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ height: "100dvh" }}
            >
              <SecretAnnounceScreen
                step={phase.step}
                rarity={phase.cards[phase.cardIndex].rarity}
                onReveal={revealFromSecret}
                onRevealAll={revealAll}
              />
            </motion.div>
          )}

          {phase.tag === "reveal" && (
            <motion.div
              key={`reveal-${phase.cardIndex}`}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              style={{ height: "100dvh" }}
            >
              <CardRevealScreen
                card={phase.cards[phase.cardIndex]}
                cardIndex={phase.cardIndex}
                totalCards={phase.cards.length}
                onNext={goToNextCard}
                onRevealAll={revealAll}
              />
            </motion.div>
          )}

          {phase.tag === "recap" && (
            <motion.div
              key="recap"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              style={{ height: "100dvh" }}
            >
              <RecapScreen
                cards={phase.cards}
                orbsEarned={phase.orbsEarned}
                onClose={onClose}
                onOpenAgain={onOpenAgain}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
