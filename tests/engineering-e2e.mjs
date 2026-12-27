import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { chromium } from 'playwright';

const html = readFileSync(new URL('../docs/index.html', import.meta.url));
const server = createServer((q, r) => { r.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}); r.end(html); });
await new Promise(ok => server.listen(0,'127.0.0.1',ok));
const browser = await chromium.launch();
const url = 'http://127.0.0.1:' + server.address().port;
try {
  for (const width of [1440,390]) {
    const mobile = width === 390;
    const context = await browser.newContext({viewport:{width,height:844},hasTouch:mobile,reducedMotion:'reduce'});
    await context.addInitScript(() => {
      if(window !== window.top) return;
      localStorage.setItem('triosteum.tour','{"done":true}');
      localStorage.setItem('triosteum.profile','{"name":"Тест","org":"Цех"}');
    });
    const page = await context.newPage(), errors=[];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url);
    await page.locator('#envChip').click();
    const card = page.locator('#ecoGrid .eco-card.go').filter({has:page.getByRole('button',{name:'Склад и логистика',exact:true})});
    assert.ok(await card.getByRole('button',{name:'Пример: Склад и логистика'}).isVisible(), 'пример доступен без меню');
    await page.locator('#tsHub').getByRole('button',{name:/Автоматизация/}).click();
    assert.equal(await page.locator('body').getAttribute('data-mode'),'auto','ярлык ведёт в рабочую автоматизацию');
    await page.locator('#envChip').click();
    await page.locator('#tsHub').getByRole('button',{name:/Инженерия/}).click();
    const create = page.getByRole('button',{name:'Чертёж по размерам',exact:true});
    await create.waitFor({timeout:3000});
    assert.equal(await page.locator('#envName').textContent(),'Инженерия');
    assert.equal(await page.getByRole('button',{name:'Открыть шаблон',exact:true}).count(),0);
    await create.click();
    const dialog = page.getByRole('dialog',{name:'Чертёж пластины'});
    await dialog.waitFor();
    assert.ok((await dialog.boundingBox()).width <= width);
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    assert.equal(await create.evaluate(el=>document.activeElement===el),true);
    await create.click();
    await dialog.getByLabel('Ширина, мм').fill('140');
    await dialog.getByLabel('Высота, мм').fill('80');
    await dialog.getByLabel('Диаметр отверстий, мм').fill('14');
    await dialog.getByLabel('Отступ от краёв, мм').fill('3');
    await dialog.getByRole('button',{name:'Создать чертёж'}).click();
    assert.match(await dialog.getByRole('alert').innerText(),/отступ/i);
    await dialog.getByLabel('Отступ от краёв, мм').fill('12');
    await dialog.getByRole('button',{name:'Создать чертёж'}).click();
    await page.locator('#veArt').waitFor();
    const view=page.locator('#veView');
    assert.ok((await view.boundingBox()).width > 180,'холст виден, инспектор не занимает экран');
    if(mobile){
      const layers=page.getByRole('button',{name:'Слои и свойства',exact:true});
      await layers.click();
      assert.ok(await page.locator('#veLayers').isVisible());
      await layers.click();
      assert.equal(await page.locator('#veLayers').isVisible(),false);
    }
    assert.equal(await page.locator('#veArt > g > ellipse').count(),4,'четыре отверстия');
    assert.match(await page.locator('#veArt').textContent(),/140 мм/);
    const title = page.locator('#veArt text').filter({hasText:'140 мм'});
    const originalFontSize = Number(await title.getAttribute('font-size'));
    const layer = page.locator('#veLayers .ie-layer').filter({hasText:'Размер по горизонтали'});
    if(mobile) await page.getByRole('button',{name:'Слои и свойства',exact:true}).click();
    await layer.click();
    const labelWidth = page.locator('#veProps input[aria-label="Ш"]');
    await labelWidth.fill('85');
    await labelWidth.blur();
    await page.waitForFunction(original => [...document.querySelectorAll('#veArt text')].some(el =>
      el.textContent === '140 мм' && Number(el.getAttribute('font-size')) !== original), originalFontSize);
    const resizedFontSize = Number(await title.getAttribute('font-size'));
    assert.ok(Number.isFinite(resizedFontSize) && resizedFontSize > originalFontSize,
      'увеличение ширины даёт конечный кегль, получено: '+resizedFontSize);
    if(mobile) await page.getByRole('button',{name:'Слои и свойства',exact:true}).click();
    const [download] = await Promise.all([page.waitForEvent('download'),page.locator('#topRun').click()]);
    assert.match(download.suggestedFilename(),/\.svg$/i);
    const svg = readFileSync(await download.path(),'utf8');
    assert.match(svg,/140 мм/);
    assert.doesNotMatch(svg, /(?:Infinity|NaN)/, 'SVG содержит только конечные размеры');
    await page.reload();
    await page.locator('#veArt').waitFor();
    assert.equal(await page.locator('#veArt > g > ellipse').count(),4,'чертёж сохранён после перезагрузки');
    assert.equal(Number(await title.getAttribute('font-size')),resizedFontSize,'кегль сохранён после перезагрузки');
    assert.deepEqual(errors,[]);
    if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/engineering-'+width+'.png'});
    if(mobile){
      await page.locator('#envChip').click();
      await page.getByRole('button',{name:'Пример: Фоторедактор',exact:true}).click();
      const photo=page.locator('#ieView');
      await photo.waitFor();
      assert.ok((await photo.boundingBox()).width > 180,'фото видно на узком экране');
      const layers=page.getByRole('button',{name:'Слои',exact:true});
      await layers.click();
      assert.ok(await page.locator('#ieLayers').isVisible());
      await layers.click();
      assert.equal(await page.locator('#ieLayers').isVisible(),false);
    }
    await context.close();
    console.log('Инженерия:',width,'px · валидация, SVG и сохранение');
  }
} finally {
  await browser.close();
  await new Promise(ok => server.close(ok));
}
