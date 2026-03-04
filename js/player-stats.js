/**
 * Lógica de Estadísticas de Jugadores
 * Maneja la visualización de métricas individuales y el rendimiento en el campo.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Si el selector de jugadores está presente, cargarlo
    if (document.getElementById('playerSelect')) {
        loadPlayersForSelect();
    }
});

/**
 * Carga la lista de jugadores disponibles para el selector de estadísticas.
 */
async function loadPlayersForSelect() {
    const select = document.getElementById('playerSelect');
    const selectorCard = select?.closest('.card');
    const userRole = getCookie('userRole');

    try {
        const [players, currentUser] = await Promise.all([
            api.get('/players'),
            api.get('/users/me').catch(() => null)
        ]);

        // Si es jugador, ocultar selector y cargar sus estadísticas directamente
        if (userRole === 'jugador' || userRole === 'player') {
            if (selectorCard) selectorCard.style.display = 'none';
            // Cambiar título de la sección si existe
            const sectionTitleHead = document.querySelector('.section-title span');
            if (sectionTitleHead) sectionTitleHead.innerHTML = 'Mis <span>Estadísticas</span>';

            // Buscar perfil del jugador actual (basado en user_id)
            const myPlayer = players.find(p => p.user_id === currentUser?.id);
            if (myPlayer) {
                loadPlayerStats(myPlayer.id);
            } else {
                showMessage('No se encontró un perfil de jugador para tu cuenta.', 'warning');
            }
            return;
        }

        // Para Admin/Organizador, cargar selector normalmente
        players.forEach(p => {
            const option = document.createElement('option');
            option.value = p.id;
            const fullName = p.full_name || `${p.first_name || ''} ${p.last_name || ''}`.trim();
            option.textContent = fullName || `Jugador #${p.id}`;
            select.appendChild(option);
        });

        const urlId = getQueryParam('id');
        if (urlId) {
            select.value = urlId;
            loadPlayerStats(urlId);
        }
    } catch (error) {
        console.error('Error al cargar la lista de jugadores para selección:', error);
    }
}

/**
 * Obtiene y renderiza las estadísticas completas de un jugador específico.
 * @param {number|string} playerId - ID del jugador.
 */
async function loadPlayerStats(playerId) {
    if (!playerId) return;

    const content = document.getElementById('statsContent');
    const placeholder = document.getElementById('placeholder');

    // Gestión de visibilidad entre el estado de carga y el contenido real
    if (content) {
        if (placeholder) placeholder.style.display = 'none';
        content.style.display = 'block';
    }

    try {
        console.log(`[Stats] Cargando ficha técnica del jugador #${playerId}...`);
        // Obtener información básica del perfil
        const player = await api.get(`/players/${playerId}`);

        // Actualizar elementos de la interfaz (maneja ID alternativos para reutilización)
        const nameEl = document.getElementById('playerNameDisplay') || document.getElementById('profileName');
        const teamEl = document.getElementById('playerTeamDisplay') || document.getElementById('profileTeam');
        const numberEl = document.getElementById('playerNumberDisplay') || document.getElementById('profileNumber');
        const posEl = document.getElementById('profilePosition');

        const fullName = player.full_name || `${player.first_name || ''} ${player.last_name || ''}`.trim();
        if (nameEl) nameEl.textContent = fullName;
        if (teamEl) teamEl.textContent = `Equipo: ${player.team_name || 'Agente Libre'}`;
        if (numberEl) numberEl.textContent = player.number || '#';
        if (posEl) posEl.textContent = `Posición: ${player.position || '-'}`;

        // Obtener métricas de rendimiento desde la API
        const stats = await api.get(`/players/${playerId}/stats`);

        // Sincronizar contadores numéricos (Solo los campos solicitados)
        updateStat('statMatches', stats.matchesPlayed);
        updateStat('statGoals', stats.goals);
        updateStat('statYellowCards', stats.yellowCards);
        updateStat('statRedCards', stats.redCards);
    } catch (error) {
        console.error('Error al obtener estadísticas detalladas:', error);
        showMessage(`Error al cargar las estadísticas: ${error.message}`, 'error');
    }
}

/**
 * Actualiza de forma segura el texto de un elemento de estadística si existe.
 * @param {string} id - ID del elemento HTML.
 * @param {number} value - Valor numérico a mostrar.
 */
function updateStat(id, value) {
    const el = document.getElementById(id);
    if (el) {
        el.textContent = value || 0;
    }
}
