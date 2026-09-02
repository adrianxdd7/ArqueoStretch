// =========================================================================
// ArqueoStretch - js/webgl-pipeline.js
// Pipeline de GPU (WebGL2)
// =========================================================================
export const WebGL2Pipeline = {
    gl: null, program: null, texture: null, vao: null,
    uniforms: {},
    lastTextureSource: null,
    maxTextureSize: 4096,
    canvasElement: null,
    contextLost: false,
    _listenersAttached: false,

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
        uniform sampler2D uTexture; uniform vec2 uResolution;
        uniform int uFilterMode; uniform vec3 uLevels; uniform float uFilterAmount;

        vec3 applyLevels(vec3 color) {
            float range = max(uLevels.z - uLevels.x, 1e-5);
            vec3 outputColor = clamp((color - uLevels.x) / range, 0.0, 1.0);
            return pow(outputColor, vec3(1.0 / uLevels.y));
        }

        vec3 getGaussianBlur(vec2 coord, float radiusScale) {
            vec2 texelSize = vec2(1.0) / uResolution;
            vec3 accum = vec3(0.0); float totalWeight = 0.0;
            float kernel[5] = float[](0.0625, 0.25, 0.375, 0.25, 0.0625);
            for (int i = -2; i <= 2; i++) {
                for (int j = -2; j <= 2; j++) {
                    vec2 offset = vec2(float(i), float(j)) * texelSize * radiusScale;
                    float weight = kernel[i + 2] * kernel[j + 2];
                    accum += texture(uTexture, clamp(coord + offset, vec2(0.0), vec2(1.0))).rgb * weight;
                    totalWeight += weight;
                }
            }
            return accum / totalWeight;
        }

        void main() {
            vec3 baseColor = texture(uTexture, vTexCoord).rgb;
            vec3 finalColor = baseColor;
            if (uFilterMode == 1) {
                vec3 blurFine = getGaussianBlur(vTexCoord, 1.2);
                vec3 blurCoarse = getGaussianBlur(vTexCoord, 4.0);
                float lumaFine = dot(blurFine, vec3(0.299, 0.587, 0.114));
                float lumaCoarse = dot(blurCoarse, vec3(0.299, 0.587, 0.114));
                finalColor = vec3((lumaFine - lumaCoarse) * uFilterAmount + 0.5);
            } else if (uFilterMode == 2) {
                vec3 blurred = getGaussianBlur(vTexCoord, 1.8);
                finalColor = baseColor + ((baseColor - blurred) * uFilterAmount);
            }
            fragColor = vec4(applyLevels(finalColor), 1.0);
        }`,

    init(canvasElement) {
        this.canvasElement = canvasElement;
        this.contextLost = false;

        // El navegador puede liberar el contexto WebGL bajo presión de
        // memoria de la GPU: algo real aquí, en móvil, procesando imágenes
        // de decenas de megapíxeles. Sin escuchar "webglcontextlost" y sin
        // preventDefault(), el contexto se pierde para siempre y el lienzo
        // se queda en negro sin ningún aviso. Los listeners se enganchan
        // una sola vez; "webglcontextrestored" vuelve a llamar a init() para
        // reconstruir programa, buffers y textura sobre el mismo contexto
        // que el navegador reactiva.
        if (!this._listenersAttached) {
            this._listenersAttached = true;

            canvasElement.addEventListener('webglcontextlost', (event) => {
                event.preventDefault();
                this.contextLost = true;
                canvasElement.dispatchEvent(new CustomEvent('arqueostretch:gl-context-lost'));
            }, false);

            canvasElement.addEventListener('webglcontextrestored', () => {
                try {
                    this.init(canvasElement);
                    canvasElement.dispatchEvent(new CustomEvent('arqueostretch:gl-context-restored'));
                } catch (err) {
                    canvasElement.dispatchEvent(new CustomEvent('arqueostretch:gl-context-restore-failed', { detail: err }));
                }
            }, false);
        }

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
        this.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;

        const uniformKeys = ["uResolution", "uFilterMode", "uLevels", "uFilterAmount"];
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

        this.texture = gl.createTexture();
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

    render(imageData, filterMode, levels, filterAmount) {
        if (this.contextLost || !this.gl || !imageData || imageData.width === 0 || imageData.height === 0) return;
        const gl = this.gl;
        gl.viewport(0, 0, imageData.width, imageData.height);
        gl.useProgram(this.program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);

        if (this.lastTextureSource !== imageData) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, imageData.width, imageData.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, imageData.data);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            // Sin CLAMP_TO_EDGE el modo por defecto es REPEAT, y el desenfoque
            // de DoG/Unsharp traía píxeles del lado opuesto de la imagen:
            // aparecía un marco de artefactos alrededor de toda la foto que
            // se podía confundir con trazos reales.
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            this.lastTextureSource = imageData;
        }

        gl.uniform2f(this.uniforms["uResolution"], imageData.width, imageData.height);
        gl.uniform1i(this.uniforms["uFilterMode"], filterMode);
        gl.uniform3f(this.uniforms["uLevels"], levels.black / 255.0, levels.gamma, levels.white / 255.0);
        gl.uniform1f(this.uniforms["uFilterAmount"], filterAmount);

        gl.bindVertexArray(this.vao);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
};
