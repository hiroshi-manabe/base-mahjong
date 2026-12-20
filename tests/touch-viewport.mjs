// Select the actual game document so layout assertions use its CSS pixels.
// Keep viewport changes and physical input on the outer Playwright page.
export async function touchViewport(page) {
  await page.locator('#play-viewport').waitFor();
  const game = await (await page.locator('#play-viewport').elementHandle()).contentFrame();
  await game.locator('body[data-screen="title"] #foyer button').first().waitFor();
  return game;
}
