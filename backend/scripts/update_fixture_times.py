import os
import sys

# Añadir el directorio raíz al path para importar app
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from sqlalchemy.orm import Session
from app.db.session import SessionLocal
from app.models.match import Match
from collections import defaultdict

def update_fixture_times():
    db = SessionLocal()
    try:
        # Obtener todos los partidos programados
        matches = db.query(Match).filter(Match.status == 'scheduled').all()
        
        # Agrupar por torneo, jornada y fecha
        grouped = defaultdict(list)
        for m in matches:
            key = (m.tournament_id, m.matchday, m.date)
            grouped[key].append(m)
            
        count = 0
        for key, match_list in grouped.items():
            # Ordenar por ID para mantener consistencia
            match_list.sort(key=lambda x: x.id)
            
            match_hour = 8 # Empezar a las 08:00 AM
            for m in match_list:
                new_time = f"{match_hour:02d}:00"
                if m.time != new_time:
                    m.time = new_time
                    count += 1
                
                match_hour += 2
                if match_hour > 20: match_hour = 8
                
        db.commit()
        print(f"✅ Se actualizaron {count} horarios de partidos.")
    except Exception as e:
        print(f"❌ Error: {str(e)}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    update_fixture_times()
