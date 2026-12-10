import { PATTERN_PRESETS, activePalette, type SegmentsSettings } from './settings';

const fixed = (value: number, digits = 2) => String(Number(value.toFixed(digits)));

/**
 * A prompt for an AI agent: how the drawing is made (recursive polygon
 * splitting on a 2D canvas, no libraries), the current settings and the
 * rules that give it its look.
 */
export function settingsToPrompt(settings: SegmentsSettings, name = ''): string {
  const label = name.trim();
  return [
    `Add this generative line drawing to my project as a background${label ? `. It is called "${label}"` : ''}. It was made in Segments (driesbos.com/tools/segments), a tool that keeps cutting a rectangle into smaller polygons and draws each cut as it lands.`,
    '',
    'Technology',
    '- Plain canvas 2D on a <canvas>, no libraries. Geometry is in CSS pixels; the canvas is CSS size times devicePixelRatio (capped at 2), drawn with setTransform(dpr, 0, 0, dpr, 0, 0).',
    '- Never clear between frames: paint the background once, then each frame add new cuts on top. Repaint everything from a stored list of cuts only when colours or line width change.',
    '- All randomness from one seeded PRNG (mulberry32) so a seed always gives the same drawing for the same size.',
    '',
    'Algorithm',
    '- Start with one region: the whole canvas rectangle, selection weight 1. Keep a pool of regions that can still be cut (area ≥ 9 px² and width or height ≥ 3 px), bucketed by area: bucket = floor(log2(area) * 4), 128 buckets.',
    `- Picking a region: uniformity u = ${fixed(settings.uniformity)}. Walk buckets from largest to smallest until they hold at least ceil(poolSize * (1 - 0.9u)) regions; pick one of those buckets by summed selection weight, then a region inside it by weight.`,
    `- Cut direction: vertical if only the width allows it, horizontal if only the height does; if the region's bounding box is near square (short side / long side > 0.75), vertical with probability ${fixed(settings.verticalBias)}; otherwise cut across the longer side. Then rotate the line by ${fixed(settings.angle, 0)}°.`,
    '- Cut position: a random point in the bounding box (5% margin across the cut, 10–90% along it) that lies inside the polygon (retry up to 24 times, else the centroid). Split the convex polygon by the line through that point (Sutherland–Hodgman against each half-plane), and draw the chord where the line crosses the polygon.',
    `- Fairness f = ${fixed(settings.fairness)}: share = 0.5 + (random * 2 - 1) * (0.5 - 0.5f); scaled = parentWeight * (1 - f) + f; the halves get scaled * share and scaled * (1 - share). Low fairness lets one side keep getting cut (cascades), high fairness spreads cuts evenly (grids).`,
    '- If a region fails to split, put it back; drop it after 2 failures. Try at most 8 regions per cut.',
    `- Speed: ${Math.round(Math.pow(6000, settings.speed / 100))} cuts per second (scale by frame time). Stop at ${settings.cuts} cuts${settings.loop ? ', wait 2.5 s, then start a new drawing with the next seed' : ''}.`,
    '',
    'Look',
    `- Background: ${settings.transparent ? 'none, the canvas stays transparent so the page shows through (clearRect instead of a fill)' : settings.background}. Lines ${!settings.lines ? 'off (fills only)' : settings.lineTheme ? "in the page's text colour (the site theme's type colour)" : settings.line}, ${fixed(settings.thickness)} px, butt caps.`,
    settings.fill > 0
      ? `- With probability ${fixed(settings.fill)} a cut first fills one of its two halves (chosen at random), then draws its line. The fill colour is picked at random from the palette ${JSON.stringify(activePalette(settings))}. Later cuts inside a filled region keep its colour until they fill a half of their own.`
      : '- No fills: lines only.',
    settings.hueSpread > 0
      ? `- Each cut gets a random drift in [-1, 1]; its line and fill colours turn by drift * ${settings.hueSpread}° in hue (HSL), keeping saturation and lightness.`
      : '- One colour for every line.',
    `- The original site theme used ${JSON.stringify(PATTERN_PRESETS.original)} with 1 px lines in the text colour on the background colour.`,
    '',
    'Settings as JSON (Segments can import this)',
    JSON.stringify({ tool: 'segments', version: 1, settings }, null, 2),
    '',
    'Rules',
    "- Fit it to my project's framework (a component with a ref and cleanup on unmount in React or similar) and its styling approach.",
    '- Restart the drawing on resize, but ignore height-only changes on touch devices (mobile toolbars).',
    '- Stop the animation loop when the component unmounts or the tab is hidden. For prefers-reduced-motion, draw all cuts at once.',
    '- Keep it decorative: no focus, no text, nothing a screen reader announces.',
  ].join('\n');
}
