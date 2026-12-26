import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  await page.addInitScript(() => {
    localStorage.setItem('triosteum.profile', JSON.stringify({name:'Демо',org:'Цех'}));
    localStorage.setItem('triosteum.tour', JSON.stringify({done:true}));
    localStorage.setItem('triosteum.ui', JSON.stringify({glow:true}));
  });
  await page.goto(new URL('../docs/index.html',import.meta.url).href);
  const glow = page.locator('#glow');
  async function near(x,y,pressed) {
    await page.waitForTimeout(500);
    const b = await glow.boundingBox();
    assert.equal(await glow.evaluate(el=>el.classList.contains('press')), pressed);
    assert.ok(Math.hypot(b.x+b.width/2-x,b.y+b.height/2-y)<2, 'центр свечения должен оставаться под курсором (pressed='+pressed+')');
    return b.width;
  }
  await page.mouse.move(900,620);
  const normal = await near(900,620,false);
  await page.mouse.down();
  assert.ok(await near(900,620,true) < normal, 'свечение сжимается, но не смещается');
  await page.mouse.move(1150,420, {steps:8});
  await near(1150,420,true);
  await page.mouse.up();
  await near(1150,420,false);
  console.log('✓ центр свечения совпадает с курсором до нажатия, во время перетаскивания и после отпускания');
} finally { await browser.close(); }
