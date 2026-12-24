import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  SlidersHorizontal,
  Loader2,
  Download,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { PageHeader, Badge, Modal, Pagination, LoadingState, EmptyState } from '../components/common/UI';
import { formatNumber, formatDateTime } from '../utils/format';
import { exportToCsv } from '../utils/csv';

export default function StockMovementsPage() {
  const { canOperateStock } = useAuth();
  const toast = useToast();

  const [movements, setMovements] = useState([]);
  const [meta, setMeta] = useState(null);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 300);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    movement_type: 'IN',
    product_id: '',
    source_warehouse_id: '',
    destination_warehouse_id: '',
    quantity: '',
    new_quantity: '',
    reason: '',
    notes: '',
  });

  const loadLookups = useCallback(async () => {
    try {
      const [pRes, wRes] = await Promise.all([api.get('/products?limit=200'), api.get('/warehouses')]);
      setProducts(pRes.data.data || []);
      setWarehouses(wRes.data.data || []);
    } catch {
      // noop
    }
  }, []);

  const loadMovements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/stock-movements', {
        params: {
          search: debouncedSearch,
          movement_type: typeFilter,
          warehouse_id: warehouseFilter,
          date_from: dateFrom,
          date_to: dateTo,
          page,
          limit: 15,
        },
      });
      setMovements(res.data.data || []);
      setMeta(res.data.meta || null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, typeFilter, warehouseFilter, dateFrom, dateTo, page, toast]);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    loadMovements();
  }, [loadMovements]);

  const openModalWithType = (movement_type) => {
    setForm({
      movement_type,
      product_id: '',
      source_warehouse_id: '',
      destination_warehouse_id: '',
      quantity: '',
      new_quantity: '',
      reason: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        movement_type: form.movement_type,
        product_id: Number(form.product_id),
        source_warehouse_id: form.source_warehouse_id ? Number(form.source_warehouse_id) : null,
        destination_warehouse_id: form.destination_warehouse_id ? Number(form.destination_warehouse_id) : null,
        reason: form.reason.trim(),
        notes: form.notes.trim(),
      };
      if (form.movement_type === 'ADJUSTMENT') {
        payload.new_quantity = Number(form.new_quantity);
      } else {
        payload.quantity = Number(form.quantity);
      }
      const res = await api.post('/stock-movements', payload);
      toast.success(res.data.message);
      setModalOpen(false);
      loadMovements();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const renderTypeBadge = (type) => {
    const map = {
      IN: { variant: 'success', icon: <ArrowDownLeft size={12} />, label: 'Stock In' },
      OUT: { variant: 'danger', icon: <ArrowUpRight size={12} />, label: 'Stock Out' },
      TRANSFER: { variant: 'info', icon: <ArrowLeftRight size={12} />, label: 'Transfer' },
      ADJUSTMENT: { variant: 'warning', icon: <SlidersHorizontal size={12} />, label: 'Adjustment' },
    };
    const cfg = map[type] || { variant: 'neutral', label: type };
    return (
      <Badge variant={cfg.variant}>
        {cfg.icon} {cfg.label}
      </Badge>
    );
  };

  const handleExport = () => {
    exportToCsv(
      'stock-movements.csv',
      movements.map((m) => ({
        Reference: m.reference_no,
        Date: m.movement_date,
        Type: m.movement_type,
        SKU: m.sku,
        Product: m.product_name,
        Source: m.source_warehouse || '-',
        Destination: m.destination_warehouse || '-',
        Prev_Qty: m.previous_quantity,
        Delta: m.quantity,
        New_Qty: m.new_quantity,
        User: m.performed_by_name,
        Reason: m.reason || '',
      }))
    );
  };

  return (
    <div className="page-fade">
      <PageHeader
        title="Stock Movements"
        subtitle="Audit-safe transactional ledger for stock-in, dispatch, inter-warehouse transfers, and adjustments."
        actions={
          <>
            <button className="btn btn-secondary" onClick={handleExport} disabled={movements.length === 0}>
              <Download size={15} /> Export
            </button>
            {canOperateStock && (
              <>
                <button className="btn btn-success" onClick={() => openModalWithType('IN')}>
                  <ArrowDownLeft size={15} /> Stock In
                </button>
                <button className="btn btn-danger" onClick={() => openModalWithType('OUT')}>
                  <ArrowUpRight size={15} /> Stock Out
                </button>
                <button className="btn btn-primary" onClick={() => openModalWithType('TRANSFER')}>
                  <ArrowLeftRight size={15} /> Transfer
                </button>
                <button className="btn btn-navy" onClick={() => openModalWithType('ADJUSTMENT')}>
                  <Plus size={15} /> Adjust
                </button>
              </>
            )}
          </>
        }
      />

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-search">
            <Search size={15} />
            <input
              placeholder="Search reference #, SKU, product, or reason..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select className="toolbar-select" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
            <option value="">All Types</option>
            <option value="IN">Stock In</option>
            <option value="OUT">Stock Out</option>
            <option value="TRANSFER">Transfer</option>
            <option value="ADJUSTMENT">Adjustment</option>
          </select>
          <select className="toolbar-select" value={warehouseFilter} onChange={(e) => { setWarehouseFilter(e.target.value); setPage(1); }}>
            <option value="">All Warehouses</option>
            {warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} — {w.name}</option>)}
          </select>
          <input type="date" className="toolbar-select" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
          <input type="date" className="toolbar-select" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
        </div>

        <div className="card-body flush">
          {loading ? (
            <LoadingState />
          ) : movements.length === 0 ? (
            <EmptyState icon={ArrowLeftRight} title="No stock movements found" description="Record a stock transaction to populate the audit ledger." />
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Reference &amp; Date</th>
                    <th>Type</th>
                    <th>Product</th>
                    <th>Route</th>
                    <th className="text-right">Prev → New</th>
                    <th className="text-right">Qty</th>
                    <th>Performed By</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div className="cell-primary font-mono">{m.reference_no}</div>
                        <div className="cell-sub">{formatDateTime(m.movement_date)}</div>
                      </td>
                      <td>{renderTypeBadge(m.movement_type)}</td>
                      <td>
                        <div className="cell-primary">{m.product_name}</div>
                        <div className="cell-sub font-mono">{m.sku}</div>
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        {m.movement_type === 'IN' && <span>→ <strong>{m.destination_warehouse_code}</strong></span>}
                        {m.movement_type === 'OUT' && <span><strong>{m.source_warehouse_code}</strong> → Out</span>}
                        {m.movement_type === 'TRANSFER' && <span><strong>{m.source_warehouse_code}</strong> → <strong>{m.destination_warehouse_code}</strong></span>}
                        {m.movement_type === 'ADJUSTMENT' && <span>@ <strong>{m.destination_warehouse_code}</strong></span>}
                      </td>
                      <td className="text-right text-muted font-mono">
                        {formatNumber(m.previous_quantity)} → <strong style={{ color: 'var(--color-navy)' }}>{formatNumber(m.new_quantity)}</strong>
                      </td>
                      <td className="text-right font-bold">
                        <span className={m.movement_type === 'OUT' || m.quantity < 0 ? 'text-danger' : m.movement_type === 'IN' ? 'text-success' : 'text-primary'}>
                          {m.movement_type === 'IN' && m.quantity > 0 ? '+' : ''}
                          {m.movement_type === 'OUT' ? '-' : ''}
                          {formatNumber(m.quantity)}
                        </span>
                      </td>
                      <td>{m.performed_by_name}</td>
                      <td className="text-muted" style={{ maxWidth: 200 }}>{m.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Record Stock Movement — ${form.movement_type}`}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" form="movement-form" type="submit" disabled={saving}>
              {saving && <Loader2 size={15} className="spin" />}
              Execute Transaction
            </button>
          </>
        }
      >
        <form id="movement-form" onSubmit={handleSubmit} className="form-grid">
          <div className="form-group form-col-full">
            <label className="form-label">Movement Type</label>
            <select
              className="form-control"
              value={form.movement_type}
              onChange={(e) => setForm({ ...form, movement_type: e.target.value })}
            >
              <option value="IN">Stock In (Receive / Restock)</option>
              <option value="OUT">Stock Out (Dispatch / Issue)</option>
              <option value="TRANSFER">Stock Transfer (Warehouse to Warehouse)</option>
              <option value="ADJUSTMENT">Stock Adjustment (Physical Count)</option>
            </select>
          </div>

          <div className="form-group form-col-full">
            <label className="form-label">Product <span className="req">*</span></label>
            <select
              className="form-control"
              value={form.product_id}
              onChange={(e) => setForm({ ...form, product_id: e.target.value })}
              required
            >
              <option value="">Select product...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.sku}) — Total: {p.total_quantity}</option>
              ))}
            </select>
          </div>

          {(form.movement_type === 'OUT' || form.movement_type === 'TRANSFER') && (
            <div className="form-group form-col-full">
              <label className="form-label">Source Warehouse <span className="req">*</span></label>
              <select
                className="form-control"
                value={form.source_warehouse_id}
                onChange={(e) => setForm({ ...form, source_warehouse_id: e.target.value })}
                required
              >
                <option value="">Select source warehouse...</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
              </select>
            </div>
          )}

          {['IN', 'TRANSFER', 'ADJUSTMENT'].includes(form.movement_type) && (
            <div className="form-group form-col-full">
              <label className="form-label">
                {form.movement_type === 'ADJUSTMENT' ? 'Warehouse' : 'Destination Warehouse'} <span className="req">*</span>
              </label>
              <select
                className="form-control"
                value={form.destination_warehouse_id}
                onChange={(e) => setForm({ ...form, destination_warehouse_id: e.target.value })}
                required
              >
                <option value="">Select warehouse...</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
              </select>
            </div>
          )}

          {form.movement_type === 'ADJUSTMENT' ? (
            <div className="form-group form-col-full">
              <label className="form-label">New Counted Quantity <span className="req">*</span></label>
              <input
                type="number"
                min="0"
                className="form-control"
                placeholder="Exact verified physical count"
                value={form.new_quantity}
                onChange={(e) => setForm({ ...form, new_quantity: e.target.value })}
                required
              />
            </div>
          ) : (
            <div className="form-group form-col-full">
              <label className="form-label">Quantity <span className="req">*</span></label>
              <input
                type="number"
                min="1"
                className="form-control"
                placeholder="Positive integer quantity"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                required
              />
            </div>
          )}

          <div className="form-group form-col-full">
            <label className="form-label">Reason / Reference</label>
            <input className="form-control" placeholder="e.g. Sales order dispatch, cycle count..." value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </div>
          <div className="form-group form-col-full">
            <label className="form-label">Notes</label>
            <textarea className="form-control" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
