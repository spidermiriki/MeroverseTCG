import { describe, it, expect } from "vitest";
import { reducer, runFullFlow, type DrawnCard, type Phase } from "../lib/pack-opening-reducer";

function card(overrides: Partial<DrawnCard> = {}): DrawnCard {
  return {
    id: "c1",
    number: 1,
    name: "Test",
    rarity: "COMMUN",
    imageUrl: "/cards/001.png",
    isSecret: false,
    isNew: true,
    ...overrides,
  };
}

function cards5(overrides: Partial<DrawnCard>[] = []): DrawnCard[] {
  return Array.from({ length: 5 }, (_, i) => card({ id: `c${i}`, number: i + 1, ...overrides[i] }));
}

describe("reducer — transitions de base", () => {
  it("CUT passe ready → opening", () => {
    const s = reducer({ tag: "ready" }, { type: "CUT" });
    expect(s.tag).toBe("opening");
  });

  it("CUT ignoré si pas ready", () => {
    const s = reducer({ tag: "opening" }, { type: "CUT" });
    expect(s.tag).toBe("opening");
  });

  it("OPEN_SUCCESS passe opening → pile(0)", () => {
    const c = cards5();
    const s = reducer({ tag: "opening" }, { type: "OPEN_SUCCESS", cards: c, orbsEarned: 0 });
    expect(s).toMatchObject({ tag: "pile", cardIndex: 0 });
  });

  it("OPEN_FAIL revient à ready", () => {
    const s = reducer({ tag: "opening" }, { type: "OPEN_FAIL" });
    expect(s.tag).toBe("ready");
  });

  it("CARD_PULLED passe pile → suspense", () => {
    const c = cards5();
    const s = reducer({ tag: "pile", cardIndex: 0, cards: c, orbsEarned: 0 }, { type: "CARD_PULLED" });
    expect(s).toMatchObject({ tag: "suspense", cardIndex: 0 });
  });

  it("NEXT_CARD → pile suivante si pas la dernière", () => {
    const c = cards5();
    const s = reducer({ tag: "suspense", cardIndex: 0, cards: c, orbsEarned: 0 }, { type: "NEXT_CARD" });
    expect(s).toMatchObject({ tag: "pile", cardIndex: 1 });
  });

  it("NEXT_CARD → recap sur la dernière carte", () => {
    const c = cards5();
    const s = reducer({ tag: "suspense", cardIndex: 4, cards: c, orbsEarned: 0 }, { type: "NEXT_CARD" });
    expect(s.tag).toBe("recap");
  });

  it("REVEAL_ALL depuis pile → recap", () => {
    const c = cards5();
    const s = reducer({ tag: "pile", cardIndex: 2, cards: c, orbsEarned: 0 }, { type: "REVEAL_ALL" });
    expect(s.tag).toBe("recap");
  });

  it("REVEAL_ALL depuis suspense → recap", () => {
    const c = cards5();
    const s = reducer({ tag: "suspense", cardIndex: 1, cards: c, orbsEarned: 0 }, { type: "REVEAL_ALL" });
    expect(s.tag).toBe("recap");
  });
});

describe("scénario normal — 5 cartes communes", () => {
  it("flow complet se termine sur recap avec 5 cartes", () => {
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
  it("flow complet avec légendaire en 1ʳᵉ position", () => {
    const c = cards5([{ rarity: "LEGENDAIRE", isNew: true }]);
    const states = runFullFlow(c, 0);
    const last = states[states.length - 1];
    expect(last.tag).toBe("recap");
    if (last.tag === "recap") {
      expect(last.cards[0].rarity).toBe("LEGENDAIRE");
    }
  });

  it("revealAll shortcut depuis suspense", () => {
    const c = cards5([{ rarity: "LEGENDAIRE" }]);
    let s: Phase = { tag: "ready" };
    s = reducer(s, { type: "CUT" });
    s = reducer(s, { type: "OPEN_SUCCESS", cards: c, orbsEarned: 0 });
    s = reducer(s, { type: "CARD_PULLED" });
    s = reducer(s, { type: "REVEAL_ALL" });
    expect(s.tag).toBe("recap");
  });
});

describe("scénario chromatique", () => {
  it("flow complet avec chromatique", () => {
    const c = cards5([{ rarity: "CHROMATIQUE", isNew: true }]);
    const states = runFullFlow(c, 0);
    const last = states[states.length - 1];
    expect(last.tag).toBe("recap");
    if (last.tag === "recap") {
      expect(last.cards[0].rarity).toBe("CHROMATIQUE");
    }
  });
});

describe("scénario secret (isSecret: true)", () => {
  it("flow complet avec carte secrète", () => {
    const c = cards5([{ isSecret: true, rarity: "LEGENDAIRE" }]);
    const states = runFullFlow(c, 0);
    const last = states[states.length - 1];
    expect(last.tag).toBe("recap");
    if (last.tag === "recap") {
      expect(last.cards[0].isSecret).toBe(true);
    }
  });
});

describe("scénario rainbow", () => {
  it("flow complet avec rainbow #038", () => {
    const c = cards5([{ rarity: "RAINBOW", number: 38, isNew: true }]);
    const states = runFullFlow(c, 0);
    const last = states[states.length - 1];
    expect(last.tag).toBe("recap");
    if (last.tag === "recap") {
      expect(last.cards[0].rarity).toBe("RAINBOW");
      expect(last.cards[0].number).toBe(38);
    }
  });
});

describe("scénario doublons", () => {
  it("flow complet avec 4 doublons, orbsEarned > 0", () => {
    const c = cards5([
      { isNew: true },
      { isNew: false, rarity: "RARE" },
      { isNew: false, rarity: "EPIQUE" },
      { isNew: false, rarity: "COMMUN" },
      { isNew: false, rarity: "MYTHIQUE" },
    ]);
    const orbs = 10 + 25 + 5 + 50;
    const states = runFullFlow(c, orbs);
    const last = states[states.length - 1];
    expect(last.tag).toBe("recap");
    if (last.tag === "recap") {
      expect(last.orbsEarned).toBe(90);
      expect(last.cards.filter((x) => !x.isNew)).toHaveLength(4);
    }
  });
});

describe("recap contient bien toutes les cartes", () => {
  it("les cartes dans recap === cartes passées à OPEN_SUCCESS", () => {
    const c = cards5();
    const states = runFullFlow(c, 0);
    const last = states[states.length - 1];
    if (last.tag === "recap") {
      expect(last.cards).toEqual(c);
    }
  });
});
