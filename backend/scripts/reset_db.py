"""
====================================================================
FUTZONE — Script de Limpieza de Base de Datos
====================================================================
Propósito: Vaciar TODAS las tablas de la BD excepto el usuario admin.
Uso: python scripts/reset_db.py (desde la carpeta backend/)
====================================================================
"""

import sys
import os

# Asegurar que el path de la app está disponible
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import text
from app.db.session import engine

def reset_database():
    print("=" * 60)
    print("  FUTZONE — Limpieza de Base de Datos")
    print("=" * 60)

    with engine.connect() as conn:

        # Deshabilitar verificación de FK temporalmente para poder borrar en cualquier orden
        conn.execute(text("SET FOREIGN_KEY_CHECKS = 0;"))
        print("✓ FK checks deshabilitados")

        # ── Buscar el admin ──────────────────────────────────────────
        result = conn.execute(
            text("SELECT id, email, nombre_completo FROM usuarios WHERE rol = 'admin' LIMIT 1;")
        )
        admin = result.fetchone()

        if not admin:
            print("\n⚠️  ERROR: No se encontró ningún usuario con rol 'admin'.")
            print("   La base de datos NO fue modificada.")
            conn.execute(text("SET FOREIGN_KEY_CHECKS = 1;"))
            return

        admin_id = admin[0]
        print(f"\n✓ Admin encontrado: [{admin[0]}] {admin[2]} <{admin[1]}>")
        print(f"  → Este usuario se conservará.\n")

        # ── Orden de borrado (respeta dependencias de FK) ────────────
        # Las tablas con más dependencias se borran primero.
        TABLES_TO_CLEAR = [
            # Nivel 1: Hijos de hijos
            ("goles",                "Goles"),
            ("match_players",        "Jugadores por partido (match_players)"),
            ("tarjetas",             "Tarjetas"),
            # Nivel 2: Hijos directos de partidos/torneos/equipos
            ("partidos",             "Partidos"),
            ("team_tournaments",     "Equipos en Torneos"),
            ("aplicaciones_jugador", "Aplicaciones de Jugador"),
            # Nivel 3: Entidades principales
            ("torneos",              "Torneos"),
            ("jugadores",            "Jugadores"),
            ("arbitros",             "Árbitros"),
            ("equipos",              "Equipos"),
            # Nivel 4: Notificaciones
            ("notificaciones",       "Notificaciones"),
            # Nivel 5: Usuarios no-admin
            ("usuarios",             "Usuarios (no-admin)"),
        ]

        errors = []

        for table_name, display_name in TABLES_TO_CLEAR:
            try:
                if table_name == "usuarios":
                    # Caso especial: borrar TODOS los usuarios excepto el admin
                    r = conn.execute(
                        text(f"DELETE FROM usuarios WHERE rol != 'admin';")
                    )
                    count = r.rowcount
                else:
                    r = conn.execute(text(f"DELETE FROM `{table_name}`;"))
                    count = r.rowcount

                print(f"  🗑  {display_name:<40} → {count:>4} filas eliminadas")

            except Exception as e:
                # Puede que la tabla no exista con ese nombre exacto — continuar
                errors.append((table_name, str(e)))
                print(f"  ⚠  {display_name:<40} → tabla no encontrada o error (omitida)")

        # ── Reactivar FK checks ──────────────────────────────────────
        conn.execute(text("SET FOREIGN_KEY_CHECKS = 1;"))
        conn.commit()
        print("\n✓ FK checks reactivados")
        print("✓ Cambios confirmados (COMMIT)")

        # ── Resumen ──────────────────────────────────────────────────
        print("\n" + "=" * 60)
        print("  LIMPIEZA COMPLETADA")
        print("=" * 60)
        print(f"  ✅ Usuario admin conservado: {admin[2]} <{admin[1]}>")

        if errors:
            print(f"\n  ⚠️  Tablas no encontradas ({len(errors)}):")
            for t, e in errors:
                print(f"     - {t}: {e}")

        print("\n  La base de datos está lista para una demo limpia.")
        print("=" * 60)


if __name__ == "__main__":
    print("\n⚠️  ADVERTENCIA: Esta operación es IRREVERSIBLE.")
    print("   Se borrarán TODOS los datos excepto el usuario admin.\n")
    confirm = input("   Escriba 'CONFIRMAR' para continuar: ").strip()

    if confirm == "CONFIRMAR":
        reset_database()
    else:
        print("\n   Operación cancelada. No se realizaron cambios.")
