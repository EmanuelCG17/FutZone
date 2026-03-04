/**
 * --- GESTIÓN DE FORMULARIO DE TORNEOS ---
 * Maneja la creación, edición y guardado de la configuración de torneos.
 */

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('tournamentForm');
    const tournamentId = getQueryParam('id');
    const formTitle = document.getElementById('formTitle');

    // Si hay un ID en la URL, estamos en modo EDICIÓN
    if (tournamentId) {
        if (formTitle) formTitle.innerHTML = 'Editar <span>Torneo</span>';
        loadTournamentForEdit(tournamentId);
    }

    // Escucha el envío del formulario
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveTournament(tournamentId);
        });
    }
});

/**
 * Carga los datos de un torneo existente para su edición.
 */
async function loadTournamentForEdit(id) {
    try {
        const tournament = await api.get(`/tournaments/${id}/`);

        // Formatea las fechas para que sean compatibles con input[type="date"] (YYYY-MM-DD)
        if (tournament.start_date) {
            tournament.start_date = tournament.start_date.split('T')[0];
        }
        if (tournament.end_date) {
            tournament.end_date = tournament.end_date.split('T')[0];
        }

        // Asigna los valores a los campos del formulario
        document.getElementById('name').value = tournament.name || '';
        document.getElementById('startDate').value = tournament.start_date || '';
        document.getElementById('endDate').value = tournament.end_date || '';
        document.getElementById('type').value = tournament.type || 'League';
    } catch (error) {
        showMessage(`Error al cargar los datos del torneo: ${error.message}`, 'error');
    }
}

/**
 * Recopila los datos y los envía a la API (POST para nuevo, PUT para actualizar).
 */
async function saveTournament(id) {
    try {
        const formData = {
            name: document.getElementById('name').value,
            start_date: document.getElementById('startDate').value,
            end_date: document.getElementById('endDate').value,
            type: document.getElementById('type').value
        };

        if (id) {
            // Actualización de torneo existente
            await api.request(`/tournaments/${id}/`, 'PUT', formData);
            showMessage('Torneo actualizado correctamente', 'success');
        } else {
            // Creación de nuevo torneo
            await api.post('/tournaments/', formData);
            showMessage('Torneo creado con éxito', 'success');
        }

        // Redirige al listado tras un breve retraso para que se vea el mensaje de éxito
        setTimeout(() => {
            window.location.href = 'tournaments.html';
        }, 1500);
    } catch (error) {
        showMessage(`Error al guardar: ${error.message}`, 'error');
    }
}
