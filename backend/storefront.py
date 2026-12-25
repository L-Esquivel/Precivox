from flask import Blueprint, jsonify, request, current_app
from flask_login import current_user, login_required
from utils import admin_required, register_log, csrf_required
from db import get_db
from psycopg2.extras import DictCursor
from psycopg2 import errors, sql
import datetime
import json
import cloudinary
import cloudinary.uploader
import os

storefront_bp = Blueprint("storefront_bp", __name__)
public_storefront_bp = Blueprint("public_storefront_bp", __name__)

# ============================================================
# ADMIN: TEMA / MARCA DEL STOREFRONT
# ============================================================

@storefront_bp.route("/theme", methods=["GET"])
@admin_required
def get_storefront_theme():
    """Fetch or initialize the storefront theme for the current tenant."""
    tenant_id = current_user.tenant_id
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=DictCursor) as cursor:
            cursor.execute("SELECT * FROM storefront_themes WHERE tenant_id = %s", (tenant_id,))
            theme = cursor.fetchone()
            if not theme:
                cursor.execute(
                    "INSERT INTO storefront_themes (tenant_id, store_name) VALUES (%s, %s) RETURNING *",
                    (tenant_id, f"Tienda {tenant_id}")
                )
                theme = cursor.fetchone()
                conn.commit()
                register_log(f"Initialized default storefront theme for tenant {tenant_id}")
            return jsonify(dict(theme)), 200
    except errors.UndefinedTable:
        return jsonify({"error": "Storefront tables not initialized. Run database migration."}), 503
    except Exception as e:
        current_app.logger.error(f"Error fetching theme: {e}", exc_info=True)
        return jsonify({"error": "Error fetching theme"}), 500


@storefront_bp.route("/theme", methods=["PUT"])
@admin_required
@csrf_required
def update_storefront_theme():
    """Upsert storefront theme settings for the current tenant."""
    tenant_id = current_user.tenant_id
    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    allowed_fields = [
        'primary_color', 'secondary_color', 'font_family',
        'logo_url', 'favicon_url', 'store_name',
        'whatsapp_number', 'instagram_url', 'facebook_url'
    ]

    fields_to_update = {k: v for k, v in data.items() if k in allowed_fields}
    if not fields_to_update:
        return jsonify({"error": "No valid fields provided"}), 400

    conn = get_db()
    try:
        with conn.cursor() as cursor:
            columns = sql.SQL(', ').join(sql.Identifier(f) for f in fields_to_update.keys())
            placeholders = sql.SQL(', ').join(sql.Placeholder() * len(fields_to_update))
            updates = sql.SQL(', ').join(
                sql.SQL("{} = EXCLUDED.{}").format(sql.Identifier(k), sql.Identifier(k))
                for k in fields_to_update.keys()
            )
            query = sql.SQL("""
                INSERT INTO storefront_themes (tenant_id, {cols})
                VALUES (%s, {ph})
                ON CONFLICT (tenant_id) DO UPDATE SET {upd}
            """).format(cols=columns, ph=placeholders, upd=updates)
            cursor.execute(query, [tenant_id] + list(fields_to_update.values()))
            conn.commit()
            register_log(f"Updated storefront theme for tenant {tenant_id}")
            return jsonify({"message": "Theme updated successfully"}), 200
    except errors.UndefinedTable:
        conn.rollback()
        return jsonify({"error": "Storefront tables not initialized"}), 503
    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error updating theme: {e}", exc_info=True)
        return jsonify({"error": "Error updating theme"}), 500


# ============================================================
# ADMIN: SECCIONES DEL STOREFRONT
# ============================================================

@storefront_bp.route("/sections", methods=["GET"])
@admin_required
def get_storefront_sections():
    """Fetch all storefront sections for the current tenant, ordered by display_order."""
    tenant_id = current_user.tenant_id
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=DictCursor) as cursor:
            cursor.execute(
                "SELECT * FROM storefront_sections WHERE tenant_id = %s ORDER BY display_order ASC",
                (tenant_id,)
            )
            rows = cursor.fetchall()
            sections = []
            for row in rows:
                section = dict(row)
                if section.get('created_at') and isinstance(section.get('created_at'), datetime.datetime):
                    section['created_at'] = section['created_at'].isoformat()
                if section.get('updated_at') and isinstance(section.get('updated_at'), datetime.datetime):
                    section['updated_at'] = section['updated_at'].isoformat()
                sections.append(section)
            return jsonify(sections)
    except errors.UndefinedTable:
        current_app.logger.warning(f"storefront_sections table not found for tenant {tenant_id}")
        return jsonify([])
    except Exception as e:
        current_app.logger.error(f"Error fetching sections: {e}")
        return jsonify({"error": "Internal error"}), 500


@storefront_bp.route("/sections", methods=["POST"])
@admin_required
@csrf_required
def create_storefront_section():
    """Create a new storefront section for the current tenant."""
    data = request.get_json()
    section_type = data.get("section_type")
    if not section_type:
        return jsonify({"error": "section_type is required"}), 400

    tenant_id = current_user.tenant_id
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=DictCursor) as cursor:
            cursor.execute(
                "SELECT COALESCE(MAX(display_order), -1) as max_order FROM storefront_sections WHERE tenant_id = %s",
                (tenant_id,)
            )
            new_order = cursor.fetchone()['max_order'] + 1

            cursor.execute("""
                INSERT INTO storefront_sections (tenant_id, section_type, display_order, content, is_visible)
                VALUES (%s, %s, %s, '{}'::jsonb, TRUE)
                RETURNING *
            """, (tenant_id, section_type, new_order))
            new_section = dict(cursor.fetchone())
            conn.commit()
            register_log(f"Created storefront section {section_type} for tenant {tenant_id}")
            return jsonify(new_section), 201
    except errors.UndefinedTable:
        conn.rollback()
        return jsonify({"error": "Feature not available: Database not up to date"}), 503
    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error creating section: {e}")
        return jsonify({"error": "Internal error"}), 500


@storefront_bp.route("/sections/<int:section_id>", methods=["PUT"])
@admin_required
@csrf_required
def update_storefront_section(section_id):
    """Update a specific storefront section (content or visibility)."""
    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    tenant_id = current_user.tenant_id
    allowed_fields = ['content', 'is_visible']
    set_clauses = []
    values = []

    for field in allowed_fields:
        if field in data:
            set_clauses.append(sql.SQL("{} = %s").format(sql.Identifier(field)))
            values.append(data[field] if field != 'content' else json.dumps(data[field]))

    if not set_clauses:
        return jsonify({"error": "No valid fields to update"}), 400

    values.extend([section_id, tenant_id])
    conn = get_db()
    try:
        with conn.cursor() as cursor:
            query = sql.SQL("UPDATE storefront_sections SET {} WHERE id = %s AND tenant_id = %s").format(
                sql.SQL(', ').join(set_clauses)
            )
            cursor.execute(query, tuple(values))
            conn.commit()
            register_log(f"Updated storefront section {section_id} for tenant {tenant_id}")
            return jsonify({"message": "Section updated"}), 200
    except errors.UndefinedTable:
        conn.rollback()
        return jsonify({"error": "Database not up to date"}), 503
    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error updating section: {e}")
        return jsonify({"error": "Internal error"}), 500


@storefront_bp.route("/sections/<int:section_id>", methods=["DELETE"])
@admin_required
@csrf_required
def delete_storefront_section(section_id):
    """Delete a storefront section belonging to the current tenant."""
    tenant_id = current_user.tenant_id
    conn = get_db()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "DELETE FROM storefront_sections WHERE id = %s AND tenant_id = %s",
                (section_id, tenant_id)
            )
            if cursor.rowcount == 0:
                return jsonify({"error": "Section not found"}), 404
            conn.commit()
            register_log(f"Deleted storefront section {section_id} for tenant {tenant_id}")
            return jsonify({"message": "Section deleted"}), 200
    except errors.UndefinedTable:
        conn.rollback()
        return jsonify({"error": "Database not up to date"}), 503
    except Exception as e:
        conn.rollback()
        return jsonify({"error": "Internal error"}), 500


@storefront_bp.route("/sections/reorder", methods=["PUT"])
@admin_required
@csrf_required
def reorder_storefront_sections():
    """Reorder storefront sections based on provided ID list."""
    data = request.get_json()
    ordered_ids = data.get("ordered_ids")
    if not ordered_ids or not isinstance(ordered_ids, list):
        return jsonify({"error": "ordered_ids must be a list"}), 400

    tenant_id = current_user.tenant_id
    try:
        sanitized_ids = [int(sid) for sid in ordered_ids]
    except (ValueError, TypeError):
        return jsonify({"error": "All IDs must be integers"}), 400

    conn = get_db()
    try:
        with conn.cursor() as cursor:
            when_clauses = [
                sql.SQL("WHEN {} THEN {}").format(sql.Literal(sid), sql.Literal(idx))
                for idx, sid in enumerate(sanitized_ids)
            ]
            case_expression = sql.SQL("CASE id {} END").format(sql.SQL(" ").join(when_clauses))
            query = sql.SQL("""
                UPDATE storefront_sections
                SET display_order = {case_expr}
                WHERE id = ANY(%s) AND tenant_id = %s
            """).format(case_expr=case_expression)
            cursor.execute(query, (sanitized_ids, tenant_id))
            conn.commit()
            register_log(f"Reordered storefront sections for tenant {tenant_id}")
            return jsonify({"message": "Reordered"}), 200
    except errors.UndefinedTable:
        conn.rollback()
        return jsonify({"error": "Database not up to date"}), 503
    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error reordering sections: {e}")
        return jsonify({"error": "Internal error"}), 500


@storefront_bp.route("/upload-image", methods=["POST"])
@admin_required
def upload_storefront_image():
    """Upload an image to Cloudinary for storefront use."""
    if 'image' not in request.files:
        return jsonify({"error": "No image file provided"}), 400

    file_to_upload = request.files['image']
    tenant_id = current_user.tenant_id

    filename = file_to_upload.filename or ''
    ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else ''
    if ext not in {'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'}:
        return jsonify({"error": "File type not allowed"}), 400

    try:
        upload_result = cloudinary.uploader.upload(
            file_to_upload,
            folder=f"tenant_{tenant_id}/storefront",
            resource_type="image"
        )
        return jsonify({"filename": upload_result['secure_url']}), 200
    except Exception as e:
        current_app.logger.error(f"Cloudinary upload failed: {e}")
        return jsonify({"error": "Image upload failed"}), 500


# ============================================================
# PÚBLICO: DATOS DEL STOREFRONT POR TENANT
# ============================================================

@public_storefront_bp.route("/<string:tenant_slug>", methods=["GET"])
def get_public_storefront(tenant_slug):
    """Public endpoint: fetch theme, sections, and visible products for a tenant storefront."""
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=DictCursor) as cursor:
            cursor.execute("SELECT id_tenant, nombre, slug FROM tenants WHERE slug = %s", (tenant_slug,))
            tenant_row = cursor.fetchone()
            if not tenant_row:
                return jsonify({"error": "Store not found"}), 404
            tenant_id = tenant_row['id_tenant']

            cursor.execute("SELECT * FROM storefront_themes WHERE tenant_id = %s", (tenant_id,))
            theme_row = cursor.fetchone()
            theme = dict(theme_row) if theme_row else {}

            cursor.execute("""
                SELECT section_type, content, display_order
                FROM storefront_sections
                WHERE tenant_id = %s AND is_visible = TRUE
                ORDER BY display_order ASC
            """, (tenant_id,))
            sections = [dict(row) for row in cursor.fetchall()]

            cursor.execute("""
                SELECT id_producto, nombre, categoria, descripcion, precio, imagen, stock, controla_stock
                FROM productos
                WHERE tenant_id = %s AND activo = TRUE AND visible_en_storefront = TRUE
                ORDER BY nombre ASC
            """, (tenant_id,))
            products = [dict(row) for row in cursor.fetchall()]

            return jsonify({
                "tenant": {"id": tenant_id, "nombre": tenant_row['nombre'], "slug": tenant_slug},
                "theme": theme,
                "sections": sections,
                "products": products
            }), 200
    except errors.UndefinedTable:
        return jsonify({"error": "Database not initialized"}), 503
    except Exception as e:
        current_app.logger.error(f"Error fetching public storefront: {e}", exc_info=True)
        return jsonify({"error": "Error loading store"}), 500


@public_storefront_bp.route("/<string:tenant_slug>/products", methods=["GET"])
def get_public_storefront_products(tenant_slug):
    """Public endpoint: fetch all visible and active products for a tenant."""
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=DictCursor) as cursor:
            cursor.execute("SELECT id_tenant FROM tenants WHERE slug = %s", (tenant_slug,))
            tenant_row = cursor.fetchone()
            if not tenant_row:
                return jsonify({"error": "Store not found"}), 404
            tenant_id = tenant_row['id_tenant']

            cursor.execute("""
                SELECT id_producto, nombre, categoria, descripcion, precio, imagen, stock
                FROM productos
                WHERE tenant_id = %s AND activo = TRUE AND visible_en_storefront = TRUE
            """, (tenant_id,))
            products = [dict(row) for row in cursor.fetchall()]
            return jsonify(products), 200
    except Exception as e:
        current_app.logger.error(f"Error fetching public products: {e}")
        return jsonify({"error": "Error loading products"}), 500


# ============================================================
# PÚBLICO: CHECKOUT / CREAR PEDIDO DESDE STOREFRONT
# ============================================================

@public_storefront_bp.route("/<string:tenant_slug>/checkout", methods=["POST"])
@csrf_required
def create_public_order(tenant_slug):
    """Create a public order from the storefront. Prices are validated server-side."""
    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    items = data.get("items", [])
    cliente_nombre = data.get("cliente_nombre", "")
    cliente_telefono = data.get("cliente_telefono", "")
    cliente_direccion = data.get("cliente_direccion", "")
    metodo_pago = data.get("metodo_pago", "efectivo")

    if not items:
        return jsonify({"error": "El pedido debe contener al menos un producto"}), 400

    conn = get_db()
    cursor = conn.cursor(cursor_factory=DictCursor)
    try:
        cursor.execute("SELECT id_tenant FROM tenants WHERE slug = %s", (tenant_slug,))
        tenant_row = cursor.fetchone()
        if not tenant_row:
            return jsonify({"error": "Store not found"}), 404
        tenant_id = tenant_row['id_tenant']

        order_total = 0
        products_to_insert = []
        for item in items:
            producto_id = item.get("id_producto")
            cantidad = item.get("cantidad")
            if not producto_id or not cantidad or int(cantidad) <= 0:
                continue

            cursor.execute(
                "SELECT precio, nombre FROM productos WHERE id_producto = %s AND tenant_id = %s AND activo = TRUE",
                (producto_id, tenant_id)
            )
            producto = cursor.fetchone()
            if not producto:
                return jsonify({"error": f"Producto {producto_id} no disponible"}), 404

            precio_unitario = float(producto['precio'] or 0)
            subtotal = precio_unitario * int(cantidad)
            order_total += subtotal
            products_to_insert.append({
                "producto_id": producto_id,
                "nombre": producto['nombre'],
                "cantidad": cantidad,
                "precio_unitario": precio_unitario,
                "subtotal": subtotal
            })

        if not products_to_insert:
            return jsonify({"error": "No hay productos válidos"}), 400

        cursor.execute("""
            INSERT INTO pedidos (usuario_id, telefono, direccion, total, estado, tenant_id, cliente)
            VALUES (NULL, %s, %s, %s, 'pendiente', %s, %s)
            RETURNING id_pedido
        """, (cliente_telefono, cliente_direccion, order_total, tenant_id, cliente_nombre))
        pedido_id = cursor.fetchone()[0]

        for prod in products_to_insert:
            cursor.execute("""
                INSERT INTO detalle_pedidos (pedido_id, producto_id, cantidad, precio_unitario, subtotal, tenant_id)
                VALUES (%s, %s, %s, %s, %s, %s)
            """, (pedido_id, prod['producto_id'], prod['cantidad'], prod['precio_unitario'], prod['subtotal'], tenant_id))

        cursor.execute("""
            INSERT INTO pagos (id_pedido, metodo, monto, estado)
            VALUES (%s, %s, %s, 'pendiente')
        """, (pedido_id, metodo_pago, order_total))

        conn.commit()
        register_log(f"Public order created: ID #{pedido_id} for tenant {tenant_id}")

        return jsonify({
            "message": "Pedido creado",
            "id_pedido": pedido_id,
            "total": order_total,
            "estado": "pendiente",
            "metodo_pago": metodo_pago
        }), 201

    except Exception as e:
        conn.rollback()
        current_app.logger.error(f"Error creating public order: {e}", exc_info=True)
        return jsonify({"error": "Error processing order"}), 500
