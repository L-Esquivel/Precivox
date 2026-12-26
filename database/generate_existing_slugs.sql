-- =============================================================
-- Precivox - Generate slugs for existing tenants
-- Ejecutar en Supabase (SQL Editor)
-- =============================================================

DO $$
DECLARE
    tenant_record RECORD;
    base_slug VARCHAR(100);
    final_slug VARCHAR(100);
    counter INT;
    slug_exists BOOLEAN;
BEGIN
    FOR tenant_record IN
        SELECT id_tenant, nombre FROM tenants WHERE slug IS NULL OR slug = ''
    LOOP
        -- Generar slug base desde el nombre
        base_slug := lower(regexp_replace(
            regexp_replace(
                unaccent(tenant_record.nombre),
                '[^a-z0-9\s-]', '', 'g'
            ),
            '[\s-]+', '-', 'g'
        ));
        base_slug := trim(both '-' FROM base_slug);

        -- Asegurar unicidad
        final_slug := base_slug;
        counter := 1;
        LOOP
            SELECT EXISTS(SELECT 1 FROM tenants WHERE slug = final_slug AND id_tenant != tenant_record.id_tenant)
            INTO slug_exists;
            IF NOT slug_exists THEN
                EXIT;
            END IF;
            final_slug := base_slug || '-' || counter;
            counter := counter + 1;
        END LOOP;

        -- Actualizar el tenant
        UPDATE tenants SET slug = final_slug WHERE id_tenant = tenant_record.id_tenant;
        RAISE NOTICE 'Tenant % (ID: %) asignado slug: %', tenant_record.nombre, tenant_record.id_tenant, final_slug;
    END LOOP;
END $$;

-- =============================================================
-- ✅ Listo. Todos los tenants existentes ahora tienen slug.
-- =============================================================
