import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { usuariosService } from '../../services/usuariosService';
import UsuarioForm from './UsuarioForm';
// Assuming you have a CSS file for this component
import './UsuariosList.css';

const ALLOWED_ROLES_BY_CREATOR = {
  superadmin: ['cliente', 'empleado', 'admin'],
  admin: ['cliente', 'empleado', 'admin'],
  cliente: ['cliente']
};

const UsuariosList = () => {
  const { t } = useTranslation();
  const { user: authUser } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState('');

  // Determinar qué roles puede crear el usuario autenticado
  const creatorRole = authUser?.rol || 'cliente';
  const allowedRoles = ALLOWED_ROLES_BY_CREATOR[creatorRole] || ['cliente'];

  useEffect(() => {
    const loadUsers = async () => {
      try {
        setLoading(true);
        const data = await usuariosService.getUsers();
        setUsuarios(data);
      } catch (err) {
        setError(t('usersList.errors.load_users'));
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadUsers();
  }, [t]);

  const handleOpenModal = (user = null) => {
    setIsEditing(!!user);
    setCurrentUser(user || { nombre: '', email: '', password: '', rol: allowedRoles[0] });
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setCurrentUser(null);
    setError('');
  };

  const handleSave = async (formData) => {
    try {
      if (isEditing && currentUser?.id_usuario) {
        await usuariosService.updateUser(currentUser.id_usuario, formData);
      } else {
        await usuariosService.createUser(formData);
      }
      setShowModal(false);
      setCurrentUser(null);
      setError('');
      // Recargar lista para reflejar cambios
      const data = await usuariosService.getUsers();
      setUsuarios(data);
    } catch (err) {
      setError(err.message || t('usersList.errors.save_user'));
    }
  };

  if (loading) {
    return <div className="loading">{t('common.loading')}</div>;
  }

  if (error) {
    return <div className="alert alert-danger">{error}</div>;
  }

  return (
    <div className="usuarios-container">
      <div className="usuarios-header">
        <h2>{t('usersList.title')}</h2>
        <button className="btn-primary" onClick={() => handleOpenModal()}>{t('usersList.add_user')}</button>
      </div>

      <div className="usuarios-table">
        <table>
          <thead>
            <tr>
              <th>{t('usersList.table.name')}</th>
              <th>{t('usersList.table.email')}</th>
              <th>{t('usersList.table.role')}</th>
              <th>{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.length > 0 ? (
              usuarios.map(user => (
                <tr key={user.id_usuario}>
                  <td>{user.nombre}</td>
                  <td>{user.email}</td>
                  <td><span className={`role-badge role-${user.rol}`}>{user.rol}</span></td>
                  <td className="actions">
                    <button className="btn-edit" onClick={() => handleOpenModal(user)}>{t('common.edit')}</button>
                    <button className="btn-delete">{t('common.delete')}</button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="4" className="no-data">{t('common.no_data')}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>{isEditing ? t('usersList.edit_user') : t('usersList.add_user')}</h3>
              <button onClick={handleCloseModal} className="close-button">&times;</button>
            </div>
            <UsuarioForm
              user={currentUser}
              allowedRoles={allowedRoles}
              onSubmit={handleSave}
              onClose={handleCloseModal}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default UsuariosList;
