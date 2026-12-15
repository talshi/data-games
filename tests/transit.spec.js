import {test,expect,devices} from '@playwright/test';
import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync('data/israel/transit.json','utf8'));
const count=new Intl.NumberFormat('he-IL').format(data.rows.length);
const capture=process.env.TRANSIT_SCREENSHOTS;
const shot=(page,name)=>capture?page.screenshot({path:`${capture}/${name}.png`,fullPage:true,animations:'disabled'}):Promise.resolve();

function transit(page){
 const map=page.getByRole('region',{name:'מפת תחנות תחבורה ציבורית'});
 const search=page.getByRole('searchbox',{name:'חיפוש ביישוב'});
 const mode=page.getByRole('combobox',{name:'סוג תחבורה'});
 const matches=page.locator('.transit-count');
 const table=page.getByRole('button',{name:'טבלה',exact:true});
 const mapTab=page.getByRole('button',{name:'מפה',exact:true});
 const save=page.getByRole('button',{name:'שמירת תצוגה בלוח'});
 const plotted=()=>map.evaluate(m=>Array.from(m.querySelectorAll('.map-cluster')).reduce((sum,e)=>sum+Number(e.textContent.replaceAll(',','')),m.querySelectorAll('.transit-dot').length));
 return {map,search,mode,matches,table,mapTab,save,plotted};
}

test('full snapshot clusters, provenance, contribution to catalog, and no external browser traffic',async({page})=>{
 const errors=[],external=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('request',req=>{if(!req.url().startsWith('http://127.0.0.1:4173/'))external.push(req.url());});
 await page.goto('/');
 await page.getByRole('link',{name:'פתיחת תחנות תחבורה ציבורית'}).click();
 const t=transit(page);
 await expect(t.matches).toHaveText(`${count} רשומות`);
 await expect(t.map.locator('.map-cluster').first()).toBeVisible();
 await expect.poll(t.plotted).toBe(data.rows.length);
 await shot(page,'transit-overview');
 const largest=await t.map.locator('.map-cluster').evaluateAll(a=>a.reduce((best,e,i)=>Number(e.textContent.replaceAll(',',''))>best.n?{n:Number(e.textContent.replaceAll(',','')),i}:best,{n:0,i:0}));
 await t.map.locator('.map-cluster').nth(largest.i).click();
 await expect.poll(async()=>Math.max(0,...(await t.map.locator('.map-cluster').allTextContents()).map(text=>Number(text.replaceAll(',',''))))).toBeLessThan(largest.n);
 await page.getByRole('button',{name:'פרטי המקור'}).click();
 await expect(page.getByRole('link',{name:'תנאי שימוש'})).toBeVisible();
 await expect(page.getByText('מיקומי תחנות לפי המאגר, בלי קווים, לוחות זמנים או מידע בזמן אמת.')).toBeVisible();
 expect(errors).toEqual([]);expect(external).toEqual([]);
});

test('mobile matching rows, empty filters, map popups, and independent board persistence',async({browser})=>{
 const ctx=await browser.newContext({...devices['Pixel 7'],deviceScaleFactor:1,viewport:{width:390,height:844}});
 try{
  const page=await ctx.newPage();
  const t=transit(page);
  const fit=()=>expect(page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).resolves.toBe(true);
  await page.goto('http://127.0.0.1:4173/#transit');
  await t.search.fill('אבו גוש');await t.mode.selectOption('מפעילי אוטובוסים');
  await expect(t.matches).toHaveText('29 רשומות');
  await expect.poll(t.plotted).toBe(29);
  await page.getByRole('heading',{level:1}).tap();
  await fit();await shot(page,'transit-map-mobile');
  await t.table.tap();
  await expect(t.matches).toHaveText('29 רשומות');
  await expect(page.locator('tbody tr')).toHaveCount(15);
  await page.getByRole('heading',{level:1}).tap();
  await fit();await shot(page,'transit-table-mobile');
  await page.getByRole('button',{name:'העמוד הבא'}).tap();
  await expect(page.locator('tbody tr')).toHaveCount(14);
  await t.save.tap();
  await t.mode.selectOption('רכבת');
  await expect(page.getByText('אין תוצאות',{exact:true})).toBeVisible();
  await expect(t.save).toBeDisabled();
  await t.search.fill('חיפה');await t.mode.selectOption('רכבל');
  await t.mapTab.tap();
  await expect(t.matches).toHaveText('15 רשומות');
  await expect.poll(t.plotted).toBe(15);
  const clusters=t.map.locator('.map-cluster');
  for(let i=0;i<6&&!(await t.map.locator('.transit-dot').count());i++)await clusters.first().tap();
  await t.map.locator('.transit-dot').first().tap({timeout:5000});
  await expect(t.map.locator('.leaflet-popup')).toContainText('רכבל');
  await t.save.tap();
  await page.setViewportSize({width:320,height:780});await fit();
  await page.getByRole('button',{name:'פתיחת תפריט'}).tap();
  await page.getByRole('link',{name:'הלוח שלי',exact:true}).tap();
  await page.reload();
  await expect(page.locator('article.compact')).toHaveCount(2);
  const [tableCard,mapCard]=await page.locator('article.compact').all();
  await expect(tableCard.locator('.filter-summary')).toHaveText('אבו גוש · מפעילי אוטובוסים');
  await expect(tableCard.locator('tbody tr')).toHaveCount(15);
  await expect(mapCard.locator('.filter-summary')).toHaveText('חיפה · רכבל');
  await expect(mapCard.locator('.transit-map')).toBeVisible();
  await fit();
 }finally{await ctx.close();}
});

for(const form of ['desktop','phone'])test(`country lines stay above land and below stops when zooming on ${form}`,async({browser})=>{
 const context=await browser.newContext(form==='phone'
  ? {...devices['Pixel 7'],deviceScaleFactor:1,viewport:{width:390,height:844}}
  : {viewport:{width:1270,height:860}});
 try{
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:4173/#transit');
  const {map,plotted}=transit(page);
  const borders=map.locator('.leaflet-transit-borders-pane');
  const land=map.locator('.leaflet-transit-basemap-pane');
  const borderCanvas=borders.locator('canvas');
  const detail=map.locator('.leaflet-transit-basemap-pane canvas');
  const zoomIn=map.getByRole('button',{name:'התקרבות',exact:true});
  const zoomOut=map.getByRole('button',{name:'התרחקות',exact:true});
  const click=button=>form==='phone'?button.tap():button.click();
  await expect(borderCanvas).toBeVisible();
  await expect(detail).toBeVisible();
  await expect.poll(plotted).toBe(data.rows.length);
  await expect(borders).toHaveCSS('pointer-events','none');
  await expect(borders).toHaveCSS('z-index','220');
  await expect(land).toHaveCSS('z-index','210');
  await expect(map.locator('.leaflet-marker-pane')).toHaveCSS('z-index','600');
  if(capture)await map.screenshot({path:`${capture}/transit-borders-${form}-overview.png`,animations:'disabled'});
  // Leaflet starts each button zoom on the next animation frame.
  const zooming=map.locator('.leaflet-map-pane.leaflet-zoom-anim');
  for(let step=0;step<6&&await detail.isVisible();step++){
   await click(zoomIn);
   await expect(zooming).toHaveCount(1);
   await expect(zooming).toHaveCount(0);
  }
  await expect(detail).toBeHidden();
  await expect(borderCanvas).toBeVisible();
  await expect(map.locator('.map-cluster').first()).toBeVisible();
  if(capture)await map.screenshot({path:`${capture}/transit-borders-${form}-close.png`,animations:'disabled'});
  await click(zoomOut);
  await expect(detail).toBeVisible();
  await expect(borderCanvas).toBeVisible();
 }finally{await context.close();}
});

test('failed country boundaries keep the background and stops usable',async({page})=>{
 await page.route('**/borders-*.geojson',route=>route.abort());
 await page.goto('/#transit');
 const {map,search,mode,matches}=transit(page);
 await expect(map.getByText('גבולות המדינות לא נטענו')).toBeVisible();
 await expect(map.locator('.leaflet-transit-basemap-pane canvas')).toBeVisible();
 await expect(map.locator('.leaflet-transit-borders-pane canvas')).toHaveCount(0);
 await expect(map.locator('.map-cluster').first()).toBeVisible();
 await search.fill('חיפה');await mode.selectOption('רכבל');
 await expect(matches).toHaveText('15 רשומות');
 const clusters=map.locator('.map-cluster');
 for(let i=0;i<6&&!(await map.locator('.transit-dot').count());i++)await clusters.first().click();
 await map.locator('.transit-dot').first().click();
 await expect(map.locator('.leaflet-popup')).toContainText('רכבל');
});

test('snapshot can be retried without allowing an empty save',async({page})=>{
 const failed=route=>route.abort();
 await page.route('**/transit-*.json',failed);
 await page.goto('/#transit');
 await expect(page.getByText('לא הצלחנו לטעון את הנתונים')).toBeVisible();
 await expect(transit(page).save).toBeDisabled();
 await page.unroute('**/transit-*.json',failed);
 await page.getByRole('button',{name:'טעינה מחדש'}).click();
 await expect(transit(page).matches).toHaveText(`${count} רשומות`);
});
