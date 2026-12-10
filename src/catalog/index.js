import articles from './articles.json';
import manifest from '../../data/manifest.json';
import placesURL from '../../data/places.parquet?url';
import viewsURL from '../../data/pageviews.parquet?url';
import landURL from '../../data/land.geojson?url';
import bordersURL from '../../data/borders.geojson?url';
export {articles, manifest, landURL, bordersURL};
export const catalog = {
  places: {label:'יישובים בעולם', source:'Natural Earth', href:'https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-populated-places/', file:'places.parquet', url:placesURL, note:'יישובים נבחרים בעולם. הרשימה אינה מלאה. שמות בעברית מוצגים כשיש תרגום במקור. הגבולות לפי Natural Earth; קו מקווקו מציין גבול במחלוקת או לא ודאי לפי המקור.'},
  wiki: {label:'צפיות בוויקיפדיה', source:'Wikimedia', href:'https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/examples/page-metrics.html', file:'pageviews.parquet', url:viewsURL, note:'צפיות יומיות, לא מספר אנשים. התאריכים לפי UTC; יום חסר אינו אפס.'}
};
