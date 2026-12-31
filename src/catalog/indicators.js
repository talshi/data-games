import cpiURL from '../../data/indicators/cpi.json?url';
import {last as cpiLast,retrievedOn as cpiRetrieved,source as cpiSource} from '../../data/indicators/cpi.json';
import temperatureURL from '../../data/indicators/global-temperature.json?url';
import {last as temperatureLast,retrievedOn as temperatureRetrieved} from '../../data/indicators/global-temperature.json';

import rainfallURL from '../../data/indicators/jerusalem-rainfall.json?url';
import {last as rainLast,retrievedOn as rainDate,source as rainSource,apiVersion as rainVersion} from '../../data/indicators/jerusalem-rainfall.json';

import busURL from '../../data/indicators/planned-bus-trips.json?url';
import {last as busLast,retrievedOn as busDate,source as busSource} from '../../data/indicators/planned-bus-trips.json';

import plenumURL from '../../data/indicators/knesset-plenum.json?url';
import windURL from '../../data/indicators/tel-aviv-wind.json?url';
import {first as windFirst,last as windLast,retrievedOn as windDate,source as windSource,license as windLicense,attribution as windAttribution} from '../../data/indicators/tel-aviv-wind.json';
import lawsURL from '../../data/indicators/knesset-laws.json?url';
import committeesURL from '../../data/indicators/knesset-committees.json?url';
import {first as committeesFirst,last as committeesLast,retrievedOn as committeesDate,source as committeesSource,totalSource as committeesTotalSource} from '../../data/indicators/knesset-committees.json';
import {first as lawsFirst,last as lawsLast,retrievedOn as lawsDate,source as lawsSource,totalSource as lawsTotalSource} from '../../data/indicators/knesset-laws.json';
import {last as plenumLast,retrievedOn as plenumDate,source as plenumSource,totalSource as plenumTotalSource} from '../../data/indicators/knesset-plenum.json';

import levelURL from '../../data/indicators/kinneret-level.json?url';
import {last as levelLast,retrievedOn as levelDate,source as levelSource,lastObserved as levelObserved,lastMonthPartial as levelPartial} from '../../data/indicators/kinneret-level.json';

import deadSeaURL from '../../data/indicators/dead-sea-level.json?url';
import {last as deadSeaLast,retrievedOn as deadSeaDate,source as deadSeaSource,lastObserved as deadSeaObserved} from '../../data/indicators/dead-sea-level.json';

import aliyahURL from '../../data/indicators/aliyah-monthly.json?url';
import {last as aliyahLast,retrievedOn as aliyahDate,source as aliyahSource,license as aliyahLicense,annualReport as aliyahReport} from '../../data/indicators/aliyah-monthly.json';

import sulfurURL from '../../data/indicators/reported-sulfur-oxides.json?url';
import {last as sulfurLast,retrievedOn as sulfurDate,source as sulfurSource,license as sulfurLicense,report as sulfurReport} from '../../data/indicators/reported-sulfur-oxides.json';

export const indicatorCatalog={
 'reported-sulfur-oxides':{label:'פליטות תחמוצות גופרית שדווחו למפל״ס',short:'פליטות תחמוצות גופרית',icon:'chart-no-axes-combined',
  source:'המשרד להגנת הסביבה',href:sulfurSource,period:`2012 · ${sulfurLast}`,retrievedOn:sulfurDate,last:sulfurLast,
  summary:'עקבו אחר הכמות השנתית של תחמוצות גופרית באוויר, לפי דיווחי האתרים שנכללו במרשם הפליטות.',
  visibleNote:'כמויות פליטה שדווחו למרשם בלבד. זה לא מדד לאיכות האוויר ולא סך הפליטות מכל המקורות בישראל.',
  note:'המשרד להגנת הסביבה, מרשם הפליטות לסביבה (מפל״ס). סיכמנו את הכמויות המספריות שדווחו לפליטה לאוויר של תחמוצות גופרית (קוד 095, מחושב כגופרית דו־חמצנית). דיווחי ״פליטה נמוכה מכמות הסף״ אינם חלק מהסכום. עמודת הכמות בעת תקלה לא נוספה לסכום. התוצאה הומרה לאלפי טונות. שיטות הדיווח והאתרים המדווחים עשויים להשתנות; האתר אינו פרסום רשמי של המשרד.',
  license:sulfurLicense,about:sulfurReport,aboutLabel:'דוח מפל״ס 2025',views:['chart','table'],url:sulfurURL,
  footerNote:'כמויות מספריות שדווחו למפל״ס',firstYear:2012,periodLabel:'שנה',unit:'אלפי טונות',digits:2,defaultRange:'all',
  rangeLabels:{'5':'5 שנים','10':'10 שנים'},metrics:[{id:'routine',label:'פליטות שנתיות שדווחו'}]},
 'aliyah-monthly':{label:'עלייה לישראל לפי חודש',short:'עלייה לישראל',icon:'chart-no-axes-combined',
  source:'משרד העלייה והקליטה',href:aliyahSource,period:`2015-01 · ${aliyahLast}`,retrievedOn:aliyahDate,last:aliyahLast,
  summary:'איך השתנה מספר רשומות העלייה שפורסמו בכל חודש, מינואר 2015 עד דצמבר 2025?',
  note:'ספרנו את הרשומות בקובצי המאגר לפי חודש העלייה, ללא פילוחים, הצלבות או פרסום של רשומות אישיות. לדוגמה, ב־2025 נספרו 22,423 רשומות בקבצים, לעומת 22,522 עולים בדוח השנתי של המשרד. הסיבה לפער לא ידועה לנו. האתר אינו פרסום רשמי של המשרד.',
  license:aliyahLicense,about:aliyahReport,aboutLabel:'הדוח השנתי של המשרד',views:['chart','table'],url:aliyahURL,
  visibleNote:'ספירה ארצית של רשומות העלייה בקבצים שפורסמו. היא אינה כוללת את כלל ההגירה לישראל, והסכומים השנתיים עשויים להיות שונים מאלה שבדוח השנתי של המשרד.',
  footerNote:'ספירת רשומות לפי חודש העלייה',firstYear:2015,periodLabel:'חודש',unit:'רשומות',digits:0,defaultRange:'all',xTickPadding:12,beginAtZero:true,
  rangeLabels:{'5':'5 שנים','10':'10 שנים'},metrics:[{id:'records',label:'רשומות עלייה בקבצים'}]},
 'kinneret-level':{label:'מפלס הכנרת',short:'מפלס הכנרת',icon:'chart-no-axes-combined',
  source:'רשות המים',href:levelSource,period:`1966-09 · ${levelLast}`,retrievedOn:levelDate,last:levelLast,
  summary:'איך השתנה מפלס הכנרת לאורך השנים? אפשר להשוות בין הממוצע, המינימום והמקסימום בכל חודש.',
  note:'הממוצע, המינימום והמקסימום מחושבים רק לפי הימים שבהם רשות המים פרסמה מדידה. לא השלמנו ימים ללא מדידה. חודש ללא מדידות נשאר חסר בגרף ובטבלה. בחלק מהחודשים יש מעט ימי מדידה, במיוחד בתחילת הסדרה. הערכים השליליים הם מטרים מתחת לפני הים.',
  license:'https://www.data.gov.il/he/terms-of-use',views:['chart','table'],url:levelURL,
  visibleNote:levelPartial?`החודש האחרון חלקי. המדידה האחרונה במאגר: ${levelObserved}`:`המדידה האחרונה במאגר: ${levelObserved}`,
  footerNote:'ערכים לפי ימי המדידה בלבד · לא הושלמו ימים חסרים',
  firstYear:1966,periodLabel:'חודש',unit:'מ׳',digits:3,defaultRange:'5',xTickPadding:16,beginAtZero:false,
  measurementDays:true,rangeLabels:{'5':'5 שנים','10':'10 שנים'},metrics:[{id:'mean',label:'ממוצע חודשי'},{id:'min',label:'מינימום חודשי'},{id:'max',label:'מקסימום חודשי'}]},
 'dead-sea-level':{label:'מפלס ים המלח',short:'מפלס ים המלח',icon:'chart-no-axes-combined',
  source:'רשות המים',href:deadSeaSource,period:`1976-10 · ${deadSeaLast}`,retrievedOn:deadSeaDate,last:deadSeaLast,
  summary:'איך השתנה מפלס ים המלח מאז 1976? השוו בין תקופות בגרף ובטבלה.',
  note:'המפלס מוצג במטרים ביחס לפני הים. הממוצע, המינימום והמקסימום בכל חודש מחושבים מימי המדידה שפורסמו בלבד. בחודש עם מדידה אחת שלושת הערכים זהים. חודש ללא מדידה נשאר חסר, והגרף לא מחבר את הקו דרכו.',
  license:'https://www.data.gov.il/he/terms-of-use',views:['chart','table'],url:deadSeaURL,
  visibleNote:`המדידה האחרונה במאגר: ${deadSeaObserved}`,
  footerNote:'ערכים לפי ימי המדידה בלבד · ללא השלמה של חודשים חסרים',
  firstYear:1976,periodLabel:'חודש',unit:'מ׳',digits:3,defaultRange:'all',xTickPadding:16,beginAtZero:false,
  measurementDays:true,reportCoverage:true,rangeLabels:{'5':'5 שנים','10':'10 שנים'},metrics:[{id:'mean',label:'ממוצע חודשי'},{id:'min',label:'מינימום חודשי'},{id:'max',label:'מקסימום חודשי'}]},
 cpi:{label:'מדד המחירים לצרכן בישראל',short:'מדד המחירים',icon:'chart-no-axes-combined',
  source:'הלשכה המרכזית לסטטיסטיקה',href:cpiSource,period:`2010-01 · ${cpiLast}`,retrievedOn:cpiRetrieved,last:cpiLast,
  summary:'בדקו איך מדד המחירים השתנה מחודש לחודש ולעומת אותו חודש בשנה הקודמת.',
  note:'סדרה 120010: מדד המחירים לצרכן, כללי. שיעורי השינוי מוצגים כפי שפורסמו, ללא חישוב מחדש. המדד הארצי אינו מדד להוצאות של משק בית מסוים.',
  license:'https://www.cbs.gov.il/en/Pages/Enduser-license.aspx',views:['chart','table'],url:cpiURL,
  firstYear:2010,periodLabel:'חודש',unit:'%',digits:1,defaultRange:'5',
  metrics:[{id:'annual',label:'שינוי לעומת אותו חודש בשנה הקודמת'},{id:'monthly',label:'שינוי לעומת החודש הקודם'}]},
 'global-temperature':{label:'טמפרטורת פני השטח בעולם',short:'טמפרטורה עולמית',icon:'chart-no-axes-combined',
  source:'NASA GISS / GISTEMP v4',href:'https://data.giss.nasa.gov/gistemp/',period:`1880 · ${temperatureLast}`,retrievedOn:temperatureRetrieved,last:temperatureLast,
  summary:'ראו כיצד השתנה הממוצע העולמי השנתי ביחס לתקופת הייחוס (1951 עד 1980).',
  note:'מדד GISTEMP v4 משלב טמפרטורת אוויר מעל היבשה וטמפרטורת פני הים. מוצג ההפרש מהממוצע בין 1951 ל־1980, לא הטמפרטורה עצמה. מוצגות שנים מלאות בלבד. הנתונים ההיסטוריים עשויים להתעדכן.',
  license:'https://ewds.climate.copernicus.eu/licences/insitu-gridded-observations-global-and-regional',
  about:'https://doi.org/10.1029/2023JD040179',aboutLabel:'Lenssen et al. (2024)',views:['chart','table'],url:temperatureURL,
  firstYear:1880,periodLabel:'שנה',unit:'°C',digits:2,defaultRange:'all',
  metrics:[{id:'anomaly',label:'הפרש מממוצע שנות הייחוס'}]},
 'jerusalem-rainfall':{label:'משקעים באזור ירושלים',short:'משקעים בירושלים',icon:'chart-no-axes-combined',
  source:'NASA Langley Research Center / POWER',href:rainSource,period:`1981-01 · ${rainLast}`,retrievedOn:rainDate,last:rainLast,
  summary:'באילו חודשים יורדים הכי הרבה משקעים באזור ירושלים? השוו בין עונות ובין שנים מאז 1981.',
  note:`אומדן אזורי ממודל MERRA-2 סביב נקודת ירושלים (31.78°N, 35.21°E), לא מדידה מתחנה בעיר ולא תחזית. חישבנו כמות חודשית משוערת במ״מ לפי ממוצע המשקעים היומי של NASA POWER כפול מספר הימים בחודש. מוצגות שנים קלנדריות מלאות בלבד. גרסת POWER Monthly and Annual API: ${rainVersion}.`,
  license:'https://creativecommons.org/licenses/by/4.0/',about:'https://power.larc.nasa.gov/docs/referencing/',aboutLabel:'ייחוס ל־NASA POWER',
  views:['chart','table'],url:rainfallURL,footerNote:'סכום חודשי משוער · לא מדידה מתחנה',
  firstYear:1981,periodLabel:'חודש',unit:'מ״מ',digits:1,defaultRange:'5',xTickPadding:16,
  metrics:[{id:'rain',label:'כמות משקעים חודשית משוערת'}]},
 'planned-bus-trips':{label:'נסיעות אוטובוס שאושרו לתכנון',short:'תכנון נסיעות אוטובוס',icon:'chart-no-axes-combined',
  source:'משרד התחבורה והבטיחות בדרכים / Data.gov.il',href:busSource,period:`2019-01 · ${busLast}`,retrievedOn:busDate,last:busLast,
  summary:'כמה נסיעות אוטובוס אושרו לתכנון בכל חודש? השוו בין חודשים ושנים מאז 2019.',
  note:'סיכמנו את מספר הנסיעות שאושרו לתכנון (נסיעות רישוי) בכל הרשומות שפרסם משרד התחבורה לכל חודש. הנתונים אינם מספר הנסיעות שבוצעו בפועל או מספר הנוסעים. הכיסוי מסתיים בחודש האחרון שפורסם במאגר, ולא בחודש הנוכחי. אתר זה אינו פרסום רשמי של המשרד.',
  license:'https://www.data.gov.il/he/terms-of-use',views:['chart','table'],url:busURL,footerNote:'סכום חודשי של נסיעות רישוי · לא נסיעות שבוצעו',
  firstYear:2019,periodLabel:'חודש',unit:'נסיעות',digits:0,defaultRange:'all',xTickPadding:16,
  metrics:[{id:'planned',label:'נסיעות שאושרו לתכנון'}]},
 'knesset-plenum':{label:'ישיבות מליאה עם שעת סיום מתועדת',short:'ישיבות מליאת הכנסת',icon:'chart-no-axes-combined',
  source:'הכנסת / המאגר הפרלמנטרי (OData)',href:plenumSource,period:`2004 · ${plenumLast}`,retrievedOn:plenumDate,last:plenumLast,
  summary:'כמה ישיבות מליאה תועדו בכל שנה? הסדרה סופרת ישיבות עם שעת סיום במאגר הפרלמנטרי מאז 2004.',
  note:'כל תצפית סופרת רשומות של ישיבות מליאה שיש להן שעת סיום מתועדת, לפי שנת הפתיחה של הישיבה. מוצגות שנים קלנדריות מלאות בלבד. זו ספירה מתוך המאגר, לא מספר שעות, ימי עבודה או מדד לפעילות של חברי כנסת. האתר אינו פרסום רשמי של הכנסת.',
  license:'https://www.data.gov.il/he/terms-of-use',about:plenumTotalSource,aboutLabel:'בדיקת הסכום במקור',views:['chart','table'],
  url:plenumURL,footerNote:'ישיבות עם שעת סיום מתועדת · לפי שנת הפתיחה',
  firstYear:2004,periodLabel:'שנה',unit:'ישיבות',digits:0,defaultRange:'all',
  metrics:[{id:'count',label:'ישיבות מליאה שתועדו במאגר'}]},
 'knesset-laws':{label:'חוקים שפורסמו בספר החוקים',short:'חוקים בספר החוקים',icon:'chart-no-axes-combined',
  source:'הכנסת / המאגר הפרלמנטרי (OData)',href:lawsSource,period:`${lawsFirst} · ${lawsLast}`,retrievedOn:lawsDate,last:lawsLast,
  summary:'כמה חוקים פורסמו בכל שנה בספר החוקים? הסדרה סופרת את הרשומות שהתפרסמו מאז 1949.',
  note:'כל רשומה שהתפרסמה בספר החוקים נספרת פעם אחת, לפי שנת הפרסום. תיקון לחוק מתפרסם כרשומה נפרדת ונספר בנפרד. שנת הפרסום אינה בהכרח שנת החקיקה, ומוצגות שנים קלנדריות מלאות בלבד. זו ספירה מתוך המאגר הפרלמנטרי, לא מדד לאיכות החקיקה ולא מספר החוקים שנחקקו בכל מושב. האתר אינו פרסום רשמי של הכנסת.',
  license:'https://www.data.gov.il/he/terms-of-use',about:lawsTotalSource,aboutLabel:'בדיקת הסכום במקור',views:['chart','table'],
  url:lawsURL,footerNote:'רשומות שהתפרסמו בספר החוקים · לפי שנת פרסום',
  firstYear:1949,periodLabel:'שנה',unit:'חוקים',digits:0,defaultRange:'all',
  rangeLabels:{'5':'5 שנים','10':'10 שנים'},metrics:[{id:'count',label:'חוקים שפורסמו בשנה'}]},
 'knesset-committees':{label:'ישיבות ועדות הכנסת שתועדו',short:'ישיבות ועדות',icon:'chart-no-axes-combined',
  source:'הכנסת / המאגר הפרלמנטרי (OData)',href:committeesSource,period:`${committeesFirst} · ${committeesLast}`,retrievedOn:committeesDate,last:committeesLast,
  summary:'כמה ישיבות ועדה תועדו בכל שנה? הסדרה סופרת ישיבות שאינן מסומנות כמבוטלות, מאז 1948.',
  note:'כל רשומת ישיבת ועדה שאינה מסומנת כמבוטלת נספרת פעם אחת, לפי תאריך הפתיחה שלה. המאגר כולל גם ישיבות שנקבעו לעתיד, והן אינן נכללות מפני שמוצגות שנים קלנדריות מלאות בלבד. מספר הוועדות, מועדי הכנסת והרכב הוועדות משתנים בין שנים, ולכן ההשוואה בין שנים היא של כמות מתועדת ולא של עומס עבודה. זו ספירה מתוך המאגר, לא מדד לפעילות חברי כנסת ולא למשך הדיון. האתר אינו פרסום רשמי של הכנסת.',
  license:'https://www.data.gov.il/he/terms-of-use',about:committeesTotalSource,aboutLabel:'בדיקת הסכום במקור',views:['chart','table'],
  url:committeesURL,footerNote:'ישיבות ועדה שאינן מסומנות כמבוטלות · לפי תאריך פתיחה',
  firstYear:1948,periodLabel:'שנה',unit:'ישיבות',digits:0,defaultRange:'all',
  rangeLabels:{'5':'5 שנים','10':'10 שנים'},metrics:[{id:'count',label:'ישיבות ועדה שתועדו בשנה'}]},
 'tel-aviv-wind':{label:'מהירות רוח יומית מקסימלית בתל אביב',short:'רוח בתל אביב',icon:'chart-no-axes-combined',
  source:'Open-Meteo / ERA5 (Copernicus)',href:'https://open-meteo.com/',period:`${windFirst} · ${windLast}`,retrievedOn:windDate,last:windLast,
  summary:'מהי מהירות הרוח המקסימלית הממוצעת בכל חודש באזור תל אביב?',
  note:'נתוני ראנליזה (ERA5) של Copernicus דרך Open-Meteo, בתא המודל הקרוב לתל אביב (32.09°N, 34.78°E, גובה 17 מ׳), לא מדידה בתחנה ולא תחזית. לכל יום נלקחה מהירות הרוח המקסימלית בגובה 10 מטר, ומוצג הממוצע החודשי של הערכים היומיים. מוצגים חודשים מלאים בלבד, והחודש השוטף נשאר מחוץ לסדרה. הערכים אינם מדד לתפוצת רוח, לנזק או להתרעה.',
  license:windLicense,about:windAttribution,aboutLabel:'רישיון וייחוס Open-Meteo',views:['chart','table'],url:windURL,
  footerNote:'ממוצע חודשי של שיא יומי · תא מודל, לא תחנת מדידה',
  firstYear:1990,periodLabel:'חודש',unit:'קמ״ש',digits:1,defaultRange:'5',xTickPadding:16,
  metrics:[{id:'wind',label:'ממוצע חודשי של שיא יומי'}]}
};
