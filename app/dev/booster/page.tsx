"use client";

import { useState } from "react";
import { PackOpeningModal } from "@/components/packs/PackOpeningModal";

type Scenario = "normal" | "mythique" | "legendaire" | "chromatique" | "secret" | "rainbow" | "doublons";

const SCENARIOS: { key: Scenario; label: string; description: string }[] = [
  { key: "normal",      label: "Tirage normal",           description: "5 cartes aléatoires — 1 toucher" },
  { key: "mythique",    label: "Avec Mythique",           description: "2 touchers → aura orange" },
  { key: "legendaire",  label: "Avec Légendaire",         description: "3 touchers → aura blanche → dorée → rayons" },
  { key: "chromatique", label: "Avec Chromatique",        description: "3 touchers → aura blanche → rose → rayons" },
  { key: "secret",      label: "Avec carte secrète",      description: "3 touchers → WTF ?! + rayons" },
  { key: "rainbow",     label: "Avec Rainbow #038",       description: "3 touchers → arc-en-ciel + bannière unlock" },
  { key: "doublons",    label: "Avec doublons",           description: "4 doublons → badges +X 🟢 dans le récap" },
];

const MOCK_PACK = {
  id: "preview",
  name: "Black vs White",
  collection: "BLACK_VS_WHITE",
  imageUrl: "/packs/BLACK_VS_WHITE.png",
  price: 0,
};

export default function DevBoosterPage() {
  const [activeScenario, setActiveScenario] = useState<Scenario | null>(null);

  const makeMockFetch = (scenario: Scenario) => async () => {
    const res = await fetch(`/api/dev/packs/preview?scenario=${scenario}`);
    if (!res.ok) throw new Error("Preview fetch failed");
    return res.json();
  };

  const handleClose = () => setActiveScenario(null);

  return (
    <div
      style={{
        minHeight: "100svh",
        background: "#0a1419",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "40px 20px",
        gap: 32,
      }}
    >
      {/* Header */}
      <div style={{ textAlign: "center" }}>
        <p style={{ color: "#6ddcfd", fontSize: 11, fontWeight: 700, letterSpacing: 3, marginBottom: 8 }}>
          DEV · ADMIN ONLY
        </p>
        <h1
          style={{
            fontFamily: "var(--font-unbounded)",
            fontWeight: 900,
            fontSize: 24,
            color: "#fff",
            margin: 0,
          }}
        >
          Preview ouverture booster
        </h1>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 13, marginTop: 8 }}>
          Tirage forcé — aucune écriture en base, énergie non consommée
        </p>
      </div>

      {/* Scenario buttons */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 10,
          width: "100%",
          maxWidth: 390,
        }}
      >
        {SCENARIOS.map(({ key, label, description }) => (
          <button
            key={key}
            onClick={() => setActiveScenario(key)}
            style={{
              padding: "14px 18px",
              borderRadius: 16,
              border: "1.5px solid #22394a",
              background: "rgba(18,33,41,0.85)",
              cursor: "pointer",
              textAlign: "left",
              display: "flex",
              flexDirection: "column",
              gap: 3,
              transition: "border-color 0.15s, background 0.15s",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = "#ea4316";
              (e.currentTarget as HTMLButtonElement).style.background = "rgba(234,67,22,0.08)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = "#22394a";
              (e.currentTarget as HTMLButtonElement).style.background = "rgba(18,33,41,0.85)";
            }}
          >
            <span
              style={{
                color: "#fff",
                fontFamily: "var(--font-unbounded)",
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              {label}
            </span>
            <span style={{ color: "rgba(255,255,255,0.45)", fontSize: 11 }}>
              {description}
            </span>
          </button>
        ))}
      </div>

      {/* Flow modal — se lance dès la sélection du scénario */}
      {activeScenario && (
        <PackOpeningModal
          pack={MOCK_PACK}
          energy={10}
          isFree={true}
          onClose={handleClose}
          onOpenAgain={handleClose}
          soundEnabled={false}
          mockFetch={makeMockFetch(activeScenario)}
        />
      )}
    </div>
  );
}
