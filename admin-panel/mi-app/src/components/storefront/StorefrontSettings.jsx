import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { storefrontAPI } from '../../services/storefrontAPI';
import { Spinner, Button, Form } from 'react-bootstrap';
import AddSectionModal from './AddSectionModal';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import SectionEditor from './SectionEditor';
import { useAuth } from '../../context/AuthContext';

const StorefrontSettings = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingSection, setEditingSection] = useState(null);
  const [publicUrl, setPublicUrl] = useState('');

  // Helper to get tenant slug from user object or fallback
  const getTenantSlug = () => {
    return user?.tenant_slug || user?.tenant_id?.toString() || '';
  };

  // Store the original sections order to revert on API error
  useEffect(() => {
    const fetchSections = async () => {
      try {
        setLoading(true);
        const data = await storefrontAPI.getSections();
        setSections(data);
        setError(null);
      } catch (err) {
        const apiErrorMsg = err.response?.data?.error;
        const apiError = apiErrorMsg === 'Feature not available: Database is not up to date.'
          ? t('storefront.errors.db_not_ready')
          : apiErrorMsg || t('storefront.errors.load_sections', 'Failed to load storefront sections.');
        setError(apiError);
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    // Build the public URL if we have a slug or tenant_id
    const slug = getTenantSlug();
    if (slug) {
      const configuredUrl = import.meta.env.VITE_PUBLIC_STOREFRONT_URL;
      const currentHost = window.location.hostname;
      const currentProtocol = window.location.protocol;
      const fallbackUrl = `${currentProtocol}//${currentHost}`;
      const storefrontUrl = configuredUrl || fallbackUrl;
      setPublicUrl(`${storefrontUrl.replace(/\/$/, '')}/tienda/${slug}`);
    }

    fetchSections();
  }, [t, user]);

  const handleCreateSection = async (sectionType) => {
    try {
      const newSection = await storefrontAPI.createSection({ section_type: sectionType });
      // Add the new section to the local state to update the UI instantly
      setSections(prevSections => [...prevSections, newSection]);
      setShowAddModal(false); // Close modal on success
    } catch (err) {
      const apiErrorMsg = err.response?.data?.error;
      const apiError = apiErrorMsg === 'Feature not available: Database is not up to date.'
        ? t('storefront.errors.db_not_ready')
        : apiErrorMsg || t('storefront.errors.add_section', 'Failed to add the new section.');
      setError(apiError);
      console.error("Failed to add section", err);
    }
  };

  const handleDeleteSection = async (sectionId) => {
    if (window.confirm(t('storefront.settings.delete_confirm', 'Are you sure you want to delete this section? This cannot be undone.'))) {
      try {
        await storefrontAPI.deleteSection(sectionId);
        // Remove the section from the local state for an instant UI update
        setSections(prevSections => prevSections.filter(section => section.id !== sectionId));
      } catch (err) {
        const apiErrorMsg = err.response?.data?.error;
        const apiError = apiErrorMsg === 'Feature not available: Database is not up to date.'
          ? t('storefront.errors.db_not_ready')
          : apiErrorMsg || t('storefront.errors.delete_section', 'Failed to delete the section.');
        setError(apiError);
        console.error("Failed to delete section", err);
      }
    }
  };

  const handleSaveSection = (updatedSection) => {
    // Update the section in the local state
    setSections(prev =>
      prev.map(s => (s.id === updatedSection.id ? updatedSection : s))
    );
    // Close the editor
    setEditingSection(null);
  };

  const handleViewLive = () => {
    const slug = getTenantSlug();
    if (!slug) {
      Swal.fire({
        icon: 'warning',
        title: 'Sin identificador de tienda',
        text: 'No se pudo obtener el identificador de tu tienda. Contacta al superadministrador para que asigne un slug a tu tenant.',
        confirmButtonText: 'Entendido'
      });
      return;
    }

    // Construir la URL de la tienda pública
    const configuredUrl = import.meta.env.VITE_PUBLIC_STOREFRONT_URL;
    const currentHost = window.location.hostname;
    const currentProtocol = window.location.protocol;
    const fallbackUrl = `${currentProtocol}//${currentHost}`;
    const storefrontUrl = configuredUrl || fallbackUrl;
    const liveUrl = `${storefrontUrl.replace(/\/$/, '')}/tienda/${slug}`;

    // Evitar abrir la misma página actual
    if (liveUrl === window.location.href) {
      Swal.fire({
        icon: 'error',
        title: 'URL incorrecta',
        text: 'La URL generada apunta al mismo panel de administración. Por favor, configura la variable VITE_PUBLIC_STOREFRONT_URL con la URL de tu storefront público.',
        confirmButtonText: 'Entendido'
      });
      return;
    }

    // Intentar abrir en nueva pestaña
    try {
      const link = document.createElement('a');
      link.href = liveUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error('Error opening storefront:', e);
    }

    // Mostrar SweetAlert con la URL para verificar y copiar
    Swal.fire({
      icon: 'info',
      title: 'Tu Tienda Pública',
      html: `
        <div style="text-align: left; font-family: system-ui, sans-serif;">
          <p><strong>URL generada:</strong></p>
          <div style="background: #f3f4f6; padding: 12px; border-radius: 6px; font-family: monospace; font-size: 13px; word-break: break-all; margin: 8px 0;">
            ${liveUrl}
          </div>
          <p style="font-size: 12px; color: #6b7280; margin: 0;">
            Si la página no se abrió automáticamente, copia esta URL y pégala en tu navegador.
          </p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Copiar URL',
      cancelButtonText: 'Cerrar',
      confirmButtonColor: '#667eea'
    }).then((result) => {
      if (result.isConfirmed) {
        navigator.clipboard.writeText(liveUrl).then(() => {
          Swal.fire({ icon: 'success', title: 'Copiado', text: 'URL copiada al portapapeles', timer: 1500, showConfirmButton: false });
        });
      }
    });
  };

  const handleToggleVisibility = async (section) => {
    const originalSections = [...sections];
    const updatedSection = { ...section, is_visible: !section.is_visible };

    // Optimistic UI update for a snappy feel
    setSections(prev =>
      prev.map(s => (s.id === section.id ? updatedSection : s))
    );

    try {
      await storefrontAPI.updateSection(section.id, { is_visible: updatedSection.is_visible });
    } catch (err) {
      setError(t('storefront.errors.update_visibility', 'Failed to update visibility. Reverting.'));
      // Revert to original state on error
      setSections(originalSections);
      console.error("Failed to update visibility", err);
    }
  };

  const onDragEnd = async (result) => {
    const { destination, source } = result;

    if (!destination || destination.index === source.index) {
      return;
    }

    const originalSections = [...sections];
    const reorderedSections = Array.from(sections);
    const [removed] = reorderedSections.splice(source.index, 1);
    reorderedSections.splice(destination.index, 0, removed);

    // Update UI immediately for a snappy feel
    setSections(reorderedSections);

    try {
      const orderedIds = reorderedSections.map(s => s.id);
      await storefrontAPI.reorderSections(orderedIds);
    } catch (err) {
      setError(t('storefront.errors.reorder_section', 'Failed to save the new order. Reverting changes.'));
      setSections(originalSections); // Revert to original order on error
    }
  };
  const renderContent = () => {
    if (loading) {
      return <div className="text-center p-5"><Spinner animation="border" /></div>;
    }

    if (error) {
      return <div className="alert alert-danger">{error}</div>;
    }

    if (sections.length === 0) {
      return (
        <div className="alert alert-info mt-3">
          {t('storefront.settings.noSections', 'You have not configured any sections yet. Start by adding one!')}
        </div>
      );
    }

    return (
      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="sections-list">
          {(provided) => (
            <ul className="list-group mt-3" {...provided.droppableProps} ref={provided.innerRef}>
              {sections.map((section, index) => (
                <Draggable key={section.id} draggableId={String(section.id)} index={index}>
                  {(provided) => (
                    <li
                      className="list-group-item d-flex justify-content-between align-items-center"
                      ref={provided.innerRef}
                      {...provided.draggableProps}
                      {...provided.dragHandleProps}
                    >
                      <div className="d-flex align-items-center">
                        <span className="me-3 text-muted">☰</span>
                        <h5 className="mb-0 text-capitalize">{section.section_type.replace('_', ' ')}</h5>
                      </div>
                      <div>
                        <Form.Check
                          type="switch"
                          id={`visibility-switch-${section.id}`}
                          checked={section.is_visible}
                          onChange={() => handleToggleVisibility(section)}
                          className="d-inline-block me-3"
                          title={section.is_visible ? t('common.visible', 'Visible') : t('common.hidden', 'Hidden')}
                        />
                        <Button variant="outline-secondary" size="sm" className="me-2" onClick={() => setEditingSection(section)} title={t('common.edit', 'Edit')}>
                          {t('common.edit', 'Edit')}
                        </Button>
                        <Button variant="outline-danger" size="sm" onClick={() => handleDeleteSection(section.id)} title={t('common.delete', 'Delete')}>{t('common.delete', 'Delete')}</Button>
                      </div>
                    </li>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </ul>
          )}
        </Droppable>
      </DragDropContext>
    );
  };

  return (
    <div className="d-flex" style={{ height: 'calc(100vh - 56px)' /* Adjust based on your navbar height */ }}>
      <div className="flex-grow-1 p-4 overflow-auto">
        <div className="card shadow-sm">
          <div className="card-header d-flex justify-content-between align-items-center">
            <h3 className="mb-0">{t('storefront.settings.title', 'Storefront Settings')}</h3>
            <div>
              <Button variant="outline-secondary" size="sm" className="me-2" onClick={handleViewLive}>
                {t('storefront.settings.viewLive', 'View Live Page')}
              </Button>
              <button className="btn btn-primary btn-sm" onClick={() => setShowAddModal(true)}>
                {t('storefront.settings.addSection', 'Add Section')}
              </button>
            </div>
          </div>
          <div className="card-body">
            {publicUrl && (
              <div className="alert alert-info mb-3" style={{ fontSize: '0.9rem' }}>
                <div className="d-flex justify-content-between align-items-start">
                  <div>
                    <strong>{t('storefront.settings.public_url', 'Tu Tienda Pública:')}</strong><br />
                    <small className="text-muted">{publicUrl}</small>
                  </div>
                  <button
                    className="btn btn-outline-primary btn-sm ms-3"
                    onClick={() => {
                      navigator.clipboard.writeText(publicUrl);
                      Swal.fire({ icon: 'success', title: 'Copiado', text: 'URL copiada al portapapeles', timer: 1500, showConfirmButton: false });
                    }}
                  >
                    📋 Copiar
                  </button>
                </div>
              </div>
            )}
            <p className="text-muted">{t('storefront.settings.description', 'Manage your public landing page sections and appearance here.')}</p>
            {renderContent()}
          </div>
        </div>

        <AddSectionModal
          show={showAddModal}
          onHide={() => setShowAddModal(false)}
          onConfirm={handleCreateSection}
        />
      </div>
      {editingSection && (
        <SectionEditor
          section={editingSection}
          onClose={() => setEditingSection(null)}
          onSave={handleSaveSection}
        />
      )}
    </div>
  );
};

export default StorefrontSettings;