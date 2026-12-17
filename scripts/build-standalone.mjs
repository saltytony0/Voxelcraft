import * as esbuild from 'esbuild';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const publicDir = path.join(rootDir, 'public');
const distAssetsDir = path.join(rootDir, 'dist', 'assets');

// 1. Run vite build first to compile Tailwind v4 CSS cleanly
execSync('npx vite build', { stdio: 'inherit', cwd: rootDir });

const cssFiles = fs.readdirSync(distAssetsDir).filter((f) => f.endsWith('.css'));
const compiledCss = cssFiles.map((f) => fs.readFileSync(path.join(distAssetsDir, f), 'utf8')).join('\n');

// 2. Bundle src/main.tsx as a classic IIFE so it runs cleanly over file:// on Windows without CORS/ESM issues
const result = await esbuild.build({
  entryPoints: [path.join(rootDir, 'src', 'main.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  jsx: 'automatic',
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  plugins: [
    {
      name: 'skip-css-and-pwa-virtual',
      setup(build) {
        build.onLoad({ filter: /\.css$/ }, () => ({ contents: '', loader: 'js' }));
        build.onResolve({ filter: /^virtual:pwa-register$/ }, (args) => ({
          path: args.path,
          namespace: 'pwa-stub',
        }));
        build.onLoad({ filter: /.*/, namespace: 'pwa-stub' }, () => ({
          contents: 'export function registerSW() { return () => {}; }',
          loader: 'js',
        }));
      },
    },
  ],
  write: false,
});

const bundledJs = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const safeCss = compiledCss.replace(/<\/style/gi, '<\\/style');

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <title>VoxelCraft — Windows 3D Sandbox</title>
    <style>${safeCss}</style>
  </head>
  <body class="bg-[#0e1116] text-stone-100 overflow-hidden select-none">
    <div id="root"></div>
    <script>${bundledJs}</script>
  </body>
</html>
`;

fs.mkdirSync(publicDir, { recursive: true });
const outFile = path.join(publicDir, 'VoxelCraft-Windows.html');
fs.writeFileSync(outFile, html, 'utf8');
console.log(`Generated standalone Windows game file: ${outFile} (${(html.length / 1024).toFixed(1)} KB)`);
