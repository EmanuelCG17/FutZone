/**
 * Lógica de Registro de Resultados de Partidos
 * Maneja la carga de goles, tarjetas, incidencias y la participación de jugadores.
 */

let addedGoals = []; // Lista temporal de goles registrados en el modal
let addedCards = []; // Lista temporal de tarjetas registradas en el modal
let matchTeams = { home: null, away: null }; // Datos de los equipos del partido actual
let allPlayers = []; // Cache global de jugadores para filtrado por equipo

/**
 * Abre el modal de resultados y configura los selectores dinámicos.
 */
async function showResultModal() {
    const id = getQueryParam('id');
    if (!id) return;

    try {
        console.log(`[Results] Inicializando carga de incidencias para el partido #${id}...`);

        // Reiniciar estado interno del modal
        addedGoals = [];
        addedCards = [];
        matchTeams = { home: null, away: null };

        // Inicializar marcadores con 0 por defecto
        const hInp = document.getElementById('homeScoreInput');
        const aInp = document.getElementById('awayScoreInput');
        if (hInp) hInp.value = '0';
        if (aInp) aInp.value = '0';

        renderGoalsList();
        renderCardsList();

        // 1. Obtener detalles básicos del partido
        const match = await api.get(`/matches/${id}`);
        matchTeams.home = { id: match.home_team_id, name: match.home_team_name };
        matchTeams.away = { id: match.away_team_id, name: match.away_team_name };

        // 2. Pre-cargar todos los jugadores para evitar múltiples llamadas a la API
        allPlayers = await api.get('/players');

        // 3. Configurar selectores y lista de participación
        setupResultForm(id);
        setupTeamSelect();
        setupCardSelect();
        renderParticipation(match.home_team_id, match.away_team_id);

        // 4. Si el partido ya fue jugado, precargar los marcadores y observaciones existentes
        if (match.status === 'played') {
            document.getElementById('homeScoreInput').value = match.home_score;
            document.getElementById('awayScoreInput').value = match.away_score;
            const obsEl = document.querySelector('[name="observations"]');
            if (obsEl) obsEl.value = match.observations || '';
        }

        showModal('resultModal');

    } catch (error) {
        console.error('[Results] Error crítico al abrir el modal:', error);
        showMessage('No se pudieron cargar los datos del partido para registrar el resultado.', 'error');
    }
}

/**
 * Configura los selectores de equipos para el registro de goles.
 */
function setupTeamSelect() {
    const teamSelect = document.getElementById('goalTeamSelect');
    if (!teamSelect) return;

    teamSelect.innerHTML = '<option value="">Seleccionar Equipo...</option>';

    teamSelect.addEventListener('change', (e) => {
        loadPlayersForGoal(e.target.value);
    });

    // Añadir equipo local
    const optionHome = document.createElement('option');
    optionHome.value = matchTeams.home.id;
    optionHome.textContent = `🏟️ ${matchTeams.home.name} (Local)`;

    // Añadir equipo visitante
    const optionAway = document.createElement('option');
    optionAway.value = matchTeams.away.id;
    optionAway.textContent = `🛡️ ${matchTeams.away.name} (Visitante)`;

    teamSelect.appendChild(optionHome);
    teamSelect.appendChild(optionAway);

    const addBtn = document.getElementById('addGoalBtn');
    if (addBtn) addBtn.onclick = addGoal;
}

/**
 * Filtra y carga los jugadores del equipo seleccionado en el selector de goles.
 */
async function loadPlayersForGoal(teamId) {
    const playerSelect = document.getElementById('goalPlayerSelect');
    playerSelect.innerHTML = '<option value="">Seleccionar Jugador...</option>';
    playerSelect.disabled = true;

    if (!teamId) return;

    const teamPlayers = allPlayers.filter(p => p.team_id == teamId);
    teamPlayers.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        const fullName = p.full_name || `${p.first_name} ${p.last_name}`;
        opt.textContent = `#${p.number || '00'} - ${fullName}`;
        playerSelect.appendChild(opt);
    });

    if (teamPlayers.length > 0) playerSelect.disabled = false;
}

/**
 * Añade un gol a la lista temporal y actualiza el marcador automáticamente.
 */
function addGoal() {
    const teamSelect = document.getElementById('goalTeamSelect');
    const playerSelect = document.getElementById('goalPlayerSelect');
    const minuteInput = document.getElementById('goalMinute');
    const typeSelect = document.getElementById('goalType');

    const teamId = parseInt(teamSelect.value);
    const playerId = parseInt(playerSelect.value);

    if (!teamId || !playerId) {
        showMessage("Debes seleccionar un equipo y un jugador.", "error", "modalMessageContainer");
        return;
    }

    const goalData = {
        team_id: teamId,
        player_id: playerId,
        minute: parseInt(minuteInput.value) || 0,
        type: typeSelect.value,
        playerName: playerSelect.options[playerSelect.selectedIndex].text,
        teamName: teamSelect.options[teamSelect.selectedIndex].text
    };

    addedGoals.push(goalData);

    // Actualización automática del marcador
    if (goalData.type !== 'own_goal') {
        updateScore(teamId, 1); // Gol a favor
    } else {
        // Autogol: El punto va para el oponente
        const opponentId = (teamId == matchTeams.home.id) ? matchTeams.away.id : matchTeams.home.id;
        updateScore(opponentId, 1);
    }

    minuteInput.value = '';
    renderGoalsList();
}

/**
 * Actualiza los inputs de marcador en la interfaz.
 */
function updateScore(teamId, delta) {
    const homeInput = document.getElementById('homeScoreInput');
    const awayInput = document.getElementById('awayScoreInput');
    let h = parseInt(homeInput.value) || 0;
    let a = parseInt(awayInput.value) || 0;

    if (teamId == matchTeams.home.id) homeInput.value = Math.max(0, h + delta);
    else awayInput.value = Math.max(0, a + delta);
}

/**
 * Elimina un gol de la lista temporal y resta el punto del marcador.
 */
function removeGoal(index) {
    const g = addedGoals[index];
    if (g.type !== 'own_goal') updateScore(g.team_id, -1);
    else {
        const opponentId = (g.team_id == matchTeams.home.id) ? matchTeams.away.id : matchTeams.home.id;
        updateScore(opponentId, -1);
    }
    addedGoals.splice(index, 1);
    renderGoalsList();
}

/**
 * Renderiza visualmente la lista de goles registrados en el modal.
 */
function renderGoalsList() {
    const list = document.getElementById('goalsList');
    if (!list) return;

    list.innerHTML = '';
    if (addedGoals.length === 0) {
        list.innerHTML = '<li class="text-muted text-center p-2" style="list-style:none;"><i class="fas fa-futbol" style="margin-right:6px;opacity:0.4;"></i>Sin goles registrados.</li>';
        return;
    }

    addedGoals.forEach((g, idx) => {
        const li = document.createElement('li');
        li.className = 'info-row';
        li.innerHTML = `
            <div class="d-flex align-center gap-1">
                <span class="text-primary-color font-bold">${g.minute}'</span>
                <span class="text-sm">⚽ ${g.playerName.split('-')[1]?.trim() || g.playerName}</span>
                <span class="badge badge-info btn-xs">${g.type !== 'normal' ? g.type.toUpperCase() : 'GOL'}</span>
            </div>
            <button type="button" class="btn btn-ghost btn-danger btn-xs" onclick="removeGoal(${idx})">&times;</button>
        `;
        list.appendChild(li);
    });
}

/**
 * --- SECCIÓN DE TARJETAS ---
 */

function setupCardSelect() {
    const teamSelect = document.getElementById('cardTeamSelect');
    if (!teamSelect) return;

    teamSelect.innerHTML = '<option value="">Seleccionar Equipo...</option>';

    [matchTeams.home, matchTeams.away].forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.id; opt.textContent = t.name;
        teamSelect.appendChild(opt);
    });

    teamSelect.addEventListener('change', (e) => loadPlayersForCard(e.target.value));
    const addCardBtn = document.getElementById('addCardBtn');
    if (addCardBtn) addCardBtn.onclick = addCard;
}

function loadPlayersForCard(teamId) {
    const playerSelect = document.getElementById('cardPlayerSelect');
    playerSelect.innerHTML = '<option value="">Seleccionar Jugador...</option>';
    playerSelect.disabled = true;
    if (!teamId) return;

    allPlayers.filter(p => p.team_id == teamId).forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        const fullName = p.full_name || `${p.first_name} ${p.last_name}`;
        opt.textContent = `${fullName} (#${p.number || '?'})`;
        playerSelect.appendChild(opt);
    });
    playerSelect.disabled = false;
}

function addCard() {
    const teamSelect = document.getElementById('cardTeamSelect');
    const playerSelect = document.getElementById('cardPlayerSelect');
    const minInput = document.getElementById('cardMinute');
    const typeSelect = document.getElementById('cardType');

    if (!teamSelect.value || !playerSelect.value) {
        showMessage("Selecciona el jugador que recibe la amonestación.", "error", "modalMessageContainer");
        return;
    }

    addedCards.push({
        team_id: parseInt(teamSelect.value),
        player_id: parseInt(playerSelect.value),
        minute: parseInt(minInput.value) || 0,
        type: typeSelect.value,
        playerName: playerSelect.options[playerSelect.selectedIndex].text,
        teamName: teamSelect.options[teamSelect.selectedIndex].text
    });
    minInput.value = '';
    renderCardsList();
}

function removeCard(idx) {
    addedCards.splice(idx, 1);
    renderCardsList();
}

function renderCardsList() {
    const list = document.getElementById('cardsList');
    if (!list) return;

    list.innerHTML = '';
    if (addedCards.length === 0) {
        list.innerHTML = '<li class="text-muted text-center p-2" style="list-style:none;"><i class="fas fa-square" style="margin-right:6px;opacity:0.4;"></i>Sin tarjetas registradas.</li>';
        return;
    }

    addedCards.forEach((c, idx) => {
        const li = document.createElement('li');
        li.className = 'info-row';
        const badgeClass = c.type === 'yellow' ? 'badge-warning' : 'badge-danger';
        const emoji = c.type === 'yellow' ? '🟨' : '🟥';
        li.innerHTML = `
            <div class="d-flex align-center gap-1">
                <span class="text-primary-color font-bold">${c.minute}'</span>
                <span class="text-sm">${emoji} ${c.playerName}</span>
                <span class="badge ${badgeClass} btn-xs">${c.type.toUpperCase()}</span>
            </div>
            <button type="button" class="btn btn-ghost btn-danger btn-xs" onclick="removeCard(${idx})">&times;</button>
        `;
        list.appendChild(li);
    });
}

/**
 * --- PARTICIPACIÓN Y CONVOCATORIA ---
 */

function renderParticipation(homeId, awayId) {
    const homeList = document.getElementById('homeParticipationList');
    const awayList = document.getElementById('awayParticipationList');

    const hNameEl = document.getElementById('homeTeamPartName');
    const aNameEl = document.getElementById('awayTeamPartName');

    if (hNameEl) hNameEl.textContent = matchTeams.home.name;
    if (aNameEl) aNameEl.textContent = matchTeams.away.name;

    if (homeList) homeList.innerHTML = '';
    if (awayList) awayList.innerHTML = '';

    allPlayers.filter(p => p.team_id == homeId || p.team_id == awayId)
        .sort((a, b) => (a.number || 0) - (b.number || 0))
        .forEach(p => {
            const div = document.createElement('div');
            div.className = 'person-card mb-1';
            const fullName = p.full_name || `${p.first_name} ${p.last_name}`;
            div.innerHTML = `
                <label class="d-flex align-center gap-2 w-100 cursor-pointer">
                    <input type="checkbox" name="participating_player" value="${p.id}" checked>
                    <span class="text-xs font-bold w-30">#${p.number || '00'}</span>
                    <span class="text-sm text-truncate">${fullName}</span>
                </label>
            `;
            if (p.team_id == homeId && homeList) homeList.appendChild(div);
            else if (awayList) awayList.appendChild(div);
        });
}

/**
 * Configura el envío final del formulario de resultados al backend.
 */
function setupResultForm(matchId) {
    const form = document.getElementById('resultForm');
    if (!form) return;

    form.onsubmit = async (e) => {
        e.preventDefault();

        const participatingIds = Array.from(document.querySelectorAll('input[name="participating_player"]:checked'))
            .map(cb => parseInt(cb.value));

        const payload = {
            home_score: parseInt(document.getElementById('homeScoreInput').value),
            away_score: parseInt(document.getElementById('awayScoreInput').value),
            observations: form.querySelector('[name="observations"]').value,
            status: 'played',
            goals: addedGoals.map(g => ({ player_id: g.player_id, team_id: g.team_id, minute: g.minute, type: g.type })),
            cards: addedCards.map(c => ({ player_id: c.player_id, team_id: c.team_id, minute: c.minute, type: c.type })),
            players: participatingIds
        };

        try {
            console.log('[Results] Registrando acta final del partido...');
            await api.request(`/matches/${matchId}`, 'PUT', payload);
            showMessage('Resultado y actas guardadas correctamente.', 'success', 'modalMessageContainer');
            setTimeout(() => {
                closeModal('resultModal');
                location.reload();
            }, 1200);
        } catch (err) {
            console.error('[Results] Error al guardar resultados:', err);
            showMessage(err.message || 'Error técnico al intentar guardar el acta.', 'error', 'modalMessageContainer');
        }
    };
}
