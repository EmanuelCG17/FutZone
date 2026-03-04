/**
 * Lógica de Reportes para Administradores
 * Genera visualizaciones gráficas y gestiona el historial de actividad.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Generar gráficos de prueba para la interfaz de administración
    generateMockCharts();
});

/**
 * Crea gráficos de barras dinámicos para visualizar el crecimiento de usuarios y recaudación.
 */
function generateMockCharts() {
    const usersChart = document.getElementById('usersChart');
    const revenueChart = document.getElementById('revenueChart');

    // Meses de referencia para el eje X
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun'];

    if (usersChart) {
        usersChart.innerHTML = months.map(m => `
            <div title="${m}" style="width: 30px; height: ${Math.random() * 80 + 10}%; background: var(--primary-color); border-radius: 5px 5px 0 0;"></div>
        `).join('');
    }

    if (revenueChart) {
        revenueChart.innerHTML = months.map(m => `
            <div title="${m}" style="width: 30px; height: ${Math.random() * 80 + 10}%; background: var(--accent-color); border-radius: 5px 5px 0 0;"></div>
        `).join('');
    }
}

/**
 * Inicia la generación y descarga de reportes detallados.
 * @param {string} type - El tipo de reporte a exportar.
 */
function exportReport(type) {
    showMessage(`Generando reporte de ${type}...`, 'success');
    setTimeout(() => {
        // En un entorno de producción, aquí se llamaría a la API para descargar el archivo real
        alert(`La descarga de ${type}.csv comenzaría aquí en producción utilizando datos reales del backend.`);
    }, 1000);
}
