import {AsyncDuckDB, VoidLogger} from '@duckdb/duckdb-wasm';
import parquetURL from '../../vendor/parquet.duckdb_extension.wasm?url';
import core from '../generated/duckdb-eh.wasm.pack?url';
import workerURL from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';
export async function connect(){
  const worker = new Worker(workerURL);
  const db = new AsyncDuckDB(new VoidLogger(),worker);
  let wasmUrl;
  try {
    const res=await fetch(core);
    if(!res.ok || !res.body)throw Error('WASM bundle HTTP '+res.status);
    const stream=res.body.pipeThrough(new DecompressionStream('gzip'));
    const inflated=await new Response(stream,{headers:{'Content-Type':'application/wasm'}}).blob();
    wasmUrl=URL.createObjectURL(inflated);
    await db.instantiate(wasmUrl);
    await db.open({allowUnsignedExtensions:false});
    const extURL=new URL(parquetURL,location.href);
    const conn=await db.connect();
    try {
      await conn.query("SET autoinstall_known_extensions = false");
      await conn.query("SET autoload_known_extensions = false");
      await conn.query(`LOAD '${extURL.href.replaceAll("'", "''")}'`);
    } finally {await conn.close();}
    return db;
  }catch(e){worker.terminate();throw e;}
  finally{if(wasmUrl)URL.revokeObjectURL(wasmUrl);}
}
