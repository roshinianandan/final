import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';

const ManageUsers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editUser, setEditUser] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [toast, setToast] = useState(null);
  const [formData, setFormData] = useState({
    name: '', email: '', password: '', role: 'student', studentId: '', department: ''
  });

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchUsers = useCallback(async () => {
    try {
      const params = {};
      if (search) params.search = search;
      if (roleFilter) params.role = roleFilter;
      const res = await api.get('/users', { params });
      setUsers(res.data.users);
    } catch {
      showToast('Failed to fetch users', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const openCreate = () => {
    setEditUser(null);
    setFormData({ name: '', email: '', password: '', role: 'student', studentId: '', department: '' });
    setShowModal(true);
  };

  const openEdit = (user) => {
    setEditUser(user);
    setFormData({ name: user.name, email: user.email, password: '', role: user.role, studentId: user.studentId || '', department: user.department || '' });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editUser) {
        const payload = { ...formData };
        if (!payload.password) delete payload.password;
        await api.put(`/users/${editUser._id}`, payload);
        showToast('User updated successfully');
      } else {
        await api.post('/users', formData);
        showToast('User created successfully');
      }
      setShowModal(false);
      fetchUsers();
    } catch (err) {
      showToast(err.response?.data?.message || 'Operation failed', 'error');
    }
  };

  const confirmDelete = (user) => {
    setDeleteTarget(user);
    setShowDeleteModal(true);
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/users/${deleteTarget._id}`);
      showToast('User deleted successfully');
      setShowDeleteModal(false);
      setDeleteTarget(null);
      fetchUsers();
    } catch (err) {
      showToast(err.response?.data?.message || 'Delete failed', 'error');
    }
  };

  const roleBadge = { admin: 'danger', faculty: 'info', student: 'success' };

  return (
    <div className="container page-container">

      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', top: 20, right: 20, zIndex: 9999,
          background: toast.type === 'error' ? '#ff4757' : '#00c896',
          color: '#fff', padding: '0.75rem 1.25rem', borderRadius: 12,
          boxShadow: '0 4px 20px rgba(0,0,0,0.15)', fontWeight: 600, fontSize: '0.875rem'
        }}>
          {toast.type === 'error' ? '❌' : '✅'} {toast.msg}
        </div>
      )}

      <div className="page-header d-flex align-items-center justify-content-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">Manage Users</h1>
          <p className="page-subtitle">Add, edit, and manage system users</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <i className="bi bi-person-plus me-2"></i>Add User
        </button>
      </div>

      {/* Filters */}
      <div className="form-card mb-4">
        <div className="row g-3">
          <div className="col-md-6">
            <div className="input-group">
              <span className="input-group-text bg-white border-end-0">
                <i className="bi bi-search text-muted"></i>
              </span>
              <input
                type="text"
                className="form-control border-start-0"
                placeholder="Search by name, email, or student ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="col-md-3">
            <select className="form-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">All Roles</option>
              <option value="admin">Admin</option>
              <option value="faculty">Faculty</option>
              <option value="student">Student</option>
            </select>
          </div>
          <div className="col-md-3">
            <span className="text-muted small d-flex align-items-center h-100">
              {users.length} user(s) found
            </span>
          </div>
        </div>
      </div>

      <div className="data-table">
        <table className="table table-hover mb-0">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Student ID</th>
              <th>Department</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center py-4"><div className="spinner-border text-primary"></div></td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-5 text-muted">
                <i className="bi bi-people fs-2 d-block mb-2"></i>No users found
              </td></tr>
            ) : users.map(user => (
              <tr key={user._id}>
                <td>
                  <div className="d-flex align-items-center gap-2">
                    <div style={{
                      width: 32, height: 32, borderRadius: '50%', background: '#1a1f71',
                      color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.8rem', fontWeight: 700, flexShrink: 0
                    }}>
                      {user.name?.charAt(0).toUpperCase()}
                    </div>
                    <span className="fw-500">{user.name}</span>
                  </div>
                </td>
                <td className="text-muted" style={{ fontSize: '0.875rem' }}>{user.email}</td>
                <td><span className={`badge bg-${roleBadge[user.role]} text-capitalize`}>{user.role}</span></td>
                <td>{user.studentId || <span className="text-muted">—</span>}</td>
                <td>{user.department || <span className="text-muted">—</span>}</td>
                <td>
                  <span className={`badge ${user.isActive ? 'bg-success' : 'bg-secondary'}`}>
                    {user.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>
                  <div className="d-flex gap-1">
                    <button className="btn btn-sm btn-outline-primary" onClick={() => openEdit(user)} title="Edit">
                      <i className="bi bi-pencil"></i>
                    </button>
                    <button className="btn btn-sm btn-outline-danger" onClick={() => confirmDelete(user)} title="Delete">
                      <i className="bi bi-trash"></i>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  <i className={`bi bi-${editUser ? 'pencil' : 'person-plus'} me-2`}></i>
                  {editUser ? 'Edit User' : 'Add New User'}
                </h5>
                <button className="btn-close" onClick={() => setShowModal(false)}></button>
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Full Name *</label>
                      <input className="form-control" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Email *</label>
                      <input type="email" className="form-control" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Password {editUser ? '(leave blank to keep)' : '*'}</label>
                      <input type="password" className="form-control" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} required={!editUser} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Role *</label>
                      <select className="form-select" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})}>
                        <option value="student">Student</option>
                        <option value="faculty">Faculty</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                    {formData.role === 'student' && (
                      <>
                        <div className="col-md-6">
                          <label className="form-label">Student ID</label>
                          <input className="form-control" value={formData.studentId} onChange={e => setFormData({...formData, studentId: e.target.value})} placeholder="e.g. CS2024001" />
                        </div>
                        <div className="col-md-6">
                          <label className="form-label">Department</label>
                          <input className="form-control" value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})} placeholder="e.g. CSE" />
                        </div>
                      </>
                    )}
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">
                    <i className={`bi bi-${editUser ? 'check2' : 'plus'} me-2`}></i>
                    {editUser ? 'Save Changes' : 'Create User'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ── DELETE CONFIRMATION MODAL (in-app, no browser dialog) ── */}
      {showDeleteModal && deleteTarget && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.55)' }}>
          <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: 420 }}>
            <div className="modal-content" style={{ borderRadius: 16, border: 'none', overflow: 'hidden' }}>
              <div style={{ background: '#fff4f4', padding: '1.5rem 1.5rem 0', textAlign: 'center' }}>
                <div style={{
                  width: 60, height: 60, borderRadius: '50%', background: '#ffe0e0',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.6rem', margin: '0 auto 1rem'
                }}>🗑️</div>
                <h5 style={{ fontWeight: 700, color: '#1a1f71', marginBottom: 8 }}>Delete User</h5>
                <p style={{ color: '#4b5563', fontSize: '0.95rem', marginBottom: 0 }}>
                  Are you sure you want to delete <strong>"{deleteTarget.name}"</strong>?
                  <br />
                  <span style={{ color: '#ff4757', fontSize: '0.85rem' }}>This action cannot be undone.</span>
                </p>
              </div>
              <div className="modal-footer border-0 justify-content-center gap-3 pb-4 pt-3">
                <button
                  className="btn btn-outline-secondary px-4"
                  style={{ borderRadius: 10 }}
                  onClick={() => { setShowDeleteModal(false); setDeleteTarget(null); }}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-danger px-4"
                  style={{ borderRadius: 10 }}
                  onClick={handleDelete}
                >
                  <i className="bi bi-trash me-2"></i>Yes, Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageUsers;