import { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Edit2, Trash2, Tags, Eye, Loader2 } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { PageHeader, Badge, Modal, ConfirmDialog, LoadingState, EmptyState } from '../components/common/UI';
import { formatCurrency, formatNumber } from '../utils/format';

export default function CategoriesPage() {
  const { canManage } = useAuth();
  const toast = useToast();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/categories', { params: { search: debouncedSearch } });
      setCategories(res.data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, toast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', description: '' });
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({ name: cat.name, code: cat.code, description: cat.description || '' });
    setModalOpen(true);
  };

  const openDetail = async (cat) => {
    try {
      const res = await api.get(`/categories/${cat.id}`);
      setDetail(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/categories/${editing.id}`, form);
        toast.success('Category updated.');
      } else {
        await api.post('/categories', form);
        toast.success('Category created.');
      }
      setModalOpen(false);
      loadCategories();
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
      await api.delete(`/categories/${deleteTarget.id}`);
      toast.success('Category deleted.');
      setDeleteTarget(null);
      loadCategories();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-fade">
      <PageHeader
        title="Categories"
        subtitle="Organize products into structured groups for cleaner stock reporting and analytics."
        actions={
          canManage && (
            <button className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} /> Add Category
            </button>
          )
        }
      />

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-search">
            <Search size={15} />
            <input placeholder="Search category name or code..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="card-body flush">
          {loading ? (
            <LoadingState />
          ) : categories.length === 0 ? (
            <EmptyState icon={Tags} title="No categories found" description="Create categories to classify your warehouse products." />
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Category Name</th>
                    <th>Code</th>
                    <th>Description</th>
                    <th className="text-right">Products</th>
                    <th className="text-right">Total Units</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={c.id}>
                      <td className="cell-primary">{c.name}</td>
                      <td><Badge variant="navy">{c.code}</Badge></td>
                      <td className="text-muted" style={{ maxWidth: 320 }}>{c.description || '—'}</td>
                      <td className="text-right font-semibold">{formatNumber(c.product_count)}</td>
                      <td className="text-right font-bold">{formatNumber(c.total_stock)}</td>
                      <td>
                        <div className="row-actions">
                          <button className="btn btn-ghost btn-icon" title="View products" onClick={() => openDetail(c)}>
                            <Eye size={15} />
                          </button>
                          {canManage && (
                            <>
                              <button className="btn btn-ghost btn-icon" title="Edit" onClick={() => openEdit(c)}>
                                <Edit2 size={15} />
                              </button>
                              <button className="btn btn-ghost btn-icon text-danger" title="Delete" onClick={() => setDeleteTarget(c)}>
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
        title={editing ? 'Edit Category' : 'Add Category'}
        size="sm"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" form="category-form" type="submit" disabled={saving}>
              {saving && <Loader2 size={15} className="spin" />}
              {editing ? 'Save Changes' : 'Create Category'}
            </button>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Category Name <span className="req">*</span></label>
            <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Category Code <span className="req">*</span></label>
            <input className="form-control font-mono" placeholder="e.g. ELEC" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `${detail.name} (${detail.code})` : ''}
        footer={<button className="btn btn-secondary" onClick={() => setDetail(null)}>Close</button>}
      >
        {detail && (
          <>
            <p className="text-muted" style={{ marginBottom: 14 }}>{detail.description || 'No description provided.'}</p>
            {detail.products?.length === 0 ? (
              <p className="text-muted">No products are assigned to this category yet.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th className="text-right">Price</th>
                    <th className="text-right">Total Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.products.map((p) => (
                    <tr key={p.id}>
                      <td className="cell-primary">{p.name}</td>
                      <td className="font-mono">{p.sku}</td>
                      <td className="text-right">{formatCurrency(p.unit_price)}</td>
                      <td className="text-right font-bold">{formatNumber(p.total_quantity)}</td>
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
        title="Delete Category"
        message={deleteTarget ? `Delete "${deleteTarget.name}"? Deletion is blocked if active products belong to this category.` : ''}
      />
    </div>
  );
}
