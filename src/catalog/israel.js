import metadata from '../../data/israel/meta.json';
import localitiesURL from '../../data/israel/localities.json?url';

const groupAssets=import.meta.glob('../../data/israel/names-*.json',{query:'?url',import:'default',eager:true});
const localitiesSource='https://data.gov.il/he/datasets/ministry_of_the_environment/citiedistricts';
const namesSource='https://www.cbs.gov.il/he/mediarelease/DocLib/2025/391/11_25_391t1.xlsx';
export const israelCatalog={
 names:{label:'שמות פרטיים לפי שנת לידה', short:'שמות פרטיים', icon:'chart-no-axes-combined',
  source:'הלשכה המרכזית לסטטיסטיקה', href:namesSource, period:'1949–2024',
  summary:'השוו עד חמישה שמות לאורך השנים או בדקו אילו שמות היו הנפוצים ביותר בקבוצה ובשנת לידה.',
  note:'לוח 1 מציג את השמות הנוכחיים, לא בהכרח את השמות שניתנו בלידה. הנתון ל־2024 עשוי להשתנות. חסר אינו אפס.',
  license:'https://www.cbs.gov.il/he/Pages/%D7%A8%D7%99%D7%A9%D7%99%D7%95%D7%9F-%D7%A9%D7%99%D7%9E%D7%95%D7%A9.aspx',
  about:'https://www.cbs.gov.il/he/mediarelease/DocLib/2025/391/11_25_391b.pdf',
  views:['chart','table','rank'], retrievedOn:metadata.retrievedOn},
 localities:{label:'יישובים ומחוזות', short:'יישובים ומחוזות', icon:'map-pin',
  source:'המשרד להגנת הסביבה', href:localitiesSource, period:'אוגוסט 2024',
  summary:'חפשו יישוב וסננו לפי המחוז שמופיע במאגר המשרד.',
  note:'זהו מאגר לצורכי המשרד, לא מרשם היישובים הרשמי. המפה אינה זמינה כי מיקום חלק מהנקודות לא אומת.',
  license:'https://www.data.gov.il/he/terms-of-use', views:['table'], retrievedOn:metadata.retrievedOn}
};
export const {firstYear,lastYear,groups}=metadata;
export function namesAsset(group){return groupAssets[`../../data/israel/${group.file}`];}
export {localitiesURL};
