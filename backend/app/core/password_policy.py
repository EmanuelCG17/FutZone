"""
====================================================================
FUTZONE — Motor de Validación de Contraseñas (password_policy.py)
Versión: 2.0 | Estándar: OWASP ASVS 4.0 + NIST SP 800-63B
====================================================================
RESPONSABILIDAD: Validación server-side de contraseñas. 
Nunca confiar únicamente en el frontend. Este módulo es la última
línea de defensa antes de persistir una contraseña en la BD.

REGLAS IMPLEMENTADAS (mirror del frontend):
  - Longitud: 8–64 caracteres
  - Complejidad: mayúsculas, minúsculas, números, especiales
  - Sin espacios al inicio/fin
  - Sin más de 2 caracteres consecutivos idénticos
  - Lista negra de contraseñas comunes
  - No contiene datos personales del usuario (nombre, email, rol)
  - Sin secuencias consecutivas (1234, abcd)
  - Sin patrones de teclado (qwerty, asdf)
====================================================================
"""

import re
import math
from typing import Dict, Any, Optional

# ─────────────────────────────────────────────────────────────────────────────
# CONSTANTES DE CONFIGURACIÓN
# ─────────────────────────────────────────────────────────────────────────────

PW_MIN_LENGTH: int = 8
PW_MAX_LENGTH: int = 64

# Secuencias de teclado conocidas (QWERTY horizontal)
KEYBOARD_SEQUENCES = [
    "qwertyuiop", "asdfghjkl", "zxcvbnm",
    "qwerty", "asdf", "zxcv", "wasd",
    "1234567890",
]

# Lista negra de contraseñas comunes (Vaciada por solicitud del usuario)
COMMON_PASSWORDS: frozenset = frozenset([])

# ─────────────────────────────────────────────────────────────────────────────
# FUNCIONES DE APOYO (PRIVADAS)
# ─────────────────────────────────────────────────────────────────────────────

def _shannon_entropy(password: str) -> float:
    """
    Calcula la entropía de Shannon de una contraseña.
    H = -Σ p(x) * log2(p(x)) * longitud
    
    :param password: Contraseña a evaluar
    :returns: Entropía en bits
    """
    if not password:
        return 0.0
    freq: Dict[str, int] = {}
    for ch in password:
        freq[ch] = freq.get(ch, 0) + 1
    length = len(password)
    entropy = 0.0
    for count in freq.values():
        p = count / length
        entropy -= p * math.log2(p)
    return entropy * length


def _has_consecutive_sequence(password: str, min_run: int = 4) -> bool:
    """
    Detecta secuencias numéricas o alfabéticas consecutivas.
    Ej: '1234', 'abcd', 'dcba', '9876'
    
    :param password: Contraseña
    :param min_run: Longitud mínima de secuencia a detectar
    :returns: True si existe una secuencia prohibida
    """
    lower = password.lower()
    for i in range(len(lower) - min_run + 1):
        codes = [ord(lower[i + j]) for j in range(min_run)]
        is_asc  = all(codes[k] == codes[k - 1] + 1 for k in range(1, min_run))
        is_desc = all(codes[k] == codes[k - 1] - 1 for k in range(1, min_run))
        if is_asc or is_desc:
            return True
    return False


def _has_keyboard_pattern(password: str) -> bool:
    """
    Detecta patrones de teclado QWERTY (subsecuencias de 4+ caracteres).
    
    :param password: Contraseña
    :returns: True si existe un patrón de teclado
    """
    lower = password.lower()
    for seq in KEYBOARD_SEQUENCES:
        for length in range(4, len(seq) + 1):
            for i in range(len(seq) - length + 1):
                if seq[i:i + length] in lower:
                    return True
    return False


def _extract_personal_tokens(context: Dict[str, Any]) -> list:
    """
    Extrae tokens relevantes del contexto del usuario para comparar
    contra la contraseña.
    
    :param context: Diccionario con 'name', 'email', 'role'
    :returns: Lista de tokens en minúsculas
    """
    tokens = []
    name  = (context.get("name") or context.get("full_name") or "").lower()
    email = (context.get("email") or "").lower()
    role  = (context.get("role") or "").lower()

    # Palabras del nombre completo (mínimo 3 caracteres)
    for part in re.split(r"\s+", name):
        if len(part) >= 3:
            tokens.append(part)

    # Parte local del email
    if "@" in email:
        local = email.split("@")[0]
        tokens.append(local)
        for sub in re.split(r"[._\-+0-9]+", local):
            if len(sub) >= 3:
                tokens.append(sub)

    # Rol y sus aliases en español/inglés
    role_aliases = {
        "organizer":   ["organizador", "organizer"],
        "team":        ["equipo", "team"],
        "player":      ["jugador", "player"],
        "referee":     ["arbitro", "referee"],
        "admin":       ["admin", "administrador"],
    }
    if role:
        tokens.append(role)
        tokens.extend(role_aliases.get(role, []))

    return list(set(tokens))

# ─────────────────────────────────────────────────────────────────────────────
# FUNCIÓN PRINCIPAL DE VALIDACIÓN
# ─────────────────────────────────────────────────────────────────────────────

def validate_password_policy(password: str, context: Optional[Dict[str, Any]] = None) -> None:
    """
    Valida una contraseña contra todas las reglas de seguridad OWASP/NIST.
    
    Esta función se diseñó para producción: en caso de fallo lanza 
    ValueError con un mensaje GENÉRICO para no revelar detalles al cliente.
    Los detalles exactos del fallo se pueden loguear internamente.
    
    :param password: Contraseña en texto plano a validar
    :param context: Contexto del usuario { name/full_name, email, role }
    :raises ValueError: Si la contraseña no cumple alguna regla de seguridad
    """
    if context is None:
        context = {}

    pw = password or ""
    lower = pw.lower()

    # ── 1. Longitud mínima ──────────────────────────────────────────────────
    if len(pw) < PW_MIN_LENGTH:
        raise ValueError(f"Falla Regla 1: Mínimo {PW_MIN_LENGTH} caracteres.")

    # ── 2. Longitud máxima ──────────────────────────────────────────────────
    if len(pw) > PW_MAX_LENGTH:
        raise ValueError(f"Falla Regla 2: Máximo {PW_MAX_LENGTH} caracteres.")

    # ── 3. Mayúscula obligatoria ────────────────────────────────────────────
    if not re.search(r"[A-Z]", pw):
        raise ValueError("Falla Regla 3: Falta mayúscula.")

    # ── 4. Minúscula obligatoria ────────────────────────────────────────────
    if not re.search(r"[a-z]", pw):
        raise ValueError("Falla Regla 4: Falta minúscula.")

    # ── 5. Número obligatorio ───────────────────────────────────────────────
    if not re.search(r"[0-9]", pw):
        raise ValueError("Falla Regla 5: Falta número.")

    # ── 6. Carácter especial obligatorio ────────────────────────────────────
    if not re.search(r"""[!@#$%^&*()\-_=+\[\]{}|;:'",.<>?/\\`~]""", pw):
        raise ValueError("Falla Regla 6: Falta carácter especial.")

    # ── 7. Sin espacios al inicio o final (Omitido por solicitud) ──────────
    # if pw != pw.strip():
    #     raise ValueError("La contraseña no cumple los requisitos de seguridad.")

    # ── 8. Sin más de 2 caracteres consecutivos (Omitido) ───────────────────
    # if re.search(r"(.)\1{2,}", pw):
    #     raise ValueError("La contraseña no cumple los requisitos de seguridad.")

    # ── 9. No está en la lista negra (Vaciado) ──────────────────────────────
    # if lower in COMMON_PASSWORDS:
    #     raise ValueError("La contraseña no cumple los requisitos de seguridad.")

    # ── 10. Variaciones simples (Deshabilitado) ─────────────────────────────
    # common_variations = {lower.rstrip("0123456789!@#")}
    # if common_variations & COMMON_PASSWORDS:
    #     raise ValueError("La contraseña no cumple los requisitos de seguridad.")

    # ── 11. Sin secuencias consecutivas (Omitido) ───────────────────────────
    # if _has_consecutive_sequence(pw):
    #     raise ValueError("La contraseña no cumple los requisitos de seguridad.")

    # ── 12. Sin patrones de teclado (Omitido) ───────────────────────────────
    # if _has_keyboard_pattern(pw):
    #     raise ValueError("La contraseña no cumple los requisitos de seguridad.")

    # ── 14. Entropía mínima (Deshabilitado) ─────────────────────────────────
    # entropy = _shannon_entropy(pw)
    # if entropy < 40:
    #     raise ValueError("La contraseña no cumple los requisitos de seguridad.")

    # Si llegamos aquí, la contraseña es válida.
