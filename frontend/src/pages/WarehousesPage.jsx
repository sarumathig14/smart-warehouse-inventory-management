import { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Warehouse, MapPin, Edit2, Eye, Trash2, Loader2, Phone, User } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { PageHeader, Badge, Modal, ConfirmDialog, LoadingState, EmptyState } from '../components/common/UI';
import { formatCurrency, formatNumber } from '../utils/format';

const EMPTY_FORM = {
  name: '',
  code: '',
  location: '',
  city: '',
  state: '',
  country: 'India',
  manager_name: '',
  contact_phone: '',
  capacity_units: 10000,
  status: 'active',
};

export default function WarehousesPage() {
  const { canManage, isAdmin } = useAuth();
  const toast = useToast();

  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadWarehouses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/warehouses', { params: { search: debouncedSearch } });
      setWarehouses(res.data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, toast]);

  useEffect(() => {
    loadWarehouses();
  }, [loadWarehouses]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (w) => {
    setEditing(w);
    setForm({
      name: w.name,
      code: w.code,
      location: w.location,
      city: w.city || '',
      state: w.state || '',
      country: w.country || 'India',
      manager_name: w.manager_name || '',
      contact_phone: w.contact_phone || '',
      capacity_units: w.capacity_units,
      status: w.status,
    });
    setModalOpen(true);
  };

  const openDetail = async (w) => {
    try {
      const res = await api.get(`/warehouses/${w.id}`);
      setDetail(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, capacity_units: Number(form.capacity_units) };
      if (editing) {
        await api.put(`/warehouses/${editing.id}`, payload);
        toast.success('Warehouse updated.');
      } else {
        await api.post('/warehouses', payload);
        toast.success('Warehouse added.');
      }
      setModalOpen(false);
      loadWarehouses();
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
      await api.delete(`/warehouses/${deleteTarget.id}`);
      toast.success('Warehouse deleted.');
      setDeleteTarget(null);
      loadWarehouses();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const totalUnits = warehouses.reduce((s, w) => s + Number(w.total_units || 0), 0);
  const totalCapacity = warehouses.reduce((s, w) => s + Number(w.capacity_units || 0), 0);
  const totalValue = warehouses.reduce((s, w) => s + Number(w.total_value || 0), 0);

  return (
    <div className="page-fade">
      <PageHeader
        title="Warehouses"
        subtitle="Manage storage facilities, capacity limits, managers, and stock distribution."
        actions={
          canManage && (
            <button className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} /> Add Warehouse
            </button>
          )
        }
      />

      <div className="summary-strip">
        <div>
          <div className="summary-strip-label">Total Facilities</div>
          <div className="summary-strip-val">{warehouses.length} Depots</div>
        </div>
        <div>
          <div className="summary-strip-label">Total Stock Stored</div>
          <div className="summary-strip-val">{formatNumber(totalUnits)} units</div>
        </div>
        <div>
          <div className="summary-strip-label">Network Capacity</div>
          <div className="summary-strip-val">{formatNumber(totalCapacity)} units</div>
        </div>
        <div>
          <div className="summary-strip-label">Combined Valuation</div>
          <div className="summary-strip-val">{formatCurrency(totalValue)}</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="toolbar" style={{ borderBottom: 'none' }}>
          <div className="toolbar-search">
            <Search size={15} />
            <input placeholder="Search warehouse name, code, or city..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState />
      ) : warehouses.length === 0 ? (
        <div className="card">
          <EmptyState icon={Warehouse} title="No warehouses found" description="Add your first warehouse depot to assign inventory." />
        </div>
      ) : (
        <div className="grid-cards">
          {warehouses.map((w) => {
            const pct = Number(w.utilization_pct) || 0;
            const barClass = pct >= 85 ? 'danger' : pct >= 60 ? 'warning' : 'success';
            return (
              <div key={w.id} className="wh-card">
                <div className="wh-card-header">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="font-bold" style={{ fontSize: 16, color: 'var(--color-navy)' }}>{w.name}</span>
                    </div>
                    <div className="cell-sub font-mono" style={{ marginTop: 3 }}>{w.code}</div>
                  </div>
                  <Badge variant={w.status === 'active' ? 'success' : w.status === 'maintenance' ? 'warning' : 'danger'}>
                    {w.status}
                  </Badge>
                </div>

                <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={14} className="text-subtle" /> {w.city || w.location}{w.state ? `, ${w.state}` : ''}
                  </div>
                  {w.manager_name && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <User size={14} className="text-subtle" /> {w.manager_name}
                    </div>
                  )}
                  {w.contact_phone && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Phone size={14} className="text-subtle" /> {w.contact_phone}
                    </div>
                  )}
                </div>

                <div className="wh-metrics">
                  <div>
                    <div className="wh-metric-label">SKUs</div>
                    <div className="wh-metric-value">{formatNumber(w.product_count)}</div>
                  </div>
                  <div>
                    <div className="wh-metric-label">Units</div>
                    <div className="wh-metric-value">{formatNumber(w.total_units)}</div>
                  </div>
                  <div>
                    <div className="wh-metric-label">Capacity</div>
                    <div className="wh-metric-value">{formatNumber(w.capacity_units)}</div>
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                    <span className="text-muted font-medium">Capacity Utilization</span>
                    <span className="font-bold" style={{ color: 'var(--color-navy)' }}>{pct}%</span>
                  </div>
                  <div className="progress-track">
                    <div className={`progress-fill ${barClass}`} style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #EEF2F6', paddingTop: 12 }}>
                  <span className="font-semibold" style={{ fontSize: 13, color: 'var(--color-navy)' }}>
                    {formatCurrency(w.total_value)}
                  </span>
                  <div className="row-actions">
                    <button className="btn btn-secondary btn-sm" onClick={() => openDetail(w)}>
                      <Eye size={14} /> View Stock
                    </button>
                    {canManage && (
                      <button className="btn btn-ghost btn-icon" title="Edit warehouse" onClick={() => openEdit(w)}>
                        <Edit2 size={15} />
                      </button>
                    )}
                    {isAdmin && (
                      <button className="btn btn-ghost btn-icon text-danger" title="Delete warehouse" onClick={() => setDeleteTarget(w)}>
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Warehouse' : 'Add Warehouse'}
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" form="warehouse-form" type="submit" disabled={saving}>
              {saving && <Loader2 size={15} className="spin" />}
              {editing ? 'Update Warehouse' : 'Create Warehouse'}
            </button>
          </>
        }
      >
        <form id="warehouse-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">Warehouse Name <span className="req">*</span></label>
            <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Warehouse Code <span className="req">*</span></label>
            <input className="form-control font-mono" placeholder="e.g. WH-HYD-05" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required />
          </div>
          <div className="form-group form-col-full">
            <label className="form-label">Street Address / Location <span className="req">*</span></label>
            <input className="form-control" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">City</label>
            <input className="form-control" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">State</label>
            <input className="form-control" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Manager Name</label>
            <input className="form-control" value={form.manager_name} onChange={(e) => setForm({ ...form, manager_name: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Contact Phone</label>
            <input className="form-control" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Capacity (Units) <span className="req">*</span></label>
            <input type="number" min="1" className="form-control" value={form.capacity_units} onChange={(e) => setForm({ ...form, capacity_units: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="active">Active</option>
              <option value="maintenance">Maintenance</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* Warehouse Detail Modal */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `${detail.name} (${detail.code})` : ''}
        size="lg"
        footer={<button className="btn btn-secondary" onClick={() => setDetail(null)}>Close</button>}
      >
        {detail && (
          <>
            <div className="detail-grid">
              <div><div className="detail-item-label">Address</div><div className="detail-item-value">{detail.location}</div></div>
              <div><div className="detail-item-label">Manager</div><div className="detail-item-value">{detail.manager_name || '—'}</div></div>
              <div><div className="detail-item-label">Total Stock</div><div className="detail-item-value">{formatNumber(detail.total_units)} / {formatNumber(detail.capacity_units)} units ({detail.utilization_pct}%)</div></div>
              <div><div className="detail-item-label">Total Valuation</div><div className="detail-item-value">{formatCurrency(detail.total_value)}</div></div>
            </div>
            <h4 style={{ marginBottom: 10, fontSize: 14 }}>Products Stored in This Warehouse</h4>
            {detail.inventory?.length === 0 ? (
              <p className="text-muted">No inventory assigned to this warehouse yet.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Bin</th>
                    <th className="text-right">Qty</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.inventory.map((it) => (
                    <tr key={it.id}>
                      <td><div className="cell-primary">{it.product_name}</div><div className="cell-sub font-mono">{it.sku}</div></td>
                      <td className="font-mono">{it.bin_location || '—'}</td>
                      <td className="text-right font-bold">{formatNumber(it.quantity)}</td>
                      <td>
                        <Badge variant={it.stock_status === 'out_of_stock' ? 'danger' : it.stock_status === 'low_stock' ? 'warning' : 'success'}>
                          {it.stock_status.replace('_', ' ')}
                        </Badge>
                      </td>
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
        title="Delete Warehouse"
        message={deleteTarget ? `Delete "${deleteTarget.name}"? Only warehouses with zero stock can be removed.` : ''}
      />
    </div>
  );
}
