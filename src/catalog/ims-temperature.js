import url from '../../data/indicators/ims-station-temperature.json?url';
import {retrievedOn,source,license,methodology} from '../../data/indicators/ims-station-temperature.json';
import stationNames from '../../data/indicators/ims-stations.json';

export const imsStationNames=stationNames;
export const imsTemperatureCatalog={
 label:'טמפרטורות היסטוריות בתחנות בישראל',short:'טמפרטורות בתחנות',icon:'chart-no-axes-combined',
 source:'השירות המטאורולוגי הישראלי',href:source,period:'1950–2017',retrievedOn,license,about:methodology,aboutLabel:'שיטת העבודה של השירות המטאורולוגי',
 summary:'בדקו איך השתנו הממוצעים השנתיים של הטמפרטורות הגבוהות והנמוכות בכל יום, ב־34 תחנות ברחבי הארץ.',
 visibleNote:'סדרות היסטוריות מתוקנות מ־34 תחנות, עד 2017. הכיסוי שונה מתחנה לתחנה. הנתונים נועדו ללימוד מגמות ארוכות טווח, לא לבדיקה של יום מסוים או של שיאי חום וקור.',
 note:'השירות המטאורולוגי תיקן את סדרות הטמפרטורה כדי לצמצם הבדלים שנגרמו משינוי מיקום, ציוד או תנאי מדידה. בחלק מהסדרות חוברו נתונים מתחנות סמוכות. חישבנו בנפרד ממוצע של הערכים הגבוהים והנמוכים בכל יום, במעלות צלזיוס. רק שנים שבהן קיימים שני ערכים לכל יום מוצגות עם ממוצעים. לא השלמנו ימים חסרים ולא חישבנו ממוצע ארצי. התצוגה אינה פרסום רשמי של השירות המטאורולוגי.',
 views:['chart','table'],url
};
