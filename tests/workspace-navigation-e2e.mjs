// Проверка путей через новую шапку. SHOTS и BEFORE_HTML включают снимки для сравнения.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const html = await readFile(new URL('../docs/index.html', import.meta.url));
const output = process.env.SHOTS;
const before = process.env.BEFORE_HTML;
if (output) await mkdir(output, { recursive: true });

// Use a stable origin across reloads: browser storage on file:// is not defined.
const server = createServer((_, response) => {
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  response.end(html);
});
await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});
const application = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  for (const width of [1440, 390]) {
    const narrow = width < 500;
    if (before && output) await visit(pathToFileURL(before).href, 'before', width, narrow);
    await visit(application, 'after', width, narrow);
  }
} finally {
  try { await browser?.close(); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

async function visit(url, version, width, narrow) {
  const context = await browser.newContext({
    viewport: { width, height: narrow ? 844 : 900 },
    hasTouch: narrow,
    reducedMotion: 'reduce'
  });
  const errors = [];
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(narrow => {
    if (window !== window.top || localStorage.getItem('triosteum.projects')) return;
    const project = { id: 'p1', name: 'Подготовка отчёта', t: 1, env: 'code' };
    const nodes = [
      { id: 'n1', name: 'Загрузить данные', lang: 'python', x: 65, y: 145, codes: {}, desc: '' },
      { id: 'n2', name: 'Проверить строки', lang: 'python', x: 385, y: 145, codes: {}, desc: '' },
      { id: 'n3', name: 'Собрать отчёт', lang: 'python', x: 710, y: 145, codes: {}, desc: '' }
    ];
    localStorage.setItem('triosteum.projects', JSON.stringify({ cur: 'p1', list: [project] }));
    localStorage.setItem('triosteum.proj.p1', JSON.stringify({
      nodes, edges: [{ id: 'e1', from: 'n1', to: 'n2' }, { id: 'e2', from: 'n2', to: 'n3' }],
      notes: [], cam: { x: 0, y: 0, k: narrow ? .36 : 1 }, seq: 4
    }));
    localStorage.setItem('triosteum.ui', JSON.stringify({ anim: false, glow: false }));
    localStorage.setItem('triosteum.profile', JSON.stringify({ name: 'Демо', org: 'Проект' }));
    localStorage.setItem('triosteum.tour', JSON.stringify({ done: true }));
  }, narrow);

  const changed = version === 'after';
  await page.goto(url);
  await page.locator('#canvas .node').first().waitFor();
  if (changed) {
    await page.locator('.ts-space-nav #envChip').waitFor();
    await page.locator('.ts-space-nav #projBtn').waitFor();
    await page.locator('.ts-screen-bar #topRun').waitFor();
    assert.equal(await page.locator('#screenName').textContent(), 'Редактор процесса');
    await insideViewport(page, ['#envChip', '#projBtn', '#cmdBtn', '#topRun', '#tsMore']);
    assert.equal(await page.locator('#canvas .edge-start').count(), 2);
  }
  await screenshot(page, 'board');
  if (changed) {
    const create = page.locator('#tsCreate');
    const addMenu = page.locator('#addMenu');
    if (narrow) await create.tap();
    else await create.click();
    assert.ok(await addMenu.isVisible(), 'верхний плюс оставляет меню добавления открытым');
    assert.equal(await create.getAttribute('aria-expanded'), 'true');
    await page.keyboard.press('Escape');
    assert.equal(await create.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'tsCreate');

    await create.press('Enter');
    await addMenu.waitFor({ state: 'visible' });
    await page.locator('#screenName').click();
    assert.equal(await addMenu.isVisible(), false, 'клик вне меню закрывает его');

    const node = page.locator('#canvas .node').first();
    await node.click();
    assert.ok(await node.evaluate(el => el.classList.contains('sel')), 'на доске выделен блок');
    const before = await node.getAttribute('style');
    if (narrow) await page.locator('#tsNavToggle').click();
    await page.locator('#tsCatalog').focus();
    await page.keyboard.press('ArrowRight');
    const after = await node.getAttribute('style');
    await page.keyboard.press('Delete');
    const count = await page.locator('#canvas .node').count();
    await page.keyboard.press('Enter');
    const editorOpen = await page.locator('#editor').isVisible();
    await page.locator('#eco').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#eco').waitFor({state:'hidden'});
    assert.deepEqual([after,count,editorOpen],[before,3,false],
      width + ' px: стрелка, Delete и Enter в сайдбаре не должны изменить доску или открыть редактор');
    await page.locator('#envChip').press('Enter');
    await page.locator('#eco .eco-open:focus').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'envChip');

    await page.locator('#projBtn').press('Enter');
    await page.locator('#ctx .ctx-i:focus').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'projBtn');

    await page.keyboard.press('Control+k');
    await page.locator('#cmdQ:focus').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'projBtn');

    if (!narrow) {
      await page.locator('#canvas .node').first().dblclick();
      await page.locator('#editor').waitFor();
      assert.equal(await page.locator('#topRun').textContent(), 'Запустить код');
      await page.locator('#backBtn').click();
    }
  }

  if (changed) {
    await page.locator('#projBtn').click();
    await page.getByRole('menuitem', {name:'Закрепить в боковой панели'}).click();
    const pinned = page.locator('#tsProjects').filter({ hasText: /ЗакрепленоПодготовка отчёта/ });
    const readPins = () => page.evaluate(() => JSON.parse(localStorage.getItem('triosteum.sidebarPinned')));
    assert.deepEqual(await readPins(), ['p1'], 'закрепление записано до перезагрузки');
    assert.equal(await pinned.count(), 1, 'закрепление появилось в боковой панели');
    await page.reload();
    await pinned.waitFor({ state: 'attached', timeout: 5000 });
    assert.deepEqual(await readPins(), ['p1'], 'закрепление осталось в хранилище после перезагрузки');
    await page.locator('#envChip').press('Enter');
    assert.equal(await page.locator('#tsHub > button').count(), 6);
    assert.equal(await page.locator('.ts-catalog-group').count(), 4);
    await screenshot(page, 'catalog');
    await page.getByRole('button',{name:'Действия среды «Офис»'}).press('Enter');
    await page.getByRole('menuitem',{name:'Пример офиса'}).press('Enter');
  } else {
    await page.locator('#ecoBtn').press('Enter');
    const example = page.locator('#ecoGrid').getByRole('button', { name: 'Пример офиса' });
    if (narrow) await example.tap();
    else await example.click();
  }
  await page.locator('#desk').waitFor();
  assert.equal(await page.locator('#envName').textContent(), 'Офис');
  await screenshot(page, 'office');

  const document = page.locator('.fcard').filter({ hasText: 'Договор поставки (шаблон)' });
  await document.press('Enter');
  await page.locator('.de-scroll').waitFor();
  assert.equal(await page.locator('#topRun').textContent(), 'Предпросмотр');
  await screenshot(page, 'document');
  if (changed) {
    await insideViewport(page, ['#envChip', '#projBtn', '#topRun', '#ofAiBtn', '.otab.on']);
    if (narrow) await page.locator('#tsNavToggle').click();
    const text = 'Проверка немедленного сохранения '+width;
    await page.evaluate(text => {
      const paper = window.document.querySelector('#dePaper');
      paper.textContent = text;
      paper.dispatchEvent(new Event('input',{bubbles:true}));
      window.document.querySelector('#tsSidebar [data-action="bLib"]').click();
    },text);
    await page.locator('#lib').waitFor({timeout:3000});
    await page.locator('#libClose').click();
    await page.locator('#otabs .otab[data-tab]:not(.fixed)').filter({hasText:'Договор поставки'}).first().click();
    assert.equal(await page.locator('#dePaper').innerText(),text,'клик в сайдбаре до таймера сохраняет последние правки');

    await page.keyboard.press('Control+r');
    assert.equal(await page.locator('#topRun').textContent(), 'Вернуться к правке');
    await page.locator('#otabs [data-tab="auto"]').press('Enter');
    await page.locator('#canvas').waitFor();
    assert.equal(await page.locator('#topRun').textContent(), 'Запустить');
    await page.locator('#projBtn').press('Enter');
    await page.locator('#ctx').getByRole('menuitem', { name: 'Подготовка отчёта' }).press('Enter');
    await page.locator('#otabs').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#projName').textContent(), 'Подготовка отчёта');
  }
  assert.deepEqual(errors, [], width + ' px · ' + version);
  await context.close();
  console.log(version + ' · ' + width + ' px · доска, Офис, документ');

  async function screenshot(page, screen) {
    if (!output) return;
    await page.locator('#toast').waitFor({ state: 'hidden' });
    await page.screenshot({ path: join(output, version + '-' + screen + '-' + width + '.png') });
  }
}

async function insideViewport(page, controls) {
  for (const control of controls) {
    const box = await page.locator(control).boundingBox();
    assert.ok(box && box.x >= -1 && box.x + box.width <= page.viewportSize().width + 1, control + ' должен быть видим');
  }
}
