const rawName = /\.(?:dng|arw|srf|sr2|cr2|cr3|crw|nef|nrw|orf|raf|rw2|pef|srw|rwl|3fr|iiq|raw)$/i;
const tiffName = /\.tiff?$/i;
const messages = {
    RAW: 'No se pudo revelar este RAW. Comprueba el formato y el modelo de cámara.',
    TIFF: 'No se pudo abrir este TIFF. Prueba con RGB o gris de 8 o 16 bits por canal.',
    size: 'La imagen supera el límite de importación de 100 Mpx.'
};

async function detect(file) {
    if (rawName.test(file.name)) return 'RAW';
    const head = new DataView(await file.slice(0, 8).arrayBuffer());
    if (head.byteLength >= 8 && [0x4949, 0x4d4d].includes(head.getUint16(0))) {
        const le = head.getUint16(0) === 0x4949;
        // Un DNG puede traer una previsualización TIFF como primera página.
        // Si el sistema ha perdido la extensión, identificar DNGVersion.
        const pos = head.getUint32(4, le);
        if (pos >= 8 && pos < file.size && head.getUint16(2, le) === 42) {
            const tags = new DataView(await file.slice(pos, pos + 2 + 65535 * 12).arrayBuffer());
            for (let i = 2; i + 12 <= tags.byteLength && i < 2 + tags.getUint16(0, le) * 12; i += 12) {
                if (tags.getUint16(i, le) === 50706) return 'RAW';
            }
        }
        return 'TIFF';
    }
    return tiffName.test(file.name) || file.type === 'image/tiff' ? 'TIFF' : null;
}

function convert(file, format, signal) {
    if (format === 'RAW' && !self.crossOriginIsolated) {
        throw new Error('Para abrir RAW, abre la web en una pestaña independiente y recarga.');
    }
    const worker = new Worker(new URL('../worker/photo-import.js', import.meta.url), { type: 'module' });
    let timer, cancel;
    return new Promise((resolve, reject) => {
        cancel = () => reject(new DOMException('Cancelado', 'AbortError'));
        if (signal?.aborted) return cancel();
        signal?.addEventListener('abort', cancel, { once: true });
        const fail = code => reject(new Error(messages[code] || messages[format]));
        timer = setTimeout(() => fail(format), 120000);
        worker.onerror = () => fail(format);
        worker.onmessage = ({ data }) => data.source ? resolve(data) : fail(data.error);
        worker.postMessage({ file, format });
    }).finally(() => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', cancel);
        worker.terminate();
    });
}

export const ImageLoader = {
    accepts(file) {
        return !!file && (file.type.startsWith('image/') || rawName.test(file.name) || tiffName.test(file.name));
    },

    async processUploadedFile(file, signal, progress) {
        if (!file || file.size === 0) throw new Error("El archivo está vacío.");
        const format = await detect(file);
        let source = file, label = '';
        const input = { decoder: format || 'browser' };
        if (format) {
            progress?.(format === 'RAW' ? 'Revelando RAW…' : 'Abriendo TIFF…');
            const result = await convert(file, format, signal);
            source = result.source;
            if (format === 'TIFF') input.bitsPerSample = result.bits;
            label = format === 'RAW' ? 'RAW → RGB 8 bit' : 'TIFF ' + result.bits + ' bit → RGB 8 bit';
        }
        const telemetry = { size: (file.size / 1048576).toFixed(2) + ' MB' + (label ? ' · ' + label : '') };
        let bitmap;
        try {
            bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
        } catch {
            try { bitmap = await createImageBitmap(source); }
            catch { throw new Error("No se pudo abrir la imagen. ¿Es un formato que el navegador reconozca?"); }
        }
        return { bitmap, telemetry, source, label, input };
    }
};
