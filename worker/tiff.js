// TIFF clásico por bandas, primera página. Cada banda se descomprime con
// el límite de su tamaño real, incluso cuando la cabecera está dañada.
function check(ok) {
    if (!ok) throw new Error('TIFF');
}

function packBits(bytes, out) {
    let i = 0, pos = 0;
    while (i < bytes.length && pos < out.length) {
        const cmd = bytes[i++];
        if (cmd === 128) continue;
        const n = cmd < 128 ? cmd + 1 : 257 - cmd;
        check(pos + n <= out.length && i + (cmd < 128 ? n : 1) <= bytes.length);
        if (cmd < 128) {
            out.set(bytes.subarray(i, i + n), pos);
            i += n;
        } else out.fill(bytes[i++], pos, pos + n);
        pos += n;
    }
    check(pos === out.length);
}

function lzw(bytes, out) {
    // TIFF LZW, códigos de 9 a 12 bits en orden MSB, cambio anticipado.
    const parent = new Uint16Array(4096);
    const suffix = new Uint8Array(4096);
    const stack = new Uint8Array(4097);
    let next = 258, bits = 9, previous = -1, pos = 0, first = 0;
    let buffer = 0, available = 0, i = 0;
    while (pos < out.length) {
        while (available < bits) {
            check(i < bytes.length);
            buffer = (buffer << 8) | bytes[i++];
            available += 8;
        }
        available -= bits;
        const code = (buffer >>> available) & ((1 << bits) - 1);
        if (code === 256) { next = 258; bits = 9; previous = -1; continue; }
        check(code !== 257 && code <= next && (previous >= 0 || code < 256));
        let current = code, n = 0;
        if (code === next) { stack[n++] = first; current = previous; }
        while (current >= 258) {
            stack[n++] = suffix[current];
            current = parent[current];
        }
        first = current;
        check(pos + n < out.length);
        out[pos++] = first;
        while (n) out[pos++] = stack[--n];
        if (previous >= 0 && next < 4096) {
            parent[next] = previous;
            suffix[next++] = first;
            if (next === (1 << bits) - 1 && bits < 12) bits++;
        }
        previous = code;
    }
}

async function unpack(bytes, compression, size) {
    if (compression === 1) {
        check(bytes.length >= size);
        return bytes.subarray(0, size);
    }
    const out = new Uint8Array(size);
    if (compression === 5) lzw(bytes, out);
    else if (compression === 32773) packBits(bytes, out);
    else {
        check(compression === 8 || compression === 32946);
        const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
        let pos = 0;
        try {
            for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                out.set(value, pos);
                pos += value.length;
            }
            check(pos === size);
        } finally { await reader.cancel(); }
    }
    return out;
}

export async function decodeTiff(buffer, checkSize) {
    const view = new DataView(buffer);
    const le = view.getUint16(0) === 0x4949;
    const u16 = at => view.getUint16(at, le);
    const u32 = at => view.getUint32(at, le);
    check((le || u16(0) === 0x4d4d) && u16(2) === 42);
    const base = u32(4), count = u16(base);
    check(base >= 8 && base + 6 + count * 12 <= buffer.byteLength);
    const tags = new Map();
    for (let i = 0; i < count; i++) {
        const at = base + 2 + i * 12;
        tags.set(u16(at), at);
    }
    function values(tag, fallback) {
        const at = tags.get(tag);
        if (!at) return [fallback];
        const type = u16(at + 2), n = u32(at + 4);
        const stride = type === 3 ? 2 : 4;
        check((type === 3 || type === 4) && n > 0 && n <= 100000);
        const start = n * stride <= 4 ? at + 8 : u32(at + 8);
        check(start + n * stride <= buffer.byteLength);
        return Array.from({length: n}, (_, i) => stride === 2 ? u16(start + i * 2) : u32(start + i * 4));
    }
    const get = (tag, fallback) => values(tag, fallback)[0];
    const w = get(256), h = get(257), samples = get(277, 1);
    checkSize(w, h);
    const photo = get(262), gray = photo === 0 || photo === 1;
    const colorChannels = gray ? 1 : 3;
    const bits = get(258), bytes = bits / 8;
    const alpha = samples === colorChannels + 1;
    const alphaType = get(338, 2);
    const orientation = get(274, 1), rotate = orientation >= 5;
    const compression = get(259, 1), predictor = get(317, 1);
    check(!tags.has(50706) && (gray || photo === 2) && (samples === colorChannels || alpha));
    check((bits === 8 || bits === 16) && values(258).every(b => b === bits));
    check(values(339, 1).every(v => v === 1) && get(284, 1) === 1 && get(266, 1) === 1);
    check(orientation >= 1 && orientation <= 8 && (predictor === 1 || predictor === 2));
    const rows = get(278, h), offsets = values(273), sizes = values(279);
    check(rows > 0 && offsets.length === Math.ceil(h / rows) && sizes.length === offsets.length);
    const width = rotate ? h : w, height = rotate ? w : h;
    const colors = alpha ? 4 : 3;
    const data = new Uint8Array(width * height * colors);
    const max = bits === 8 ? 255 : 65535;
    const pixel = new Uint16Array(samples);
    const flipX = [2,3,6,7].includes(orientation);
    const flipY = [3,4,7,8].includes(orientation);
    for (let s = 0; s < offsets.length; s++) {
        const end = Math.min(h, (s + 1) * rows);
        const size = (end - s * rows) * w * samples * bytes;
        check(offsets[s] > 0 && sizes[s] > 0);
        const src = await unpack(new Uint8Array(buffer, offsets[s], sizes[s]), compression, size);
        let k = 0;
        for (let y = s * rows; y < end; y++) {
            pixel.fill(0);
            for (let x = 0; x < w; x++) {
                for (let c = 0; c < samples; c++) {
                    const value = bytes === 1 ? src[k] : (src[k + (le ? 1 : 0)] << 8) | src[k + (le ? 0 : 1)];
                    pixel[c] = (value + (predictor === 2 ? pixel[c] : 0)) & max;
                    k += bytes;
                }
                const X = rotate ? y : x, Y = rotate ? x : y;
                let dst = ((flipY ? height - 1 - Y : Y) * width + (flipX ? width - 1 - X : X)) * colors;
                const opacity = alpha ? pixel[colorChannels] : max;
                const scale = alpha && alphaType === 1 && opacity ? 255 / opacity : 255 / max;
                for (let c = 0; c < 3; c++) {
                    const value = gray ? pixel[0] : pixel[c];
                    data[dst++] = Math.min(255, Math.round((photo === 0 ? max - value : value) * scale));
                }
                if (alpha) data[dst] = Math.round(opacity * 255 / max);
            }
        }
    }
    return { width, height, colors, data, bits };
}
