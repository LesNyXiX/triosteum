import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('triosteum.profile', JSON.stringify({name:'Демо',org:'Цех'}));
    localStorage.setItem('triosteum.tour', JSON.stringify({done:true}));
    localStorage.setItem('triosteum.ui', JSON.stringify({glow:true}));
    localStorage.setItem('triosteum.projects', JSON.stringify({cur:'p1',list:[{id:'p1',name:'Доска',env:'code',t:1}]}));
    localStorage.setItem('triosteum.proj.p1', JSON.stringify({nodes:[],edges:[],notes:[],seq:1,cam:{x:0,y:0,k:1}}));
  });
  await page.goto(new URL('../docs/index.html',import.meta.url).href);
  const glow = page.locator('#glow');
  async function near(x,y,pressed) {
    await page.waitForFunction(({x,y,pressed}) => {
      const el = document.getElementById('glow');
      if (!el.classList.contains('on') || el.classList.contains('press') !== pressed) return false;
      const b = el.getBoundingClientRect();
      return Math.hypot(b.x+b.width/2-x,b.y+b.height/2-y) < 2
        && (pressed ? b.width < 52 : b.width > 62);
    }, {x,y,pressed}, {timeout:3000});
    const b = await glow.boundingBox();
    return b.width;
  }
  await page.locator('#canvas').waitFor();
  await page.waitForFunction(()=>document.elementFromPoint(900,620)?.closest('#canvas'));
  await page.mouse.move(900,620);
  const normal = await near(900,620,false);
  await page.mouse.down();
  assert.ok(await near(900,620,true) < normal, 'свечение сжимается, но не смещается');
  await page.mouse.move(1150,420, {steps:8});
  await near(1150,420,true);
  await page.mouse.up();
  await near(1150,420,false);
  // Проверяем каждое обновление до следующего кадра, чтобы заметить отставание.
  const positions = [[950,600], [1120,440], [780,510]];
  const offsets = await page.evaluate(points => points.map(([x,y]) => {
    document.dispatchEvent(new PointerEvent('pointermove', {pointerType:'mouse',clientX:x,clientY:y}));
    const b = document.getElementById('glow').getBoundingClientRect();
    return Math.hypot(b.x+b.width/2-x,b.y+b.height/2-y);
  }), positions);
  assert.ok(offsets.every(offset => offset < 1), 'центр обновляется сразу при каждом движении: ' + offsets.join(', '));
  console.log('✓ центр свечения совпадает с курсором до нажатия, во время перетаскивания и после отпускания');
} finally { await browser.close(); }
