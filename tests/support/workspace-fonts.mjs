/**
 * A viewport or text-size change can replace the font faces after the initial
 * fonts.ready promise resolves. Wait for both workspace weights in the new
 * layout before reading font or geometry evidence.
 * @param {import('@playwright/test').Page} page
 */
export async function waitForWorkspaceFonts(page) {
  await page.evaluate(async () => {
    await Promise.all([
      document.fonts.load('400 1rem "IBM Plex Sans"'),
      document.fonts.load('600 1rem "IBM Plex Sans"'),
    ]);
    await document.fonts.ready;
  });
}
