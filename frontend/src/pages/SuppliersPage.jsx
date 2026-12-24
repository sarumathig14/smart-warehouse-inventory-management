import { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Truck, Edit2, Trash2, Eye, Loader2 } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { PageHeader, Badge, Modal, ConfirmDialog, LoadingState, EmptyState } from '../components/common/UI';
import { formatCurrency, formatDate } from '../utils/format';

const EMPTY_FORM = {
  company_name: '',
  contact_person: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  tax_id: '',
  lead_time_days: 7,
  status: 'active',
  notes: '',
};

export default function SuppliersPage() {
  const { canManage } = useAuth();
  const toast = useToast();

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/suppliers', { params: { search: debouncedSearch } });
      setSuppliers(res.data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, toast]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({
      company_name: s.company_name,
      contact_person: s.contact_person || '',
      email: s.email || '',
      phone: s.phone || '',
      address: s.address || '',
      city: s.city || '',
      tax_id: s.tax_id || '',
      lead_time_days: s.lead_time_days ?? 7,
      status: s.status,
      notes: s.notes || '',
    });
    setModalOpen(true);
  };

  const openDetail = async (s) => {
    try {
      const res = await api.get(`/suppliers/${s.id}`);
      setDetail(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, lead_time_days: Number(form.lead_time_days) };
      if (editing) {
        await api.put(`/suppliers/${editing.id}`, payload);
        toast.success('Supplier updated.');
      } else {
        await api.post('/suppliers', payload);
        toast.success('Supplier added.');
      }
      setModalOpen(false);
      loadSuppliers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await api.delete(`/suppliers/${deleteTarget.id}`);
      toast.success('Supplier deleted.');
      setDeleteTarget(null);
      loadSuppliers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-fade">
      <PageHeader
        title="Suppliers"
        subtitle="Manage vendor contacts, lead times, tax details, and procurement spend."
        actions={
          canManage && (
            <button className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} /> Add Supplier
            </button>
          )
        }
      />

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-search">
            <Search size={15} />
            <input placeholder="Search company, contact, email, or city..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="card-body flush">
          {loading ? (
            <LoadingState />
          ) : suppliers.length === 0 ? (
            <EmptyState icon={Truck} title="No suppliers found" description="Add suppliers to create and track purchase orders." />
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Contact</th>
                    <th>City</th>
                    <th className="text-right">Lead Time</th>
                    <th className="text-right">Orders</th>
                    <th className="text-right">Total Spend</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div className="cell-primary">{s.company_name}</div>
                        <div className="cell-sub font-mono">{s.tax_id || 'No Tax ID'}</div>
                      </td>
                      <td>
                        <div>{s.contact_person || '—'}</div>
                        <div className="cell-sub">{s.email || s.phone || ''}</div>
                      </td>
                      <td>{s.city || '—'}</td>
                      <td className="text-right">{s.lead_time_days} days</td>
                      <td className="text-right font-semibold">{s.total_orders}</td>
                      <td className="text-right font-semibold">{formatCurrency(s.total_spend)}</td>
                      <td><Badge variant={s.status === 'active' ? 'success' : 'neutral'}>{s.status}</Badge></td>
                      <td>
                        <div className="row-actions">
                          <button className="btn btn-ghost btn-icon" title="Details" onClick={() => openDetail(s)}>
                            <Eye size={15} />
                          </button>
                          {canManage && (
                            <>
                              <button className="btn btn-ghost btn-icon" title="Edit" onClick={() => openEdit(s)}>
                                <Edit2 size={15} />
                              </button>
                              <button className="btn btn-ghost btn-icon text-danger" title="Delete" onClick={() => setDeleteTarget(s)}>
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}
                        </div>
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
        title={editing ? 'Edit Supplier' : 'Add Supplier'}
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" form="supplier-form" type="submit" disabled={saving}>
              {saving && <Loader2 size={15} className="spin" />}
              {editing ? 'Update Supplier' : 'Create Supplier'}
            </button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">Company Name <span className="req">*</span></label>
            <input className="form-control" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Contact Person</label>
            <input className="form-control" value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="form-group form-col-full">
            <label className="form-label">Address</label>
            <input className="form-control" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">City</label>
            <input className="form-control" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">GST / Tax ID</label>
            <input className="form-control font-mono" value={form.tax_id} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Lead Time (Days)</label>
            <input type="number" min="0" className="form-control" value={form.lead_time_days} onChange={(e) => setForm({ ...form, lead_time_days: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="form-group form-col-full">
            <label className="form-label">Notes</label>
            <textarea className="form-control" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? detail.company_name : ''}
        size="lg"
        footer={<button className="btn btn-secondary" onClick={() => setDetail(null)}>Close</button>}
      >
        {detail && (
          <>
            <div className="detail-grid">
              <div><div className="detail-item-label">Contact Person</div><div className="detail-item-value">{detail.contact_person || '—'}</div></div>
              <div><div className="detail-item-label">Email</div><div className="detail-item-value">{detail.email || '—'}</div></div>
              <div><div className="detail-item-label">Phone</div><div className="detail-item-value">{detail.phone || '—'}</div></div>
              <div><div className="detail-item-label">Lead Time</div><div className="detail-item-value">{detail.lead_time_days} days</div></div>
              <div><div className="detail-item-label">Address</div><div className="detail-item-value">{detail.address || '—'} {detail.city ? `, ${detail.city}` : ''}</div></div>
              <div><div className="detail-item-label">Tax ID</div><div className="detail-item-value font-mono">{detail.tax_id || '—'}</div></div>
            </div>
            <h4 style={{ fontSize: 14, marginBottom: 10 }}>Recent Purchase Orders</h4>
            {detail.recentOrders?.length === 0 ? (
              <p className="text-muted">No purchase orders with this supplier yet.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr><th>PO #</th><th>Date</th><th>Warehouse</th><th className="text-right">Total</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {detail.recentOrders.map((po) => (
                    <tr key={po.id}>
                      <td className="font-mono font-semibold">{po.po_number}</td>
                      <td>{formatDate(po.order_date)}</td>
                      <td>{po.warehouse_name}</td>
                      <td className="text-right font-semibold">{formatCurrency(po.total_amount)}</td>
                      <td><Badge variant={po.status === 'received' ? 'success' : po.status === 'cancelled' ? 'danger' : 'warning'}>{po.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Supplier"
        message={deleteTarget ? `Delete "${deleteTarget.company_name}"? Suppliers with linked purchase orders cannot be deleted.` : ''}
      />
    </div>
  );
}
