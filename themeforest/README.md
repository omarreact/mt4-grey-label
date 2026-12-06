# ThemeForest picks

`picks.json` contains ThemeForest picks awaiting conversion or converted entries. `awaiting-source` means only the ThemeForest listing is known; `converted` means `themeforest/<slug>/index.html` exists.

## Conversion workflow

1. Owner buys template on ThemeForest, one license per client project.
2. Purchased files go to `themeforest/<slug>/source/` and must not be committed unless license allows; add `themeforest/*/source/` to `.gitignore`.
3. Convert home page into one `themeforest/<slug>/index.html` using Tailwind CSS (CDN acceptable) and vanilla JavaScript, with neutral placeholder copy.
4. Set status converted and add preview: `themeforest/<slug>/` in `picks.json`.
5. For client project, swap client content and move layout to any stack.

## Listing and demo links

- Run `node scripts/add-demo-links.mjs` to derive each `demo` URL from its ThemeForest listing URL and add an empty `author_demo` field when missing. The script is safe to rerun and preserves existing author demo URLs.
- Run `node scripts/validate-picks.mjs` to check the 100-entry catalog, unique slugs and listing URLs, and matching demo links.
- Run `npm run test:browser` for the Chromium checks at mobile and desktop widths. Install the test browser with `npx playwright install chromium` when needed.
