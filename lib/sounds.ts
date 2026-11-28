export type SoundName =
  | "booster-tear"
  | "card-flip"
  | "reveal-common"
  | "reveal-legendaire"
  | "reveal-chromatique"
  | "reveal-rainbow"
  | "secret-rumble"
  | "secret-reveal"
  | "new-card"
  | "orbs"
  | "tap"
  | "tension-1"
  | "tension-2";

export const RARITY_REVEAL_SOUND: Record<string, SoundName> = {
  COMMUN:      "reveal-common",
  RARE:        "reveal-common",
  EPIQUE:      "reveal-common",
  MYTHIQUE:    "reveal-common",
  LEGENDAIRE:  "reveal-legendaire",
  CHROMATIQUE: "reveal-chromatique",
  RAINBOW:     "reveal-rainbow",
};

const FILES: Record<SoundName, string> = {
  "booster-tear":       "/sounds/booster-tear.mp3",
  "card-flip":          "/sounds/card-flip.mp3",
  "reveal-common":      "/sounds/reveal-common.mp3",
  "reveal-legendaire":  "/sounds/reveal-legendaire.mp3",
  "reveal-chromatique": "/sounds/reveal-chromatique.mp3",
  "reveal-rainbow":     "/sounds/reveal-rainbow.mp3",
  "secret-rumble":      "/sounds/secret-rumble.mp3",
  "secret-reveal":      "/sounds/secret-reveal.mp3",
  "new-card":           "/sounds/new-card.mp3",
  "orbs":               "/sounds/orbs.mp3",
  "tap":                "/sounds/tap.mp3",
  "tension-1":          "/sounds/tension-1.mp3",
  "tension-2":          "/sounds/tension-2.mp3",
};

const cache: Partial<Record<SoundName, HTMLAudioElement>> = {};
let rumbleEl: HTMLAudioElement | null = null;

function getEl(name: SoundName): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (cache[name]) return cache[name]!;
  try {
    const el = new Audio(FILES[name]);
    el.preload = "auto";
    cache[name] = el;
    return el;
  } catch {
    return null;
  }
}

// Call once after the first user gesture to preload all sounds (mobile unlock).
export function unlockSounds(): void {
  if (typeof window === "undefined") return;
  (Object.keys(FILES) as SoundName[]).forEach(getEl);
}

export function play(name: SoundName, enabled: boolean): void {
  if (!enabled || typeof window === "undefined") return;
  const el = getEl(name);
  if (!el) return;
  try {
    el.currentTime = 0;
    el.play().catch(() => {});
  } catch {
    // silent — missing file or autoplay blocked
  }
}

// Loops secret-rumble with a fade-in. Call stopRumble() to fade out.
export function startRumble(enabled: boolean): void {
  if (!enabled || typeof window === "undefined") return;
  const el = getEl("secret-rumble");
  if (!el) return;
  try {
    rumbleEl = el;
    el.loop = true;
    el.volume = 0;
    el.play().catch(() => {});
    let v = 0;
    const id = setInterval(() => {
      v = Math.min(1, v + 0.1);
      if (rumbleEl) rumbleEl.volume = v;
      if (v >= 1) clearInterval(id);
    }, 80);
  } catch {
    // silent
  }
}

export function stopRumble(): void {
  if (!rumbleEl) return;
  const el = rumbleEl;
  rumbleEl = null;
  try {
    let v = el.volume;
    const id = setInterval(() => {
      v = Math.max(0, v - 0.1);
      el.volume = v;
      if (v <= 0) {
        clearInterval(id);
        el.pause();
        el.currentTime = 0;
      }
    }, 80);
  } catch {
    // silent
  }
}
