/**
 * --- GESTIÓN DE FIXTURES (CALENDARIOS) ---
 * Maneja la visualización y generación automática de los encuentros por jornada de un torneo.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Muestra el rol actual del usuario logueado
    const roleBadge = document.getElementById('userRoleBadge');
    if (roleBadge) {
        roleBadge.innerText = getCookie('userRole') || 'Invitado';
    }

    // Inicializa el selector de torneos si está presente en la página
    if (document.getElementById('tournamentSelect')) {
        loadTournamentsForSelect();
    }
});

/**
 * Carga los torneos disponibles en el dropdown de selección.
 */
async function loadTournamentsForSelect() {
    const select = document.getElementById('tournamentSelect');
    try {
        const tournaments = await api.get('/tournaments');
        tournaments.forEach(t => {
            const option = document.createElement('option');
            option.value = t.id;
            option.textContent = t.name;
            select.appendChild(option);
        });

        // Si se recibe un ID por la URL, se selecciona automáticamente ese torneo
        const urlId = getQueryParam('id');
        if (urlId) {
            select.value = urlId;
            loadFixture(urlId);
        }
    } catch (error) {
        console.error('Error al cargar la lista de torneos:', error);
    }
}

/**
 * Obtiene y visualiza el fixture (calendario de partidos) de un torneo específico.
 * @param {string} tournamentId - ID del torneo a consultar.
 */
async function loadFixture(tournamentId) {
    if (!tournamentId) return;

    const container = document.getElementById('fixtureContainer');
    const generateBtn = document.getElementById('generateFixtureBtn');

    container.innerHTML = '<div class="loader"></div>';

    // Control de visibilidad del botón de generación según permisos (Admin u Organizador)
    const userRole = getCookie('userRole');
    if ([ROLES.ADMIN, ROLES.ORGANIZER].includes(userRole)) {
        if (generateBtn) {
            generateBtn.style.display = 'inline-block';
            generateBtn.onclick = () => generateFixture(tournamentId);
        }
    } else {
        if (generateBtn) generateBtn.style.display = 'none';
    }

    try {
        const fixture = await api.get(`/tournaments/${tournamentId}/fixture`);
        container.innerHTML = '';

        if (!fixture || fixture.length === 0) {
            container.innerHTML = '<div class="empty-placeholder" style="grid-column:1/-1;"><i class="fas fa-calendar-times"></i><strong>Sin calendario</strong><p>El fixture aún no ha sido generado para este torneo. Usa el botón "Generar Fixture".</p></div>';
            return;
        }

        // Agrupa los partidos por jornada (matchday)
        const matchdays = {};
        fixture.forEach(match => {
            const day = match.matchday || 1;
            if (!matchdays[day]) matchdays[day] = [];
            matchdays[day].push(match);
        });

        // Renderiza cada jornada como una tarjeta premium con sus respectivos encuentros
        Object.keys(matchdays).sort((a, b) => a - b).forEach(day => {
            const dayCard = document.createElement('div');
            dayCard.className = 'card';
            dayCard.style.gridColumn = '1 / -1';

            let matchesHtml = '';
            matchdays[day].forEach(match => {
                const isPlayed = match.status === 'played';
                const statusClass = isPlayed ? 'played' : (match.status === 'scheduled' ? 'scheduled' : 'pending');
                const statusLabel = isPlayed ? 'Finalizado' : (match.status === 'scheduled' ? 'Programado' : 'Pendiente');
                matchesHtml += `
                    <div class="fixture-row" style="padding: 1rem 1.5rem; border-bottom: 1px solid rgba(255,255,255,0.03); transition: background 0.3s; cursor: pointer;" onclick="window.location.href='match-detail.html?id=${match.id}'">
                        <div class="fixture-team-name home" style="font-weight: 800; font-size: 0.95rem; display: flex; align-items: center; gap: 10px; justify-content: flex-end;">
                            ${match.home_team_name || match.homeTeamName}
                            <div class="person-avatar" style="width:32px;height:32px;font-size:0.8rem;box-shadow: none; border: 1px solid rgba(255,255,255,0.1);">${(match.home_team_name || '?')[0]}</div>
                        </div>
                        <div class="fixture-score" style="min-width: 120px; display: flex; flex-direction: column; align-items: center; gap: 4px;">
                            ${isPlayed
                        ? `<span class="fixture-score-value" style="font-size: 1.25rem;">${match.home_score} - ${match.away_score}</span>`
                        : `<span class="fixture-score-vs">VS</span>`
                    }
                            <span class="status-pill ${statusClass}" style="font-size:0.55rem; padding: 2px 8px; letter-spacing: 0.5px;">${statusLabel}</span>
                        </div>
                        <div class="fixture-team-name away" style="font-weight: 800; font-size: 0.95rem; display: flex; align-items: center; gap: 10px; justify-content: flex-start;">
                            <div class="person-avatar" style="width:32px;height:32px;font-size:0.8rem;box-shadow: none; border: 1px solid rgba(255,255,255,0.1);">${(match.away_team_name || '?')[0]}</div>
                            ${match.away_team_name || match.awayTeamName}
                        </div>
                        <div class="fixture-actions" style="width: 40px;">
                            <i class="fas fa-chevron-right" style="opacity: 0.3; font-size: 0.8rem;"></i>
                        </div>
                    </div>
                `;
            });

            dayCard.innerHTML = `
                <div class="card-header">
                    <h3><i class="fas fa-calendar-week" style="color:var(--primary);margin-right:8px;"></i>Jornada ${day}</h3>
                    <span class="badge badge-info">${matchdays[day].length} partido${matchdays[day].length !== 1 ? 's' : ''}</span>
                </div>
                <div class="fixture-body">${matchesHtml}</div>
            `;
            container.appendChild(dayCard);
        });

    } catch (error) {
        container.innerHTML = `<div class="alert alert-error">Error al procesar el fixture: ${error.message}</div>`;
    }
}


/**
 * Solicita al servidor la generación automática de los emparejamientos del torneo.
 */
async function generateFixture(tournamentId) {
    if (!await confirmAction('¿Estás seguro de generar el fixture? Esto borrará cualquier calendario previo existente.')) return;

    try {
        await api.post(`/tournaments/${tournamentId}/generate-fixture`);
        showMessage('Calendario generado con éxito', 'success');
        loadFixture(tournamentId); // Refresca la vista
    } catch (error) {
        showMessage(error.message, 'error');
    }
}
