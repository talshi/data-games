export const DEFAULT_ARTICLES = ['jerusalem', 'haifa'];
const isDay = (day) => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day;
export function normalizeWiki(raw, available, validIds) {
  const ids = [...new Set(Array.isArray(raw?.ids) ? raw.ids.filter(id => validIds.includes(id)) : DEFAULT_ARTICLES.filter(id=>validIds.includes(id)))].slice(0,3);
  const bounded = (v, fb) => !isDay(v) ? fb : v < available.start ? available.start : v > available.end ? available.end : v;
  const latest = available.latestCommon;
  const recent = new Date(Date.parse(latest)-29*864e5).toISOString().slice(0,10);
  const start = bounded(raw?.start, recent < available.start ? available.start : recent);
  const end = bounded(raw?.end, latest);
  return {ids,start,end};
}
export function normalizePlaces(raw) {
  return {q:typeof raw?.q === 'string' ? raw.q.trim().slice(0,100) : '',country:typeof raw?.country === 'string' ? raw.country.slice(0,150) : ''};
}
export function oldestAge(isoDay, now = Date.now()) {return (now - Date.parse(isoDay))/864e5;}
