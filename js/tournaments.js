
/**
 * Lógica de Gestión de Torneos
 * Maneja la visualización, creación y detalles de competiciones.
 */

document.addEventListener('DOMContentLoaded', () => {
    const listContainer = document.getElementById('tournamentsList');
    if (listContainer) {
        loadTournaments();
    }

    const form = document.getElementById('tournamentForm');
    if (form) {
        form.addEventListener('submit', handleTournamentSubmit);
    }
});

async function loadTournaments() {
    const container = document.getElementById('tournamentsList');
    try {
        const userRole = normalizeRole(getCookie('userRole'));
        const currentUserData = await api.get('/users/me').catch(() => null);
        const currentUserId = currentUserData ? currentUserData.id : null;

        const tournaments = await api.get('/tournaments');
        container.innerHTML = '';

        if (tournaments.length === 0) {
            container.innerHTML = '<div class="card"><h3>No hay torneos activos</h3></div>';
            return;
        }

        tournaments.forEach((t, idx) => {
            const card = document.createElement('div');
            card.className = 'entity-card';
            card.style.animationDelay = `${idx * 0.04}s`;
            const statusClass = t.status === 'open' ? 'active' : t.status === 'closed' ? 'inactive' : 'finished';
            const statusLabel = t.status === 'open' ? 'Abierto' : t.status === 'closed' ? 'Cerrado' : (t.status || 'Activo');
            card.innerHTML = `
                <div style="margin-bottom:0.85rem;">
                    <h3 style="font-weight:900;font-size:1rem;letter-spacing:-0.3px;margin-bottom:6px;color:var(--text-primary);">${t.name}</h3>
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span class="badge badge-info" style="font-size:0.63rem;">${t.type}</span>
                        <span class="status-pill ${statusClass}">${statusLabel}</span>
                    </div>
                </div>
                <div class="info-row">
                    <span class="info-label"><i class="fas fa-calendar-alt" style="margin-right:4px;"></i>Periodo</span>
                    <span class="info-value" style="font-size:0.78rem;">${formatDate(t.start_date)} &ndash; ${formatDate(t.end_date)}</span>
                </div>
                <div style="display:flex;gap:8px;margin-top:1rem;">
                    <a href="tournament-detail.html?id=${t.id}" class="btn btn-outline btn-sm" style="flex:1;">Ver Torneo <i class="fas fa-arrow-right" style="font-size:0.7rem;"></i></a>
                    ${(t.status !== 'ongoing' && (userRole === ROLES.ADMIN || (userRole === ROLES.ORGANIZER && t.organizer_id == currentUserId))) ? `
                        <button class="btn-premium-danger" style="width:32px; height:32px; border-radius:10px;" onclick="deleteTournament(${t.id})" title="Eliminar torneo">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    ` : ''}
                </div>
            `;
            container.appendChild(card);
        });

    } catch (error) {
        console.error('Error loading tournaments:', error);
        container.innerHTML = '<div class="card alert-error">Error al cargar torneos</div>';
    }
}

async function handleTournamentSubmit(e) {
    e.preventDefault();
    toggleLoader(true);

    const name = document.getElementById('name').value;
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    const type = document.getElementById('type').value;


    // Validación básica de fechas
    if (new Date(startDate) > new Date(endDate)) {
        showMessage('La fecha de inicio no puede ser posterior a la de fin.', 'error');
        toggleLoader(false);
        return;
    }

    const formData = {
        name: name,
        start_date: startDate, // Backend expects snake_case
        end_date: endDate,
        type: type,
        status: 'open'
    };

    try {
        const response = await api.post('/tournaments', formData);

        showMessage('Torneo creado exitosamente', 'success');
        setTimeout(() => {
            window.location.href = 'tournaments.html';
        }, 2000);
    } catch (error) {
        console.error('Error detallado en createTournament:', error);
        showMessage(`Error al guardar: ${error.message}`, 'error');
    } finally {
        toggleLoader(false);
    }
}
/**
 * Carga los detalles de un torneo específico
 */
async function loadTournamentDetail(id) {
    const detailContainer = document.getElementById('tournamentDetail');
    if (!detailContainer) return;

    try {
        const tournament = await api.get(`/tournaments/${id}`);

        // Mapear status a clase CSS y etiqueta
        const statusMap = {
            'open': { cls: 'open', label: 'Abierto' },
            'closed': { cls: 'closed', label: 'Cerrado' },
            'finished': { cls: 'finished', label: 'Finalizado' },
            'active': { cls: 'active', label: 'Activo' }
        };

        const st = statusMap[tournament.status] || { cls: 'pending', label: tournament.status };
        const typeLabel = { 'League': 'Liga (Todos contra todos)', 'Knockout': 'Eliminatoria directa', 'Mixed': 'Mixto (Grupos + Playoffs)' }[tournament.type] || tournament.type;

        const userRole = normalizeRole(getCookie('userRole'));
        const currentUserData = await api.get('/users/me').catch(() => null);
        const currentUserId = currentUserData ? currentUserData.id : null;

        const isOrganizer = userRole === ROLES.ORGANIZER && currentUserId == tournament.organizer_id;
        const isAdmin = userRole === ROLES.ADMIN;

        let enrollButton = '';
        if (userRole === ROLES.TEAM) {
            // We'll check if the team is enrolled in loadEnrolledTeams and update this if needed
            // But for now, we provide the button structure
            enrollButton = `
                <button id="enrollBtn" class="btn btn-primary btn-sm" style="display:none;" onclick="handleEnrollCurrentUser(${id})">
                    <i class="fas fa-plus"></i> Inscribir Mi Equipo
                </button>
            `;
        }

        detailContainer.innerHTML = `
            <div class="card-header">
                <div style="display:flex;align-items:center;gap:10px;">
                    <i class="fas fa-trophy" style="color:var(--primary);font-size:1.4rem;"></i>
                    <h2 style="margin:0;font-size:1.6rem;font-weight:900;letter-spacing:-1px;">${tournament.name}</h2>
                </div>
                <span class="status-pill ${st.cls}">${st.label}</span>
            </div>
            <div class="form-grid-2" style="margin-top:0.75rem;">
                <div>
                    <div class="info-row">
                        <span class="info-label"><i class="fas fa-align-left"></i> Descripción</span>
                        <span class="info-value">${tournament.description || 'Sin descripción'}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label"><i class="fas fa-sitemap"></i> Formato</span>
                        <span class="info-value">${typeLabel}</span>
                    </div>
                </div>
                <div>
                    <div class="info-row">
                        <span class="info-label"><i class="fas fa-calendar-alt"></i> Inicio</span>
                        <span class="info-value">${formatDate(tournament.start_date)}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label"><i class="fas fa-calendar-check"></i> Fin</span>
                        <span class="info-value">${formatDate(tournament.end_date)}</span>
                    </div>
                </div>
            </div>
            <div class="form-actions" style="margin-top:1.5rem;padding-top:1rem;justify-content:flex-start;">
                <a href="tournament-fixture.html?id=${id}" class="btn btn-secondary btn-sm">
                    <i class="fas fa-calendar-week"></i> Ver Fixture
                </a>
                ${enrollButton}
                ${(isAdmin || isOrganizer) ? `
                    <button class="btn btn-outline btn-sm" onclick="generateFixture(${id})">
                        <i class="fas fa-magic"></i> Generar Fixture
                    </button>
                    ${tournament.type !== 'League' ? `
                        <button class="btn btn-primary btn-sm" onclick="advancePhase(${id})">
                            <i class="fas fa-forward"></i> Avanzar Fase
                        </button>
                    ` : ''}
                    ${tournament.status !== 'ongoing' ? `
                        <button class="btn-premium-danger" style="width:32px; height:32px; border-radius:10px; padding:0; display:inline-flex; align-items:center; justify-content:center;" onclick="deleteTournament(${id})" title="Eliminar Torneo">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    ` : ''}
                ` : ''}
            </div>
        `;

        loadEnrolledTeams(id, tournament.organizer_id);

    } catch (error) {
        detailContainer.innerHTML = `<div class="alert alert-error">Error al cargar detalle: ${error.message}</div>`;
    }
}

/**
 * Carga los equipos inscritos en el torneo
 */
async function loadEnrolledTeams(tournamentId, organizerId) {
    const container = document.getElementById('enrolledTeamsList');
    if (!container) return;

    try {
        const teams = await api.get(`/teams`);
        const userRole = getCookie('userRole');
        const currentUserData = await api.get('/users/me').catch(() => null);
        const currentUserId = currentUserData ? currentUserData.id : null;

        // Permissions for removal
        const canRemove = userRole === 'admin' || (userRole === 'organizer' && currentUserId == organizerId);

        // Filter teams that are enrolled in this tournament
        const enrolledTeams = teams.filter(t => {
            if (t.tournament_id == tournamentId) return true;
            if (t.tournaments && Array.isArray(t.tournaments)) {
                return t.tournaments.some(tour => tour.id == tournamentId);
            }
            return false;
        });

        // Toggle Enroll Button for team owners
        const myTeam = teams.find(t => t.user_id == currentUserId);
        const isMyTeamEnrolled = enrolledTeams.some(t => t.user_id == currentUserId);
        const enrollBtn = document.getElementById('enrollBtn');
        if (enrollBtn && userRole === ROLES.TEAM) {
            if (myTeam && !isMyTeamEnrolled) {
                enrollBtn.style.display = 'inline-flex';
                enrollBtn.dataset.teamId = myTeam.id;
            } else {
                enrollBtn.style.display = 'none';
            }
        }

        container.innerHTML = '';
        if (enrolledTeams.length === 0) {
            container.innerHTML = '<div class="empty-placeholder"><i class="fas fa-shield-alt"></i><strong>Sin equipos inscritos</strong><p>No hay equipos registrados en este torneo aún.</p></div>';
            return;
        }

        enrolledTeams.forEach(t => {
            const card = document.createElement('div');
            card.className = 'entity-card';

            const initials = getInitials(t.name);
            const logoHtml = t.logo_url
                ? `<img src="${t.logo_url}" style="width:48px;height:48px;border-radius:50%;object-fit:cover;border:2px solid rgba(0,210,255,0.2);" onerror="this.outerHTML='<span class=\'person-avatar\'>${initials}</span>'">`
                : `<span class="person-avatar">${initials}</span>`;

            card.innerHTML = `
                <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
                    ${logoHtml}
                    <div style="flex:1;min-width:0;">
                        <h4 style="margin:0;font-size:1rem;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.name}</h4>
                        <div class="info-row" style="padding:4px 0 0;border:none;">
                            <span class="info-label" style="font-size:0.72rem;"><i class="fas fa-map-marker-alt"></i> Sede</span>
                            <span class="info-value" style="font-size:0.72rem;">${t.location || 'Sin sede'}</span>
                        </div>
                    </div>
                </div>
                <div style="display:flex;gap:8px;">
                    <a href="team-detail.html?id=${t.id}" class="btn btn-outline btn-sm" style="flex:1;justify-content:center;">
                        <i class="fas fa-eye"></i> Perfil
                    </a>
                    ${canRemove ? `
                        <button class="btn-premium-danger" style="width:32px; height:32px; border-radius:10px;" onclick="handleRemoveTeam(${t.id}, ${tournamentId})" title="Retirar del torneo">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    ` : ''}
                </div>
            `;
            container.appendChild(card);
        });

    } catch (error) {
        console.error('Error loading enrolled teams:', error);
    }
}

/**
 * Inscribe al equipo del usuario actual en el torneo
 */
async function handleEnrollCurrentUser(tournamentId) {
    const enrollBtn = document.getElementById('enrollBtn');
    if (!enrollBtn || !enrollBtn.dataset.teamId) {
        showMessage('No se pudo identificar tu equipo', 'error');
        return;
    }

    const teamId = enrollBtn.dataset.teamId;
    try {
        toggleLoader(true);
        await api.request(`/teams/${teamId}/tournaments/${tournamentId}`, 'POST', {});
        showMessage('¡Tu equipo ha sido inscrito exitosamente!', 'success');
        setTimeout(() => window.location.reload(), 1500);
    } catch (error) {
        showMessage('Error al inscribir equipo: ' + error.message, 'error');
    } finally {
        toggleLoader(false);
    }
}

/**
 * Elimina un equipo del torneo
 */
async function handleRemoveTeam(teamId, tournamentId) {
    if (!await confirmAction('¿Estás seguro de que deseas retirar a este equipo del torneo?')) return;
    try {
        toggleLoader(true);
        await api.delete(`/teams/${teamId}/tournaments/${tournamentId}`);
        showMessage('Equipo retirado del torneo exitosamente', 'success');
        setTimeout(() => window.location.reload(), 1500);
    } catch (error) {
        showMessage('Error al retirar equipo: ' + error.message, 'error');
    } finally {
        toggleLoader(false);
    }
}

async function generateFixture(id) {
    try {
        toggleLoader(true);
        await api.post(`/tournaments/${id}/generate-fixture`);
        showMessage('Fixture generado correctamente', 'success');
        setTimeout(() => window.location.reload(), 1500);
    } catch (error) {
        showMessage('Error al generar fixture: ' + error.message, 'error');
    } finally {
        toggleLoader(false);
    }
}

async function advancePhase(id) {
    if (!await confirmAction('¿Deseas calcular resultados y avanzar a la siguiente fase? Asegúrate de que todos los partidos de la fase actual hayan sido jugados.')) return;
    try {
        toggleLoader(true);
        const res = await api.post(`/tournaments/${id}/advance-phase`);
        showMessage(res.message || 'Siguiente fase activada', 'success');
        setTimeout(() => window.location.reload(), 2000);
    } catch (error) {
        showMessage('Error al avanzar fase: ' + error.message, 'error');
    } finally {
        toggleLoader(false);
    }
}

async function deleteTournament(id) {
    if (!await confirmAction('¿Estás seguro de que deseas eliminar este torneo? Esta acción borrará todos los partidos y estadísticas asociadas.')) return;
    try {
        toggleLoader(true);
        await api.delete(`/tournaments/${id}`);
        showMessage('Torneo eliminado exitosamente', 'success');
        setTimeout(() => {
            if (window.location.pathname.includes('tournament-detail.html')) {
                window.location.href = 'tournaments.html';
            } else {
                window.location.reload();
            }
        }, 1500);
    } catch (error) {
        showMessage('Error al eliminar torneo: ' + error.message, 'error');
    } finally {
        toggleLoader(false);
    }
}
