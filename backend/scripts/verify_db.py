"""Verifica el estado de la base de datos tras el reset."""
import logging
logging.disable(logging.CRITICAL)

import sys
import os
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import text
from app.db.session import engine

TABLES = [
    'usuarios', 'equipos', 'torneos', 'jugadores',
    'arbitros', 'partidos', 'notificaciones', 'aplicaciones_jugador', 'goles'
]

print("\n=== ESTADO DE LA BASE DE DATOS ===")
with engine.connect() as conn:
    for t in TABLES:
        try:
            n = conn.execute(text(f'SELECT COUNT(*) FROM `{t}`')).scalar()
            mark = "[OK]" if (t != 'usuarios' and n == 0) or t == 'usuarios' else "[!]"
            print(f"  {mark}  {t:<28} {n} fila(s)")
        except Exception as e:
            print(f"  [--] {t:<28} tabla no existe")

    print()
    admin = conn.execute(
        text("SELECT id, email, nombre_completo, rol FROM usuarios WHERE rol = 'admin'")
    ).fetchone()

    if admin:
        print(f"  Admin conservado:")
        print(f"     ID:     {admin[0]}")
        print(f"     Email:  {admin[1]}")
        print(f"     Nombre: {admin[2]}")
    else:
        print("  [!] NO HAY USUARIO ADMIN en la base de datos!")

print("==================================\n")

