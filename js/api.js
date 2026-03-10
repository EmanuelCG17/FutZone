/**
 * --- MÓDULO DE CLIENTE API ---
 * Encapsula la lógica de peticiones Fetch para interactuar con el Backend.
 * Maneja automáticamente los encabezados de autenticación y errores comunes.
 */
/**
 * Convierte los errores de validación de Pydantic (422) en mensajes amigables en español.
 */
function _parsePydanticErrors(errors) {

    // Tabla de mensajes por combinación exacta campo:tipo_de_error
    // Prioridad más alta — mensajes muy específicos y accionables
    const OVERRIDES = {
        // ── Email ────────────────────────────────────────────────────────
        'email:value_error': 'El correo electrónico no es válido. Ejemplo: usuario@dominio.com.',
        'email:missing': 'El correo electrónico es obligatorio.',

        // ── Contraseña ───────────────────────────────────────────────────
        'password:missing': 'La contraseña es obligatoria.',
        'password:string_too_short': 'La contraseña debe tener al menos 8 caracteres.',
        'password:value_error': '[422-MAP] La contraseña no cumple los requisitos de seguridad.',
        'new_password:string_too_short': 'La nueva contraseña debe tener al menos 8 caracteres.',
        'new_password:value_error': '[422-MAP] La nueva contraseña no cumple los requisitos de seguridad.',

        // ── Registro de usuario ──────────────────────────────────────────
        'full_name:missing': 'El nombre completo es obligatorio.',
        'nombre_completo:missing': 'El nombre completo es obligatorio.',
        'role:missing': 'Debes seleccionar un rol (jugador, árbitro u organizador).',
        'role:enum': 'El rol no es válido. Opciones: jugador, árbitro u organizador.',

        // ── Torneos ──────────────────────────────────────────────────────
        'tournament_id:missing': 'Debes seleccionar un torneo de la lista.',
        'tournament_id:int_parsing': 'Debes seleccionar un torneo de la lista antes de guardar.',
        'torneo_id:missing': 'Debes seleccionar un torneo de la lista.',
        'torneo_id:int_parsing': 'Debes seleccionar un torneo de la lista antes de guardar.',
        'nombre:missing': 'El nombre es obligatorio.',
        'categoria:missing': 'La categoría del torneo es obligatoria.',
        'max_equipos:missing': 'El máximo de equipos es obligatorio.',
        'max_equipos:int_parsing': 'El máximo de equipos debe ser un número (ej: 8, 16).',
        'fecha_inicio:missing': 'La fecha de inicio es obligatoria. Selecciónala del calendario.',
        'fecha_fin:missing': 'La fecha de fin es obligatoria. Selecciónala del calendario.',
        'fecha_inicio:datetime_parsing': 'El formato de la fecha de inicio no es válido. Usa el selector de fecha.',
        'fecha_fin:datetime_parsing': 'El formato de la fecha de fin no es válido. Usa el selector de fecha.',
        'descripcion:missing': 'La descripción es obligatoria.',

        // ── Equipos ──────────────────────────────────────────────────────
        'team_id:missing': 'Debes seleccionar un equipo de la lista.',
        'team_id:int_parsing': 'Debes seleccionar un equipo de la lista antes de guardar.',
        'equipo_id:missing': 'Debes seleccionar un equipo de la lista.',
        'equipo_id:int_parsing': 'Debes seleccionar un equipo de la lista antes de guardar.',

        // ── Partidos ─────────────────────────────────────────────────────
        'partido_id:missing': 'Debes seleccionar un partido de la lista.',
        'partido_id:int_parsing': 'Debes seleccionar un partido de la lista antes de guardar.',
        'match_id:missing': 'Debes seleccionar un partido de la lista.',
        'match_id:int_parsing': 'Debes seleccionar un partido de la lista antes de guardar.',
        'arbitro_id:missing': 'Debes seleccionar un árbitro de la lista.',
        'arbitro_id:int_parsing': 'Debes seleccionar un árbitro de la lista antes de guardar.',
        'fecha:missing': 'La fecha del partido es obligatoria. Selecciónala del calendario.',
        'fecha:datetime_parsing': 'La fecha del partido no es válida. Usa el selector de fecha.',
        'lugar:missing': 'El lugar del partido es obligatorio. Escribe dónde se jugará.',
        'resultado:missing': 'El resultado es obligatorio (ej: 2-1).',

        // ── Goles ────────────────────────────────────────────────────────
        'goles_local:missing': 'Debes ingresar los goles del equipo local (puede ser 0).',
        'goles_local:int_parsing': 'Los goles del equipo local deben ser un número entero (ej: 2).',
        'goles_visitante:missing': 'Debes ingresar los goles del equipo visitante (puede ser 0).',
        'goles_visitante:int_parsing': 'Los goles del equipo visitante deben ser un número entero (ej: 1).',
        'minuto:missing': 'El minuto del gol es obligatorio (ej: 45).',
        'minuto:int_parsing': 'El minuto del gol debe ser un número entero (ej: 45).',

        // ── Jugadores ────────────────────────────────────────────────────
        'jugador_id:missing': 'Debes seleccionar un jugador de la lista.',
        'jugador_id:int_parsing': 'Debes seleccionar un jugador de la lista antes de guardar.',
        'player_id:missing': 'Debes seleccionar un jugador de la lista.',
        'player_id:int_parsing': 'Debes seleccionar un jugador de la lista antes de guardar.',
        'posicion:missing': 'La posición del jugador es obligatoria.',
        'numero_camiseta:missing': 'El número de camiseta es obligatorio.',
        'numero_camiseta:int_parsing': 'El número de camiseta debe ser un número entero (ej: 10).',
    };

    // Mensajes de respaldo por tipo de error (para campos no mapeados arriba)
    const TYPE_FALLBACKS = {
        'missing': (f) => `El campo "${f}" es obligatorio. Por favor, complétalo.`,
        'int_parsing': (f) => `Debes seleccionar o ingresar un valor numérico en "${f}".`,
        'float_parsing': (f) => `El campo "${f}" debe ser un número válido (ej: 2, 1.5).`,
        'string_too_short': (f) => `El campo "${f}" es demasiado corto.`,
        'string_too_long': (f) => `El campo "${f}" supera la longitud máxima permitida.`,
        'value_error': (f) => `El valor de "${f}" no es válido. Verifica y corrígelo.`,
        'enum': (f) => `La opción seleccionada en "${f}" no está permitida.`,
        'datetime_parsing': (f) => `La fecha en "${f}" no es válida. Usa el selector de fecha.`,
        'greater_than': (f) => `El valor de "${f}" debe ser mayor que el mínimo permitido.`,
        'less_than': (f) => `El valor de "${f}" no puede superar el máximo permitido.`,
    };

    const messages = errors.map(err => {
        const field = Array.isArray(err.loc) ? String(err.loc[err.loc.length - 1]) : 'desconocido';
        const type = err.type || 'value_error';
        const key = `${field}:${type}`;

        // 1. Override exacto campo+tipo
        if (OVERRIDES[key]) return OVERRIDES[key];

        // 2. Fallback por tipo con nombre del campo
        if (TYPE_FALLBACKS[type]) return TYPE_FALLBACKS[type](field);

        // 3. Último recurso
        return `El campo "${field}" tiene un error. Verifica que esté completo y sea válido.`;
    });

    return messages[0] || 'Verifica todos los campos del formulario e inténtalo de nuevo.';
}




const api = {
    /**
     * Realiza una petición genérica a la API.
     * @param {string} endpoint - El punto final de la API (ej: '/users/')
     * @param {string} method - Método HTTP (GET, POST, PUT, DELETE, etc.)
     * @param {Object|null} body - Los datos a enviar en el cuerpo de la petición.
     */
    async request(endpoint, method = 'GET', body = null) {
        // Obtiene el token de autenticación desde las cookies
        const token = getCookie('authToken');

        // Encabezados base
        const headers = {
            'Content-Type': 'application/json'
        };

        // Si el usuario está autenticado, añade el token al encabezado Authorization
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const config = {
            method,
            headers,
        };

        // Si hay cuerpo, lo convierte a JSON string
        if (body) {
            config.body = JSON.stringify(body);
        }

        try {
            // Muestra un indicador de carga (loader) global
            toggleLoader(true);

            // Evitar errores 404 por trailing slash en producción
            if (endpoint.endsWith('/') && endpoint.length > 1) {
                endpoint = endpoint.slice(0, -1);
            }
            console.log(`[API Request] ${method} ${CONFIG.API_URL}${endpoint}`);
            // Realiza la petición Fetch usando la URL base de CONFIG
            const response = await fetch(`${CONFIG.API_URL}${endpoint}`, config);
            console.log(`[API Response] ${method} ${endpoint} - Status: ${response.status}`);

            // --- MANEJO DE TOKEN EXPIRADO (401) ---
            if (response.status === 401) {
                // Si la sesión no es válida, limpia las cookies y redirige al login
                deleteCookie('authToken');
                deleteCookie('userRole');
                if (!window.location.pathname.includes('login.html')) {
                    window.location.href = 'login.html';
                }
                throw new Error('Sesión expirada o inválida');
            }

            const data = await response.json();

            // --- MANEJO DE ERRORES DE RESPUESTA ---
            if (!response.ok) {
                let errorMsg = data.detail || data.message || 'Error en la petición';

                // Si es un string literal, lo usamos directamente para depuración
                if (typeof errorMsg === 'string' && errorMsg.includes('Falla Regla')) {
                    throw new Error(errorMsg);
                }

                // Pydantic envía errores 422 como un array de objetos — los traducimos a mensajes amigables
                if (Array.isArray(errorMsg)) {
                    errorMsg = _parsePydanticErrors(errorMsg);
                } else if (typeof errorMsg === 'object') {
                    errorMsg = 'Ocurrió un error inesperado. Inténtalo de nuevo.';
                }

                throw new Error(errorMsg);
            }

            return data;
        } catch (error) {
            console.error('API Error:', error);
            if (error.message === 'Failed to fetch' || error.message.includes('NetworkError')) {
                throw new Error('No se pudo conectar con el servidor. Verifica tu conexión o que el backend esté funcionando.');
            }
            throw error;
        } finally {
            // Oculta el indicador de carga sin importar si la petición falló o tuvo éxito
            toggleLoader(false);
        }
    },

    /** Métodos abreviados para peticiones comunes */
    get(endpoint) {
        return this.request(endpoint, 'GET');
    },

    post(endpoint, body) {
        return this.request(endpoint, 'POST', body);
    },

    put(endpoint, body) {
        return this.request(endpoint, 'PUT', body);
    },

    delete(endpoint) {
        return this.request(endpoint, 'DELETE');
    }
};
