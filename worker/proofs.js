// Las muestras solo sirven para comparar. Nunca alimentan la exportación.
import { computeConstants, applyConstants, buildLevelsLut } from './stretch.js';
import { applyStructuralScaled, structuralAmount, structuralScales } from './structural-filters.js';
import { percentToValue } from '../js/intensity-scale.js';

self.onmessage = ({ data }) => {
    const { image, filters, percent, levels, roi, scale, request } = data;
    const { width: w, height: h, data: src } = image;
    const lut = buildLevelsLut(levels);
    for (const filter of filters) {
        try {
            const out = new Uint8ClampedArray(src.length);
            const intensity = percentToValue(percent, filter);
            if (filter === 'original') {
                out.set(src);
            } else if (filter === 'dog' || filter === 'unsharp_mask') {
                applyStructuralScaled(src, w, h, 0, h, out, 4, filter,
                    structuralAmount(filter, intensity), lut, structuralScales(filter, scale));
            } else {
                const k = data.constants?.filter === filter ? data.constants
                    : computeConstants(src, w, h, filter, intensity, roi);
                applyConstants(src, out, w * h, k, 4, lut);
            }
            self.postMessage({ request, filter, image: new ImageData(out, w, h) }, [out.buffer]);
        } catch (error) {
            self.postMessage({ request, filter, error: error.message });
        }
    }
};
