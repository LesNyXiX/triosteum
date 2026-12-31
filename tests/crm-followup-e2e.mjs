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
    await page.clock.setFixedTime(new Date(2026, 11, 27, 12));
    await page.goto('http://127.0.0.1:'+server.address().port);
    const shortcut = page.getByRole('button',{name:'Кому пора написать',exact:true});
    assert.equal(await shortcut.isVisible(),false);
    await page.locator('#envChip').click();
    await page.locator('#ecoGrid').getByRole('button',{name:'Продажи и CRM',exact:true}).click();
    await shortcut.click();
    const modal = page.getByRole('dialog',{name:'Кому пора написать'});
    assert.ok((await modal.boundingBox()).width <= width);
    const copy = modal.getByLabel('Таблица сделок');
    const show = modal.getByRole('button',{name:'Показать список'});
    const example=modal.getByRole('button',{name:'Попробовать на примере'});
    await example.click({timeout:2000});
    assert.match(await copy.inputValue(),/^Клиент;Этап;Последний контакт/);
    const demo=modal.getByRole('table',{name:'Кому написать'});
    assert.deepEqual(await demo.locator('tbody tr td:first-child').allTextContents(),['Пример: магазин А']);
    assert.deepEqual(await modal.getByRole('table',{name:'Проверить даты'}).locator('tbody tr td:first-child').allTextContents(),['Пример: магазин В']);
    assert.ok(await example.isDisabled());
    await copy.fill('Моя таблица');
    assert.ok(await example.isDisabled(),'пример не заменяет введённые данные');
    assert.equal(await demo.count(),0,'результат примера скрывается после правки');
    await copy.fill('');
    assert.ok(await example.isEnabled());
    await copy.fill('Клиент;Этап');
    await show.click();
    assert.match(await modal.getByRole('alert').innerText(),/Последний контакт/);
    await copy.fill([
      'Клиент;Этап;Последний контакт',
      'У порога;Лид;13.12.2026',
      'Просрочено;Договор;12.12.2026',
      'Без даты;КП;',
      'Оплачено; оплата ;2026-10-01',
      'Закрыто;Отказ;2026-10-01',
      'С опечаткой;Лид;31.02.2026',
      'Будущий контакт;Лид;2026-12-28',
      'Давняя сделка;Лид;2026-12-01',
    ].join('\n'));
    await show.click();
    const followups=modal.getByRole('table',{name:'Кому написать'});
    const fixes=modal.getByRole('table',{name:'Проверить даты'});
    assert.deepEqual(await followups.getByRole('row').locator('td:first-child').allTextContents(),['Без даты','Давняя сделка','Просрочено']);
    assert.deepEqual(await fixes.getByRole('row').locator('td:first-child').allTextContents(),['С опечаткой','Будущий контакт']);
    assert.match(await followups.innerText(), /Не указан/);
    assert.match(await fixes.innerText(), /Несуществующая дата/);
    const threshold=modal.getByLabel('Дней без контакта');
    await threshold.fill('15');
    assert.equal(await followups.count(),0,'старые результаты исчезают при изменении порога');
    await show.click();
    assert.equal(await followups.getByText('Просрочено',{exact:true}).count(),0);
    await copy.fill('Этап\tПоследний контакт\tКлиент\tМенеджер\nКП\t01.12.2026\t<b>Из Excel</b>\tТест');
    await show.click();
    assert.match(await followups.innerText(), /<b>Из Excel<\/b>/);
    assert.equal(await followups.locator('b').count(),0,'текст клиента не интерпретируется как разметка');
    await copy.fill('Клиент;Этап;Последний контакт\nНет этапа;;12.12.2026');
    await show.click();
    assert.match(await modal.getByRole('alert').innerText(),/Строка 2/);
    assert.equal(await followups.count(),0);
    const alert = modal.getByRole('alert',{includeHidden:true});
    const status = modal.getByRole('status',{includeHidden:true});
    const withComment = 'Клиент;Этап;Последний контакт;Комментарий';
    await copy.fill([withComment,'Свежий;Лид;2026-12-26;"заметка','Давний;Лид;2026-12-01;обычный'].join('\n'));
    await show.click();
    assert.match(await alert.textContent(),/Строка 2: .*кавыч/i, await status.textContent());
    assert.equal(await status.textContent(),'');
    assert.equal(await followups.count(),0);
    assert.equal(await fixes.count(),0);
    await copy.fill('Клиент,Этап,Последний контакт\nДавний,Лид,2026-12-01,лишняя ячейка');
    await show.click();
    assert.match(await alert.textContent(),/Строка 2: .*столбц/i);
    assert.equal(await followups.count(),0);
    await copy.fill('Клиент;Этап;Последний контакт\nБез даты;КП');
    await show.click();
    assert.match(await alert.textContent(),/Строка 2: .*столбц/i);
    assert.equal(await status.textContent(),'');
    await copy.fill([withComment,'Свежий;Лид;2026-12-26;"строка с ""цитатой""\nпродолжение"','Давний;Лид;2026-12-01;обычный'].join('\n'));
    await show.click();
    assert.deepEqual(await followups.locator('tbody td').allTextContents(),['Давний','Лид','26 дн. назад']);
    await copy.fill('Клиент\tЭтап\tПоследний контакт\nБез даты\tКП\t');
    await show.click();
    assert.deepEqual(await followups.locator('tbody td').allTextContents(),['Без даты','КП','Не указан']);
    await page.keyboard.press('Escape');
    await modal.waitFor({state:'hidden'});
    assert.ok(await shortcut.evaluate(e => document.activeElement===e));
    assert.deepEqual(errors,[]);
    await context.close();
    console.log('CRM:',width,'px · порог, открытые сделки и проверка дат');
  }
} finally {
  await browser.close();
  await new Promise(ok=>server.close(ok));
}
