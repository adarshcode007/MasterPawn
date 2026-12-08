import { expect, test } from '@playwright/test';

test('plays a move, receives coach feedback, and gets a bot reply', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  await expect(page.getByText('Stockfish Ready')).toBeVisible({ timeout: 15_000 });

  // Click visible e2, verify legal move dots appear on e3 and e4, then click e4 to play 1. e4
  await page.locator('[data-square="e2"]:visible').click();
  await expect(page.getByTestId('legal-dot-e3').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByTestId('legal-dot-e4').filter({ visible: true }).first()).toBeVisible();
  await page.locator('[data-square="e4"]:visible').click();

  const feedbackLabel = page.getByTestId('feedback-label').filter({ visible: true }).first();
  await expect(feedbackLabel).toBeVisible({ timeout: 10_000 });
  await expect(feedbackLabel).toHaveText(/(Best|Excellent|Good)/);

  // Bot should reply
  await expect(page.getByText('1.').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('thinking…').filter({ visible: true })).toHaveCount(0, {
    timeout: 10_000,
  });

  // Undo button should revert the turn
  const undoBtn = page.getByRole('button', { name: 'Undo' }).filter({ visible: true }).first();
  await expect(undoBtn).toBeEnabled();
  await undoBtn.click();
  await expect(page.getByText('No moves yet').filter({ visible: true }).first()).toBeVisible();

  // Drag-and-drop d2 -> d4 should also work on desktop
  const d2Box = await page.locator('[data-square="d2"]:visible').boundingBox();
  const d4Box = await page.locator('[data-square="d4"]:visible').boundingBox();
  expect(d2Box).not.toBeNull();
  expect(d4Box).not.toBeNull();
  if (d2Box && d4Box) {
    await page.mouse.move(d2Box.x + d2Box.width / 2, d2Box.y + d2Box.height / 2);
    await page.mouse.down();
    await page.mouse.move(d4Box.x + d4Box.width / 2, d4Box.y + d4Box.height / 2, { steps: 10 });
    await page.mouse.up();
  }
  await expect(page.getByText('d4').filter({ visible: true }).first()).toBeVisible({ timeout: 5_000 });
});

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 740, isDesktop: false },
  { name: 'mobile-390', width: 390, height: 844, isDesktop: false },
  { name: 'tablet-768', width: 768, height: 1024, isDesktop: false },
  { name: 'tablet-1024', width: 1024, height: 768, isDesktop: false },
  { name: 'desktop-1440', width: 1440, height: 900, isDesktop: true },
] as const;

for (const vp of VIEWPORTS) {
  test(`layout fits cleanly without overflow at ${vp.name} (${vp.width}x${vp.height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/');

    // Wait for board to be visible
    const board = page.locator('[data-square="e1"]:visible').first();
    await expect(board).toBeVisible();

    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }));

    // No horizontal scroll at any width
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);

    // Board bounding box must not be cut off horizontally or vertically
    const boardContainer = page.getByTestId('chess-board').filter({ visible: true }).first();
    const box = await boardContainer.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
    }

    if (vp.isDesktop) {
      // Page itself must not scroll on desktop
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight);

      // Moves and Coach Feedback must both be visible without scrolling
      await expect(page.getByText('Moves', { exact: true }).filter({ visible: true })).toBeVisible();
      await expect(
        page.getByText('Coach Feedback', { exact: true }).filter({ visible: true }),
      ).toBeVisible();
    }
  });
}
