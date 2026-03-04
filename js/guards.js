/**
 * --- GUARDIA DE ACCESO ---
 * Verifica de forma inmediata si el usuario está autenticado.
 * Se debe incluir al principio de las páginas protegidas para evitar que los 
 * usuarios no logueados vean contenido privado antes de ser redirigidos.
 */
(function checkAuth() {
    // Busca el token de autenticación en las cookies
    const token = getCookie('authToken');
    if (!token) {
        // Si no hay token, el usuario es enviado a la página de inicio de sesión
        window.location.href = 'login.html';
    }
})();
