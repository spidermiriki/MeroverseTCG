export interface DrawnCard {
  id: string;
  number: number;
  name: string;
  rarity: string;
  imageUrl: string;
  isSecret: boolean;
  isNew: boolean;
}

export type Phase =
  | { tag: "ready" }
  | { tag: "opening" }
  | { tag: "pile"; cardIndex: number; cards: DrawnCard[]; orbsEarned: number; pileSlid: boolean }
  | { tag: "tension"; cardIndex: number; cards: DrawnCard[]; orbsEarned: number; taps: number; flipped: boolean }
  | { tag: "recap"; cards: DrawnCard[]; orbsEarned: number };

export type Action =
  | { type: "CUT" }
  | { type: "OPEN_SUCCESS"; cards: DrawnCard[]; orbsEarned: number }
  | { type: "OPEN_FAIL" }
  | { type: "PILE_SLIDE" }
  | { type: "CARD_PULLED" }
  | { type: "TAP" }
  | { type: "NEXT_CARD" }
  | { type: "REVEAL_ALL" };

/** How many taps are needed to flip this card. */
export function getTensionSteps(card: DrawnCard): number {
  if (card.isSecret) return 3;
  switch (card.rarity) {
    case "LEGENDAIRE":
    case "CHROMATIQUE":
    case "RAINBOW": return 3;
    case "MYTHIQUE": return 2;
    default: return 1; // COMMUN, RARE, EPIQUE
  }
}

export function reducer(state: Phase, action: Action): Phase {
  switch (action.type) {
    case "CUT":
      return state.tag === "ready" ? { tag: "opening" } : state;

    case "OPEN_SUCCESS":
      return state.tag === "opening"
        ? { tag: "pile", cardIndex: 0, cards: action.cards, orbsEarned: action.orbsEarned, pileSlid: false }
        : state;

    case "OPEN_FAIL":
      return state.tag === "opening" ? { tag: "ready" } : state;

    case "PILE_SLIDE":
      return state.tag === "pile" && !state.pileSlid
        ? { ...state, pileSlid: true }
        : state;

    case "CARD_PULLED":
      return state.tag === "pile" && state.pileSlid
        ? { tag: "tension", cardIndex: state.cardIndex, cards: state.cards, orbsEarned: state.orbsEarned, taps: 0, flipped: false }
        : state;

    case "TAP": {
      if (state.tag !== "tension" || state.flipped) return state;
      const maxTaps = getTensionSteps(state.cards[state.cardIndex]);
      const nextTaps = state.taps + 1;
      return nextTaps >= maxTaps
        ? { ...state, taps: nextTaps, flipped: true }
        : { ...state, taps: nextTaps };
    }

    case "NEXT_CARD": {
      if (state.tag !== "tension" || !state.flipped) return state;
      const next = state.cardIndex + 1;
      return next >= state.cards.length
        ? { tag: "recap", cards: state.cards, orbsEarned: state.orbsEarned }
        : { tag: "pile", cardIndex: next, cards: state.cards, orbsEarned: state.orbsEarned, pileSlid: true };
    }

    case "REVEAL_ALL":
      return state.tag === "tension" || state.tag === "pile"
        ? { tag: "recap", cards: state.cards, orbsEarned: state.orbsEarned }
        : state;

    default:
      return state;
  }
}

/** Drive the reducer through the full card-by-card sequence (for tests). */
export function runFullFlow(cards: DrawnCard[], orbsEarned: number): Phase[] {
  const states: Phase[] = [{ tag: "ready" }];
  const dispatch = (a: Action) => {
    states.push(reducer(states[states.length - 1], a));
  };
  dispatch({ type: "CUT" });
  dispatch({ type: "OPEN_SUCCESS", cards, orbsEarned });
  dispatch({ type: "PILE_SLIDE" });
  for (let i = 0; i < cards.length; i++) {
    dispatch({ type: "CARD_PULLED" });
    const maxTaps = getTensionSteps(cards[i]);
    for (let t = 0; t < maxTaps; t++) {
      dispatch({ type: "TAP" });
    }
    dispatch({ type: "NEXT_CARD" });
  }
  return states;
}
