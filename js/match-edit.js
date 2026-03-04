/**
 * Lógica de Edición de Partidos (Modal)
 * Maneja la visualización de datos y actualización de fechas, sedes y árbitros.
 */

/**
 * Muestra el modal de edición de partido y carga los datos actuales desde la API.
 * @param {number|string} matchId - ID del partido a editar.
 */
async function showEditMatchModal(matchId) {
    showModal('editMatchModal');

    try {
        console.log(`[Admin] Cargando datos del partido #${matchId} para edición...`);
        const match = await api.get(`/matches/${matchId}`);

        // Rellenar campos básicos del formulario
        document.getElementById('editMatchId').value = match.id;
        document.getElementById('editDate').value = match.date || '';
        document.getElementById('editTime').value = match.time || '';
        document.getElementById('editVenue').value = match.venue || '';

        // Cargar y seleccionar el árbitro asignado
        const refereeSelect = document.getElementById('editReferee');
        try {
            const referees = await api.get('/referees');
            refereeSelect.innerHTML = '<option value="">Sin asignar</option>';
            referees.forEach(r => {
                const option = document.createElement('option');
                option.value = r.id;
                option.textContent = r.name;
                if (match.referee_id === r.id) {
                    option.selected = true;
                }
                refereeSelect.appendChild(option);
            });
        } catch (error) {
            console.warn('Error al cargar la lista de árbitros:', error);
            refereeSelect.innerHTML = '<option value="">No hay árbitros disponibles</option>';
        }
    } catch (error) {
        showMessage('Error al cargar datos del partido: ' + error.message, 'error');
        closeModal('editMatchModal');
    }
}

/**
 * Configura la lógica de envío del formulario de edición de partidos.
 */
function setupEditMatchForm() {
    const form = document.getElementById('editMatchForm');
    if (!form) return;

    form.onsubmit = async (e) => {
        e.preventDefault();
        const matchId = document.getElementById('editMatchId').value;

        const refereeVal = document.getElementById('editReferee').value;
        const data = {
            date: document.getElementById('editDate').value || null,
            time: document.getElementById('editTime').value || null,
            venue: document.getElementById('editVenue').value || null,
            referee_id: refereeVal ? parseInt(refereeVal) : null
        };

        console.log('[DEBUG] Actualizando partido con los siguientes datos:', data);

        try {
            await api.request(`/matches/${matchId}`, 'PUT', data);
            showMessage('Partido actualizado exitosamente', 'success');
            closeModal('editMatchModal');

            // Recargar la lista de partidos para reflejar los cambios realizados
            const filterValue = document.getElementById('tournamentFilter')?.value || '';
            if (typeof loadMatches === 'function') {
                loadMatches(filterValue);
            }
        } catch (error) {
            showMessage('Error al actualizar partido: ' + error.message, 'error');
        }
    };
}
