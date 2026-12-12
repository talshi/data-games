import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const dataDir = new URL('./data/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', dataDir), 'utf8'));

const geographyExports = {
  name: 'geography-exports',
  apply: 'build',
  generateBundle() {
    for (const {file} of Object.values(manifest.natural.exports)) {
      this.emitFile({type:'asset', fileName:`data/${file}`, source:readFileSync(new URL(file, dataDir))});
    }
  },
};

const namesIndexId = 'virtual:data-games-names-index';
const namesIndex = {
  name: 'names-index',
  resolveId(id) { if (id === namesIndexId) return '\0' + id; },
  load(id) {
    if (id !== '\0' + namesIndexId) return;
    const meta = new URL('israel/meta.json', dataDir);
    this.addWatchFile(meta.pathname);
    const {groups} = JSON.parse(readFileSync(meta, 'utf8'));
    const index = new Map();
    for (const [i, {file}] of groups.entries()) {
      const url = new URL(`israel/${file}`, dataDir);
      this.addWatchFile(url.pathname);
      for (const name of Object.keys(JSON.parse(readFileSync(url, 'utf8')))) {
        index.set(name, (index.get(name) || 0) | (1 << i));
      }
    }
    return `export default ${JSON.stringify([...index])};`;
  },
};

export default defineConfig({base:'./', build:{assetsInlineLimit:0}, plugins:[geographyExports,namesIndex]});
