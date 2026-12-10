import { catalog } from '../catalog/index.js';
import { normalizePlaces } from './filters.js';
let client;
const loaded = new Map();
async function database() {
  if (!client) client = import('./worker.js').then(m=>m.connect()).catch(e=>{client=null; throw e;});
  return client;
}
async function open(key) {
  const db = await database();
  if (!loaded.has(key)) {
    const source = catalog[key];
    loaded.set(key, (async()=>{
      const res = await fetch(source.url);
      if (!res.ok) throw new Error('Data HTTP '+res.status);
      await db.registerFileBuffer(source.file, new Uint8Array(await res.arrayBuffer()));
    })().catch(e=>{loaded.delete(key);throw e;}));
  }
  await loaded.get(key);
  return db;
}
async function run(source, sql, values=[]) {
  const db = await open(source);
  const conn = await db.connect();
  try {
    const statement = await conn.prepare(sql);
    try {return (await statement.query(...values)).toArray().map(row=>row.toJSON());}
    finally {await statement.close();}
  } finally {await conn.close();}
}
export function listCountries() {return run('places', "SELECT DISTINCT country FROM read_parquet('places.parquet') ORDER BY country");}
export function places(filters) {
  const {q,country} = normalizePlaces(filters);
  return run('places', `SELECT CAST(id AS VARCHAR) id, name, name_he, country, lat, lon FROM read_parquet('places.parquet')
    WHERE (?='' OR country=?) AND (?='' OR contains(lower(name), lower(?)) OR contains(lower(name_he), lower(?)))
    ORDER BY country, name, id`, [country,country,q,q,q]);
}
export function wiki(filters) {
  if (filters.ids.length===0 || filters.start>filters.end) return Promise.resolve([]);
  const args=filters.ids.map(()=>'?').join(',');
  return run('wiki', `SELECT article_id, CAST(day AS VARCHAR) AS day, CAST(views AS DOUBLE) AS "views"
    FROM read_parquet('pageviews.parquet') WHERE day BETWEEN CAST(? AS DATE) AND CAST(? AS DATE)
    AND article_id IN (${args}) ORDER BY day, article_id`, [filters.start,filters.end,...filters.ids]);
}
