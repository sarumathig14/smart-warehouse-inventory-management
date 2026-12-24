import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Eye,
  CheckCircle2,
  PackageCheck,
  XCircle,
  ClipboardList,
  Trash2,
  Loader2,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { PageHeader, Badge, Modal, Pagination, LoadingState, EmptyState } from '../components/common/UI';
import { formatCurrency, formatDate, formatNumber } from '../utils/format';

const STATUS_BADGE = {
  draft: 'neutral',
  pending: 'warning',
  approved: 'info',
  received: 'success',
  cancelled: 'danger',
};

export default function PurchaseOrdersPage() {
  const { canManage, canOperateStock } = useAuth();
  const toast = useToast();

  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 300);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    supplier_id: '',
    warehouse_id: '',
    order_date: new Date().toISOString().slice(0, 10),
    expected_date: '',
    tax_rate: 18,
    status: 'pending',
    notes: '',
    items: [{ product_id: '', quantity: 10, unit_price: '' }],
  });

  // Detail modal
  const [detail, setDetail] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadLookups = useCallback(async () => {
    try {
      const [sRes, wRes, pRes] = await Promise.all([
        api.get('/suppliers'),
        api.get('/warehouses'),
        api.get('/products?limit=200'),
      ]);
      setSuppliers(sRes.data.data || []);
      setWarehouses(wRes.data.data || []);
      setProducts(pRes.data.data || []);
    } catch {
      // noop
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/purchase-orders', {
        params: { search: debouncedSearch, status: statusFilter, page, limit: 12 },
      });
      setOrders(res.data.data || []);
      setMeta(res.data.meta || null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, page, toast]);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/purchase-orders/${id}`);
      setDetail(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAction = async (id, action) => {
    setActionLoading(true);
    try {
      const res = await api.patch(`/purchase-orders/${id}/status`, { action });
      toast.success(res.data.message);
      loadOrders();
      if (detail?.id === id) {
        openDetail(id);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const updateItem = (idx, field, value) => {
    setForm((prev) => {
      const next = [...prev.items];
      next[idx] = { ...next[idx], [field]: value };
      if (field === 'product_id') {
        const prod = products.find((p) => String(p.id) === String(value));
        if (prod) next[idx].unit_price = prod.unit_price;
      }
      return { ...prev, items: next };
    });
  };

  const addItemRow = () =>
    setForm((prev) => ({ ...prev, items: [...prev.items, { product_id: '', quantity: 1, unit_price: '' }] }));

  const removeItemRow = (idx) =>
    setForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }));

  const subtotal = form.items.reduce(
    (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0),
    0
  );
  const taxAmount = (subtotal * (Number(form.tax_rate) || 0)) / 100;
  const grandTotal = subtotal + taxAmount;

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        supplier_id: Number(form.supplier_id),
        warehouse_id: Number(form.warehouse_id),
        order_date: form.order_date,
        expected_date: form.expected_date,
        tax_rate: Number(form.tax_rate),
        status: form.status,
        notes: form.notes,
        items: form.items.map((it) => ({
          product_id: Number(it.product_id),
          quantity: Number(it.quantity),
          unit_price: Number(it.unit_price),
        })),
      };
      const res = await api.post('/purchase-orders', payload);
      toast.success(res.data.message);
      setCreateOpen(false);
      setForm({
        supplier_id: '',
        warehouse_id: '',
        order_date: new Date().toISOString().slice(0, 10),
        expected_date: '',
        tax_rate: 18,
        status: 'pending',
        notes: '',
        items: [{ product_id: '', quantity: 10, unit_price: '' }],
      });
      loadOrders();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-fade">
      <PageHeader
        title="Purchase Orders"
        subtitle="Create supplier POs, approve orders, and receive stock directly into inventory without duplicates."
        actions={
          canManage && (
            <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
              <Plus size={16} /> Create Purchase Order
            </button>
          )
        }
      />

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-search">
            <Search size={15} />
            <input placeholder="Search PO #, supplier, or warehouse..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <select className="toolbar-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">All Status</option>
            <option value="draft">Draft</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="received">Received</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div className="card-body flush">
          {loading ? (
            <LoadingState />
          ) : orders.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No purchase orders found" description="Create a purchase order to replenish stock from your suppliers." />
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>PO Number</th>
                    <th>Supplier</th>
                    <th>Warehouse</th>
                    <th>Expected Date</th>
                    <th className="text-right">Items / Units</th>
                    <th className="text-right">Total</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((po) => (
                    <tr key={po.id}>
                      <td>
                        <div className="cell-primary font-mono">{po.po_number}</div>
                        <div className="cell-sub">{formatDate(po.order_date)}</div>
                      </td>
                      <td className="font-medium">{po.supplier_name}</td>
                      <td>
                        <div>{po.warehouse_name}</div>
                        <div className="cell-sub font-mono">{po.warehouse_code}</div>
                      </td>
                      <td>{formatDate(po.expected_date)}</td>
                      <td className="text-right">
                        {po.item_count} SKU / <strong>{formatNumber(po.total_units)}</strong>
                      </td>
                      <td className="text-right font-bold">{formatCurrency(po.total_amount)}</td>
                      <td>
                        <Badge variant={STATUS_BADGE[po.status] || 'neutral'}>
                          {po.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button className="btn btn-secondary btn-sm" onClick={() => openDetail(po.id)}>
                            <Eye size={14} /> View
                          </button>
                          {canManage && po.status === 'pending' && (
                            <button
                              className="btn btn-primary btn-sm"
                              disabled={actionLoading}
                              onClick={() => handleAction(po.id, 'approve')}
                            >
                              Approve
                            </button>
                          )}
                          {canOperateStock && po.status === 'approved' && (
                            <button
                              className="btn btn-success btn-sm"
                              disabled={actionLoading}
                              onClick={() => handleAction(po.id, 'receive')}
                            >
                              Receive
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

      {/* Create PO Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Purchase Order"
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button className="btn btn-primary" form="po-form" type="submit" disabled={saving}>
              {saving && <Loader2 size={15} className="spin" />}
              Create Order
            </button>
          </>
        }
      >
        <form id="po-form" onSubmit={handleCreate} className="form-grid">
          <div className="form-group">
            <label className="form-label">Supplier <span className="req">*</span></label>
            <select className="form-control" value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })} required>
              <option value="">Select supplier...</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.company_name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Destination Warehouse <span className="req">*</span></label>
            <select className="form-control" value={form.warehouse_id} onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })} required>
              <option value="">Select warehouse...</option>
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Order Date</label>
            <input type="date" className="form-control" value={form.order_date} onChange={(e) => setForm({ ...form, order_date: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Expected Delivery</label>
            <input type="date" className="form-control" value={form.expected_date} onChange={(e) => setForm({ ...form, expected_date: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Tax Rate (%)</label>
            <input type="number" step="0.01" min="0" max="100" className="form-control" value={form.tax_rate} onChange={(e) => setForm({ ...form, tax_rate: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Initial Status</label>
            <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="pending">Submit for Approval (Pending)</option>
              <option value="draft">Save as Draft</option>
            </select>
          </div>

          <div className="form-group form-col-full">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <label className="form-label">Line Items <span className="req">*</span></label>
              <button type="button" className="btn-link" onClick={addItemRow}>+ Add Line Item</button>
            </div>
            <div className="po-items-box">
              {form.items.map((it, idx) => (
                <div key={idx} className="po-item-row">
                  <select className="form-control" value={it.product_id} onChange={(e) => updateItem(idx, 'product_id', e.target.value)} required>
                    <option value="">Select product...</option>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
                  </select>
                  <input type="number" min="1" className="form-control" placeholder="Qty" value={it.quantity} onChange={(e) => updateItem(idx, 'quantity', e.target.value)} required />
                  <input type="number" step="0.01" min="0" className="form-control" placeholder="Unit Price" value={it.unit_price} onChange={(e) => updateItem(idx, 'unit_price', e.target.value)} required />
                  <div className="font-semibold text-right" style={{ fontSize: 13 }}>
                    {formatCurrency((Number(it.quantity) || 0) * (Number(it.unit_price) || 0))}
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon text-danger"
                    onClick={() => removeItemRow(idx)}
                    disabled={form.items.length === 1}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}

              <div className="po-totals">
                <div className="po-total-row"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
                <div className="po-total-row"><span>Tax ({form.tax_rate}%)</span><span>{formatCurrency(taxAmount)}</span></div>
                <div className="po-total-row grand"><span>Grand Total</span><span>{formatCurrency(grandTotal)}</span></div>
              </div>
            </div>
          </div>

          <div className="form-group form-col-full">
            <label className="form-label">Notes</label>
            <textarea className="form-control" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* PO Detail Modal */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `Purchase Order ${detail.po_number}` : ''}
        size="lg"
        footer={
          detail && (
            <>
              {canManage && ['draft', 'pending'].includes(detail.status) && (
                <button className="btn btn-primary" disabled={actionLoading} onClick={() => handleAction(detail.id, 'approve')}>
                  <CheckCircle2 size={15} /> Approve Order
                </button>
              )}
              {canOperateStock && detail.status === 'approved' && (
                <button className="btn btn-success" disabled={actionLoading} onClick={() => handleAction(detail.id, 'receive')}>
                  <PackageCheck size={15} /> Receive Into Inventory
                </button>
              )}
              {canManage && ['draft', 'pending', 'approved'].includes(detail.status) && (
                <button className="btn btn-danger" disabled={actionLoading} onClick={() => handleAction(detail.id, 'cancel')}>
                  <XCircle size={15} /> Cancel Order
                </button>
              )}
              <button className="btn btn-secondary" onClick={() => setDetail(null)}>Close</button>
            </>
          )
        }
      >
        {detail && (
          <>
            <div className="detail-grid">
              <div><div className="detail-item-label">Status</div><div className="detail-item-value"><Badge variant={STATUS_BADGE[detail.status]}>{detail.status.toUpperCase()}</Badge></div></div>
              <div><div className="detail-item-label">Supplier</div><div className="detail-item-value">{detail.supplier_name}</div></div>
              <div><div className="detail-item-label">Destination Warehouse</div><div className="detail-item-value">{detail.warehouse_name} ({detail.warehouse_code})</div></div>
              <div><div className="detail-item-label">Order / Expected Date</div><div className="detail-item-value">{formatDate(detail.order_date)} → {formatDate(detail.expected_date)}</div></div>
              <div><div className="detail-item-label">Created By</div><div className="detail-item-value">{detail.created_by_name}</div></div>
              <div><div className="detail-item-label">Received By</div><div className="detail-item-value">{detail.received_by_name ? `${detail.received_by_name} (${formatDate(detail.received_date)})` : 'Pending receipt'}</div></div>
            </div>

            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="text-right">Ordered</th>
                  <th className="text-right">Received</th>
                  <th className="text-right">Unit Price</th>
                  <th className="text-right">Line Total</th>
                </tr>
              </thead>
              <tbody>
                {(detail.items || []).map((it) => (
                  <tr key={it.id}>
                    <td><div className="cell-primary">{it.product_name}</div><div className="cell-sub font-mono">{it.sku}</div></td>
                    <td className="text-right font-semibold">{formatNumber(it.quantity)}</td>
                    <td className="text-right">{formatNumber(it.received_quantity)}</td>
                    <td className="text-right">{formatCurrency(it.unit_price)}</td>
                    <td className="text-right font-bold">{formatCurrency(it.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="po-totals" style={{ marginTop: 14 }}>
              <div className="po-total-row"><span>Subtotal</span><span>{formatCurrency(detail.subtotal)}</span></div>
              <div className="po-total-row"><span>Tax ({detail.tax_rate}%)</span><span>{formatCurrency(detail.tax_amount)}</span></div>
              <div className="po-total-row grand"><span>Total Amount</span><span>{formatCurrency(detail.total_amount)}</span></div>
            </div>
            {detail.notes && <p className="text-muted" style={{ marginTop: 12 }}><strong>Notes:</strong> {detail.notes}</p>}
          </>
        )}
      </Modal>
    </div>
  );
}
