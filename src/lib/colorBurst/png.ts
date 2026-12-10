/**
 * Draws the stage as it is right now (colours, swapped letters, outlines)
 * onto a canvas, letter by letter from each span's box, so a PNG matches
 * the moment on screen.
 */
export async function renderStage(
  stage: HTMLElement,
  characters: HTMLElement[],
  { width, height, background }: { width: number; height: number; background: string },
): Promise<Blob | null> {
  await document.fonts.ready;

  const stageBox = stage.getBoundingClientRect();
  const scale = Math.min(width / stageBox.width, height / stageBox.height);
  const offsetX = (width - stageBox.width * scale) / 2;
  const offsetY = (height - stageBox.height * scale) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext('2d');
  if (!context) return null;

  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  context.textBaseline = 'alphabetic';

  for (const character of characters) {
    const text = character.textContent ?? '';
    if (!text) continue;
    const box = character.getBoundingClientRect();
    if (!box.width) continue;
    const style = getComputedStyle(character);
    const x = box.left - stageBox.left;
    const y = box.top - stageBox.top;

    context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    context.fillStyle = style.color;
    // An inline box's top is the font's ascent above the baseline.
    const ascent = context.measureText(text).fontBoundingBoxAscent;
    context.fillText(text, x, y + ascent);

    if (character.dataset.colorBurstBorder === 'true') {
      // Matches `.cbc[data-color-burst-border]`: 1px outline, 1px offset.
      context.strokeStyle = style.color;
      context.lineWidth = 1;
      context.strokeRect(x - 1.5, y - 1.5, box.width + 3, box.height + 3);
    }
  }

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
