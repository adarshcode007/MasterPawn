import { expect, test } from '@playwright/test';

test('plays a move, receives coach feedback, and gets a bot reply', async ({ page }) => {
  await page.goto('/');

  // Wait for Stockfish Web Workers to finish initializing
  await expect(page.getByText('Stockfish Ready')).toBeVisible({ timeout: 15_000 });

  // Click e2 then e4 to play 1. e4
  await page.locator('[data-square="e2"]').click();
  await page.locator('[data-square="e4"]').click();

  // Feedback label should appear after coach evaluates the move
  const feedbackLabel = page.getByTestId('feedback-label');
  await expect(feedbackLabel).toBeVisible({ timeout: 10_000 });
  await expect(feedbackLabel).toHaveText(/(Best|Excellent|Good)/);

  // Bot should reply (at least 2 moves in the move list: e4 and bot's reply)
  await expect(page.getByText('1.')).toBeVisible();
  await expect(page.getByText('Bot thinking…')).toBeHidden({ timeout: 10_000 });

  // Undo button should now be enabled and revert the turn
  const undoBtn = page.getByRole('button', { name: 'Undo' });
  await expect(undoBtn).toBeEnabled();
  await undoBtn.click();
  await expect(page.getByText('No moves yet')).toBeVisible();
});
