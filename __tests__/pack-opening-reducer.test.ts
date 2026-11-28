import { describe, it, expect } from "vitest";
import {
  reducer,
  runFullFlow,
  getTensionSteps,
  type DrawnCard,
  type Phase,
} from "../lib/pack-opening-reducer";

function card(overrides: Partial<DrawnCard> = {}): DrawnCard {
  return {
    id: "c1", number: 1, name: "Test", rarity: "COMMUN",
    imageUrl: "/cards/001.png", isSecret: false, isNew: true,
    ...overrides,
  };
}

function cards5(overrides: Partial<DrawnCard>[] = []): DrawnCard[] {
  return Array.from({ length: 5 }, (_, i) => card({ id: `c${i}`, number: i + 1, ...overrides[i] }));
}

// ─── getTensionSteps ───────────────────────────────────────────────────────────

describe("getTensionSteps", () => {
  it("COMMUN = 1", () => expect(getTensionSteps(card({ rarity: "COMMUN" }))).toBe(1));
  it("RARE = 1", () => expect(getTensionSteps(card({ rarity: "RARE" }))).toBe(1));
  it("EPIQUE = 1", () => expect(getTensionSteps(card({ rarity: "EPIQUE" }))).toBe(1));
  it("MYTHIQUE = 2", () => expect(getTensionSteps(card({ rarity: "MYTHIQUE" }))).toBe(2));
  it("LEGENDAIRE = 3", () => expect(getTensionSteps(card({ rarity: "LEGENDAIRE" }))).toBe(3));
  it("CHROMATIQUE = 3", () => expect(getTensionSteps(card({ rarity: "CHROMATIQUE" }))).toBe(3));
  it("RAINBOW = 3", () => expect(getTensionSteps(card({ rarity: "RAINBOW" }))).toBe(3));
  it("isSecret override = 3 (peu importe la rareté)", () =>
    expect(getTensionSteps(card({ rarity: "COMMUN", isSecret: true }))).toBe(3));
});

// ─── Transitions unitaires ────────────────────────────────────────────────────

describe("transitions unitaires", () => {
  it("CUT → opening", () => {
    expect(reducer({ tag: "ready" }, { type: "CUT" }).tag).toBe("opening");
  });

  it("CUT ignoré si pas ready", () => {
    expect(reducer({ tag: "opening" }, { type: "CUT" }).tag).toBe("opening");
  });

  it("OPEN_SUCCESS → pile(pileSlid=false)", () => {
    const c = cards5();
    const s = reducer({ tag: "opening" }, { type: "OPEN_SUCCESS", cards: c, orbsEarned: 0 });
    expect(s).toMatchObject({ tag: "pile", cardIndex: 0, pileSlid: false });
  });

  it("OPEN_FAIL → ready", () => {
    expect(reducer({ tag: "opening" }, { type: "OPEN_FAIL" }).tag).toBe("ready");
  });

  it("PILE_SLIDE → pileSlid=true", () => {
    const c = cards5();
    const s = reducer(
      { tag: "pile", cardIndex: 0, cards: c, orbsEarned: 0, pileSlid: false },
      { type: "PILE_SLIDE" }
    );
    expect(s).toMatchObject({ tag: "pile", pileSlid: true });
  });

  it("PILE_SLIDE ignoré si déjà slid", () => {
    const c = cards5();
    const s = reducer(
      { tag: "pile", cardIndex: 0, cards: c, orbsEarned: 0, pileSlid: true },
      { type: "PILE_SLIDE" }
    );
    expect(s).toMatchObject({ tag: "pile", pileSlid: true });
  });

  it("CARD_PULLED ignoré si pileSlid=false", () => {
    const c = cards5();
    const s = reducer(
      { tag: "pile", cardIndex: 0, cards: c, orbsEarned: 0, pileSlid: false },
      { type: "CARD_PULLED" }
    );
    expect(s.tag).toBe("pile");
  });

  it("CARD_PULLED après slide → tension(taps=0, flipped=false)", () => {
    const c = cards5();
    const s = reducer(
      { tag: "pile", cardIndex: 0, cards: c, orbsEarned: 0, pileSlid: true },
      { type: "CARD_PULLED" }
    );
    expect(s).toMatchObject({ tag: "tension", taps: 0, flipped: false, cardIndex: 0 });
  });

  it("TAP incrémente taps sans flip si sous le seuil", () => {
    const c = cards5([{ rarity: "LEGENDAIRE" }]);
    const s = reducer(
      { tag: "tension", cardIndex: 0, cards: c, orbsEarned: 0, taps: 0, flipped: false },
      { type: "TAP" }
    );
    expect(s).toMatchObject({ tag: "tension", taps: 1, flipped: false });
  });

  it("TAP au seuil → flipped=true (COMMUN: 1 tap)", () => {
    const c = cards5();
    const s = reducer(
      { tag: "tension", cardIndex: 0, cards: c, orbsEarned: 0, taps: 0, flipped: false },
      { type: "TAP" }
    );
    expect(s).toMatchObject({ tag: "tension", taps: 1, flipped: true });
  });

  it("TAP au seuil → flipped=true (MYTHIQUE: 2 taps)", () => {
    const c = cards5([{ rarity: "MYTHIQUE" }]);
    let s: Phase = { tag: "tension", cardIndex: 0, cards: c, orbsEarned: 0, taps: 1, flipped: false };
    s = reducer(s, { type: "TAP" });
    expect(s).toMatchObject({ tag: "tension", taps: 2, flipped: true });
  });

  it("TAP ignoré si déjà flipped", () => {
    const c = cards5();
    const s = reducer(
      { tag: "tension", cardIndex: 0, cards: c, orbsEarned: 0, taps: 1, flipped: true },
      { type: "TAP" }
    );
    expect(s).toMatchObject({ tag: "tension", taps: 1, flipped: true });
  });

  it("NEXT_CARD → pile suivante si pas la dernière (pileSlid=true)", () => {
    const c = cards5();
    const s = reducer(
      { tag: "tension", cardIndex: 0, cards: c, orbsEarned: 0, taps: 1, flipped: true },
      { type: "NEXT_CARD" }
    );
    expect(s).toMatchObject({ tag: "pile", cardIndex: 1, pileSlid: true });
  });

  it("après NEXT_CARD la pile attend un CARD_PULLED explicite — pas de tirage auto", () => {
    const c = cards5();
    // La pile revient avec pileSlid=true mais sans CARD_PULLED automatique
    const afterNext = reducer(
      { tag: "tension", cardIndex: 1, cards: c, orbsEarned: 0, taps: 1, flipped: true },
      { type: "NEXT_CARD" }
    );
    expect(afterNext).toMatchObject({ tag: "pile", cardIndex: 2, pileSlid: true });
    // Elle reste en "pile" jusqu'à ce que l'utilisateur touche — pas de transition automatique
    const stillPile = reducer(afterNext, { type: "PILE_SLIDE" }); // already slid — ignored
    expect(stillPile).toMatchObject({ tag: "pile", pileSlid: true });
    // Seul CARD_PULLED passe en tension
    const intoTension = reducer(afterNext, { type: "CARD_PULLED" });
    expect(intoTension).toMatchObject({ tag: "tension", cardIndex: 2 });
  });

  it("NEXT_CARD → recap sur la dernière carte", () => {
    const c = cards5();
    const s = reducer(
      { tag: "tension", cardIndex: 4, cards: c, orbsEarned: 0, taps: 1, flipped: true },
      { type: "NEXT_CARD" }
    );
    expect(s.tag).toBe("recap");
  });

  it("NEXT_CARD ignoré si flipped=false", () => {
    const c = cards5();
    const s = reducer(
      { tag: "tension", cardIndex: 0, cards: c, orbsEarned: 0, taps: 0, flipped: false },
      { type: "NEXT_CARD" }
    );
    expect(s.tag).toBe("tension");
  });

  it("REVEAL_ALL depuis tension → recap", () => {
    const c = cards5();
    const s = reducer(
      { tag: "tension", cardIndex: 1, cards: c, orbsEarned: 0, taps: 0, flipped: false },
      { type: "REVEAL_ALL" }
    );
    expect(s.tag).toBe("recap");
  });

  it("REVEAL_ALL depuis pile → recap", () => {
    const c = cards5();
    const s = reducer(
      { tag: "pile", cardIndex: 2, cards: c, orbsEarned: 0, pileSlid: true },
      { type: "REVEAL_ALL" }
    );
    expect(s.tag).toBe("recap");
  });
});

// ─── Nombre de taps par rareté ────────────────────────────────────────────────

describe("nombre de taps pour flip", () => {
  function tapToFlip(rarity: string, isSecret = false): number {
    const c = [card({ rarity, isSecret })];
    let s: Phase = { tag: "tension", cardIndex: 0, cards: c, orbsEarned: 0, taps: 0, flipped: false };
    for (let i = 0; i < 10; i++) {
      s = reducer(s, { type: "TAP" });
      if (s.tag === "tension" && s.flipped) return i + 1;
    }
    return -1; // should not happen
  }

  it("COMMUN flip en 1 tap", () => expect(tapToFlip("COMMUN")).toBe(1));
  it("RARE flip en 1 tap", () => expect(tapToFlip("RARE")).toBe(1));
  it("EPIQUE flip en 1 tap", () => expect(tapToFlip("EPIQUE")).toBe(1));
  it("MYTHIQUE flip en 2 taps", () => expect(tapToFlip("MYTHIQUE")).toBe(2));
  it("LEGENDAIRE flip en 3 taps", () => expect(tapToFlip("LEGENDAIRE")).toBe(3));
  it("CHROMATIQUE flip en 3 taps", () => expect(tapToFlip("CHROMATIQUE")).toBe(3));
  it("RAINBOW flip en 3 taps", () => expect(tapToFlip("RAINBOW")).toBe(3));
  it("secret flip en 3 taps", () => expect(tapToFlip("LEGENDAIRE", true)).toBe(3));
});

// ─── La pile se vide de 5 à 0 ─────────────────────────────────────────────────

describe("pile se vide de 5 à 0", () => {
  it("cardIndex croît de 0 à 4 puis recap", () => {
    const c = cards5();
    const states = runFullFlow(c, 0);

    const pileStates = states.filter((s) => s.tag === "pile") as Extract<Phase, { tag: "pile" }>[];
    // pile(0, false), pile(0, true), pile(1, true), pile(2, true), pile(3, true), pile(4, true)
    // = 1 + 5 iterations
    const indices = pileStates.map((s) => s.cardIndex);
    expect(indices).toContain(0);
    expect(indices).toContain(4);

    const last = states[states.length - 1];
    expect(last.tag).toBe("recap");
  });
});

// ─── Scénarios complets ───────────────────────────────────────────────────────

describe("scénario normal (5 × COMMUN)", () => {
  it("flow complet → recap, 5 cartes, 0 orbs", () => {
    const c = cards5();
    const states = runFullFlow(c, 0);
    const last = states[states.length - 1];
    expect(last.tag).toBe("recap");
    if (last.tag === "recap") {
      expect(last.cards).toHaveLength(5);
      expect(last.orbsEarned).toBe(0);
    }
  });
});

describe("scénario légendaire", () => {
  it("flow complet (3 taps)", () => {
    const c = cards5([{ rarity: "LEGENDAIRE" }]);
    const last = runFullFlow(c, 0).at(-1)!;
    expect(last.tag).toBe("recap");
    if (last.tag === "recap") expect(last.cards[0].rarity).toBe("LEGENDAIRE");
  });

  it("revealAll depuis tension → recap", () => {
    const c = cards5([{ rarity: "LEGENDAIRE" }]);
    let s: Phase = { tag: "ready" };
    s = reducer(s, { type: "CUT" });
    s = reducer(s, { type: "OPEN_SUCCESS", cards: c, orbsEarned: 0 });
    s = reducer(s, { type: "PILE_SLIDE" });
    s = reducer(s, { type: "CARD_PULLED" });
    s = reducer(s, { type: "TAP" }); // taps=1
    s = reducer(s, { type: "REVEAL_ALL" });
    expect(s.tag).toBe("recap");
  });
});

describe("scénario mythique (2 taps)", () => {
  it("flow complet", () => {
    const c = cards5([{ rarity: "MYTHIQUE" }]);
    const last = runFullFlow(c, 0).at(-1)!;
    expect(last.tag).toBe("recap");
    if (last.tag === "recap") expect(last.cards[0].rarity).toBe("MYTHIQUE");
  });

  it("intermédiaire taps=1 non flipped", () => {
    const c = [card({ rarity: "MYTHIQUE" })];
    let s: Phase = { tag: "tension", cardIndex: 0, cards: c, orbsEarned: 0, taps: 0, flipped: false };
    s = reducer(s, { type: "TAP" });
    expect(s).toMatchObject({ tag: "tension", taps: 1, flipped: false });
  });
});

describe("scénario chromatique (3 taps)", () => {
  it("flow complet", () => {
    const c = cards5([{ rarity: "CHROMATIQUE" }]);
    const last = runFullFlow(c, 0).at(-1)!;
    expect(last.tag).toBe("recap");
    if (last.tag === "recap") expect(last.cards[0].rarity).toBe("CHROMATIQUE");
  });
});

describe("scénario secret (isSecret=true, 3 taps)", () => {
  it("flow complet", () => {
    const c = cards5([{ isSecret: true, rarity: "LEGENDAIRE" }]);
    const last = runFullFlow(c, 0).at(-1)!;
    expect(last.tag).toBe("recap");
    if (last.tag === "recap") expect(last.cards[0].isSecret).toBe(true);
  });

  it("3 taps pour flip une secrète", () => {
    const c = [card({ isSecret: true, rarity: "LEGENDAIRE" })];
    let s: Phase = { tag: "tension", cardIndex: 0, cards: c, orbsEarned: 0, taps: 0, flipped: false };
    s = reducer(s, { type: "TAP" });
    expect(s).toMatchObject({ taps: 1, flipped: false });
    s = reducer(s, { type: "TAP" });
    expect(s).toMatchObject({ taps: 2, flipped: false });
    s = reducer(s, { type: "TAP" });
    expect(s).toMatchObject({ taps: 3, flipped: true });
  });
});

describe("scénario rainbow (3 taps)", () => {
  it("flow complet, carte #038", () => {
    const c = cards5([{ rarity: "RAINBOW", number: 38 }]);
    const last = runFullFlow(c, 0).at(-1)!;
    expect(last.tag).toBe("recap");
    if (last.tag === "recap") {
      expect(last.cards[0].rarity).toBe("RAINBOW");
      expect(last.cards[0].number).toBe(38);
    }
  });
});

describe("scénario doublons", () => {
  it("4 doublons → orbsEarned > 0", () => {
    const c = cards5([
      { isNew: true },
      { isNew: false, rarity: "RARE" },
      { isNew: false, rarity: "EPIQUE" },
      { isNew: false, rarity: "COMMUN" },
      { isNew: false, rarity: "MYTHIQUE" },
    ]);
    const last = runFullFlow(c, 10 + 25 + 5 + 50).at(-1)!;
    expect(last.tag).toBe("recap");
    if (last.tag === "recap") {
      expect(last.orbsEarned).toBe(90);
      expect(last.cards.filter((x) => !x.isNew)).toHaveLength(4);
    }
  });
});

describe("recap contient bien toutes les cartes", () => {
  it("cards dans recap === cards passées à OPEN_SUCCESS", () => {
    const c = cards5();
    const last = runFullFlow(c, 0).at(-1)!;
    if (last.tag === "recap") expect(last.cards).toEqual(c);
  });
});
