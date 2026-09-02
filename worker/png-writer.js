// =========================================================================
// ArqueoStretch - worker/png-writer.js
//
// CODIFICADOR PNG
//
// Escribir el PNG a mano evita por completo el elemento <canvas>, que es lo
// que impone el techo de tamaño en los navegadores (y muy especialmente en
// Safari de iOS). Sin canvas no hay límite de área: solo el tamaño que el
// archivo pueda ocupar.
//
// Un PNG es: firma, cabecera IHDR, uno o varios bloques IDAT con las filas
// comprimidas en formato zlib, y el cierre IEND. La compresión la hace el
// propio navegador con CompressionStream('deflate'), que produce justo el
// envoltorio zlib que espera IDAT.
// =========================================================================

const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        t[n] = c >>> 0;
    }
    return t;
})();

export function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
}

function pngChunk(type, data) {
    const len = data.length;
    const out = new Uint8Array(len + 12);
    const view = new DataView(out.buffer);
    view.setUint32(0, len);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    view.setUint32(len + 8, crc32(out.subarray(4, 8 + len)));
    return out;
}

/**
 * Filtro Paeth (tipo 4). Es el que mejor comprime en fotografía y cuesta
 * poco: unas pocas operaciones por byte.
 */
function paethFilterRow(cur, prev, w, out, bpp) {
    out[0] = 4;
    for (let i = 0; i < w * bpp; i++) {
        const a = i >= bpp ? cur[i - bpp] : 0;
        const b = prev ? prev[i] : 0;
        const c = (i >= bpp && prev) ? prev[i - bpp] : 0;
        const pp = a + b - c;
        const pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        const pred = (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
        out[i + 1] = (cur[i] - pred) & 0xFF;
    }
}

export class PngWriter {
    constructor(width, height, hasAlpha) {
        this.width = width;
        this.height = height;
        this.bpp = hasAlpha ? 4 : 3;
        this.rowBytes = width * this.bpp;
        this.prevRow = null;
        this.curFiltered = new Uint8Array(this.rowBytes + 1);

        const ihdr = new Uint8Array(13);
        const dv = new DataView(ihdr.buffer);
        dv.setUint32(0, width);
        dv.setUint32(4, height);
        ihdr[8] = 8;    // 8 bits por canal
        ihdr[9] = hasAlpha ? 6 : 2;   // tipo 2: RGB; tipo 6: RGBA (silueta recortada)
        ihdr[10] = 0;   // compresión deflate
        ihdr[11] = 0;   // método de filtrado estándar
        ihdr[12] = 0;   // sin entrelazado

        this.parts = [
            new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
            pngChunk('IHDR', ihdr)
        ];

        this.stream = new CompressionStream('deflate');
        this.writer = this.stream.writable.getWriter();
        this.compressed = [];
        this.reading = this.drain();
    }

    async drain() {
        const reader = this.stream.readable.getReader();
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            this.compressed.push(value);
        }
    }

    async writeRow(rgbRow) {
        paethFilterRow(rgbRow, this.prevRow, this.width, this.curFiltered, this.bpp);
        await this.writer.write(this.curFiltered.slice());
        if (!this.prevRow) this.prevRow = new Uint8Array(this.rowBytes);
        this.prevRow.set(rgbRow.subarray(0, this.rowBytes));
    }

    async finish() {
        await this.writer.close();
        await this.reading;

        // Un IDAT por bloque comprimido: es válido y evita tener que
        // concatenar todo en un único buffer contiguo.
        for (const chunk of this.compressed) this.parts.push(pngChunk('IDAT', chunk));
        this.parts.push(pngChunk('IEND', new Uint8Array(0)));

        return new Blob(this.parts, { type: 'image/png' });
    }
}
