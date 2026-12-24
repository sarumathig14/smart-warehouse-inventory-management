import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Boxes,
  Package,
  Tags,
  Warehouse,
  ArrowLeftRight,
  Truck,
  ClipboardList,
  BarChart3,
  Users,
  Settings,
  LogOut,
  PanelLeftClose,
  Box,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const NAV_ITEMS = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, section: 'Overview' },
  { label: 'Inventory', path: '/inventory', icon: Boxes, section: 'Operations' },
  { label: 'Products', path: '/products', icon: Package, section: 'Operations' },
  { label: 'Categories', path: '/categories', icon: Tags, section: 'Operations' },
  { label: 'Warehouses', path: '/warehouses', icon: Warehouse, section: 'Operations' },
  { label: 'Stock Movements', path: '/stock-movements', icon: ArrowLeftRight, section: 'Operations' },
  { label: 'Suppliers', path: '/suppliers', icon: Truck, section: 'Procurement' },
  { label: 'Purchase Orders', path: '/purchase-orders', icon: ClipboardList, section: 'Procurement' },
  { label: 'Reports & Analytics', path: '/reports', icon: BarChart3, section: 'Intelligence' },
  { label: 'Users & Roles', path: '/users', icon: Users, section: 'Administration', roles: ['admin'] },
  { label: 'Settings', path: '/settings', icon: Settings, section: 'Administration' },
];

export default function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { hasRole, logout } = useAuth();
  const navigate = useNavigate();

  const visibleItems = NAV_ITEMS.filter((item) => !item.roles || hasRole(...item.roles));
  const sections = [...new Set(visibleItems.map((i) => i.section))];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      <div className="sidebar-brand">
        <div className="brand-mark">
          <div className="brand-icon">
            <Box size={20} strokeWidth={2.4} />
          </div>
          <div className="brand-text">
            <span className="brand-title">NexusWMS</span>
            <span className="brand-subtitle">Stock Intelligence</span>
          </div>
        </div>
        <button
          className="sidebar-toggle"
          onClick={onToggleCollapse}
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
        >
          <PanelLeftClose size={16} />
        </button>
      </div>

      <nav className="sidebar-nav" aria-label="Primary navigation">
        {sections.map((section) => (
          <div key={section}>
            <div className="nav-section-label">{section}</div>
            {visibleItems
              .filter((item) => item.section === section)
              .map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={onCloseMobile}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={18} strokeWidth={2} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button
          className="nav-item logout-btn"
          onClick={handleLogout}
          title={collapsed ? 'Logout' : undefined}
        >
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}
