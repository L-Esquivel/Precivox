from functools import wraps
import os
import re
from flask import jsonify, request, current_app
from flask_login import current_user
from db import get_db # 🟢 Importamos el nuevo gestor de DB

# --- 1. ROLE DECORATORS ---
def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        # FIX: For a preflight OPTIONS request, we must return an OK response
        # immediately without executing the function body. Flask-CORS will
        # handle adding the necessary headers. Executing the body would cause
        # errors, as OPTIONS requests do not have a JSON payload.
        if request.method == 'OPTIONS':
            return jsonify(success=True), 200
        if not current_user.is_authenticated:
            return jsonify({"error": "Not authenticated"}), 401
        user_role = str(current_user.rol).lower().strip() if current_user.rol else ""
        # 💡 IMPROVEMENT: A superadmin also has admin permissions.
        if user_role not in ('admin', 'superadmin'):
            return jsonify({"error": "Access denied"}), 403
        return f(*args, **kwargs)
    return decorated_function

def superadmin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        # FIX: Same correction as in admin_required for CORS preflight requests.
        if request.method == 'OPTIONS':
            return jsonify(success=True), 200
        if not current_user.is_authenticated:
            return jsonify({"error": "Not authenticated"}), 401
        user_role = str(current_user.rol).lower().strip() if current_user.rol else ""
        if user_role != 'superadmin':
            return jsonify({"error": "Superadmin access required"}), 403
        return f(*args, **kwargs)
    return decorated_function

# --- 2. AUDIT LOG FUNCTION 🛡️ ---
def register_log(action):
    """
    Saves an activity record to the 'logs' table.
    """
    try:
        user_id = None
        tenant_id = None
        
        # If the user is logged in, get their data
        if current_user.is_authenticated:
            user_id = current_user.id
            tenant_id = current_user.tenant_id

        conn = get_db()
        with conn.cursor() as cursor:
            # The new 'audit_logs' table has a simpler structure.
            cursor.execute("""
                INSERT INTO audit_logs (usuario_id, accion, tenant_id)
                VALUES (%s, %s, %s)
            """, (user_id, action, tenant_id))
            conn.commit()

    except Exception as e:
        # Use the application logger for consistent error logging.
        current_app.logger.error(f"⚠️ Security Alert: Could not write to Log: {e}")

# --- 3. CSRF PROTECTION ---
# Endpoints que modifican estado y requieren autenticación deben validar
# el header Origin/Referer para proteger contra ataques CSRF.
SAFE_METHODS = {'GET', 'HEAD', 'OPTIONS', 'TRACE'}

def is_csrf_safe_request(request):
    """
    Verifica que una solicitud que modifica estado no sea un ataque CSRF.
    Valida que el header Origin o Referer coincida con los orígenes permitidos.
    """
    if request.method in SAFE_METHODS:
        return True

    origin = request.headers.get('Origin')
    referer = request.headers.get('Referer')

    if not origin and not referer:
        return False

    # Orígenes permitidos (mismos que CORS)
    allowed_origins = os.getenv('ALLOWED_ORIGINS', '').split(',')
    if not allowed_origins or allowed_origins == ['']:
        allowed_origins = [
            "https://precivox.vercel.app",
            "https://sweetlandbyanny.vercel.app",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "https://precivox-storefront.vercel.app"
        ]

    def origin_matches(origin_header):
        if not origin_header:
            return False
        # Normalizar: quitar trailing slash
        origin_header = origin_header.rstrip('/')
        for allowed in allowed_origins:
            allowed = allowed.strip().rstrip('/')
            if origin_header == allowed:
                return True
        return False

    if origin and origin_matches(origin):
        return True
    if referer and origin_matches(referer):
        return True

    return False

def csrf_required(f):
    """
    Decorator para endpoints que modifican estado y requieren protección CSRF.
    """
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if request.method == 'OPTIONS':
            return jsonify(success=True), 200
        if not is_csrf_safe_request(request):
            return jsonify({"error": "CSRF validation failed"}), 403
        return f(*args, **kwargs)
    return decorated_function

# --- 4. PASSWORD STRENGTH VALIDATION ---
def validate_password_strength(password):
    """
    Valida que la contraseña cumpla con los requisitos mínimos de seguridad:
    - Al menos 8 caracteres
    - Al menos una mayúscula
    - Al menos una minúscula
    - Al menos un número
    - Al menos un carácter especial
    Retorna (True, None) si es válida, o (False, mensaje_error) si no.
    """
    if not password or len(password) < 8:
        return False, "La contraseña debe tener al menos 8 caracteres."
    if not re.search(r"[A-Z]", password):
        return False, "La contraseña debe contener al menos una letra mayúscula."
    if not re.search(r"[a-z]", password):
        return False, "La contraseña debe contener al menos una letra minúscula."
    if not re.search(r"[0-9]", password):
        return False, "La contraseña debe contener al menos un número."
    if not re.search(r"[^A-Za-z0-9]", password):
        return False, "La contraseña debe contener al menos un carácter especial."
    return True, None