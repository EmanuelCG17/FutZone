/**
 * --- MÓDULO DE AUTENTICACIÓN ---
 * Gestiona el inicio de sesión, registro, recuperación de contraseña y cierre de sesión.
 */

/**
 * Procesa el inicio de sesión del usuario.
 * @param {string} email 
 * @param {string} password 
 */
async function handleLogin(email, password) {
    try {
        // Preparación de datos en formato URLSearchParams (requerido por OAuth2 en FastAPI)
        const formData = new URLSearchParams();
        formData.append('username', email);
        formData.append('password', password);

        // Realiza la petición de login directamente (usa x-www-form-urlencoded)
        const response = await fetch(`${CONFIG.API_URL}/login/access-token`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: formData
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.detail || 'Error al iniciar sesión');
        }

        const data = await response.json();

        // Si el login es exitoso, guarda el token y obtiene los datos del usuario
        if (data.access_token) {
            setCookie('authToken', data.access_token);

            // Obtiene los detalles del usuario actual para conocer su rol
            const user = await api.get('/users/me');
            setCookie('userRole', user.role);
            sessionStorage.setItem('userRole', user.role); // Caché inmediata para el sidebar

            // Si es árbitro, obtener su ID de árbitro específico para gestionar actas
            if (user.role === 'referee' || user.role === 'referi') {
                try {
                    const refereeProfile = await api.get('/referees/me');
                    if (refereeProfile && refereeProfile.id) {
                        setCookie('refereeId', refereeProfile.id);
                    }
                } catch (e) {
                    console.error('No se pudo cargar el perfil de árbitro:', e);
                }
            }

            // Redirección basada en el rol del usuario
            if (user.role === 'admin') {
                window.location.href = 'admin-dashboard.html';
            } else {
                window.location.href = 'dashboard.html';
            }
        }
    } catch (error) {
        showMessage(error.message, 'error');
    }
}

/**
 * Procesa el registro de nuevos usuarios.
 * @param {string} name 
 * @param {string} email 
 * @param {string} password 
 * @param {string} role 
 */
async function handleRegister(name, email, password, role) {
    try {
        // Envía los datos de registro al backend
        await api.post('/users/', { full_name: name, email, password, role });
        showMessage('Registro exitoso. Por favor inicia sesión.', 'success');

        // Redirige al login después de 2 segundos para que el usuario vea el mensaje
        setTimeout(() => {
            window.location.href = 'login.html';
        }, 2000);
    } catch (error) {
        showMessage(error.message, 'error');
    }
}

/**
 * Solicita un correo de recuperación de contraseña.
 * @param {string} email 
 */
async function handleForgotPassword(email) {
    try {
        const response = await api.post('/forgot-password', { email });
        showMessage(response.msg || 'Se ha enviado un correo de recuperación.', 'success');
    } catch (error) {
        showMessage(error.message, 'error');
    }
}

/**
 * Establece una nueva contraseña usando un token de recuperación.
 * @param {string} token 
 * @param {string} newPassword 
 */
async function handleResetPassword(token, newPassword) {
    try {
        await api.post('/reset-password', { token, new_password: newPassword });
        showMessage('Contraseña restablecida correctamente.', 'success');
        setTimeout(() => {
            window.location.href = 'login.html';
        }, 3000);
    } catch (error) {
        showMessage(error.message, 'error');
    }
}

/**
 * Cierra la sesión activa del usuario.
 */
function logout() {
    // Elimina las cookies de sesión
    deleteCookie('authToken');
    deleteCookie('userRole');

    // Limpia almacenamiento local por si acaso
    localStorage.clear();
    sessionStorage.clear();

    // Redirige a la página de inicio de sesión
    window.location.href = 'login.html';
}
