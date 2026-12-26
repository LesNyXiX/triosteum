export async function workspaceAction(page, name) {
  await page.locator('#tsMore').click();
  await page.getByRole('menuitem', {name, exact:true}).click();
}
export async function toggleSettings(page) {
  if (await page.locator('#pers').isVisible()) await page.locator('#persClose').click();
  else await workspaceAction(page, 'Настройки');
}
export async function environmentAction(page, environment, name) {
  const row = page.locator('#ecoGrid .eco-card.go').filter({hasText:environment});
  await row.locator('.ts-env-more').click();
  const menu = page.locator('#ctx');
  if (name) await menu.getByRole('menuitem', {name, exact:true}).click();
  else await menu.getByRole('menuitem').filter({hasText:/пример/i}).first().click();
}
export async function boardAction(page, selector, name) {
  const button = page.locator(selector);
  if (await button.isVisible()) { await button.click(); return; }
  await page.locator('#tsMore').click();
  await page.getByRole('menuitem', {name:'Инструменты доски',exact:true}).focus();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('menuitem', {name,exact:true}).click();
}
