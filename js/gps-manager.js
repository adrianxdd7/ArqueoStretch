// =========================================================================
// ArqueoStretch - js/gps-manager.js
// Geolocalización
// =========================================================================
import { el } from './dom.js';

export const GPSManager = {
    telemetry: null,

    getPrecision() {
        const value = parseInt(el('gpsPrecision').value, 10);
        return isFinite(value) ? value : 3;
    },

    requestLocation() {
        const display = el('metadataDisplay');

        if (!navigator.geolocation) {
            display.textContent = "Este navegador no puede obtener la ubicación.";
            return;
        }

        display.textContent = "Obteniendo coordenadas…";

        navigator.geolocation.getCurrentPosition(
            (position) => {
                this.telemetry = {
                    lat: position.coords.latitude,
                    lon: position.coords.longitude,
                    accuracy: position.coords.accuracy
                };
                this.refreshDisplay();
            },
            // Antes no había callback de error: si se denegaba el permiso o
            // no había señal, el cuadro se quedaba en "Esperando coordenadas..."
            // para siempre.
            (err) => {
                this.telemetry = null;
                if (err.code === err.PERMISSION_DENIED) {
                    display.textContent = "Permiso de ubicación denegado. Actívalo en los ajustes del navegador si quieres registrar las coordenadas.";
                } else if (err.code === err.TIMEOUT) {
                    display.textContent = "El GPS está tardando demasiado. Prueba a salir al exterior y vuelve a marcar la casilla.";
                } else {
                    display.textContent = "No se pudo obtener la ubicación en este momento.";
                }
            },
            { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 }
        );
    },

    refreshDisplay() {
        if (!this.telemetry) return;
        const p = this.getPrecision();
        el('metadataDisplay').textContent =
            `GPS: LAT ${this.telemetry.lat.toFixed(p)}, LON ${this.telemetry.lon.toFixed(p)}` +
            (this.telemetry.accuracy ? ` (±${Math.round(this.telemetry.accuracy)} m del sensor)` : '');
    },

    getRoundedCoords() {
        if (!this.telemetry) return null;
        const p = this.getPrecision();
        return {
            latitude: parseFloat(this.telemetry.lat.toFixed(p)),
            longitude: parseFloat(this.telemetry.lon.toFixed(p)),
            decimalPlaces: p
        };
    }
};
