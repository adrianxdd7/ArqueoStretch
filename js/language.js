import { messages, languages } from './translations.js';

// Solo se traducen textos de la aplicación. Los códigos de filtro y los
// valores de los controles conservan su formato para exportar y compartir.
export function translate(key, lang) {
    if (lang === 'es' || !languages.includes(lang)) return key;
    const column = languages.indexOf(lang);
    const word = s => messages[s]?.[column] ?? s;
    if (Object.hasOwn(messages, key)) return word(key);
    return key
        .replace(/^(\d+) zonas?$/, (_, n) => n === '1' ? word('1 zona') : word('0 zonas').replace('0', n))
        .replace(/^(\d+ × \d+), completa$/, (_, size) => size + ', ' + word('completa'))
        .replace(/^Imagen (\d+)$/, (_, n) => word('Imagen (.png, .jpg o .tif)').split(' (')[0] + ' ' + n)
        .replace(/^Exportando a (.+)$/, (_, size) => word('Exportando a') + ' ' + size)
        .replace(/^Vista a (.+?) para ir rápido\. Al exportar en PNG se usan los (.+?) Mpx completos\.$/,
            (_, size, mp) => word('Vista previa') + ' ' + size + ' · PNG ' + mp + ' MP')
        .replace(/^Vista reducida a (.+)$/, (_, size) => word('Vista reducida a') + ' ' + size)
        .replace(/^Configuración "(.+)" (guardada|aplicada|eliminada)\.$/, (_, name, verb) =>
            word('Configuración') + ' «' + name + '» ' + word(verb) + '.')
        .replace(/^Ya existe una configuración llamada "(.+)"\. ¿Quieres sobrescribirla\?$/, (_, name) => '«' + name + '» · ' + word('¿Sobrescribir?'))
        .replace(/^¿Seguro que quieres eliminar la configuración "(.+)"\?$/, (_, name) => '«' + name + '» · ' + word('¿Eliminar?'))
        .replace(/^Muestras de pintura y soporte de (\d+) y (\d+) píxeles\. Un (\d+) % .*? Un (\d+) % .*? Un (\d+) % .+$/,
            (_, p, r, paint, mixed, unknown) => word('Pintura y soporte') + ' (' + p + ' / ' + r + ' px) · ' +
                word('PINTURA') + ' ' + paint + '% · ' + word('Ambiguo') + ' ' + mixed + '% · ' + word('Sin clasificar') + ' ' + unknown + '%')
        .replace(/^([A-Za-z]+) · (.+)$/, (_, id, label) => word(id) + ' · ' + word(label));
}

export function t(text) {
    return translate(text, document.documentElement.lang);
}

export function initLanguage() {
    const key = 'arqueostretch_language';
    const sources = new WeakMap();
    const attrs = ['title', 'placeholder', 'aria-label'];
    let language = 'es';

    function localise(node, attr) {
        const value = attr ? node.getAttribute(attr) : node.data;
        if (!value?.trim()) return;
        const memory = sources.get(node) || {};
        const last = memory[attr];
        const src = last?.shown === value ? last.source : value;
        const norm = src.trim().replace(/\s+/g,' ');
        const converted = translate(norm, language);
        const shown = converted === norm ? src : src.replace(src.trim(), () => converted);
        if (shown !== value) {
            memory[attr] = { source: src, shown };
            sources.set(node, memory);
            if (attr) node.setAttribute(attr, shown);
            else node.data = shown;
        }
    }

    function visit(node) {
        if (node.nodeType === 3) {
            if (node.parentElement?.closest('script,style,textarea,[translate=no],#guideTitle,#guideText,#guideNext,#favSelectPro option:not([value=""]),#favSelectSimple option:not([value=""])')) return;
            localise(node);
        } else if (node.nodeType === 1) {
            for (const attr of attrs) if (node.hasAttribute(attr)) localise(node, attr);
            for (const child of node.childNodes) visit(child);
        }
    }

    const select = document.getElementById('language');
    const pageTitle = document.title;
    function apply(value) {
        language = languages.includes(value) ? value : 'es';
        document.documentElement.lang = language;
        select.value = language;
        document.getElementById('langCode').textContent = language.toUpperCase();
        document.title = t(pageTitle);
        document.documentElement.style.setProperty('--intensity-title', JSON.stringify(t('Intensidad')));
        visit(document.body);
    }
    try { language = localStorage.getItem(key) || 'es'; } catch {}
    apply(language);
    select.onchange = () => {
        apply(select.value);
        try { localStorage.setItem(key, language); } catch {}
    };
    // Los mensajes de estado, menús y etiquetas se actualizan de forma asíncrona.
    new MutationObserver(records => {
        if (language === 'es') return;
        for (const entry of records) {
            if (entry.type === 'attributes') localise(entry.target, entry.attributeName);
            else if (entry.type === 'characterData') visit(entry.target);
            else for (const node of entry.addedNodes) visit(node);
        }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributeFilter: attrs });
}
