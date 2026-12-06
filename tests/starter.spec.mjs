import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const starterDirectory = new URL('../themeforest/_starter/', import.meta.url);
const files = new Map([
  ['', ['index.html', 'text/html; charset=utf-8']],
  ['index.html', ['index.html', 'text/html; charset=utf-8']],
  ['content.json', ['content.json', 'application/json; charset=utf-8']],
  ['assets/site.js', ['assets/site.js', 'text/javascript; charset=utf-8']],
  ['assets/tailwind.css', ['assets/tailwind.css', 'text/css; charset=utf-8']],
]);
let server;
let baseURL;

test.beforeAll(async () => {
  server = createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
    const prefix = '/themeforest/_starter/';
    const relativePath = pathname.startsWith(prefix) ? pathname.slice(prefix.length) : null;
    const file = relativePath === null ? null : files.get(relativePath);

    if (!file) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }

    try {
      const content = await readFile(new URL(file[0], starterDirectory));
      response.writeHead(200, {
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
        'Content-Type': file[1],
        'X-Content-Type-Options': 'nosniff',
      });
      response.end(content);
    } catch (error) {
      response.writeHead(500);
      response.end('Unable to read starter fixture');
      console.error(`Could not serve ${fileURLToPath(new URL(file[0], starterDirectory))}.`, error);
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  baseURL = `http://127.0.0.1:${server.address().port}/themeforest/_starter/`;
});

test.afterAll(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('keeps the starter readable without horizontal overflow at mobile and desktop widths', async ({ page }) => {
  const errors = [];
  const externalAssets = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (!['font', 'script', 'stylesheet'].includes(request.resourceType())) return;
    if (new URL(request.url()).origin !== new URL(baseURL).origin) externalAssets.push(request.url());
  });

  for (const [width, heroColumns, menuVisible] of [[390, 1, true], [1440, 2, false]]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(baseURL);
    await expect(page.locator('#hero-title')).toBeVisible();
    await expect(page.locator('[data-repeat="features"] > li')).toHaveCount(3);

    const layout = await page.evaluate(() => ({
      documentWidth: document.documentElement.scrollWidth,
      heroColumns: getComputedStyle(document.querySelector('.hero-grid')).gridTemplateColumns.split(' ').length,
      menuVisible: getComputedStyle(document.querySelector('#menu-toggle')).display !== 'none',
    }));

    expect(layout.documentWidth).toBeLessThanOrEqual(width);
    expect(layout.heroColumns).toBe(heroColumns);
    expect(layout.menuVisible).toBe(menuVisible);
  }

  await page.locator('.measure-value').first().scrollIntoViewIfNeeded();
  await expect(page.locator('.measure-value').nth(0)).toHaveText('4');
  await expect(page.locator('.measure-value').nth(1)).toHaveText('8');
  expect(externalAssets).toEqual([]);
  expect(errors).toEqual([]);
});

test('supports the mobile navigation, slider and accordion using the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseURL);

  const skipLink = page.getByRole('link', { name: 'Skip to content' });
  const brandLink = page.locator('.site-header .brand-mark');
  const menuToggle = page.getByRole('button', { name: 'Open navigation' });
  await page.keyboard.press('Tab');
  await expect(skipLink).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(brandLink).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(menuToggle).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#menu-toggle')).toHaveAttribute('aria-expanded', 'true');
  const frameworkLink = page.getByRole('link', { name: 'Framework', exact: true });
  await expect(frameworkLink).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(frameworkLink).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(frameworkLink).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#framework$/);
  await expect(page.locator('#menu-toggle')).toHaveAttribute('aria-expanded', 'false');

  const slider = page.getByRole('region', { name: 'Starter perspectives' });
  await slider.press('ArrowRight');
  await expect(page.locator('[data-slider-status]')).toHaveText('2 of 3');
  await slider.press('End');
  await expect(page.locator('[data-slider-status]')).toHaveText('3 of 3');
  await slider.press('Home');
  await expect(page.locator('[data-slider-status]')).toHaveText('1 of 3');

  const firstQuestion = page.locator('.accordion-item summary').first();
  await firstQuestion.press('Enter');
  await expect(page.locator('.accordion-item').first()).toHaveAttribute('open', '');
  await firstQuestion.press('Space');
  await expect(page.locator('.accordion-item').first()).not.toHaveAttribute('open', '');
});

test('moves the slider with Pointer Events', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(baseURL);
  const viewport = page.locator('[data-slider-viewport]');
  await viewport.scrollIntoViewIfNeeded();
  const bounds = await viewport.boundingBox();
  expect(bounds).not.toBeNull();

  const centerY = bounds.y + bounds.height / 2;
  await page.mouse.move(bounds.x + bounds.width * 0.75, centerY);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.25, centerY, { steps: 4 });
  await page.mouse.up();

  await expect(page.locator('[data-slider-status]')).toHaveText('2 of 3');
});

test('keeps dynamic copy as text and honors reduced motion', async ({ page }) => {
  const content = JSON.parse(await readFile(new URL('content.json', starterDirectory), 'utf8'));
  const injectedCopy = '<img src=x onerror=alert(1)>A quoted title';
  content.hero.title = injectedCopy;
  await page.route('**/content.json', (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(content),
  }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseURL);

  await expect(page.locator('#hero-title')).toHaveText(injectedCopy);
  await expect(page.locator('#hero-title img')).toHaveCount(0);
  await expect(page.locator('#content-error')).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');

  await page.locator('.measure-value').first().scrollIntoViewIfNeeded();
  await expect(page.locator('.measure-value').first()).toHaveText('4');
  const slider = page.getByRole('region', { name: 'Starter perspectives' });
  await slider.press('ArrowRight');
  await expect(page.locator('[data-slider-status]')).toHaveText('2 of 3');
  await page.waitForTimeout(1000);
  await expect(page.locator('[data-slider-status]')).toHaveText('2 of 3');
});

test('keeps mobile navigation available when content fails to load', async ({ page }) => {
  await page.route('**/content.json', (route) => route.fulfill({
    status: 503,
    body: 'Unavailable',
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseURL);

  await expect(page.locator('#content-error')).toBeVisible();
  const menuToggle = page.locator('#menu-toggle');
  await menuToggle.press('Enter');
  await expect(menuToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('link', { name: 'Framework', exact: true })).toBeVisible();
});
