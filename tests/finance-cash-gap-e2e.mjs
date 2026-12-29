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
    const shortcut = page.getByRole('button',{name:'Кассовый разрыв',exact:true});
    assert.equal(await shortcut.isVisible(),false);
    await page.locator('#envChip').click();
    await page.locator('#ecoGrid').getByRole('button',{name:'Финансы и бюджет',exact:true}).click();
    await shortcut.click();
    const modal = page.getByRole('dialog',{name:'Кассовый разрыв'});
    assert.ok((await modal.boundingBox()).width <= width);
    const opening = modal.getByLabel('Остаток на начало, руб.');
    const input = modal.getByLabel('Таблица платежей');
    const calculate = modal.getByRole('button',{name:'Рассчитать остаток'});
    await opening.fill('100,00');
    await input.fill('Дата;Тип;Сумма\n30.02.2027;Платёж;10');
    await calculate.click();
    assert.match(await modal.getByRole('alert').innerText(),/Строка 2.*дат/i);
    await input.fill([
      'Дата\tТип\tСумма',
      '02.01.2027\tПоступление\t30',
      '31.12.2026\tПлатёж\t120',
      '01.01.2027\tПлатёж\t25,50',
      '31.12.2026\tПоступление\t20',
    ].join('\n'));
    await calculate.click();
    const status=modal.getByRole('status');
    assert.match(await status.innerText(),/01\.01\.2027.*25,50/);
    const ledger=modal.getByRole('table',{name:'Остатки по дням'});
    assert.equal(await ledger.locator('tbody tr').count(),3,'движения одного дня объединены');
    assert.match(await ledger.getByRole('row').filter({hasText:'31.12.2026'}).locator('td').last().innerText(),/^0,00/);
    assert.match(await ledger.getByRole('row').filter({hasText:'02.01.2027'}).locator('td').last().innerText(),/^4,50/);
    await opening.fill('130');
    assert.equal(await ledger.count(),0,'старые результаты исчезают при редактировании');
    await calculate.click();
    assert.match(await status.innerText(),/Кассовых разрывов нет/);
    await input.fill('Дата;Тип;Сумма\n2027-01-01;Перевод;25');
    await calculate.click();
    assert.match(await modal.getByRole('alert').innerText(),/Строка 2.*тип/i);
    assert.equal(await ledger.count(),0);
    await opening.fill('0,10');
    await input.fill('Дата;Тип;Сумма\n2027-01-01;Поступление;0,20\n2027-01-01;Платёж;0,30');
    await calculate.click();
    assert.match(await status.innerText(),/Кассовых разрывов нет/);
    assert.match(await ledger.locator('tbody td').last().innerText(),/^0,00/);
    await opening.fill('100,25');
    for (const bad of ['2027-01-01,Платёж,100,50', '2027-01-01,Платёж,100,999', '2027-01-01,Платёж']) {
      await input.fill('Дата,Тип,Сумма\n2026-12-31,Поступление,0\n'+bad);
      await calculate.click();
      assert.match(await modal.getByRole('alert').innerText(),/Строка 3.*столбц/i, bad);
      assert.equal(await ledger.count(),0,'при ошибке нельзя показать частичный расчёт');
    }
    await input.fill('Дата,Тип,Сумма\n2027-01-01,Платёж,"100,50"');
    await calculate.click();
    assert.match(await status.innerText(),/01\.01\.2027.*0,25/);
    await input.fill('Дата\tТип\tСумма\tКомментарий\n2027-01-01\tПлатёж\t100,50\t');
    await calculate.click();
    assert.match(await status.innerText(),/01\.01\.2027.*0,25/,'пустая ячейка последнего столбца Excel допустима');
    await opening.fill('100');
    const header = 'Дата,Тип,Сумма,Комментарий\n';
    const payment = '2027-01-02,Платёж,"200,50",оплата';
    for (const comment of ['"заметка', 'заметка"без открывающей кавычки', '"заметка"лишний текст']) {
      await input.fill(header+'2027-01-01,Поступление,0,'+comment+'\n2027-01-02,Платёж,200,оплата');
      await calculate.click();
      assert.match(await modal.getByRole('alert',{includeHidden:true}).textContent(),/Строка 2: .*кавыч/i,
        comment+'; результат: '+await modal.getByRole('status',{includeHidden:true}).textContent());
      assert.equal(await modal.getByRole('status',{includeHidden:true}).textContent(),'','некорректный CSV не даёт ложного «разрывов нет»');
      assert.equal(await ledger.count(),0,'частичный расчёт не показывается');
    }
    await input.fill(header+'2027-01-01,Поступление,0,"Строка с ""цитатой""\nпродолжение"\n'+payment);
    await calculate.click();
    assert.match(await status.innerText(),/02\.01\.2027.*100,50/);
    assert.equal(await ledger.locator('tbody tr').count(),2,'многострочный комментарий не теряет следующую операцию');
    await page.keyboard.press('Escape');
    await modal.waitFor({state:'hidden'});
    assert.ok(await shortcut.evaluate(e => document.activeElement===e));
    assert.deepEqual(errors,[]);
    await context.close();
    console.log('Финансы:',width,'px · остаток по дням, кассовый разрыв и проверка ввода');
  }
} finally {
  await browser.close();
  await new Promise(ok=>server.close(ok));
}
