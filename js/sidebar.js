/**
 * Componente de Barra Lateral (Sidebar) con Control de Acceso por Roles
 * Gestiona el menú de navegación dinámico y el sistema de notificaciones en tiempo real.
 */

/**
 * Decodifica el JWT del authToken para obtener el rol sin necesidad de llamar a la API.
 * Es instantáneo y no depende de cookies adicionales ni de conexión al backend.
 */
function _getRoleFromToken() {
    try {
        const token = getCookie('authToken');
        if (!token) return null;
        const parts = token.split('.');
        if (parts.length !== 3) return null;
        // Base64url → Base64 → JSON
        const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
        // El backend puede almacenar el rol en distintos campos
        const rawRole = payload.role || payload.user_role || payload.roles?.[0] || null;
        return normalizeRole(rawRole);
    } catch (e) {
        return null;
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    const sidebar = document.querySelector('.sidebar');
    if (!sidebar) {
        console.error('[Sidebar] Elemento .sidebar no encontrado.');
        return;
    }


    // Renderizado inmediato desde caché
    const authTokenRole = _getRoleFromToken();
    const cachedRole = authTokenRole
        || sessionStorage.getItem('userRole')
        || getCookie('userRole');


    if (cachedRole && cachedRole !== 'guest') {
        renderSidebar(sidebar, cachedRole);
    } else {
        renderSidebar(sidebar, 'guest');
    }

    // SIEMPRE llama a la API para garantizar el rol correcto
    try {
        const user = await api.get('/users/me');
        if (user && user.role) {
            sessionStorage.setItem('userRole', user.role);
            setCookie('userRole', user.role);
            // Solo re-renderizar si el rol cambió sustancialmente
            if (user.role.toLowerCase() !== (cachedRole || '').toLowerCase()) {
                renderSidebar(sidebar, user.role);
            }
        }
    } catch (e) {
        console.warn('[Sidebar] Error al verificar rol via API:', e);
    }
});


/**
 * Renderiza el contenido del sidebar basado en el rol actual del usuario.
 * @param {HTMLElement} container - El contenedor del sidebar.
 * @param {string} [roleOverride] - Rol ya resuelto (evita releer la cookie).
 */
function renderSidebar(container, roleOverride) {
    let role = normalizeRole(roleOverride || getCookie('userRole'));
    const currentPath = window.location.pathname.split('/').pop();

    // Definición de la estructura del menú
    const menuItems = [
        {
            title: 'PRINCIPAL',
            items: [
                { name: 'Dashboard', icon: 'fa-home', link: role === 'admin' ? 'admin-dashboard.html' : 'dashboard.html', roles: ['admin', 'organizer', 'referi', 'jugador', 'equipo'] },
                { name: 'Mi Perfil', icon: 'fa-user', link: 'player-profile.html', roles: ['jugador', 'organizer', 'equipo'] },
            ]
        },
        {
            title: 'GESTIÓN',
            items: [
                { name: 'Usuarios', icon: 'fa-users', link: 'admin-users.html', roles: ['admin'] },
                { name: 'Torneos', icon: 'fa-trophy', link: 'tournaments.html', roles: ['admin', 'organizer', 'referi'] },
                { name: 'Mi Equipo', icon: 'fa-shield-alt', link: 'team-detail.html', roles: ['equipo'] },
                { name: 'Equipos', icon: 'fa-shield-alt', link: 'teams.html', roles: ['admin', 'organizer', 'jugador', 'referi'] },
                { name: 'Jugadores', icon: 'fa-running', link: 'players.html', roles: ['admin', 'organizer', 'equipo'] },
                { name: 'Mi Perfil de Árbitro', icon: 'fa-id-card', link: 'referee-form.html', roles: ['referi'] },
            ]
        },
        {
            title: 'COMPETICIÓN',
            items: [
                { name: 'Partidos', icon: 'fa-futbol', link: 'matches.html', roles: ['admin', 'organizer', 'jugador', 'equipo'] },
                { name: 'Mis Partidos', icon: 'fa-clipboard-list', link: 'referee-matches.html', roles: ['referi'] },
                { name: 'Resultados', icon: 'fa-chart-bar', link: 'standings.html', roles: ['admin', 'organizer', 'jugador', 'equipo', 'referi'] },
                { name: 'Mis Estadísticas', icon: 'fa-chart-line', link: 'player-stats.html', roles: ['jugador'] },
                { name: 'Árbitros', icon: 'fa-flag', link: 'referees.html', roles: ['admin', 'organizer'] },
            ]
        },
        {
            title: 'ADMINISTRACIÓN',
            items: [
                { name: 'Reportes', icon: 'fa-file-invoice', link: 'reports.html', roles: ['admin', 'organizer'] },
            ]
        }
    ];

    let html = `
        <div class="sidebar-header" id="sidebarHeader">
            <div style="display: flex; align-items: center; gap: 10px;">
                <img src="img/logo.png" alt="FutZone" style="height: 30px;">
                <span style="font-family: var(--font-heading); font-weight: 800; font-size: 1.2rem; letter-spacing: -1px;">FUT<span style="color: var(--primary);">ZONE</span></span>
            </div>
            
            <div id="notif-trigger" class="notif-bell" title="Notificaciones">
                <i class="fas fa-bell"></i>
                <span class="notif-badge" id="notifBadge" style="display: none;">0</span>
            </div>
            
            <div id="notif-dropdown" class="card notifications-dropdown" style="display: none;">
                <div style="padding: 12px 16px; border-bottom: 1px solid var(--border-strong); display: flex; justify-content: space-between; align-items: center;">
                    <h4 style="margin: 0; font-size: 0.9rem; font-weight: 800;">Notificaciones</h4>
                </div>
                <div id="notifications-list" style="max-height: 300px; overflow-y: auto;">
                    <div class="loader"></div>
                </div>
                <div style="margin-top: 0.5rem; border-top: 1px solid rgba(255,255,255,0.05); padding: 10px; display: flex; flex-direction: column; gap: 8px;">
                    <button class="btn btn-outline btn-sm" style="width: 100%; border: none; font-size: 0.75rem;" onclick="markAllAsRead()">Marcar todas como leídas</button>
                    <a href="notifications.html" class="btn btn-primary btn-sm" style="width: 100%; font-size: 0.75rem; text-decoration: none; text-align: center; display: flex; align-items: center; justify-content: center; gap: 8px;">
                        <i class="fas fa-external-link-alt"></i> Ver todas las notificaciones
                    </a>
                </div>
            </div>
        </div>
        <nav class="sidebar-nav">
    `;

    menuItems.forEach(section => {
        // Filtrar elementos basados en el rol del usuario (insensible a mayúsculas)
        const visibleItems = section.items.filter(item => {
            return item.roles.some(r => r.toLowerCase() === role.toLowerCase());
        });

        if (visibleItems.length > 0) {
            console.log(`[Sidebar] Renderizando sección ${section.title} con ${visibleItems.length} items para rol ${role}`);
            html += `<div class="nav-section"><h3>${section.title}</h3><ul>`;

            visibleItems.forEach(item => {
                const isActive = currentPath === item.link ? 'active' : '';
                html += `
                    <li>
                        <a href="${item.link}" class="nav-link ${isActive}">
                            <i class="fas ${item.icon}"></i>
                            <span>${item.name}</span>
                        </a>
                    </li>
                `;
            });

            html += `</ul></div>`;
        }
    });

    html += `
        </nav>
        <div class="sidebar-footer">
            <button onclick="logout()" class="btn-logout">
                <i class="fas fa-sign-out-alt"></i>
                <span>Cerrar Sesión</span>
            </button>
        </div>
    `;

    container.innerHTML = html;

    // Inicializar sistema de notificaciones si hay una sesión activa
    if (getCookie('authToken')) {
        fetchNotifications();
        setInterval(fetchNotifications, 60000); // Actualización automática cada minuto
    }
}

/**
 * Obtiene las notificaciones más recientes desde la API.
 */
async function fetchNotifications() {
    try {
        const allFetched = await api.get('/notifications');
        let notifs = allFetched;

        const clearTs = localStorage.getItem('notif_clear_ts');
        if (clearTs) {
            const tsLimit = new Date(clearTs).getTime();
            notifs = allFetched.filter(n => {
                const dateStr = (typeof n.created_at === 'string' && !n.created_at.endsWith('Z') && !n.created_at.includes('+'))
                    ? n.created_at + 'Z'
                    : n.created_at;
                return new Date(dateStr).getTime() > tsLimit;
            });
        }

        const unreadCount = notifs.filter(n => !n.is_read).length;
        const badge = document.getElementById('notifBadge');
        if (badge) {
            badge.textContent = unreadCount > 9 ? '+9' : unreadCount;
            badge.style.display = unreadCount > 0 ? 'flex' : 'none';
        }

        const list = document.getElementById('notifications-list');
        const dropdown = document.getElementById('notif-dropdown');
        if (list && dropdown && dropdown.style.display === 'block') {
            renderNotificationsList(notifs);
        }
    } catch (e) {
        console.warn('No se pudieron sincronizar las notificaciones actualizadas.');
    }
}

/**
 * Marca todas las notificaciones pendientes como leídas.
 */
async function markAllAsRead() {
    try {
        await api.request('/notifications/read-all', 'PUT');
        fetchNotifications();
    } catch (e) {
        console.error('Error al intentar leer todas las notificaciones:', e);
    }
}

/**
 * Alterna la visibilidad del desplegable de notificaciones.
 */
function toggleNotifications() {
    const dropdown = document.getElementById('notif-dropdown');
    if (!dropdown) return;

    const isVisible = dropdown.style.display === 'block';
    dropdown.style.display = isVisible ? 'none' : 'block';

    if (!isVisible) {
        fetchNotifications();
    }
}

/**
 * Renderiza la lista detallada de notificaciones en el desplegable del sidebar.
 */
async function renderNotificationsList(notifs) {
    const list = document.getElementById('notifications-list');
    if (!list) return;

    if (!notifs || notifs.length === 0) {
        list.innerHTML = `
            <div style="padding: 2rem 1rem; text-align: center;">
                <i class="fas fa-bell-slash" style="font-size: 1.8rem; opacity: 0.15; display: block; margin-bottom: 0.75rem;"></i>
                <div style="font-size: 0.82rem; color: var(--text-muted); font-weight: 600;">Sin notificaciones nuevas</div>
                <div style="font-size: 0.75rem; color: rgba(255,255,255,0.25); margin-top: 4px;">Estás al día 🎉</div>
            </div>`;
        return;
    }

    // Iconos y colores por tipo (espejo de notifications.js)
    const TYPE_CFG = {
        info: { icon: 'fa-info-circle', color: 'var(--primary)', bg: 'rgba(0,210,255,0.12)' },
        success: { icon: 'fa-check-circle', color: '#00ff88', bg: 'rgba(0,255,136,0.12)' },
        warning: { icon: 'fa-exclamation-triangle', color: '#ffd700', bg: 'rgba(255,215,0,0.12)' },
        error: { icon: 'fa-times-circle', color: 'var(--danger)', bg: 'rgba(255,59,92,0.12)' },
    };

    const timeAgoShort = (dateInput) => {
        if (!dateInput) return '';
        const iso = typeof dateInput === 'string' && !dateInput.endsWith('Z') && !dateInput.includes('+') ? dateInput + 'Z' : dateInput;
        const diff = Math.floor((Date.now() - new Date(iso)) / 60000);
        if (diff < 1) return 'ahora';
        if (diff < 60) return `${diff}m`;
        if (diff < 1440) return `${Math.floor(diff / 60)}h`;
        return `${Math.floor(diff / 1440)}d`;
    };

    list.innerHTML = '';
    notifs.slice(0, 8).forEach(n => {
        const type = n.type || 'info';
        const cfg = TYPE_CFG[type] || TYPE_CFG.info;
        const isUnread = !n.is_read;

        const div = document.createElement('div');
        div.style.cssText = `
            display: flex; gap: 10px; align-items: flex-start;
            padding: 10px 12px; cursor: pointer;
            transition: background 0.2s;
            border-bottom: 1px solid rgba(255,255,255,0.04);
            opacity: ${isUnread ? '1' : '0.5'};
            position: relative;
        `;

        if (isUnread) {
            div.style.background = 'rgba(0,210,255,0.03)';
        }

        div.innerHTML = `
            <div style="width:32px;height:32px;border-radius:8px;background:${cfg.bg};color:${cfg.color};display:flex;align-items:center;justify-content:center;font-size:0.8rem;flex-shrink:0;">
                <i class="fas ${cfg.icon}"></i>
            </div>
            <div style="flex:1;min-width:0;">
                <div style="font-size:0.82rem;font-weight:${isUnread ? '700' : '500'};color:var(--text-main);display:flex;align-items:center;gap:6px;margin-bottom:2px;">
                    ${isUnread ? `<span style="width:6px;height:6px;background:${cfg.color};border-radius:50%;flex-shrink:0;"></span>` : ''}
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${n.title || 'Notificación'}</span>
                </div>
                <div style="font-size:0.75rem;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${n.message || ''}</div>
                <div style="font-size:0.68rem;color:rgba(255,255,255,0.25);margin-top:3px;">${timeAgoShort(n.created_at)}</div>
            </div>
        `;

        div.onmouseover = () => div.style.background = isUnread ? 'rgba(0,210,255,0.06)' : 'rgba(255,255,255,0.02)';
        div.onmouseout = () => div.style.background = isUnread ? 'rgba(0,210,255,0.03)' : 'transparent';

        if (isUnread) {
            div.onclick = async () => {
                div.style.opacity = '0.5';
                await api.request(`/notifications/${n.id}/read`, 'PUT').catch(() => { });
                n.is_read = true;
                fetchNotifications();
            };
        }

        list.appendChild(div);
    });

    // Enlace a la página completa si hay más
    if (notifs.length > 8) {
        const more = document.createElement('div');
        more.style.cssText = 'text-align:center;padding:10px;font-size:0.75rem;';
        more.innerHTML = `<a href="notifications.html" style="color:var(--primary-color);font-weight:700;">Ver todas (${notifs.length}) →</a>`;
        list.appendChild(more);
    }
}

/**
 * Configuración de eventos globales para el desplegable de notificaciones.
 */
document.addEventListener('click', (e) => {
    const dropdown = document.getElementById('notif-dropdown');
    const trigger = document.getElementById('notif-trigger');
    if (dropdown && dropdown.style.display === 'block' && !dropdown.contains(e.target) && !trigger.contains(e.target)) {
        dropdown.style.display = 'none';
    }
});

// Inicializar el disparador de notificaciones tras la carga del sidebar
setTimeout(() => {
    const trigger = document.getElementById('notif-trigger');
    if (trigger) {
        trigger.onclick = (e) => {
            e.stopPropagation();
            toggleNotifications();
        };
    }
}, 500);
