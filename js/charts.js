/**
 * --- UTILIDADES DE GRÁFICOS ---
 * Funciones simples para renderizar visualizaciones de datos sin librerías externas.
 */

/**
 * Renderiza un gráfico de barras simple en un contenedor específico.
 * @param {string} containerId - ID del elemento donde se dibujará el gráfico.
 * @param {number[]} data - Array de números que representan los valores de las barras.
 */
function renderBarChart(containerId, data) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '';

    // Manejo de caso sin datos
    if (!data || data.length === 0) {
        container.innerHTML = '<p style="color: var(--text-light); align-self: center;">Sin datos disponibles</p>';
        return;
    }

    const max = Math.max(...data);

    // Crea cada barra individualmente
    data.forEach(value => {
        const bar = document.createElement('div');
        bar.className = 'bar';

        // Calcula la altura porcentual (mínimo 5% para que sea visible si el valor es bajo)
        const height = max > 0 ? (value / max) * 100 : 0;
        bar.style.height = `${Math.max(height, 5)}%`;
        bar.setAttribute('data-value', value);

        container.appendChild(bar);
    });
}
