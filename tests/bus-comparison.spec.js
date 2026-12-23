import {readFileSync} from 'node:fs';
import {test,expect} from '@playwright/test';
const snapshot=JSON.parse(readFileSync(new URL('../data/derived/bus-comparison.json',import.meta.url)));
const f=new Intl.NumberFormat('he-IL');

test('comparison is in the catalog and shares its index and selected month across both series',async({page})=>{
 await page.setViewportSize({width:1280,height:900});
 await page.goto('./#catalog');
 await expect(page.locator('.catalog-card')).toHaveCount(28);
 await page.locator('.catalog-card a[href="#bus-comparison"]').click();
 await expect(page.locator('h1')).toHaveText('נסיעות אוטובוס שאושרו מול תיקופים');
 await expect(page.locator('.bus-comparison svg[role="img"]')).toHaveCount(1);
 await expect(page.locator('.validation-series')).toBeVisible();
 const moveCount=async s=>(await page.locator(s).getAttribute('d')).match(/M/g).length;
 expect(await moveCount('.planning-series')).toBe(1);expect(await moveCount('.validation-series')).toBe(2);
 const month=page.locator('#bus-comparison-month');
 await expect(month.locator('option')).toHaveCount(36);
 for(const [i,row] of snapshot.rows.entries()){
  await month.selectOption(String(i));
  await expect(page.locator('[data-value=plan]')).toHaveText(f.format(row.p));
  await expect(page.locator('[data-value=validation]')).toHaveText(row.v===null?'נתונים חסרים':f.format(row.v));
  if(i===0){await expect(page.locator('[data-index=plan]')).toContainText('100.0');await expect(page.locator('[data-index=validation]')).toContainText('100.0');}
 }
 const point=await page.locator('.planning-series').evaluate(path=>{const svg=path.closest('svg').getBoundingClientRect(),m=[...path.getAttribute('d').matchAll(/[ML]([0-9.]+) ([0-9.]+)/g)][20];return{x:svg.x+Number(m[1]),y:svg.y+Number(m[2])};});
 await page.mouse.move(point.x,point.y);await expect(month).toHaveValue('20');
 await expect(page.locator('[data-value=validation]')).toHaveText('68,710,813');
 if(process.env.BUS_PREVIEW_DIR) await page.screenshot({path:process.env.BUS_PREVIEW_DIR+'/catalog-bus-comparison-desktop.png',fullPage:true});
});

test('December shows the kept planning count and missing validation count on a narrow screen',async({browser})=>{
 const page=await browser.newPage({viewport:{width:390,height:850},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 await page.goto('http://127.0.0.1:4173/#bus-comparison');await expect(page.locator('.planning-series')).toBeVisible();
 const touch=await page.locator('.planning-series').evaluate(path=>{const svg=path.closest('svg').getBoundingClientRect(),m=[...path.getAttribute('d').matchAll(/[ML]([0-9.]+) ([0-9.]+)/g)][11];return{x:svg.x+Number(m[1]),y:svg.y+Number(m[2])};});
 await page.touchscreen.tap(touch.x,touch.y);await expect(page.locator('#bus-comparison-month')).toHaveValue('11');
 await expect(page.locator('.bus-comp-plot-note')).toContainText('דצמבר 2023');
 await expect(page.locator('[data-value=plan]')).toHaveText('2,374,310');await expect(page.locator('[data-value=validation]')).toHaveText('נתונים חסרים');
 await expect(page.locator('.bus-comp-foot a')).toHaveCount(2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 if(process.env.BUS_PREVIEW_DIR) await page.screenshot({path:process.env.BUS_PREVIEW_DIR+'/catalog-bus-comparison-mobile.png',fullPage:true});
 await page.setViewportSize({width:320,height:850});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
 await page.close();
});
