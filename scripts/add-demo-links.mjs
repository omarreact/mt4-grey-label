import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const picksPath = fileURLToPath(new URL('../themeforest/picks.json', import.meta.url));
const picks = JSON.parse(await readFile(picksPath, 'utf8'));

if (!Array.isArray(picks) || picks.length !== 100) {
  throw new Error(`Expected exactly 100 ThemeForest picks; found ${Array.isArray(picks) ? picks.length : 'non-array data'}.`);
}

const updatedPicks = picks.map((pick, index) => {
  if (!pick || typeof pick !== 'object' || typeof pick.url !== 'string') {
    throw new TypeError(`Pick ${index + 1} must have a ThemeForest URL.`);
  }

  const match = pick.url.match(/^https:\/\/themeforest\.net\/item\/([a-z0-9-]+)\/(\d+)$/);
  if (!match) {
    throw new TypeError(`Pick ${index + 1} has an invalid ThemeForest URL: ${pick.url}`);
  }
  if (pick.author_demo !== undefined && typeof pick.author_demo !== 'string') {
    throw new TypeError(`Pick ${index + 1} author_demo must be a string when present.`);
  }

  const [, slug, id] = match;
  return {
    ...pick,
    demo: `https://preview.themeforest.net/item/${slug}/full_screen_preview/${id}`,
    author_demo: pick.author_demo ?? '',
  };
});

const output = `[\n${updatedPicks.map((pick) => `  ${JSON.stringify(pick)}`).join(',\n')}\n]\n`;
await writeFile(picksPath, output, 'utf8');
console.log(`Added deterministic demo links to ${updatedPicks.length} ThemeForest picks.`);
