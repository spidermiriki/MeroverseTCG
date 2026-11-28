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
  | { tag: "pile"; cardIndex: number; cards: DrawnCard[]; orbsEarned: number }
  | { tag: "suspense"; cardIndex: number; cards: DrawnCard[]; orbsEarned: number }
  | { tag: "recap"; cards: DrawnCard[]; orbsEarned: number };

export type Action =
  | { type: "CUT" }
  | { type: "OPEN_SUCCESS"; cards: DrawnCard[]; orbsEarned: number }
  | { type: "OPEN_FAIL" }
  | { type: "CARD_PULLED" }
  | { type: "NEXT_CARD" }
  | { type: "REVEAL_ALL" };

export function reducer(state: Phase, action: Action): Phase {
  switch (action.type) {
    case "CUT":
      return state.tag === "ready" ? { tag: "opening" } : state;

    case "OPEN_SUCCESS":
      return state.tag === "opening"
        ? { tag: "pile", cardIndex: 0, cards: action.cards, orbsEarned: action.orbsEarned }
        : state;

    case "OPEN_FAIL":
      return state.tag === "opening" ? { tag: "ready" } : state;

    case "CARD_PULLED":
      return state.tag === "pile"
        ? { tag: "suspense", cardIndex: state.cardIndex, cards: state.cards, orbsEarned: state.orbsEarned }
        : state;

    case "NEXT_CARD": {
      if (state.tag !== "suspense") return state;
      const next = state.cardIndex + 1;
      return next >= state.cards.length
        ? { tag: "recap", cards: state.cards, orbsEarned: state.orbsEarned }
        : { tag: "pile", cardIndex: next, cards: state.cards, orbsEarned: state.orbsEarned };
    }

    case "REVEAL_ALL":
      return state.tag === "suspense" || state.tag === "pile"
        ? { tag: "recap", cards: state.cards, orbsEarned: state.orbsEarned }
        : state;

    default:
      return state;
  }
}

/** Drive the reducer through the full card-by-card sequence. */
export function runFullFlow(cards: DrawnCard[], orbsEarned: number): Phase[] {
  const states: Phase[] = [{ tag: "ready" }];
  const dispatch = (a: Action) => {
    states.push(reducer(states[states.length - 1], a));
  };
  dispatch({ type: "CUT" });
  dispatch({ type: "OPEN_SUCCESS", cards, orbsEarned });
  for (let i = 0; i < cards.length; i++) {
    dispatch({ type: "CARD_PULLED" });
    dispatch({ type: "NEXT_CARD" });
  }
  return states;
}
