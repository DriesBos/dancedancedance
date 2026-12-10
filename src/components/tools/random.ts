/** A random value from min to max, on the slider's step. */
export function randomStep(min: number, max: number, step: number) {
  const steps = Math.round((max - min) / step);
  const value = min + Math.floor(Math.random() * (steps + 1)) * step;
  // Round off float noise from the multiplication (0.1 * 3 and the like).
  return Math.min(max, Number(value.toFixed(6)));
}

/** One of the given values, at random; the list must not be empty. */
export const randomPick = <T,>(values: readonly T[]): T => values[Math.floor(Math.random() * values.length)] as T;
