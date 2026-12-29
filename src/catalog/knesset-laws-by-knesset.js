import url from '../../data/indicators/knesset-laws-by-knesset.json?url';
import {retrievedOn,source,license,totalSource,last} from '../../data/indicators/knesset-laws-by-knesset.json';
export const knessetLawsByTermCatalog={
 label:'חוקים שפורסמו בכל כנסת',short:'חוקים לפי כנסת',icon:'chart-no-axes-combined',
 source:'הכנסת / המאגר הפרלמנטרי (OData)',href:source,period:`כנסות 1–${last}`,retrievedOn,license,
 about:totalSource,aboutLabel:'בדיקת הסכום במקור',
 summary:'כמה חוקים פורסמו בספר החוקים בכל כהונת כנסת, מהכנסת הראשונה ועד האחרונה שהסתיימה?',
 visibleNote:`כנסת ${last+1}, שכיהנה בזמן הורדת הנתונים, אינה מוצגת.`,
 note:'כל רשומה שהתפרסמה בספר החוקים נספרת לפי מספר הכנסת הרשום בה, ותיקון לחוק נספר בנפרד. הכנסת שכיהנה בזמן הורדת הנתונים אינה מוצגת מפני שכהונתה טרם הסתיימה. מספר החוקים מושפע מאורך הכהונה, ממספר הצעות החוק ומהרכב הקואליציה, ולכן אין להסיק ממנו על איכות החקיקה או על מספר ההצעות שעברו. זו ספירה מתוך המאגר הפרלמנטרי, לא פרסום רשמי של הכנסת.',
 views:['chart','table'],url
};
