import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Boxes,
  AlertTriangle,
  XCircle,
  Warehouse,
  ClipboardList,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  SlidersHorizontal,
  RefreshCw,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import api, { getErrorMessage } from '../services/api';
import { PageHeader, StatCard, Badge, LoadingState, EmptyState } from '../components/common/UI';
import { formatCurrency, formatNumber, formatDate, relativeTime } from '../utils/format';

const CHART_COLORS = ['#2563EB', '#06B6D4', '#14213D', '#10B981', '#F59E0B', '#6366F1'];

const PO_BADGE_MAP = {
  draft: 'neutral',
  pending: 'warning',
  approved: 'info',
  received: 'success',
  cancelled: 'danger',
};

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard');
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !data) {
    return <LoadingState message="Loading live warehouse intelligence..." />;
  }

  const stats = data?.stats || {};
  const categoryData = (data?.categoryDistribution || []).filter((c) => Number(c.total_quantity) > 0);
  const movementTrends = data?.movementTrends || [];
  const recentMovements = data?.recentMovements || [];
  const lowStockAlerts = data?.lowStockAlerts || [];
  const recentPOs = data?.recentPurchaseOrders || [];
  const warehouseSummary = data?.warehouseSummary || [];

  const movementIcon = (type) => {
    if (type === 'IN') return <ArrowDownLeft size={16} />;
    if (type === 'OUT') return <ArrowUpRight size={16} />;
    if (type === 'TRANSFER') return <ArrowLeftRight size={16} />;
    return <SlidersHorizontal size={16} />;
  };

  return (
    <div className="page-fade">
      <PageHeader
        title="Operations Dashboard"
        subtitle="Real-time warehouse stock health, movement trends, and procurement activity."
        actions={
          <>
            <button className="btn btn-secondary" onClick={loadDashboard} disabled={loading}>
              <RefreshCw size={15} className={loading ? 'spin' : ''} /> Refresh
            </button>
            <Link to="/stock-movements" className="btn btn-primary">
              <ArrowLeftRight size={15} /> Record Movement
            </Link>
          </>
        }
      />

      {error && (
        <div className="alert alert-danger" style={{ marginBottom: 20 }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* 6 KPI Stat Cards */}
      <div className="stats-grid">
        <StatCard
          label="Total Products"
          value={formatNumber(stats.total_products)}
          hint="Active SKUs in catalog"
          icon={Package}
          tone="navy"
        />
        <StatCard
          label="Stock Quantity"
          value={formatNumber(stats.total_stock_quantity)}
          hint={formatCurrency(stats.total_inventory_value)}
          icon={Boxes}
          tone="blue"
        />
        <StatCard
          label="Low Stock"
          value={formatNumber(stats.low_stock_items)}
          hint="At or below threshold"
          icon={AlertTriangle}
          tone="warning"
        />
        <StatCard
          label="Out of Stock"
          value={formatNumber(stats.out_of_stock_items)}
          hint="Immediate reorder needed"
          icon={XCircle}
          tone="danger"
        />
        <StatCard
          label="Warehouses"
          value={formatNumber(stats.total_warehouses)}
          hint="Active storage depots"
          icon={Warehouse}
          tone="cyan"
        />
        <StatCard
          label="Pending POs"
          value={formatNumber(stats.pending_purchase_orders)}
          hint="Draft, pending & approved"
          icon={ClipboardList}
          tone="success"
        />
      </div>

      {/* Charts Row */}
      <div className="grid-charts">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Stock Movement Overview</h3>
              <p className="card-subtitle">Inbound vs outbound unit volume over the past 30 days</p>
            </div>
            <Link to="/reports" className="btn-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Full Report <ArrowRight size={14} />
            </Link>
          </div>
          <div className="card-body" style={{ height: 300 }}>
            {movementTrends.length === 0 ? (
              <EmptyState icon={ArrowLeftRight} title="No movements recorded yet" description="Record stock-in or stock-out operations to see trend analytics." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={movementTrends} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: 10,
                      boxShadow: '0 8px 20px rgba(20,33,61,0.08)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                  <Bar dataKey="stock_in" name="Stock In" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="stock_out" name="Stock Out" fill="#06B6D4" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="transfers" name="Transfers" fill="#14213D" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Inventory Distribution</h3>
              <p className="card-subtitle">Total stocked units grouped by category</p>
            </div>
          </div>
          <div className="card-body" style={{ height: 300 }}>
            {categoryData.length === 0 ? (
              <EmptyState icon={Boxes} title="No inventory yet" description="Add products and assign warehouse quantities to view distribution." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="total_quantity"
                    nameKey="name"
                    cx="50%"
                    cy="46%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {categoryData.map((entry, idx) => (
                      <Cell key={entry.id} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => [`${formatNumber(val)} units`, 'Quantity']}
                    contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0' }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11.5 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Low Stock Alerts & Recent Stock Activity */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Low-Stock &amp; Stockout Alerts</h3>
              <p className="card-subtitle">Items requiring replenishment attention</p>
            </div>
            <Link to="/inventory?stock_status=low_stock" className="btn-link">View Inventory</Link>
          </div>
          <div className="card-body flush">
            {lowStockAlerts.length === 0 ? (
              <EmptyState icon={Boxes} title="All stock levels healthy" description="No SKUs are currently below their minimum threshold." />
            ) : (
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Warehouse</th>
                      <th className="text-right">Qty / Min</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lowStockAlerts.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div className="cell-primary">{item.product_name}</div>
                          <div className="cell-sub font-mono">{item.sku}</div>
                        </td>
                        <td>
                          <div>{item.warehouse_name}</div>
                          <div className="cell-sub">{item.warehouse_code}</div>
                        </td>
                        <td className="text-right font-semibold">
                          {formatNumber(item.quantity)} / <span className="text-muted">{formatNumber(item.min_stock_level)}</span>
                        </td>
                        <td>
                          <Badge variant={item.stock_status === 'out_of_stock' ? 'danger' : 'warning'}>
                            {item.stock_status === 'out_of_stock' ? 'Out of Stock' : 'Low Stock'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Recent Stock Activities</h3>
              <p className="card-subtitle">Latest transactional ledger updates</p>
            </div>
            <Link to="/stock-movements" className="btn-link">All Movements</Link>
          </div>
          <div className="card-body flush">
            {recentMovements.length === 0 ? (
              <EmptyState icon={ArrowLeftRight} title="No recent activities" description="Movements will appear here as stock is updated." />
            ) : (
              <div className="activity-list">
                {recentMovements.map((m) => (
                  <div key={m.id} className="activity-item">
                    <div className={`activity-badge-icon ${m.movement_type}`}>{movementIcon(m.movement_type)}</div>
                    <div className="activity-main">
                      <div className="activity-title">{m.product_name}</div>
                      <div className="activity-meta">
                        <span className="font-mono">{m.reference_no}</span> • {m.performed_by_name}
                        {m.destination_warehouse ? ` → ${m.destination_warehouse_code}` : ''}
                      </div>
                    </div>
                    <div className="activity-right">
                      <div
                        className={`font-bold ${
                          m.movement_type === 'IN'
                            ? 'text-success'
                            : m.movement_type === 'OUT'
                            ? 'text-danger'
                            : 'text-primary'
                        }`}
                      >
                        {m.movement_type === 'IN' ? '+' : m.movement_type === 'OUT' ? '-' : ''}
                        {formatNumber(m.quantity)}
                      </div>
                      <div className="cell-sub">{relativeTime(m.movement_date)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Warehouse Stock Summary & Recent POs */}
      <div className="grid-2" style={{ marginBottom: 0 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Warehouse Stock Summary</h3>
              <p className="card-subtitle">Unit volume &amp; capacity utilization by facility</p>
            </div>
            <Link to="/warehouses" className="btn-link">Manage</Link>
          </div>
          <div className="card-body flush">
            {warehouseSummary.length === 0 ? (
              <EmptyState icon={Warehouse} title="No warehouses configured" />
            ) : (
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Warehouse</th>
                      <th className="text-right">SKUs</th>
                      <th className="text-right">Units</th>
                      <th style={{ minWidth: 140 }}>Utilization</th>
                    </tr>
                  </thead>
                  <tbody>
                    {warehouseSummary.map((wh) => {
                      const pct = Number(wh.utilization_pct) || 0;
                      const barClass = pct >= 85 ? 'danger' : pct >= 60 ? 'warning' : '';
                      return (
                        <tr key={wh.id}>
                          <td>
                            <div className="cell-primary">{wh.name}</div>
                            <div className="cell-sub">{wh.code} • {wh.city || 'N/A'}</div>
                          </td>
                          <td className="text-right">{formatNumber(wh.sku_count)}</td>
                          <td className="text-right font-semibold">{formatNumber(wh.total_units)}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div className="progress-track">
                                <div className={`progress-fill ${barClass}`} style={{ width: `${Math.min(100, pct)}%` }} />
                              </div>
                              <span style={{ fontSize: 12, fontWeight: 600, minWidth: 36, textAlign: 'right' }}>{pct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Recent Purchase Orders</h3>
              <p className="card-subtitle">Latest supplier procurement requests</p>
            </div>
            <Link to="/purchase-orders" className="btn-link">View All</Link>
          </div>
          <div className="card-body flush">
            {recentPOs.length === 0 ? (
              <EmptyState icon={ClipboardList} title="No purchase orders yet" />
            ) : (
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>PO Number</th>
                      <th>Supplier</th>
                      <th className="text-right">Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentPOs.map((po) => (
                      <tr key={po.id}>
                        <td>
                          <div className="cell-primary font-mono">{po.po_number}</div>
                          <div className="cell-sub">{formatDate(po.order_date)}</div>
                        </td>
                        <td>
                          <div>{po.supplier_name}</div>
                          <div className="cell-sub">{po.warehouse_code} • {po.item_count} item(s)</div>
                        </td>
                        <td className="text-right font-semibold">{formatCurrency(po.total_amount)}</td>
                        <td>
                          <Badge variant={PO_BADGE_MAP[po.status] || 'neutral'}>
                            {po.status.toUpperCase()}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
