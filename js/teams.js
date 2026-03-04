
/**
 * Lógica de Gestión de Equipos
 * Maneja la visualización, registro y administración de plantillas.
 */

document.addEventListener('DOMContentLoaded', () => {
    const listContainer = document.getElementById('teamsList');
    if (listContainer) {
        loadTeams();
    }

    const detailContainer = document.getElementById('teamDetail');
    if (detailContainer) {
        const urlParams = new URLSearchParams(window.location.search);
        const id = urlParams.get('id');
        if (id) {
            loadTeamDetail(id);
        } else {
            // Try to load my team if no ID provided
            loadMyTeamDetail();
        }
    }

    const form = document.getElementById('teamForm');
    if (form) {
        loadTournamentsForSelect();
        form.addEventListener('submit', handleTeamSubmit);
    }
});

async function loadTeams() {
    const container = document.getElementById('teamsList');
    try {
        const [teams, currentUser] = await Promise.all([
            api.get('/teams'),
            api.get('/users/me').catch(() => null)
        ]);
        container.innerHTML = '';

        if (teams.length === 0) {
            container.innerHTML = '<div class="card"><h3>No hay equipos registrados</h3></div>';
            return;
        }

        teams.forEach((t, idx) => {
            const card = document.createElement('div');
            card.className = 'entity-card';
            card.style.animationDelay = `${idx * 0.04}s`;
            const initials = getInitials(t.name);
            const logoHtml = t.logo_url
                ? `<img src="${t.logo_url}" style="width:48px;height:48px;border-radius:50%;object-fit:cover;border:2px solid rgba(0,210,255,0.2);" onerror="this.onerror=null;this.outerHTML='<div class=\'person-avatar\'>${initials}</div>';">`
                : `<div class="person-avatar">${initials}</div>`;

            const deleteBtnHtml = (currentUser && (currentUser.role === 'admin' || currentUser.role === 'organizer'))
                ? `<button class="btn-premium-danger" 
                           style="width:32px; height:32px; border-radius:10px;"
                           title="Eliminar Equipo" 
                           onclick="deleteTeam(${t.id}, '${t.name.replace(/'/g, "\\'")}')">
                        <i class="fas fa-trash"></i>
                   </button>`
                : '';

            card.innerHTML = `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:0.85rem;">
                    <div style="display:flex;align-items:center;gap:0.75rem;">
                        ${logoHtml}
                        <div style="font-weight:800;font-size:0.95rem;color:var(--text-primary);">${t.name}</div>
                    </div>
                    ${deleteBtnHtml}
                </div>
                <a href="team-detail.html?id=${t.id}" class="btn btn-outline btn-sm" style="width:100%;">Ver Equipo <i class="fas fa-arrow-right" style="font-size:0.7rem;"></i></a>
            `;
            container.appendChild(card);
        });

    } catch (error) {
        console.error('Error loading teams:', error);
        container.innerHTML = `<div class="card alert-error">Error al cargar equipos: ${error.message}</div>`;
    }
}

async function loadTournamentsForSelect() {
    const select = document.getElementById('tournament_id');
    if (!select) return;

    try {
        const [tournaments, myTeam] = await Promise.all([
            api.get('/tournaments'),
            api.get('/teams/me').catch(() => null) // Ignore error if no team
        ]);

        // Filter out tournament if team is already in it? 
        // User request: "no aparezcan más los torneos a los que el equipo esta inscrito"
        // If I am editing my team, I usually need to see my current one. 
        // But if the user insists, I will filter it out (or maybe filter strictly for NEW registrations?)
        // Let's assume strict filtering based on user request.

        let availableTournaments = tournaments;
        if (myTeam && myTeam.tournament_id) {
            // If the user wants to HIDE the tournament they are in:
            availableTournaments = tournaments.filter(t => t.id !== myTeam.tournament_id);
        }

        availableTournaments.forEach(t => {
            const option = document.createElement('option');
            option.value = t.id;
            option.textContent = t.name;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading tournaments for select:', error);
    }
}

async function handleTeamSubmit(e) {
    e.preventDefault();
    toggleLoader(true);

    const formData = {
        name: document.getElementById('name').value,
        tournament_id: document.getElementById('tournament_id').value, // Adjust based on backend expectation (ID vs Object)
    };

    try {
        await api.post('/teams', formData);
        showMessage('Equipo registrado exitosamente', 'success');
        setTimeout(() => {
            window.location.href = 'teams.html';
        }, 2000);
    } catch (error) {
        showMessage(`Error: ${error.message}`, 'error');
    } finally {
        toggleLoader(false);
    }
}
/**
 * Carga los detalles de un equipo específico
 */
async function loadTeamDetail(id) {
    const container = document.getElementById('teamDetail');
    if (!container) return;

    try {
        console.log(`[DEBUG] Loading team detail for ID: ${id}`);
        const [team, currentUser] = await Promise.all([
            api.get(`/teams/${id}`),
            api.get('/users/me').catch(err => {
                console.warn('[DEBUG] Failed to fetch current user:', err);
                return null;
            })
        ]);

        console.log('[DEBUG] Team Data:', team);
        console.log('[DEBUG] Current User:', currentUser);

        container.innerHTML = `
            <div class="card-header">
                <div style="display:flex;align-items:center;gap:20px;">
                    ${team.logo_url
                ? `<img src="${team.logo_url}" style="width:72px;height:72px;border-radius:50%;object-fit:cover;border:2px solid rgba(0,210,255,0.3);" onerror="this.outerHTML='<span class=\'person-avatar\' style=\'width:72px;height:72px;font-size:1.8rem;\'>${getInitials(team.name)}</span>'">`
                : `<span class="person-avatar" style="width:72px;height:72px;font-size:1.8rem;">${getInitials(team.name)}</span>`
            }
                    <div>
                        <h2 style="margin:0;font-size:1.8rem;font-weight:900;letter-spacing:-1px;">${team.name}</h2>
                        <span style="font-size:0.85rem;color:var(--text-muted);"><i class="fas fa-map-marker-alt" style="color:var(--primary);margin-right:6px;"></i>${team.location || 'Sede no especificada'}</span>
                    </div>
                </div>
            </div>
            <div style="margin-top:0.5rem;">
                <div class="info-row">
                    <span class="info-label"><i class="fas fa-shield-alt"></i> Equipo</span>
                    <span class="info-value">${team.name}</span>
                </div>
                <div class="info-row">
                    <span class="info-label"><i class="fas fa-map-marker-alt"></i> Sede</span>
                    <span class="info-value">${team.location || 'No especificada'}</span>
                </div>
            </div>
        `;
        loadTeamPlayers(id, team, currentUser);
        setupRecruitmentUI(team, currentUser);
        loadTournamentRegistration(team);
        setupDorsalForm();

        // Manejar auto-postulación (desde invitación)
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('auto_apply') === 'true') {
            console.log('[DEBUG] Auto-apply detected. Triggering form...');
            setTimeout(() => {
                const playerSection = document.getElementById('playerRecruitmentSection');
                if (playerSection) {
                    playerSection.scrollIntoView({ behavior: 'smooth' });
                    // Si el botón está presente, lo pulsamos o llamamos a la función directamente
                    if (typeof showApplicationModal === 'function') {
                        showApplicationModal();
                    }
                }
            }, 1000); // Dar tiempo a que todo se renderice
        }
    } catch (error) {
        console.error('[DEBUG] Error in loadTeamDetail:', error);
        container.innerHTML = `<div class="alert alert-error">Error al cargar equipo: ${error.message}</div>`;
    }
}

/**
 * Loads the current user's team detail
 */
async function loadMyTeamDetail() {
    const container = document.getElementById('teamDetail');
    if (!container) return; // Should not happen if called correctly

    try {
        const team = await api.get('/teams/me');
        if (team) {
            loadTeamDetail(team.id);
        }
    } catch (error) {
        container.innerHTML = `
            <div class="card" style="text-align: center; padding: 3rem;">
                <h3 style="color: var(--primary);">Aún no tienes un equipo</h3>
                <p style="color: var(--text-muted); margin-bottom: 2rem;">Registra tu equipo para participar en los torneos.</p>
                <a href="team-form.html" class="btn btn-primary">Crear Equipo</a>
            </div>
        `;
    }
}

/**
 * Muestra/Oculta secciones de reclutamiento según el rol
 */
async function setupRecruitmentUI(team, currentUser = null) {
    const userRole = normalizeRole(getCookie('userRole'));
    const playerSection = document.getElementById('playerRecruitmentSection');
    const teamSection = document.getElementById('teamManagementSection');

    // Reset visibility
    if (playerSection) playerSection.style.display = 'none';
    if (teamSection) teamSection.style.display = 'none';

    if (userRole === 'jugador') {
        if (playerSection) {
            // Un jugador ya dentro del equipo no ve el botón de unirse a sí mismo
            const isMember = team.players && team.players.some(p => p.user_id === currentUser?.id);
            if (!isMember) {
                playerSection.style.display = 'block';
                setupApplicationForm(team.id);
            }
        }
    } else if (userRole === 'admin' || userRole === 'organizer') {
        // Admin and Organizer always see management
        if (teamSection) {
            teamSection.style.display = 'block';
            loadApplications(team.id);
        }
    } else if (userRole === 'equipo') {
        // Solo mostramos gestión si es el dueño de ESTE equipo
        const isOwner = currentUser && team && (currentUser.id == team.user_id);
        if (isOwner) {
            if (teamSection) {
                teamSection.style.display = 'block';
                loadApplications(team.id);
            }
        } else {
            console.log('User does not own this team or no user data. Management hidden.');
        }
    }
}

/**
 * Loads tournament registration info for team owner
 */
async function loadTournamentRegistration(team) {
    const section = document.getElementById('tournamentRegistrationSection');
    const card = document.getElementById('tournamentRegistrationCard');

    if (!section || !card) return;

    const userRole = normalizeRole(getCookie('userRole'));

    // Only show to team owners (admin/organizer can see but not change via this UI)
    if (userRole === 'equipo') {
        try {
            const currentUser = await api.get('/users/me');
            if (currentUser && team && currentUser.id == team.user_id) {
                section.style.display = 'block';

                // Get fresh team data with tournaments list
                const teamData = await api.get(`/teams/${team.id}`);
                const enrolledTournaments = teamData.tournaments || [];

                if (enrolledTournaments.length > 0) {
                    // Show enrolled tournaments
                    card.innerHTML = `
                        <div style="margin-bottom: 1.5rem;">
                            <h4 style="color: var(--primary); margin: 0 0 1rem 0;">Torneos Inscritos (${enrolledTournaments.length})</h4>
                            <div style="display: grid; gap: 1rem;">
                                ${enrolledTournaments.map(t => `
                                    <div class="card" style="background: rgba(0, 210, 255, 0.05); border: 1px solid var(--primary); padding: 1rem;">
                                        <div style="display: flex; justify-content: space-between; align-items: center;">
                                            <div>
                                                <h5 style="margin: 0; color: var(--primary);">${t.name}</h5>
                                            </div>
                                            <button class="btn-premium-danger btn-sm" onclick="unenrollFromTournament(${team.id}, ${t.id})">
                                                <i class="fas fa-times"></i> Desinscribir
                                            </button>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                        <button class="btn btn-primary" onclick="showTournamentModal(${team.id})">
                            <i class="fas fa-plus"></i> Inscribirse a Otro Torneo
                        </button>
                    `;
                } else {
                    // Team not enrolled
                    card.innerHTML = `
                        <div style="text-align: center; padding: 2rem;">
                            <p style="color: var(--text-muted); margin-bottom: 1.5rem;">Tu equipo aún no está inscrito en ningún torneo</p>
                            <button class="btn btn-primary" onclick="showTournamentModal(${team.id})">Inscribirse a un Torneo</button>
                        </div>
                    `;
                }
            }
        } catch (error) {
            console.error('Error loading tournament registration:', error);
        }
    }
}

/**
 * Shows modal to select tournament
 */
async function showTournamentModal(teamId) {
    const modal = document.getElementById('tournamentModal');
    const list = document.getElementById('tournamentsList');

    if (!modal || !list) return;

    showModal('tournamentModal');
    list.innerHTML = '<div class="loader"></div>';

    try {
        const [tournaments, team] = await Promise.all([
            api.get('/tournaments'),
            api.get(`/teams/${teamId}`)
        ]);

        list.innerHTML = '';

        if (tournaments.length === 0) {
            list.innerHTML = '<div class="empty-placeholder"><i class="fas fa-trophy"></i><strong>Sin torneos</strong><p>No hay torneos disponibles.</p></div>';
            return;
        }

        const enrolledIds = (team.tournaments || []).map(t => t.id);
        const availableTournaments = tournaments.filter(t => !enrolledIds.includes(t.id));

        if (availableTournaments.length === 0) {
            list.innerHTML = '<div class="empty-placeholder"><i class="fas fa-check-circle" style="color:#00ffa3;"></i><strong>Ya inscrito</strong><p>Ya estás inscrito en todos los torneos disponibles.</p></div>';
            return;
        }

        availableTournaments.forEach(t => {
            const stMap = { open: { cls: 'open', label: 'Abierto' }, closed: { cls: 'closed', label: 'Cerrado' }, active: { cls: 'active', label: 'Activo' } };
            const st = stMap[t.status] || { cls: 'pending', label: t.status || 'Activo' };
            const card = document.createElement('div');
            card.className = 'entity-card';
            card.style.cursor = 'pointer';

            card.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px;">
                    <h4 style="margin:0;font-size:1rem;font-weight:900;color:var(--text-primary);">${t.name}</h4>
                    <span class="status-pill ${st.cls}">${st.label}</span>
                </div>
                <div class="info-row">
                    <span class="info-label"><i class="fas fa-sitemap"></i> Tipo</span>
                    <span class="info-value">${t.type || 'Liga'}</span>
                </div>
                <div class="info-row">
                    <span class="info-label"><i class="fas fa-calendar-alt"></i> Periodo</span>
                    <span class="info-value" style="font-size:0.78rem;">${formatDate(t.start_date)} &ndash; ${formatDate(t.end_date)}</span>
                </div>
                <button class="btn btn-primary btn-sm" style="width:100%;margin-top:12px;justify-content:center;">
                    <i class="fas fa-plus"></i> Inscribirse
                </button>
            `;

            card.querySelector('.btn').addEventListener('click', (e) => {
                e.stopPropagation();
                registerToTournament(teamId, t.id);
            });

            list.appendChild(card);
        });
    } catch (error) {
        list.innerHTML = `<div class="alert alert-error">Error: ${error.message}</div>`;
    }
}

/**
 * Registers team to a tournament (adds to enrollments)
 */
async function registerToTournament(teamId, tournamentId) {
    try {
        await api.request(`/teams/${teamId}/tournaments/${tournamentId}`, 'POST', {});
        showMessage('Equipo inscrito exitosamente al torneo', 'success');
        closeModal('tournamentModal');
        // Reload team detail to show updated tournaments
        loadTeamDetail(teamId);
    } catch (error) {
        showMessage(`Error: ${error.message}`, 'error');
    }
}

/**
 * Unenrolls team from a tournament
 */
async function unenrollFromTournament(teamId, tournamentId) {
    const confirmation = await confirmAction('¿Estás seguro de que deseas desinscribir tu equipo de este torneo?');
    if (!confirmation) {
        return;
    }

    try {
        await api.request(`/teams/${teamId}/tournaments/${tournamentId}`, 'DELETE', {});
        showMessage('Equipo desinscrito del torneo', 'success');
        // Reload team detail to show updated tournaments
        loadTeamDetail(teamId);
    } catch (error) {
        showMessage(`Error: ${error.message}`, 'error');
    }
}

function showApplicationModal() {
    showModal('appModal');
}

function setupApplicationForm(teamId) {
    const form = document.getElementById('appForm');
    if (!form) return;

    form.onsubmit = async (e) => {
        e.preventDefault();
        const formData = {
            team_id: parseInt(teamId),
            video_link: document.getElementById('videoLink').value,
            weight: document.getElementById('appWeight').value,
            height: document.getElementById('appHeight').value,
            preferred_foot: document.getElementById('appFoot').value,
            position: document.getElementById('appPosition').value,
            career_history: document.getElementById('appCareer').value
        };

        const submitBtn = form.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Enviando...';

        try {
            await api.post('/player-applications', formData);
            showMessage('Postulación enviada con éxito', 'success');
            closeModal('appModal');
            form.reset();
        } catch (error) {
            console.error('Error sending application:', error);
            showMessage(error.message || 'Error al enviar la postulación', 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = originalText;
        }
    };
}

async function loadApplications(teamId) {
    const container = document.getElementById('applicationsList');
    if (!container) return;

    try {
        const apps = await api.get(`/player-applications/team/${teamId}`);
        container.innerHTML = '';

        const pendingApps = apps.filter(a => a.status === 'pending');
        const managementSection = document.getElementById('teamManagementSection');

        if (pendingApps.length === 0) {
            if (managementSection) {
                const h2 = managementSection.querySelector('h2');
                if (h2) h2.style.display = 'none';
            }
            container.innerHTML = `
                <div class="empty-placeholder">
                    <i class="fas fa-user-clock"></i>
                    <strong>Sin Solicitudes</strong>
                    <p>Actualmente no hay jugadores postulados para este equipo.</p>
                </div>
            `;
            return;
        }

        if (managementSection) {
            const h2 = managementSection.querySelector('h2');
            if (h2) h2.style.display = 'block';
        }

        pendingApps.forEach(app => {
            const initials = (app.player_name || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
            const card = document.createElement('div');
            card.className = 'entity-card';
            card.innerHTML = `
                <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
                    <div class="person-avatar" style="width:44px;height:44px;flex-shrink:0;">${initials}</div>
                    <div>
                        <h4 style="margin:0;font-size:0.95rem;font-weight:900;">${app.player_name}</h4>
                        <span class="badge badge-info" style="font-size:0.65rem;margin-top:4px;">${app.position || 'Sin posición'}</span>
                    </div>
                </div>
                <div class="info-row">
                    <span class="info-label"><i class="fas fa-weight"></i> Peso</span>
                    <span class="info-value">${app.weight || '-'}</span>
                </div>
                <div class="info-row">
                    <span class="info-label"><i class="fas fa-ruler-vertical"></i> Altura</span>
                    <span class="info-value">${app.height || '-'}</span>
                </div>
                <div class="info-row">
                    <span class="info-label"><i class="fas fa-shoe-prints"></i> Pie</span>
                    <span class="info-value">${app.preferred_foot || '-'}</span>
                </div>
                ${app.career_history ? `
                <div style="font-size:0.8rem;color:var(--text-muted);font-style:italic;padding:8px 0;border-top:1px solid rgba(255,255,255,0.04);margin-top:4px;">
                    &ldquo;${app.career_history}&rdquo;
                </div>` : ''}
                ${app.video_link ? `
                <a href="${app.video_link}" target="_blank" class="btn btn-outline btn-sm" style="margin-top:8px;width:100%;justify-content:center;">
                    <i class="fas fa-play-circle"></i> Ver Video
                </a>` : ''}
                <div style="display:flex;gap:8px;margin-top:12px;border-top:1px solid rgba(255,255,255,0.06);padding-top:12px;">
                    <button class="btn btn-sm" onclick="handleApplication(${app.id}, 'accepted', ${teamId})" style="flex:1;background:rgba(0,255,136,0.12);color:#00ff88;border:1px solid rgba(0,255,136,0.25);">
                        <i class="fas fa-check"></i> Aceptar
                    </button>
                    <button class="btn btn-sm" onclick="handleApplication(${app.id}, 'rejected', ${teamId})" style="flex:1;background:rgba(255,59,92,0.12);color:#ff6b6b;border:1px solid rgba(255,59,92,0.25);">
                        <i class="fas fa-times"></i> Rechazar
                    </button>
                </div>
            `;
            container.appendChild(card);
        });
    } catch (error) {
        console.error('Error loading applications:', error);
    }
}

async function handleApplication(appId, status, teamId) {
    try {
        await api.request(`/player-applications/${appId}/status`, 'PUT', { status });
        showMessage(`Postulación ${status === 'accepted' ? 'aceptada' : 'rechazada'}`, 'success');
        loadApplications(teamId);
        if (status === 'accepted') loadTeamPlayers(teamId);
    } catch (error) {
        showMessage(error.message, 'error');
    }
}

/**
 * Carga los jugadores de un equipo específico
 */
async function loadTeamPlayers(teamId, teamObj = null, currentUserObj = null) {
    const container = document.getElementById('teamPlayersList');
    if (!container) return;

    try {
        const [players, team, currentUser] = await Promise.all([
            api.get(`/players`),
            teamObj ? Promise.resolve(teamObj) : api.get(`/teams/${teamId}`),
            currentUserObj ? Promise.resolve(currentUserObj) : api.get('/users/me').catch(() => null)
        ]);

        const teamPlayers = players.filter(p => p.team_id == teamId);
        const userRole = normalizeRole(getCookie('userRole'));

        // Logic check:
        const isAdmin = userRole === 'admin' || userRole === 'organizer';
        const isTeamOwner = currentUser && team && (currentUser.id == team.user_id);
        const canEdit = isAdmin || isTeamOwner;

        console.log(`[DEBUG] loadTeamPlayers - userRole: ${userRole}, isAdmin: ${isAdmin}, isTeamOwner: ${isTeamOwner}, canEdit: ${canEdit}`);

        container.innerHTML = '';
        if (teamPlayers.length === 0) {
            container.innerHTML = '<div class="empty-placeholder"><i class="fas fa-users"></i><strong>Sin jugadores</strong><p>Este equipo no tiene jugadores registrados.</p></div>';
            return;
        }

        teamPlayers.forEach((p, idx) => {
            const fullName = p.full_name && p.full_name !== 'Sin Nombre' ? p.full_name : `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'Jugador sin nombre';
            const initials = fullName.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
            const card = document.createElement('div');
            card.className = 'person-card';
            card.style.animationDelay = `${idx * 0.03}s`;
            card.innerHTML = `
                <div class="person-avatar" style="width:40px;height:40px;font-size:0.85rem;flex-shrink:0;">${initials}</div>
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:800;font-size:0.9rem;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${fullName}</div>
                    <span class="badge badge-info" style="font-size:0.6rem;">${p.position || 'Sin Pos.'}</span>
                    <div style="display:flex;gap:4px;margin-top:6px;">
                        ${canEdit ? `
                            <button class="btn btn-outline btn-xs" onclick="openDorsalModal(${p.id}, '${fullName.replace(/'/g, "\\'")}', ${p.number || 0})">
                                <i class="fas fa-tshirt"></i> Dorsal
                            </button>
                            <button class="btn-premium-danger" style="width:24px; height:24px; border-radius:6px;" title="Liberar Jugador (Agente Libre)" onclick="releasePlayer(${p.id}, '${fullName.replace(/'/g, "\\'")}', ${teamId})">
                                <i class="fas fa-user-minus" style="font-size:0.75rem;"></i>
                            </button>
                        ` : ''}
                    </div>
                </div>
                <div style="font-family:var(--font-heading);font-size:1.5rem;font-weight:900;color:rgba(0,210,255,0.15);flex-shrink:0;">#${p.number || '00'}</div>
            `;
            container.appendChild(card);
        });
    } catch (error) {
        console.error('[DEBUG] Error in loadTeamPlayers:', error);
    }
}

/**
 * Lógica para edición de dorsales
 */
function openDorsalModal(id, name, currentNumber) {
    document.getElementById('dorsalPlayerId').value = id;
    document.getElementById('dorsalPlayerName').textContent = name;
    document.getElementById('newDorsal').value = currentNumber || '';
    showModal('dorsalModal');
}

function setupDorsalForm() {
    const form = document.getElementById('dorsalForm');
    if (!form) return;

    form.onsubmit = async (e) => {
        e.preventDefault();
        const playerId = document.getElementById('dorsalPlayerId').value;
        const newDorsal = document.getElementById('newDorsal').value;

        await updatePlayerDorsal(playerId, newDorsal);
    };
}

async function updatePlayerDorsal(id, number) {
    try {
        toggleLoader(true);
        await api.request(`/players/${id}`, 'PUT', { number: parseInt(number) });
        showMessage('Dorsal actualizado correctamente', 'success');
        closeModal('dorsalModal');

        // Recargar la lista de jugadores para reflejar el cambio
        const urlParams = new URLSearchParams(window.location.search);
        const teamId = urlParams.get('id');
        if (teamId) {
            loadTeamPlayers(teamId);
        } else {
            // If on "My Team" detail
            api.get('/teams/me').then(t => loadTeamPlayers(t.id));
        }
    } catch (error) {
        showMessage(`Error al actualizar dorsal: ${error.message}`, 'error');
    } finally {
        toggleLoader(false);
    }
}

/**
 * Elimina un equipo definitivamente (Solo para Admins/Organizadores).
 */
async function deleteTeam(teamId, name) {
    const confirmation = await confirmAction(
        `¿Estás seguro de que deseas eliminar permanentemente el equipo "${name}"? Se perderán todas sus estadísticas e inscripciones.`
    );

    if (!confirmation) return;

    try {
        console.log(`[Teams] Eliminando equipo #${teamId}...`);
        await api.request(`/teams/${teamId}`, 'DELETE');

        showMessage('Equipo eliminado correctamente.', 'success');
        loadTeams(); // Recargar la lista
    } catch (err) {
        console.error('[Teams] Error al eliminar equipo:', err);
        showMessage(err.message || 'No se pudo eliminar el equipo.', 'error');
    }
}

/**
 * Libera a un jugador del equipo (pasa a ser Agente Libre)
 */
async function releasePlayer(playerId, name, teamId) {
    const confirmation = await confirmAction(
        `¿Estás seguro de que deseas liberar al jugador "${name}"? Pasará a ser Agente Libre.`
    );

    if (!confirmation) return;

    try {
        console.log(`[Teams] Liberando jugador #${playerId} del equipo #${teamId}...`);
        await api.post(`/players/${playerId}/release`);

        showMessage('Jugador liberado correctamente.', 'success');
        loadTeamPlayers(teamId); // Recargar la lista de jugadores del equipo
    } catch (err) {
        console.error('[Teams] Error al liberar jugador:', err);
        showMessage(err.message || 'No se pudo liberar al jugador.', 'error');
    }
}
