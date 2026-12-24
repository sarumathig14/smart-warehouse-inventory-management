import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  Boxes,
  ArrowUpDown,
  Download,
  Loader2,
} from 'lucide-react';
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
import { formatCurrency, formatNumber, formatDateTime } from '../utils/format';
import { exportToCsv } from '../utils/csv';

export default function InventoryPage() {
  const { canManage, canOperateStock } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [categories, setCategories] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [categoryId, setCategoryId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [stockStatus, setStockStatus] = useState(searchParams.get('stock_status') || '');
  const [sortBy, setSortBy] = useState('product_name');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 300);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    product_id: '',
    warehouse_id: '',
    quantity: 0,
    min_stock_level: '',
    bin_location: '',
    reason: '',
  });
  const [detailRow, setDetailRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchFilters = useCallback(async () => {
    try {
      const [catRes, whRes, prodRes] = await Promise.all([
        api.get('/categories'),
        api.get('/warehouses'),
        api.get('/products?limit=200'),
      ]);
      setCategories(catRes.data.data || []);
      setWarehouses(whRes.data.data || []);
      setProducts(prodRes.data.data || []);
    } catch {
      // silent
    }
  }, []);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/inventory', {
        params: {
          search: debouncedSearch,
          category_id: categoryId,
          warehouse_id: warehouseId,
          stock_status: stockStatus,
          sort_by: sortBy,
          sort_dir: sortDir,
          page,
          limit: 12,
        },
      });
      setRows(res.data.data || []);
      setMeta(res.data.meta || null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryId, warehouseId, stockStatus, sortBy, sortDir, page, toast]);

  useEffect(() => {
    fetchFilters();
  }, [fetchFilters]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ product_id: '', warehouse_id: '', quantity: 0, min_stock_level: '', bin_location: '', reason: '' });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      product_id: row.product_id,
      warehouse_id: row.warehouse_id,
      quantity: row.quantity,
      min_stock_level: row.min_stock_level ?? '',
      bin_location: row.bin_location || '',
      reason: 'Cycle count adjustment',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/inventory/${editing.id}`, {
          quantity: Number(form.quantity),
          min_stock_level: form.min_stock_level === '' ? null : Number(form.min_stock_level),
          bin_location: form.bin_location.trim(),
          reason: form.reason.trim(),
        });
        toast.success('Inventory record updated.');
      } else {
        await api.post('/inventory', {
          product_id: Number(form.product_id),
          warehouse_id: Number(form.warehouse_id),
          quantity: Number(form.quantity),
          min_stock_level: form.min_stock_level === '' ? null : Number(form.min_stock_level),
          bin_location: form.bin_location.trim(),
        });
        toast.success('Inventory record added.');
      }
      setModalOpen(false);
      fetchInventory();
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
      await api.delete(`/inventory/${deleteTarget.id}`);
      toast.success('Inventory record deleted.');
      setDeleteTarget(null);
      fetchInventory();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const csvRows = rows.map((r) => ({
      SKU: r.sku,
      Product: r.product_name,
      Category: r.category_name,
      Warehouse: `${r.warehouse_name} (${r.warehouse_code})`,
      Bin: r.bin_location || '',
      Quantity: r.quantity,
      Min_Level: r.min_stock_level,
      Unit_Price: r.unit_price,
      Stock_Value: r.stock_value,
      Status: r.stock_status,
    }));
    exportToCsv('inventory-list.csv', csvRows);
  };

  const renderStatus = (status) => {
    if (status === 'out_of_stock') return <Badge variant="danger">Out of Stock</Badge>;
    if (status === 'low_stock') return <Badge variant="warning">Low Stock</Badge>;
    return <Badge variant="success">In Stock</Badge>;
  };

  return (
    <div className="page-fade">
      <PageHeader
        title="Inventory Management"
        subtitle="Track real-time stock quantities, bin locations, and reorder thresholds across all warehouses."
        actions={
          <>
            <button className="btn btn-secondary" onClick={handleExport} disabled={rows.length === 0}>
              <Download size={15} /> Export CSV
            </button>
            {canOperateStock && (
              <button className="btn btn-primary" onClick={openAdd}>
                <Plus size={16} /> Add Inventory
              </button>
            )}
          </>
        }
      />

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-search">
            <Search size={15} />
            <input
              placeholder="Search SKU, product, bin, or warehouse..."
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
            value={warehouseId}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
            ))}
          </select>

          <select
            className="toolbar-select"
            value={stockStatus}
            onChange={(e) => {
              setStockStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Stock Status</option>
            <option value="in_stock">In Stock</option>
            <option value="low_stock">Low Stock</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>
        </div>

        <div className="card-body flush">
          {loading ? (
            <LoadingState />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={Boxes}
              title="No inventory records found"
              description="Adjust your filters or add stock to a warehouse location."
            />
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="sortable" onClick={() => toggleSort('product_name')}>
                      Product <ArrowUpDown size={12} style={{ verticalAlign: 'middle' }} />
                    </th>
                    <th>Category</th>
                    <th className="sortable" onClick={() => toggleSort('warehouse_name')}>
                      Warehouse <ArrowUpDown size={12} style={{ verticalAlign: 'middle' }} />
                    </th>
                    <th>Bin</th>
                    <th className="sortable text-right" onClick={() => toggleSort('quantity')}>
                      Quantity <ArrowUpDown size={12} style={{ verticalAlign: 'middle' }} />
                    </th>
                    <th className="text-right">Min Level</th>
                    <th className="sortable text-right" onClick={() => toggleSort('stock_value')}>
                      Value <ArrowUpDown size={12} style={{ verticalAlign: 'middle' }} />
                    </th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="cell-primary">{r.product_name}</div>
                        <div className="cell-sub font-mono">{r.sku}</div>
                      </td>
                      <td><Badge variant="navy">{r.category_code}</Badge></td>
                      <td>
                        <div>{r.warehouse_name}</div>
                        <div className="cell-sub">{r.warehouse_code}</div>
                      </td>
                      <td className="font-mono">{r.bin_location || '—'}</td>
                      <td className="text-right font-bold">{formatNumber(r.quantity)}</td>
                      <td className="text-right text-muted">{formatNumber(r.min_stock_level)}</td>
                      <td className="text-right font-semibold">{formatCurrency(r.stock_value)}</td>
                      <td>{renderStatus(r.stock_status)}</td>
                      <td>
                        <div className="row-actions">
                          <button className="btn btn-ghost btn-icon" title="View details" onClick={() => setDetailRow(r)}>
                            <Eye size={15} />
                          </button>
                          {canOperateStock && (
                            <button className="btn btn-ghost btn-icon" title="Edit inventory" onClick={() => openEdit(r)}>
                              <Edit2 size={15} />
                            </button>
                          )}
                          {canManage && (
                            <button
                              className="btn btn-ghost btn-icon text-danger"
                              title="Delete"
                              onClick={() => setDeleteTarget(r)}
                            >
                              <Trash2 size={15} />
                            </button>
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

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Inventory — ${editing.sku}` : 'Add Inventory Location'}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" form="inventory-form" type="submit" disabled={saving}>
              {saving && <Loader2 size={15} className="spin" />}
              {editing ? 'Save Changes' : 'Add Record'}
            </button>
          </>
        }
      >
        <form id="inventory-form" onSubmit={handleSave} className="form-grid">
          {!editing && (
            <>
              <div className="form-group form-col-full">
                <label className="form-label">Product <span className="req">*</span></label>
                <select
                  className="form-control"
                  value={form.product_id}
                  onChange={(e) => setForm((f) => ({ ...f, product_id: e.target.value }))}
                  required
                >
                  <option value="">Select product...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                  ))}
                </select>
              </div>
              <div className="form-group form-col-full">
                <label className="form-label">Warehouse <span className="req">*</span></label>
                <select
                  className="form-control"
                  value={form.warehouse_id}
                  onChange={(e) => setForm((f) => ({ ...f, warehouse_id: e.target.value }))}
                  required
                >
                  <option value="">Select warehouse...</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                  ))}
                </select>
              </div>
            </>
          )}
          <div className="form-group">
            <label className="form-label">Quantity <span className="req">*</span></label>
            <input
              type="number"
              min="0"
              className="form-control"
              value={form.quantity}
              onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Min Stock Threshold</label>
            <input
              type="number"
              min="0"
              className="form-control"
              placeholder="Uses product default"
              value={form.min_stock_level}
              onChange={(e) => setForm((f) => ({ ...f, min_stock_level: e.target.value }))}
            />
          </div>
          <div className="form-group form-col-full">
            <label className="form-label">Bin / Rack Location</label>
            <input
              className="form-control"
              placeholder="e.g. A-02-04"
              value={form.bin_location}
              onChange={(e) => setForm((f) => ({ ...f, bin_location: e.target.value }))}
            />
          </div>
          {editing && (
            <div className="form-group form-col-full">
              <label className="form-label">Adjustment Reason</label>
              <input
                className="form-control"
                placeholder="Reason for stock quantity change"
                value={form.reason}
                onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
              />
            </div>
          )}
        </form>
      </Modal>

      {/* Details Modal */}
      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        title="Inventory Record Details"
        footer={<button className="btn btn-secondary" onClick={() => setDetailRow(null)}>Close</button>}
      >
        {detailRow && (
          <>
            <div className="detail-grid">
              <div>
                <div className="detail-item-label">Product Name</div>
                <div className="detail-item-value">{detailRow.product_name}</div>
              </div>
              <div>
                <div className="detail-item-label">SKU</div>
                <div className="detail-item-value font-mono">{detailRow.sku}</div>
              </div>
              <div>
                <div className="detail-item-label">Warehouse</div>
                <div className="detail-item-value">{detailRow.warehouse_name} ({detailRow.warehouse_code})</div>
              </div>
              <div>
                <div className="detail-item-label">Bin Location</div>
                <div className="detail-item-value font-mono">{detailRow.bin_location || 'Unassigned'}</div>
              </div>
              <div>
                <div className="detail-item-label">Available Stock</div>
                <div className="detail-item-value">{formatNumber(detailRow.quantity)} {detailRow.unit_of_measure}</div>
              </div>
              <div>
                <div className="detail-item-label">Min Stock Level</div>
                <div className="detail-item-value">{formatNumber(detailRow.min_stock_level)} {detailRow.unit_of_measure}</div>
              </div>
              <div>
                <div className="detail-item-label">Unit Price</div>
                <div className="detail-item-value">{formatCurrency(detailRow.unit_price)}</div>
              </div>
              <div>
                <div className="detail-item-label">Total Stock Value</div>
                <div className="detail-item-value">{formatCurrency(detailRow.stock_value)}</div>
              </div>
              <div>
                <div className="detail-item-label">Last Restocked</div>
                <div className="detail-item-value">{formatDateTime(detailRow.last_restocked_at)}</div>
              </div>
              <div>
                <div className="detail-item-label">Status</div>
                <div className="detail-item-value">{renderStatus(detailRow.stock_status)}</div>
              </div>
            </div>
            {detailRow.product_description && (
              <p className="text-muted">{detailRow.product_description}</p>
            )}
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Inventory Record"
        message={
          deleteTarget
            ? `Are you sure you want to remove ${deleteTarget.product_name} from ${deleteTarget.warehouse_name}? Only zero-quantity records can be deleted.`
            : ''
        }
      />
    </div>
  );
}
