import url from '../../data/indicators/rail-station-punctuality.json?url';
import stationLabels from '../../data/indicators/rail-station-labels.json';
import {retrievedOn,source,license} from '../../data/indicators/rail-station-punctuality.json';
export const railStationNames=stationLabels;
export const railPunctualityCatalog={
 label:'עמידה בזמנים בתחנות רכבת ישראל',short:'דיוק רכבות לפי תחנה',icon:'chart-no-axes-combined',
 source:'משרד התחבורה והבטיחות בדרכים',href:source,period:'2015–2019, 2023–2026',retrievedOn,license,
 summary:'ספירות חודשיות בכל תחנה, לפי הסיווג שפרסם משרד התחבורה: בזמן, איחור או הקדמה ביציאה.',
 visibleNote:'נתונים היסטוריים בלבד. אין נתונים ל־2020–2022, ומ־2023 לא פורסמה קטגוריית הקדמה ביציאה. מקף מציין שלא פורסמה ספירה, לא אפס.',
 note:'מוצגות ספירות משרד התחבורה לפי חודש, שם תחנה וסיווג. שמות התחנות מוצגים כפי שפורסמו, כולל תחנות שלא זוהו בשם. לא חישבנו אחוזי דיוק, לא איחדנו תחנות ולא הסקנו מהו סף האיחור. המאגר מסתיים כאן בנובמבר 2026; דצמבר לא נכלל כי הנתונים הורדו לפני סוף החודש. התצוגה אינה פרסום רשמי של משרד התחבורה.',
 views:['chart','table'],url
};
