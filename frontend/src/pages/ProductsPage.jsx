import { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Edit2, Trash2, Eye, Package, Loader2 } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import {
  PageHeader,
  Badge,
  Modal,
  ConfirmDialog,
  Pagination,
  LoadingState,
  EmptyState,
} from '../components/common/UI';
import { formatCurrency, formatNumber } from '../utils/format';

const EMPTY_FORM = {
  name: '',
  sku: '',
  description: '',
  category_id: '',
  unit_of_measure: 'pcs',
  unit_price: '',
  min_stock_level: 10,
  status: 'active',
  warehouse_id: '',
  initial_quantity: 0,
  bin_location: '',
};

export default function ProductsPage() {
  const { canManage } = useAuth();
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState(null);
  const [categories, setCategories] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 300);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [detail, setDetail] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadLookups = useCallback(async () => {
    try {
      const [cRes, wRes] = await Promise.all([api.get('/categories'), api.get('/warehouses')]);
      setCategories(cRes.data.data || []);
      setWarehouses(wRes.data.data || []);
    } catch {
      // noop
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/products', {
        params: { search: debouncedSearch, category_id: categoryId, status, page, limit: 12 },
      });
      setProducts(res.data.data || []);
      setMeta(res.data.meta || null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryId, status, page, toast]);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name,
      sku: p.sku,
      description: p.description || '',
      category_id: p.category_id,
      unit_of_measure: p.unit_of_measure || 'pcs',
      unit_price: p.unit_price,
      min_stock_level: p.min_stock_level,
      status: p.status,
      warehouse_id: '',
      initial_quantity: 0,
      bin_location: '',
    });
    setModalOpen(true);
  };

  const openDetail = async (p) => {
    try {
      const res = await api.get(`/products/${p.id}`);
      setDetail(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        category_id: Number(form.category_id),
        unit_price: Number(form.unit_price),
        min_stock_level: Number(form.min_stock_level),
        warehouse_id: form.warehouse_id ? Number(form.warehouse_id) : null,
        initial_quantity: Number(form.initial_quantity) || 0,
      };
      if (editing) {
        await api.put(`/products/${editing.id}`, payload);
        toast.success('Product updated successfully.');
      } else {
        await api.post('/products', payload);
        toast.success('Product created successfully.');
      }
      setModalOpen(false);
      loadProducts();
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
      await api.delete(`/products/${deleteTarget.id}`);
      toast.success('Product deleted.');
      setDeleteTarget(null);
      loadProducts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-fade">
      <PageHeader
        title="Product Catalog"
        subtitle="Manage SKU definitions, categories, pricing, and minimum reorder levels."
        actions={
          canManage && (
            <button className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} /> Add Product
            </button>
          )
        }
      />

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-search">
            <Search size={15} />
            <input
              placeholder="Search by product name or SKU..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className="toolbar-select"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            className="toolbar-select"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="discontinued">Discontinued</option>
          </select>
        </div>

        <div className="card-body flush">
          {loading ? (
            <LoadingState />
          ) : products.length === 0 ? (
            <EmptyState icon={Package} title="No products found" description="Create your first product SKU to begin tracking inventory." />
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Category</th>
                    <th className="text-right">Unit Price</th>
                    <th className="text-right">Total Stock</th>
                    <th className="text-right">Min Level</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div className="cell-primary">{p.name}</div>
                        <div className="cell-sub">{p.warehouse_count} warehouse(s) • {p.unit_of_measure}</div>
                      </td>
                      <td className="font-mono">{p.sku}</td>
                      <td><Badge variant="navy">{p.category_name}</Badge></td>
                      <td className="text-right font-medium">{formatCurrency(p.unit_price)}</td>
                      <td className="text-right font-bold">{formatNumber(p.total_quantity)}</td>
                      <td className="text-right text-muted">{formatNumber(p.min_stock_level)}</td>
                      <td>
                        <Badge variant={p.status === 'active' ? 'success' : p.status === 'inactive' ? 'warning' : 'danger'}>
                          {p.status}
                        </Badge>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button className="btn btn-ghost btn-icon" title="View stock breakdown" onClick={() => openDetail(p)}>
                            <Eye size={15} />
                          </button>
                          {canManage && (
                            <>
                              <button className="btn btn-ghost btn-icon" title="Edit product" onClick={() => openEdit(p)}>
                                <Edit2 size={15} />
                              </button>
                              <button className="btn btn-ghost btn-icon text-danger" title="Delete" onClick={() => setDeleteTarget(p)}>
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
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Product' : 'Add New Product'}
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" form="product-form" type="submit" disabled={saving}>
              {saving && <Loader2 size={15} className="spin" />}
              {editing ? 'Update Product' : 'Create Product'}
            </button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">Product Name <span className="req">*</span></label>
            <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Unique SKU <span className="req">*</span></label>
            <input className="form-control font-mono" placeholder="e.g. SKU-EL-1099" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Category <span className="req">*</span></label>
            <select className="form-control" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} required>
              <option value="">Select category...</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Unit of Measure</label>
            <input className="form-control" placeholder="pcs, box, roll, kg" value={form.unit_of_measure} onChange={(e) => setForm({ ...form, unit_of_measure: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Unit Price (INR) <span className="req">*</span></label>
            <input type="number" step="0.01" min="0" className="form-control" value={form.unit_price} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Minimum Stock Level <span className="req">*</span></label>
            <input type="number" min="0" className="form-control" value={form.min_stock_level} onChange={(e) => setForm({ ...form, min_stock_level: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="discontinued">Discontinued</option>
            </select>
          </div>
          <div className="form-group form-col-full">
            <label className="form-label">Description</label>
            <textarea className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>

          {!editing && (
            <>
              <div className="form-col-full" style={{ borderTop: '1px solid var(--color-border)', paddingTop: 12 }}>
                <strong style={{ fontSize: 13, color: 'var(--color-navy)' }}>Optional: Assign Initial Warehouse Stock</strong>
              </div>
              <div className="form-group">
                <label className="form-label">Warehouse</label>
                <select className="form-control" value={form.warehouse_id} onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })}>
                  <option value="">Assign later...</option>
                  {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Opening Quantity</label>
                <input type="number" min="0" className="form-control" value={form.initial_quantity} onChange={(e) => setForm({ ...form, initial_quantity: e.target.value })} disabled={!form.warehouse_id} />
              </div>
              <div className="form-group form-col-full">
                <label className="form-label">Bin Location</label>
                <input className="form-control" placeholder="e.g. A-01-02" value={form.bin_location} onChange={(e) => setForm({ ...form, bin_location: e.target.value })} disabled={!form.warehouse_id} />
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Product Detail Modal */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `${detail.name} (${detail.sku})` : ''}
        size="lg"
        footer={<button className="btn btn-secondary" onClick={() => setDetail(null)}>Close</button>}
      >
        {detail && (
          <>
            <div className="detail-grid">
              <div>
                <div className="detail-item-label">Category</div>
                <div className="detail-item-value">{detail.category_name}</div>
              </div>
              <div>
                <div className="detail-item-label">Unit Price</div>
                <div className="detail-item-value">{formatCurrency(detail.unit_price)} / {detail.unit_of_measure}</div>
              </div>
              <div>
                <div className="detail-item-label">Total Stock Across Warehouses</div>
                <div className="detail-item-value">{formatNumber(detail.total_quantity)} {detail.unit_of_measure}</div>
              </div>
              <div>
                <div className="detail-item-label">Default Min Stock</div>
                <div className="detail-item-value">{formatNumber(detail.min_stock_level)} {detail.unit_of_measure}</div>
              </div>
            </div>
            {detail.description && <p className="text-muted" style={{ marginBottom: 16 }}>{detail.description}</p>}

            <h4 style={{ marginBottom: 10, fontSize: 14 }}>Stock Breakdown by Warehouse</h4>
            {detail.stockByWarehouse?.length === 0 ? (
              <p className="text-muted">Not assigned to any warehouse yet.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Warehouse</th>
                    <th>Bin</th>
                    <th className="text-right">Quantity</th>
                    <th className="text-right">Min Level</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.stockByWarehouse.map((s) => (
                    <tr key={s.id}>
                      <td><div className="cell-primary">{s.warehouse_name}</div><div className="cell-sub">{s.warehouse_code}</div></td>
                      <td className="font-mono">{s.bin_location || '—'}</td>
                      <td className="text-right font-bold">{formatNumber(s.quantity)}</td>
                      <td className="text-right text-muted">{formatNumber(s.min_stock_level)}</td>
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
        title="Delete Product"
        message={deleteTarget ? `Delete "${deleteTarget.name}" (${deleteTarget.sku})? Products with historical movements or POs cannot be deleted.` : ''}
      />
    </div>
  );
}
