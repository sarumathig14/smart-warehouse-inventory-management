import { useState, useEffect, useCallback } from 'react';
import { Download, BarChart3, RefreshCw } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, LoadingState, EmptyState } from '../components/common/UI';
import { exportToCsv } from '../utils/csv';
import { formatCurrency, formatNumber } from '../utils/format';

const REPORT_TYPES = [
  { id: 'inventory', label: 'Inventory Report' },
  { id: 'low_stock', label: 'Low-Stock Report' },
  { id: 'out_of_stock', label: 'Out-of-Stock Report' },
  { id: 'movements', label: 'Stock Movements' },
  { id: 'warehouses', label: 'Warehouse Summary' },
  { id: 'purchase_orders', label: 'Purchase Orders' },
];

const CURRENCY_COLS = ['unit_price', 'stock_value', 'total_value', 'subtotal', 'tax_amount', 'total_amount'];
const NUMBER_COLS = ['quantity', 'min_stock_level', 'shortage_units', 'suggested_reorder_qty', 'previous_quantity', 'new_quantity', 'total_units', 'capacity_units', 'sku_count'];

export default function ReportsPage() {
  const toast = useToast();

  const [reportType, setReportType] = useState('inventory');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [warehouses, setWarehouses] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/warehouses').then((r) => setWarehouses(r.data.data || [])).catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports', {
        params: {
          type: reportType,
          date_from: dateFrom,
          date_to: dateTo,
          warehouse_id: warehouseId,
        },
      });
      setRows(res.data.data.rows || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [reportType, dateFrom, dateTo, warehouseId, toast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  const formatHeader = (col) => col.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const formatCell = (col, value) => {
    if (value === null || value === undefined) return '—';
    if (CURRENCY_COLS.includes(col)) return formatCurrency(value);
    if (NUMBER_COLS.includes(col)) return formatNumber(value);
    if (col === 'utilization_pct') return `${value}%`;
    return String(value);
  };

  const handleExportCsv = () => {
    if (rows.length === 0) return;
    exportToCsv(`nexuswms-${reportType}-report.csv`, rows);
    toast.success('CSV report downloaded.');
  };

  return (
    <div className="page-fade">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Generate operational reports from live MySQL records and export to CSV."
        actions={
          <>
            <button className="btn btn-secondary" onClick={loadReport} disabled={loading}>
              <RefreshCw size={15} className={loading ? 'spin' : ''} /> Refresh
            </button>
            <button className="btn btn-primary" onClick={handleExportCsv} disabled={rows.length === 0}>
              <Download size={15} /> Export CSV
            </button>
          </>
        }
      />

      <div className="tabs">
        {REPORT_TYPES.map((rt) => (
          <button
            key={rt.id}
            className={`tab-btn ${reportType === rt.id ? 'active' : ''}`}
            onClick={() => setReportType(rt.id)}
          >
            {rt.label}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="toolbar">
          {reportType !== 'warehouses' && (
            <select className="toolbar-select" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
              <option value="">All Warehouses</option>
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
            </select>
          )}
          {['movements', 'purchase_orders'].includes(reportType) && (
            <>
              <input type="date" className="toolbar-select" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="From date" />
              <input type="date" className="toolbar-select" value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="To date" />
            </>
          )}
          <span className="text-muted" style={{ marginLeft: 'auto', fontSize: 13 }}>
            {rows.length} record(s)
          </span>
        </div>

        <div className="card-body flush">
          {loading ? (
            <LoadingState message="Generating report..." />
          ) : rows.length === 0 ? (
            <EmptyState icon={BarChart3} title="No data for selected filters" description="Try widening your date range or warehouse selection." />
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    {columns.map((col) => (
                      <th key={col} className={CURRENCY_COLS.includes(col) || NUMBER_COLS.includes(col) ? 'text-right' : ''}>
                        {formatHeader(col)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => (
                    <tr key={idx}>
                      {columns.map((col) => (
                        <td
                          key={col}
                          className={`${CURRENCY_COLS.includes(col) || NUMBER_COLS.includes(col) ? 'text-right font-medium' : ''} ${
                            col === 'sku' || col === 'po_number' || col === 'reference_no' || col === 'code' ? 'font-mono' : ''
                          }`}
                        >
                          {formatCell(col, row[col])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
