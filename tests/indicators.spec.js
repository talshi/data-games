import {test,expect,devices} from '@playwright/test';
import fs from 'node:fs';
const read=name=>JSON.parse(fs.readFileSync(`data/indicators/${name}.json`,'utf8'));
const cpi=read('cpi'),climate=read('global-temperature');
const fmt=(v,n)=>new Intl.NumberFormat('he-IL',{minimumFractionDigits:n,maximumFractionDigits:n}).format(v);
const captures=process.env.INDICATOR_SCREENSHOTS;
const sourceShot=(page,key)=>captures?page.screenshot({path:`${captures}/${key}.png`,animations:'disabled',fullPage:true}):Promise.resolve();

test('CPI chart, table, metrics, year range, attribution and saved view',async({page})=>{
 await page.goto('/#catalog');
 await page.getByRole('link',{name:'פתיחת מדד המחירים לצרכן בישראל'}).click();
 await expect(page.getByRole('img',{name:/גרף: מדד המחירים לצרכן/})).toBeVisible();
 await page.getByRole('button',{name:'פרטי המקור',exact:true}).click();
 await expect(page.getByRole('link',{name:'רישיון שימוש'})).toHaveAttribute('href',/cbs\.gov\.il/);
 await expect(page.getByText(cpi.retrievedOn,{exact:true})).toBeVisible();
 await sourceShot(page,'cpi-chart');
 await page.getByRole('button',{name:'טבלה',exact:true}).click();
 const table=page.getByRole('table');
 await expect(table.getByRole('row').nth(1)).toContainText(`${fmt(cpi.rows.at(-1)[1],1)} %`);
 await page.getByLabel('מדד לתצוגה').selectOption('monthly');
 await expect(table.getByRole('row').nth(1)).toContainText(`${fmt(cpi.rows.at(-1)[2],1)} %`);
 await page.getByLabel('תקופה',{exact:true}).selectOption('all');
 await expect(table.getByRole('row').last()).toContainText('2010-01');
 await page.getByRole('button',{name:'שמירת תצוגה בלוח'}).click();
 await page.getByRole('navigation').getByRole('link',{name:'הלוח שלי'}).click();
 await page.reload();
 await expect(page.getByRole('table').getByRole('row').nth(1)).toContainText(`${fmt(cpi.rows.at(-1)[2],1)} %`);
 await expect(page.getByRole('table').getByRole('row').last()).toContainText('2010-01');
});

test('NASA mobile chart and annual values, with same-origin-only requests',async({page},info)=>{
 await page.setViewportSize(devices['iPhone 13'].viewport);
 const external=[];page.on('request',r=>{if(!r.url().startsWith(info.project.use.baseURL))external.push(r.url());});
 await page.goto('/#global-temperature');
 await expect(page.getByRole('img',{name:/גרף: טמפרטורת פני השטח בעולם/})).toBeVisible();
 await sourceShot(page,'temperature-mobile');
 await page.getByRole('button',{name:'טבלה',exact:true}).click();
 const table=page.getByRole('table');
 await expect(table.getByRole('row').nth(1)).toContainText(climate.last);
 await expect(table.getByRole('row').nth(1)).toContainText(`${fmt(climate.rows.at(-1)[1],2)} °C`);
 await expect(table.getByRole('row').last()).toContainText('1880');
 await page.getByLabel('תקופה',{exact:true}).selectOption('5');
 await expect(table.getByRole('row')).toHaveCount(6);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(devices['iPhone 13'].viewport.width);
 expect(external).toEqual([]);
});

test('an unavailable indicator asset fails safely and can be retried',async({page})=>{
 const pattern=/\/assets\/cpi-.*\.json$/;
 await page.route(pattern,route=>route.fulfill({status:503}));
 await page.goto('/#cpi');
 await expect(page.getByText('לא הצלחנו לטעון את הנתונים')).toBeVisible();
 await expect(page.getByRole('button',{name:'שמירת תצוגה בלוח'})).toBeDisabled();
 await page.unroute(pattern);
 await page.getByRole('button',{name:'טעינה מחדש'}).click();
 await expect(page.getByRole('button',{name:'שמירת תצוגה בלוח'})).toBeEnabled();
});

for(const mobile of [false,true]) test(`Jerusalem regional rainfall and attribution, ${mobile?'mobile':'desktop'}`,async({page},info)=>{
 const rain=read('jerusalem-rainfall');
 if(mobile)await page.setViewportSize(devices['iPhone 13'].viewport);
 const external=[];page.on('request',r=>{if(!r.url().startsWith(info.project.use.baseURL))external.push(r.url());});
 await page.goto('/#catalog');
 await page.getByRole('link',{name:'פתיחת משקעים באזור ירושלים'}).click();
 await expect(page.getByRole('img',{name:/גרף: משקעים באזור ירושלים/})).toBeVisible();
 await sourceShot(page,mobile?'jerusalem-rain-mobile':'jerusalem-rain-desktop');
 await page.getByRole('button',{name:'פרטי המקור',exact:true}).click();
 await expect(page.getByText(/לא מדידה מתחנה בעיר ולא תחזית/)).toBeVisible();
 await expect(page.getByText(rain.retrievedOn,{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'רישיון שימוש'})).toHaveAttribute('href','https://creativecommons.org/licenses/by/4.0/');
 await page.getByRole('button',{name:'טבלה',exact:true}).click();
 const table=page.getByRole('table');
 await expect(table.getByRole('row').nth(1)).toContainText(`${fmt(rain.rows.at(-1)[1],1)} מ״מ`);
 await expect(table.getByRole('row')).toHaveCount(61);
 await page.getByLabel('תקופה',{exact:true}).selectOption('all');
 await expect(table.getByRole('row').last()).toContainText('1981-01');
 await page.getByRole('button',{name:'שמירת תצוגה בלוח'}).click();
 await page.goto('/#board');
 await expect(page.getByRole('table').getByRole('row').last()).toContainText('1981-01');
 if(mobile)expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(devices['iPhone 13'].viewport.width);
 expect(external).toEqual([]);
});

for(const mobile of [false,true]) test(`Monthly planned bus trips, ${mobile?'mobile':'desktop'}`,async({page},info)=>{
 const bus=read('planned-bus-trips');
 if(mobile)await page.setViewportSize(devices['iPhone 13'].viewport);
 const external=[];page.on('request',r=>{if(!r.url().startsWith(info.project.use.baseURL))external.push(r.url());});
 await page.goto('/#catalog');
 await page.getByRole('link',{name:'פתיחת נסיעות אוטובוס שאושרו לתכנון'}).click();
 await expect(page.getByRole('img',{name:/גרף: נסיעות אוטובוס שאושרו לתכנון/})).toBeVisible();
 await sourceShot(page,mobile?'planned-bus-chart-mobile':'planned-bus-chart-desktop');
 await page.getByRole('button',{name:'פרטי המקור',exact:true}).click();
 await expect(page.getByText(/הנתונים אינם מספר הנסיעות שבוצעו בפועל או מספר הנוסעים/)).toBeVisible();
 await expect(page.getByRole('link',{name:'רישיון שימוש'})).toHaveAttribute('href','https://www.data.gov.il/he/terms-of-use');
 await page.getByRole('button',{name:'טבלה',exact:true}).click();
 const table=page.getByRole('table');
 await expect(table.getByRole('row').nth(1)).toContainText(`${fmt(bus.rows.at(-1)[1],0)} נסיעות`);
 await expect(table.getByRole('row')).toHaveCount(bus.rows.length+1);
 await expect(table.getByRole('row').last()).toContainText('2019-01');
 await page.getByRole('button',{name:'שמירת תצוגה בלוח'}).click();
 await page.goto('/#board');
 await expect(page.getByRole('table').getByRole('row').nth(1)).toContainText(bus.last);
 if(mobile)expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(devices['iPhone 13'].viewport.width);
 expect(external).toEqual([]);
});
