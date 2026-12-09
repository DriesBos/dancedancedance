#!/usr/bin/env node
// Create a portfolio project in Storyblok as an unpublished draft.
//
//   node scripts/storyblok/create-project.mjs path/to/project.json [--dry-run]
//
// Needs STORYBLOK_MANAGEMENT_TOKEN (a personal access token) in .env.local.
// Local image paths in the spec are uploaded as Storyblok assets; paths are
// resolved relative to the spec file. The story is never published: review it
// in the Storyblok editor and publish from there. See README.md next to this file.

import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const SPACE_ID = 293064;
const MAPI = 'https://mapi.storyblok.com/v1';
const PROJECTS_FOLDER_SLUG = 'projects';
const ASSET_FOLDER_NAME = 'Projects';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const specPath = args.find((a) => !a.startsWith('--'));
if (!specPath) {
  console.error('Usage: node scripts/storyblok/create-project.mjs <project.json> [--dry-run]');
  process.exit(1);
}

// --- env -------------------------------------------------------------------

async function loadEnv() {
  const file = path.resolve('.env.local');
  if (!existsSync(file)) return;
  for (const line of (await readFile(file, 'utf8')).split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

await loadEnv();
const TOKEN = process.env.STORYBLOK_MANAGEMENT_TOKEN;
if (!TOKEN && !dryRun) {
  console.error('Missing STORYBLOK_MANAGEMENT_TOKEN in .env.local');
  process.exit(1);
}

async function mapi(method, route, body) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(`${MAPI}/spaces/${SPACE_ID}${route}`, {
      method,
      headers: { Authorization: TOKEN, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      continue;
    }
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${route} → ${res.status}: ${text}`);
    return text ? JSON.parse(text) : {};
  }
  throw new Error(`${method} ${route} → rate limited`);
}

// --- image dimensions (PNG, JPEG, WebP, GIF) --------------------------------

function imageSize(buf) {
  if (buf.readUInt32BE(0) === 0x89504e47) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (buf.toString('ascii', 0, 3) === 'GIF') return { w: buf.readUInt16LE(6), h: buf.readUInt16LE(8) };
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X') return { w: buf.readUIntLE(24, 3) + 1, h: buf.readUIntLE(27, 3) + 1 };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) };
      }
      i += 2 + len;
    }
  }
  return null;
}

// --- assets ----------------------------------------------------------------

const specDir = path.dirname(path.resolve(specPath));
const uploaded = new Map();
let assetFolderId;

async function getAssetFolderId() {
  if (assetFolderId !== undefined || dryRun) return assetFolderId;
  const { asset_folders = [] } = await mapi('GET', '/asset_folders/');
  const folder = asset_folders.find((f) => f.name === ASSET_FOLDER_NAME && !f.parent_id);
  assetFolderId = folder ? folder.id : null;
  return assetFolderId;
}

async function asset(ref, alt = '') {
  if (!ref) return undefined;
  if (/^https?:\/\//.test(ref)) return assetField(ref, alt, null);
  const file = path.resolve(specDir, ref);
  if (uploaded.has(file)) return assetField(uploaded.get(file).url, alt, uploaded.get(file).id);

  const buf = await readFile(file);
  const dims = imageSize(buf);
  if (!dims) throw new Error(`Can't read image size of ${ref} (use PNG, JPEG, WebP or GIF)`);
  const filename = path.basename(file);

  if (dryRun) {
    const url = `https://a.storyblok.com/f/${SPACE_ID}/${dims.w}x${dims.h}/dryrun/${filename}`;
    console.log(`  would upload ${ref} (${dims.w}x${dims.h})`);
    uploaded.set(file, { url, id: 0 });
    return assetField(url, alt, 0);
  }

  const signed = await mapi('POST', '/assets/', {
    filename,
    size: `${dims.w}x${dims.h}`,
    asset_folder_id: await getAssetFolderId(),
    validate_upload: 1,
  });
  const form = new FormData();
  for (const [k, v] of Object.entries(signed.fields)) form.append(k, v);
  form.append('file', new Blob([buf]), filename);
  const s3 = await fetch(signed.post_url, { method: 'POST', body: form });
  if (!s3.ok) throw new Error(`Upload of ${ref} failed: ${s3.status} ${await s3.text()}`);
  await mapi('GET', `/assets/${signed.id}/finish_upload`);

  const url = signed.pretty_url.startsWith('//') ? `https:${signed.pretty_url}` : signed.pretty_url;
  console.log(`  uploaded ${ref} → ${url}`);
  uploaded.set(file, { url, id: signed.id });
  return assetField(url, alt, signed.id);
}

function assetField(filename, alt, id) {
  return {
    id, alt, name: '', focus: '', title: '', source: '', filename, copyright: '',
    fieldtype: 'asset', meta_data: {}, is_external_url: id === null,
  };
}

// --- bloks -----------------------------------------------------------------

const blok = (component, fields) => ({ _uid: randomUUID(), component, ...fields });

async function column(col) {
  if (col.image) {
    return blok('Column Image', {
      image: await asset(col.image, col.alt),
      caption: col.caption ?? '',
      side_caption: Boolean(col.sideCaption),
    });
  }
  if (col.video) {
    const v = col.video;
    if (!v.muxPlaybackId) throw new Error('video needs muxPlaybackId (upload the video to Mux first)');
    return blok('Column Video', {
      mux_playback_id: v.muxPlaybackId,
      placeholder: await asset(v.placeholder),
      aspect_ratio: v.aspectRatio ?? '16 / 9',
      loop: v.loop ?? true,
      pause: String(v.pause ?? 0),
      link: '',
      caption: col.caption ?? '',
      side_caption: Boolean(col.sideCaption),
    });
  }
  if (col.slider) {
    const images = [];
    for (const img of col.slider) images.push(await asset(img));
    const mobile = [];
    for (const img of col.sliderMobile ?? []) mobile.push(await asset(img));
    return blok('Column Slider', {
      images, images_mobile: mobile, speed: String(col.speed ?? ''), caption: col.caption ?? '',
    });
  }
  if (col.text !== undefined && col.more !== undefined) {
    return blok('Column Text Expandable', { text: col.text, more: col.more, details: col.details ?? '' });
  }
  if (col.text !== undefined) {
    return blok('Column Text', {
      text: col.text, color: col.color ?? 'primary', display: col.display ?? 'all',
    });
  }
  throw new Error(`Unknown column: ${JSON.stringify(col)}`);
}

async function row(r) {
  const body = [];
  for (const c of r.columns) body.push(await column(c));
  return blok('Blok Container', {
    body,
    wideColumns: Boolean(r.wide),
    columnBehaviour: r.behaviour ?? 'none',
  });
}

function introRow(intro) {
  // Mirrors the existing projects: role/output on the left (desktop only),
  // description with a "more" expander on the right.
  const details = intro.details ?? '';
  return {
    wide: true,
    behaviour: 'hide-first',
    columns: [
      { text: details, color: 'secondary', display: 'desktop' },
      { text: intro.text, more: intro.more ?? '', details },
    ],
  };
}

function link(url) {
  return url
    ? { id: '', url, target: '_self', linktype: 'url', fieldtype: 'multilink', cached_url: url }
    : { id: '', url: '', linktype: 'story', fieldtype: 'multilink', cached_url: '' };
}

// --- main ------------------------------------------------------------------

const spec = JSON.parse(await readFile(specPath, 'utf8'));
for (const key of ['slug', 'title', 'year']) {
  if (!spec[key]) throw new Error(`Spec is missing "${key}"`);
}
if (!/^\d{4}-\d{2}-\d{2}$/.test(spec.year)) throw new Error('year must be YYYY-MM-DD');
// Values of the "Type of work" options field on Page Project.
const CATEGORIES = ['Ecommerce', 'Personal', 'Website', 'App', 'Concept', 'Mobile', 'Startup', 'Agency', 'Tools'];
for (const c of spec.category ?? []) {
  if (!CATEGORIES.includes(c)) throw new Error(`Unknown category "${c}". Use one of: ${CATEGORIES.join(', ')}`);
}

console.log(`${dryRun ? '[dry run] ' : ''}Building projects/${spec.slug}`);

let parentId = 0;
if (!dryRun) {
  const { stories } = await mapi('GET', `/stories/?with_slug=${PROJECTS_FOLDER_SLUG}&folder_only=1`);
  if (!stories?.length) throw new Error('Could not find the "projects" folder');
  parentId = stories[0].id;
  const existing = await mapi('GET', `/stories/?with_slug=${PROJECTS_FOLDER_SLUG}/${spec.slug}`);
  if (existing.stories?.length) throw new Error(`projects/${spec.slug} already exists; pick another slug`);
}

const rows = [];
if (spec.intro) rows.push(await row(introRow(spec.intro)));
for (const r of spec.rows ?? []) rows.push(await row(r));

const content = blok('Page Project', {
  title: spec.title,
  year: `${spec.year} 00:00`,
  category: spec.category ?? [],
  highlight: Boolean(spec.highlight),
  thumbnail: await asset(spec.thumbnail),
  external_link: link(spec.externalUrl),
  body: rows,
});

const story = { name: spec.title, slug: spec.slug, parent_id: parentId, content };

if (dryRun) {
  console.log(JSON.stringify(story, null, 2));
} else {
  // No `publish` flag: the story is saved as an unpublished draft.
  const { story: created } = await mapi('POST', '/stories/', { story });
  console.log(`Draft created: https://app.storyblok.com/#/me/spaces/${SPACE_ID}/stories/0/0/${created.id}`);
}
