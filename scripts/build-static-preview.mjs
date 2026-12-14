import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const stage = join(root, '.static-preview');
const output = join(root, 'out');
rmSync(stage, { recursive: true, force: true });
rmSync(output, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
const copy = (path) => {
  const dest = join(stage, path);
  mkdirSync(resolve(dest, '..'), { recursive: true });
  cpSync(join(root, path), dest, { recursive: true });
};
try {
  for (const path of [
    'src/app/page.tsx', 'src/app/layout.tsx', 'src/app/globals.css',
    'src/app/pricing/page.tsx', 'src/app/docs/page.tsx',
    'src/components/marketing', 'src/components/ui', 'src/lib/utils.ts',
    'postcss.config.mjs', 'tsconfig.json', 'package.json',
  ]) copy(path);
  if (existsSync(join(root, 'public'))) copy('public');
  writeFileSync(join(stage, 'next.config.mjs'), 'export default { output: "export", trailingSlash: true, images: { unoptimized: true } };\n');
  // Export the real account screens and their existing navigation.
  copy('src/app/auth');
  for (const route of ['product','solutions','developers','security']) copy('src/app/'+route);
  execFileSync(process.execPath, [join(root, 'node_modules/next/dist/bin/next'), 'build'], {
    cwd: stage, stdio: 'inherit', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', NEXT_PUBLIC_STATIC_PREVIEW: '1' }
  });
  if (!existsSync(join(stage, 'out/index.html'))) throw new Error('Static export did not produce index.html');
  cpSync(join(stage, 'out'), output, { recursive: true });
} finally {
  rmSync(stage, { recursive: true, force: true });
}
