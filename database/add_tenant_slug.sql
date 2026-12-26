-- =============================================================
-- Precivox - Add slug column to tenants table
-- Ejecutar en Supabase (SQL Editor)
-- =============================================================

-- Agregar columna slug si no existe
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS slug VARCHAR(100);

-- Crear índice único para slug
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenants_slug ON tenants(slug);

-- =============================================================
-- ✅ Listo. Los tenants ahora tendrán slug automático.
-- =============================================================
