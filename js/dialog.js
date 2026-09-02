// =========================================================================
// ArqueoStretch - js/dialog.js
// Diálogos propios (sustituyen a alert / confirm / prompt)
// Los diálogos nativos se ven mal en móvil, algunos navegadores los bloquean
// y rompen el estilo de la aplicación.
// =========================================================================
export const Dialog = {
    activeResolve: null,
    lastFocus: null,

    _build(opts) {
        const backdrop = document.createElement('div');
        backdrop.className = 'dialog';
        backdrop.setAttribute('role', 'dialog');
        backdrop.setAttribute('aria-modal', 'true');

        const box = document.createElement('div');
        box.className = 'dialog__box';

        if (opts.title) {
            const h = document.createElement('h3');
            h.className = 'dialog__title';
            h.textContent = opts.title;
            box.appendChild(h);
        }

        const p = document.createElement('p');
        p.className = 'dialog__text';
        p.textContent = opts.message;
        box.appendChild(p);

        let input = null;
        if (opts.withInput) {
            input = document.createElement('input');
            input.type = 'text';
            input.className = 'input';
            input.value = opts.defaultValue || '';
            if (opts.placeholder) input.placeholder = opts.placeholder;
            box.appendChild(input);
        }

        const actions = document.createElement('div');
        actions.className = 'dialog__actions';

        let cancelBtn = null;
        if (opts.withCancel) {
            cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'btn';
            cancelBtn.textContent = opts.cancelLabel || 'Cancelar';
            actions.appendChild(cancelBtn);
        }

        const okBtn = document.createElement('button');
        okBtn.type = 'button';
        okBtn.className = opts.danger ? 'btn btn--danger' : 'btn btn--primary';
        okBtn.textContent = opts.okLabel || 'Aceptar';
        actions.appendChild(okBtn);

        box.appendChild(actions);
        backdrop.appendChild(box);

        return { backdrop, okBtn, cancelBtn, input };
    },

    _show(opts) {
        return new Promise((resolve) => {
            this.lastFocus = document.activeElement;
            const { backdrop, okBtn, cancelBtn, input } = this._build(opts);

            const close = (result) => {
                document.removeEventListener('keydown', onKey, true);
                backdrop.remove();
                if (this.lastFocus && this.lastFocus.focus) this.lastFocus.focus();
                resolve(result);
            };

            const accept = () => close(opts.withInput ? (input.value.trim() || null) : true);
            const cancel = () => close(opts.withInput ? null : false);

            const onKey = (e) => {
                if (e.key === 'Escape') { e.preventDefault(); cancel(); }
                if (e.key === 'Enter' && (opts.withInput || document.activeElement === okBtn)) {
                    e.preventDefault(); accept();
                }
                // Ciclo de foco simple dentro del diálogo
                if (e.key === 'Tab') {
                    const focusables = backdrop.querySelectorAll('button, input');
                    if (!focusables.length) return;
                    const first = focusables[0];
                    const last = focusables[focusables.length - 1];
                    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
                }
            };

            okBtn.addEventListener('click', accept);
            if (cancelBtn) cancelBtn.addEventListener('click', cancel);
            backdrop.addEventListener('mousedown', (e) => { if (e.target === backdrop) cancel(); });
            document.addEventListener('keydown', onKey, true);

            document.body.appendChild(backdrop);
            (input || okBtn).focus();
            if (input) input.select();
        });
    },

    alert(message, title) {
        return this._show({ message, title: title || 'Aviso', withCancel: false });
    },

    confirm(message, title, opts) {
        return this._show({
            message,
            title: title || 'Confirmar',
            withCancel: true,
            danger: !!(opts && opts.danger),
            okLabel: (opts && opts.okLabel) || 'Aceptar'
        });
    },

    prompt(message, defaultValue, title) {
        return this._show({
            message,
            title: title || 'Introduce un nombre',
            withInput: true,
            withCancel: true,
            defaultValue
        });
    }
};
