document.addEventListener('DOMContentLoaded', () => {
    // Determinar en qué página nos encontramos para cargar la lógica correspondiente
    if (document.getElementById('matchesList')) {
        loadTournamentsForFilter(); // Cargar primero el filtro de torneos
        loadMatches();
        if (typeof setupEditMatchForm === 'function') {
            setupEditMatchForm();
        }
        checkMatchPermissions();

        // Configurar el escuchador para el filtro de torneos
        const filter = document.getElementById('tournamentFilter');
        if (filter) {
            filter.addEventListener('change', (e) => {
                loadMatches(e.target.value);
            });
        }
    }

    // Verificar si estamos en la página de detalles del partido
    const matchId = getQueryParam('id');
    if (matchId && document.getElementById('matchDetail')) {
        loadMatchDetail(matchId);

        // Configurar formularios en la página de detalle
        const rescheduleForm = document.getElementById('rescheduleForm');
        if (rescheduleForm) setupRescheduleForm(matchId);
    }
});

/**
 * Verifica los permisos del usuario para mostrar u ocultar botones de administración.
 */
function checkMatchPermissions() {
    const userRole = getCookie('userRole');
    const addBtn = document.getElementById('addMatchBtn');
    if (addBtn && [ROLES.ADMIN, ROLES.ORGANIZER].includes(userRole)) {
        addBtn.style.display = 'inline-block';
    }
}

/**
 * Carga la lista de torneos para poblar el filtro principal de partidos.
 */
async function loadTournamentsForFilter() {
    const filter = document.getElementById('tournamentFilter');
    if (!filter) return;
    try {
        const tournaments = await api.get('/tournaments');

        if (!Array.isArray(tournaments)) {
            console.error('Se esperaba un array de /tournaments, pero se recibió:', tournaments);
            return;
        }

        // Limpiar opciones excepto la primera (Todos los Torneos)
        while (filter.options.length > 1) {
            filter.remove(1);
        }

        tournaments.forEach(t => {
            const option = document.createElement('option');
            option.value = t.id;
            option.textContent = t.name;
            filter.appendChild(option);
        });
    } catch (error) {
        console.error('Error al cargar torneos para el filtro:', error);
    }
}

/**
 * Obtiene de la API y renderiza la lista de partidos programados o jugados.
 * @param {string} tournamentId - ID opcional del torneo para filtrar.
 */
async function loadMatches(tournamentId = '') {
    const listContainer = document.getElementById('matchesList');
    if (!listContainer) return;
    listContainer.innerHTML = '<div class="loader"></div>';

    try {
        let endpoint = '/matches';
        if (tournamentId) {
            endpoint = `/tournaments/${tournamentId}/fixture`;
        }

        const matches = await api.get(endpoint);
        listContainer.innerHTML = '';

        if (matches.length === 0) {
            listContainer.innerHTML = '<div class="empty-placeholder" style="grid-column:1/-1;"><i class="fas fa-calendar-times"></i><strong>Sin partidos programados</strong><p>No hay encuentros en este momento.</p></div>';
            return;
        }

        matches.forEach((match, idx) => {
            const card = document.createElement('div');
            card.className = 'entity-card';
            card.style.animationDelay = `${idx * 0.04}s`;

            const stMap = {
                'played': { cls: 'played', label: 'Finalizado' },
                'scheduled': { cls: 'pending', label: 'Programado' },
                'suspended': { cls: 'closed', label: 'Suspendido' }
            };
            const st = stMap[match.status] || { cls: 'pending', label: match.status };

            const userRole = getCookie('userRole');
            const canEdit = ['admin', 'organizer'].includes(userRole);
            const scoreHtml = match.status === 'played'
                ? `<span class="score-display">${match.home_score} <span style="font-size:0.8rem;opacity:0.5;">-</span> ${match.away_score}</span>`
                : `<span style="color:var(--text-muted);font-size:0.85rem;font-weight:600;letter-spacing:2px;">VS</span>`;


            card.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <span class="status-pill ${st.cls}">${st.label}</span>
                    <span style="font-size:0.75rem;color:var(--text-muted);"><i class="fas fa-calendar-alt" style="margin-right:4px;"></i>${formatDate(match.date)} ${match.time ? match.time.slice(0, 5) : ''}</span>
                </div>
                <div class="match-scoreboard" style="padding: 10px 0; background: none; justify-content: space-between; gap: 4px;">
                    <div class="match-scoreboard-team" style="max-width: 42%; gap: 8px;">
                        <div class="person-avatar" style="width:36px;height:36px;font-size:0.9rem;">${(match.home_team_name || '?')[0]}</div>
                        <span style="font-weight:800;font-size:0.85rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;width:100%;">${match.home_team_name}</span>
                    </div>
                    <div class="match-scoreboard-center" style="min-width:50px;">
                        ${match.status === 'played'
                    ? `<span style="font-weight:900;font-size:1.1rem;color:var(--primary);">${match.home_score} - ${match.away_score}</span>`
                    : `<span style="color:var(--text-muted);font-size:0.75rem;font-weight:800;letter-spacing:2px;">VS</span>`
                }
                    </div>
                    <div class="match-scoreboard-team" style="max-width: 42%; gap: 8px;">
                        <div class="person-avatar" style="width:36px;height:36px;font-size:0.9rem;">${(match.away_team_name || '?')[0]}</div>
                        <span style="font-weight:800;font-size:0.85rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;width:100%;">${match.away_team_name}</span>
                    </div>
                </div>
                <div class="info-row" style="margin-top:8px; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 10px;">
                    <span class="info-label" style="font-size: 0.65rem;"><i class="fas fa-trophy"></i> Torneo</span>
                    <span class="info-value" style="font-size:0.7rem; opacity: 0.7;">${match.tournament_name}${match.matchday ? ` · J${match.matchday}` : ''}</span>
                </div>
                <div style="display:flex;gap:8px;margin-top:14px;">
                    <a href="match-detail.html?id=${match.id}" class="btn btn-outline btn-sm" style="flex:1;justify-content:center;font-size:0.7rem;"><i class="fas fa-eye"></i> Ver Detalle</a>
                    ${canEdit ? `<button onclick="showEditMatchModal(${match.id})" class="btn btn-secondary btn-sm" style="padding: 8px 12px;"><i class="fas fa-edit"></i></button>` : ''}
                </div>
            `;
            listContainer.appendChild(card);
        });

    } catch (error) {
        listContainer.innerHTML = `<div class="alert alert-error">Error al cargar partidos: ${error.message}</div>`;
    }
}

/**
 * Carga y muestra los detalles completos de un partido específico.
 * @param {number} id - ID del partido.
 */
async function loadMatchDetail(id) {
    const detailContainer = document.getElementById('matchDetail');
    const info = document.getElementById('matchInfo');
    const events = document.getElementById('matchEvents');
    const actions = document.getElementById('actionButtons');

    if (!detailContainer) return;

    try {
        const match = await api.get(`/matches/${id}`);

        // Tarjeta de resultado principal
        const stCls = match.status === 'played' ? 'played' : match.status === 'suspended' ? 'closed' : 'pending';
        const stLabel = match.status === 'played' ? 'Finalizado' : match.status === 'suspended' ? 'Suspendido' : 'Programado';
        const scoreHtml = match.status === 'played'
            ? `<span class="score-display">${match.home_score} <span class="score-separator">–</span> ${match.away_score}</span>`
            : `<span class="fixture-score-vs" style="font-size: 1.2rem; opacity: 0.6; letter-spacing: 4px; font-weight: 900;">VS</span>`;

        detailContainer.innerHTML = `
            <div class="card-header">
                <div>
                    <span style="font-size:0.75rem;color:var(--text-muted);">
                        <i class="fas fa-trophy" style="color:var(--primary);margin-right:6px;"></i>${match.tournament_name || 'Torneo'}${match.matchday ? ` &bull; Jornada ${match.matchday}` : ''}
                    </span>
                </div>
                <span class="status-pill ${stCls}">${stLabel}</span>
            </div>
            <div class="match-scoreboard">
                <div class="match-scoreboard-team">
                    <div class="person-avatar" style="width:72px;height:72px;font-size:1.5rem;margin:0 auto;box-shadow:0 0 20px rgba(0,210,255,0.2);">${(match.home_team_name || '?')[0]}</div>
                    <h2>${match.home_team_name}</h2>
                </div>
                <div class="match-scoreboard-center">${scoreHtml}</div>
                <div class="match-scoreboard-team">
                    <div class="person-avatar" style="width:72px;height:72px;font-size:1.5rem;margin:0 auto;box-shadow:0 0 20px rgba(0,210,255,0.2);">${(match.away_team_name || '?')[0]}</div>
                    <h2>${match.away_team_name}</h2>
                </div>
            </div>
            ${match.observations ? `<div style="text-align:center;padding:0 1.5rem 1.5rem;color:var(--text-muted);font-style:italic;font-size:0.9rem;">"${match.observations}"</div>` : ''}
        `;

        // Información adicional del partido
        info.innerHTML = `
            <div class="info-row">
                <span class="info-label"><i class="fas fa-calendar-alt"></i> Fecha</span>
                <span class="info-value">${formatDate(match.date)}</span>
            </div>
            <div class="info-row">
                <span class="info-label"><i class="fas fa-clock"></i> Hora</span>
                <span class="info-value">${match.time ? match.time.slice(0, 5) : 'Por definir'}</span>
            </div>
            <div class="info-row">
                <span class="info-label"><i class="fas fa-map-marker-alt"></i> Sede</span>
                <span class="info-value">${match.venue || 'Por definir'}</span>
            </div>
            <div class="info-row">
                <span class="info-label"><i class="fas fa-user-tie"></i> Árbitro</span>
                <span class="info-value">${match.referee_name || 'No asignado'}</span>
            </div>
        `;

        // Eventos del partido (Goles y Tarjetas)
        if (match.status === 'played') {
            events.innerHTML = '';
            const allEvents = [];

            if (match.goals) {
                match.goals.forEach(g => {
                    allEvents.push({
                        minute: g.minute,
                        text: `⚽ <b>${g.player_name || 'Jugador'}</b> (${g.team_id == match.home_team_id ? 'Local' : 'Visitante'}) ${g.type !== 'normal' ? '[' + g.type + ']' : ''}`,
                        team: g.team_id == match.home_team_id ? 'home' : 'away'
                    });
                });
            }

            if (match.cards) {
                match.cards.forEach(c => {
                    allEvents.push({
                        minute: c.minute,
                        text: `${c.type === 'yellow' ? '🟨' : '🟥'} <b>${c.player_name || 'Jugador'}</b> (${c.team_id == match.home_team_id ? 'Local' : 'Visitante'})`,
                        team: c.team_id == match.home_team_id ? 'home' : 'away'
                    });
                });
            }

            if (allEvents.length === 0) {
                events.innerHTML = '<div class="empty-placeholder"><i class="fas fa-futbol"></i><strong>Sin incidencias</strong><p>No se registraron goles ni tarjetas en este partido.</p></div>';
            } else {
                allEvents.sort((a, b) => a.minute - b.minute).forEach(ev => {
                    const div = document.createElement('div');
                    div.className = 'goal-list-item';
                    div.innerHTML = `<span>${ev.minute}'</span> ${ev.text}`;
                    events.appendChild(div);
                });
            }
        } else {
            events.innerHTML = '<div class="empty-placeholder"><i class="fas fa-clock"></i><strong>Partido no jugado</strong><p>El partido aún no se ha disputado.</p></div>';
        }

        const userRole = getCookie('userRole');
        actions.innerHTML = '';
        actions.style.cssText = '';

        if (['admin', 'organizer'].includes(userRole)) {
            if (match.status !== 'played') {
                const resBtn = document.createElement('button');
                resBtn.className = 'btn btn-outline btn-sm';
                resBtn.innerHTML = '<i class="fas fa-calendar-alt"></i> Reprogramar';
                resBtn.onclick = () => showRescheduleModal();
                actions.appendChild(resBtn);
            }
        }

        if (['admin', 'organizer', 'referee'].includes(userRole)) {
            const loggedRefereeId = getCookie('refereeId');

            // Regla de Seguridad: El árbitro NO puede editar si el partido ya está 'played'
            // Solo Admin y Organizador mantienen el permiso de edición post-partido.
            const isRefereeAssigned = userRole === 'referee' && match.referee_id && match.referee_id == loggedRefereeId;
            const canRefereeEdit = isRefereeAssigned && match.status !== 'played';
            const isAdminOrOrganizer = ['admin', 'organizer'].includes(userRole);

            if (isAdminOrOrganizer || canRefereeEdit) {
                const resultsBtn = document.createElement('button');
                resultsBtn.className = 'btn btn-primary btn-sm';
                resultsBtn.innerHTML = `<i class="fas fa-${match.status === 'played' ? 'edit' : 'flag-checkered'}"></i> ${match.status === 'played' ? 'Editar Resultado' : 'Registrar Resultado'}`;
                resultsBtn.onclick = () => showResultModal();
                actions.appendChild(resultsBtn);
            }
        }

    } catch (error) {
        console.error('Error al cargar detalles del partido:', error);
        detailContainer.innerHTML = `<div class="alert alert-error">Error: ${error.message}</div>`;
    }
}

/**
 * Muestra el modal de reprogramación.
 */
function showRescheduleModal() {
    showModal('rescheduleModal');
}

/**
 * Configura el formulario para reprogramar un partido.
 * @param {number} matchId - ID del partido.
 */
function setupRescheduleForm(matchId) {
    const form = document.getElementById('rescheduleForm');
    if (!form) return;

    form.onsubmit = async (e) => {
        e.preventDefault();
        const formData = new FormData(form);
        const payload = {
            date: formData.get('date'),
            time: formData.get('time'),
            venue: formData.get('venue')
        };

        try {
            await api.put(`/matches/${matchId}/reschedule`, payload);
            showMessage('Partido reprogramado correctamente', 'success', 'modalMessageContainer_resched');
            setTimeout(() => {
                closeModal('rescheduleModal');
                location.reload();
            }, 1000);
        } catch (error) {
            console.error('Error al reprogramar el partido:', error);
            showMessage(error.message, 'error', 'modalMessageContainer_resched');
        }
    };
}
