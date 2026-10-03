/**
 * Remove CSS rules nothing on the site can match.
 *
 *   node scripts/prune-css.mjs            report only
 *   node scripts/prune-css.mjs --apply    rewrite the stylesheets in place
 *
 * PurgeCSS does the parsing, through PostCSS, so comments and nested at-rules
 * survive what a hand-rolled splitter would mangle. The only thing it needs
 * from us is the set of class names that reach the DOM without ever appearing
 * in the source.
 *
 * That set is the whole risk. A class written as
 * `yorders-pill pay-${order.payment_status}` is finished at runtime from a
 * value the server sent, so nothing in the repository contains the string
 * "pay-paid"; purging on "not found in the source" alone silently drops the
 * payment colours. The safelist below closes that gap, and `npm run css:audit`
 * regenerates the status half of it from the backend's own enums.
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PurgeCSS } from 'purgecss';

// fast-glob, which PurgeCSS uses for `content` and `css`, treats a backslash as
// an escape rather than a separator, so a Windows path has to be posix-style.
const slash = (value) => value.split('\\').join('/');
const root = slash(join(dirname(fileURLToPath(import.meta.url)), '..'));
const apply = process.argv.includes('--apply');

/** Every value the backend's TextChoices can emit, from `npm run css:audit`.
 *  These land in the DOM as modifier classes without being typed anywhere. */
const BACKEND_CHOICES = [
  'active', 'affordable', 'approved', 'archived', 'brands', 'bulk',
  'cancellation', 'cancelled', 'categories', 'cod', 'cod_due', 'confirmed',
  'correction', 'damage', 'delivered', 'done', 'draft', 'failed', 'feature',
  'filament', 'fixed', 'hero', 'hot', 'latest', 'manual', 'new', 'numbers',
  'offer', 'on_hold', 'online', 'open', 'order', 'other', 'packed', 'paid',
  'pending', 'percent', 'placed', 'processing', 'product', 'promises',
  'promo', 'published', 'received', 'refunded', 'rejected', 'release',
  'requested', 'return', 'returned', 'service', 'services', 'shipped',
  'shipping', 'support',
];

/** States the components derive themselves rather than reading off a record. */
const DERIVED_STATES = [
  'available', 'inactive', 'low-stock', 'live', 'hidden', 'ended',
  'attempted', 'selected', 'current', 'is-in',
];

/** Prefixes completed at runtime: `${prefix}${value}`. Anything starting with
 *  one of these is kept whatever the source says. */
const RUNTIME_PREFIXES = [
  /^pay-/, /^adm-badge/, /^yorders-pill/, /^yov-status/, /^yprod-status/,
  /^ypage-state/, /^yblog-state/, /^yenq-state/, /^yops-badge/,
  /^ycust-pill/, /^ydis-state/, /^yeditor-status/, /^ystore-state/,
  /^ybrand-state/, /^ycat-state/, /^yfaq-state/, /^yret-state/,
];

/** Every stylesheet under src, components included — not just the top level. */
const collectCss = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const path = join(dir, entry.name);
  if (entry.isDirectory()) return collectCss(path);
  return entry.name.endsWith('.css') ? [slash(path)] : [];
});
const cssFiles = collectCss(join(root, 'src'));

const selectorsIn = (css) => {
  const found = new Set();
  // Rough, and only used to count and name what changed in the report.
  for (const match of css.matchAll(/(^|[},])\s*([^{}@][^{}]*?)\s*\{/g)) {
    for (const one of match[2].split(',')) found.add(one.trim());
  }
  return found;
};

const results = await new PurgeCSS().purge({
  content: [slash(join(root, 'src/**/*.{ts,tsx}')), slash(join(root, 'index.html'))],
  css: cssFiles,
  // The default extractor breaks tokens at hyphens, which splits
  // `adm-nav-group` into fragments and loses `is-out`. These classes are
  // kebab-case, so the whole token is the name.
  defaultExtractor: (content) => content.match(/[\w-/:]+(?<!:)/g) || [],
  safelist: {
    standard: [...BACKEND_CHOICES, ...DERIVED_STATES],
    deep: RUNTIME_PREFIXES,
    greedy: [/::?(-webkit-|-moz-|backdrop|placeholder|selection|marker)/],
  },
  // Keyframes and font-faces are referenced by name from inside declarations,
  // which PurgeCSS does not follow. Dropping one an animation still points at
  // is a worse outcome than leaving an unused block, so they stay.
  keyframes: false,
  fontFace: false,
  variables: false,
});

let before = 0;
let after = 0;
const report = [];
const allRemoved = [];

for (const result of results) {
  const original = readFileSync(result.file, 'utf8');
  before += original.length;
  after += result.css.length;
  const gone = [...selectorsIn(original)].filter((s) => !selectorsIn(result.css).has(s));
  allRemoved.push(...gone);
  if (gone.length || original.length !== result.css.length) {
    report.push({ name: basename(result.file), gone: gone.length,
                  from: original.length, to: result.css.length });
  }
  if (apply) writeFileSync(result.file, result.css, 'utf8');
}

console.log(apply ? 'APPLIED\n' : 'REPORT ONLY (pass --apply to rewrite)\n');
for (const row of report) {
  console.log(
    `${row.name.padEnd(32)} ${String(row.gone).padStart(4)} selectors   ` +
    `${String(row.from).padStart(7)} -> ${String(row.to).padStart(7)} bytes`);
}
console.log(`\n${allRemoved.length} selectors removed, ` +
            `${before} -> ${after} bytes (${Math.round((1 - after / before) * 100)}% smaller)`);

writeFileSync(join(root, 'css-prune-report.txt'),
              [...new Set(allRemoved)].sort().join('\n'), 'utf8');
console.log('removed selectors listed in css-prune-report.txt');
