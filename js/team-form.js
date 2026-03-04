/**
 * --- GESTIÓN DE FORMULARIO DE EQUIPOS ---
 * Maneja la inscripción y actualización de datos de los clubes.
 */

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('teamForm');
    const teamId = getQueryParam('id');
    const formTitle = document.getElementById('formTitle');

    // Load team data for editing (team name only)
    // Load team data for editing (team name only)
    if (teamId) {
        loadTeamForEdit(teamId);
        if (formTitle) formTitle.innerHTML = 'Editar <span>Equipo</span>';
    } else {
        // Creation mode
        if (formTitle) formTitle.innerHTML = 'Crear Nuevo <span>Equipo</span>';

        // Show tournament selector for new teams
        const tournamentSelector = document.getElementById('tournamentSelector');
        if (tournamentSelector) {
            loadTournaments(); // Load tournaments only for new teams
            tournamentSelector.style.display = 'grid';
        }
    }

    // Escucha el envío del formulario
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveTeam(teamId);
        });
    }
});

/**
 * Obtiene los torneos activos y los muestra como tarjetas seleccionables.
 */
async function loadTournaments() {
    console.log('🔄 Cargando torneos...');
    try {
        const tournaments = await api.get('/tournaments');
        console.log('✅ Torneos recibidos:', tournaments);

        const container = document.getElementById('tournamentSelector');
        const hiddenInput = document.getElementById('tournament_id');

        if (!container) {
            console.error('❌ No se encontró el contenedor tournamentSelector');
            return;
        }

        if (!tournaments || tournaments.length === 0) {
            console.warn('⚠️ No hay torneos disponibles');
            container.innerHTML = '<p style="color: var(--text-muted); text-align: center; padding: 2rem;">No hay torneos disponibles en este momento.</p>';
            return;
        }

        container.innerHTML = '';
        console.log(`📋 Renderizando ${tournaments.length} torneos`);

        tournaments.forEach((t, index) => {
            console.log(`  - Torneo ${index + 1}:`, t.name);

            const card = document.createElement('div');
            card.className = 'tournament-card';
            card.dataset.tournamentId = t.id; // Store ID in data attribute
            card.style.cssText = `
                padding: 1.5rem;
                border: 2px solid var(--border-glass);
                border-radius: var(--radius-md);
                cursor: pointer;
                transition: all 0.3s ease;
                background: var(--bg-glass-bright);
            `;

            card.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 0.75rem;">
                    <h3 style="color: var(--primary-color); margin: 0; font-size: 1.2rem;">${t.name || 'Sin nombre'}</h3>
                    <span class="badge" style="background: rgba(0, 210, 255, 0.1); color: var(--primary-color); padding: 4px 12px; border-radius: 4px; font-size: 0.75rem; text-transform: uppercase;">${t.type || 'Liga'}</span>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; color: var(--text-muted); font-size: 0.9rem;">
                    <div><strong>Inicio:</strong> ${formatDate(t.start_date)}</div>
                    <div><strong>Fin:</strong> ${formatDate(t.end_date)}</div>
                </div>
                <div style="margin-top: 0.75rem; padding-top: 0.75rem; border-top: 1px solid var(--border-glass); color: var(--text-muted); font-size: 0.85rem;">
                    <strong>Estado:</strong> <span style="color: var(--primary-color);">${t.status === 'open' ? 'Abierto a inscripciones' : 'En curso'}</span>
                </div>
            `;

            // Click handler to select tournament
            card.addEventListener('click', () => {
                console.log('🎯 Torneo seleccionado:', t.name, '(ID:', t.id, ')');

                // Remove selection from all cards
                document.querySelectorAll('.tournament-card').forEach(c => {
                    c.style.borderColor = 'var(--border-glass)';
                    c.style.background = 'var(--bg-glass-bright)';
                });

                // Highlight selected card
                card.style.borderColor = 'var(--primary-color)';
                card.style.background = 'rgba(0, 210, 255, 0.05)';

                // Set hidden input value
                if (hiddenInput) {
                    hiddenInput.value = t.id;
                    console.log('✅ Campo oculto actualizado con ID:', t.id);
                }
            });

            container.appendChild(card);
        });

    } catch (error) {
        console.error('❌ Error al cargar torneos:', error);
        const container = document.getElementById('tournamentSelector');
        if (container) {
            container.innerHTML = `
                <p style="color: var(--accent-color); text-align: center; padding: 2rem;">
                    Error al cargar torneos: ${error.message}<br>
                    <small>Revisa la consola del navegador para más detalles.</small>
                </p>
            `;
        }
    }
}

/**
 * Carga la información del equipo para editar.
 */
async function loadTeamForEdit(id) {
    try {
        const team = await api.get(`/teams/${id}`);

        // Puebla solo el campo de nombre
        document.getElementById('name').value = team.name || '';
    } catch (error) {
        showMessage(`Error al cargar los datos del equipo: ${error.message}`, 'error');
    }
}

/**
 * Envía la información del equipo a la API.
 */
async function saveTeam(id) {
    try {
        const nameValue = document.getElementById('name').value;
        const tournamentId = document.getElementById('tournament_id') ? document.getElementById('tournament_id').value : null;

        console.log('📝 Datos del formulario:', {
            name: nameValue,
            tournament_id: tournamentId
        });

        const formData = {
            name: nameValue,
            tournament_id: tournamentId
        };

        console.log('📤 Enviando datos:', formData);

        if (id) {
            await api.request(`/teams/${id}`, 'PUT', formData);
            showMessage('Nombre del equipo actualizado', 'success');
        } else {
            // Create new team
            const newTeam = await api.post('/teams', formData);
            showMessage('Equipo creado exitosamente', 'success');
            // Redirección tras éxito (a detalle del NUEVO equipo)
            setTimeout(() => {
                window.location.href = `team-detail.html?id=${newTeam.id}`;
            }, 1500);
            return;
        }

        // Redirección tras éxito (edición)
        setTimeout(() => {
            window.location.href = 'team-detail.html';
        }, 1500);
    } catch (error) {
        console.error('❌ Error al guardar equipo:', error);
        showMessage(`Error al guardar: ${error.message}`, 'error');
    }
}
