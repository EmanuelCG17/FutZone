/**
 * --- LÓGICA DE EXPORTACIONES Y DESCARGAS REALES ---
 * Maneja la generación de PDFs profesionales con el logo de FutZone.
 */

const { jsPDF } = window.jspdf;

/**
 * Función principal para descargar reportes
 */
async function downloadReport(type) {
    const userRole = normalizeRole(getCookie('userRole'));
    let tournamentId = null;

    try {
        const needsTournament = ['standings', 'scorers'].includes(type);

        if (needsTournament) {
            if (userRole === ROLES.ADMIN) {
                // Admin must choose
                tournamentId = await selectTournamentDialog(false);
            } else if (userRole === ROLES.ORGANIZER) {
                // Organizer chooses from their own
                tournamentId = await selectTournamentDialog(true);
            } else {
                // Team/Player get from their team
                const me = await api.get('/users/me');
                if (userRole === ROLES.TEAM) {
                    const team = await api.get('/teams/me');
                    const enrolled = team.tournaments || [];
                    tournamentId = team.tournament_id || (enrolled.length > 0 ? enrolled[0].id : null);
                } else if (userRole === ROLES.PLAYER) {
                    const player = await api.get('/players/me');
                    if (player.team_id) {
                        const team = await api.get(`/teams/${player.team_id}`);
                        const enrolled = team.tournaments || [];
                        tournamentId = team.tournament_id || (enrolled.length > 0 ? enrolled[0].id : null);
                    }
                }
            }
        }

        if (needsTournament && !tournamentId) {
            if (userRole === ROLES.ADMIN || userRole === ROLES.ORGANIZER) {
                // Cancelled or no tournaments
                return;
            }
            showMessage('No se encontró un torneo activo para generar este reporte.', 'error');
            return;
        }

        // Mensaje único de proceso
        clearMessages();
        showMessage('Generando reporte técnico... Por favor espere.', 'info');
        await generatePDFReport(type, tournamentId);
        clearMessages();
        showMessage('Reporte generado y descargado.', 'success');

    } catch (error) {
        console.error('Error generando reporte:', error);
        showMessage(`Error: ${error.message}`, 'error');
    }
}

/**
 * Diálogo de selección de torneo
 */
function selectTournamentDialog(onlyMine = false) {
    return new Promise(async (resolve) => {
        showModal('tournamentSelectModal');
        const container = document.getElementById('tournamentOptions');
        container.innerHTML = '<div class="loader"></div>';

        try {
            const url = onlyMine ? '/tournaments?my_tournaments=true' : '/tournaments';
            const tournaments = await api.get(url);
            container.innerHTML = '';

            if (tournaments.length === 0) {
                container.innerHTML = '<p style="text-align: center; color: var(--text-muted);">No hay torneos disponibles.</p>';
                return;
            }

            tournaments.forEach(t => {
                const item = document.createElement('div');
                item.className = 'card';
                item.style.cssText = 'padding: 1rem; cursor: pointer; transition: var(--transition-fast); margin-bottom: 0.5rem;';
                item.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <h4 style="margin: 0; color: var(--primary-color);">${t.name}</h4>
                        <span class="badge badge-primary">${t.type || 'Liga'}</span>
                    </div>
                `;
                item.onclick = () => {
                    closeModal('tournamentSelectModal');
                    resolve(t.id);
                };
                container.appendChild(item);
            });
        } catch (error) {
            container.innerHTML = '<p class="alert alert-error">Error al cargar torneos</p>';
        }
    });
}

/**
 * Diálogo de selección para torneos mixtos (Grupos o Eliminatoria)
 */
function selectPdfTypeDialog() {
    return new Promise((resolve) => {
        showModal('pdfTypeSelectModal');

        const btnGrupos = document.getElementById('btnPdfGrupos');
        const btnEliminatorias = document.getElementById('btnPdfEliminatorias');
        const closeModalBtn = document.querySelector('#pdfTypeSelectModal .close');

        // Función auxiliar para limpiar eventos (prevenir acumulación tras varios abro/cierro)
        const cleanupAndResolve = (value) => {
            closeModal('pdfTypeSelectModal');

            // Eliminar listeners clonando los botones (hack limpio de JS Vanilla)
            if (btnGrupos) {
                const newBtnG = btnGrupos.cloneNode(true);
                btnGrupos.parentNode.replaceChild(newBtnG, btnGrupos);
            }
            if (btnEliminatorias) {
                const newBtnE = btnEliminatorias.cloneNode(true);
                btnEliminatorias.parentNode.replaceChild(newBtnE, btnEliminatorias);
            }
            if (closeModalBtn) {
                const newClose = closeModalBtn.cloneNode(true);
                closeModalBtn.parentNode.replaceChild(newClose, closeModalBtn);
            }

            resolve(value);
        };

        if (btnGrupos) btnGrupos.onclick = () => cleanupAndResolve(false); // false = Standings
        if (btnEliminatorias) btnEliminatorias.onclick = () => cleanupAndResolve(true); // true = Knockout

        // Si el usuario simplemente cierra el modal sin escoger, se cancela la promesa resolviendo null
        if (closeModalBtn) closeModalBtn.onclick = () => cleanupAndResolve(null);
    });
}

/**
 * Generador Maestro de PDFs
 */
async function generatePDFReport(type, tournamentId) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
        throw new Error('La biblioteca jsPDF no está cargada correctamente.');
    }

    const doc = new window.jspdf.jsPDF();
    const logoUrl = 'img/logo.png';
    const primaryColor = [0, 210, 255]; // Futzone Blue

    // 1. Encabezado con Logo y Título
    try {
        const imgData = await getBase64Image(logoUrl);
        doc.addImage(imgData, 'PNG', 10, 10, 30, 30);
    } catch (e) {
        console.warn('[PDF] No se pudo cargar el logo, continuando sin él:', e);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text('FUTZONE', 45, 25);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const now = new Date();
    doc.text(`Fecha de Emisión: ${now.toLocaleDateString()} ${now.toLocaleTimeString()}`, 45, 32);

    let title = '';
    let tournamentName = 'General';
    let data = [];
    let columns = [];
    let fileName = '';

    // 2. Obtener Datos del Torneo si aplica
    if (tournamentId) {
        try {
            const t = await api.get(`/tournaments/${tournamentId}`);
            tournamentName = t.name;
        } catch (error) {
            console.error('[PDF] Error al obtener datos del torneo:', error);
            tournamentName = 'Desconocido';
        }
    }

    // 3. Preparar Contenido según Tipo
    try {
        switch (type) {
            case 'standings':
                // Check tournament type to decide format
                const t = await api.get(`/tournaments/${tournamentId}`);
                console.log("[DEBUG PDF] API RESPONSE TOURNAMENT:", t);

                // Hacer la validación insensible a mayúsculas y tolerante a traducciones
                const tourType = (t.type || '').toLowerCase();
                console.log("[DEBUG PDF] RAW TOURNAMENT TYPE:", t.type);
                console.log("[DEBUG PDF] LOWERCASE TYPE:", tourType);

                let isKnockout = tourType.includes('knockout') || tourType.includes('eliminatoria');
                let isMixed = tourType.includes('mixed') || tourType.includes('mixto');

                // Si es mixto, verificar si ya tiene partidos de fase final (jornada > 1 es eliminatoria en mixtos)
                if (isMixed) {
                    const matchesCheck = await api.get(`/tournaments/${tournamentId}/fixture`);
                    const hasKnockoutMatches = matchesCheck.some(m => m.matchday > 1 || (m.observations && m.observations.toLowerCase().includes('final')));

                    if (hasKnockoutMatches) {
                        // Usar el nuevo modal en lugar de confirm()
                        const wantsKnockout = await selectPdfTypeDialog();

                        if (wantsKnockout === null) {
                            // Usuario cerró el modal en la (X)
                            throw new Error('Selección cancelada por el usuario.');
                        }

                        if (wantsKnockout) {
                            isKnockout = true;
                        }
                    }
                }

                if (isKnockout) {
                    title = 'CUADRO DE ELIMINATORIAS';
                    fileName = `${tournamentName}.pdf`;
                    const matches = await api.get(`/tournaments/${tournamentId}/fixture`);

                    // Solo mostrar llaves de eliminatorias (filtrar grupo en mixto si aplica)
                    let knockoutMatches = matches;
                    if (isMixed) knockoutMatches = matches.filter(m => m.matchday > 1);

                    // Agrupar por jornada para aplicar la lógica de fallback (igual que standings.js)
                    const matchdays = {};
                    knockoutMatches.forEach(m => {
                        const day = m.matchday || 1;
                        if (!matchdays[day]) matchdays[day] = [];
                        matchdays[day].push(m);
                    });

                    // Ordenar por ID para secuencias lógicas
                    knockoutMatches.sort((a, b) => a.id - b.id);

                    columns = ['Fase / Jornada', 'Local', 'Res.', 'Visitante', 'Estado'];
                    data = knockoutMatches.map(m => {
                        const dayCount = matchdays[m.matchday || 1].length;
                        let phaseName = m.observations;

                        if (!phaseName || phaseName.trim() === '') {
                            if (dayCount === 1) phaseName = "Final";
                            else if (dayCount === 2) phaseName = "Semifinal";
                            else if (dayCount === 4) phaseName = "Cuartos de final";
                            else if (dayCount === 8) phaseName = "Octavos de final";
                            else phaseName = `Jornada ${m.matchday || 1}`;
                        }

                        return [
                            phaseName,
                            m.home_team_name || 'Por Definir',
                            `${m.home_score ?? '-'} : ${m.away_score ?? '-'}`,
                            m.away_team_name || 'Por Definir',
                            m.status === 'played' ? 'Finalizado' : (m.status === 'suspended' ? 'Suspendido' : 'Programado')
                        ];
                    });
                } else {
                    title = 'TABLA DE POSICIONES';
                    fileName = `${tournamentName}.pdf`;
                    const standings = await api.get(`/tournaments/${tournamentId}/standings`);

                    if (isMixed) {
                        columns = ['Pos', 'Equipo', 'Grupo', 'PJ', 'G', 'E', 'P', 'GF', 'GC', 'DG', 'Pts'];
                        data = standings.map((s, idx) => [
                            idx + 1, s.teamName, s.group || 'Único', s.played, s.won, s.drawn, s.lost, s.goalsFor, s.goalsAgainst, s.goalDiff, s.points
                        ]);
                    } else {
                        columns = ['Pos', 'Equipo', 'PJ', 'G', 'E', 'P', 'GF', 'GC', 'DG', 'Pts'];
                        data = standings.map((s, idx) => [
                            idx + 1, s.teamName, s.played, s.won, s.drawn, s.lost, s.goalsFor, s.goalsAgainst, s.goalDiff, s.points
                        ]);
                    }
                }
                break;

            case 'scorers':
                title = 'TABLA DE GOLEADORES';
                fileName = `goleadores_${tournamentName.replace(/[^\w]/g, '_')}.pdf`;
                const scorers = await api.get(`/tournaments/${tournamentId}/top-scorers`);
                columns = ['Pos', 'Jugador', 'Equipo', 'Goles'];
                data = scorers.map((s, idx) => [idx + 1, s.player, s.team, s.goals]);
                break;



            case 'profile':
                title = 'MI FICHA TÉCNICA';
                const user = await api.get('/users/me');
                fileName = `perfil_${user.full_name.replace(/[^\w]/g, '_')}.pdf`;
                doc.setFontSize(14);
                doc.text(`Nombre: ${user.full_name}`, 15, 60);
                doc.text(`Rol: ${user.role.toUpperCase()}`, 15, 70);
                doc.text(`Email: ${user.email}`, 15, 80);

                if (user.role === ROLES.PLAYER) {
                    const p = await api.get('/players/me').catch(() => null);
                    if (p) {
                        columns = ['Atributo', 'Valor'];
                        data = [
                            ['Dorsal', p.number || 'N/A'],
                            ['Posición', p.position || 'N/A'],
                            ['Pie Dominante', p.preferred_foot || 'N/A'],
                            ['Goles', p.goals || 0]
                        ];
                    }
                }
                break;

            case 'team':
                const myTeam = await api.get('/teams/me');
                title = `REPORTE DE EQUIPO: ${myTeam.name}`;
                fileName = `equipo_${myTeam.name.replace(/[^\w]/g, '_')}.pdf`;
                const players = await api.get(`/teams/${myTeam.id}/players`);
                columns = ['Dorsal', 'Nombre', 'Posición', 'Goles'];
                data = players.map(p => [
                    p.number || '00',
                    `${p.first_name || ''} ${p.last_name || ''}`.trim(),
                    p.position || 'Sin definir',
                    p.goals || 0
                ]);
                break;
        }

        // 4. Renderizar PDF
        doc.line(10, 42, 200, 42); // Línea divisoria
        doc.setFontSize(16);
        doc.setTextColor(0, 0, 0);
        doc.text(title, 10, 52);

        doc.setFontSize(12);
        doc.setTextColor(100, 100, 100);
        doc.text(`Torneo: ${tournamentName}`, 10, 60);

        if (data.length > 0) {
            doc.autoTable({
                startY: 70,
                head: [columns],
                body: data,
                theme: 'grid',
                headStyles: { fillColor: [30, 30, 30], textColor: [255, 255, 255], fontStyle: 'bold' },
                styles: { fontSize: 9, cellPadding: 3, overflow: 'linebreak' },
                alternateRowStyles: { fillColor: [245, 245, 245] }
            });
        } else if (['standings', 'scorers', 'team'].includes(type)) {
            doc.setFontSize(10);
            doc.text('No se encontraron registros activos para generar la tabla.', 15, 80);
        }

        // 5. Descargar
        doc.save(fileName);
        console.log(`[PDF] Reporte ${fileName} guardado con éxito.`);

    } catch (error) {
        console.error('[PDF] Error crítico durante la generación:', error);
        throw new Error(`Fallo en la generación de datos: ${error.message}`);
    }
}

/**
 * Función auxiliar para convertir imagen a Base64 de forma asíncrona
 */
function getBase64Image(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.setAttribute('crossOrigin', 'anonymous');
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => {
            reject(new Error(`No se pudo cargar la imagen en: ${url}`));
        };
        // Añadir timestamp para evitar caché si es necesario
        img.src = url + '?t=' + new Date().getTime();
    });
}

/**
 * Exportación para admin-reports (CSV)
 */
async function exportReport(type) {
    try {
        showMessage(`Exportando ${type} a CSV...`, 'info');
        const data = await api.get(`/migration/export?resource=${type}`);

        const blob = new Blob([data], { type: 'text/csv;charset=utf-8;' });
        downloadBlob(blob, `export_${type}_${new Date().getTime()}.csv`);

        showMessage('Archivo CSV generado exitosamente.', 'success');
    } catch (error) {
        showMessage('Error al exportar datos.', 'error');
    }
}

function downloadBlob(blob, filename) {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
}
