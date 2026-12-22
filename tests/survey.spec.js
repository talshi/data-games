import {test,expect} from '@playwright/test';
const capture=process.env.SURVEY_SCREENSHOTS;
const shot=(page,name)=>capture?page.screenshot({path:`${capture}/${name}.png`,animations:'disabled',fullPage:true}):Promise.resolve();
for(const mobile of [false,true])test(`Explore and retain electricity, ${mobile?'mobile':'desktop'}`,async({page})=>{
 const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4173/'))external.push(r.url());});
 await page.setViewportSize(mobile?{width:320,height:780}:{width:1280,height:850});
 await page.goto('/#catalog');
 await page.getByRole('link',{name:'פתיחת ייצור חשמל לפי מקור'}).click();
 await expect(page.getByRole('img',{name:/גרף: ייצור חשמל/})).toBeVisible();
 await shot(page,`electricity-${mobile?'mobile':'desktop'}`);
 await page.getByLabel('מדינה או כלכלה').selectOption('ISR');
 await page.getByRole('button',{name:'טבלה',exact:true}).click();
 let row=page.getByRole('row').nth(1);await expect(row).toContainText('2025');await expect(row).toContainText('16.175');
 await page.getByLabel('מדינה או כלכלה').selectOption('GBR');
 await expect(row).not.toContainText('16.175');
 await page.getByRole('button',{name:'שמירת תצוגה בלוח'}).click();
 await page.goto('/#board');
 await expect(page.locator('article.compact')).toHaveCount(1);
 await expect(page.locator(".filter-summary").filter({hasText:"הממלכה המאוחדת"})).toBeVisible();
 await expect(page.getByRole('columnheader',{name:'שמש'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(mobile?320:1280);
 expect(errors).toEqual([]);expect(external).toEqual([]);
});
test('USGS map markers, filters, and table show the same results',async({page})=>{
 await page.goto('/#earthquakes');await expect(page.locator('.leaflet-interactive')).toHaveCount(114);
 await expect(page.getByText('114 אירועים')).toBeVisible();await shot(page,'earthquakes-desktop');
 await page.setViewportSize({width:390,height:840});await shot(page,'earthquakes-mobile');
 await page.getByLabel('מגניטודה מזערית').selectOption('5');
 await expect.poll(()=>page.locator('.leaflet-interactive').count()).toBeLessThan(114);
 await page.getByRole('button',{name:'טבלה',exact:true}).click();
 await expect(page.getByRole('columnheader',{name:'מגניטודה'})).toBeVisible();
 await expect(page.getByRole('cell').nth(1)).toHaveText(/^[567]/);
});
test('population and NOAA show publication units and accessible source notes',async({page})=>{
 await page.goto('/#country-population');await page.getByRole('button',{name:'טבלה',exact:true}).click();
 await expect(page.getByRole('row').nth(1)).toContainText('2025');
 await page.getByRole('button',{name:'פרטי המקור'}).click();
 await expect(page.getByText(/SP.POP.TOTL/)).toBeVisible();
 await page.goto('/#mauna-loa-co2');await page.getByRole('button',{name:'טבלה',exact:true}).click();
 await expect(page.getByRole('row').nth(1)).toContainText('2026-11');
 await expect(page.getByRole('columnheader',{name:'בניכוי עונתיות'})).toBeVisible();
});
test('CBS validations retain original 12-month by six-year table',async({page})=>{
 await page.setViewportSize({width:320,height:780});await page.goto('/#bus-validations');
 await expect(page.getByRole('row')).toHaveCount(13);await expect(page.getByRole('columnheader',{name:'2020'})).toBeVisible();
 await expect(page.getByText('71.700055',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await shot(page,'validations-mobile');
});

test('mobile navigation keeps pinned entries and one topic expanded',async({page})=>{
 await page.setViewportSize({width:320,height:670});await page.goto('/#catalog');
 await page.getByRole('button',{name:'פתיחת תפריט'}).click();
 const nav=page.getByRole('navigation');
 await expect(nav.getByRole('link',{name:'קטלוג נתונים'})).toBeVisible();await expect(nav.getByRole('link',{name:'הלוח שלי'})).toBeVisible();
 await expect(nav.locator('.nav-topic')).toHaveCount(5);
 const sourceIds=await nav.locator('.nav-topic-items a').evaluateAll(as=>as.map(a=>a.getAttribute('href')));
 expect(sourceIds).toHaveLength(16);expect(new Set(sourceIds).size).toBe(16);
 const env=nav.getByRole('button',{name:/סביבה ואנרגיה/}),transport=nav.getByRole('button',{name:/תחבורה ובטיחות/});
 await expect(env).toHaveText(/6$/);await expect(transport).toHaveText(/3$/);
 await env.click();await expect(env).toHaveAttribute('aria-expanded','true');await shot(page,'topics-mobile');
 await transport.click();await expect(env).toHaveAttribute('aria-expanded','false');
 await expect(transport).toHaveAttribute('aria-expanded','true');
 await nav.getByRole('link',{name:'תיקופי אוטובוסים',exact:true}).click();
 await expect(page).toHaveURL(/#bus-validations$/);
 await expect(nav).not.toBeVisible();
 await page.getByRole('button',{name:'פתיחת תפריט'}).click();
 await expect(nav.getByRole('link',{name:'תיקופי אוטובוסים',exact:true})).toHaveAttribute('aria-current','page');
});
