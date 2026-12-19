// Copia local de LibRaw. Las fotos y los módulos se procesan en el mismo origen.
import { cp, mkdir, readdir, copyFile } from 'node:fs/promises';

await mkdir('dist/vendor/raw', { recursive: true });
for (const name of await readdir('.')) {
    if (['worker','js','manifest.json','LICENSE'].includes(name) ||
        /\.(?:html|css|js|png|ico|svg)$/.test(name)) {
        await cp(name, 'dist/' + name, { recursive: true });
    }
}
for (const name of ['libraw.js', 'libraw.wasm']) {
    await copyFile('node_modules/libraw-wasm/dist/' + name, 'dist/vendor/raw/' + name);
}
for (const name of await readdir('node_modules/libraw-wasm')) {
    if (/^(license|copying|readme)/i.test(name)) {
        await copyFile('node_modules/libraw-wasm/' + name, 'dist/vendor/raw/' + name);
    }
}
