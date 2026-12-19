// =========================================================================
// ArqueoStretch - js/histogram-controller.js
// Histograma
// =========================================================================
import { el } from './dom.js';

export const HistogramController = {
    // Muestra del resultado renderizado, después de los niveles y los filtros GPU.
    // Evita descargar una textura de muchos megapíxeles en cada movimiento.
    STEP: 1,
    schedule() {
        clearTimeout(this.timer);
        if (!el('histogramCanvas')?.clientWidth) return;
        this.timer = setTimeout(() => {
            const src = el('canvasView');
            if (!src.width || !src.height || !el('histogramCanvas').clientWidth) return;
            const sample = document.createElement('canvas');
            const ratio = Math.min(1, 960 / Math.max(src.width, src.height));
            sample.width = Math.max(1, Math.round(src.width * ratio));
            sample.height = Math.max(1, Math.round(src.height * ratio));
            const ctx = sample.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(src, 0, 0, sample.width, sample.height);
            this.draw(ctx.getImageData(0, 0, sample.width, sample.height));
        }, 90);
    },

    draw(imageData) {
        if (!imageData || imageData.width === 0 || imageData.height === 0) return;
        const canvas = el('histogramCanvas');
        if (!canvas || canvas.clientWidth === 0) return;

        // Se dibuja a la resolución real del dispositivo: en pantallas
        // HiDPI un canvas a 1x se ve borroso, que es de los detalles que más
        // delatan una interfaz sin acabar.
        const ctx = canvas.getContext('2d');
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight || 82;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const data = imageData.data;
        const len = data.length;
        const hist = new Int32Array(256);
        const stride = 4 * this.STEP;

        let minLuma = 255, maxLuma = 0, sumLuma = 0, sumSqLuma = 0, sampled = 0;

        for (let i = 0; i < len; i += stride) {
            const luma = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
            hist[Math.min(255, Math.max(0, Math.round(luma)))]++;
            if (luma < minLuma) minLuma = luma;
            if (luma > maxLuma) maxLuma = luma;
            sumLuma += luma;
            sumSqLuma += luma * luma;
            sampled++;
        }

        if (sampled === 0) return;

        const mean = sumLuma / sampled;
        const variance = (sumSqLuma / sampled) - (mean * mean);
        const stdDev = Math.sqrt(Math.max(0, variance));

        el('lblMean').textContent = mean.toFixed(1);
        el('lblStd').textContent = stdDev.toFixed(1);
        el('lblMin').textContent = Math.round(minLuma);
        el('lblMax').textContent = Math.round(maxLuma);

        let maxVal = 0;
        for (let i = 1; i < 255; i++) { if (hist[i] > maxVal) maxVal = hist[i]; }
        if (maxVal === 0) maxVal = 1;

        ctx.clearRect(0, 0, w, h);
        const binWidth = w / 256;

        // Relleno del color del icono, con la cresta marcada un tono por
        // encima para que la forma del histograma se lea de un vistazo.
        ctx.fillStyle = "rgba(176, 42, 42, 0.68)";
        for (let i = 0; i < 256; i++) {
            const binHeight = (hist[i] / maxVal) * (h - 2);
            if (binHeight > 0) ctx.fillRect(i * binWidth, h - binHeight, Math.max(binWidth, 0.6), binHeight);
        }

        ctx.strokeStyle = "rgba(255, 152, 144, 0.95)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < 256; i++) {
            const y = h - (hist[i] / maxVal) * (h - 2);
            if (i === 0) ctx.moveTo(0, y); else ctx.lineTo(i * binWidth, y);
        }
        ctx.stroke();
    }
};
