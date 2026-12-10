// Guards for the styling conventions in skills/styling/SKILL.md. These catch
// the mistakes agents most often make in a cascade-based Sass setup: inventing
// tokens, hardcoding colors, and adding rules straight into the global index.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const STYLES_DIR = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.dirname(path.dirname(STYLES_DIR));
const TOKENS_FILE = path.join(STYLES_DIR, 'vars.sass');

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    return statSync(file).isDirectory() ? walk(file) : [file];
  });

const files = walk(SRC_DIR);
const styleFiles = files.filter((file) => /\.(sass|css)$/.test(file));
const scriptFiles = files.filter((file) => /\.(tsx?|mjs)$/.test(file));
const read = (file) => readFileSync(file, 'utf8');
const rel = (file) => path.relative(SRC_DIR, file);
const stripComments = (source) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

test('every var(--token) used in styles is defined somewhere', () => {
  const defined = new Set();
  for (const file of styleFiles) {
    for (const [, name] of read(file).matchAll(/^\s*(--[\w-]+)\s*:/gm)) defined.add(name);
  }
  // Tokens set from JS (style props, setProperty) count as defined.
  for (const file of scriptFiles) {
    for (const [, name] of read(file).matchAll(/['"`](--[\w-]+)['"`]/g)) defined.add(name);
  }

  const missing = [];
  for (const file of styleFiles) {
    for (const [, name] of stripComments(read(file)).matchAll(/var\(\s*(--[\w-]+)/g)) {
      if (!defined.has(name)) missing.push(`${name} in ${rel(file)}`);
    }
  }
  assert.deepEqual(missing, [], 'Undefined tokens. Add them to vars.sass or use an existing one.');
});

test('theme tokens are only defined in vars.sass', () => {
  const offenders = styleFiles
    .filter((file) => file !== TOKENS_FILE)
    .filter((file) => /^\s*--theme-[\w-]+\s*:/m.test(read(file)))
    .map(rel);
  assert.deepEqual(offenders, [], 'Define --theme-* tokens in vars.sass only.');
});

test('no raw colors outside vars.sass', () => {
  const COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(|:\s*(?:white|black|red)\b/;
  // Masks use colors as alpha channels, not as visible colors.
  const ALLOWED_PROPERTY = /^\s*(?:-webkit-)?(?:mask|mask-image)\s*:/;
  const ALLOWED_FILES = new Set([TOKENS_FILE, path.join(STYLES_DIR, 'reset.css')]);

  const offenders = [];
  for (const file of styleFiles) {
    if (ALLOWED_FILES.has(file)) continue;
    stripComments(read(file))
      .split('\n')
      .forEach((line, index) => {
        if (COLOR.test(line) && !ALLOWED_PROPERTY.test(line)) {
          offenders.push(`${rel(file)}:${index + 1}  ${line.trim()}`);
        }
      });
  }
  assert.deepEqual(offenders, [], 'Use a --theme-* token from vars.sass instead of a raw color.');
});

test('global.sass is an index of partials only', () => {
  const lines = stripComments(read(path.join(STYLES_DIR, 'global.sass')))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const nonUse = lines.filter((line) => !line.startsWith('@use '));
  assert.deepEqual(nonUse, [], 'Add rules to a partial in styles/global/, or to a component module.');
});
