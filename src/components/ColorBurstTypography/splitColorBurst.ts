// On-demand character splitting for ColorBurstText (see ColorBurstText.tsx).
//
// The server renders `<span data-cb><span data-cb-src>text</span></span>`.
// Splitting appends an aria-hidden `.cbSplit` copy with one `.cbc` span per
// character next to the source and sets `data-cb-split`; CSS then hides the
// source visually, so screen readers still read the original text once.
// React keeps owning the source text node and never sees the copy.
//
// These helpers only touch the DOM they are given. Whether to split at all
// (pointer type, theme, reduced motion) is the caller's decision.

const ROOT = '[data-cb]';
const SOURCE = '[data-cb-src]';
const COPY_CLASS = 'cbSplit';
const CHARACTER_CLASS = 'cbc';

const getSource = (root: HTMLElement) =>
  root.querySelector<HTMLElement>(`:scope > ${SOURCE}`);

const getCopy = (root: HTMLElement) =>
  root.querySelector<HTMLElement>(`:scope > .${COPY_CLASS}`);

const buildCopy = (text: string) => {
  const copy = document.createElement('span');
  copy.className = COPY_CLASS;
  copy.setAttribute('aria-hidden', 'true');

  for (const character of Array.from(text)) {
    if (/\s/.test(character)) {
      copy.append(character);
      continue;
    }
    const span = document.createElement('span');
    span.className = CHARACTER_CLASS;
    span.textContent = character;
    copy.append(span);
  }

  return copy;
};

/** Splits one `[data-cb]` root (again, if its text changed). Returns its `.cbc` spans. */
export const splitColorBurstRoot = (root: HTMLElement): HTMLElement[] => {
  const source = getSource(root);
  if (!source) return [];

  const text = source.textContent ?? '';
  const existing = getCopy(root);

  if (existing && root.dataset.cbText === text) {
    return [...existing.querySelectorAll<HTMLElement>(`.${CHARACTER_CLASS}`)];
  }

  const copy = buildCopy(text);
  if (existing) existing.replaceWith(copy);
  else source.after(copy);
  root.dataset.cbText = text;
  root.dataset.cbSplit = '';

  return [...copy.querySelectorAll<HTMLElement>(`.${CHARACTER_CLASS}`)];
};

/** Splits every `[data-cb]` inside (or equal to) `container`. Returns all `.cbc` spans. */
export const splitColorBurst = (container: ParentNode): HTMLElement[] => {
  const roots = [
    ...(container instanceof HTMLElement && container.matches(ROOT) ? [container] : []),
    ...container.querySelectorAll<HTMLElement>(ROOT),
  ];

  return roots.flatMap(splitColorBurstRoot);
};

/** Removes split copies inside `container`, restoring the plain server markup. */
export const unsplitColorBurst = (container: ParentNode) => {
  container
    .querySelectorAll<HTMLElement>(`${ROOT}[data-cb-split]`)
    .forEach((root) => {
      getCopy(root)?.remove();
      delete root.dataset.cbSplit;
      delete root.dataset.cbText;
    });
};

/**
 * Keeps split copies in sync when React changes a source text (scramble,
 * slider captions). Returns a disconnect function.
 */
export const observeColorBurstSources = (container: Node) => {
  const observer = new MutationObserver((records) => {
    const roots = new Set<HTMLElement>();

    for (const record of records) {
      const node =
        record.target instanceof HTMLElement ? record.target : record.target.parentElement;
      const root = node?.closest<HTMLElement>(SOURCE)?.parentElement;
      if (root?.matches(`${ROOT}[data-cb-split]`)) roots.add(root);
    }

    roots.forEach(splitColorBurstRoot);
  });

  observer.observe(container, { characterData: true, childList: true, subtree: true });
  return () => observer.disconnect();
};
