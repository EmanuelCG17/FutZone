/**
 * ====================================================================
 * FUTZONE — Módulo de UI para Contraseñas (password-ui.js)
 * Versión: 2.0
 * ====================================================================
 * RESPONSABILIDAD: Control del DOM para la experiencia de validación.
 * Depende de: password-validator.js (window.PasswordValidator)
 * ====================================================================
 */

'use strict';

(function () {

    // ─── Constantes ─────────────────────────────────────────────────────────

    /** Colores del strength meter por nivel (0–4) */
    const STRENGTH_COLORS = [
        '#ff3b5c', // 0 — Muy débil
        '#ff7a1a', // 1 — Débil
        '#ffb300', // 2 — Aceptable
        '#00d2ff', // 3 — Fuerte
        '#00e676', // 4 — Excelente
    ];

    /** Porcentaje de relleno de la barra por nivel */
    const STRENGTH_WIDTHS = ['20%', '40%', '60%', '80%', '100%'];

    // ─── Estado interno ──────────────────────────────────────────────────────
    let _initialized = false;

    // Referencia a los elementos del formulario
    const $ = id => document.getElementById(id);

    // ─── Renderizar el bloque de seguridad completo ──────────────────────────

    /**
     * Inyecta en el DOM el bloque de requisitos de contraseña + checklist + strength meter.
     * Se coloca inmediatamente después del wrapper del campo contraseña.
     * @param {HTMLElement} passwordWrapper — Elemento padre del input de contraseña
     */
    function _injectPasswordSecurityBlock(passwordWrapper) {
        const items = window.PasswordValidator.checklistItems;

        const block = document.createElement('div');
        block.className = 'pw-security-block';
        block.setAttribute('role', 'region');
        block.setAttribute('aria-label', 'Requisitos de contraseña');

        // ── Encabezado de seguridad ──────────────────────────────────────────
        block.innerHTML = `
            <div class="pw-security-header">
                <span class="pw-security-icon" aria-hidden="true">🔐</span>
                <div>
                    <p class="pw-security-title">Requisitos de seguridad</p>
                    <p class="pw-security-subtitle">Tu contraseña debe cumplir todos los requisitos para proteger tu cuenta.</p>
                </div>
            </div>

            <!-- Barra de fuerza -->
            <div class="pw-strength-container" aria-live="polite">
                <div class="pw-strength-track">
                    <div class="pw-strength-fill" id="pwStrengthFill"></div>
                </div>
                <span class="pw-strength-label" id="pwStrengthLabel"></span>
            </div>

            <!-- Checklist de requisitos -->
            <ul class="pw-checklist" id="pwChecklist" role="list">
                ${items.map(item => `
                    <li class="pw-check-item pw-inactive" id="pwCheck_${item.key}" role="listitem">
                        <span class="pw-check-icon" aria-hidden="true">○</span>
                        <span class="pw-check-label">${item.label}</span>
                    </li>
                `).join('')}
            </ul>
        `;

        // Insertar después del wrapper del campo de contraseña
        passwordWrapper.after(block);
    }

    /**
     * Inyecta el mensaje de coincidencia de contraseña confirmada.
     * @param {HTMLElement} confirmWrapper — Wrapper del campo confirmar contraseña
     */
    function _injectConfirmMessage(confirmWrapper) {
        const msg = document.createElement('p');
        msg.className = 'pw-confirm-message';
        msg.id = 'pwConfirmMessage';
        msg.setAttribute('aria-live', 'polite');
        msg.setAttribute('role', 'status');
        confirmWrapper.after(msg);
    }

    // ─── Actualizar UI en tiempo real ────────────────────────────────────────

    /**
     * Actualiza cada ítem del checklist según el resultado de validación.
     * @param {Object} checks — Mapa de checks de validatePassword()
     */
    function _updateChecklist(checks) {
        const items = window.PasswordValidator.checklistItems;
        items.forEach(({ key }) => {
            const el = $(`pwCheck_${key}`);
            if (!el) return;
            const passed = checks[key];
            const icon = el.querySelector('.pw-check-icon');

            el.classList.remove('pw-valid', 'pw-invalid', 'pw-inactive');
            if (passed) {
                el.classList.add('pw-valid');
                icon.textContent = '✓';
                el.setAttribute('aria-label', el.querySelector('.pw-check-label').textContent + ' — cumplido');
            } else {
                el.classList.add('pw-invalid');
                icon.textContent = '✕';
                el.setAttribute('aria-label', el.querySelector('.pw-check-label').textContent + ' — pendiente');
            }
        });
    }

    /**
     * Actualiza la barra de fuerza de contraseña.
     * @param {number} strength — Nivel 0–4 (-1 para vacío)
     * @param {string} label — Etiqueta del nivel
     */
    function _updateStrengthMeter(strength, label) {
        const fill = $('pwStrengthFill');
        const labelEl = $('pwStrengthLabel');
        if (!fill || !labelEl) return;

        if (strength < 0) {
            fill.style.width = '0%';
            fill.style.backgroundColor = 'transparent';
            labelEl.textContent = '';
            labelEl.style.color = '';
            return;
        }

        fill.style.width = STRENGTH_WIDTHS[strength];
        fill.style.backgroundColor = STRENGTH_COLORS[strength];
        labelEl.textContent = label;
        labelEl.style.color = STRENGTH_COLORS[strength];
    }

    /**
     * Actualiza el mensaje de coincidencia de contraseña.
     * @param {string} password — Contraseña principal
     * @param {string} confirm — Contraseña confirmada
     * @returns {boolean} true si coinciden (o confirm está vacío)
     */
    function _updateConfirmMatch(password, confirm) {
        const msgEl = $('pwConfirmMessage');
        if (!msgEl) return true;

        if (!confirm) {
            msgEl.textContent = '';
            msgEl.className = 'pw-confirm-message';
            return true; // No bloquear si está vacío
        }

        if (password === confirm) {
            msgEl.textContent = '✓ Las contraseñas coinciden';
            msgEl.className = 'pw-confirm-message pw-confirm-match';
            return true;
        } else {
            msgEl.textContent = '✕ Las contraseñas no coinciden';
            msgEl.className = 'pw-confirm-message pw-confirm-mismatch';
            return false;
        }
    }

    /**
     * Habilita o deshabilita el botón de submit.
     * @param {HTMLButtonElement} btn — Botón de envío
     * @param {boolean} canSubmit — Estado deseado
     */
    function _updateSubmitButton(btn, canSubmit) {
        if (!btn) return;
        btn.disabled = !canSubmit;
        btn.setAttribute('aria-disabled', String(!canSubmit));
        if (canSubmit) {
            btn.classList.remove('btn-disabled');
        } else {
            btn.classList.add('btn-disabled');
        }
    }

    // ─── Toggle show/hide contraseña ─────────────────────────────────────────

    /**
     * Añade un botón toggle (ojo) dentro del wrapper de un campo contraseña.
     * @param {HTMLInputElement} input — Campo de contraseña
     * @param {HTMLElement} wrapper — Elemento padre que contiene el input
     */
    function _addToggleButton(input, wrapper) {
        wrapper.style.position = 'relative';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pw-toggle';
        btn.setAttribute('aria-label', 'Mostrar u ocultar contraseña');
        btn.setAttribute('title', 'Mostrar/Ocultar contraseña');
        btn.innerHTML = `<i class="fas fa-eye" aria-hidden="true"></i>`;

        btn.addEventListener('click', () => {
            const isHidden = input.type === 'password';
            input.type = isHidden ? 'text' : 'password';
            const icon = btn.querySelector('i');
            icon.className = isHidden ? 'fas fa-eye-slash' : 'fas fa-eye';
            btn.setAttribute('aria-label', isHidden ? 'Ocultar contraseña' : 'Mostrar contraseña');
        });

        wrapper.appendChild(btn);
    }

    // ─── Inicialización principal ─────────────────────────────────────────────

    /**
     * Inicializa el sistema completo de validación de contraseñas en el formulario.
     * Debe llamarse en DOMContentLoaded.
     *
     * Elementos requeridos en el HTML:
     *   - #password  — Input de contraseña principal
     *   - #confirmPassword — Input de confirmación
     *   - #name, #email, #role — Campos de contexto del usuario
     *   - #registerForm — Formulario completo
     *   - #submitBtn — Botón de envío
     *
     * Elementos esperados con wrappers .input-group (para el toggle):
     *   - .pw-password-wrapper — Wrapper del campo contraseña
     *   - .pw-confirm-wrapper  — Wrapper del campo confirmación
     */
    function initPasswordUI() {
        if (_initialized) return;

        const passwordInput = $('password');
        const confirmInput = $('confirmPassword');
        const nameInput = $('name');
        const emailInput = $('email');
        const roleSelect = $('role');
        const submitBtn = $('submitBtn');

        if (!passwordInput || !confirmInput) {
            console.warn('[PasswordUI] Campos de contraseña no encontrados. UI omitida.');
            return;
        }

        // Encontrar los wrappers de los inputs
        const passwordWrapper = passwordInput.closest('.pw-password-wrapper') ||
            passwordInput.parentElement;
        const confirmWrapper = confirmInput.closest('.pw-confirm-wrapper') ||
            confirmInput.parentElement;

        // Inyectar botones toggle
        _addToggleButton(passwordInput, passwordWrapper);
        _addToggleButton(confirmInput, confirmWrapper);

        // Inyectar bloque de seguridad (checklist + strength meter)
        _injectPasswordSecurityBlock(passwordWrapper);

        // Inyectar mensaje de confirmación
        _injectConfirmMessage(confirmWrapper);

        // Estado inicial: botón deshabilitado
        _updateSubmitButton(submitBtn, false);

        // ── Función maestra de actualización ──────────────────────────────
        function runValidation() {
            // Recoger contexto del usuario en tiempo real
            const context = {
                name: nameInput ? nameInput.value : '',
                email: emailInput ? emailInput.value : '',
                role: roleSelect ? roleSelect.value : '',
            };

            const result = window.PasswordValidator.validate(passwordInput.value, context);

            // Actualizar checklist y strength meter
            _updateChecklist(result.checks);
            _updateStrengthMeter(result.strength, result.strengthLabel);

            // Verificar campo de confirmación
            const confirmMatch = _updateConfirmMatch(
                passwordInput.value,
                confirmInput.value
            );

            // --- NUEVAS VALIDACIONES DE NOMBRE Y EMAIL ---
            const isNameValid = nameInput ? validateOnlyLetters(nameInput.value.trim()) : true;
            const isEmailValid = emailInput ? validateStrictEmail(emailInput.value.trim()) : true;

            // Habilitar submit solo si TODO está en orden
            const confirmFilled = confirmInput.value.length > 0;
            _updateSubmitButton(submitBtn, result.valid && confirmMatch && confirmFilled && isNameValid && isEmailValid);
        }

        // ── Listeners ─────────────────────────────────────────────────────
        passwordInput.addEventListener('input', runValidation);
        confirmInput.addEventListener('input', runValidation);

        // Re-validar si cambian los datos del usuario (afecta el check "no personal data")
        [nameInput, emailInput, roleSelect].forEach(el => {
            if (el) el.addEventListener('input', runValidation);
        });

        _initialized = true;
        console.info('[PasswordUI] Sistema de validación de contraseñas inicializado.');
    }

    // ─── API Pública ────────────────────────────────────────────────────────

    window.PasswordUI = { init: initPasswordUI };

})();
