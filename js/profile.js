/**
 * Lógica del Perfil de Usuario estándar
 * Maneja la visualización de datos personales y estadísticas si el usuario es un jugador.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Carga automática del perfil del usuario logueado
    loadMyProfile();
});

let currentUserData = null; // Cache local para evitar peticiones repetitivas durante la edición

/**
 * Obtiene los datos del perfil actual y actualiza la interfaz.
 */
async function loadMyProfile() {
    const container = document.getElementById('profileContainer');
    const messageContainer = document.getElementById('messageContainer');

    try {
        console.log('[Profile] Recuperando datos del usuario actual...');
        // 1. Obtener datos de autenticación del usuario
        const user = await api.get('/users/me');
        currentUserData = user;

        // Actualizar elementos principales del encabezado
        const nameEl = document.getElementById('profileName');
        const emailEl = document.getElementById('profileEmail');
        const roleEl = document.getElementById('profileRole');
        const avatarEl = document.getElementById('profileAvatar');

        if (nameEl) nameEl.textContent = user.full_name || 'Usuario';
        if (emailEl) emailEl.textContent = user.email || '-';
        if (roleEl) roleEl.textContent = getRoleName(user.role);

        // Generar avatar visual con la inicial del nombre
        if (avatarEl) {
            const initial = (user.full_name || 'U').charAt(0).toUpperCase();
            avatarEl.textContent = initial;
        }

        // 2. Si el rol es 'jugador', se intentan cargar sus estadísticas deportivas
        const statsSection = document.getElementById('playerStatsSection');
        if (user.role === ROLES.PLAYER) {
            if (statsSection) statsSection.style.display = 'block';

            try {
                // Buscamos el registro de jugador asociado a este usuario
                const players = await api.get('/players');
                const player = players.find(p => p.user_id === user.id);

                if (player) {
                    // Cargar contadores de rendimiento
                    loadPlayerStats(player.id);
                    const posEl = document.getElementById('profilePosition');
                    const numEl = document.getElementById('profileNumber');
                    if (posEl) posEl.textContent = player.position || 'Sin Posición';
                    if (numEl) numEl.textContent = '#' + (player.number || '0');
                } else {
                    console.warn('[Profile] Rol de jugador detectado pero sin ficha técnica vinculada.');
                    const posEl = document.getElementById('profilePosition');
                    if (posEl) posEl.textContent = 'Ficha técnica no vinculada';
                }
            } catch (e) {
                console.error('[Profile] Error al intentar vincular datos deportistas:', e);
            }
        } else {
            if (statsSection) statsSection.style.display = 'none';
        }

    } catch (error) {
        console.error('[Profile] Error crítico de carga:', error);
        if (messageContainer) {
            messageContainer.innerHTML = `<div class="card alert-error">Error al cargar el perfil: ${error.message}</div>`;
        }
    }
}

/**
 * Traduce el código de rol técnico a un nombre legible en español.
 * @param {string} role - El rol original del sistema.
 */
function getRoleName(role) {
    const roles = {
        [ROLES.ADMIN]: 'Administrador',
        [ROLES.ORGANIZER]: 'Organizador',
        [ROLES.TEAM]: 'Representante de Equipo',
        [ROLES.PLAYER]: 'Jugador',
        [ROLES.REFEREE]: 'Árbitro'
    };
    return roles[role] || (role ? role.toUpperCase() : 'Usuario');
}

/**
 * Carga los contadores numéricos (goles, partidos, etc.) para el jugador.
 * @param {number|string} playerId 
 */
async function loadPlayerStats(playerId) {
    try {
        const stats = await api.get(`/players/${playerId}/stats`);
        const matchesEl = document.getElementById('statMatches');
        const goalsEl = document.getElementById('statGoals');
        const assistsEl = document.getElementById('statAssists');
        const minutesEl = document.getElementById('statMinutes');

        if (matchesEl) matchesEl.textContent = stats.matchesPlayed || 0;
        if (goalsEl) goalsEl.textContent = stats.goals || 0;
        if (assistsEl) assistsEl.textContent = stats.assists || 0;
        if (minutesEl) minutesEl.textContent = stats.minutesPlayed || 0;
    } catch (e) {
        console.warn('[Profile] No se pudieron cargar las métricas detalladas del jugador.');
    }
}

/**
 * --- LÓGICA DE EDICIÓN DE PERFIL ---
 */

/**
 * Abre el modal para modificar los datos básicos del usuario.
 */
function showEditModal() {
    if (!currentUserData) return;

    document.getElementById('editName').value = currentUserData.full_name || '';
    document.getElementById('editEmail').value = currentUserData.email || '';

    const modal = document.getElementById('editProfileModal');
    if (modal) modal.style.display = 'flex';
}

/**
 * Cierra el modal de edición de perfil.
 */
function closeEditModal() {
    const modal = document.getElementById('editProfileModal');
    if (modal) modal.style.display = 'none';
}

/**
 * Envía los cambios del perfil a la API para su actualización.
 */
async function saveProfile(event) {
    event.preventDefault();

    const newName = document.getElementById('editName').value;
    const newEmail = document.getElementById('editEmail').value;

    try {
        // Se actualiza el recurso del usuario logueado
        await api.put('/users/me', {
            full_name: newName,
            email: newEmail
        });

        showMessage('Perfil actualizado correctamente', 'success', 'messageContainer');
        closeEditModal();
        loadMyProfile(); // Recargar la vista para reflejar los cambios

    } catch (error) {
        showMessage(`Error al actualizar el perfil: ${error.message}`, 'error', 'messageContainer');
    }
}
