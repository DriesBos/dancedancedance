#!/usr/bin/env node
// Renders the queued Instagram posts to JPEGs, one file per slide:
//   content/social/export/<post id>/<n>.jpg   (gitignored)
// Needs `pnpm dev` running. Uses the same headless browser as test:render.
//
//   pnpm social:export                 every approved post
//   pnpm social:export -- <post id>    one post (queued or not)
//   SOCIAL_BASE_URL=http://localhost:2929 to point at another server

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BASE_URL = (process.env.SOCIAL_BASE_URL || 'http://localhost:2929').replace(/\/$/, '');
const AGENT_BROWSER = path.join(ROOT, 'node_modules', '.bin', 'agent-browser');
const SESSION = `social-export-${process.pid}`;
const OUT_DIR = path.join(ROOT, 'content', 'social', 'export');
const SIZES = {
  portrait: [1080, 1350],
  square: [1080, 1080],
  story: [1080, 1920],
};
// Must match slidesOf() in src/lib/social/drafts.ts.
const slideCount = (post) =>
  post.template === 'carousel' ? Math.min(Math.max(post.mediaIndexes.length - 1, 0), 8) + 2 : 1;

function ab(args) {
  const out = execFileSync(AGENT_BROWSER, [...args, '--session', SESSION, '--json'], {
    encoding: 'utf8',
    cwd: ROOT,
  });
  const parsed = JSON.parse(out);
  if (!parsed.success) throw new Error(`agent-browser ${args[0]} failed: ${JSON.stringify(parsed.error)}`);
  return parsed.data;
}

const WAIT_FOR_IMAGES = `
(async () => {
  const post = document.querySelector('[data-social-post]');
  if (!post) return 'missing';
  await document.fonts.ready;
  await Promise.all([...post.querySelectorAll('img')].map((img) =>
    img.complete ? null : new Promise((resolve) => { img.onload = img.onerror = resolve; })));
  return 'ready';
})()
`;

async function main() {
  const queue = JSON.parse(readFileSync(path.join(ROOT, 'content', 'social', 'queue.json'), 'utf8'));
  const onlyId = process.argv.slice(2).find((arg) => arg !== '--');
  const posts = onlyId
    ? [queue.items.find((item) => item.id === onlyId) ?? { id: onlyId, template: onlyId.split('--')[1], format: 'portrait', mediaIndexes: [0, 1, 2, 3, 4, 5] }]
    : queue.items.filter((item) => item.status === 'approved');

  if (!posts.length) {
    console.log('No approved posts in content/social/queue.json.');
    return;
  }

  try {
    await fetch(BASE_URL);
  } catch {
    throw new Error(`No server at ${BASE_URL}. Start it with \`pnpm dev\` first.`);
  }

  ab(['open']);
  try {
    for (const post of posts) {
      const [width, height] = SIZES[post.format] ?? SIZES.portrait;
      ab(['set', 'viewport', String(width), String(height)]);
      const dir = path.join(OUT_DIR, post.id);
      mkdirSync(dir, { recursive: true });
      for (let slide = 0; slide < slideCount(post); slide += 1) {
        ab(['navigate', `${BASE_URL}/dev/social/render?id=${encodeURIComponent(post.id)}&slide=${slide}`]);
        ab(['wait', '[data-social-post]']);
        const state = ab(['eval', WAIT_FOR_IMAGES]);
        if (String(state.result).includes('missing')) throw new Error(`${post.id}: no post rendered`);
        const file = path.join(dir, `${slide + 1}.jpg`);
        ab(['screenshot', '[data-social-post]', file, '--screenshot-format', 'jpeg', '--screenshot-quality', '92']);
        console.log(`  ${path.relative(ROOT, file)}`);
      }
    }
  } finally {
    try {
      ab(['close']);
    } catch {}
  }
}

main().catch((error) => {
  console.error('social-export:', error.message || error);
  process.exit(1);
});
