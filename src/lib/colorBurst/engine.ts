import { gsap } from '@/lib/gsap';

/**
 * The ColorBurst effect, without knowing about the page: hand it the
 * character spans near the pointer and it bursts them, a few colours and
 * letter swaps at a time. ColorBurstTypography runs it on the site's
 * surfaces; the ColorBurst Type tool runs it on its own stage with the
 * panel's settings. Splitting text into spans is splitColorBurst.ts's job.
 */

export const COLORS = ['#85AF00', '#FFCC00', '#FB9CFD', '#A19BFF', '#FF4C00'] as const;

export const REPLACEMENTS: Record<string, string> = {
  A: '4',
  B: '8',
  E: '3',
  L: '1',
  O: '0',
  S: '5',
  T: '7',
};

export type ColorBurstOptions = {
  /** Burst colours for letters. */
  colors: readonly string[];
  /** Picks a colour for one element; defaults to a random one of `colors`. */
  colorFor?: (element: HTMLElement) => string;
  /** Elements that only change colour: no letter swap, border or linger. */
  isColorOnly?: (element: HTMLElement) => boolean;
  /** Letters within this many px of the pointer burst. Satellites sit 2× to 6× this far. */
  radius: number;
  /** Share of letters in the radius that burst, 0 to 1. */
  activation: number;
  /** Extra letters further along the line: this many, or one fewer. */
  satellites: number;
  /** Longest hold at full colour, in seconds. */
  hold: number;
  /** Chance a letter stays lit a moment after the pointer leaves it. */
  linger: number;
  /** Chance a letter swaps to its number (A→4, E→3…). */
  swap: number;
  /** Chance a letter gets an outline. */
  border: number;
  /** Letter to number map for swaps. */
  replacements: Record<string, string>;
  /**
   * Optional: an element's centre on screen, from the caller's own cache.
   * Without it the engine measures every element it is given, each frame,
   * which is fine for a few hundred letters but not for a long text.
   */
  locate?: (element: HTMLElement) => { x: number; y: number };
};

export const DEFAULT_OPTIONS: ColorBurstOptions = {
  colors: COLORS,
  radius: 75,
  activation: 0.9,
  satellites: 3,
  hold: 0.45,
  linger: 0.35,
  swap: 0.5,
  border: 0.1,
  replacements: REPLACEMENTS,
};

const LINGER_MIN_MS = 250;
const LINGER_MAX_MS = 700;
const MAX_LINGERING_CHARACTERS = 4;
/** The colour wave travels one 0.03 s step per this share of the radius. */
const WAVE_STEP = 18 / 75;
const FADE = 0.3;

export type ColorBurst = {
  setOptions: (options: Partial<ColorBurstOptions>) => void;
  /**
   * Bursts the `characters` near the pointer and fades the rest. `flowFor`
   * gives the block whose letters count as one line of reading for the
   * satellites (a paragraph, the surface).
   */
  update: (
    characters: HTMLElement[],
    pointerX: number,
    pointerY: number,
    flowFor: (anchor: HTMLElement) => HTMLElement | null,
  ) => void;
  /** A wave over all `characters`, one after another, as the timed bursts do. */
  burst: (characters: HTMLElement[], options?: { duration?: number; stagger?: number }) => void;
  /** True while a wave from `burst` is still running. */
  isBursting: () => boolean;
  /** Stops every burst and puts the letters back. */
  restoreAll: () => void;
  destroy: () => void;
};

const restoreCharacterContent = (character: HTMLElement) => {
  const original = character.dataset.colorBurstOriginal;
  if (original !== undefined) {
    // Writing the same text still replaces the text node and lays out the
    // whole block again; in a long text that is most of a frame.
    if (character.textContent !== original) character.textContent = original;
    delete character.dataset.colorBurstOriginal;
  }
};

const restoreCharacter = (character: HTMLElement) => {
  restoreCharacterContent(character);
  delete character.dataset.colorBurstBaseColor;
  delete character.dataset.colorBurstBorder;
  character.style.removeProperty('color');
};

const measure = (element: HTMLElement) => {
  const bounds = element.getBoundingClientRect();
  return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
};

const pick = (colors: readonly string[]) =>
  colors[Math.floor(Math.random() * colors.length)] ?? colors[0] ?? 'currentColor';

export function createColorBurst(initial: Partial<ColorBurstOptions> = {}): ColorBurst {
  let options: ColorBurstOptions = { ...DEFAULT_OPTIONS, ...initial };

  const activeCharacters = new Set<HTMLElement>();
  const timedCharacters = new Set<HTMLElement>();
  const stableWeights = new WeakMap<HTMLElement, number>();
  const lingerTimeouts = new Map<HTMLElement, number>();

  const colorOnly = (element: HTMLElement) => options.isColorOnly?.(element) ?? false;
  const colorFor = (element: HTMLElement) => options.colorFor?.(element) ?? pick(options.colors);
  const replacementFor = (text: string) => options.replacements[text.toUpperCase()];

  const getStableWeight = (character: HTMLElement) => {
    const existing = stableWeights.get(character);
    if (existing !== undefined) return existing;
    const weight = Math.random();
    stableWeights.set(character, weight);
    return weight;
  };

  const clearLinger = (character: HTMLElement) => {
    const timeout = lingerTimeouts.get(character);
    if (timeout === undefined) return;
    window.clearTimeout(timeout);
    lingerTimeouts.delete(character);
    activeCharacters.delete(character);
  };

  const finishDeactivation = (character: HTMLElement) => {
    const baseColor = character.dataset.colorBurstBaseColor;
    activeCharacters.delete(character);
    restoreCharacterContent(character);
    delete character.dataset.colorBurstBorder;

    if (!baseColor) {
      restoreCharacter(character);
      return;
    }

    gsap.to(character, {
      color: baseColor,
      duration: FADE,
      ease: 'power3.out',
      overwrite: true,
      onComplete: () => {
        if (activeCharacters.has(character)) return;
        delete character.dataset.colorBurstBaseColor;
        character.style.removeProperty('color');
      },
    });
  };

  const deactivateCharacter = (character: HTMLElement) => {
    if (lingerTimeouts.has(character)) return;
    const canLinger =
      !colorOnly(character) &&
      lingerTimeouts.size < MAX_LINGERING_CHARACTERS &&
      Math.random() < options.linger;

    if (!canLinger) {
      finishDeactivation(character);
      return;
    }

    gsap.killTweensOf(character);
    const delay = LINGER_MIN_MS + getStableWeight(character) * (LINGER_MAX_MS - LINGER_MIN_MS);
    const timeout = window.setTimeout(() => {
      lingerTimeouts.delete(character);
      finishDeactivation(character);
    }, delay);
    lingerTimeouts.set(character, timeout);
  };

  const activateCharacter = (character: HTMLElement, distance: number) => {
    if (activeCharacters.has(character)) return;
    gsap.killTweensOf(character);
    restoreCharacter(character);

    const isColorOnly = colorOnly(character);
    const original = character.textContent ?? '';
    const replacement = replacementFor(original);
    const holdDuration = isColorOnly ? 0 : Math.random() * options.hold;
    const waveStep = Math.max(1, options.radius * WAVE_STEP);

    timedCharacters.delete(character);
    activeCharacters.add(character);
    if (!isColorOnly) character.dataset.colorBurstOriginal = original;
    if (!isColorOnly && Math.random() < options.border) {
      character.dataset.colorBurstBorder = 'true';
    }
    character.dataset.colorBurstBaseColor ??= getComputedStyle(character).color;

    gsap.to(character, {
      color: colorFor(character),
      duration: FADE,
      delay: Math.floor(distance / waveStep) * 0.03,
      ease: 'power3.out',
      repeat: 1,
      repeatDelay: holdDuration,
      yoyo: true,
      overwrite: true,
      onStart: () => {
        if (!isColorOnly && replacement && Math.random() < options.swap) {
          character.textContent = replacement;
        }
      },
      onComplete: () => {
        activeCharacters.delete(character);
        restoreCharacter(character);
      },
    });
  };

  const getSatelliteCharacters = (
    anchor: HTMLElement,
    characters: HTMLElement[],
    distances: Map<HTMLElement, number>,
    flow: HTMLElement | null,
  ) => {
    if (!flow || options.satellites < 1) return [];
    const flowBounds = flow.getBoundingClientRect();
    const locate = options.locate ?? measure;
    const flowCharacters = characters.filter((character) => {
      if (!flow.contains(character)) return false;
      const { x: centerX, y: centerY } = locate(character);
      return (
        centerX >= flowBounds.left &&
        centerX <= flowBounds.right &&
        centerY >= flowBounds.top &&
        centerY <= flowBounds.bottom
      );
    });

    const anchorIndex = flowCharacters.indexOf(anchor);
    if (anchorIndex < 0) return [];

    const count = getStableWeight(anchor) < 0.5 ? options.satellites - 1 : options.satellites;
    const candidates = flowCharacters
      .map((character, index) => ({
        character,
        index,
        offset: Math.abs(index - anchorIndex),
        distance: distances.get(character) ?? 0,
      }))
      .filter(
        ({ distance, offset }) =>
          offset >= 8 && distance >= options.radius * 2 && distance <= options.radius * 6,
      )
      .sort((a, b) => getStableWeight(a.character) - getStableWeight(b.character));

    const satellites: typeof candidates = [];
    for (const candidate of candidates) {
      if (satellites.length >= count) break;
      if (satellites.some(({ index }) => Math.abs(index - candidate.index) < 3)) continue;
      satellites.push(candidate);
    }
    return satellites.map(({ character }) => character);
  };

  const update: ColorBurst['update'] = (characters, pointerX, pointerY, flowFor) => {
    const nearby = new Set<HTMLElement>();
    const distances = new Map<HTMLElement, number>();
    const textCharacters: HTMLElement[] = [];
    let nearest: HTMLElement | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;

    const locate = options.locate;
    characters.forEach((character) => {
      const isColorOnly = colorOnly(character);
      // A caller that locates letters itself only hands over visible ones.
      if (!locate && !isColorOnly && getComputedStyle(character).visibility === 'hidden') return;

      const center = (locate ?? measure)(character);
      const distance = Math.hypot(center.x - pointerX, center.y - pointerY);
      distances.set(character, distance);

      if (!isColorOnly) {
        textCharacters.push(character);
        if (distance < nearestDistance) {
          nearest = character;
          nearestDistance = distance;
        }
      }

      if (distance > options.radius) return;
      if (getStableWeight(character) > (isColorOnly ? 1 : options.activation)) return;

      nearby.add(character);
      clearLinger(character);
      activateCharacter(character, distance);
    });

    const anchor = nearest as HTMLElement | null;
    if (anchor && nearestDistance <= options.radius) {
      nearby.add(anchor);
      clearLinger(anchor);
      activateCharacter(anchor, nearestDistance);

      getSatelliteCharacters(anchor, textCharacters, distances, flowFor(anchor)).forEach(
        (character) => {
          nearby.add(character);
          clearLinger(character);
          activateCharacter(character, options.radius);
        },
      );
    }

    activeCharacters.forEach((character) => {
      if (!nearby.has(character)) deactivateCharacter(character);
    });
  };

  const burst: ColorBurst['burst'] = (characters, { duration = 0.6, stagger = 0.03 } = {}) => {
    characters
      // A letter still in a burst may show its number: reading it now
      // would keep the number as the letter for good.
      .filter((character) => !activeCharacters.has(character) && !timedCharacters.has(character))
      .forEach((character, index) => {
        const original = character.textContent ?? '';
        const replacement = replacementFor(original);

        timedCharacters.add(character);
        character.dataset.colorBurstOriginal = original;
        if (Math.random() < options.border) character.dataset.colorBurstBorder = 'true';

        gsap.to(character, {
          color: pick(options.colors),
          duration,
          delay: index * stagger,
          ease: 'power3.out',
          repeat: 1,
          yoyo: true,
          overwrite: true,
          onStart: () => {
            if (replacement && Math.random() < options.swap) {
              character.textContent = replacement;
            }
          },
          onComplete: () => {
            timedCharacters.delete(character);
            if (!activeCharacters.has(character)) restoreCharacter(character);
          },
        });
      });
  };

  const restoreAll = () => {
    const characters = new Set([...activeCharacters, ...timedCharacters]);
    lingerTimeouts.forEach((timeout) => window.clearTimeout(timeout));
    lingerTimeouts.clear();
    gsap.killTweensOf([...characters]);
    characters.forEach(restoreCharacter);
    activeCharacters.clear();
    timedCharacters.clear();
  };

  return {
    setOptions: (next) => {
      options = { ...options, ...next };
    },
    update,
    burst,
    isBursting: () => timedCharacters.size > 0,
    restoreAll,
    destroy: restoreAll,
  };
}
