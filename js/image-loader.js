// =========================================================================
// ArqueoStretch - js/image-loader.js
// Carga de imágenes
// =========================================================================
export const ImageLoader = {
    async processUploadedFile(file) {
        if (!file || file.size === 0) throw new Error("El archivo está vacío.");

        const telemetry = { size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`, isRaw: false };

        // Solo se leen los primeros bytes para detectar TIFF/RAW, en vez de
        // cargar el archivo entero en memoria dos veces.
        const head = new DataView(await file.slice(0, 4).arrayBuffer());
        if (head.byteLength >= 2) {
            const magic = head.getUint16(0);
            if (magic === 0x4949 || magic === 0x4D4D) {
                telemetry.isRaw = true;
                throw new Error("Este archivo es RAW/DNG/TIFF y el navegador no puede abrirlo. Conviértelo antes a JPG o PNG.");
            }
        }

        // imageOrientation explícito: las fotos verticales de móvil llevan
        // rotación EXIF y el valor por defecto no es igual en todos los
        // navegadores, así que podían salir tumbadas.
        let bitmap;
        try {
            bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
        } catch (err) {
            try {
                bitmap = await createImageBitmap(file);
            } catch (err2) {
                throw new Error("No se pudo abrir la imagen. ¿Es un formato que el navegador reconozca?");
            }
        }

        return { bitmap, telemetry };
    }
};
