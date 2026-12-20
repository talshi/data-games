import cpiURL from '../../data/indicators/cpi.json?url';
import {last as cpiLast,retrievedOn as cpiRetrieved,source as cpiSource} from '../../data/indicators/cpi.json';
import temperatureURL from '../../data/indicators/global-temperature.json?url';
import {last as temperatureLast,retrievedOn as temperatureRetrieved} from '../../data/indicators/global-temperature.json';

export const indicatorCatalog={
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
  metrics:[{id:'anomaly',label:'הפרש מממוצע שנות הייחוס'}]}
};
