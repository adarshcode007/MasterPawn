import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'node_modules', 'stockfish', 'bin');
const destDir = path.join(rootDir, 'public', 'engine');

const files = [
  { src: 'stockfish-19-lite-single.js', dest: 'stockfish-lite-single.js' },
  { src: 'stockfish-19-lite-single.wasm', dest: 'stockfish-lite-single.wasm' },
];

fs.mkdirSync(destDir, { recursive: true });

for (const { src, dest } of files) {
  const from = path.join(srcDir, src);
  const to = path.join(destDir, dest);
  if (!fs.existsSync(from)) {
    throw new Error(`Missing Stockfish engine file: ${from}`);
  }
  fs.copyFileSync(from, to);
  console.log(`Copied ${src} -> public/engine/${dest}`);
}
