/**
 * NOTIFICACIONES — JS PREMIUM
 * Sincronizado con las clases del nuevo notifications.html:
 *   .nf-card  .nf-ico  .ti/.ts/.tw/.te  .nf-dot  .nf-chip
 */

let _all = [];       // caché local
let _filter = 'all';   // filtro activo

/* ── Mapeo de tipos ──────────────────────────────────────────── */
const TIPO = {
    info: { icon: 'fa-info-circle', cls: 'ti' },
    success: { icon: 'fa-check-circle', cls: 'ts' },
    error: { icon: 'fa-times-circle', cls: 'te' },
};

/* ── Clase activa del chip por tipo ────────────────────────── */
const CHIP_ACTIVE = {
    all: 'on',
    info: 'on',
    success: 'on-s',
    error: 'on-e',
};

/* ── Tiempo relativo ─────────────────────────────────────────── */
function timeAgo(dateInput) {
    if (!dateInput) return '';
    // Asegurar que sea UTC si viene de la DB sin 'Z'
    const iso = typeof dateInput === 'string' && !dateInput.endsWith('Z') && !dateInput.includes('+') ? dateInput + 'Z' : dateInput;
    const s = Math.floor((Date.now() - new Date(iso)) / 1000);
    if (s < 60) return 'hace un momento';
    if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
    if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
    if (s < 604800) return `hace ${Math.floor(s / 86400)} días`;
    return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
}

/* ── Grupo por fecha ─────────────────────────────────────────── */
function dateGroup(dateInput) {
    if (!dateInput) return 'Más antiguas';
    const iso = typeof dateInput === 'string' && !dateInput.endsWith('Z') && !dateInput.includes('+') ? dateInput + 'Z' : dateInput;
    const now = new Date();
    const d = new Date(iso);

    // Normalizar a inicio de día para comparación de calendario
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
    const lastWeek = new Date(today); lastWeek.setDate(lastWeek.getDate() - 7);

    if (d >= today) return 'Hoy';
    if (d >= yesterday) return 'Ayer';
    if (d >= lastWeek) return 'Esta semana';
    return 'Más antiguas';
}

/* ════════════════════════════════════════════════════════════
   CARGA PRINCIPAL
════════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', loadNotifications);

async function loadNotifications() {
    try {
        _all = await api.get('/notifications');
    } catch {
        _renderError();
        return;
    }
    _updateHero(_all);
    _updateCounts(_all);
    _updateBtns(_all);
    _renderList(_all, _filter);
    updateNotificationBadge();
}

/* ── Hero ────────────────────────────────────────────────────── */
function _updateHero(notifs) {
    const total = notifs.length;
    const unread = notifs.filter(n => !n.is_read).length;
    const read = total - unread;

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('statTotal', total);
    set('statUnread', unread);
    set('statRead', read);

    const elU = document.getElementById('statUnread');
    if (elU) elU.className = `nf-stat-n${unread > 0 ? ' accent' : ''}`;

    const dot = document.getElementById('heroDot');
    if (dot) dot.style.display = unread > 0 ? 'block' : 'none';

    const sub = document.getElementById('heroSubtitle');
    if (sub) sub.textContent = unread > 0
        ? `Tienes ${unread} notificación${unread > 1 ? 'es' : ''} sin leer.`
        : total > 0 ? 'Estás completamente al día. ✓' : 'No tienes notificaciones aún.';
}

/* ── Contadores de filtro ────────────────────────────────────── */
function _updateCounts(notifs) {
    ['all', 'info', 'success', 'error'].forEach(t => {
        const el = document.getElementById(`cnt-${t}`);
        if (!el) return;
        const n = t === 'all' ? notifs.length : notifs.filter(x => (x.type || 'info') === t).length;
        el.textContent = n;
        el.style.display = n > 0 ? 'inline-flex' : 'none';
    });
}

/* ── Botones de toolbar ──────────────────────────────────────── */
function _updateBtns(notifs) {
    const unread = notifs.filter(n => !n.is_read).length;
    const bm = document.getElementById('btnMarkAll');
    const bc = document.getElementById('btnClear');
    if (bm) bm.style.display = unread > 0 ? 'inline-flex' : 'none';
    if (bc) bc.style.display = notifs.length > 0 ? 'inline-flex' : 'none';
}

/* ════════════════════════════════════════════════════════════
   RENDERIZADO
════════════════════════════════════════════════════════════ */
function _renderList(notifs, filter) {
    const wrap = document.getElementById('notificationsList');
    if (!wrap) return;

    // Quitar skeleton
    const skel = document.getElementById('skeletonLoader');
    if (skel) skel.remove();
    wrap.innerHTML = '';

    const filtered = filter === 'all'
        ? notifs
        : notifs.filter(n => (n.type || 'info') === filter);

    if (!filtered.length) { wrap.innerHTML = _emptyHTML(filter !== 'all'); return; }

    /* Agrupar por fecha */
    const ORDER = ['Hoy', 'Ayer', 'Esta semana', 'Más antiguas'];
    const groups = {};
    filtered.forEach(n => {
        const g = dateGroup(n.created_at);
        (groups[g] = groups[g] || []).push(n);
    });

    ORDER.forEach(gName => {
        if (!groups[gName]) return;
        const section = document.createElement('div');

        // Etiqueta de grupo
        const lbl = document.createElement('div');
        lbl.className = 'nf-group-label';
        lbl.textContent = gName;
        section.appendChild(lbl);

        groups[gName].forEach((n, i) => section.appendChild(_buildCard(n, i)));
        wrap.appendChild(section);
    });
}

function _buildCard(n, idx) {
    const type = n.type || 'info';
    const cfg = TIPO[type] || TIPO.info;
    const isUnread = !n.is_read;

    const isInvitation = type === 'invitation';

    const card = document.createElement('div');
    card.className = `nf-card ${isUnread ? 'unread' : 'read'} ${cfg.cls} ${isInvitation ? 'invitation' : ''}`;
    // Efecto de cascada escalonado
    card.style.animationDelay = `${idx * 0.06}s`;

    // Extraer Team ID si es invitación y está sin leer
    let invAction = '';
    if (isInvitation && isUnread) {
        const match = (n.message || '').match(/\[TEAM_ID:(\d+)\]/);
        const teamId = match ? match[1] : null;
        invAction = `
            <div class="nf-actions" style="margin-top:12px; display:flex; gap:8px;">
                <button class="btn btn-primary btn-xs" onclick="acceptInvitation(${teamId}, ${n.id})" style="padding:4px 12px; font-size:0.75rem;">
                    <i class="fas fa-paper-plane"></i> Postularse
                </button>
                <button class="btn btn-outline btn-xs" onclick="declineInvitation(${n.id})" style="padding:4px 12px; font-size:0.75rem; border-color:rgba(255,255,255,0.1);">
                    Declinar
                </button>
            </div>
        `;
    } else if (isInvitation && !isUnread) {
        invAction = `
            <div class="nf-status-msg" style="margin-top:8px; font-size:0.75rem; color:var(--text-muted); display:flex; align-items:center; gap:6px;">
                <i class="fas fa-check-circle" style="color:var(--success);"></i> Invitación procesada
            </div>
        `;
    }

    card.innerHTML = `
        <div class="nf-ico"><i class="fas ${isInvitation ? 'fa-envelope-open-text' : cfg.icon}"></i></div>
        <div class="nf-body">
            <div class="nf-row1">
                <div class="nf-title">
                    ${isUnread ? '<span class="nf-dot"></span>' : ''}
                    ${n.title || 'Notificación'}
                </div>
                <span class="nf-time">
                    <i class="far fa-clock"></i>
                    ${timeAgo(n.created_at)}
                </span>
            </div>
            <div class="nf-msg">${(n.message || '').replace(/\[TEAM_ID:\d+\]/, '').trim()}</div>
            ${invAction}
        </div>
        ${isUnread && !isInvitation ? `<button class="nf-check" onclick="markAsRead(${n.id},this)" title="Marcar como leída"><i class="fas fa-check"></i></button>` : ''}
    `;
    return card;
}

/* ── Acciones de Invitación ─────────────────────────────────── */
async function acceptInvitation(teamId, notificationId) {
    if (!teamId) { _msg('Error: No se pudo identificar el equipo.', 'error'); return; }

    // Marcar como leída antes de irse
    try { await api.request(`/notifications/${notificationId}/read`, 'PUT'); } catch (e) { }

    // Redirigir al equipo con flag de auto_apply
    window.location.href = `team-detail.html?id=${teamId}&auto_apply=true`;
}

async function declineInvitation(notificationId) {
    if (!await confirmAction('¿Estás seguro de que deseas declinar esta invitación? Se notificará al equipo.')) return;

    try {
        await api.post(`/players/invite-user/${notificationId}/decline`);

        // Actualizar estado local inmediatamente para feedback instantáneo
        const n = _all.find(x => x.id === notificationId);
        if (n) n.is_read = true;

        _updateHero(_all);
        _updateCounts(_all);
        _updateBtns(_all);
        updateNotificationBadge();
        _renderList(_all, _filter);

        _msg('Invitación declinada correctamente.', 'info');

        // Recarga suave por si hubo cambios en el servidor
        setTimeout(() => loadNotifications(), 1000);
    } catch (error) {
        _msg('Error al declinar invitación: ' + error.message, 'error');
    }
}
function _emptyHTML(filtered) {
    return `<div class="nf-empty">
        <div class="nf-empty-ico"><i class="fas ${filtered ? 'fa-filter' : 'fa-bell-slash'}"></i></div>
        <h3>${filtered ? 'Sin resultados en este filtro' : '¡Todo al día!'}</h3>
        <p>${filtered
            ? 'No hay notificaciones de esta categoría. Prueba otro filtro.'
            : 'No tienes notificaciones pendientes en este momento.'}</p>
    </div>`;
}

function _renderError() {
    const skel = document.getElementById('skeletonLoader');
    if (skel) skel.remove();
    const wrap = document.getElementById('notificationsList');
    if (wrap) wrap.innerHTML = `<div class="nf-empty">
        <div class="nf-empty-ico"><i class="fas fa-plug"></i></div>
        <h3>Sin conexión</h3>
        <p>No se pudieron cargar tus notificaciones. Intenta de nuevo.</p>
    </div>`;
}

/* ════════════════════════════════════════════════════════════
   FILTRO
════════════════════════════════════════════════════════════ */
function applyFilter(filter, btn) {
    _filter = filter;

    // Resetea todos los chips y aplica la clase correcta al activo
    document.querySelectorAll('.nf-chip').forEach(b => {
        b.classList.remove('on', 'on-s', 'on-w', 'on-e');
    });
    if (btn) btn.classList.add(CHIP_ACTIVE[filter] || 'on');

    _renderList(_all, _filter);
}

/* ════════════════════════════════════════════════════════════
   ACCIONES
════════════════════════════════════════════════════════════ */
async function markAsRead(id, btnEl) {
    const card = btnEl?.closest('.nf-card');
    if (card) { card.style.transition = 'all 0.25s'; card.style.transform = 'translateX(8px)'; card.style.opacity = '0.3'; }

    try {
        await api.request(`/notifications/${id}/read`, 'PUT');
        const n = _all.find(x => x.id === id);
        if (n) n.is_read = true;

        _updateHero(_all);
        _updateCounts(_all);
        _updateBtns(_all);
        updateNotificationBadge();

        setTimeout(() => _renderList(_all, _filter), 260);
    } catch {
        if (card) { card.style.transform = ''; card.style.opacity = ''; }
    }
}

async function markAllAsRead() {
    const btn = document.getElementById('btnMarkAll');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>'; }
    try {
        await api.request('/notifications/read-all', 'PUT');
        _all.forEach(n => n.is_read = true);
        _updateHero(_all); _updateCounts(_all); _updateBtns(_all);
        updateNotificationBadge();
        _renderList(_all, _filter);
        _msg('Todas las notificaciones marcadas como leídas.', 'success');
    } catch {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check-double"></i> Marcar leídas'; }
    }
}

async function clearAllNotifications() {
    if (!await confirmAction('¿Eliminar permanentemente todas tus notificaciones? Esta acción no se puede deshacer.')) return;
    const btn = document.getElementById('btnClear');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>'; }

    try {
        await api.delete('/notifications');
        _all = [];
        _updateHero(_all); _updateCounts(_all); _updateBtns(_all);
        updateNotificationBadge();
        _renderList(_all, _filter);
        _msg('Centro de notificaciones vaciado correctamente.', 'success');
    } catch (error) {
        _msg('Error al limpiar notificaciones: ' + error.message, 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-trash-alt"></i> Limpiar'; }
    }
}

async function updateNotificationBadge() {
    const badge = document.getElementById('notifBadge');
    if (!badge) return;

    // Si estamos en la página de notificaciones, usamos el caché local _all filtrado
    // para que el badge coincida con lo que el usuario ve.
    const unreadCount = _all.filter(n => !n.is_read).length;

    badge.textContent = unreadCount > 9 ? '+9' : unreadCount;
    badge.style.display = unreadCount > 0 ? 'flex' : 'none';
}

function _msg(text, type = 'success') {
    const el = document.getElementById('messageContainer');
    if (!el) return;
    el.innerHTML = `<div class="alert alert-${type}" style="margin-bottom:1rem;">${text}</div>`;
    setTimeout(() => { el.innerHTML = ''; }, 4000);
}
