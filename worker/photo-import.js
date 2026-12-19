import { PngWriter } from './png-writer.js';
import { decodeTiff } from './tiff.js';

function checkSize(w, h) {
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 ||
        w > 65535 || h > 65535 || w * h > 100000000) throw new Error('size');
}

async function develop(buffer) {
    // Mismo módulo que usa el worker de libraw-wasm. Esta instancia y su
    // memoria se descartan al finalizar la importación.
    const { default: init } = await import('../vendor/raw/libraw.js');
    const module = await init();
    const raw = new module.LibRaw();
    raw.open(new Uint8Array(buffer), { useCameraWb: true, outputColor: 1, outputBps: 8 });
    const meta = raw.metadata(false);
    checkSize(meta.width, meta.height);
    const image = raw.imageData();
    if (!image || image.colors !== 3 || image.bits !== 8) throw new Error('raw');
    return image;
}

self.onmessage = async ({ data: { file, format } }) => {
    try {
        const buffer = await file.arrayBuffer();
        const image = format === 'RAW' ? await develop(buffer) : await decodeTiff(buffer, checkSize);
        const { width, height, data, colors } = image;
        checkSize(width, height);
        if (data.length !== width * height * colors) throw new Error('pixels');
        // Mantener una fuente sin pérdidas para recargar, comparar y exportar
        // a tamaño completo, incluso si la previsualización se reduce en móvil.
        const writer = new PngWriter(width, height, colors === 4);
        const stride = width * colors;
        for (let i = 0; i < data.length; i += stride) {
            await writer.writeRow(data.subarray(i, i + stride));
        }
        self.postMessage({ source: await writer.finish(), bits: image.bits });
    } catch (error) {
        self.postMessage({ error: error.message === 'size' ? 'size' : format });
    }
};
