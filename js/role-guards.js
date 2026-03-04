/**
 * --- GESTIÓN DE ROLES Y PERMISOS ---
 * Define los roles disponibles y las funciones para proteger rutas y elementos UI.
 */
const ROLES = {
    ADMIN: 'admin',
    ORGANIZER: 'organizer',
    TEAM: 'equipo',
    PLAYER: 'jugador',
    REFEREE: 'referi',
    USER: 'user'
};

// normalizeRole ahora reside en utils.js para ser compartido entre módulos.

/**
 * Verifica si el usuario actual tiene uno de los roles permitidos.
 * @param {string[]} allowedRoles - Lista de roles que pueden acceder (ej: ['admin', 'organizer'])
 * @returns {boolean}
 */
function hasRole(allowedRoles) {
    let userRole = getCookie('userRole');
    if (!userRole) return false;

    userRole = normalizeRole(userRole);
    // Normalize allowedRoles as well for comparison
    const normalizedAllowed = allowedRoles.map(r => normalizeRole(r));
    return normalizedAllowed.includes(userRole);
}

/**
 * Protege una página completa. Si el usuario no tiene permiso, lo redirige al dashboard.
 * @param {string[]} allowedRoles 
 */
function requireRole(allowedRoles) {
    if (!hasRole(allowedRoles)) {
        window.location.href = 'dashboard.html';
    }
}

/**
 * Controla la visibilidad de elementos individuales basándose en el atributo 'data-role'.
 * Ejemplo: <button data-role="admin">Borrar</button> solo será visible para administradores.
 */
function applyRoleVisibility() {
    const userRole = getCookie('userRole');
    // Busca todos los elementos que tengan el atributo data-role
    const elements = document.querySelectorAll('[data-role]');

    elements.forEach(el => {
        // Separa los roles permitidos y los normaliza
        const allowedRoles = el.dataset.role.split(',').map(r => normalizeRole(r.trim()));
        const currentRole = normalizeRole(userRole);

        // Si el usuario no está logueado o su rol no está en la lista, oculta el elemento
        if (!currentRole || !allowedRoles.includes(currentRole)) {
            el.style.display = 'none';
        } else {
            el.style.display = '';
        }
    });
}

// Ejecuta la verificación de visibilidad automáticamente cuando el DOM está listo
document.addEventListener('DOMContentLoaded', applyRoleVisibility);
