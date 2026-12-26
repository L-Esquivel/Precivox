import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { tenantsAPI } from '../../services/tenantsService';
import Swal from 'sweetalert2/dist/sweetalert2.js';
import 'sweetalert2/dist/sweetalert2.css';

const TENANT_USER_ROLES = [
  { value: 'admin', labelKey: 'usersList.form.role_admin' },
  { value: 'empleado', labelKey: 'usersList.form.role_employee' },
  { value: 'cliente', labelKey: 'usersList.form.role_customer' },
];

const TenantUserModal = ({ tenant, user = null, onClose, onSaveSuccess }) => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    nombre: '',
    email: '',
    password: '',
    telefono: '',
    direccion: '',
    rol: 'cliente'
  });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const isEditing = !!user;

  useEffect(() => {
    if (user) {
      setFormData({
        nombre: user.nombre || '',
        email: user.email || '',
        password: '',
        telefono: user.telefono || '',
        direccion: user.direccion || '',
        rol: user.rol || 'cliente'
      });
    } else {
      setFormData({
        nombre: '',
        email: '',
        password: '',
        telefono: '',
        direccion: '',
        rol: 'cliente'
      });
    }
  }, [user]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSave = async () => {
    if (!formData.nombre || !formData.email) {
      Swal.fire({ icon: 'warning', title: 'Campos requeridos', text: 'Nombre y correo son obligatorios' });
      return;
    }
    if (!isEditing && !formData.password) {
      Swal.fire({ icon: 'warning', title: 'Campos requeridos', text: 'La contraseña es obligatoria para nuevos usuarios' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        nombre: formData.nombre,
        email: formData.email,
        telefono: formData.telefono,
        direccion: formData.direccion,
        rol: formData.rol
      };
      if (!isEditing && formData.password) {
        payload.password = formData.password;
      }
      if (isEditing && formData.password) {
        payload.password = formData.password;
      }

      if (isEditing && user) {
        await tenantsAPI.updateUser(tenant.id_tenant, user.id_usuario, payload);
      } else {
        await tenantsAPI.createUser(tenant.id_tenant, payload);
      }

      Swal.fire({ icon: 'success', title: t('common.save'), showConfirmButton: false, timer: 1500 });
      onSaveSuccess();
      onClose();
    } catch (error) {
      Swal.fire({ icon: 'error', title: 'Oops...', text: error.message || 'Error al guardar usuario' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">
              {isEditing ? t('tenants.edit_user_title') : t('tenants.add_user_title')}
            </h5>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>
          <div className="modal-body">
            <div className="mb-3">
              <label className="form-label">{t('usersList.form.name')} *</label>
              <input
                type="text"
                className="form-control"
                name="nombre"
                value={formData.nombre}
                onChange={handleChange}
                required
              />
            </div>
            <div className="mb-3">
              <label className="form-label">{t('usersList.form.email')} *</label>
              <input
                type="email"
                className="form-control"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>
            {!isEditing && (
              <div className="mb-3">
                <label className="form-label">{t('usersList.form.password')} *</label>
                <input
                  type="password"
                  className="form-control"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                />
              </div>
            )}
            {isEditing && (
              <div className="mb-3">
                <label className="form-label">{t('usersList.form.password')} (opcional)</label>
                <input
                  type="password"
                  className="form-control"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder={t('usersList.form.password_help')}
                />
              </div>
            )}
            <div className="mb-3">
              <label className="form-label">{t('usersList.form.role')} *</label>
              <select
                className="form-select"
                name="rol"
                value={formData.rol}
                onChange={handleChange}
                required
              >
                {TENANT_USER_ROLES.map(role => (
                  <option key={role.value} value={role.value}>
                    {t(role.labelKey)}
                  </option>
                ))}
              </select>
            </div>
            <div className="mb-3">
              <label className="form-label">{t('usersList.form.phone')}</label>
              <input
                type="tel"
                className="form-control"
                name="telefono"
                value={formData.telefono}
                onChange={handleChange}
              />
            </div>
            <div className="mb-3">
              <label className="form-label">{t('usersList.form.address')}</label>
              <input
                type="text"
                className="form-control"
                name="direccion"
                value={formData.direccion}
                onChange={handleChange}
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSave}
              disabled={saving || loading}
            >
              {saving && <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>}
              {isEditing ? t('usersList.form.update_button') : t('usersList.form.create_button')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TenantUserModal;
