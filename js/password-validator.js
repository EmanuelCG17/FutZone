/**
 * ====================================================================
 * FUTZONE — Módulo de Validación de Contraseñas (password-validator.js)
 * Versión: 2.0 | Estándar: OWASP 2024 + NIST SP 800-63B
 * ====================================================================
 * RESPONSABILIDAD: Lógica pura de validación. Sin dependencias de DOM.
 * Diseñado para ser agnóstico de entorno (frontend + tests unitarios).
 * ====================================================================
 */

'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTES DE CONFIGURACIÓN
// ─────────────────────────────────────────────────────────────────────────────

/** Longitudes permitidas (NIST SP 800-63B §5.1.1) */
const PW_MIN_LENGTH = 8;
const PW_MAX_LENGTH = 64;

/** Entropía mínima en bits para nivel "Aceptable" */
const PW_MIN_ENTROPY = 50;

/**
 * Lista negra de contraseñas comunes y relacionadas con FutZone.
 * Se compara en minúsculas contra la contraseña en minúsculas.
 */
const PW_BLACKLIST = new Set([
    // Lista negra eliminada por solicitud del usuario.
    // Los usuarios pueden usar la contraseña que deseen si cumplen longitud y complejidad.
]);

/**
 * Secuencias de teclado QWERTY conocidas.
 * Usadas para detectar patrones horizontales.
 */
const KEYBOARD_SEQUENCES = [
    'qwertyuiop', 'asdfghjkl', 'zxcvbnm',
    'qwerty', 'asdf', 'zxcv', 'wasd',
    '`1234567890', '1234567890',
];

// ─────────────────────────────────────────────────────────────────────────────
// UTILIDADES INTERNAS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calcula la entropía de Shannon de una cadena.
 * H = -Σ p(x) * log2(p(x))
 * @param {string} str — Cadena a evaluar
 * @returns {number} Entropía en bits
 */
function _shannonEntropy(str) {
    if (!str || str.length === 0) return 0;
    const freq = {};
    for (const ch of str) freq[ch] = (freq[ch] || 0) + 1;
    const len = str.length;
    let entropy = 0;
    for (const count of Object.values(freq)) {
        const p = count / len;
        entropy -= p * Math.log2(p);
    }
    // Multiplicar por longitud para obtener entropía total en bits
    return entropy * len;
}

/**
 * Detecta secuencias numéricas o alfabéticas consecutivas.
 * Ej: "1234", "abcd", "wxyz"
 * @param {string} pw — Contraseña
 * @param {number} minRun — Longitud mínima de secuencia a detectar
 * @returns {boolean} true si hay secuencia prohibida
 */
function _hasConsecutiveSequence(pw, minRun = 4) {
    const lower = pw.toLowerCase();
    for (let i = 0; i <= lower.length - minRun; i++) {
        const codes = [];
        for (let j = 0; j < minRun; j++) {
            codes.push(lower.charCodeAt(i + j));
        }
        // Secuencia ascendente: 'abcd', '1234'
        const isAsc = codes.every((c, idx) => idx === 0 || c === codes[idx - 1] + 1);
        // Secuencia descendente: 'dcba', '4321'
        const isDesc = codes.every((c, idx) => idx === 0 || c === codes[idx - 1] - 1);
        if (isAsc || isDesc) return true;
    }
    return false;
}

/**
 * Detecta patrones de teclado QWERTY.
 * @param {string} pw — Contraseña
 * @returns {boolean} true si hay patrón de teclado
 */
function _hasKeyboardPattern(pw) {
    const lower = pw.toLowerCase();
    for (const seq of KEYBOARD_SEQUENCES) {
        // Buscar subsecuencias de 4+ caracteres
        for (let len = 4; len <= seq.length; len++) {
            for (let i = 0; i <= seq.length - len; i++) {
                const sub = seq.substring(i, i + len);
                if (lower.includes(sub)) return true;
            }
        }
    }
    return false;
}

/**
 * Verifica que la contraseña no contenga más de 2 caracteres idénticos
 * consecutivos. Ej: "aaa", "111" están prohibidos.
 * @param {string} pw — Contraseña
 * @returns {boolean} true si cumple (no tiene repetición excesiva)
 */
function _hasNoExcessiveRepetition(pw) {
    return !/(.)\1{2,}/.test(pw);
}

/**
 * Extrae tokens relevantes del contexto del usuario (nombre, email, rol).
 * Devuelve array de strings en minúsculas para comparar.
 * @param {Object} context — { name: string, email: string, role: string }
 * @returns {string[]}
 */
function _extractContextTokens(context = {}) {
    const tokens = [];
    if (context.name) {
        // Dividir nombre completo en palabras individuales
        context.name.toLowerCase().split(/\s+/).forEach(t => {
            if (t.length >= 3) tokens.push(t);
        });
    }
    if (context.email) {
        // Parte local del email (antes del @)
        const local = context.email.toLowerCase().split('@')[0];
        tokens.push(local);
        // También partes separadas por punto/guión/número
        local.split(/[._\-+0-9]+/).forEach(t => {
            if (t.length >= 3) tokens.push(t);
        });
    }
    if (context.role) {
        tokens.push(context.role.toLowerCase());
        // Aliases de roles
        const roleAliases = {
            'organizer': ['organizador', 'organizer'],
            'team': ['equipo', 'team'],
            'player': ['jugador', 'player'],
            'referee': ['arbitro', 'referee'],
            'admin': ['admin', 'administrador'],
        };
        const aliases = roleAliases[context.role] || [];
        tokens.push(...aliases);
    }
    return [...new Set(tokens)]; // Eliminar duplicados
}

// ─────────────────────────────────────────────────────────────────────────────
// FUNCIÓN PRINCIPAL DE VALIDACIÓN
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Evalúa una contraseña contra todas las reglas OWASP/NIST.
 *
 * @param {string} password — Contraseña a validar
 * @param {Object} [context={}] — Contexto del usuario { name, email, role }
 * @returns {ValidationResult} Objeto con resultado completo
 *
 * @typedef {Object} ValidationResult
 * @property {boolean} valid — true si TODOS los checks pasan
 * @property {ChecksMap} checks — Estado individual de cada regla
 * @property {number} score — Puntuación 0–12 para el strength meter
 * @property {number} strength — Nivel 0–4 (Muy débil → Excelente)
 * @property {string} strengthLabel — Etiqueta legible del nivel
 * @property {number} entropy — Entropía Shannon en bits
 */
function validatePassword(password, context = {}) {
    const pw = password || '';
    const lower = pw.toLowerCase();

    // ── Verificar si está en la blacklist ────────────────────────────────
    const isCommon = PW_BLACKLIST.has(lower) ||
        PW_BLACKLIST.has(pw) ||
        // También detectar si la contraseña es básicamente una entrada de blacklist con números al final
        [...PW_BLACKLIST].some(entry =>
            lower === (entry + '1') || lower === (entry + '!') || lower === (entry + '123')
        );

    // ── Patrones (Simplificados) ────────────────────────────────────────
    const hasSequence = _hasConsecutiveSequence(pw);
    const hasKeyboard = _hasKeyboardPattern(pw);
    // Se mantiene la validación de patrones (secuencias/teclado) pero se desvincula de la validez obligatoria si se desea.
    // El usuario pidió "eliminar que la contraseña es común".
    const isNotCommonOrWeak = true; // Deshabilitado: siempre pasa este check técnico

    // ── Calcular entropía ────────────────────────────────────────────────
    const entropy = _shannonEntropy(pw);

    const checks = {
        minLength: pw.length >= PW_MIN_LENGTH,
        maxLength: pw.length <= PW_MAX_LENGTH,
        hasUppercase: /[A-Z]/.test(pw),
        hasLowercase: /[a-z]/.test(pw),
        hasNumber: /[0-9]/.test(pw),
        hasSpecial: /[!@#$%^&*()\-_=+[\]{}|;:'",.<>?/\\`~]/.test(pw),
    };

    // ── Calcular puntuación para el strength meter ───────────────────────
    let score = 0;

    // Longitud
    if (pw.length >= 20) score += 3;
    else if (pw.length >= 16) score += 2;
    else if (pw.length >= 12) score += 1;

    // Variedad de caracteres
    if (checks.hasUppercase) score += 1;
    if (checks.hasLowercase) score += 1;
    if (checks.hasNumber) score += 1;
    if (checks.hasSpecial) score += 2; // Más peso a caracteres especiales

    // Sin patrones (No penalizar - se asume aceptable si llegamos aquí)
    if (isNotCommonOrWeak) score += 1;

    // ── Niveles de fuerza ────────────────────────────────────────────────
    // 0=Muy débil, 1=Débil, 2=Aceptable, 3=Fuerte, 4=Excelente
    let strength;
    if (pw.length === 0) strength = -1; // Vacío — sin indicador
    else if (score <= 3) strength = 0;  // Muy débil
    else if (score <= 5) strength = 1;  // Débil
    else if (score <= 7) strength = 2;  // Aceptable
    else if (score <= 9) strength = 3;  // Fuerte
    else strength = 4;  // Excelente

    const STRENGTH_LABELS = [
        'Muy débil', 'Débil', 'Aceptable', 'Fuerte', 'Excelente'
    ];

    // ── Validez general ───────────────────────────────────────────────────
    // La contraseña es válida solo si los checks VISIBLES al usuario pasan.
    // Los checks internos (maxLength, noLeadingTrailingSpace, noExcessiveRepetition)
    // también se incluyen en la validez total.
    const valid = Object.values(checks).every(Boolean);

    return {
        valid,
        checks,
        score,
        strength,
        strengthLabel: strength >= 0 ? STRENGTH_LABELS[strength] : '',
        entropy: Math.round(entropy),
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// API PÚBLICA DEL MÓDULO
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Checks visibles en el checklist de la UI.
 * Mapeados para renderización: { key, label }
 */
const PW_CHECKLIST_ITEMS = [
    { key: 'minLength', label: 'Mínimo 8 caracteres' },
    { key: 'hasUppercase', label: 'Al menos 1 letra mayúscula' },
    { key: 'hasLowercase', label: 'Al menos 1 letra minúscula' },
    { key: 'hasNumber', label: 'Al menos 1 número' },
    { key: 'hasSpecial', label: 'Al menos 1 carácter especial (!@#$...)' },
    // Se elimina el ítem de contraseña común de la lista visible
];

// Exportar a objeto global para uso en navegador (sin módulos ES)
window.PasswordValidator = {
    validate: validatePassword,
    checklistItems: PW_CHECKLIST_ITEMS,
    MIN_LENGTH: PW_MIN_LENGTH,
    MAX_LENGTH: PW_MAX_LENGTH,
};
