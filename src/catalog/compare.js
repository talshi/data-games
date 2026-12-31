import aliyahURL from '../../data/indicators/aliyah-monthly.json?url';
import busURL from '../../data/indicators/planned-bus-trips.json?url';
import rainURL from '../../data/indicators/jerusalem-rainfall.json?url';
import windURL from '../../data/indicators/tel-aviv-wind.json?url';
import plenumURL from '../../data/indicators/knesset-plenum.json?url';
import lawsURL from '../../data/indicators/knesset-laws.json?url';
import committeesURL from '../../data/indicators/knesset-committees.json?url';
import sulfurURL from '../../data/indicators/reported-sulfur-oxides.json?url';

export const compareConfig={
 label:'השוואה בין שני מקורות',short:'השוואה בין מקורות',icon:'chart-no-axes-combined',
 source:'מקורות הנתונים של האתר',period:'לפי המקורות שנבחרו',
 summary:'בחרו שני מקורות נתונים מהאתר וראו אותם על גרף אחד, כל אחד כמדד שמתחיל ב־100 בתקופה המשותפת הראשונה.'
};
export const compareSeries=[
 {id:'aliyah-monthly',label:'עלייה לישראל לפי חודש',unit:'רשומות',period:'month',url:aliyahURL},
 {id:'planned-bus-trips',label:'נסיעות אוטובוס שאושרו לתכנון',unit:'נסיעות',period:'month',url:busURL},
 {id:'jerusalem-rainfall',label:'משקעים באזור ירושלים',unit:'מ״מ',period:'month',url:rainURL},
 {id:'tel-aviv-wind',label:'מהירות רוח מקסימלית בתל אביב',unit:'קמ״ש',period:'month',url:windURL},
 {id:'knesset-plenum',label:'ישיבות מליאה עם שעת סיום מתועדת',unit:'ישיבות',period:'year',url:plenumURL},
 {id:'knesset-laws',label:'חוקים שפורסמו בספר החוקים',unit:'חוקים',period:'year',url:lawsURL},
 {id:'knesset-committees',label:'ישיבות ועדות הכנסת שתועדו',unit:'ישיבות',period:'year',url:committeesURL},
 {id:'reported-sulfur-oxides',label:'פליטות תחמוצות גופרית שדווחו למפל״ס',unit:'אלפי טונות',period:'year',url:sulfurURL}
];
