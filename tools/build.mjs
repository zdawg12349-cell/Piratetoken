// Bundles everything (JS, CSS, fonts) into ONE self-contained dist/index.html that works offline / from file://.
import { build } from 'esbuild';
import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' });
const js = r.outputFiles[0].text;
const font = (p) => 'data:font/woff2;base64,' + fs.readFileSync(p).toString('base64');
let css = fs.readFileSync('src/style.css', 'utf8')
  .replace('__ANTON__', font('node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2'))
  .replace('__RUSSO__', font('node_modules/@fontsource/russo-one/files/russo-one-latin-400-normal.woff2'));
let html = fs.readFileSync('src/index.html', 'utf8');
html = html.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
fs.writeFileSync('index.html', html); // playable copy at the repo root
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
