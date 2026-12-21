import snapshotURL from '../../data/coast/mediterranean.json?url';
import {retrievedOn,source,sourceDate} from '../../data/coast/mediterranean.json';

export const coastCatalog={label:'קווי שמירת הסביבה בחוף הים התיכון',short:'קווי החוף',icon:'map',
 source:'המרכז למיפוי ישראל',href:source,retrievedOn,period:`קובץ ${sourceDate}`,
 summary:'ראו איך שלושה קווים מתווים את רצועת החוף: קו ייחוס ושני קווים במרחק 100 ו־300 מטר.',
 note:'תצוגה לימודית של רכיבי הים התיכון בלבד מתוך הקובץ של מפ״י. קו הייחוס נקבע לפי גובה 0.75 מ׳ ביחס למפלס הייחוס, לא במרחק 75 מ׳ מהחוף. קווי 100 ו־300 המטר באים מהמקור, ולא חושבו כאן. המרנו את הקואורדינטות ופישטנו מעט את הקווים. זו לא מפה לניווט, למדידה או לתכנון רשמי.',
 license:'https://opendefinition.org/licenses/cc-by/',
 about:'https://www.gov.il/BlobFolder/legalinfo/costline_route_israel/he/the_costline_route_of_Israel.pdf',aboutLabel:'הפרסום הרשמי על קו החוף',
 views:['map','table'],url:snapshotURL};
