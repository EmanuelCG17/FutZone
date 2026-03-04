/**
 * --- UTILIDADES DE FORMULARIOS ---
 * Funciones reutilizables para el manejo de formularios y envío de datos.
 */

/**
 * Manejador genérico para el envío de formularios vía API.
 * @param {string} formId - ID del elemento formulario.
 * @param {string} apiEndpoint - Endpoint de la API al que se enviarán los datos.
 * @param {string} method - Método HTTP (POST, PUT, etc.).
 * @param {function} onSuccess - Función opcional a ejecutar tras un envío exitoso.
 */
function handleFormSubmit(formId, apiEndpoint, method = 'POST', onSuccess) {
    const form = document.getElementById(formId);
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        // Convierte los datos del formulario en un objeto JSON
        const formData = new FormData(form);
        const data = Object.fromEntries(formData.entries());

        try {
            await api.request(apiEndpoint, method, data);
            showMessage('Operación exitosa', 'success');
            if (onSuccess) onSuccess();
        } catch (error) {
            showMessage(error.message, 'error');
        }
    });
}

/**
 * Llena automáticamente los campos de un formulario con un objeto de datos.
 * @param {string} formId - ID del formulario.
 * @param {object} data - Objeto con los datos (las llaves deben coincidir con los nombres de los inputs).
 */
function populateForm(formId, data) {
    const form = document.getElementById(formId);
    if (!form) return;

    Object.keys(data).forEach(key => {
        const input = form.elements[key];
        if (input) {
            input.value = data[key];
        }
    });
}
