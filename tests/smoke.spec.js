import {test,expect,devices} from '@playwright/test';
import fs from 'node:fs';
const manifest=JSON.parse(fs.readFileSync('data/manifest.json','utf8'));
const count=new Intl.NumberFormat('he-IL').format(manifest.natural.rowCount);
const capture=process.env.DATA_GAMES_SCREENSHOTS;
const shot=(page,name)=>capture?page.screenshot({path:`${capture}/${name}.png`,fullPage:true,animations:'disabled'}):Promise.resolve();
test('real snapshots: search, table, wiki, and persisted dashboard',async ({page})=>{
 const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4173/')&&!r.url().startsWith('blob:'))external.push(r.url());});
 await page.goto('/#places');
 await expect(page.getByText(`${count} יישובים`)).toBeVisible({timeout:20000});
 await page.getByRole('searchbox').fill('ירושלים');
 await expect(page.getByText('יישוב אחד')).toBeVisible();
 await page.getByRole('button',{name:'הצגת טבלה'}).click();
 await expect(page.getByRole('button',{name:'ירושלים'})).toBeVisible();
 await page.getByRole('button',{name:'ירושלים'}).click();
 await expect(page.locator('.leaflet-popup')).toContainText('ירושלים');
 await page.getByRole('button',{name:'שמירת תצוגה בלוח'}).click();
 await page.getByRole('button',{name:/מדע, תרבות ויום/}).click();
 await page.getByRole('link',{name:'צפיות בוויקיפדיה'}).click();
 await expect(page.getByText('30 ימים · 2 ערכים')).toBeVisible();
 await page.getByRole('button',{name:'הצגת טבלה'}).click();
 await expect(page.getByRole('columnheader',{name:'ירושלים'})).toBeVisible();
 if(manifest.wiki.latestCommon==='2026-12-08'){
  const cells=page.getByRole('row').filter({hasText:'08/12/26'}).getByRole('cell');
  await expect(cells.nth(1)).toHaveText('371');
 }
 await page.getByRole('button',{name:'שמירת תצוגה בלוח'}).click();
 await page.getByRole('link',{name:'הלוח שלי'}).click();
 await expect(page.locator('article.compact')).toHaveCount(2);
 await page.reload();
 await expect(page.locator('article.compact')).toHaveCount(2);
 await expect(page.getByRole('img',{name:/גרף צפיות/})).toBeVisible();
 await expect(page.locator('.leaflet-tile-pane')).toBeAttached();
 await page.locator('.leaflet-marker-pane .place-dot').first().waitFor({state:'visible'});
 await page.locator('.leaflet-marker-pane .place-dot').first().click();
 await expect(page.locator('.leaflet-popup')).toContainText('ירושלים');
 await page.locator('.leaflet-popup-close-button').click();
 await shot(page,'data-games-dashboard-desktop');
 expect(errors).toEqual([]);expect(external).toEqual([]);
});

test('Android-size viewport: navigation, range, country and no horizontal page scroll',async ({browser})=>{
 const ctx = await browser.newContext({...devices['Pixel 7'],deviceScaleFactor:1,viewport:{width:390,height:844}});
 const page=await ctx.newPage();
 const noOverflow=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
 const nav=async(name)=>{await page.getByRole('button',{name:'פתיחת תפריט'}).tap();if(name==='צפיות בוויקיפדיה')await page.getByRole('button',{name:/מדע, תרבות ויום/}).tap();await page.getByRole('link',{name,exact:true}).tap();};
 await page.goto('http://127.0.0.1:4173/#places');
 await expect(page.getByText(`${count} יישובים`)).toBeVisible({timeout:16000});
 await page.locator('.map-cluster').last().waitFor({state:'attached'});
 await noOverflow();await shot(page,'data-games-map-v0.1.2-mobile');
 await page.getByRole('combobox',{name:'מדינה'}).selectOption('Japan');
 await expect.poll(()=>page.locator('.caption').innerText()).toMatch(/\d+ יישובים/);
 await expect(page.getByText(`${count} יישובים`)).toHaveCount(0);
 await page.getByRole('button',{name:'שמירת תצוגה בלוח'}).tap();
 await nav('צפיות בוויקיפדיה');
 await expect(page.getByText('30 ימים · 2 ערכים')).toBeVisible();
 await page.getByText('ים המלח',{exact:true}).tap();
 await expect(page.getByRole('checkbox',{name:'הירח',exact:true})).toBeDisabled();
 await expect(page.getByText('30 ימים · 3 ערכים')).toBeVisible();
 const rangeStart=new Date(Date.parse(manifest.wiki.latestCommon)-7*864e5).toISOString().slice(0,10);
 await page.getByLabel('מתאריך').fill(rangeStart);
 await expect(page.getByText('8 ימים · 3 ערכים')).toBeVisible();
 await noOverflow();await page.locator('canvas').waitFor();await page.getByRole('heading',{level:1}).tap();await expect(page.locator('.toast')).toHaveCount(0);await shot(page,'data-games-wiki-mobile');
 await page.setViewportSize({width:320,height:780});await noOverflow();
 await page.getByRole('button',{name:'פרטי המקור'}).tap();
 await expect(page.getByText(/יום חסר אינו אפס/)).toBeVisible();
 await page.getByRole('button',{name:'שמירת תצוגה בלוח'}).tap();
 await nav('הלוח שלי');
 await expect(page.locator('article.compact')).toHaveCount(2);
 await noOverflow();await ctx.close();
});

test('a failed snapshot request can be retried',async({page})=>{
 const failed=route=>route.abort();
 await page.route('**/places-*.parquet',failed);
 await page.goto('/#places');
 await expect(page.getByText('לא הצלחנו לטעון את הנתונים')).toBeVisible({timeout:16000});
 await expect(page.getByRole('button',{name:'שמירת תצוגה בלוח'})).toBeDisabled();
 await page.unroute('**/places-*.parquet',failed);
 await page.getByRole('button',{name:'טעינה מחדש'}).click();
 await expect(page.getByText(`${count} יישובים`)).toBeVisible();
});

test('country boundaries, mouse-wheel zoom, and touch pinch zoom',async({page,browser})=>{
 const map=page.locator('.leaflet-container');
 const border=map.locator('.country-border').first();
 await page.goto('/#places');
 await border.waitFor({state:'attached',timeout:18000});
 await map.locator('.map-cluster').first().waitFor({state:'attached'});
 expect(await map.locator('.country-border').count()).toBeGreaterThan(300);
 expect(await map.locator('.country-border[stroke-dasharray]').count()).toBeGreaterThan(0);
 let before=await border.getAttribute('d');
 await map.hover();for(let i=0;i<4;i++){await page.mouse.wheel(0,-210);await page.waitForTimeout(120);}
 await expect.poll(()=>border.getAttribute('d')).not.toBe(before);

 const context=await browser.newContext({...devices['Pixel 7'],deviceScaleFactor:1,viewport:{width:390,height:844}});
 try{
  const p=await context.newPage();await p.goto('http://127.0.0.1:4173/#places');
  const m=p.locator('.leaflet-container');const point=m.locator('.map-cluster').first();
  await point.waitFor({state:'attached',timeout:18000});
  const edge=m.locator('.country-border').first();await edge.waitFor({state:'attached'});
  const start=await edge.getAttribute('d');
  const {x,y,width,height}=await m.boundingBox();const cx=x+width/2,cy=y+height*.45;
  const cdp=await context.newCDPSession(p);
  const touch=(type,d)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:d?[{x:cx-d,y:cy,id:0},{x:cx+d,y:cy,id:1}]:[]});
  await touch('touchStart',34);for(const d of [47,65,80,102,130])await touch('touchMove',d);await touch('touchEnd',0);
  await expect.poll(()=>edge.getAttribute('d')).not.toBe(start);
  await shot(p,'data-games-map-v0.1.2-mobile-close');
 }finally{await context.close();}
});

test('clusters account for every match and reveal pins when tapped',async ({page})=>{
 await page.goto('/#places');
 const selector=page.locator('.map');
 await selector.locator('.map-cluster').first().waitFor({timeout:18000});
 const clusters=selector.locator('.map-cluster');
 const visibleUniverse=()=>selector.evaluate(m=>Array.from(m.querySelectorAll('.map-cluster')).reduce((sum,e)=>sum+Number(e.textContent),m.querySelectorAll('.place-dot').length));
 await expect.poll(visibleUniverse).toBe(manifest.natural.rowCount);
 await shot(page,'data-games-clusters-v0.1.2-desktop');
 const largest=await clusters.evaluateAll(a=>a.reduce((best,e,i)=>Number(e.textContent)>best.n?{n:Number(e.textContent),i}:best,{n:0,i:0}));
 await clusters.nth(largest.i).click();
 await expect.poll(async()=> Math.max(0,...(await clusters.allTextContents()).map(Number))).toBeLessThan(largest.n);
 await page.getByRole('combobox',{name:'מדינה'}).selectOption('Japan');
 await expect(page.locator('.caption')).not.toHaveText(`${count} יישובים`);
 await expect.poll(visibleUniverse).toBeLessThan(manifest.natural.rowCount);
 await page.getByRole('searchbox').fill('Tokyo');
 await expect(page.locator('.caption')).toHaveText('יישוב אחד');
 await expect(clusters).toHaveCount(0);
 await selector.locator('.place-dot').click();
 await expect(page.locator('.leaflet-popup')).toBeVisible();
});

test('versioned geography exports are optional static assets', async ({page, request}) => {
 const downloads=[];
 page.on('request', r=>{if(new URL(r.url()).pathname.startsWith('/data/')) downloads.push(r.url());});
 await page.goto('/#places');
 await expect(page.getByText(`${count} יישובים`)).toBeVisible({timeout:20000});
 await page.getByRole('button',{name:/^גרסה \d+\.\d+\.\d+$/}).click();
 await expect(page.getByRole('dialog')).toContainText('נוסף קטלוג נתונים');
 await shot(page,'data-games-release');
 expect(downloads).toEqual([]);
 for(const {file} of Object.values(manifest.natural.exports)){
  const response=await request.get(`/data/${file}`);
  expect(response.ok()).toBeTruthy();
  expect(await response.body()).toEqual(fs.readFileSync(`data/${file}`));
 }
});
