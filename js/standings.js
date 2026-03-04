/**
 * --- GESTIÓN DE TABLA DE POSICIONES ---
 * Maneja la lógica para cargar torneos en un selector y mostrar la tabla de posiciones correspondiente.
 */

document.addEventListener('DOMContentLoaded', () => {
    const roleBadge = document.getElementById('userRoleBadge');
    if (roleBadge) {
        roleBadge.innerText = getCookie('userRole') || 'Invitado';
    }

    if (document.getElementById('tournamentSelect')) {
        loadTournamentsForSelect();
    }
});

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

        const urlId = getQueryParam('id');
        if (urlId) {
            select.value = urlId;
            loadStandings(urlId);
        }
    } catch (error) {
        console.error('Error al cargar torneos para el selector:', error);
    }
}

async function loadStandings(tournamentId) {
    if (!tournamentId) return;

    const container = document.getElementById('standingsContainer');
    container.innerHTML = '<div class="loader"></div>';
    document.getElementById('topScorersContainer').innerHTML = '<div class="loader"></div>';
    document.getElementById('leastConcededContainer').innerHTML = '<div class="loader"></div>';

    try {
        const tournament = await api.get(`/tournaments/${tournamentId}`);
        const typeDisplay = {
            'League': 'Liga',
            'Knockout': 'Eliminatoria',
            'Mixed': 'Mixto'
        }[tournament.type] || tournament.type;

        container.innerHTML = '';

        if (tournament.type === 'Knockout') {
            const hdr = document.createElement('div');
            hdr.className = 'card-header';
            hdr.innerHTML = `<h3><i class="fas fa-sitemap" style="color:var(--primary);"></i> Cuadro de Eliminatorias</h3>`;
            container.appendChild(hdr);
            await renderKnockoutView(tournamentId, container);
        } else if (tournament.type === 'Mixed') {
            const hdr = document.createElement('div');
            hdr.className = 'card-header';
            hdr.innerHTML = `<h3><i class="fas fa-layer-group" style="color:var(--primary);"></i> Fase de Grupos</h3>`;
            container.appendChild(hdr);

            const groupsDiv = document.createElement('div');
            container.appendChild(groupsDiv);
            await fetchStandings(tournamentId, typeDisplay, groupsDiv);

            const knockoutHdr = document.createElement('div');
            knockoutHdr.className = 'card-header';
            knockoutHdr.style.marginTop = '2rem';
            knockoutHdr.innerHTML = `<h3><i class="fas fa-trophy" style="color:var(--primary);"></i> Fase Final</h3>`;
            container.appendChild(knockoutHdr);

            const knockoutDiv = document.createElement('div');
            container.appendChild(knockoutDiv);
            await renderKnockoutView(tournamentId, knockoutDiv, true);
        } else {
            await fetchStandings(tournamentId, typeDisplay, container);
        }

        fetchTopScorers(tournamentId);
        fetchLeastConceded(tournamentId);

    } catch (error) {
        console.error("Error loading tournament details", error);
        container.innerHTML = `<div class="alert alert-error">Error: ${error.message}</div>`;
    }
}

async function renderKnockoutView(tournamentId, container, isMixed = false) {
    try {
        const fixture = await api.get(`/tournaments/${tournamentId}/fixture`);

        if (!fixture || fixture.length === 0) {
            container.innerHTML += '<div class="empty-placeholder"><i class="fas fa-calendar-times"></i><strong>Sin partidos</strong><p>No hay partidos registrados en este torneo.</p></div>';
            return;
        }

        const matchdays = {};
        fixture.forEach(match => {
            const day = match.matchday || 1;
            if (!matchdays[day]) matchdays[day] = [];
            matchdays[day].push(match);
        });

        Object.keys(matchdays).sort((a, b) => a - b).forEach(day => {
            const dayDiv = document.createElement('div');
            dayDiv.style.marginBottom = '1.5rem';

            // Buscar un nombre descriptivo de fase en las observaciones de los partidos de este día
            let phaseName = `Ronda / Jornada ${day}`;
            const firstMatchWithObs = matchdays[day].find(m => m.observations && m.observations.trim().length > 0);
            if (firstMatchWithObs) {
                // Si la observación es un nombre de fase conocido, usarlo
                const obs = firstMatchWithObs.observations;
                if (obs.includes('Final') || obs.includes('Semifinal') || obs.includes('Cuartos') || obs.includes('Octavos')) {
                    phaseName = obs;
                } else if (obs.includes('Grupo')) {
                    phaseName = `Fase de Grupos - ${obs}`;
                } else {
                    phaseName = obs; // Usar lo que diga la observación
                }
            } else {
                // Fallback para torneos antiguos sin observaciones
                const matchCount = matchdays[day].length;
                if (matchCount === 1) phaseName = "Final";
                else if (matchCount === 2) phaseName = "Semifinal";
                else if (matchCount === 4) phaseName = "Cuartos de final";
                else if (matchCount === 8) phaseName = "Octavos de final";
                // De lo contrario se mantiene "Ronda / Jornada X"
            }

            let matchesHtml = '';
            matchdays[day].forEach(match => {
                const isPlayed = match.status === 'played';
                const stCls = isPlayed ? 'played' : match.status === 'suspended' ? 'closed' : 'pending';
                const stLabel = isPlayed ? 'Finalizado' : match.status === 'suspended' ? 'Suspendido' : 'Programado';
                const homeN = match.home_team_name || match.homeTeamName || '?';
                const awayN = match.away_team_name || match.awayTeamName || '?';
                const scoreHtml = isPlayed
                    ? `<span class="fixture-score-value" style="font-size:1.1rem;">${match.home_score} - ${match.away_score}</span>`
                    : `<span class="fixture-score-vs">VS</span>`;

                matchesHtml += `
                    <div class="fixture-row" style="margin-bottom:8px; padding: 12px 16px; min-height: 62px; cursor: pointer; background: rgba(255,255,255,0.02); border-left: 3px solid ${isPlayed ? 'var(--primary)' : 'transparent'};" onclick="window.location.href='match-detail.html?id=${match.id}'">
                        <span style="flex:1.2; text-align:right; font-weight:800; font-size:0.92rem; padding-right:12px; color: white;">${homeN}</span>
                        <div style="min-width:90px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:2px;">
                            ${scoreHtml}
                            <span class="status-pill ${stCls}" style="font-size:0.55rem; padding: 1px 6px;">${stLabel}</span>
                        </div>
                        <span style="flex:1.2; text-align:left; font-weight:800; font-size:0.92rem; padding-left:12px; color: white;">${awayN}</span>
                    </div>
                `;
            });

            dayDiv.innerHTML = `
                <div style="display:flex;align-items:center;gap:8px;border-bottom:1px solid rgba(255,255,255,0.06);padding-bottom:8px;margin-bottom:10px;">
                    <span style="font-size:0.8rem;font-weight:800;color:var(--primary);text-transform:uppercase;letter-spacing:1px;">${phaseName}</span>
                    <span class="badge badge-info" style="font-size:0.65rem;">${matchdays[day].length} partidos</span>
                </div>
                ${matchesHtml}
            `;
            container.appendChild(dayDiv);
        });

    } catch (error) {
        container.innerHTML += `<div class="alert alert-error">Error al cargar resultados: ${error.message}</div>`;
    }
}

async function fetchStandings(tournamentId, typeDisplayName, targetContainer = null) {
    const container = targetContainer || document.getElementById('standingsContainer');
    try {
        const standings = await api.get(`/tournaments/${tournamentId}/standings`);

        if (!standings || standings.length === 0) {
            container.innerHTML = '<div class="empty-placeholder"><i class="fas fa-table"></i><strong>Sin posiciones</strong><p>No hay datos de posiciones registrados en este torneo.</p></div>';
            return;
        }

        const medals = ['🥇', '🥈', '🥉'];

        let tableHtml = `
            <div style="display:flex;justify-content:flex-end;align-items:center;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.05);">
                <span style="font-size:0.75rem;color:var(--text-muted);">Formato: <strong style="color:var(--primary);">${typeDisplayName}</strong></span>
            </div>
            <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;color:var(--text-primary);">
                <thead>
                    <tr style="border-bottom:2px solid rgba(0,210,255,0.2);">
                        <th style="padding:12px 16px;text-align:left;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;">Pos</th>
                        <th style="padding:12px 16px;text-align:left;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;">Equipo</th>
                        <th style="padding:12px;text-align:center;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;">PJ</th>
                        <th style="padding:12px;text-align:center;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;">G</th>
                        <th style="padding:12px;text-align:center;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;">E</th>
                        <th style="padding:12px;text-align:center;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;">P</th>
                        <th style="padding:12px;text-align:center;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;">GF</th>
                        <th style="padding:12px;text-align:center;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;">GC</th>
                        <th style="padding:12px;text-align:center;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;">DG</th>
                        <th style="padding:12px;text-align:center;font-size:0.72rem;font-weight:800;color:var(--primary);text-transform:uppercase;">Pts</th>
                    </tr>
                </thead>
                <tbody>
        `;

        standings.forEach((row, index) => {
            const isTop3 = index < 3;
            const rowBg = isTop3 ? 'rgba(0,210,255,0.03)' : index % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'transparent';
            const rankDisplay = medals[index] || `${index + 1}`;

            tableHtml += `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.04);background:${rowBg};">
                    <td style="padding:12px 16px;font-size:1rem;">${rankDisplay}</td>
                    <td style="padding:12px 16px;font-weight:${isTop3 ? '800' : '500'};color:${isTop3 ? 'var(--text-primary)' : 'var(--text-secondary)'};">${row.teamName}</td>
                    <td style="padding:10px;text-align:center;color:var(--text-muted);font-size:0.9rem;">${row.played}</td>
                    <td style="padding:10px;text-align:center;color:#00ffa3;font-weight:700;font-size:0.9rem;">${row.won}</td>
                    <td style="padding:10px;text-align:center;color:var(--text-muted);font-size:0.9rem;">${row.drawn}</td>
                    <td style="padding:10px;text-align:center;color:#ff6b6b;font-size:0.9rem;">${row.lost}</td>
                    <td style="padding:10px;text-align:center;color:var(--text-muted);font-size:0.9rem;">${row.goalsFor}</td>
                    <td style="padding:10px;text-align:center;color:var(--text-muted);font-size:0.9rem;">${row.goalsAgainst}</td>
                    <td style="padding:10px;text-align:center;color:${row.goalDiff > 0 ? '#00ffa3' : row.goalDiff < 0 ? '#ff6b6b' : 'var(--text-muted)'};font-size:0.9rem;">${row.goalDiff > 0 ? '+' : ''}${row.goalDiff}</td>
                    <td style="padding:10px;text-align:center;font-weight:900;color:var(--primary);font-size:1.15rem;">${row.points}</td>
                </tr>
            `;
        });

        tableHtml += '</tbody></table></div>';
        container.innerHTML = tableHtml;

    } catch (error) {
        container.innerHTML = `<div class="alert alert-error">Error: ${error.message}</div>`;
    }
}

async function fetchTopScorers(tournamentId) {
    const container = document.getElementById('topScorersContainer');
    try {
        const scorers = await api.get(`/tournaments/${tournamentId}/top-scorers`);
        if (!scorers || scorers.length === 0) {
            container.innerHTML = '<div class="empty-placeholder" style="padding:1.5rem;"><i class="fas fa-futbol"></i><p>No hay goles registrados.</p></div>';
            return;
        }

        container.innerHTML = '';
        scorers.forEach((p, index) => {
            const initials = (p.player || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
            const item = document.createElement('div');
            item.className = 'info-row';
            item.innerHTML = `
                <div style="display:flex;align-items:center;gap:10px;">
                    <span style="font-size:1.1rem;min-width:24px;text-align:center;">${['🥇', '🥈', '🥉'][index] || `${index + 1}.`}</span>
                    <div class="person-avatar" style="width:32px;height:32px;font-size:0.72rem;">${initials}</div>
                    <div>
                        <div style="font-weight:700;font-size:0.88rem;">${p.player}</div>
                        <div style="font-size:0.72rem;color:var(--text-muted);">${p.team}</div>
                    </div>
                </div>
                <span style="font-weight:900;font-size:1.3rem;color:var(--primary);">${p.goals}<span style="font-size:0.7rem;color:var(--text-muted);margin-left:2px;">goles</span></span>
            `;
            container.appendChild(item);
        });

    } catch (error) {
        container.innerHTML = `<div class="alert alert-error">Error</div>`;
    }
}

async function fetchLeastConceded(tournamentId) {
    const container = document.getElementById('leastConcededContainer');
    try {
        const teams = await api.get(`/tournaments/${tournamentId}/least-conceded`);
        if (!teams || teams.length === 0) {
            container.innerHTML = '<div class="empty-placeholder" style="padding:1.5rem;"><i class="fas fa-shield-alt"></i><p>No hay datos.</p></div>';
            return;
        }

        container.innerHTML = '';
        teams.forEach((t, index) => {
            const initials = (t.team || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
            const item = document.createElement('div');
            item.className = 'info-row';
            item.innerHTML = `
                <div style="display:flex;align-items:center;gap:10px;">
                    <span style="font-size:1.1rem;min-width:24px;text-align:center;">${['🥇', '🥈', '🥉'][index] || `${index + 1}.`}</span>
                    <div class="person-avatar" style="width:32px;height:32px;font-size:0.72rem;background:linear-gradient(135deg,#1a237e,#283593);">${initials}</div>
                    <span style="font-weight:700;font-size:0.88rem;">${t.team}</span>
                </div>
                <span style="font-weight:900;font-size:1.3rem;color:#6c63ff;">${t.goals_against}<span style="font-size:0.7rem;color:var(--text-muted);margin-left:2px;">GC</span></span>
            `;
            container.appendChild(item);
        });

    } catch (error) {
        container.innerHTML = `<div class="alert alert-error">Error</div>`;
    }
}
