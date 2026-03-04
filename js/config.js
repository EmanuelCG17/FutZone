/**
 * --- CONFIGURACIÓN GLOBAL ---
 * Contiene las variables de entorno y constantes necesarias para el funcionamiento del frontend.
 */
const CONFIG = {
    // ⚠️ REEMPLAZA ESTA URL CON EL DOMINIO DE TU BACKEND EN RAILWAY UNA VEZ DESPLEGADO ⚠️
    RAILWAY_API_URL: 'https://futzone-backend-production.up.railway.app/api/v1',

    // Detecta automáticamente si está en local (tu PC) o producción (Railway)
    get API_URL() {
        if (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') {
            return 'http://127.0.0.1:8002/api/v1';
        }
        return this.RAILWAY_API_URL;
    }
};
