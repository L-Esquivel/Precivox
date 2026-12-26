import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || 'https://precivox-backend.onrender.com/api';

const Storefront = () => {
  const { tenantSlug } = useParams();
  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadStore = async () => {
      if (!tenantSlug) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        setError('');
        const res = await fetch(`${API_URL}/public/storefront/${tenantSlug}`);
        if (!res.ok) throw new Error('Store not found');
        const data = await res.json();
        setStore(data);
      } catch (e) {
        setError('No se pudo cargar la tienda. Verifica que el enlace sea correcto.');
      } finally {
        setLoading(false);
      }
    };

    loadStore();
  }, [tenantSlug, API_URL]);

  if (loading) {
    return (
      <div className="storefront-loading">
        <div className="spinner"></div>
        <p>Cargando tienda...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="storefront-error">
        <h2>⚠️ {error}</h2>
        <p>Si eres el dueño del negocio, configura tu tienda desde el panel de administración.</p>
      </div>
    );
  }

  if (!store) return null;

  const { theme, sections, products } = store;

  const primaryColor = theme?.primary_color || '#6366f1';
  const secondaryColor = theme?.secondary_color || '#a855f7';

  const renderSection = (section) => {
    switch (section.section_type) {
      case 'hero':
        return (
          <section
            key={section.id}
            className="storefront-section hero-section"
            style={{
              backgroundColor: theme?.primary_color || '#6366f1',
              color: '#fff'
            }}
          >
            <div className="hero-container">
              {theme?.logo_url && (
                <img src={theme.logo_url} alt="Logo" className="hero-logo" />
              )}
              <h1 className="hero-title">
                {section.content?.title || theme?.store_name || 'Mi Tienda'}
              </h1>
              <p className="hero-subtitle">
                {section.content?.subtitle || 'Productos hechos con amor'}
              </p>
              {theme?.whatsapp_number && (
                <a
                  href={`https://wa.me/${theme.whatsapp_number.replace(/\D/g, '')}`}
                  className="btn-whatsapp"
                >
                  📱 Contactar por WhatsApp
                </a>
              )}
            </div>
          </section>
        );
      case 'products':
        return (
          <section key={section.id} className="storefront-section products-section">
            <div className="section-header">
              <h2>{section.content?.title || 'Nuestros Productos'}</h2>
              {section.content?.subtitle && <p>{section.content.subtitle}</p>}
            </div>
            <div className="products-grid">
              {products.map((p) => (
                <div key={p.id_producto} className="product-card">
                  <div className="product-image">
                    {p.imagen ? (
                      <img src={p.imagen} alt={p.nombre} />
                    ) : (
                      <div className="product-placeholder">
                        <span>📦</span>
                      </div>
                    )}
                    <span className="product-badge">Nuevo</span>
                  </div>
                  <div className="product-info">
                    <h3>{p.nombre}</h3>
                    {p.descripcion && <p>{p.descripcion}</p>}
                    <div className="product-footer">
                      <span className="product-price">${Number(p.precio).toLocaleString()}</span>
                      <button className="btn-add">Agregar</button>
                    </div>
                  </div>
                </div>
              ))}
              {products.length === 0 && (
                <p className="no-products">No hay productos disponibles en este momento.</p>
              )}
            </div>
          </section>
        );
      case 'contact':
        return (
          <section key={section.id} className="storefront-section contact-section">
            <div className="contact-container">
              <div className="contact-content">
                <h2>{section.content?.title || 'Contáctanos'}</h2>
                {section.content?.subtitle && <p>{section.content.subtitle}</p>}
              </div>
              <div className="contact-details">
                {section.content?.address && (
                  <div className="contact-item">
                    <span className="contact-icon">📍</span>
                    <div>
                      <strong>Dirección</strong>
                      <span>{section.content.address}</span>
                    </div>
                  </div>
                )}
                {section.content?.phone && (
                  <a href={`tel:${section.content.phone.replace(/\D/g, '')}`} className="contact-item">
                    <span className="contact-icon">📞</span>
                    <div>
                      <strong>Teléfono</strong>
                      <span>{section.content.phone}</span>
                    </div>
                  </a>
                )}
                {section.content?.email && (
                  <a href={`mailto:${section.content.email}`} className="contact-item">
                    <span className="contact-icon">✉️</span>
                    <div>
                      <strong>Correo Electrónico</strong>
                      <span>{section.content.email}</span>
                    </div>
                  </a>
                )}
                {section.content?.whatsapp && (
                  <a href={`https://wa.me/${section.content.whatsapp.replace(/\D/g, '')}`} className="contact-item contact-whatsapp">
                    <span className="contact-icon">📱</span>
                    <div>
                      <strong>WhatsApp</strong>
                      <span>{section.content.whatsapp}</span>
                    </div>
                  </a>
                )}
                {section.content?.instagram && (
                  <a href={`https://instagram.com/${section.content.instagram.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer" className="contact-item">
                    <span className="contact-icon">📷</span>
                    <div>
                      <strong>Instagram</strong>
                      <span>{section.content.instagram}</span>
                    </div>
                  </a>
                )}
                {section.content?.facebook && (
                  <a href={`https://facebook.com/${section.content.facebook.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer" className="contact-item">
                    <span className="contact-icon">📘</span>
                    <div>
                      <strong>Facebook</strong>
                      <span>{section.content.facebook}</span>
                    </div>
                  </a>
                )}
                {!section.content?.address && !section.content?.phone && !section.content?.email && !section.content?.whatsapp && !section.content?.instagram && !section.content?.facebook && (
                  <p className="no-contact">Aún no hay información de contacto configurada.</p>
                )}
              </div>
            </div>
          </section>
        );
      case 'gallery':
        return (
          <section key={section.id} className="storefront-section gallery-section">
            <div className="section-header">
              <h2>{section.content?.title || 'Galería'}</h2>
              {section.content?.subtitle && <p>{section.content.subtitle}</p>}
            </div>
            <div className="gallery-grid">
              {section.content?.imageUrl && (
                <div className="gallery-item">
                  <img src={section.content.imageUrl} alt="Galería" />
                </div>
              )}
              {!section.content?.imageUrl && (
                <div className="gallery-empty">
                  <span>🖼️</span>
                  <p>Aún no hay imágenes en la galería.</p>
                </div>
              )}
            </div>
          </section>
        );
      case 'about_us':
        return (
          <section key={section.id} className="storefront-section about-section">
            <div className="about-container">
              <div className="about-content">
                <h2>{section.content?.title || 'Sobre Nosotros'}</h2>
                {section.content?.subtitle && <p>{section.content.subtitle}</p>}
                <p>{section.content?.body || 'Nos apasiona ofrecer lo mejor a nuestros clientes.'}</p>
              </div>
              {section.content?.imageUrl && (
                <div className="about-image">
                  <img src={section.content.imageUrl} alt="Sobre Nosotros" />
                </div>
              )}
            </div>
          </section>
        );
      case 'text_block':
        return (
          <section key={section.id} className="storefront-section text-section">
            <div className="text-container">
              {section.content?.title && <h2>{section.content.title}</h2>}
              <p>{section.content?.body || ''}</p>
            </div>
          </section>
        );
      default:
        return null;
    }
  };

  return (
    <div className="storefront-app" style={{ fontFamily: theme?.font_family || 'Inter, sans-serif' }}>
      <header className="storefront-header">
        {sections.length > 0 ? sections.map(renderSection) : null}
      </header>

      {sections.length === 0 && (
        <div className="storefront-empty">
          <h2>Tienda en construcción</h2>
          <p>Este negocio aún no ha configurado su página pública.</p>
        </div>
      )}

      <footer className="storefront-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <strong>{theme?.store_name || 'Mi Tienda'}</strong>
          </div>
          <p className="footer-copy">
            © {new Date().getFullYear()} {theme?.store_name || 'Mi Tienda'}. Hecho con Precivox.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Storefront;
