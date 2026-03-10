"""
Punto de entrada principal para el backend de FutZone.
Configura la aplicación FastAPI, el middleware de CORS y las rutas.
"""
# --- IMPORTACIONES ---
from fastapi import FastAPI, Request, Response, HTTPException
from app.api.v1.api import api_router
from app.core.config import settings
from app.db.base import Base
from app.db.session import engine
import os
from fastapi.staticfiles import StaticFiles

# --- SERVE STATIC FILES ---
img_dir = os.path.join(os.path.dirname(__file__), "img")
os.makedirs(img_dir, exist_ok=True)

# Crea todas las tablas en MySQL definidas en nuestros modelos (SQLAlchemy)
# si es que aún no existen. bind=engine conecta la metadata con la base de datos real.
Base.metadata.create_all(bind=engine)

# --- CONFIGURACIÓN DE FASTAPI ---
# Instanciamos la aplicación principal de FastAPI.
# 'openapi_url' permite generar automáticamente la vista de Swagger UI (/docs)
app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)
app.mount("/img", StaticFiles(directory=img_dir), name="img")

# --- SMART MANUAL CORS MIDDLEWARE ---
# CORS (Cross-Origin Resource Sharing) es un mecanismo de seguridad de los navegadores.
# Este Middleware intercepta CADA petición que entra al servidor.
@app.middleware("http")
async def intelligent_cors_middleware(request: Request, call_next):
    # Detectamos el origen de la petición
    origin = request.headers.get("origin")
    
    # Si es OPTIONS (Preflight), respondemos con los encabezados exactos que pide el navegador
    if request.method == "OPTIONS":
        response = Response(status_code=200)
        # Reflejamos el origen si es local, o permitimos el de la app por defecto
        allowed_origin = origin if origin else "http://127.0.0.1:5500"
        response.headers["Access-Control-Allow-Origin"] = allowed_origin
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS, PATCH"
        response.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type, Accept, X-Requested-With"
        response.headers["Access-Control-Allow-Credentials"] = "true"
        response.headers["Access-Control-Max-Age"] = "600"
        return response
    
    # Para peticiones normales
    try:
        response = await call_next(request)
    except HTTPException as e:
        # Si es una HTTPException, generamos la respuesta aquí para poder ponerle los headers de CORS
        from fastapi.responses import JSONResponse
        response = JSONResponse(
            status_code=e.status_code,
            content={"detail": e.detail}
        )
    except Exception as e:
        # Registrar el error para depuración en el backend de forma segura
        try:
            import traceback
            error_msg = f"ERROR: {type(e).__name__}: {str(e)}"
            # Imprimir solo caracteres ASCII para evitar UnicodeEncodeError en Windows
            print(error_msg.encode('ascii', errors='replace').decode('ascii'))
        except:
            print("ERROR: An unprintable error occurred")
        
        from fastapi.responses import JSONResponse
        response = JSONResponse(
            status_code=500,
            content={"detail": "Error interno del servidor. Por favor, intente de nuevo."}
        )
    
    # Aseguramos que el origen sea el correcto para el navegador
    allowed_origin = origin if origin else "http://127.0.0.1:5500"
    response.headers["Access-Control-Allow-Origin"] = allowed_origin
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS, PATCH"
    response.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type, Accept, X-Requested-With"
    response.headers["Access-Control-Allow-Credentials"] = "true"
    return response

print(">>> FUTZONE BACKEND STARTING - V10 (SMART CORS) <<<")

# --- RUTAS PRINCIPALES ---
# Ruta raíz para comprobar rápidamente si el servidor está vivo.
@app.get("/")
def read_root():
    return {"status": "online", "version": "V12-FINAL"}

app.include_router(api_router, prefix=settings.API_V1_STR)
