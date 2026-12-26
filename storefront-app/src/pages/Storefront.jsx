import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'https://precivox-backend.onrender.com/api';

const Storefront = () => {
  const { tenantSlug } = useParams();
  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadStore = async () => {
      if (!tenantSlug) return;
      try {
        setLoading(true);
        const res = await fetch(`${API_URL}/public/storefront/${tenantSlug}`);
        if (!res.ok) throw new Error('Store not found');
        const data = await res.json();
        setStore(data);
      } catch (e) {
        setError('No se pudo cargar la tienda. Verifica que el enlace sea correcto.');
      } finally {
        setLoading(false);
      }
    }, [tenantSlug]);
    loadStore();
  }, [tenantSlug, API_URL]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', fontFamily: 'system-ui, sans-serif' }}>
        <h2>Cargando tienda...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', fontFamily: 'system-ui, sans-serif', color: '#dc2626' }}>
        <h2>{error}</h2>
      </div>
    );
  }

  if (!store) return null;

  const { theme, sections, products } = store;

  const renderSection = (section) => {
    switch (section.section_type) {
      case 'hero':
        return (
          <section
            key={section.id}
            style={{
              padding: '60px 20px',
              textAlign: 'center',
              backgroundColor: theme?.primary_color || '#667eea',
              color: '#fff'
            }}
          >
            {theme?.logo_url && (
              <img src={theme.logo_url} alt="Logo" style={{ maxHeight: '50px', marginBottom: '16px' }} />
            )}
            <h1 style={{ margin: '0 0 12px', fontSize: '2.5rem', fontWeight: '700' }}>
              {section.content?.title || theme?.store_name || 'Mi Tienda'}
            </h1>
            <p style={{ fontSize: '1.1rem', opacity: 0.9, maxWidth: '600px', margin: '0 auto' }}>
              {section.content?.subtitle || 'Productos hechos con amor'}
            </p>
            {theme?.whatsapp_number && (
              <a
                href={`https://wa.me/${theme.whatsapp_number.replace(/\D/g, '')}`}
                style={{
                  display: 'inline-block',
                  marginTop: '20px',
                  padding: '12px 24px',
                  backgroundColor: '#25d366',
                  color: '#fff',
                  textDecoration: 'none',
                  borderRadius: '6px',
                  fontWeight: '600'
                }}
              >
                📱 Contactar por WhatsApp
              </a>
            )}
          </section>
        );
      case 'products':
        return (
          <section key={section.id} style={{ padding: '40px 20px', maxWidth: '1200px', margin: '0 auto' }}>
            <h2 style={{ textAlign: 'center', color: theme?.primary_color || '#333', marginBottom: '32px', fontSize: '1.75rem' }}>
              {section.content?.title || 'Nuestros Productos'}
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '24px' }}>
              {products.map((p) => (
                <div
                  key={p.id_producto}
                  style={{
                    border: '1px solid #e5e7eb',
                    borderRadius: '10px',
                    padding: '16px',
                    background: '#fff',
                    display: 'flex',
                    flexDirection: 'column'
                  }}
                >
                  {p.imagen ? (
                    <img
                      src={p.imagen}
                      alt={p.nombre}
                      style={{ width: '100%', height: '200px', objectFit: 'cover', borderRadius: '6px', marginBottom: '12px' }}
                    />
                  ) : (
                    <div style={{ width: '100%', height: '200px', background: '#f3f4f6', borderRadius: '6px', marginBottom: '12px' }} />
                  )}
                  <h3 style={{ margin: '0 0 6px', fontSize: '1.1rem', color: '#111827' }}>{p.nombre}</h3>
                  {p.descripcion && (
                    <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: '#6b7280' }}>{p.descripcion}</p>
                  )}
                  <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '1.1rem', fontWeight: '700', color: theme?.primary_color || '#667eea' }}>
                      ${Number(p.precio).toLocaleString()}
                    </span>
                    <button
                      style={{
                        background: theme?.primary_color || '#667eea',
                        color: '#fff',
                        border: 'none',
                        padding: '10px 16px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: '600',
                        fontSize: '0.9rem'
                      }}
                    >
                      Agregar
                    </button>
                  </div>
                </div>
              ))}
              {products.length === 0 && (
                <p style={{ textAlign: 'center', color: '#6b7280', marginTop: '24px' }}>
                  No hay productos disponibles en este momento.
                </p>
              )}
            </div>
          </section>
        );
      case 'contact':
        return (
          <section
            key={section.id}
            style={{
              padding: '40px 20px',
              maxWidth: '800px',
              margin: '0 auto',
              backgroundColor: '#f8fafc',
              borderRadius: '10px'
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: '32px' }}>
              <h2 style={{ color: theme?.primary_color || '#333', margin: '0 0 12px', fontSize: '1.75rem' }}>
                {section.content?.title || 'Contáctanos'}
              </h2>
              {section.content?.subtitle && (
                <p style={{ color: '#6b7280', margin: '0', fontSize: '1rem' }}>{section.content.subtitle}</p>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {section.content?.address && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px', background: '#fff', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                  <span style={{ fontSize: '1.2rem' }}>📍</span>
                  <div>
                    <div style={{ fontWeight: '600', color: '#111827' }}>{t('storefront.contact.address', 'Dirección')}</div>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem' }}>{section.content.address}</div>
                  </div>
                </div>
              )}
              {section.content?.phone && (
                <a
                  href={`tel:${section.content.phone.replace(/\D/g, '')}`}
                  style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px', background: '#fff', borderRadius: '8px', border: '1px solid #e5e7eb', textDecoration: 'none', color: '#111827' }}
                >
                  <span style={{ fontSize: '1.2rem' }}>📞</span>
                  <div>
                    <div style={{ fontWeight: '600', color: '#111827' }}>{t('storefront.contact.phone', 'Teléfono')}</div>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem' }}>{section.content.phone}</div>
                  </div>
                </a>
              )}
              {section.content?.email && (
                <a
                  href={`mailto:${section.content.email}`}
                  style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px', background: '#fff', borderRadius: '8px', border: '1px solid #e5e7eb', textDecoration: 'none', color: '#111827' }}
                >
                  <span style={{ fontSize: '1.2rem' }}>✉️</span>
                  <div>
                    <div style={{ fontWeight: '600', color: '#111827' }}>{t('storefront.contact.email', 'Correo Electrónico')}</div>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem' }}>{section.content.email}</div>
                  </div>
                </a>
              )}
              {section.content?.whatsapp && (
                <a
                  href={`https://wa.me/${section.content.whatsapp.replace(/\D/g, '')}`}
                  style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px', background: '#25d366', borderRadius: '8px', textDecoration: 'none', color: '#fff', fontWeight: '600' }}
                >
                  <span style={{ fontSize: '1.2rem' }}>📱</span>
                  <div>
                    <div style={{ color: '#fff' }}>{t('storefront.contact.whatsapp', 'WhatsApp')}</div>
                    <div style={{ color: '#fff', opacity: 0.9, fontSize: '0.9rem' }}>{section.content.whatsapp}</div>
                  </div>
                </a>
              )}
              {section.content?.instagram && (
                <a
                  href={`https://instagram.com/${section.content.instagram.replace(/^@/, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px', background: '#fff', borderRadius: '8px', border: '1px solid #e5e7eb', textDecoration: 'none', color: '#111827' }}
                >
                  <span style={{ fontSize: '1.2rem' }}>📷</span>
                  <div>
                    <div style={{ fontWeight: '600', color: '#111827' }}>{t('storefront.contact.instagram', 'Instagram')}</div>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem' }}>{section.content.instagram}</div>
                  </div>
                </a>
              )}
              {section.content?.facebook && (
                <a
                  href={`https://facebook.com/${section.content.facebook.replace(/^@/, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px', background: '#fff', borderRadius: '8px', border: '1px solid #e5e7eb', textDecoration: 'none', color: '#111827' }}
                >
                  <span style={{ fontSize: '1.2rem' }}>📘</span>
                  <div>
                    <div style={{ fontWeight: '600', color: '#111827' }}>{t('storefront.contact.facebook', 'Facebook')}</div>
                    <div style={{ color: '#6b7280', fontSize: '0.9rem' }}>{section.content.facebook}</div>
                  </div>
                </a>
              )}
              {!section.content?.address && !section.content?.phone && !section.content?.email && !section.content?.whatsapp && !section.content?.instagram && !section.content?.facebook && (
                <div style={{ textAlign: 'center', color: '#9ca3af', padding: '24px' }}>
                  {t('storefront.contact.no_info', 'Aún no hay información de contacto configurada.')}
                </div>
              )}
            </div>
          </section>
        );
      case 'gallery':
        return (
          <section
            key={section.id}
            style={{
              padding: '40px 20px',
              maxWidth: '1200px',
              margin: '0 auto'
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: '32px' }}>
              <h2 style={{ color: theme?.primary_color || '#333', margin: '0 0 12px', fontSize: '1.75rem' }}>
                {section.content?.title || 'Galería'}
              </h2>
              {section.content?.subtitle && (
                <p style={{ color: '#6b7280', margin: '0', fontSize: '1rem' }}>{section.content.subtitle}</p>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
              {section.content?.imageUrl && (
                <div style={{ position: 'relative', borderRadius: '10px', overflow: 'hidden', background: '#f3f4f6', aspectRatio: '1' }}>
                  <img
                    src={section.content.imageUrl}
                    alt="Galería"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
              )}
              {!section.content?.imageUrl && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200px', background: '#f3f4f6', borderRadius: '10px', color: '#9ca3af' }}>
                  {t('storefront.contact.no_info', 'Aún no hay imágenes en la galería.')}
                </div>
              )}
            </div>
          </section>
        );
      case 'about_us':
        return (
          <section
            key={section.id}
            style={{
              padding: '40px 20px',
              maxWidth: '800px',
              margin: '0 auto',
              backgroundColor: '#f8fafc',
              borderRadius: '10px'
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <h2 style={{ color: theme?.primary_color || '#333', margin: '0 0 12px', fontSize: '1.75rem' }}>
                {section.content?.title || 'Sobre Nosotros'}
              </h2>
              {section.content?.subtitle && (
                <p style={{ color: '#6b7280', margin: '0', fontSize: '1rem' }}>{section.content.subtitle}</p>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '32px' }}>
              {section.content?.imageUrl && (
                <img
                  src={section.content.imageUrl}
                  alt="Sobre Nosotros"
                  style={{ width: '300px', height: '300px', objectFit: 'cover', borderRadius: '10px' }}
                />
              )}
              <div style={{ flex: 1 }}>
                <p style={{ color: '#4b5563', lineHeight: '1.8', fontSize: '1rem' }}>
                  {section.content?.body || 'Nos apasiona ofrecer lo mejor a nuestros clientes.'}
                </p>
              </div>
            </div>
          </section>
        );
      case 'text_block':
        return (
          <section
            key={section.id}
            style={{
              padding: '40px 20px',
              maxWidth: '800px',
              margin: '0 auto',
              textAlign: 'center'
            }}
          >
            {section.content?.title && (
              <h2 style={{ color: theme?.primary_color || '#333', margin: '0 0 12px', fontSize: '1.75rem' }}>
                {section.content.title}
              </h2>
            )}
            <p style={{ color: '#4b5563', lineHeight: '1.8', fontSize: '1rem', maxWidth: '700px', margin: '0 auto' }}>
              {section.content?.body || ''}
            </p>
          </section>
        );
      default:
        return null;
    }
  };

  return (
    <div style={{ fontFamily: theme?.font_family || 'system-ui, sans-serif' }}>
      {/* Header / Hero from sections */}
      <header style={{ position: 'sticky', top: 0, zIndex: 50 }}>
        {sections.length > 0 ? sections.map(renderSection) : null}
      </header>

      {/* Fallback if no sections configured */}
      {sections.length === 0 && (
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
          <h2 style={{ color: '#6b7280' }}>Tienda en construcción</h2>
          <p style={{ color: '#9ca3af' }}>Este negocio aún no ha configurado su página pública.</p>
        </div>
      )}

      <footer
        style={{
          backgroundColor: '#1f2937',
          color: '#9ca3af',
          padding: '32px 20px',
          textAlign: 'center',
          marginTop: '48px'
        }}
      >
        <p style={{ margin: '0 0 8px', fontWeight: '600', color: '#fff' }}>
          {theme?.store_name || 'Mi Tienda'}
        </p>
        <p style={{ margin: '0', fontSize: '0.875rem' }}>
          © {new Date().getFullYear()} {theme?.store_name || 'Mi Tienda'}. Hecho con Precivox.
        </p>
      </footer>
    </div>
  );
};

export default Storefront;
