import { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Edit2, Users as UsersIcon, Loader2, Shield } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { PageHeader, Badge, Modal, LoadingState, EmptyState } from '../components/common/UI';
import { formatDateTime, getInitials } from '../utils/format';

const EMPTY_FORM = {
  full_name: '',
  email: '',
  password: '',
  role_id: '',
  phone: '',
  department: 'Operations',
  is_active: true,
};

const ROLE_BADGE = {
  admin: 'danger',
  warehouse_manager: 'info',
  staff: 'cyan',
  viewer: 'neutral',
};

export default function UsersPage() {
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, rRes] = await Promise.all([
        api.get('/users', { params: { search: debouncedSearch, role_id: roleFilter } }),
        api.get('/users/roles'),
      ]);
      setUsers(uRes.data.data || []);
      setRoles(rRes.data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, roleFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, role_id: roles.find((r) => r.name === 'staff')?.id || roles[0]?.id || '' });
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      full_name: u.full_name,
      email: u.email,
      password: '',
      role_id: u.role_id,
      phone: u.phone || '',
      department: u.department || 'Operations',
      is_active: u.is_active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, role_id: Number(form.role_id) };
      if (editing) {
        await api.put(`/users/${editing.id}`, payload);
        toast.success('User updated successfully.');
      } else {
        await api.post('/users', payload);
        toast.success('User created successfully.');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-fade">
      <PageHeader
        title="Users & Roles"
        subtitle="Manage team accounts, assign role-based permissions, and control active access."
        actions={
          <button className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Add User
          </button>
        }
      />

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-search">
            <Search size={15} />
            <input placeholder="Search name, email, or department..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="toolbar-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="">All Roles</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.display_name}</option>)}
          </select>
        </div>

        <div className="card-body flush">
          {loading ? (
            <LoadingState />
          ) : users.length === 0 ? (
            <EmptyState icon={UsersIcon} title="No users found" />
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Department</th>
                    <th>Role</th>
                    <th>Last Login</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div className="avatar">{getInitials(u.full_name)}</div>
                          <div>
                            <div className="cell-primary">{u.full_name}</div>
                            <div className="cell-sub">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>{u.department || '—'}</td>
                      <td>
                        <Badge variant={ROLE_BADGE[u.role] || 'neutral'}>
                          <Shield size={11} /> {u.role_display_name}
                        </Badge>
                      </td>
                      <td className="text-muted">{formatDateTime(u.last_login_at)}</td>
                      <td>
                        <Badge variant={u.is_active ? 'success' : 'danger'}>
                          {u.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="text-right">
                        <button className="btn btn-secondary btn-sm" onClick={() => openEdit(u)}>
                          <Edit2 size={13} /> Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit User — ${editing.full_name}` : 'Create New User'}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" form="user-form" type="submit" disabled={saving}>
              {saving && <Loader2 size={15} className="spin" />}
              {editing ? 'Save Changes' : 'Create User'}
            </button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">Full Name <span className="req">*</span></label>
            <input className="form-control" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Email <span className="req">*</span></label>
            <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Role <span className="req">*</span></label>
            <select className="form-control" value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })} required>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.display_name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Department</label>
            <input className="form-control" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">{editing ? 'New Password (optional)' : 'Password *'}</label>
            <input
              type="password"
              className="form-control"
              placeholder={editing ? 'Leave blank to keep current' : 'Minimum 8 characters'}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required={!editing}
            />
          </div>
          <div className="form-group form-col-full">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              />
              Account is active and permitted to sign in
            </label>
          </div>
        </form>
      </Modal>
    </div>
  );
}
