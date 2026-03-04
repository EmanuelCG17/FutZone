/**
 * --- GESTIÓN DE FORMULARIO DE JUGADORES ---
 * Maneja el registro, edición y asignación de equipos para los futbolistas.
 */

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('playerForm');
    const playerId = getQueryParam('id');
    const userRole = getCookie('userRole');
    const formTitle = document.getElementById('formTitle');

    // Muestra la selección de equipo para roles con permisos de gestión
    if ([ROLES.ADMIN, ROLES.ORGANIZER, ROLES.TEAM].includes(userRole)) {
        const teamGroup = document.getElementById('teamSelectGroup');
        if (teamGroup) teamGroup.style.display = 'block';

        if (userRole === ROLES.TEAM) {
            loadMyTeam();
        } else {
            loadTeams();
        }
    }

    // Modo EDICIÓN: cambia el título y carga los datos actuales
    if (playerId) {
        if (formTitle) formTitle.innerHTML = 'Editar <span>Jugador</span>';
        loadPlayerForEdit(playerId);
    }

    // Escucha el evento de envío
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await savePlayer(playerId);
        });
    }
});

/**
 * Obtiene la lista de equipos disponibles para el selector (solo Admin).
 */
async function loadTeams() {
    try {
        const teams = await api.get('/teams/');
        const select = document.getElementById('teamId');

        if (select) {
            // Mantiene la opción por defecto y agrega los equipos
            teams.forEach(t => {
                const option = document.createElement('option');
                option.value = t.id;
                option.textContent = `🛡️ ${t.name}`;
                select.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error al cargar la lista de equipos:', error);
    }
}

/**
 * Carga los detalles del jugador para poblar el formulario.
 */
async function loadPlayerForEdit(id) {
    try {
        const player = await api.get(`/players/${id}`);

        // Junta nombre y apellido para el campo único del formulario
        const fullName = `${player.first_name || ''} ${player.last_name || ''}`.trim();
        document.getElementById('name').value = fullName;
        document.getElementById('email').value = player.email || '';
        document.getElementById('position').value = player.position || 'Delantero';
        document.getElementById('number').value = player.number || '';

        // Selecciona el equipo actual si existe el campo
        const teamSelect = document.getElementById('teamId');
        if (teamSelect) {
            teamSelect.value = player.team_id || '';
        }
    } catch (error) {
        showMessage(`Error al cargar el perfil del jugador: ${error.message}`, 'error');
    }
}

/**
 * Carga el equipo propio del usuario (para rol TEAM).
 */
async function loadMyTeam() {
    try {
        const team = await api.get('/teams/me');
        const select = document.getElementById('teamId');
        if (select && team) {
            // Limpia y añade solo este equipo, luego lo bloquea
            select.innerHTML = `<option value="${team.id}" selected>${team.name}</option>`;
            select.disabled = true;
        }
    } catch (error) {
        console.error('Error al cargar mi equipo:', error);
    }
}

/**
 * Procesa el guardado (Creación o Actualización).
 */
async function savePlayer(id) {
    try {
        // Divide el nombre ingresado para cumplir con el esquema del backend (first/last name)
        const fullName = document.getElementById('name').value.trim();
        const nameParts = fullName.split(' ');
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';

        const formData = {
            first_name: firstName,
            last_name: lastName,
            email: document.getElementById('email').value || null,
            position: document.getElementById('position').value,
            number: parseInt(document.getElementById('number').value) || null
        };

        // Incluye el equipo seleccionado si el campo está disponible
        const teamSelect = document.getElementById('teamId');
        if (teamSelect && teamSelect.value) {
            formData.team_id = parseInt(teamSelect.value);
        }

        if (id) {
            await api.request(`/players/${id}`, 'PUT', formData);
            showMessage('Ficha de jugador actualizada', 'success');
        } else {
            await api.post('/players/', formData);
            showMessage('Jugador registrado exitosamente', 'success');
        }

        // Regresa al listado
        setTimeout(() => {
            window.location.href = 'players.html';
        }, 1500);
    } catch (error) {
        showMessage(`Error al procesar la solicitud: ${error.message}`, 'error');
    }
}
