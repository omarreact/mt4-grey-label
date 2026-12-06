import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const picksPath = fileURLToPath(new URL('../themeforest/picks.json', import.meta.url));
const picks = JSON.parse(await readFile(picksPath, 'utf8'));
const errors = [];
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const urlPattern = /^https:\/\/themeforest\.net\/item\/([a-z0-9-]+)\/(\d+)$/;
const demoPattern = /^https:\/\/preview\.themeforest\.net\/item\/([a-z0-9-]+)\/full_screen_preview\/(\d+)$/;

if (!Array.isArray(picks)) {
  throw new TypeError('ThemeForest picks must be a JSON array.');
}
if (picks.length !== 100) {
  errors.push(`Expected exactly 100 entries; found ${picks.length}.`);
}

const slugs = new Set();
const urls = new Set();

for (const [index, pick] of picks.entries()) {
  const label = `Entry ${index + 1}`;
  if (!pick || typeof pick !== 'object' || Array.isArray(pick)) {
    errors.push(`${label} must be an object.`);
    continue;
  }

  if (typeof pick.slug !== 'string' || !slugPattern.test(pick.slug)) {
    errors.push(`${label} has an invalid slug.`);
  } else if (slugs.has(pick.slug)) {
    errors.push(`${label} duplicates slug "${pick.slug}".`);
  } else {
    slugs.add(pick.slug);
  }

  const urlMatch = typeof pick.url === 'string' ? pick.url.match(urlPattern) : null;
  if (!urlMatch) {
    errors.push(`${label} has an invalid ThemeForest URL.`);
  } else if (urls.has(pick.url)) {
    errors.push(`${label} duplicates URL "${pick.url}".`);
  } else {
    urls.add(pick.url);
  }

  const demoMatch = typeof pick.demo === 'string' ? pick.demo.match(demoPattern) : null;
  if (!demoMatch) {
    errors.push(`${label} has an invalid demo URL.`);
  } else if (urlMatch && (demoMatch[1] !== urlMatch[1] || demoMatch[2] !== urlMatch[2])) {
    errors.push(`${label} demo slug and ID must match its ThemeForest URL.`);
  }

  if (pick.author_demo !== undefined && typeof pick.author_demo !== 'string') {
    errors.push(`${label} author_demo must be a string when present.`);
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Validated ${picks.length} ThemeForest picks.`);
}
