import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { chromium } from 'playwright';

const html = readFileSync(new URL('../docs/index.html', import.meta.url));
const server = createServer((q,r) => {r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});r.end(html)});
await new Promise(ok => server.listen(0,'127.0.0.1',ok));
const browser = await chromium.launch();
try {
  for (const width of [1440,390]) {
    const context = await browser.newContext({viewport:{width,height:844},hasTouch:width===390,reducedMotion:'reduce'});
    await context.addInitScript(() => { if(window === window.top) localStorage.setItem('triosteum.profile', '{"name":"Склад","org":"Цех"}'); });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port);
    const shortcut = page.getByRole('button',{name:'Что заказать',exact:true});
    assert.equal(await shortcut.isVisible(),false);
    await page.locator('#envChip').click();
    await page.locator('#ecoGrid').getByRole('button',{name:'Склад и логистика',exact:true}).click();
    await shortcut.click();
    const modal = page.getByRole('dialog',{name:'Что заказать со склада'});
    assert.ok((await modal.boundingBox()).width <= width);
    const copy = modal.getByLabel('Таблица остатков');
    await copy.fill('Артикул\tОстаток\tРасход в день\tСрок поставки, дн.\nА-1\t-10\t2,5\t5');
    await modal.getByRole('button',{name:'Рассчитать закупку'}).click();
    assert.match(await modal.getByRole('alert').innerText(),/Строка 2/);
    await copy.fill('Артикул\tОстаток\tРасход в день\tСрок поставки, дн.\n001\t10\t2,5\t5\n=Артикул\t20\t2,5\t5\nХ-3\t0\t0\t4\nХ-4\t60\t2,5\t5');
    await modal.getByRole('button',{name:'Рассчитать закупку'}).click();
    assert.match(await modal.getByRole('status').innerText(), /К заказу: 2 из 4/);
    const urgent = modal.getByRole('row').filter({hasText:'001'});
    assert.match(await urgent.innerText(), /Срочно/);
    assert.match(await urgent.innerText(), /45/);
    assert.equal(await modal.getByRole('row').filter({hasText:'Х-3'}).count(),0);
    const [download] = await Promise.all([page.waitForEvent('download'),modal.getByRole('button',{name:'Скачать список CSV'}).click()]);
    const csv=readFileSync(await download.path(),'utf8');
    assert.match(csv,/001;Срочно;45/);
    assert.match(csv,/'=Артикул;Заказать;35/);
    await page.keyboard.press('Escape');
    await modal.waitFor({state:'hidden'});
    assert.ok(await shortcut.evaluate(e => document.activeElement===e));
    assert.deepEqual(errors,[]);
    await context.close();
    console.log('Склад:',width,'px · валидация, расчёт на своих остатках, безопасный CSV');
  }
} finally {
  await browser.close();
  await new Promise(ok=>server.close(ok));
}
