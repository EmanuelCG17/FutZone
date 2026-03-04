/**
 * --- FORMULARIO DE REGISTRO DE ÁRBITROS ---
 * Maneja la creación y edición del perfil profesional para los jueces.
 */

document.addEventListener('DOMContentLoaded', async () => {
    const form = document.getElementById('refereeForm');
    const formTitle = document.getElementById('formTitle');

    // Verifica de forma proactiva si el árbitro logueado ya posee un perfil previo
    try {
        console.log('[RefereeForm] Verificando existencia de perfil técnico...');
        const existingProfile = await api.get('/referees/me');
        if (existingProfile) {
            // Si existe, se prepara la interfaz para edición en lugar de creación
            if (formTitle) formTitle.innerHTML = 'Editar Perfil de <span>Árbitro</span>';
            loadRefereeData(existingProfile);
        }
    } catch (error) {
        // Si no existe perfil vinculado al usuario actual, se procede con la creación normal
        console.log('[RefereeForm] No se encontró perfil previo, iniciando modo creación.');
    }

    // Configura el escuchador de envío para el formulario
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveReferee();
        });
    }
});

/**
 * Puebla los campos del formulario con los datos recuperados del perfil existente.
 * @param {object} referee - Objeto con los datos del árbitro.
 */
function loadRefereeData(referee) {
    const nameEl = document.getElementById('name');
    const licenseEl = document.getElementById('license_number');
    const emailEl = document.getElementById('email');
    const phoneEl = document.getElementById('phone');

    if (nameEl) nameEl.value = referee.name || '';
    if (licenseEl) licenseEl.value = referee.license_number || '';
    if (emailEl) emailEl.value = referee.email || '';
    if (phoneEl) phoneEl.value = referee.phone || '';
}

/**
 * Guarda los cambios o registra un nuevo perfil de árbitro en el sistema.
 */
async function saveReferee() {
    try {
        const formData = {
            name: document.getElementById('name').value,
            license_number: document.getElementById('license_number').value || null,
            email: document.getElementById('email').value || null,
            phone: document.getElementById('phone').value || null
        };

        console.log('[RefereeForm] Procesando datos del perfil:', formData);

        // Se determina si se debe realizar un registro (POST) o una actualización (PUT)
        try {
            const existingProfile = await api.get('/referees/me');
            // Modo Actualización
            await api.request(`/referees/${existingProfile.id}`, 'PUT', formData);
            showMessage('Perfil de árbitro actualizado exitosamente en el sistema.', 'success');
        } catch (error) {
            // Modo Creación inicial
            await api.post('/referees/', formData);
            showMessage('Tu perfil profesional de árbitro ha sido creado correctamente.', 'success');
        }

        // Redirigir al panel de control tras una operación exitosa
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1500);

    } catch (error) {
        console.error('[RefereeForm] Error crítico durante el guardado:', error);
        showMessage(`Error técnico al intentar guardar el perfil: ${error.message}`, 'error');
    }
}
