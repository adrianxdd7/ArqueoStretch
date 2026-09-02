// =========================================================================
// ArqueoStretch - js/camera-controller.js
// Cámara (bajo demanda)
// Antes se pedía permiso nada más abrir la página y el stream no se cerraba
// nunca: piloto encendido y batería gastándose aunque estuvieras trabajando
// con una foto importada.
// =========================================================================
import { el } from './dom.js';
import { UIController } from './ui-controller.js';

export const CameraController = {
    stream: null,

    get isActive() { return !!this.stream; },

    async ensure() {
        if (this.stream) return true;

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            UIController.updateStatus("Este navegador no permite usar la cámara.", "error");
            return false;
        }

        try {
            this.stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } }
            });
        } catch (err) {
            const denegado = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
            UIController.updateStatus(
                denegado
                    ? "Permiso de cámara denegado. Puedes cambiarlo en los ajustes del navegador."
                    : "No se pudo acceder a la cámara de este dispositivo.",
                "error"
            );
            return false;
        }

        const video = el('videoPreview');
        video.srcObject = this.stream;
        video.classList.remove('hidden');
        el('canvasView').classList.add('hidden');
        return true;
    },

    stop() {
        if (!this.stream) return;
        this.stream.getTracks().forEach(track => track.stop());
        this.stream = null;
        const video = el('videoPreview');
        video.srcObject = null;
        video.classList.add('hidden');
        const label = el('captureBtnLabel');
        if (label) label.textContent = 'Usar la cámara';
    }
};
