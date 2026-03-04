/**
 * Lógica de Gestión de Torneos para Administradores
 * Permite supervisar, editar y eliminar competiciones de forma global en la plataforma.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Cargar la vista global de torneos al iniciar la página
    loadGlobalTournaments();
});

/**
 * Obtiene todos los torneos registrados en el sistema y los presenta en una tabla administrativa.
 */
async function loadGlobalTournaments() {
    const container = document.getElementById('tournamentsTableContainer');
    try {
        console.log('[AdminTournaments] Sincronizando torneos globales...');
        const tournaments = await api.get('/tournaments/');

        if (!tournaments || tournaments.length === 0) {
            container.innerHTML = '<div class="empty-placeholder"><i class="fas fa-trophy"></i><strong>Sin torneos</strong><p>No se encontraron torneos registrados en el sistema.</p></div>';
            return;
        }

        const stMap = {
            open: { cls: 'open', label: 'Abierto' },
            active: { cls: 'active', label: 'Activo' },
            closed: { cls: 'closed', label: 'Cerrado' },
            finished: { cls: 'played', label: 'Finalizado' }
        };
        const typeIcons = { League: 'fa-table', Knockout: 'fa-sitemap', Mixed: 'fa-layer-group' };

        let html = `
            <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;">
                <thead>
                    <tr style="border-bottom:2px solid rgba(0,210,255,0.15);">
                        <th style="padding:14px 16px;text-align:left;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;">Competición</th>
                        <th style="padding:14px 16px;text-align:left;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;">Modalidad</th>
                        <th style="padding:14px 16px;text-align:left;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;">Calendario</th>
                        <th style="padding:14px 16px;text-align:left;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;">Estado</th>
                        <th style="padding:14px 16px;text-align:right;font-size:0.72rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;">Acciones</th>
                    </tr>
                </thead>
                <tbody>
        `;

        tournaments.forEach((t, idx) => {
            const st = stMap[t.status] || { cls: 'pending', label: t.status || 'Activo' };
            const typeIcon = typeIcons[t.type] || 'fa-trophy';
            const rowBg = idx % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'transparent';

            html += `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.04);background:${rowBg};transition:background 0.2s;">
                    <td style="padding:12px 16px;">
                        <div style="font-weight:800;font-size:0.95rem;">${t.name}</div>
                        <div style="font-size:0.7rem;color:var(--text-muted);margin-top:2px;">
                            <i class="fas fa-calendar-alt" style="margin-right:4px;color:var(--primary);"></i>
                            ${formatDate(t.start_date)} &ndash; ${formatDate(t.end_date)}
                        </div>
                    </td>
                    <td style="padding:12px 16px;">
                        <span style="display:flex;align-items:center;gap:6px;font-size:0.88rem;font-weight:600;">
                            <i class="fas ${typeIcon}" style="color:var(--primary);"></i>${t.type || 'Liga'}
                        </span>
                    </td>
                    <td style="padding:12px 16px;font-size:0.82rem;color:var(--text-muted);">
                        ${formatDate(t.start_date)} &ndash; ${formatDate(t.end_date)}
                    </td>
                    <td style="padding:12px 16px;">
                        <span class="status-pill ${st.cls}">${st.label}</span>
                    </td>
                    <td style="padding:12px 16px;text-align:right;">
                        <div style="display:flex;gap:8px;justify-content:flex-end;">
                            <a href="tournament-form.html?id=${t.id}" class="btn btn-sm btn-secondary" title="Editar">
                                <i class="fas fa-edit"></i>
                            </a>
                            <button onclick="deleteTournamentAdmin('${t.id}')" class="btn-premium-danger" style="width:32px; height:32px; border-radius:10px;" title="Eliminar">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        });

        html += '</tbody></table></div>';
        container.innerHTML = html;

    } catch (error) {
        console.error('Error al cargar torneos globales:', error);
        container.innerHTML = `<div class="alert alert-error">Error al sincronizar torneos: ${error.message}</div>`;
    }
}

/**
 * Elimina un torneo de forma definitiva del sistema.
 * @param {number|string} id - ID del torneo.
 */
async function deleteTournamentAdmin(id) {
    if (!await confirmAction('¿Estás seguro de que deseas eliminar este torneo de forma global? Esta acción no se puede deshacer.')) return;
    try {
        await api.request(`/tournaments/${id}`, 'DELETE');
        showMessage('Torneo eliminado exitosamente del sistema.', 'success');
        loadGlobalTournaments(); // Refrescar la tabla para mostrar los cambios
    } catch (error) {
        showMessage(`Error al intentar eliminar el torneo: ${error.message}`, 'error');
    }
}
