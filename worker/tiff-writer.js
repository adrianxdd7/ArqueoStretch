// TIFF clásico little-endian, RGB entrelazado, sin compresión. Los píxeles
// llegan orientados. No copiamos metadatos ni inferimos una escala física.
export const TIFF_SIZE_ERROR = 'El TIFF supera el límite de 4 GiB. Elige PNG.';

function directory(width, height, rows, strips) {
    const entries = 14;
    const bits = 8 + 2 + entries * 12 + 4;
    const resolution = bits + 6;
    const offsets = resolution + 8;
    const counts = offsets + 4 * strips;
    const start = counts + 4 * strips;
    const stride = width * 3;
    if (start + stride * height > 0xffffffff) throw new RangeError(TIFF_SIZE_ERROR);

    const data = new Uint8Array(start);
    const view = new DataView(data.buffer);
    const short = (at, value) => view.setUint16(at, value, true);
    const long = (at, value) => view.setUint32(at, value, true);
    short(0, 0x4949);
    short(2, 42);
    long(4, 8);
    short(8, entries);
    let pos = 10;
    const tag = (id, type, count, value) => {
        short(pos, id);
        short(pos + 2, type);
        long(pos + 4, count);
        long(pos + 8, value);
        pos += 12;
    };
    const SHORT = 3, LONG = 4, RATIONAL = 5;
    tag(256, LONG, 1, width);
    tag(257, LONG, 1, height);
    tag(258, SHORT, 3, bits);
    tag(259, SHORT, 1, 1); // Sin compresión
    tag(262, SHORT, 1, 2); // RGB
    tag(273, LONG, strips, strips === 1 ? start : offsets);
    tag(274, SHORT, 1, 1); // Arriba a la izquierda
    tag(277, SHORT, 1, 3);
    tag(278, LONG, 1, rows);
    tag(279, LONG, strips, strips === 1 ? stride * height : counts);
    tag(282, RATIONAL, 1, resolution);
    tag(283, RATIONAL, 1, resolution);
    tag(284, SHORT, 1, 1); // Canales contiguos
    tag(296, SHORT, 1, 1); // Sin unidad
    long(pos, 0);
    for (let i = 0; i < 3; i++) short(bits + i * 2, 8);
    long(resolution, 1);
    long(resolution + 4, 1);
    for (let i = 0; i < strips; i++) {
        long(offsets + i * 4, start + i * rows * stride);
        long(counts + i * 4, Math.min(rows, height - i * rows) * stride);
    }
    return data;
}

export class TiffWriter {
    constructor(width, height) {
        if (![width, height].every(n => Number.isSafeInteger(n) && n > 0)) {
            throw new RangeError('Dimensiones TIFF inválidas');
        }
        this.stride = width * 3;
        // Bandas de ~1 MiB. Un número par de filas alinea cada banda
        // también en imágenes de ancho impar.
        const rows = Math.min(height, 2 * Math.max(1, Math.floor(524288 / this.stride)));
        this.parts = [directory(width, height, rows, Math.ceil(height / rows))];
        this.buffer = new Uint8Array(rows * this.stride);
        this.used = 0;
        this.remaining = height;
    }

    writeRow(row) {
        if (!this.remaining || row.length !== this.stride) throw new RangeError('Fila TIFF inválida');
        this.buffer.set(row, this.used);
        this.used += this.stride;
        this.remaining--;
        if (!this.remaining || this.used === this.buffer.length) {
            // Blob conserva una copia inmutable. Se puede reutilizar la banda.
            this.parts.push(new Blob([this.buffer.subarray(0, this.used)]));
            this.used = 0;
        }
    }

    finish() {
        if (this.remaining || !this.parts) throw new Error('Estado TIFF inválido');
        const result = new Blob(this.parts, { type: 'image/tiff' });
        this.parts = this.buffer = null;
        return result;
    }
}
