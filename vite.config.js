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

export default defineConfig({base:'./', build:{assetsInlineLimit:0}, plugins:[geographyExports]});
