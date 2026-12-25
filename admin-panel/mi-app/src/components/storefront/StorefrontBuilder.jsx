import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL || 'https://precivox-backend.onrender.com';

const StorefrontBuilder = () => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('theme');
  const [theme, setTheme] = useState({
    primary_color: '#667eea',
    secondary_color: '#764ba2',
    font_family: 'Inter',
    logo_url: '',
    store_name: 'Mi Tienda',
    whatsapp_number: '',
    instagram_url: '',
    facebook_url: ''
  });
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchTheme = async () => {
    try {
      const res = await fetch(`${API_URL}/storefront/theme`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setTheme(data);
      }
    } catch (e) {
      console.error('Error fetching theme', e);
    }
  };

  const fetchSections = async () => {
    try {
      const res = await fetch(`${API_URL}/storefront/sections`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setSections(data);
      }
    } catch (e) {
      console.error('Error fetching sections', e);
    }
  };

  const saveTheme = async () => {
    try {
      const res = await fetch(`${API_URL}/storefront/theme`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(theme)
      });
      if (res.ok) {
        setError('');
        alert(t('storefront.theme_saved') || 'Tema guardado exitosamente');
      } else {
        const err = await res.json();
        setError(err.error || 'Error guardando tema');
      }
    } catch (e) {
      setError('Error de conexión');
    }
  };

  const addSection = async (type) => {
    try {
      const res = await fetch(`${API_URL}/storefront/sections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ section_type: type })
      });
      if (res.ok) {
        const data = await res.json();
        setSections([...sections, data]);
      } else {
        const err = await res.json();
        setError(err.error || 'Error agregando sección');
      }
    } catch (e) {
      setError('Error de conexión');
    }
  };

  const updateSection = async (id, updates) => {
    try {
      const res = await fetch(`${API_URL}/storefront/sections/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(updates)
      });
      if (!res.ok) {
        const err = await res.json();
        setError(err.error || 'Error actualizando sección');
      }
    } catch (e) {
      setError('Error de conexión');
    }
  };

  const deleteSection = async (id) => {
    if (!window.confirm(t('common.confirm_delete') || '¿Eliminar esta sección?')) return;
    try {
      const res = await fetch(`${API_URL}/storefront/sections/${id}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (res.ok) {
        setSections(sections.filter(s => s.id !== id));
      }
    } catch (e) {
      setError('Error de conexión');
    }
  };

  useEffect(() => {
    fetchTheme();
    fetchSections();
    setLoading(false);
  }, []);

  return (
    <div className="storefront-builder" style={{ maxWidth: '1100px', margin: '0 auto', padding: '24px', fontFamily: 'Inter, sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2 style={{ margin: 0, color: '#333' }}>{t('storefront.builder_title') || 'Constructor de Tienda en Línea'}</h2>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            className={activeTab === 'theme' ? 'active' : ''}
            onClick={() => setActiveTab('theme')}
            style={{ padding: '8px 16px', border: '1px solid #ddd', background: activeTab === 'theme' ? '#667eea' : '#fff', color: activeTab === 'theme' ? '#fff' : '#333', borderRadius: '4px', cursor: 'pointer', fontSize: '14px' }}
          >
            {t('storefront.tab_theme') || 'Tema y Marca'}
          </button>
          <button
            className={activeTab === 'sections' ? 'active' : ''}
            onClick={() => setActiveTab('sections')}
            style={{ padding: '8px 16px', border: '1px solid #ddd', background: activeTab === 'sections' ? '#667eea' : '#fff', color: activeTab === 'sections' ? '#fff' : '#333', borderRadius: '4px', cursor: 'pointer', fontSize: '14px' }}
          >
            {t('storefront.tab_sections') || 'Secciones'}
          </button>
          <button
            className={activeTab === 'preview' ? 'active' : ''}
            onClick={() => setActiveTab('preview')}
            style={{ padding: '8px 16px', border: '1px solid #ddd', background: activeTab === 'preview' ? '#667eea' : '#fff', color: activeTab === 'preview' ? '#fff' : '#333', borderRadius: '4px', cursor: 'pointer', fontSize: '14px' }}
          >
            {t('storefront.tab_preview') || 'Vista Previa'}
          </button>
        </div>
      </div>

      {error && <div style={{ background: '#fdecea', color: '#c62828', padding: '12px', borderRadius: '4px', marginBottom: '16px', fontSize: '14px' }}>{error}</div>}

      {activeTab === 'theme' && (
        <div style={{ marginBottom: '30px' }}>
          <h3 style={{ marginTop: 0, color: '#333', fontSize: '18px' }}>{t('storefront.theme_settings') || 'Configuración de Tema'}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '14px', fontWeight: '600', color: '#555' }}>{t('storefront.store_name') || 'Nombre de la tienda'}</label>
              <input
                type="text"
                value={theme.store_name}
                onChange={(e) => setTheme({ ...theme, store_name: e.target.value })}
                style={{ padding: '8px 12px', border: '1px solid #ccc', borderRadius: '4px', fontSize: '14px' }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '14px', fontWeight: '600', color: '#555' }}>{t('storefront.primary_color') || 'Color primario'}</label>
              <input
                type="color"
                value={theme.primary_color}
                onChange={(e) => setTheme({ ...theme, primary_color: e.target.value })}
                style={{ padding: '8px', border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer' }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '14px', fontWeight: '600', color: '#555' }}>{t('storefront.secondary_color') || 'Color secundario'}</label>
              <input
                type="color"
                value={theme.secondary_color}
                onChange={(e) => setTheme({ ...theme, secondary_color: e.target.value })}
                style={{ padding: '8px', border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer' }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '14px', fontWeight: '600', color: '#555' }}>{t('storefont.whatsapp') || 'WhatsApp'}</label>
              <input
                type="text"
                value={theme.whatsapp_number}
                placeholder="+57 300 000 0000"
                onChange={(e) => setTheme({ ...theme, whatsapp_number: e.target.value })}
                style={{ padding: '8px 12px', border: '1px solid #ccc', borderRadius: '4px', fontSize: '14px' }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '14px', fontWeight: '600', color: '#555' }}>{t('storefront.instagram') || 'Instagram'}</label>
              <input
                type="text"
                value={theme.instagram_url}
                onChange={(e) => setTheme({ ...theme, instagram_url: e.target.value })}
                style={{ padding: '8px 12px', border: '1px solid #ccc', borderRadius: '4px', fontSize: '14px' }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '14px', fontWeight: '600', color: '#555' }}>{t('storefront.facebook') || 'Facebook'}</label>
              <input
                type="text"
                value={theme.facebook_url}
                onChange={(e) => setTheme({ ...theme, facebook_url: e.target.value })}
                style={{ padding: '8px 12px', border: '1px solid #ccc', borderRadius: '4px', fontSize: '14px' }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '14px', fontWeight: '600', color: '#555' }}>{t('storefront.logo') || 'Logo'}</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="text"
                  value={theme.logo_url}
                  placeholder="URL del logo (Cloudinary)"
                  onChange={(e) => setTheme({ ...theme, logo_url: e.target.value })}
                  style={{ flex: 1, padding: '8px 12px', border: '1px solid #ccc', borderRadius: '4px', fontSize: '14px' }}
                />
                <button
                  onClick={() => {}}
                  style={{ background: '#f5f5f5', border: '1px dashed #999', padding: '8px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', color: '#555' }}
                >
                  {t('storefront.upload_image') || 'Subir imagen'}
                </button>
              </div>
            </div>
          </div>
          <button
            onClick={saveTheme}
            style={{ background: '#667eea', color: '#fff', border: 'none', padding: '10px 24px', borderRadius: '4px', cursor: 'pointer', fontSize: '14px', marginTop: '16px', fontWeight: '600' }}
          >
            {t('common.save') || 'Guardar Tema'}
          </button>
        </div>
      )}

      {activeTab === 'sections' && (
        <div>
          <h3 style={{ marginTop: 0, color: '#333', fontSize: '18px' }}>{t('storefront.sections') || 'Secciones de la Página'}</h3>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
            <button
              onClick={() => addSection('hero')}
              style={{ background: '#667eea', color: '#fff', border: 'none', padding: '10px 16px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px' }}
            >
              {t('storefront.add_hero') || 'Agregar Hero'}
            </button>
            <button
              onClick={() => addSection('products')}
              style={{ background: '#667eea', color: '#fff', border: 'none', padding: '10px 16px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px' }}
            >
              {t('storefront.add_products') || 'Agregar Productos'}
            </button>
            <button
              onClick={() => addSection('contact')}
              style={{ background: '#667eea', color: '#fff', border: 'none', padding: '10px 16px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px' }}
            >
              {t('storefront.add_contact') || 'Agregar Contacto'}
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '16px' }}>
            {sections.map((section) => (
              <div
                key={section.id}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', border: '1px solid #eee', borderRadius: '6px', background: '#fafafa' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ cursor: 'grab', color: '#999' }}>{'☰'}</span>
                  <span style={{ fontWeight: '600', color: '#333' }}>{section.section_type.charAt(0).toUpperCase() + section.section_type.slice(1)}</span>
                  <span style={{ fontSize: '12px', color: '#999', background: '#eee', padding: '2px 8px', borderRadius: '12px' }}>{t('storefront.order') || 'Orden'}: {section.display_order}</span>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => updateSection(section.id, { is_visible: !section.is_visible })}
                    style={{ background: section.is_visible ? '#4caf50' : '#ff9800', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}
                  >
                    {section.is_visible ? t('common.visible') || 'Visible' : t('common.hidden') || 'Oculto'}
                  </button>
                  <button
                    onClick={() => deleteSection(section.id)}
                    style={{ background: '#e53935', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}
                  >
                    {t('common.delete') || 'Eliminar'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'preview' && (
        <div>
          <h3 style={{ marginTop: 0, color: '#333', fontSize: '18px' }}>{t('storefront.preview') || 'Vista Previa'}</h3>
          <div style={{ border: '1px solid #ddd', borderRadius: '8px', padding: '24px', backgroundColor: '#fff', minHeight: '400px' }}>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              {theme.logo_url ? (
                <img src={theme.logo_url} alt="Logo" style={{ maxHeight: '60px' }} />
              ) : (
                <div style={{ fontSize: '26px', fontWeight: 'bold', color: theme.primary_color || '#333' }}>{theme.store_name || 'Mi Tienda'}</div>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '20px', fontSize: '13px', color: '#666', marginBottom: '32px' }}>
              {theme.whatsapp_number && <span>📱 {theme.whatsapp_number}</span>}
              {theme.instagram_url && <span>📷 Instagram</span>}
              {theme.facebook_url && <span>📘 Facebook</span>}
            </div>
            <hr style={{ border: 'none', borderTop: '1px solid #eee', marginBottom: '24px' }} />
            {sections.map((section, i) => (
              <div key={section.id} style={{ marginBottom: '24px' }}>
                <div style={{ fontWeight: 'bold', marginBottom: '10px', color: theme.primary_color || '#333' }}>
                  {section.section_type.charAt(0).toUpperCase() + section.section_type.slice(1)}
                </div>
                <div style={{ color: '#999', fontSize: '12px', marginBottom: '12px' }}>{t('storefront.section_content') || 'Contenido de la sección'} {i + 1}</div>
              </div>
            ))}
            <div style={{ marginTop: '30px', padding: '20px', backgroundColor: '#f5f5f5', borderRadius: '6px' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '8px', color: '#333' }}>{t('storefront.products_preview') || 'Productos Destacados'}</div>
              <div style={{ color: '#999', fontSize: '13px' }}>{t('storefront.products_preview_desc') || 'Los productos marcados como visibles aparecerán aquí en la tienda pública.'}</div>
            </div>
          </div>
        </div>
      )}

      {loading && <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>{t('common.loading') || 'Cargando...'}</div>}
    </div>
  );
};

export default StorefrontBuilder;
