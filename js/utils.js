/**
 * --- UTILIDADES GLOBALES ---
 * Contiene funciones de ayuda que se usan en todo el proyecto.
 */

/**
 * Muestra una notificación premium tipo Toast en la esquina superior derecha.
 * @param {string} message - El texto a mostrar.
 * @param {string} type - Tipo: 'success', 'error', 'info'.
 * @param {string} redirectOrContainer - URL para redirección O ID del contenedor de mensajes.
 */
function showMessage(message, type = 'info', redirectOrContainer = null) {
    // 1. Verificar si el tercer argumento es un contenedor DOM existente
    const targetElement = redirectOrContainer ? document.getElementById(redirectOrContainer) : null;

    if (targetElement) {
        targetElement.innerHTML = `<div class="alert alert-${type === 'error' ? 'error' : type}">${message}</div>`;
        targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        // ELIMINADO EL RETURN: Ahora siempre mostraremos también el Toast global
    }

    // 2. Sistema de Toast global (SIEMPRE SE MUESTRA)
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }

    const config = {
        success: { icon: 'fa-check-circle', title: 'Éxito', class: 'success' },
        error: { icon: 'fa-exclamation-circle', title: 'Error', class: 'error' },
        info: { icon: 'fa-info-circle', title: 'Información', class: 'info' }
    };
    const cfg = config[type] || config.info;

    const toast = document.createElement('div');
    toast.className = `toast-card ${cfg.class}`;
    toast.innerHTML = `
        <div class="toast-content">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                <i class="fas ${cfg.icon}" style="color: inherit;"></i>
                <div class="toast-title">${cfg.title}</div>
            </div>
            <div class="toast-message">${message}</div>
        </div>
        <button class="toast-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        if (toast.parentElement) {
            toast.classList.add('leaving');
            setTimeout(() => toast.remove(), 300);
        }
    }, 5000);

    // 3. SOLO REDIRIGIR si es explícitamente una URL y NO un posible ID de contenedor
    if (redirectOrContainer && !targetElement) {
        // Patrón para detectar URLs: termina en .html, empieza por /, ., o http
        const isUrl = /\.(html|php|asp)$|^\/|^\.|^http/i.test(redirectOrContainer);
        // Patrón para detectar contenedores: contiene palabras clave típicas
        const isPotentialContainer = /container|message|error|info|success|modal|alert/i.test(redirectOrContainer);

        if (isUrl && !isPotentialContainer) {
            setTimeout(() => {
                window.location.href = redirectOrContainer;
            }, type === 'success' ? 1500 : 3000);
        } else {
            console.log(`[showMessage] Redirección omitida para: "${redirectOrContainer}". No parece una URL válida o es un contenedor faltante.`);
        }
    }
}

/**
 * Alterna el estado visual de carga en los botones de formulario.
 * @param {boolean} show - Verdadero para activar el estado de carga.
 */
function toggleLoader(show) {
    const btn = document.querySelector('button[type="submit"]');
    if (btn) {
        if (show) {
            // Only act if not already disabled (manually or by us)
            if (!btn.disabled) {
                btn.dataset.originalText = btn.innerText;
                btn.dataset.loadingByUtils = "true";
                btn.innerText = 'Cargando...';
                btn.disabled = true;
            }
        } else {
            // Only restore if we were the ones who set the loader
            if (btn.dataset.loadingByUtils === "true") {
                btn.innerText = btn.dataset.originalText || 'Enviar';
                btn.disabled = false;
                btn.dataset.loadingByUtils = "false";
            }
        }
    }
}

/** --- MANEJO DE COOKIES --- */

/**
 * Guarda una cookie en el navegador.
 * @param {string} name - Nombre de la cookie.
 * @param {string} value - Valor a guardar.
 * @param {number} days - Días de validez.
 */
function setCookie(name, value, days = 7) {
    const d = new Date();
    d.setTime(d.getTime() + (days * 24 * 60 * 60 * 1000));
    const expires = "expires=" + d.toUTCString();
    // Usa SameSite=Strict por seguridad
    document.cookie = name + "=" + value + ";" + expires + ";path=/;SameSite=Strict";
}

/**
 * Obtiene el valor de una cookie por su nombre.
 * @param {string} name 
 * @returns {string|null}
 */
function getCookie(name) {
    const nameEQ = name + "=";
    const ca = document.cookie.split(';');
    for (let i = 0; i < ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) === ' ') c = c.substring(1, c.length);
        if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
    }
    return null;
}

/**
 * Elimina una cookie inmediatamente.
 * @param {string} name 
 */
function deleteCookie(name) {
    document.cookie = name + "=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT; SameSite=Strict";
    document.cookie = name + "=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;"; // Fallback
}

/** --- VALIDACIONES ESTRICTAS --- */

/**
 * Valida un email con regex estricto que no permite nada después del TLD.
 * @param {string} email 
 */
function validateStrictEmail(email) {
    // Regex que valida formato estándar y asegura que termine en un TLD válido de 2-6 letras
    // Ejemplo: permite .com, .com.co, .edu.co pero NO .com123 o .com-
    const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}(\.[a-zA-Z]{2,6})?$/;
    return regex.test(email);
}

/**
 * Valida que el texto contenga solo letras y espacios.
 * @param {string} text 
 */
function validateOnlyLetters(text) {
    return /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(text);
}

/**
 * Valida que el texto contenga solo números.
 * @param {string} text 
 */
function validateOnlyNumbers(text) {
    return /^[0-9]+$/.test(text);
}

/** --- UTILIDADES DE URL Y FORMATO --- */

/**
 * Extrae parámetros de la URL (ej: ?id=123).
 * @param {string} param - Nombre del parámetro.
 * @returns {string|null}
 */
function getQueryParam(param) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(param);
}

/**
 * Formatea una fecha ISO a un formato legible por humanos en español.
 * @param {string} dateString 
 * @returns {string}
 */
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}
/**
 * Abre un modal por su ID.
 * @param {string} modalId 
 */
function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'block';
}

/**
 * Cierra un modal por su ID.
 * @param {string} modalId 
 */
function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'none';
}

// Cerrar modales al hacer clic fuera del contenido
window.onclick = function (event) {
    if (event.target.classList.contains('modal')) {
        event.target.style.display = 'none';
    }
}

/**
 * Inicia un reloj en tiempo real para un elemento específico.
 * @param {string} elementId 
 */
function startLiveClock(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;

    const update = () => {
        const now = new Date();
        el.textContent = now.toLocaleString('es-ES', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    update();
    setInterval(update, 60000);
}

/**
 * Limpia todas las notificaciones Toast visibles.
 */
function clearMessages() {
    const container = document.getElementById('toast-container');
    if (container) {
        container.innerHTML = '';
    }
}

/**
 * Genera las iniciales de un nombre (ej: "Real Madrid" -> "RM").
 * @param {string} name - El nombre completo o del equipo.
 * @returns {string} - Las iniciales (máximo 2 caracteres).
 */
function getInitials(name) {
    if (!name) return '?';
    return name
        .split(' ')
        .map(n => n[0])
        .join('')
        .substring(0, 2)
        .toUpperCase();
}

/**
 * Normaliza los roles para manejar transiciones de inglés a español (team -> equipo).
 * Centraliza la lógica de compatibilidad para todo el frontend.
 * @param {string} role - El rol a normalizar.
 * @returns {string} - El rol en español estándar.
 */
function normalizeRole(role) {
    if (!role) return 'guest';
    const map = {
        'team': 'equipo',
        'player': 'jugador',
        'referee': 'referi',
        'operator': 'organizer' // Mapeo adicional por si acaso
    };
    const r = role.toLowerCase().trim();
    return map[r] || r;
}

/**
 * Muestra una confirmación premium antes de una acción crítica.
 * Reemplaza al window.confirm estándar por un modal con diseño FutZone.
 * @param {string} message - El mensaje de advertencia.
 * @returns {Promise<boolean>} - Promesa que resuelve a verdadero si el usuario confirma.
 */
function confirmAction(message) {
    return new Promise((resolve) => {
        // 1. Crear el overlay del modal
        const overlay = document.createElement('div');
        overlay.id = 'premium-confirm-overlay';
        overlay.className = 'premium-modal-overlay';

        // 2. Crear el contenido del modal
        overlay.innerHTML = `
            <div class="premium-confirm-card">
                <div class="premium-confirm-body">
                    <p class="premium-confirm-message">${message}</p>
                </div>
                <div class="premium-confirm-footer">
                    <button id="confirm-btn-yes" class="premium-btn btn-confirm">Aceptar</button>
                    <button id="confirm-btn-no" class="premium-btn btn-cancel">Cancelar</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        // 3. Focalizar el botón de aceptar por accesibilidad
        setTimeout(() => {
            overlay.classList.add('active');
            const yesBtn = document.getElementById('confirm-btn-yes');
            if (yesBtn) yesBtn.focus();
        }, 10);

        // 4. Manejar eventos
        const cleanup = (result) => {
            overlay.classList.remove('active');
            setTimeout(() => {
                overlay.remove();
                resolve(result);
            }, 300);
        };

        document.getElementById('confirm-btn-yes').onclick = () => cleanup(true);
        document.getElementById('confirm-btn-no').onclick = () => cleanup(false);

        // Cerrar al presionar Escape o clic fuera
        overlay.onclick = (e) => {
            if (e.target === overlay) cleanup(false);
        };

        const keyHandler = (e) => {
            if (e.key === 'Escape') {
                cleanup(false);
                window.removeEventListener('keydown', keyHandler);
            }
        };
        window.addEventListener('keydown', keyHandler);
    });
}
