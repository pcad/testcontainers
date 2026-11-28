import { expect, test } from '@playwright/test';

test('a saved spell persists after reloading', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('No spells saved yet.')).toBeVisible();

  await page.getByLabel('Spell name').fill('Ember Bolt');
  await page.getByLabel('Damage').fill('12');
  await page.getByLabel('Mana').fill('4');
  await page.getByRole('button', { name: 'Save spell' }).click();
  await expect(page.getByText('Spell saved.')).toBeVisible();

  const spell = page.getByRole('listitem').filter({ hasText: 'Ember Bolt' });
  await expect(spell).toContainText('12 damage · 4 mana');

  await page.reload();
  await expect(spell).toContainText('12 damage · 4 mana');
});
