/**
 * Lógica de Estadísticas de Equipos
 * Gestiona la visualización de indicadores de rendimiento, forma reciente e historial de goles del club.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Si existe el selector de equipos, inicializar la carga dinámica
    if (document.getElementById('teamSelect')) {
        loadTeamsForSelect();
    }
});

/**
 * Carga todos los equipos disponibles en el menú desplegable para consulta de estadísticas.
 */
async function loadTeamsForSelect() {
    const select = document.getElementById('teamSelect');
    try {
        const teams = await api.get('/teams');
        teams.forEach(t => {
            const option = document.createElement('option');
            option.value = t.id;
            option.textContent = t.name;
            select.appendChild(option);
        });

        // Autoselección opcional basada en parámetros de URL
        const urlId = getQueryParam('id');
        if (urlId) {
            select.value = urlId;
            loadTeamStats(urlId);
        }
    } catch (error) {
        console.error('Error al cargar equipos para el selector:', error);
    }
}

/**
 * Obtiene y visualiza el análisis detallado de rendimiento de un equipo específico.
 * @param {string|number} teamId - ID del equipo seleccionado.
 */
async function loadTeamStats(teamId) {
    if (!teamId) return;

    const content = document.getElementById('statsContent');
    const placeholder = document.getElementById('placeholder');

    // Gestión de visibilidad de la interfaz
    if (placeholder) placeholder.style.display = 'none';
    if (content) content.style.display = 'block';

    try {
        console.log(`[Stats] Generando reporte de rendimiento para equipo #${teamId}...`);

        // 1. Obtener información básica e identidad
        const team = await api.get(`/teams/${teamId}`);
        const nameEl = document.getElementById('teamNameDisplay');
        const coachEl = document.getElementById('teamCoachDisplay');

        if (nameEl) nameEl.textContent = team.name;
        if (coachEl) coachEl.textContent = `Director Técnico: ${team.coach || 'Por definir'}`;

        // 2. Obtener métricas acumuladas desde el backend
        const stats = await api.get(`/teams/${teamId}/stats`);

        // 3. Actualizar contadores animados para una experiencia premium
        animateValue('statMatches', 0, stats.matchesPlayed || 0, 1000);
        animateValue('statWins', 0, stats.wins || 0, 1000);
        animateValue('statGoals', 0, stats.goalsFor || 0, 1000);
        animateValue('statCleanSheets', 0, stats.cleanSheets || 0, 1000);

        // 4. Renderizar Racha Reciente (Últimos 5 partidos)
        const formContainer = document.getElementById('formDisplay');
        if (formContainer) {
            formContainer.innerHTML = '';
            if (stats.recentForm && stats.recentForm.length > 0) {
                stats.recentForm.forEach(result => {
                    const circle = document.createElement('div');
                    circle.style.cssText = 'width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:bold; color:white;';

                    // Colores temáticos basados en el resultado de la racha
                    if (result === 'W') {
                        circle.style.background = 'var(--primary-color)'; // Victoria
                        circle.textContent = 'V';
                    } else if (result === 'D') {
                        circle.style.background = 'rgba(255,255,255,0.2)'; // Empate
                        circle.textContent = 'E';
                    } else {
                        circle.style.background = 'var(--accent-color)'; // Derrota
                        circle.textContent = 'D';
                    }
                    formContainer.appendChild(circle);
                });
            } else {
                formContainer.innerHTML = '<span style="color:var(--text-muted); font-size:0.8rem;">Sin datos recientes</span>';
            }
        }

        // 5. Renderizar Gráfico de Evolución de Goles
        if (stats.goalsHistory && typeof renderBarChart === 'function') {
            renderBarChart('goalsChart', stats.goalsHistory);
        }

    } catch (error) {
        console.error('Error al generar las estadísticas del club:', error);
        showMessage(`Error técnico: ${error.message}`, 'error');
    }
}

/**
 * Utilidad de animación para números crecientes.
 */
function animateValue(id, start, end, duration) {
    const obj = document.getElementById(id);
    if (!obj) return;

    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        obj.innerHTML = Math.floor(progress * (end - start) + start);
        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}
