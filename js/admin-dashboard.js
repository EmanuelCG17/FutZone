/**
 * --- LÓGICA DEL PANEL ADMINISTRATIVO ---
 * Gestiona la carga de métricas globales (KPIs) y el resumen de actividad para administradores.
 */

document.addEventListener('DOMContentLoaded', async () => {
    // Personalización del encabezado
    try {
        const user = await api.get('/users/me');
        const welcomeMessage = document.getElementById('welcomeMessage');
        if (welcomeMessage) {
            // Fallback robusto para el nombre si está vacío o es demasiado corto
            const fullName = (user.full_name && user.full_name.length > 2) ? user.full_name : (user.email ? user.email.split('@')[0] : 'Admin');
            welcomeMessage.innerHTML = `${fullName} <span>Panel de Administración</span>`;
        }
    } catch (e) {
        console.warn('No se pudo cargar el perfil del administrador');
    }

    // Al cargar la página, se inicializan las métricas y la lista de actividad
    loadKPIs();
    loadRecentActivity();
});

/**
 * Obtiene datos de todas las entidades para mostrar en los KPIs del panel admin.
 */
async function loadKPIs() {
    try {
        // Todas las peticiones en paralelo para máxima eficiencia
        const [users, teams, players, referees, tournaments, matches] = await Promise.all([
            api.get('/users/').catch(() => []),
            api.get('/teams/').catch(() => []),
            api.get('/players/').catch(() => []),
            api.get('/referees/').catch(() => []),
            api.get('/tournaments/').catch(() => []),
            api.get('/matches/').catch(() => []),
        ]);

        // Usuarios totales
        const kpiUsers = document.getElementById('kpiUsers');
        if (kpiUsers) kpiUsers.textContent = users.length;

        // Equipos
        const kpiTeams = document.getElementById('kpiTeams');
        if (kpiTeams) kpiTeams.textContent = teams.length;

        // Jugadores
        const kpiPlayers = document.getElementById('kpiPlayers');
        if (kpiPlayers) kpiPlayers.textContent = players.length;

        // Árbitros
        const kpiReferees = document.getElementById('kpiReferees');
        if (kpiReferees) kpiReferees.textContent = referees.length;

        // Torneos activos (excluye eliminados lógicamente)
        const activeTournaments = tournaments.filter(t => t.status !== 'deleted').length;
        const kpiTournaments = document.getElementById('kpiTournaments');
        if (kpiTournaments) kpiTournaments.textContent = activeTournaments;

        // Partidos totales
        const kpiMatches = document.getElementById('kpiMatches');
        if (kpiMatches) kpiMatches.textContent = matches.length;

    } catch (error) {
        console.error('Error al cargar indicadores clave (KPIs):', error);
    }
}

/**
 * Carga y muestra los últimos movimientos relevantes del sistema (ej: nuevos usuarios).
 */
async function loadRecentActivity() {
    const container = document.getElementById('recentActivityList');
    if (!container) return;

    try {
        // Obtiene la lista de usuarios para mostrar los registros más recientes
        const users = await api.get('/users/');
        container.innerHTML = '';

        // Selecciona los últimos 5 usuarios registrados
        const recentUsers = users.slice(-5).reverse();

        if (recentUsers.length === 0) {
            container.innerHTML = '<div class="empty-placeholder"><i class="fas fa-bell-slash"></i><strong>Sin actividad</strong><p>No se registra actividad reciente en el sistema.</p></div>';
            return;
        }

        // Renderiza cada actividad en la lista
        recentUsers.forEach(user => {
            const item = document.createElement('div');
            item.className = 'info-row';

            const initials = (user.full_name || 'U').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
            const roleColors = { admin: '#e040fb', organizer: 'var(--primary)', referee: '#ffc107', team: '#00ffa3', player: '#ff9a3c' };
            const roleColor = roleColors[user.role] || 'var(--primary)';

            item.innerHTML = `
                <div style="display:flex;align-items:center;gap:12px;">
                    <div class="person-avatar" style="width:36px;height:36px;font-size:0.78rem;background:${roleColor}22;color:${roleColor};border-color:${roleColor}44;">${initials}</div>
                    <div>
                        <div style="font-size:0.88rem;font-weight:700;">${user.full_name || user.email}</div>
                        <div style="font-size:0.72rem;color:var(--text-muted);">Cuenta registrada &bull; <span style="color:${roleColor};font-weight:600;">${user.role}</span></div>
                    </div>
                </div>
                <i class="fas fa-user-plus" style="font-size:0.8rem;color:var(--text-muted);"></i>
            `;
            container.appendChild(item);
        });

    } catch (error) {
        container.innerHTML = '<div class="alert alert-error">Error técnico al intentar cargar la actividad reciente.</div>';
    }
}
