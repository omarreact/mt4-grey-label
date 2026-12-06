# ThemeForest picks

`picks.json` contains ThemeForest picks awaiting conversion or converted entries. `awaiting-source` means only the ThemeForest listing is known; `converted` means `themeforest/<slug>/index.html` exists.

## Conversion workflow

1. Owner buys template on ThemeForest, one license per client project.
2. Purchased files go to `themeforest/<slug>/source/` and must not be committed unless license allows; add `themeforest/*/source/` to `.gitignore`.
3. Convert home page into one `themeforest/<slug>/index.html` using Tailwind CSS (CDN acceptable) and vanilla JavaScript, with neutral placeholder copy.
4. Set status converted and add preview: `themeforest/<slug>/` in `picks.json`.
5. For client project, swap client content and move layout to any stack.

The original, neutral starter in [`_starter/`](_starter/) is separate from the pick catalog and is not based on a specific ThemeForest layout. Its copy is data-driven in `content.json`; rebuild its local Tailwind stylesheet with `npm run starter:build`.

## Analyze a public demo

Analyze one rendered public demo at a time and save only your own observations
as `themeforest/<slug>/analysis.md`. Follow
[`ANALYSIS.md`](ANALYSIS.md) and its
[`_analysis/TEMPLATE.md`](_analysis/TEMPLATE.md). Record the page from
navigation through footer in the prescribed section order, including
approximate responsive columns, spacing, hierarchy, interactions in words,
content needs, and an original Tailwind-pattern translation. Do not use View
Source, saved pages, or scraped files.

Run `npm run themeforest:check-originality` before submitting. It catches
obvious asset-host, external script/link, and minified-vendor-banner leakage
outside ignored `source/` folders; it cannot prove originality. The
`ThemeForest originality guard` GitHub Actions workflow runs the same command
on pushes and pull requests.

## Listing and demo links

- Run `node scripts/add-demo-links.mjs` to derive each `demo` URL from its ThemeForest listing URL and add an empty `author_demo` field when missing. The script is safe to rerun and preserves existing author demo URLs.
- Run `node scripts/validate-picks.mjs` to check the 100-entry catalog, unique slugs and listing URLs, and matching demo links.
- Run `npm run themeforest:check-originality` to scan page files while allowing configured external hosts and relative/local URLs.
- Run `npm run test:browser` for the Chromium checks at mobile and desktop widths. Install the test browser with `npx playwright install chromium` when needed.
