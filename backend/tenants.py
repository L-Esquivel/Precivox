from flask import Blueprint, jsonify, current_app, request
from flask_login import login_required
from db import get_db
from psycopg2.extras import DictCursor
from utils import superadmin_required, csrf_required
from werkzeug.security import generate_password_hash
import re
import unicodedata


def generate_slug(name):
    """Genera un slug amigable para URL a partir del nombre del tenant."""
    if not name:
        return ""
    # Normalizar: quitar tildes y caracteres especiales
    slug = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode('ascii')
    slug = slug.lower().strip()
    slug = re.sub(r'[^a-z0-9\s-]', '', slug)
    slug = re.sub(r'[\s-]+', '-', slug)
    return slug.strip('-')

tenants_bp = Blueprint("tenants_bp", __name__, url_prefix="/tenants")

@tenants_bp.route("/", methods=["GET"])
@login_required
@superadmin_required
def get_all_tenants():
    """
    Endpoint exclusive to Super Admins.
    Returns a list of all tenants registered in the system.
    """
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=DictCursor) as cursor:
            cursor.execute("SELECT id_tenant, nombre, slug, created_at FROM tenants ORDER BY created_at DESC")
            tenants_raw = cursor.fetchall()
            # Explicitly convert results to a list of dictionaries
            # to ensure consistent and predictable JSON serialization.
            tenants = [dict(row) for row in tenants_raw]
            return jsonify(tenants)
    except Exception as e:
        current_app.logger.error(f"Error en get_all_tenants: {e}")
        return jsonify({"error": "Error fetching tenant list"}), 500

@tenants_bp.route("/", methods=["POST"])
@login_required
@superadmin_required
def create_tenant_with_admin():
    """
    Creates a new tenant and its first admin user.
    """
    data = request.json
    tenant_name = data.get('tenant_name')
    admin_name = data.get('admin_name')
    admin_email = data.get('admin_email')
    admin_password = data.get('admin_password')
    custom_labels = data.get('custom_labels', {})

    if not all([tenant_name, admin_name, admin_email, admin_password]):
        return jsonify({"error": "All fields are required"}), 400

    conn = get_db()
    try:
        with conn.cursor(cursor_factory=DictCursor) as cursor:
            # 1. Generate slug from tenant name and ensure uniqueness
            base_slug = generate_slug(tenant_name)
            slug = base_slug
            counter = 1
            while True:
                cursor.execute("SELECT id_tenant FROM tenants WHERE slug = %s", (slug,))
                if not cursor.fetchone():
                    break
                slug = f"{base_slug}-{counter}"
                counter += 1

            # 2. Create the Tenant with slug
            cursor.execute("INSERT INTO tenants (nombre, slug) VALUES (%s, %s) RETURNING id_tenant", (tenant_name, slug))
            tenant_id = cursor.fetchone()[0]

            # 2. Create the Admin user for that Tenant
            hashed_password = generate_password_hash(admin_password)
            cursor.execute(
                "INSERT INTO usuarios (nombre, email, password, rol, tenant_id) VALUES (%s, %s, %s, 'admin', %s)",
                (admin_name, admin_email, hashed_password, tenant_id)
            )

            # 3. Get all available modules and their default labels
            cursor.execute("SELECT module_key, label FROM modules")
            all_modules = cursor.fetchall()

            # 4. Prepare label settings for insertion
            settings_to_insert = []
            for module in all_modules:
                module_key = module['module_key']
                # FIX: If the custom label is empty, use the default label.
                # This prevents saving blank labels if the user doesn't customize a module.
                custom_value = custom_labels.get(module_key)
                final_label = custom_value if custom_value else module['label']
                settings_to_insert.append((tenant_id, module_key, final_label))

            # 5. Insert all module settings for the new tenant
            if settings_to_insert:
                args_str = ','.join(cursor.mogrify("(%s,%s,%s)", s).decode('utf-8') for s in settings_to_insert)
                cursor.execute("INSERT INTO tenant_module_settings (tenant_id, module_key, custom_label) VALUES " + args_str)

            conn.commit()
            return jsonify({"message": f"Tenant '{tenant_name}' and its admin '{admin_email}' created successfully."}), 201
    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error en create_tenant_with_admin: {e}")
        return jsonify({"error": "Error creating the tenant. The admin's email might already exist."}), 500

@tenants_bp.route("/<int:tenant_id>", methods=["PUT"])
@login_required
@superadmin_required
def update_tenant(tenant_id):
    data = request.json
    new_name = data.get('nombre')
    if not new_name:
        return jsonify({"error": "Name is required"}), 400
    
    conn = get_db()
    try:
        with conn.cursor() as cursor:
            cursor.execute("UPDATE tenants SET nombre = %s WHERE id_tenant = %s", (new_name, tenant_id))
            conn.commit()
            return jsonify({"message": "Tenant updated successfully"})
    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error en update_tenant: {e}")
        return jsonify({"error": "Error updating the tenant"}), 500

@tenants_bp.route("/<int:tenant_id>/slug", methods=["PATCH"])
@login_required
@superadmin_required
@csrf_required
def update_tenant_slug(tenant_id):
    """
    Update the slug for an existing tenant.
    Only accessible by Super Admin.
    """
    data = request.json
    new_slug = data.get('slug')

    if not new_slug:
        return jsonify({"error": "Slug is required"}), 400

    # Validar formato del slug
    if not re.match(r'^[a-z0-9-]+$', new_slug):
        return jsonify({"error": "Slug must contain only lowercase letters, numbers, and hyphens"}), 400

    conn = get_db()
    try:
        with conn.cursor(cursor_factory=DictCursor) as cursor:
            # Verificar que el tenant existe
            cursor.execute("SELECT id_tenant FROM tenants WHERE id_tenant = %s", (tenant_id,))
            if not cursor.fetchone():
                return jsonify({"error": "Tenant not found"}), 404

            # Verificar que el slug no esté en uso por otro tenant
            cursor.execute("SELECT id_tenant FROM tenants WHERE slug = %s AND id_tenant != %s", (new_slug, tenant_id))
            if cursor.fetchone():
                return jsonify({"error": "Slug already in use by another tenant"}), 409

            cursor.execute("UPDATE tenants SET slug = %s WHERE id_tenant = %s", (new_slug, tenant_id))
            conn.commit()
            register_log(f"Superadmin updated slug for tenant {tenant_id} to {new_slug}")
            return jsonify({"message": "Slug updated successfully", "slug": new_slug})
    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error en update_tenant_slug: {e}", exc_info=True)
        return jsonify({"error": "Error updating slug"}), 500


@tenants_bp.route("/<int:tenant_id>", methods=["DELETE"])
@login_required
@superadmin_required
def delete_tenant(tenant_id):
    # WARNING: This requires foreign keys in the DB to have 'ON DELETE CASCADE'
    # to delete all associated data (products, users, etc.).
    conn = get_db()
    try:
        with conn.cursor() as cursor:
            cursor.execute("DELETE FROM tenants WHERE id_tenant = %s", (tenant_id,))
            conn.commit()
            return jsonify({"message": "Tenant and all its associated data have been deleted."})
    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error en delete_tenant: {e}")
        return jsonify({"error": "Error deleting the tenant."}), 500

@tenants_bp.route("/<int:tenant_id>/modules", methods=["GET"])
@login_required
@superadmin_required
def get_tenant_modules(tenant_id):
    """
    Returns the module configuration for a specific tenant, including
    which modules are active and their custom labels.
    """
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=DictCursor) as cursor:
            cursor.execute("""
                SELECT 
                    m.module_key, 
                    m.label as default_label, 
                    m.description,
                    tms.custom_label,
                    CASE WHEN tms.module_key IS NOT NULL THEN true ELSE false END as is_active
                FROM modules m
                LEFT JOIN tenant_module_settings tms 
                    ON m.module_key = tms.module_key AND tms.tenant_id = %s
                ORDER BY m.order_index ASC
            """, (tenant_id,))
            modules = [dict(row) for row in cursor.fetchall()]
            return jsonify(modules)
    except Exception as e:
        current_app.logger.error(f"Error en get_tenant_modules: {e}")
        return jsonify({"error": "Error fetching tenant modules"}), 500

@tenants_bp.route("/<int:tenant_id>/usuarios", methods=["GET"])
@login_required
@superadmin_required
def get_tenant_users(tenant_id):
    """
    Returns all users belonging to a specific tenant.
    Only accessible by Super Admin.
    """
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=DictCursor) as cursor:
            cursor.execute(
                "SELECT id_usuario, nombre, email, telefono, direccion, rol, fecha_registro FROM usuarios WHERE tenant_id = %s ORDER BY nombre ASC",
                (tenant_id,)
            )
            users = [dict(row) for row in cursor.fetchall()]
            return jsonify(users)
    except Exception as e:
        current_app.logger.error(f"Error en get_tenant_users: {e}")
        return jsonify({"error": "Error fetching tenant users"}), 500


@tenants_bp.route("/<int:tenant_id>/usuarios", methods=["POST"])
@login_required
@superadmin_required
@csrf_required
def create_tenant_user(tenant_id):
    """
    Creates a new user for a specific tenant.
    Only accessible by Super Admin. Can assign any role: admin, empleado, cliente.
    """
    data = request.json
    nombre = data.get("nombre")
    email = data.get("email")
    password = data.get("password")
    rol = data.get("rol", "cliente")
    telefono = data.get("telefono")
    direccion = data.get("direccion")

    if not nombre or not email or not password:
        return jsonify({"error": "Nombre, correo y contraseña son requeridos"}), 400

    if rol not in ('admin', 'empleado', 'cliente'):
        return jsonify({"error": "Rol no válido"}), 400

    conn = get_db()
    try:
        with conn.cursor(cursor_factory=DictCursor) as cursor:
            # Verify tenant exists
            cursor.execute("SELECT id_tenant FROM tenants WHERE id_tenant = %s", (tenant_id,))
            if not cursor.fetchone():
                return jsonify({"error": "Tenant not found"}), 404

            # Check email uniqueness across platform
            cursor.execute("SELECT id_usuario FROM usuarios WHERE email = %s", (email,))
            if cursor.fetchone():
                return jsonify({"error": "Email already registered"}), 409

            hashed_pw = generate_password_hash(password)
            cursor.execute("""
                INSERT INTO usuarios (nombre, email, password, telefono, direccion, rol, tenant_id)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING id_usuario, nombre, email, rol
            """, (nombre, email, hashed_pw, telefono, direccion, rol, tenant_id))
            new_user = cursor.fetchone()
            conn.commit()
            register_log(f"Superadmin created user {email} for tenant {tenant_id}")
            return jsonify(dict(new_user)), 201
    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error en create_tenant_user: {e}", exc_info=True)
        return jsonify({"error": "Error creating user"}), 500


@tenants_bp.route("/<int:tenant_id>/usuarios/<int:user_id>", methods=["PUT"])
@login_required
@superadmin_required
@csrf_required
def update_tenant_user(tenant_id, user_id):
    """
    Updates a user belonging to a specific tenant.
    Only accessible by Super Admin.
    """
    data = request.json
    nombre = data.get("nombre")
    email = data.get("email")
    telefono = data.get("telefono")
    direccion = data.get("direccion")
    rol = data.get("rol")
    password = data.get("password")

    if rol is not None and rol not in ('admin', 'empleado', 'cliente'):
        return jsonify({"error": "Rol no válido"}), 400

    conn = get_db()
    try:
        with conn.cursor(cursor_factory=DictCursor) as cursor:
            # Verify user exists and belongs to this tenant
            cursor.execute("SELECT id_usuario FROM usuarios WHERE id_usuario = %s AND tenant_id = %s", (user_id, tenant_id))
            if not cursor.fetchone():
                return jsonify({"error": "User not found in this tenant"}), 404

            # Check email uniqueness if changing
            if email:
                cursor.execute("SELECT id_usuario FROM usuarios WHERE email = %s AND id_usuario != %s", (email, user_id))
                if cursor.fetchone():
                    return jsonify({"error": "Email already registered"}), 409

            update_fields = []
            update_values = []
            if nombre is not None:
                update_fields.append("nombre = %s")
                update_values.append(nombre)
            if email is not None:
                update_fields.append("email = %s")
                update_values.append(email)
            if telefono is not None:
                update_fields.append("telefono = %s")
                update_values.append(telefono)
            if direccion is not None:
                update_fields.append("direccion = %s")
                update_values.append(direccion)
            if rol is not None:
                update_fields.append("rol = %s")
                update_values.append(rol)
            if password is not None:
                update_fields.append("password = %s")
                update_values.append(generate_password_hash(password))

            if not update_fields:
                return jsonify({"error": "No fields to update"}), 400

            update_values.append(user_id)
            query = f"UPDATE usuarios SET {', '.join(update_fields)} WHERE id_usuario = %s"
            cursor.execute(query, tuple(update_values))
            conn.commit()
            register_log(f"Superadmin updated user {user_id} in tenant {tenant_id}")
            return jsonify({"message": "User updated successfully"})
    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error en update_tenant_user: {e}", exc_info=True)
        return jsonify({"error": "Error updating user"}), 500


@tenants_bp.route("/<int:tenant_id>/usuarios/<int:user_id>", methods=["DELETE"])
@login_required
@superadmin_required
@csrf_required
def delete_tenant_user(tenant_id, user_id):
    """
    Deletes a user belonging to a specific tenant.
    Only accessible by Super Admin.
    """
    conn = get_db()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT id_usuario FROM usuarios WHERE id_usuario = %s AND tenant_id = %s", (user_id, tenant_id))
            if not cursor.fetchone():
                return jsonify({"error": "User not found in this tenant"}), 404

            cursor.execute("DELETE FROM usuarios WHERE id_usuario = %s AND tenant_id = %s", (user_id, tenant_id))
            conn.commit()
            register_log(f"Superadmin deleted user {user_id} from tenant {tenant_id}")
            return jsonify({"message": "User deleted successfully"})
    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error en delete_tenant_user: {e}", exc_info=True)
        return jsonify({"error": "Error deleting user"}), 500


@tenants_bp.route("/<int:tenant_id>/modules", methods=["PUT"])
@login_required
@superadmin_required
def update_tenant_modules(tenant_id):
    """
    Updates the active modules and their custom labels for a tenant.
    """
    data = request.json
    modules = data.get('modules', [])
    
    conn = get_db()
    try:
        with conn.cursor() as cursor:
            # Delete all existing settings for this tenant to replace them
            cursor.execute("DELETE FROM tenant_module_settings WHERE tenant_id = %s", (tenant_id,))
            
            # Prepare new settings to insert (only for active modules)
            settings_to_insert = []
            for mod in modules:
                if mod.get('is_active'):
                    # Ensure custom_label is not empty string, use None if empty so it falls back to default in UI
                    custom_label = mod.get('custom_label')
                    if not custom_label:
                        custom_label = None
                    settings_to_insert.append((tenant_id, mod['module_key'], custom_label))
            
            if settings_to_insert:
                args_str = ','.join(cursor.mogrify("(%s,%s,%s)", s).decode('utf-8') for s in settings_to_insert)
                cursor.execute("INSERT INTO tenant_module_settings (tenant_id, module_key, custom_label) VALUES " + args_str)
            
            conn.commit()
            return jsonify({"message": "Tenant modules updated successfully"})
    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error en update_tenant_modules: {e}", exc_info=True)
        return jsonify({"error": "Error updating tenant modules"}), 500