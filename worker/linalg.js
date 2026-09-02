// =========================================================================
// ArqueoStretch - worker/linalg.js
// Descomposición en autovalores/autovectores de una matriz simétrica 3x3
// (algoritmo de Jacobi por rotaciones). La usan tanto el cálculo de la
// matriz de estiramiento (stretch.js, sobre la covarianza de color) como el
// clasificador pintura/soporte (shape-classifier.js, para invertir la
// covarianza de cada clase).
// =========================================================================

export function jacobiEigenDecomposition(A) {
    const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const M = [[A[0][0], A[0][1], A[0][2]], [A[1][0], A[1][1], A[1][2]], [A[2][0], A[2][1], A[2][2]]];
    const maxIterations = 50, tolerance = 1e-10;

    for (let iter = 0; iter < maxIterations; iter++) {
        let p = 0, q = 1, maxVal = Math.abs(M[0][1]);
        if (Math.abs(M[0][2]) > maxVal) { maxVal = Math.abs(M[0][2]); p = 0; q = 2; }
        if (Math.abs(M[1][2]) > maxVal) { maxVal = Math.abs(M[1][2]); p = 1; q = 2; }
        if (maxVal < tolerance) break;

        const theta = (M[q][q] - M[p][p]) / (2.0 * M[p][q]);
        let t = Math.sign(theta) / (Math.abs(theta) + Math.sqrt(1.0 + theta * theta));
        if (theta === 0) t = 1.0;

        const c = 1.0 / Math.sqrt(1.0 + t * t), s = t * c, tau = s / (1.0 + c);
        const m_pp = M[p][p], m_qq = M[q][q], m_pq = M[p][q];

        M[p][p] = m_pp - t * m_pq; M[q][q] = m_qq + t * m_pq;
        M[p][q] = 0.0; M[q][p] = 0.0;

        for (let r = 0; r < 3; r++) {
            if (r !== p && r !== q) {
                const m_rp = M[r][p], m_rq = M[r][q];
                M[r][p] = m_rp - s * (m_rq + m_rp * tau); M[p][r] = M[r][p];
                M[r][q] = m_rq + s * (m_rp - m_rq * tau); M[q][r] = M[r][q];
            }
            const v_rp = V[r][p], v_rq = V[r][q];
            V[r][p] = v_rp - s * (v_rq + v_rp * tau);
            V[r][q] = v_rq + s * (v_rp - v_rq * tau);
        }
    }
    return { values: [M[0][0], M[1][1], M[2][2]], vectors: V };
}
