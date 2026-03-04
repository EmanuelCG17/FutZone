# --- IMPORTACIONES ---
from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth, users, tournaments, teams, players, referees, matches, player_applications, notifications, migration
)

# --- CONFIGURACIÓN DEL ENRUTADOR ---
# Este router actúa como el punto central que agrupa todos los sub-recursos de la API
api_router = APIRouter(redirect_slashes=False)

@api_router.get("/directo")
def test_directo():
    return {"message": "Directo works"}

# --- REGISTRO DE ENDPOINTS POR MÓDULO ---
# Autenticación (Login, Registro, etc.)
api_router.include_router(auth.router, tags=["auth"])

# Gestión de Usuarios
api_router.include_router(users.router, prefix="/users", tags=["users"])

# Gestión de Torneos
api_router.include_router(tournaments.router, prefix="/tournaments", tags=["tournaments"])

# Gestión de Equipos
api_router.include_router(teams.router, prefix="/teams", tags=["teams"])

# Gestión de Jugadores
api_router.include_router(players.router, prefix="/players", tags=["players"])

# Gestión de Árbitros
api_router.include_router(referees.router, prefix="/referees", tags=["referees"])

# Gestión de Partidos
api_router.include_router(matches.router, prefix="/matches", tags=["matches"])

# Postulaciones de Jugadores (RECLUTAMIENTO)
api_router.include_router(player_applications.router, prefix="/player-applications", tags=["player-applications"])

# Notificaciones del Sistema
api_router.include_router(notifications.router, prefix="/notifications", tags=["notifications"])

# Migration endpoint (temporary)
api_router.include_router(migration.router, prefix="/migration", tags=["migration"])
