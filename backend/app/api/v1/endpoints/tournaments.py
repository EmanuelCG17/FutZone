from typing import Any, List
from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api import deps
from app.models.tournament import Tournament
from app.schemas.tournament import Tournament as TournamentSchema, TournamentCreate, TournamentUpdate
from app.models.user import User
from app.models.match import Match
from app.models.team import Team
from app.models.goal import Goal
from app.models.player import Player
from app.schemas.match import Match as MatchSchema
from sqlalchemy import func
import random
import math


router = APIRouter(redirect_slashes=False)

@router.get("", response_model=List[TournamentSchema])
def read_tournaments(
    db: Session = Depends(deps.get_db),
    skip: int = 0,
    limit: int = 100,
    my_tournaments: bool = False,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener torneos. Si my_tournaments=true, solo devuelve los torneos creados por el usuario actual.
    """
    query = db.query(Tournament)
    
    # Filtrar por organizador si se solicita
    if my_tournaments:
        query = query.filter(Tournament.organizer_id == current_user.id)
    
    tournaments = query.offset(skip).limit(limit).all()
    return tournaments


@router.post("", response_model=TournamentSchema)
def create_tournament(
    *,
    db: Session = Depends(deps.get_db),
    tournament_in: TournamentCreate,
    current_user: User = Depends(deps.RoleChecker(["admin", "organizer"])),
) -> Any:
    """
    Crear un nuevo torneo. Solo Admin u Organizador.
    """
    tournament = Tournament(**tournament_in.dict(), organizer_id=current_user.id)
    db.add(tournament)
    db.commit()
    db.refresh(tournament)
    return tournament

@router.get("/{id}", response_model=TournamentSchema)
def read_tournament(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener un torneo por su ID.
    """
    tournament = db.query(Tournament).filter(Tournament.id == id).first()
    if not tournament:
        raise HTTPException(status_code=404, detail="Torneo no encontrado")
    return tournament

@router.get("/team/{team_id}", response_model=List[TournamentSchema])
def read_team_tournaments(
    team_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener todos los torneos donde un equipo específico está registrado.
    Soporta muchos-a-muchos vía TeamTournament.
    """
    # Intentar consultar vía TeamTournament (muchos a muchos)
    try:
        from app.models.team_tournament import TeamTournament
        tournaments = db.query(Tournament).join(TeamTournament).filter(TeamTournament.team_id == team_id).all()
        if tournaments:
            return tournaments
    except ImportError:
        pass

    # Fallback a enlace directo si aplica
    tournaments = db.query(Tournament).join(Team).filter(Team.id == team_id).all()
    return tournaments

@router.post("/{id}/generate-fixture", response_model=Any)
def generate_tournament_fixture(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.RoleChecker(["admin", "organizer"])),
) -> Any:
    """
    Generar el calendario (fixture) basado en el tipo de torneo (Liga, Eliminatoria, Mixto).
    """
    tournament = db.query(Tournament).filter(Tournament.id == id).first()
    if not tournament:
        raise HTTPException(status_code=404, detail="Torneo no encontrado")
    
    # Verificación de propiedad
    if current_user.role == "organizer" and tournament.organizer_id != current_user.id:
        raise HTTPException(status_code=403, detail="No tienes permiso para gestionar este torneo")

    # Verificar si ya existe un fixture
    existing_matches = db.query(Match).filter(Match.tournament_id == id).count()
    if existing_matches > 0:
        raise HTTPException(status_code=400, detail=f"Ya hay {existing_matches} partidos. Bórralos primero.")
        
    # Obtener equipos inscritos
    from app.models.team_tournament import TeamTournament
    team_ids = db.query(TeamTournament.team_id).filter(TeamTournament.tournament_id == id)
    teams = db.query(Team).filter(Team.id.in_(team_ids)).all()
    if len(teams) < 2:
        raise HTTPException(status_code=400, detail="Se necesitan al menos 2 equipos para generar un fixture")
    
    from app.models.referee import Referee
    referees = db.query(Referee).all()
    referee_index = 0
    count = 0

    mode = tournament.type or "League"
    
    if mode == "League":
        # ALGORITMO: Todos contra Todos (Round Robin)
        # Se asegura de que haya un número par de equipos añadiendo un "fantasma" (None)
        # si es impar. Esto es matemática estándar para calendarios deportivos.
        team_ids = [t.id for t in teams]
        if len(team_ids) % 2 != 0:
            team_ids.append(None)
            
        n = len(team_ids)
        for day in range(n - 1): # n-1 jornadas totales
            match_hour = 8 # Iniciar a las 08:00 AM
            for i in range(n // 2):
                home = team_ids[i]
                away = team_ids[n - 1 - i]
                if home is not None and away is not None:
                    if day % 2 == 1: home, away = away, home
                    match_date = tournament.start_date + timedelta(weeks=day) if tournament.start_date else None
                    
                    # Generar hora escalonada (cada 2 horas)
                    time_str = f"{match_hour:02d}:00"
                    match_hour += 2
                    if match_hour > 20: match_hour = 8 # Reiniciar si hay demasiados partidos
                    
                    ref_id = referees[referee_index % len(referees)].id if referees else None
                    if ref_id: referee_index += 1

                    match = Match(
                        tournament_id=id, home_team_id=home, away_team_id=away,
                        matchday=day + 1, date=match_date, time=time_str,
                        venue="Campo Principal", referee_id=ref_id, status="scheduled"
                    )
                    db.add(match)
                    count += 1
            team_ids = [team_ids[0]] + [team_ids[-1]] + team_ids[1:-1]

    elif mode == "Knockout":
        # Improved Knockout Logic (Initial Round)
        n = len(teams)
        random.shuffle(teams)
        
        # Generación de la primera fase de una eliminatoria.
        # Nombres dinámicos basados en la cantidad de equipos inscritos.
        round_name = "Primera Ronda"
        if n == 2: round_name = "Final"
        elif n <= 4: round_name = "Semifinal"
        elif n <= 8: round_name = "Cuartos de final"
        
        for i in range(0, n - 1, 2):
            home = teams[i].id
            away = teams[i+1].id
            
            ref_id = referees[referee_index % len(referees)].id if referees else None
            if ref_id: referee_index += 1

            match = Match(
                tournament_id=id, home_team_id=home, away_team_id=away,
                matchday=1, date=tournament.start_date, time="16:00",
                venue="Estadio", referee_id=ref_id, status="scheduled",
                observations=round_name
            )
            db.add(match)
            count += 1
    
    elif mode == "Mixed":
        # Improved Mixed Logic: Group Stage
        import math
        random.shuffle(teams)
        
        # Divide in groups of 4 (minimum 1 group)
        group_size = 4
        num_teams = len(teams)
        num_groups = math.ceil(num_teams / group_size)
        
        for g in range(num_groups):
            group_teams = teams[g*group_size : (g+1)*group_size]
            group_label = chr(65 + g) # A, B, C...
            
            # Simple Round Robin for the group
            n_g = len(group_teams)
            for i in range(n_g):
                for j in range(i + 1, n_g):
                    home = group_teams[i]
                    away = group_teams[j]
                    
                    ref_id = referees[referee_index % len(referees)].id if referees else None
                    if ref_id: referee_index += 1

                    match = Match(
                        tournament_id=id, home_team_id=home.id, away_team_id=away.id,
                        matchday=1, date=tournament.start_date, time="10:00",
                        venue=f"Campo Grupo {group_label}", status="scheduled", 
                        referee_id=ref_id,
                        observations=f"Fase de Grupos - Grupo {group_label}"
                    )
                    db.add(match)
                    count += 1

    # Update tournament status to ongoing
    tournament.status = "ongoing"
    
    db.commit()
    return {"message": f"Fixture tipo '{mode}' generado exitosamente", "count": count}

@router.get("/{id}/fixture", response_model=List[Any])
def read_tournament_fixture(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener todos los partidos (fixture) de un torneo.
    """
    try:
        matches = db.query(Match).filter(Match.tournament_id == id).order_by(Match.matchday).all()
        
        results = []
        for m in matches:
            results.append({
                "id": m.id,
                "tournament_name": m.tournament.name if m.tournament else "Torneo",
                "home_team_name": m.home_team.name if m.home_team else "Equipo A",
                "away_team_name": m.away_team.name if m.away_team else "Equipo B",
                "matchday": m.matchday,
                "date": str(m.date) if m.date else None,
                "time": m.time,
                "venue": m.venue,
                "status": m.status,
                "home_score": m.home_score,
                "away_score": m.away_score,
                "referee_name": m.referee.name if m.referee else "Sin asignar",
                "observations": m.observations
            })
        return results
    except Exception:
        raise HTTPException(status_code=500, detail="Error interno al cargar el calendario")

@router.get("/{id}/standings", response_model=List[Any])
def read_tournament_standings(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener la tabla de posiciones de un torneo.
    """
    try:
        tournament = db.query(Tournament).filter(Tournament.id == id).first()
        if not tournament:
            raise HTTPException(status_code=404, detail="Torneo no encontrado")

        from app.models.team_tournament import TeamTournament
        teams = db.query(Team).join(TeamTournament).filter(TeamTournament.tournament_id == id).all()
        if not teams:
            return []

        # Map to find which group a team belongs to (from their matches in matchday 1)
        team_groups = {}
        first_phase_matches = db.query(Match).filter(Match.tournament_id == id, Match.matchday == 1).all()
        for m in first_phase_matches:
            if m.observations and "Grupo " in m.observations:
                group = m.observations.split("Grupo ")[1]
                team_groups[m.home_team_id] = group
                team_groups[m.away_team_id] = group

        standings = []
        for t in teams:
            standings.append({
                "teamId": t.id,
                "teamName": t.name,
                "group": team_groups.get(t.id, "Único"),
                "played": 0, "won": 0, "drawn": 0, "lost": 0,
                "goalsFor": 0, "goalsAgainst": 0, "goalDiff": 0, "points": 0
            })
            
        standings_map = {s["teamId"]: s for s in standings}
        
        matches = db.query(Match).filter(Match.tournament_id == id, Match.status == "played").all()

        for m in matches:
            if m.home_team_id in standings_map and m.away_team_id in standings_map:
                h = standings_map[m.home_team_id]
                a = standings_map[m.away_team_id]
                
                h["played"] += 1
                a["played"] += 1
                h["goalsFor"] += m.home_score or 0
                h["goalsAgainst"] += m.away_score or 0
                a["goalsFor"] += m.away_score or 0
                a["goalsAgainst"] += m.home_score or 0
                
                if m.home_score > m.away_score:
                    h["won"] += 1; h["points"] += 3; a["lost"] += 1
                elif m.home_score < m.away_score:
                    a["won"] += 1; a["points"] += 3; h["lost"] += 1
                else:
                    h["drawn"] += 1; h["points"] += 1; a["drawn"] += 1; a["points"] += 1

        for s in standings:
            s["goalDiff"] = s["goalsFor"] - s["goalsAgainst"]

        # Ordenar por puntos, luego por diferencia de goles
        standings.sort(key=lambda x: (x["points"], x["goalDiff"]), reverse=True)
        return standings
    except Exception:
        raise HTTPException(status_code=500, detail="Error al calcular posiciones")


@router.get("/{id}/top-scorers", response_model=List[Any])
def read_tournament_top_scorers(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener la lista de goleadores del torneo.
    """
    results = db.query(
        Player.first_name,
        Player.last_name,
        Team.name.label("team_name"),
        func.count(Goal.id).label("goals")
    ).join(Goal, Goal.player_id == Player.id)\
     .join(Match, Match.id == Goal.match_id)\
     .join(Team, Team.id == Player.team_id)\
     .filter(Match.tournament_id == id, Goal.type != 'own_goal')\
     .group_by(Player.id)\
     .order_by(func.count(Goal.id).desc())\
     .all()
     
    return [
        {
            "player": f"{r.first_name} {r.last_name}",
            "team": r.team_name,
            "goals": r.goals
        }
        for r in results
    ]

@router.get("/{id}/least-conceded", response_model=List[Any])
def read_tournament_least_conceded(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.get_current_active_user),
) -> Any:
    """
    Obtener los equipos con menos goles en contra (Valla menos vencida).
    """
    standings = read_tournament_standings(db=db, id=id, current_user=current_user)
    # Ordenar por goles en contra (ascendente)
    sorted_teams = sorted(standings, key=lambda x: x["goalsAgainst"])
    
    return [
        {
            "team": t["teamName"],
            "goals_against": t["goalsAgainst"]
        }
        for t in sorted_teams[:5] # Top 5 vallas menos vencidas
    ]

@router.post("/{id}/advance-phase", response_model=Any)
def advance_tournament_phase(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.RoleChecker(["admin", "organizer"])),
) -> Any:
    """
    Avanzar a la siguiente fase del torneo (de Grupos a Eliminatoria, o de Ronda a Ronda).
    Esta función es vital para torneos Knockout o Mixed. Revisa si la fase actual
    ha terminado, calcula ganadores y genera los partidos de la nueva fase.
    """
    tournament = db.query(Tournament).filter(Tournament.id == id).first()
    if not tournament: raise HTTPException(status_code=404, detail="Torneo no encontrado")

    # 1. Obtener todos los partidos actuales
    all_matches = db.query(Match).filter(Match.tournament_id == id).all()
    if not all_matches:
        raise HTTPException(status_code=400, detail="No hay partidos generados para avanzar.")

    # 2. Verificar si la fase actual ha terminado
    max_matchday = max(m.matchday for m in all_matches)
    current_phase_matches = [m for m in all_matches if m.matchday == max_matchday]
    
    if not all(m.status == "played" for m in current_phase_matches):
        raise HTTPException(status_code=400, detail="Aún hay partidos pendientes en la fase actual.")

    count = 0
    next_matchday = max_matchday + 1
    
    if tournament.type == "Knockout":
        # Lógica para avanzar en eliminatoria directa
        winners = []
        for m in current_phase_matches:
            if m.home_score > m.away_score: winners.append(m.home_team_id)
            elif m.away_score > m.home_score: winners.append(m.away_team_id)
            else: winners.append(m.home_team_id) # Empate: pasa local por ahora
            
        if len(winners) < 2:
            return {"message": "El torneo ha llegado a su fin o no hay suficientes ganadores.", "count": 0}

        round_name = "Final" if len(winners) == 2 else "Siguiente Ronda"
        if len(winners) == 4: round_name = "Semifinal"

        for i in range(0, len(winners) - 1, 2):
            new_match = Match(
                tournament_id=id, home_team_id=winners[i], away_team_id=winners[i+1],
                matchday=next_matchday, date=tournament.start_date + timedelta(days=7*max_matchday),
                time="16:00", venue="Campo Principal", status="scheduled", observations=round_name
            )
            db.add(new_match)
            count += 1

    elif tournament.type == "Mixed":
        # Si estamos en Fase de Grupos (matchday 1), avanzar a eliminatoria
        if max_matchday == 1:
            # Calcular posiciones por grupo
            standings = read_tournament_standings(db=db, id=id, current_user=current_user)
            groups = {}
            for s in standings:
                g = s["group"]
                if g not in groups: groups[g] = []
                groups[g].append(s)
            
            qualified = []
            for g_label in sorted(groups.keys()):
                # OBTENCIÓN DE CLASIFICADOS: Mágicamente ordena por puntos y luego por diferencia
                # de goles, tomando solo los 2 primeros (slice [:2]).
                group_standings = sorted(groups[g_label], key=lambda x: (x["points"], x["goalDiff"]), reverse=True)
                qualified.extend([item["teamId"] for item in group_standings[:2]]) # Pasan los 2 mejores
            
            if len(qualified) < 2:
                raise HTTPException(status_code=400, detail="No hay suficientes equipos clasificados.")

            round_name = "Final" if len(qualified) == 2 else "Fase Final"
            if len(qualified) == 4: round_name = "Semifinal"

            for i in range(0, len(qualified) - 1, 2):
                new_match = Match(
                    tournament_id=id, home_team_id=qualified[i], away_team_id=qualified[i+1],
                    matchday=next_matchday, date=tournament.start_date + timedelta(days=7),
                    time="18:00", venue="Estadio", status="scheduled", observations=round_name
                )
                db.add(new_match)
                count += 1
        else:
            # Si ya estábamos en eliminatoria, seguir la misma lógica que Knockout
            return advance_tournament_phase(db=db, id=id, current_user=current_user) # Recurrencia simple

    db.commit()
    return {"message": f"Se han generado {count} partidos para la siguiente fase.", "round": next_matchday}

@router.delete("/{id}", response_model=TournamentSchema)
def delete_tournament(
    *,
    db: Session = Depends(deps.get_db),
    id: int,
    current_user: User = Depends(deps.RoleChecker(["admin", "organizer"])),
) -> Any:
    """
    Eliminar un torneo. Solo si no ha empezado (planned/open) o ya terminó (finished).
    """
    tournament = db.query(Tournament).filter(Tournament.id == id).first()
    if not tournament:
        raise HTTPException(status_code=404, detail="Torneo no encontrado")
        
    # Verificación de propiedad para organizadores
    if current_user.role == "organizer" and tournament.organizer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Solo puedes eliminar tus propios torneos")

    # RESTRICCIÓN DE UX: No borrar si está en curso
    if tournament.status == "ongoing":
        raise HTTPException(
            status_code=400, 
            detail="No se puede eliminar un torneo que está en curso (ongoing). Caliéntalo o finalízalo primero."
        )

    db.delete(tournament)
    db.commit()
    return tournament
