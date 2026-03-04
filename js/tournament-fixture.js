/**
 * Lógica de Generación de Fixtures
 * Maneja la creación masiva de partidos para un torneo específico mediante un solo comando.
 */

/**
 * Solicita al servidor generar automáticamente todos los emparejamientos del torneo.
 * @param {string|number} tournamentId - ID del torneo seleccionado.
 */
async function generateFullFixture(tournamentId) {
    if (!await confirmAction('¿Estás seguro de generar el calendario completo para este torneo? Esto creará todos los enfrentamientos automáticamente basándose en los equipos inscritos.')) {
        return;
    }

    try {
        toggleLoader(true);

        const response = await api.post(`/tournaments/${tournamentId}/generate-fixture/`, {});
        showMessage(`¡Calendario generado exitosamente! Se procesaron ${response.count || ''} nuevos partidos.`, 'success');

        // Redirección opcional a la lista de partidos para validar el resultado
        setTimeout(() => {
            window.location.href = 'matches.html';
        }, 1800);

    } catch (error) {
        console.error('[Fixture] Error durante la generación automática:', error);
        showMessage('Error crítico al generar el fixture: ' + error.message, 'error');
    } finally {
        toggleLoader(false);
    }
}
