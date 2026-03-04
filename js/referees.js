/**
 * Lógica de Gestión de Árbitros
 * Maneja la visualización, registro y asignación de jueces para los partidos.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Si existe el contenedor de lista, cargar los árbitros
    if (document.getElementById('refereesList')) {
        loadReferees();
    }
});

/**
 * Carga la lista de árbitros desde la API.
 */
async function loadReferees() {
    const listContainer = document.getElementById('refereesList');
    try {
        const [referees, currentUser] = await Promise.all([
            api.get('/referees'),
            api.get('/users/me').catch(() => null)
        ]);
        console.log('✅ Árbitros recibidos:', referees);
        listContainer.innerHTML = '';

        if (referees.length === 0) {
            listContainer.innerHTML = '<div class="placeholder">No hay árbitros registrados en el sistema.</div>';
            return;
        }

        referees.forEach((referee, idx) => {
            const card = document.createElement('div');
            card.className = 'entity-card';
            card.style.animationDelay = `${idx * 0.04}s`;
            const initials = referee.name
                ? referee.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
                : '?';
            card.innerHTML = `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:0.85rem;margin-bottom:1rem;">
                    <div style="display:flex;align-items:center;gap:0.85rem;">
                        <div class="person-avatar" style="background:linear-gradient(135deg,#ffb300,#ff8f00);">${initials}</div>
                        <div>
                            <div style="font-weight:800;font-size:0.95rem;color:var(--text-primary);">${referee.name}</div>
                            <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px;"><i class="fas fa-envelope" style="margin-right:4px;"></i>${referee.email || 'Sin email'}</div>
                        </div>
                    </div>
                    ${(currentUser && (currentUser.role === 'admin' || currentUser.role === 'organizer')) ? `
                        <button class="btn-premium-danger" style="width:32px; height:32px; border-radius:10px;" title="Eliminar Árbitro" onclick="deleteReferee(${referee.id}, '${referee.name.replace(/'/g, "\\'")}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    ` : ''}
                </div>
                <div class="info-row">
                    <span class="info-label"><i class="fas fa-flag" style="margin-right:4px;"></i>Partidos</span>
                    <span class="badge badge-info">${referee.matchesCount || 0} dirigidos</span>
                </div>
            `;
            listContainer.appendChild(card);
        });

    } catch (error) {
        console.error('Error al cargar la lista de árbitros:', error);
        listContainer.innerHTML = `<div class="alert alert-error">Error al cargar árbitros: ${error.message}</div>`;
    }
}

/**
 * Muestra el modal para registrar un nuevo árbitro.
 */
function showAddRefereeModal() {
    const modal = document.getElementById('addRefereeModal');
    if (modal) modal.style.display = 'block';
    setupAddRefereeForm();
}

/**
 * Cierra un modal por su ID.
 * @param {string} modalId 
 */
function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'none';
}

/**
 * Configura el formulario para crear un nuevo árbitro.
 */
function setupAddRefereeForm() {
    const form = document.getElementById('addRefereeForm');
    if (!form) return;

    form.onsubmit = async (e) => {
        e.preventDefault();
        const formData = {
            name: document.getElementById('name').value,
            license_number: document.getElementById('license_number').value || null,
            email: document.getElementById('email').value || null,
            phone: document.getElementById('phone').value || null
        };

        try {
            await api.post('/referees', formData);
            showMessage('Árbitro creado exitosamente', 'success');
            closeModal('addRefereeModal');
            form.reset();
            loadReferees(); // Recargar la lista para mostrar el nuevo registro
        } catch (error) {
            showMessage(`Error al guardar: ${error.message}`, 'error');
        }
    };
}

/**
 * --- ASIGNACIÓN DE ÁRBITROS ---
 */

/**
 * Muestra el modal para asignar un árbitro a un partido específico.
 */
function showAssignRefereeModal() {
    showModal('refereeModal');
    const id = getQueryParam('id');
    if (id) {
        loadRefereesForSelect();
        setupAssignRefereeForm(id);
    }
}

/**
 * Configura el formulario para asignar un árbitro a un partido.
 * @param {number} matchId 
 */
function setupAssignRefereeForm(matchId) {
    const form = document.getElementById('refereeForm');
    if (!form) return;
    form.onsubmit = async (e) => {
        e.preventDefault();
        const formData = new FormData(form);
        const data = Object.fromEntries(formData.entries());

        try {
            await api.request(`/matches/${matchId}`, 'PUT', {
                referee_id: parseInt(data.refereeId)
            });
            showMessage('Árbitro asignado con éxito', 'success');
            closeModal('refereeModal');
            if (typeof loadMatchDetail === 'function') loadMatchDetail(matchId);
        } catch (error) {
            showMessage('Error al asignar árbitro: ' + error.message, 'error');
        }
    };
}

/**
 * Carga la lista de árbitros en el selector (dropdown) de asignación.
 */
async function loadRefereesForSelect() {
    const select = document.getElementById('refereeSelect');
    if (!select) return;
    try {
        const referees = await api.get('/referees');
        select.innerHTML = '<option value="">Selecciona un árbitro</option>';
        referees.forEach(ref => {
            const option = document.createElement('option');
            option.value = ref.id;
            option.textContent = ref.name;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Error al cargar árbitros para el selector:', error);
    }
}

/**
 * Elimina un árbitro permanentemente (Solo para Admins/Organizadores).
 */
async function deleteReferee(refereeId, name) {
    const confirmation = await confirmAction(
        `¿Estás seguro de que deseas eliminar permanentemente al árbitro "${name}"? Esta acción no se puede deshacer.`
    );

    if (!confirmation) return;

    try {
        console.log(`[Referees] Eliminando árbitro #${refereeId}...`);
        await api.request(`/referees/${refereeId}`, 'DELETE');

        showMessage('Árbitro eliminado correctamente.', 'success');
        loadReferees(); // Recargar la lista
    } catch (err) {
        console.error('[Referees] Error al eliminar árbitro:', err);
        showMessage(err.message || 'No se pudo eliminar al árbitro.', 'error');
    }
}
