/**
 * Lógica de Gestión de Jugadores
 * Maneja la visualización, búsqueda y administración de perfiles de futbolistas.
 */

let allPlayers = []; // Cache global para búsqueda instantánea

document.addEventListener('DOMContentLoaded', () => {
    // Lógica de Listado
    if (document.getElementById('playersList')) {
        loadPlayers();
    }

    // Buscador en tiempo real
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            filterPlayers(term);
        });
    }

    // Lógica de Formulario
    const form = document.getElementById('playerForm');
    if (form) {
        // Cargar equipos si el usuario es admin o gestor
        loadTeamsForSelect();

        form.addEventListener('submit', handlePlayerSubmit);
    }
});

/**
 * Obtiene la lista completa de jugadores desde la API.
 */
async function loadPlayers() {
    const container = document.getElementById('playersList');
    try {
        console.log('[Players] Descargando base de datos de jugadores...');
        const [players, currentUser] = await Promise.all([
            api.get('/players'),
            api.get('/users/me').catch(() => null)
        ]);
        allPlayers = players;
        renderPlayers(allPlayers, currentUser);
    } catch (error) {
        console.error('Error al cargar jugadores:', error);
        container.innerHTML = `<div class="card alert-error">Error al cargar jugadores: ${error.message}</div>`;
    }
}

function filterPlayers(term) {
    const filtered = allPlayers.filter(p => {
        const fullName = (p.full_name || `${p.first_name || ''} ${p.last_name || ''}`).toLowerCase();
        const teamName = (p.team_name || '').toLowerCase();
        const position = (p.position || '').toLowerCase();
        return fullName.includes(term) || teamName.includes(term) || position.includes(term);
    });
    renderPlayers(filtered, window._cachedCurrentUser);
}

/**
 * Renderiza las tarjetas de jugadores en el contenedor principal.
 * @param {Array} players - Lista de jugadores a mostrar.
 * @param {Object} currentUser - Usuario actual para permisos.
 */
function renderPlayers(players, currentUser = window._cachedCurrentUser) {
    const container = document.getElementById('playersList');
    container.innerHTML = '';

    if (!players || players.length === 0) {
        container.innerHTML = `
            <div class="empty-placeholder" style="grid-column: 1 / -1;">
                <i class="fas fa-search"></i>
                <h3>Sin resultados</h3>
                <p>No se encontraron jugadores que coincidan con tu búsqueda.</p>
            </div>`;
        return;
    }

    players.forEach((p, idx) => {
        const fullName = p.full_name && p.full_name !== 'Sin Nombre'
            ? p.full_name
            : `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'Jugador sin nombre';
        const initials = fullName.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
        const isAgent = !p.team_name || p.team_name === 'Agente Libre';

        const card = document.createElement('div');
        card.className = 'entity-card';
        card.style.animationDelay = `${idx * 0.04}s`;
        card.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:1rem;">
                <div style="display:flex;align-items:center;gap:0.85rem;">
                    <div class="person-avatar" style="width:48px;height:48px;font-size:1.05rem;">${initials}</div>
                    <div>
                        <div style="font-weight:800;font-size:0.95rem;color:var(--text-primary);line-height:1.2;">${fullName}</div>
                        <span class="badge badge-info" style="margin-top:4px;font-size:0.65rem;">${p.position || 'Sin Posición'}</span>
                    </div>
                </div>
                <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
                    <div style="font-family:var(--font-heading);font-size:2rem;font-weight:900;color:rgba(0,210,255,0.08);line-height:1;letter-spacing:-2px;">#${p.number || '00'}</div>
                    <div style="display:flex;gap:4px;">
                        ${(currentUser && currentUser.role === 'admin' && p.id) ? `
                            <button class="btn-premium-danger" style="width:32px; height:32px; border-radius:10px;" title="Eliminar Registro (Admin)" onclick="deletePlayer(${p.id}, '${fullName.replace(/'/g, "\\'")}')">
                                <i class="fas fa-trash"></i>
                            </button>
                        ` : ''}
                        ${(currentUser && (currentUser.role === 'team' || currentUser.role === 'organizer' || currentUser.role === 'admin') && isAgent) ? `
                            <button class="btn-premium-action" style="width:32px; height:32px; border-radius:10px;" title="Invitar a mi equipo" onclick="invitePlayer(${p.user_id}, '${fullName.replace(/'/g, "\\'")}')">
                                <i class="fas fa-paper-plane" style="font-size:0.85rem;"></i>
                            </button>
                        ` : ''}
                    </div>
                </div>
            </div>
            <div class="info-row" style="border-top:1px solid rgba(255,255,255,0.04);padding-top:0.65rem;">
                <span class="info-label"><i class="fas fa-shield-alt" style="margin-right:5px;"></i>Equipo</span>
                <span class="info-value" style="color:${isAgent ? 'var(--text-muted)' : 'var(--text-primary)'}">${isAgent ? 'Agente libre' : p.team_name}</span>
            </div>
            ${p.id ? `
                <a href="player-detail.html?id=${p.id}" class="btn btn-outline btn-sm" style="margin-top:1rem;width:100%;">Ver Ficha <i class="fas fa-arrow-right" style="font-size:0.7rem;"></i></a>
            ` : `
                <div class="btn btn-outline btn-sm disable-click" style="margin-top:1rem;width:100%;opacity:0.5;cursor:not-allowed;background:rgba(255,255,255,0.02);">Sin Ficha (Invitación pendiente)</div>
            `}
        `;
        container.appendChild(card);
    });
}

/**
 * Carga los equipos disponibles para el selector de registro de jugadores.
 */
async function loadTeamsForSelect() {
    const select = document.getElementById('teamId');
    const group = document.getElementById('teamSelectGroup');

    if (!select || !group) return;

    // Mostrar el grupo de selección de equipo
    group.style.display = 'block';

    try {
        const teams = await api.get('/teams');
        teams.forEach(t => {
            const option = document.createElement('option');
            option.value = t.id;
            option.textContent = t.name;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Error al cargar equipos para selección:', error);
    }
}

/**
 * Procesa el envío del formulario para crear un nuevo jugador.
 * @param {Event} e - Evento de envío del formulario.
 */
async function handlePlayerSubmit(e) {
    e.preventDefault();
    toggleLoader(true);

    const formData = {
        first_name: document.getElementById('name').value,
        last_name: '', // Opcional o se puede añadir otro campo al formulario
        number: parseInt(document.getElementById('number').value) || 0,
        email: document.getElementById('email').value,
        position: document.getElementById('position').value,
        team_id: parseInt(document.getElementById('teamId')?.value) || null
    };

    try {
        await api.post('/players', formData);
        showMessage('Jugador registrado exitosamente', 'success');
        setTimeout(() => {
            window.location.href = 'players.html';
        }, 2000);
    } catch (error) {
        showMessage(`Error: ${error.message}`, 'error');
    } finally {
        toggleLoader(false);
    }
}

/**
 * Carga los detalles y estadísticas de un jugador específico.
 * @param {number} id - ID del jugador.
 */
async function loadPlayerDetail(id) {
    const container = document.getElementById('playerDetail');
    if (!container) return;

    try {
        const p = await api.get(`/players/${id}`);
        let stats = { matchesPlayed: 0, goals: 0, yellowCards: 0, redCards: 0 };

        try {
            stats = await api.get(`/players/${id}/stats`);
        } catch (e) {
            console.warn('No se pudieron cargar las estadísticas del jugador:', e);
        }

        const fullName = p.full_name || `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'Jugador sin nombre';
        const teamName = p.team_name || 'Agente Libre';

        const initials = fullName.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
        container.innerHTML = `
            <div class="card" style="max-width:640px;margin:0 auto;padding:2rem;border-color:rgba(0,210,255,0.15);">
                <!-- Header del perfil -->
                <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:1.75rem;">
                    <div style="display:flex;align-items:center;gap:1.1rem;">
                        <div class="person-avatar" style="width:64px;height:64px;font-size:1.4rem;">${initials}</div>
                        <div>
                            <h2 style="font-size:1.6rem;font-weight:900;margin-bottom:6px;color:var(--text-primary);">${fullName}</h2>
                            <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                <span class="badge badge-info">${p.position || 'Sin Posición'}</span>
                                <span class="badge badge-neutral">${teamName}</span>
                            </div>
                        </div>
                    </div>
                    <div style="font-family:var(--font-heading);font-size:3.5rem;font-weight:900;color:rgba(0,210,255,0.07);line-height:1;">#${p.number || '00'}</div>
                </div>
                <!-- Info básica -->
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:0;margin-bottom:1.5rem;border:1px solid rgba(255,255,255,0.05);border-radius:12px;overflow:hidden;">
                    <div class="info-row" style="padding:0.85rem 1rem;">
                        <span class="info-label">Equipo</span>
                        <span class="info-value">${teamName}</span>
                    </div>
                    <div class="info-row" style="padding:0.85rem 1rem;border-left:1px solid rgba(255,255,255,0.05);">
                        <span class="info-label">Contacto</span>
                        <span class="info-value" style="font-size:0.8rem;">${p.email || 'No disponible'}</span>
                    </div>
                </div>
                <!-- Stats -->
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0.5rem;">
                    <div class="stat-card" style="text-align:center;padding:1rem;">
                        <div class="stat-value" style="font-size:2rem;">${stats.matchesPlayed}</div>
                        <div class="stat-label">Partidos</div>
                    </div>
                    <div class="stat-card" style="text-align:center;padding:1rem;">
                        <div class="stat-value" style="font-size:2rem;color:var(--primary);">${stats.goals}</div>
                        <div class="stat-label">Goles</div>
                    </div>
                    <div class="stat-card" style="text-align:center;padding:1rem;">
                        <div class="stat-value" style="font-size:2rem;color:#ffb300;">${stats.yellowCards}</div>
                        <div class="stat-label">Amarillas</div>
                    </div>
                    <div class="stat-card" style="text-align:center;padding:1rem;">
                        <div class="stat-value" style="font-size:2rem;color:var(--danger);">${stats.redCards}</div>
                        <div class="stat-label">Rojas</div>
                    </div>
                </div>
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="alert alert-error">Error al cargar perfil: ${error.message}</div>`;
    }
}

/**
 * Elimina un jugador definitivamente del sistema (Solo Admin/Organizador).
 */
async function deletePlayer(playerId, name) {
    const confirmation = await confirmAction(
        `¿Estás seguro de que deseas eliminar permanentemente el registro del jugador "${name}"?`
    );

    if (!confirmation) return;

    try {
        console.log(`[Players] Eliminando jugador #${playerId}...`);
        await api.request(`/players/${playerId}`, 'DELETE');

        showMessage('Jugador eliminado correctamente.', 'success');
        loadPlayers(); // Recargar la lista
    } catch (err) {
        console.error('[Players] Error al eliminar jugador:', err);
        showMessage(err.message || 'No se pudo eliminar al jugador.', 'error');
    }
}

/**
 * Envía una invitación a un jugador libre para que se postule al equipo del usuario
 */
async function invitePlayer(userId, name) {
    const confirmation = await confirmAction(
        `¿Deseas enviar una invitación oficial a "${name}" para que se postule a tu equipo?`
    );

    if (!confirmation) return;

    try {
        const endpoint = `/players/invite-user/${userId}`;
        console.log(`[Players] Invitando usuario #${userId} via ${endpoint}...`);
        await api.post(endpoint);

        showMessage('Invitación enviada correctamente.', 'success');
    } catch (err) {
        console.error('[Players] Error al invitar:', err);
        showMessage(err.message || 'No se pudo enviar la invitación.', 'error');
    }
}
