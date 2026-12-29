import url from '../../data/indicators/knesset-factions.json?url';
import {retrievedOn,source,license,totalSource,last} from '../../data/indicators/knesset-factions.json';
export const knessetFactionsCatalog={
 label:'סיעות בכל כהונת כנסת',short:'סיעות לפי כנסת',icon:'chart-no-axes-combined',
 source:'הכנסת / המאגר הפרלמנטרי (OData)',href:source,period:`כנסות 1–${last}`,retrievedOn,license,
 about:totalSource,aboutLabel:'בדיקת הסכום במקור',
 summary:'כמה סיעות כיהנו בכל כנסת, מהכנסת הראשונה ועד האחרונה שהסתיימה?',
 visibleNote:`כנסת ${last+1}, שכיהנה בזמן הורדת הנתונים, אינה מוצגת.`,
 note:'כל רשומת סיעה במאגר נספרת לפי מספר הכנסת שלה. סיעה שפרשה, התפצלה או שינתה שם נספרת כרשומה נפרדת, ולכן המספר גבוה ממספר הסיעות שנבחרו בבחירות. הכנסת שכיהנה בזמן הורדת הנתונים אינה מוצגת. זו ספירה מתוך המאגר הפרלמנטרי, לא מספר מנדטים, לא גודל סיעה ולא פרסום רשמי של הכנסת.',
 views:['chart','table'],url
};
