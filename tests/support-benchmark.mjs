// node tests/support-benchmark.mjs
// Ensayo sintético de color, sin limpieza ni correcciones manuales.
// Las muestras de entrenamiento y evaluación no comparten píxeles.
import { computeShapeConstants, pigmentProbability } from '../worker/shape-classifier.js';

const paint = { rgb:[151, 77, 59], noise:6 };
const rock = [
    { rgb:[149, 86, 66], noise:4 }, // roca rojiza próxima a la pintura
    { rgb:[86, 83, 77], noise:5 },
    { rgb:[199, 186, 168], noise:6 },
    { rgb:[163, 132, 85], noise:5 }
];
let seed = 193;
function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed + .5) / 4294967296;
}
function pixel({rgb, noise}) {
    return rgb.map(v => {
        const z = Math.sqrt(-2*Math.log(random())) * Math.cos(2*Math.PI*random());
        return Math.max(0, Math.min(255, Math.round(v + z*noise)));
    });
}

const size = 32, width = size * (2+rock.length);
const data = new Uint8ClampedArray(width * size * 4);
function makeMark(tone,i) {
    for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
        data.set([...pixel(tone),255], 4*(y*width + i*size + x));
    }
    return { x:i*size, y:0, w:size, h:size };
}
const marks = [paint,...rock].map(makeMark);

for (const [scenario, tones] of [
    ['Cuatro tonos representados', rock],
    ['Roca rojiza más oscura', [{ rgb:[142,79,59], noise:4 }, ...rock.slice(1)]],
    ['Un tono idéntico a la pintura', [paint,...rock.slice(1)]]
]) {
    const sets = [marks.slice(1)];
    if (tones !== rock) {
        // Añadir una quinta marca de ese tono y evaluar exactamente los mismos píxeles.
        const saved = seed;
        seed = 1207;
        sets.push([...sets[0],makeMark(tones[0],marks.length)]);
        seed = saved;
    }
    const models = sets.flatMap(soporte => [false,true].map(multiSupport => ({
        multiSupport, marks:soporte.length, tp:0, fp:0, unknown:0,
        shape:computeShapeConstants(data,width,size,{ pintura:[marks[0]], soporte },multiSupport)
    })));
    for (let i=0; i<100000; i++) {
        const positive = i<10000;
        const rgb = pixel(positive ? paint : tones[i%tones.length]);
        for (const model of models) {
            const p = pigmentProbability(model.shape,...rgb);
            if (p === null) model.unknown++;
            else if (p >= .5) model[positive ? 'tp' : 'fp']++;
        }
    }
    console.log(scenario);
    console.table(models.map(({multiSupport,marks,tp,fp,unknown}) => ({
        modo:multiSupport ? 'Multicolor' : 'Clásico', marcas:marks,
        pinturaRecuperada:tp, rocaIncluida:fp, sinClasificar:unknown,
        sensibilidad:(100*tp/10000).toFixed(2)+'%',
        falsosPositivos:(100*fp/90000).toFixed(2)+'%',
        precision:(100*tp/(tp+fp)).toFixed(2)+'%'
    })));
}
