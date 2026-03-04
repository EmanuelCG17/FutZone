"""
Endpoint de Migración - Úsese temporalmente para actualizar la base de datos.
Ubicación: backend/app/api/v1/endpoints/migration.py
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.api import deps

router = APIRouter()

@router.post("/run-team-tournament-migration")
def run_migration(db: Session = Depends(deps.get_db)):
    """
    Ejecutar la migración de la relación muchos-a-muchos entre equipos y torneos.
    ADVERTENCIA: Este endpoint es para una migración única.
    """
    results = []
    
    # Paso 1: Crear la tabla team_tournaments
    create_table_sql = """
    CREATE TABLE IF NOT EXISTS team_tournaments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        equipo_id INT NOT NULL,
        torneo_id INT NOT NULL,
        fecha_inscripcion DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (equipo_id) REFERENCES equipos(id) ON DELETE CASCADE,
        FOREIGN KEY (torneo_id) REFERENCES torneos(id) ON DELETE CASCADE,
        UNIQUE KEY unique_team_tournament (equipo_id, torneo_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """
    
    try:
        db.execute(text(create_table_sql))
        db.commit()
        results.append("✓ Tabla creada exitosamente")
    except Exception as e:
        results.append(f"✗ Error al crear la tabla: {str(e)}")
        db.rollback()
        return {"status": "error", "results": results}
    
    # Paso 2: Migrar datos existentes de la tabla equipos
    migrate_data_sql = """
    INSERT INTO team_tournaments (equipo_id, torneo_id, fecha_inscripcion)
    SELECT id, torneo_id, NOW()
    FROM equipos
    WHERE torneo_id IS NOT NULL
    ON DUPLICATE KEY UPDATE equipo_id = equipo_id;
    """
    
    try:
        result = db.execute(text(migrate_data_sql))
        db.commit()
        results.append(f"✓ Se migraron {result.rowcount} registros de equipos-torneos")
    except Exception as e:
        results.append(f"✗ Error al migrar los datos: {str(e)}")
        db.rollback()
        return {"status": "error", "results": results}
    
    # Paso 3: Verificar la migración
    verify_sql = "SELECT COUNT(*) as count FROM team_tournaments"
    result = db.execute(text(verify_sql)).fetchone()
    results.append(f"✓ Total de registros en team_tournaments: {result[0]}")
    
    return {
        "status": "success",
        "results": results,
        "message": "Migración completada exitosamente. La columna 'torneo_id' NO se ha eliminado por seguridad."
    }

@router.post("/merge-duplicate-teams")
def merge_duplicate_teams(db: Session = Depends(deps.get_db)):
    """
    Buscar y fusionar equipos duplicados (mismo nombre y usuario_id).
    Mantiene el equipo con el ID más bajo y migra todas las relaciones.
    """
    results = []
    
    # Buscar duplicados
    find_duplicates_sql = """
    SELECT 
        nombre,
        usuario_id,
        COUNT(*) as count,
        GROUP_CONCAT(id ORDER BY id) as team_ids
    FROM equipos
    GROUP BY nombre, usuario_id
    HAVING COUNT(*) > 1
    ORDER BY nombre
    """
    
    duplicates = db.execute(text(find_duplicates_sql)).fetchall()
    
    if not duplicates:
        return {"status": "success", "message": "No se encontraron equipos duplicados", "merged": 0}
    
    results.append(f"Se encontraron {len(duplicates)} grupos de equipos duplicados")
    merged_count = 0
    
    for dup in duplicates:
        team_name = dup[0]
        team_ids = dup[3].split(',')
        keep_id = team_ids[0]
        merge_ids = team_ids[1:]
        
        results.append(f"Fusionando '{team_name}': manteniendo ID {keep_id}, fusionando {', '.join(merge_ids)}")
        
        for merge_id in merge_ids:
            # Migrar jugadores
            db.execute(text(f"UPDATE jugadores SET equipo_id = {keep_id} WHERE equipo_id = {merge_id}"))
            
            # Migrar inscripciones a torneos (evitando duplicados)
            db.execute(text(f"""
                INSERT IGNORE INTO team_tournaments (equipo_id, torneo_id, fecha_inscripcion)
                SELECT {keep_id}, torneo_id, fecha_inscripcion
                FROM team_tournaments
                WHERE equipo_id = {merge_id}
            """))
            
            # Eliminar inscripciones antiguas
            db.execute(text(f"DELETE FROM team_tournaments WHERE equipo_id = {merge_id}"))
            
            # Migrar postulaciones de jugadores
            db.execute(text(f"UPDATE player_applications SET team_id = {keep_id} WHERE team_id = {merge_id}"))
            
            # Eliminar equipo duplicado
            db.execute(text(f"DELETE FROM equipos WHERE id = {merge_id}"))
            
            merged_count += 1
        
        db.commit()
    
    results.append(f"✓ Se fusionaron exitosamente {merged_count} equipos duplicados")
    
    return {
        "status": "success",
        "message": f"Se fusionaron {merged_count} equipos duplicados",
        "results": results,
        "merged": merged_count
    }
