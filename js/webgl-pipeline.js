import { buildLevelsLut } from '../worker/stretch.js';

// =========================================================================
// ArqueoStretch - js/webgl-pipeline.js
// Pipeline de GPU (WebGL2)
// =========================================================================
export const WebGL2Pipeline = {
    gl: null, program: null, texture: null, vao: null,
    uniforms: {},
    lost: false,
    levelsTexture: null,
    lastTextureSource: null,
    maxTextureSize: 4096,

    vertexShaderSource: `#version 300 es
        in vec2 position; out vec2 vTexCoord;
        void main() {
            vTexCoord = position * 0.5 + 0.5;
            vTexCoord.y = 1.0 - vTexCoord.y;
            gl_Position = vec4(position, 0.0, 1.0);
        }`,

    fragmentShaderSource: `#version 300 es
        precision highp float;
        in vec2 vTexCoord; out vec4 fragColor;
        uniform highp sampler2D uTexture;
        uniform highp sampler2D uLut;
        uniform bool uUseLut;
        uniform vec3 uLevels;

        vec3 applyLevels(vec3 color) {
            float range = max(uLevels.z - uLevels.x, 1e-5);
            vec3 outputColor = clamp((color - uLevels.x) / range, 0.0, 1.0);
            return pow(outputColor, vec3(1.0 / uLevels.y));
        }

        float lookup(float value) {
            return texelFetch(uLut, ivec2(int(round(value * 255.0)), 0), 0).r;
        }

        void main() {
            if (uUseLut) {
                // La misma tabla de 256 niveles que el PNG, después de redondear.
                ivec2 p = ivec2(gl_FragCoord.xy);
                p.y = textureSize(uTexture, 0).y - 1 - p.y;
                vec3 rgb = texelFetch(uTexture, p, 0).rgb;
                fragColor = vec4(lookup(rgb.r), lookup(rgb.g), lookup(rgb.b), 1.0);
            } else {
                fragColor = vec4(applyLevels(texture(uTexture, vTexCoord).rgb), 1.0);
            }
        }`,

    init(canvasElement, callbacks = {}) {
        this.gl = canvasElement.getContext('webgl2', {
            alpha: false,
            antialias: false,
            // Sin esto, leer el canvas para exportar puede devolver una
            // imagen en negro: el navegador puede vaciar el buffer en cuanto
            // termina de componer el fotograma.
            preserveDrawingBuffer: true,
            powerPreference: "high-performance"
        });

        if (!this.gl) {
            throw new Error("Tu navegador no soporta WebGL2, que es lo que ArqueoStretch usa para mostrar y exportar las imágenes. Prueba con una versión más reciente de Chrome, Firefox, Edge o Safari.");
        }

        this.events?.abort();
        this.events = new AbortController();
        const options = { signal: this.events.signal };
        canvasElement.addEventListener('webglcontextlost', event => {
            event.preventDefault();
            this.lost = true;
            this.invalidateTexture();
            callbacks.lost?.();
        }, options);
        canvasElement.addEventListener('webglcontextrestored', () => {
            try {
                this.createResources();
                this.lost = false;
                callbacks.restored?.();
            } catch (error) {
                this.lost = true;
                console.error(error);
                callbacks.failed?.();
            }
        }, options);
        this.createResources();
        this.lost = false;
    },

    createResources() {
        const gl = this.gl;
        const vs = this.compileShader(gl.VERTEX_SHADER, this.vertexShaderSource);
        const fs = this.compileShader(gl.FRAGMENT_SHADER, this.fragmentShaderSource);

        this.program = gl.createProgram();
        gl.attachShader(this.program, vs);
        gl.attachShader(this.program, fs);
        gl.linkProgram(this.program);

        // Antes no se comprobaba nada: si el enlazado fallaba, la aplicación
        // arrancaba "bien" y simplemente no dibujaba nunca.
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            const log = gl.getProgramInfoLog(this.program);
            throw new Error("No se pudieron preparar los shaders de la tarjeta gráfica. Detalle técnico: " + log);
        }

        gl.deleteShader(vs);
        gl.deleteShader(fs);

        // Ninguna previsualización puede superar este tamaño en ninguna de
        // sus dos dimensiones, o la textura falla y no se dibuja nada. En
        // móviles antiguos suele ser 4096; en equipos de sobremesa, 16384.
        this.maxTextureSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),
            gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), ...gl.getParameter(gl.MAX_VIEWPORT_DIMS)) || 4096;

        const uniformKeys = ["uLevels", "uLut", "uUseLut"];
        uniformKeys.forEach(key => {
            this.uniforms[key] = gl.getUniformLocation(this.program, key);
        });

        const vertices = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

        this.vao = gl.createVertexArray();
        gl.bindVertexArray(this.vao);
        const posAttr = gl.getAttribLocation(this.program, "position");
        gl.enableVertexAttribArray(posAttr);
        gl.vertexAttribPointer(posAttr, 2, gl.FLOAT, false, 0, 0);

        this.levelsTexture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.levelsTexture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, 256, 1);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.activeTexture(gl.TEXTURE0);
        this.texture = gl.createTexture();
        this.textureWidth = this.textureHeight = 0;
        this.lastTextureSource = null;
    },

    compileShader(type, source) {
        const gl = this.gl;
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            const log = gl.getShaderInfoLog(shader);
            gl.deleteShader(shader);
            throw new Error("Error compilando el shader de la tarjeta gráfica. Detalle técnico: " + log);
        }
        return shader;
    },

    invalidateTexture() {
        this.lastTextureSource = null;
    },

    render(imageData, structural, levels) {
        if (!this.gl || this.lost || this.gl.isContextLost() || !imageData || imageData.width === 0 || imageData.height === 0) return;
        const gl = this.gl;
        gl.viewport(0, 0, imageData.width, imageData.height);
        gl.useProgram(this.program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);

        if (this.lastTextureSource !== imageData) {
            const { width, height, data } = imageData;
            if (width === this.textureWidth && height === this.textureHeight) {
                gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
            } else {
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
                this.textureWidth = width;
                this.textureHeight = height;
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            }
            this.lastTextureSource = imageData;
        }

        gl.uniform3f(this.uniforms.uLevels, levels.black / 255.0, levels.gamma, levels.white / 255.0);
        gl.uniform1i(this.uniforms.uLut, 1);
        gl.uniform1i(this.uniforms.uUseLut, structural ? 1 : 0);
        if (structural) {
            const lut = buildLevelsLut(levels) || Uint8Array.from({ length: 256 }, (_, i) => i);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, this.levelsTexture);
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RED, gl.UNSIGNED_BYTE, lut);
            gl.activeTexture(gl.TEXTURE0);
        }

        gl.bindVertexArray(this.vao);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
};
