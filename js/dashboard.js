document.addEventListener('DOMContentLoaded', async () => {
    // Escuchadores base
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) logoutBtn.addEventListener('click', logout);

    let user = null;
    try {
        console.log('[Dashboard] Cargando datos iniciales...');
        user = await api.get('/users/me');
        console.log('[Dashboard] Usuario cargado:', user.role);

        // Actualizar UI de Bienvenida
        const welcomeMessage = document.getElementById('welcomeMessage');
        const fullName = (user.full_name && user.full_name.length > 2) ? user.full_name : (user.email ? user.email.split('@')[0] : 'Futbolista');

        if (welcomeMessage) {
            const roleLabels = {
                [ROLES.ADMIN]: 'ADMINISTRADOR',
                [ROLES.ORGANIZER]: 'ORGANIZADOR',
                [ROLES.TEAM]: 'GESTOR DE EQUIPO',
                [ROLES.PLAYER]: 'JUGADOR',
                [ROLES.REFEREE]: 'CUERPO ARBITRAL'
            };
            const roleLabel = roleLabels[user.role] || (user.role || 'USUARIO').toUpperCase();
            welcomeMessage.innerHTML = `${fullName} <span>Mi Panel de ${roleLabel}</span>`;
        }

        // Mini Perfil Lateral
        const userNameMini = document.getElementById('userNameMini');
        const userRoleDisplay = document.getElementById('userRoleDisplay');
        const userInitials = document.getElementById('userInitials');

        if (userNameMini) userNameMini.textContent = user.full_name || 'Usuario';
        if (userRoleDisplay) userRoleDisplay.textContent = user.role || 'Usuario';
        if (userInitials && user.full_name) {
            userInitials.textContent = getInitials(user.full_name);
        }

        // Cookies + re-render sidebar con el rol correcto
        if (user.role) {
            setCookie('userRole', user.role);
            // Re-renderiza el sidebar ahora que el rol está confirmado en la cookie
            const sidebarEl = document.querySelector('.sidebar');
            if (sidebarEl && typeof renderSidebar === 'function') {
                renderSidebar(sidebarEl);
            }
        }

        // Renderizar secciones principales
        renderRoleDashboard(user);

    } catch (error) {
        console.error('[Dashboard Error] No se pudo cargar el perfil del usuario:', error);
        // Mostrar mensaje genérico para que la página no parezca muerta
        const welcomeMessage = document.getElementById('welcomeMessage');
        if (welcomeMessage) welcomeMessage.textContent = 'Bienvenido a FutZone';
    }
});

/**
 * Renderiza los KPIs y las tarjetas según el rol del usuario.
 * @param {Object} user 
 */
async function renderRoleDashboard(user) {
    if (!user) {
        console.warn('RenderDashboard: No hay datos de usuario para renderizar.');
        return;
    }
    const kpiContainer = document.getElementById('kpiContainer');
    const dashboardGrid = document.getElementById('dashboardGrid');

    if (!kpiContainer || !dashboardGrid) return;

    kpiContainer.innerHTML = '';
    dashboardGrid.innerHTML = '';

    // Mapa de iconos eliminado para diseño limpio

    try {
        let kpis = [];
        let cards = [];

        // KPIs UNIFICADOS PARA TODOS LOS ROLES (Visión Global)
        kpis = [
            { label: 'Torneos Totales', value: '...', color: 'var(--primary)', sub: 'Competiciones en curso', id: 'kpi-tournaments' },
            { label: 'Equipos Registrados', value: '...', color: '#00ff88', sub: 'Clubes inscritos', id: 'kpi-teams' },
            { label: 'Jugadores Activos', value: '...', color: 'var(--primary)', sub: 'Plantilla global', id: 'kpi-players' },
            { label: 'Cuerpo Arbitral', value: '...', color: '#ffd700', sub: 'Jueces disponibles', id: 'kpi-referees' }
        ];

        // Secciones específicas según el rol
        switch (user.role) {
            case ROLES.ADMIN:
                cards = [
                    { title: 'Gestión de Usuarios', content: 'Administra cuentas, roles y permisos del sistema central.', link: 'admin-users.html', btn: 'Ver Usuarios' },
                    { title: 'Control de Torneos', content: 'Supervisa y valida todos los torneos activos en la plataforma.', link: 'admin-tournaments.html', btn: 'Ver Torneos' }
                ];
                break;

            case ROLES.ORGANIZER:
                cards = [
                    { title: 'Nuevo Torneo', content: 'Lanza una nueva competición, define reglas, equipos y fases.', link: 'tournament-form.html', btn: 'Crear Torneo' },
                    { title: 'Mis Torneos', content: 'Revisa y administra todos los torneos que has organizado.', link: 'tournaments.html', btn: 'Ver Torneos' },
                    { title: 'Gestión de Árbitros', content: 'Asigna y coordina al cuerpo arbitral de tus eventos.', link: 'referees.html', btn: 'Ir a Árbitros' }
                ];
                break;

            case ROLES.TEAM:
                cards = [
                    { title: 'Perfil de Equipo', content: 'Actualiza la identidad y escudo de tu organización.', link: 'team-form.html', btn: 'Editar Perfil', id: 'team-profile-btn' },
                    { title: 'Gestión de Plantilla', content: 'Administra las altas y bajas de tus jugadores.', link: 'players.html', btn: 'Ver Jugadores' },
                    { title: 'Mis Torneos', content: 'Revisa los torneos en los que tu equipo está inscrito.', link: 'team-tournaments.html', btn: 'Ver Torneos' }
                ];
                break;

            case ROLES.REFEREE:
                cards = [
                    { title: 'Mis Partidos Asignados', content: 'Consulta y gestiona los encuentros donde eres el árbitro designado.', link: 'referee-matches.html', btn: 'Ver Agenda' },
                    { title: 'Perfil Arbitral', content: 'Actualiza tu ficha profesional, licencia y datos de contacto.', link: 'referee-form.html', btn: 'Mi Ficha' },
                    { title: 'Tabla de Posiciones', content: 'Consulta los resultados y clasificaciones de los torneos activos.', link: 'standings.html', btn: 'Ver Resultados' }
                ];
                break;

            default: // Player
                cards = [
                    { title: 'Explorar Torneos', content: 'Encuentra y únete a las competiciones disponibles en la plataforma.', link: 'tournaments.html', btn: 'Ver Torneos' },
                    { title: 'Perfil de Futbolista', content: 'Actualiza tu ficha técnica, posición y datos personales.', link: 'player-profile.html', btn: 'Mi Ficha' },
                    { title: 'Mis Estadísticas', content: 'Revisa tu rendimiento: goles, asistencias y minutos jugados.', link: 'player-stats.html', btn: 'Ver Stats' }
                ];
        }

        // Renderizar KPIs
        kpis.forEach(kpi => {
            const div = document.createElement('div');
            div.className = 'kpi-card';
            div.innerHTML = `
                <span class="kpi-label" style="text-transform: uppercase; letter-spacing: 1px; font-weight: 800; font-size: 0.7rem; opacity: 0.6; margin-bottom: 5px;">${kpi.label}</span>
                <span class="kpi-value" id="${kpi.id || ''}" style="color: ${kpi.color};">${kpi.value}</span>
                <div style="font-size: 0.75rem; color: var(--text-muted); font-weight: 500;">${kpi.sub}</div>
            `;
            kpiContainer.appendChild(div);
        });

        // Renderizar Cards con diseño limpio (sin iconos)
        cards.forEach((card, idx) => {
            const div = document.createElement('div');
            div.className = 'card';
            // Se usa un borde superior de color en lugar del icono para dar identidad visual
            div.style.borderTop = '3px solid var(--primary)';

            div.innerHTML = `
                <div>
                    <h3 style="font-size: 1.4rem; font-weight: 800; color: white; margin-top: 0.5rem; text-transform: uppercase; letter-spacing: -0.5px;">${card.title}</h3>
                    <p style="margin: 1rem 0; color: var(--text-muted); font-size: 0.95rem; line-height: 1.6;">${card.content}</p>
                </div>
                <a href="${card.link}" id="card-btn-${idx}" class="btn btn-secondary" style="width: 100%; font-weight: 800; text-transform: uppercase; font-size: 0.75rem; letter-spacing: 1px;">${card.btn}</a>
            `;
            dashboardGrid.appendChild(div);
        });

        // Carga de datos reales para KPIs si es necesario
        fetchRealData(user.role);

    } catch (error) {
        console.error('Error al renderizar el dashboard:', error);
    }
}

/**
 * Realiza peticiones para llenar los KPIs globales para todos los roles.
 */
async function fetchRealData(role) {
    try {
        // Ejecutar todas las peticiones globales en paralelo
        const [tournaments, teams, players, referees] = await Promise.all([
            api.get('/tournaments/').catch(() => []),
            api.get('/teams/').catch(() => []),
            api.get('/players/').catch(() => []),
            api.get('/referees/').catch(() => [])
        ]);

        // Actualizar KPIs Globales
        if (document.getElementById('kpi-tournaments')) {
            document.getElementById('kpi-tournaments').textContent = tournaments.length;
        }
        if (document.getElementById('kpi-teams')) {
            document.getElementById('kpi-teams').textContent = teams.length;
        }
        if (document.getElementById('kpi-players')) {
            document.getElementById('kpi-players').textContent = players.length;
        }
        if (document.getElementById('kpi-referees')) {
            document.getElementById('kpi-referees').textContent = referees.length;
        }

        // Lógica específica para enlazar tarjetas de equipo si aplica
        if (role === ROLES.TEAM) {
            const team = await api.get('/teams/me').catch(() => null);
            if (team && team.id) {
                // Solo el botón de perfil apunta al detalle del equipo
                const perfilBtn = document.getElementById('card-btn-0');
                if (perfilBtn) perfilBtn.href = `team-detail.html?id=${team.id}`;
                // Plantilla y Torneos mantienen sus rutas correctas
            }
        }

        // Si se necesita lógica adicional por rol (ej. árbitros viendo sus propios matches), se puede añadir aquí
    } catch (e) {
        console.warn('Algunos datos no pudieron cargarse de la API:', e);
    }
}
