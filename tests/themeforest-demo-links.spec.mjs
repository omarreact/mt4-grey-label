import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const projectRoot = new URL('../', import.meta.url);
const picksPath = new URL('../themeforest/picks.json', import.meta.url);
let server;
let baseURL;

test.beforeAll(async () => {
  server = createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
    const file = pathname === '/'
      ? new URL('index.html', projectRoot)
      : pathname === '/themeforest/picks.json'
        ? picksPath
        : null;

    if (!file) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }

    try {
      const content = await readFile(file);
      response.writeHead(200, {
        'Cache-Control': 'no-store',
        'Content-Type': pathname.endsWith('.json') ? 'application/json; charset=utf-8' : 'text/html; charset=utf-8',
      });
      response.end(content);
    } catch (error) {
      response.writeHead(500);
      response.end('Unable to read test fixture');
      console.error(`Could not serve ${fileURLToPath(file)}.`, error);
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  baseURL = `http://127.0.0.1:${server.address().port}/`;
});

test.afterAll(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('renders 100 secure live demo links derived from ThemeForest URLs', async ({ page }) => {
  const consoleErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  await page.goto(baseURL);
  const cards = page.locator('.themeforest-card.awaiting-source');
  await expect(cards).toHaveCount(100);
  await expect(page.locator('.hero-metrics .metric b')).toHaveText(['11', '05', '06', '100']);
  await expect(page.locator('[data-count-for]')).toHaveText(['111', '05', '06', '100']);
  await expect(page.locator('#result-count')).toHaveText('111 of 111 designs');
  await expect(page.getByRole('link', { name: 'Live demo' })).toHaveCount(100);
  await expect(page.getByRole('link', { name: 'View on ThemeForest' })).toHaveCount(100);
  await expect(page.getByRole('link', { name: 'Author demo' })).toHaveCount(0);

  const picks = JSON.parse(await readFile(picksPath, 'utf8'));
  for (const [index, pick] of picks.entries()) {
    const card = cards.nth(index);
    const [, slug, id] = pick.url.match(/^https:\/\/themeforest\.net\/item\/([a-z0-9-]+)\/(\d+)$/);
    const expectedDemo = `https://preview.themeforest.net/item/${slug}/full_screen_preview/${id}`;
    const demoLink = card.getByRole('link', { name: 'Live demo' });
    const listingLink = card.getByRole('link', { name: 'View on ThemeForest' });

    await expect(demoLink).toHaveAttribute('href', expectedDemo);
    await expect(demoLink).toHaveAttribute('target', '_blank');
    await expect(demoLink).toHaveAttribute('rel', /noopener/);
    await expect(demoLink).toHaveAttribute('rel', /noreferrer/);
    await expect(listingLink).toHaveAttribute('href', pick.url);
    await expect(listingLink).toHaveAttribute('target', '_blank');
    await expect(listingLink).toHaveAttribute('rel', /noopener/);
    await expect(listingLink).toHaveAttribute('rel', /noreferrer/);
  }

  expect(consoleErrors).toEqual([]);
});

test('renders author demos only when present and escapes dynamic text', async ({ page }) => {
  const picks = JSON.parse(await readFile(picksPath, 'utf8'));
  picks[0].name = 'Sample <em>& "quoted"';
  picks[0].status = 'converted';
  picks[0].preview = `themeforest/${picks[0].slug}/`;
  picks[0].author_demo = 'https://author.example.test/demo?source=themeforest&view=full';
  picks[1].author_demo = '  ';

  await page.route('**/themeforest/picks.json', (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(picks),
  }));
  await page.goto(baseURL);

  const firstCard = page.locator('.themeforest-card').first();
  await expect(firstCard.locator('.card-title-row h3')).toHaveText('Sample <em>& "quoted"');
  await expect(firstCard.locator('.card-title-row em')).toHaveCount(0);
  await expect(firstCard.getByRole('link', { name: 'Author demo' }))
    .toHaveAttribute('href', picks[0].author_demo);
  await expect(page.getByRole('link', { name: 'Author demo' })).toHaveCount(1);
});

test('keeps the ThemeForest card grid usable at mobile and desktop widths', async ({ page }) => {
  await page.goto(baseURL);
  await expect(page.locator('.themeforest-card')).toHaveCount(100);

  for (const [width, columns] of [[390, 1], [1440, 3]]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.locator('#themeforest-grid').evaluate(
      (grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length,
    )).toBe(columns);
    const dimensions = await page.evaluate(() => ({
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth);

    const demoLink = page.getByRole('link', { name: 'Live demo' }).first();
    await demoLink.scrollIntoViewIfNeeded();
    const bounds = await demoLink.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
  }
});
