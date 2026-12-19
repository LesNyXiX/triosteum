import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// В тестовой странице открываем функции из общей области видимости сборки.
const read = p => fs.readFileSync('src/' + p, 'utf8').replace(/\r\n/g, '\n');
const man = JSON.parse(read('manifest.json'));
const html = read('index.template.html')
  .replace('<!--@@PRE@@-->', () => read('app/core/idb-boot.js'))
  .replace('<!--@@CSS@@-->', () => man.css.map(read).join('\n'))
  .replace('<!--@@JS@@-->', () => man.js.map(read).join('\n') + '\nwindow.probe={langById,serverAdapter,secretSet,Store,el};');
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const url = 'http://127.0.0.1:38761/';
  await page.route('**/*', r => r.request().url() === url ? r.fulfill({ contentType:'text/html; charset=utf-8', body:html }) : r.abort());
  await page.goto(url);
  await page.waitForFunction(() => window.probe);
  const result = await page.evaluate(async () => {
    const {langById,serverAdapter,secretSet,Store,el} = window.probe;
    const run = (id,rows,ins=[rows]) => {
      const kind = langById(id);
      return kind.apply(rows,JSON.parse(kind.tpl),{table(){},log(){},ins});
    };
    const invalid = fn => { try { fn(); return false; } catch(e) { return /Строка/.test(e.message); } };
    const cases = run('defects',[[100,2],[999,20],[0,2],[100,'н/д'],[100,''],[100,-1],[10,12]]
      .map(([a,b]) => ({'Выпуск, шт':a,'Брак, шт':b})));
    const qty = invalid(() => run('pick',[],[[{Артикул:'A',Остаток:10}],[{Артикул:'A',Количество:-5}]]));
    const shifts = invalid(() => run('shifts',[{Линия:1,Количество:100,'Норма, шт/ч':0}]));
    const stock = run('reorder',[{Остаток:50,'Расход в день':10,'Срок поставки, дн.':0}]);
    Store.set('triosteum.projects',{cur:'small',list:[{name:'Малый',id:'small'},{name:'Большой',id:'big'}]});
    Store.set('triosteum.proj.small',{nodes:[]});
    Store.set('triosteum.proj.big',{nodes:[],name:'x'.repeat(6*1024*1024)});
    Store.set('triosteum.ui',{theme:'light'});
    secretSet('TEST','test-only',true);
    let imported, success = false;
    window.fetch = async (path,args) => {
      if(path.endsWith('/import')) imported = JSON.parse(args.body);
      if(path.includes('/spaces/') && !success) throw Error('offline');
      return new Response('{"rev":2}');
    };
    const boot = {user:{id:'u'},org:{id:'o'},spaces:[{id:'p0',name:'А',rev:1,content:{}}]};
    const s = serverAdapter(boot);
    await s.importLocal();
    const key = 'triosteum.proj.p0';
    s.set(key,'{"nodes":[{}]}');
    await s.flush();
    s.set('triosteum.prefTest','1');
    await s.flush();
    const failed = el.saved.textContent;
    const other = serverAdapter({...boot,user:{id:'other'}}).get(key);
    const restored = serverAdapter(boot);
    const recovered = restored.get(key);
    const newer = serverAdapter({...boot,spaces:[{...boot.spaces[0],rev:2,content:{remote:true}}]});
    const copy = newer.keys('triosteum.proj.').find(k => k !== key);
    success = true;
    await s.flush(); await restored.flush(); await newer.flush();
    return {cases:cases.map(r=>r.Качество),qty,shifts,stock:stock[0]['К заказу'],
      count:s.localCount(),ids:imported.spaces.map(x=>x.id),prefs:Object.keys(imported.prefs),
      failed,other,recovered,remote:newer.get(key),copy:newer.get(copy),saved:el.saved.textContent};
  });
  assert.deepEqual(result, {cases:['В норме','Превышение'],qty:true,shifts:true,stock:0,
    count:2,ids:['small','big'],prefs:['ui'],failed:'не сохранено — повторяем',other:'{}',
    recovered:'{"nodes":[{}]}',remote:'{"remote":true}',copy:'{"nodes":[{}]}',saved:'сохранено'});
  console.log('Проверены расчёты, перенос, сбой записи и восстановление черновиков');
} finally { await browser.close(); }
