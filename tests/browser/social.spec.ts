import { test as base, expect, type Page } from '@playwright/test';
import { createGameServer } from '../../server/game';

const test = base.extend<{ localGame: { server: ReturnType<typeof createGameServer>; url: string } }>({
  localGame: async ({}, use) => {
    const server = createGameServer(); const port = await server.listen(0, '127.0.0.1');
    try { await use({ server, url: `http://127.0.0.1:${port}` }); } finally { await server.close(); }
  },
  baseURL: async ({ localGame }, use) => { await use(localGame.url); }
});

async function enter(page: Page, nickname: string) {
  await page.goto('/');
  await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  await page.getByLabel('Como podemos te chamar?').fill(nickname);
  await page.getByRole('button', { name: 'Entrar no brejo' }).click();
  await expect(page.locator('#entry')).toBeHidden();
}

test('emotes, loja, amizade e visita à toca', async ({ browser, localGame }, testInfo) => {
  const contextA = await browser.newContext({ baseURL: localGame.url }), contextB = await browser.newContext({ baseURL: localGame.url });
  const a = await contextA.newPage(), b = await contextB.newPage();
  const errors: string[] = [];
  a.on('pageerror', error => errors.push(error.message)); b.on('pageerror', error => errors.push(error.message));
  await a.setViewportSize({ width: 1280, height: 720 });
  await enter(a, 'Lili'); await enter(b, 'Sapão');
  await expect(a.getByRole('status', { name: 'Você tem 0 moscas' })).toBeVisible();

  await a.getByRole('button', { name: 'Emotes e ações' }).click();
  await expect(a.locator('#emote-menu')).toBeVisible();
  await a.getByRole('button', { name: 'Emote: Sapo' }).click();
  await expect(a.locator('#emote-menu')).toBeHidden();

  await a.getByRole('button', { name: 'Abrir o Mercadinho do Brejo' }).click();
  await expect(a.getByRole('button', { name: 'Comprar Macacão por 40 moscas' })).toBeDisabled();
  await a.screenshot({ path: testInfo.outputPath('mercadinho-1280.png'), animations: 'disabled' });
  await a.getByRole('button', { name: 'Fechar o mercadinho' }).click();

  await a.getByRole('tab', { name: /Na praça/ }).click();
  await a.getByRole('button', { name: 'Adicionar Sapão como amigo' }).click();
  await expect(b.getByText('Lili quer ser seu amigo!')).toBeVisible();
  await b.getByRole('button', { name: 'Aceitar' }).click();
  await a.getByRole('tab', { name: /Amigos/ }).click();
  await expect(a.locator('#friends-list')).toContainText('Sapão');
  await expect(a.locator('#friends-list')).toContainText('Na praça');

  await a.getByRole('button', { name: 'Ir para a minha toca' }).click();
  await expect(a.locator('.location-card h1')).toHaveText('Sua toca');
  await expect(a.locator('canvas')).toHaveAttribute('data-map-id', 'toca:lili');
  await b.getByRole('tab', { name: /Amigos/ }).click();
  await expect(b.locator('#friends-list')).toContainText('Na toca de Lili');
  await b.getByRole('button', { name: 'Ir até Lili' }).click();
  await expect(b.locator('.location-card h1')).toHaveText('Toca de Lili');
  await expect(a.locator('#people-count')).toHaveText('2');
  await a.screenshot({ path: testInfo.outputPath('toca-1280.png'), animations: 'disabled' });
  expect(errors).toEqual([]);
  await contextA.close(); await contextB.close();
});
