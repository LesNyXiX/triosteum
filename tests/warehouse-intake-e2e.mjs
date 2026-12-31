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
    const example=modal.getByRole('button',{name:'Попробовать на примере'});
    const clearExample=modal.getByRole('button',{name:'Убрать пример'});
    const demoTable=modal.getByRole('table',{name:'Список закупки'});
    const save=modal.getByRole('button',{name:'Скачать список CSV'});
    const calculate = modal.getByRole('button',{name:'Рассчитать закупку'});
    assert.ok(await example.isVisible(),'можно начать без Excel');
    if(width===390) await example.tap();
    else await example.press('Enter');
    assert.match(await copy.inputValue(),/УП-03 \(упаковка\);60;2,5;5/);
    assert.match(await modal.getByRole('status').innerText(),/Вымышленные данные.*К заказу: 2 из 3/);
    assert.deepEqual(await demoTable.locator('tbody td').allTextContents(),[
      'ТК-01 (ткань)','Срочно','45','ФР-02 (фурнитура)','Заказать','35'
    ]);
    assert.ok(await demoTable.locator('tbody td:nth-child(2)').last().evaluate(cell=>{
      const range=document.createRange();
      range.selectNodeContents(cell);
      return range.getClientRects().length===1;
    }),'статус «Заказать» не разбит посередине слова');
    assert.ok(await save.isHidden(),'пример не выгружается как заказ');
    await calculate.click();
    assert.ok(await save.isHidden());
    const sample=await copy.inputValue();
    for(const key of ['Enter','Space','Control+z','Backspace']){
      await copy.press('Control+End');
      await copy.press(key);
      await calculate.click();
      assert.ok(await save.isHidden(),key+': пример не должен превращаться в заказ');
      assert.match(await modal.getByRole('status').innerText(),/Вымышленные данные.*К заказу: 2 из 3/);
      assert.equal(await copy.inputValue(),sample);
    }
    assert.ok(await modal.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'диалог не выходит за экран');
    await clearExample.click();
    assert.equal(await copy.inputValue(),'');
    assert.ok(await copy.isEditable());
    assert.ok(await copy.evaluate(e=>document.activeElement===e));
    assert.equal(await demoTable.count(),0);
    const own='Артикул;Остаток;Расход в день;Срок поставки, дн.\nМой товар;10;2,5;5';
    await copy.fill(own);
    assert.equal(await demoTable.count(),0);
    assert.ok(await example.isDisabled());
    assert.ok(await clearExample.isHidden());
    assert.equal(await copy.inputValue(),own);
    await copy.fill('');
    assert.ok(await example.isEnabled());

    await copy.fill('Артикул\tОстаток\tРасход в день\tСрок поставки, дн.\nА-1\t-10\t2,5\t5');
    await calculate.click();
    assert.match(await modal.getByRole('alert').innerText(),/Строка 2/);
    await copy.fill('Артикул\tОстаток\tРасход в день\tСрок поставки, дн.\n001\t10\t2,5\t5\n=Артикул\t20\t2,5\t5\nХ-3\t0\t0\t4\nХ-4\t60\t2,5\t5');
    await calculate.click();
    assert.match(await modal.getByRole('status').innerText(), /К заказу: 2 из 4/);
    const urgent = modal.getByRole('row').filter({hasText:'001'});
    assert.match(await urgent.innerText(), /Срочно/);
    assert.match(await urgent.innerText(), /45/);
    assert.equal(await modal.getByRole('row').filter({hasText:'Х-3'}).count(),0);
    const [download] = await Promise.all([page.waitForEvent('download'),modal.getByRole('button',{name:'Скачать список CSV'}).click()]);
    const csv=readFileSync(await download.path(),'utf8');
    assert.match(csv,/001;Срочно;45/);
    assert.match(csv,/'=Артикул;Заказать;35/);
    const alert = modal.getByRole('alert',{includeHidden:true});
    const status = modal.getByRole('status',{includeHidden:true});
    const list = modal.getByRole('table',{name:'Список закупки'});
    const exportButton = modal.getByRole('button',{name:'Скачать список CSV',includeHidden:true});
    const withComment = 'Артикул;Остаток;Расход в день;Срок поставки, дн.;Комментарий';
    await copy.fill([withComment,'A-01;60;2,5;5;"заметка','B-02;0;2,5;5;обычный'].join('\n'));
    await calculate.click();
    assert.match(await alert.textContent(), /Строка 2: .*кавыч/i, await status.textContent());
    assert.equal(await status.textContent(),'');
    assert.equal(await list.count(),0);
    assert.equal(await exportButton.isVisible(),false);
    const commaHeader = 'Артикул,Остаток,Расход в день,"Срок поставки, дн."';
    await copy.fill(commaHeader+'\nA-01,10,2,5,5');
    await calculate.click();
    assert.match(await alert.textContent(),/Строка 2: .*столбц/i);
    assert.equal(await list.count(),0);
    assert.equal(await exportButton.isVisible(),false);
    await copy.fill(commaHeader+'\nA-01,10,"2,5",5');
    await calculate.click();
    assert.deepEqual(await list.locator('tbody td').allTextContents(),['A-01','Срочно','45']);
    await copy.fill([withComment,'A-01;60;2,5;5;"строка с ""цитатой""\nпродолжение"','B-02;0;2,5;5;обычный'].join('\n'));
    await calculate.click();
    assert.deepEqual(await list.locator('tbody td').allTextContents(),['B-02','Срочно','55']);
    await copy.fill('Артикул\tОстаток\tРасход в день\tСрок поставки, дн.\tКомментарий\nB-02\t0\t2,5\t5\t');
    await calculate.click();
    assert.deepEqual(await list.locator('tbody td').allTextContents(),['B-02','Срочно','55']);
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
