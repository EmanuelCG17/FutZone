/**
 * Lógica de Gestión de Usuarios para Administradores
 * Maneja la visualización, filtrado y edición de privilegios de los usuarios.
 */

let currentUserId = null;
let allUsers = []; // Cache global para búsqueda instantánea de usuarios

document.addEventListener('DOMContentLoaded', async () => {
    console.log('[Security] Inicializando protecciones de administrador...');
    try {
        const me = await api.get('/users/me');
        if (me) {
            currentUserId = me.id;
            console.log('[Security] Usuario actual identificado:', currentUserId, 'Rol:', me.role);
        }
    } catch (e) {
        console.error('[Security Error] No se pudo obtener el perfil del administrador logueado.', e);
    }

    loadUsers();

    // Buscador en tiempo real de usuarios
    const searchInput = document.getElementById('userSearch');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            filterUsers(term);
        });
    }

    // Escuchar cambios dinámicos en el selector de roles para aplicar lógica de seguridad
    document.getElementById('editUserRole').addEventListener('change', (e) => {
        const newRole = e.target.value.toLowerCase();
        const masterKeyWrapper = document.getElementById('masterKeyWrapper');
        const originalRole = document.getElementById('editUserRole').dataset.originalRole || '';

        // Si el usuario destino es admin O el nuevo rol seleccionado es admin, se requiere clave maestra
        const isSelf = Number(document.getElementById('editUserId').value) === Number(currentUserId);

        if (!isSelf && (newRole === 'admin' || originalRole.toLowerCase() === 'admin')) {
            masterKeyWrapper.style.display = 'block';
        } else {
            masterKeyWrapper.style.display = 'none';
        }
    });
});

/**
 * Carga la lista completa de usuarios desde el backend.
 */
async function loadUsers() {
    const container = document.getElementById('usersTableContainer');
    try {
        console.log('[AdminUsers] Descargando base de datos de usuarios...');
        allUsers = await api.get('/users/');
        renderUsersTable(allUsers);
    } catch (error) {
        container.innerHTML = `<div class="card alert-error">Error al sincronizar usuarios: ${error.message}</div>`;
    }
}

/**
 * Filtra los usuarios en memoria y actualiza la tabla de visualización.
 * @param {string} term - Términe de búsqueda (nombre o email).
 */
function filterUsers(term) {
    const filtered = allUsers.filter(user => {
        const name = (user.full_name || '').toLowerCase();
        const email = (user.email || '').toLowerCase();
        return name.includes(term) || email.includes(term);
    });
    renderUsersTable(filtered);
}

/**
 * Renderiza la tabla de usuarios con un diseño profesional y limpio.
 * @param {Array} users - Lista de usuarios a renderizar.
 */
function renderUsersTable(users) {
    const container = document.getElementById('usersTableContainer');

    if (!users || users.length === 0) {
        container.innerHTML = '<div class="empty-placeholder"><i class="fas fa-search"></i><strong>Sin resultados</strong><p>No se encontraron usuarios que coincidan con la búsqueda.</p></div>';
        return;
    }

    const roleLabels = { admin: 'Admin', organizer: 'Organizador', referee: 'Árbitro', team: 'Equipo', player: 'Jugador' };
    const roleClasses = { admin: 'status-pill active', organizer: 'status-pill open', referee: 'badge badge-info', team: 'status-pill played', player: 'badge badge-neutral' };

    let html = `
        <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;">
            <thead>
                <tr style="border-bottom:2px solid rgba(0,210,255,0.15);">
                    <th style="padding:14px 16px;text-align:left;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;">Identidad</th>
                    <th style="padding:14px 16px;text-align:left;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;">Correo</th>
                    <th style="padding:14px 16px;text-align:left;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;">Privilegios</th>
                    <th style="padding:14px 16px;text-align:left;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;">Estado</th>
                    <th style="padding:14px 16px;text-align:right;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;">Acciones</th>
                </tr>
            </thead>
            <tbody>
    `;

    users.forEach((user, idx) => {
        const initials = (user.full_name || 'U').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
        const roleKey = (user.role || '').toLowerCase();
        const roleCls = roleClasses[roleKey] || 'badge badge-info';
        const roleLabel = roleLabels[roleKey] || user.role;
        const rowBg = idx % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'transparent';

        html += `
            <tr style="border-bottom:1px solid rgba(255,255,255,0.04);background:${rowBg};transition:background 0.2s;">
                <td style="padding:12px 16px;">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <div class="person-avatar" style="width:34px;height:34px;font-size:0.72rem;flex-shrink:0;">${initials}</div>
                        <span style="font-weight:700;font-size:0.9rem;">${user.full_name || 'Sin Nombre'}</span>
                    </div>
                </td>
                <td style="padding:12px 16px;font-size:0.85rem;color:var(--text-muted);">${user.email}</td>
                <td style="padding:12px 16px;"><span class="${roleCls}">${roleLabel}</span></td>
                <td style="padding:12px 16px;">
                    <div style="display:flex;align-items:center;gap:6px;font-size:0.85rem;">
                        <span style="color:${user.is_active ? '#00ffa3' : '#ff6b6b'};font-size:0.55rem;">●</span>
                        <span style="color:${user.is_active ? '#00ffa3' : 'var(--text-muted)'};font-weight:600;">${user.is_active ? 'Activo' : 'Restringido'}</span>
                    </div>
                </td>
                <td>
                    <div class="d-flex gap-1 justify-center">
                        <button class="btn btn-ghost btn-xs" title="Editar Rol/Estado" onclick="openEditUserModal(${user.id}, '${(user.full_name || user.email).replace(/'/g, '\\\'')}', '${user.role}', ${user.is_active})">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-premium-danger" style="width:32px; height:32px; border-radius:10px;" title="Eliminar Usuario" onclick="deleteUser(${user.id}, '${(user.full_name || user.email).replace(/'/g, '\\\'')}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });

    html += '</tbody></table></div>';
    container.innerHTML = html;
}

/**
 * Abre el modal lateral para editar los datos de un usuario.
 */
function openEditUserModal(id, name, role, active) {
    console.log(`[AdminModal] Abriendo edición para: ${name} (ID: ${id}, Rol: ${role})`);

    const roleSelector = document.getElementById('editUserRole');
    const masterKeyWrapper = document.getElementById('masterKeyWrapper');
    const masterKeyInput = document.getElementById('masterKeyInput');

    // Guardar rol original para comparaciones dinámicas de seguridad
    roleSelector.dataset.originalRole = role;

    // Limpiar estado previo del modal
    masterKeyInput.value = '';
    masterKeyWrapper.style.display = 'none';
    roleSelector.disabled = false;
    document.getElementById('modalMessageContainer').innerHTML = '';

    // Poblar datos del usuario en los campos
    document.getElementById('editUserId').value = id;
    document.getElementById('editUserName').value = name;
    roleSelector.value = role.toLowerCase();
    document.getElementById('editUserStatus').value = active ? 'active' : 'inactive';

    // Lógica de Seguridad: Un administrador no puede cambiarse su propio rol
    const isSelf = Number(id) === Number(currentUserId);
    const isTargetAdmin = role.toLowerCase() === 'admin';

    if (isSelf) {
        console.log('[Security] Bloqueando cambio de rol para perfil propio.');
        roleSelector.disabled = true;
    } else if (isTargetAdmin) {
        console.log('[Security] Usuario destino es Administrador. Se requiere Clave Maestra.');
        masterKeyWrapper.style.display = 'block';
    }

    document.getElementById('modalOverlay').style.display = 'flex';
}

/**
 * Cierra el modal de administración de usuarios.
 */
function closeUserModal() {
    document.getElementById('modalMessageContainer').innerHTML = '';
    document.getElementById('modalOverlay').style.display = 'none';
}

/**
 * Procesa el envío del formulario de edición de usuario con validación de clave maestra.
 */
document.getElementById('editUserForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editUserId').value;
    const role = document.getElementById('editUserRole').value;
    const active = document.getElementById('editUserStatus').value === 'active';
    const masterKeyInput = document.getElementById('masterKeyInput');

    // Validación de Clave Maestra si el destino es un rol crítico
    const masterKeyWrapper = document.getElementById('masterKeyWrapper');
    const modalMsg = document.getElementById('modalMessageContainer');
    if (masterKeyWrapper.style.display === 'block') {
        if (masterKeyInput.value !== 'futzone1721') {
            modalMsg.innerHTML = `
                <div class="alert alert-error" style="margin-top:10px;padding:10px 14px;font-size:0.82rem;">
                    <i class="fas fa-shield-alt"></i> Clave Maestra incorrecta. La acción fue bloqueada.
                </div>`;
            masterKeyInput.value = '';
            masterKeyInput.focus();
            return;
        }
    }

    try {
        await api.request(`/users/${id}`, 'PUT', { role, is_active: active });
        showMessage('Usuario actualizado correctamente', 'success');
        closeUserModal();
        await loadUsers();
    } catch (error) {
        const modalMsg = document.getElementById('modalMessageContainer');
        modalMsg.innerHTML = `
            <div class="alert alert-error" style="margin-top:10px;padding:10px 14px;font-size:0.82rem;">
                <i class="fas fa-exclamation-circle"></i> ${error.message}
            </div>`;
    }
});

/**
 * Elimina un usuario definitivamente del sistema (Solo Admin).
 */
async function deleteUser(userId, name) {
    const confirmation = await confirmAction(
        `¿Estás seguro de que deseas eliminar permanentemente al usuario ${name}? Esta acción no se puede deshacer.`
    );

    if (!confirmation) return;

    try {
        console.log(`[Admin] Eliminando usuario #${userId}...`);
        await api.request(`/users/${userId}`, 'DELETE');

        showMessage('Usuario eliminado correctamente.', 'success');
        loadUsers(); // Recargar la lista
    } catch (err) {
        console.error('[Admin] Error al eliminar usuario:', err);
        showMessage(err.message || 'No se pudo eliminar al usuario.', 'error');
    }
}
