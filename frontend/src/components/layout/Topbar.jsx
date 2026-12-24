import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  PanelLeftOpen,
  Search,
  Bell,
  ChevronRight,
  ChevronDown,
  User,
  Settings,
  LogOut,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { getInitials, relativeTime } from '../../utils/format';
import { NAV_ITEMS } from './Sidebar';

export default function Topbar({ collapsed, onExpandSidebar, onOpenMobile }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const currentNav = NAV_ITEMS.find((item) => location.pathname.startsWith(item.path));
  const pageTitle = currentNav?.label || 'Dashboard';

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data.notifications || []);
      setUnreadCount(res.data.data.unreadCount || 0);
    } catch {
      // Ignore silent polling errors
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 45000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q) {
      navigate(`/inventory?search=${encodeURIComponent(q)}`);
    }
  };

  const markAsRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // noop
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // noop
    }
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="mobile-menu-btn" onClick={onOpenMobile} aria-label="Open menu">
          <Menu size={18} />
        </button>
        <button
          className={`desktop-expand-btn ${collapsed ? 'visible' : ''}`}
          onClick={onExpandSidebar}
          aria-label="Expand sidebar"
        >
          <PanelLeftOpen size={18} />
        </button>

        <nav className="breadcrumb" aria-label="Breadcrumb">
          <span className="breadcrumb-root">NexusWMS</span>
          <ChevronRight size={14} className="text-subtle" />
          <span className="breadcrumb-current">{pageTitle}</span>
        </nav>
      </div>

      <div className="topbar-center">
        <form className="global-search" onSubmit={handleGlobalSearch}>
          <Search size={16} />
          <input
            type="text"
            placeholder="Search SKU, product, or warehouse..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </form>
      </div>

      <div className="topbar-right">
        {/* Notifications */}
        <div className="dropdown-anchor" ref={notifRef}>
          <button
            className="icon-btn"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
              if (!notifOpen) fetchNotifications();
            }}
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && <span className="notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
          </button>

          {notifOpen && (
            <div className="dropdown-panel notif-panel">
              <div className="dropdown-header">
                <h4>Notifications ({unreadCount})</h4>
                {unreadCount > 0 && (
                  <button className="btn-link" onClick={markAllRead} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <CheckCheck size={14} /> Mark all read
                  </button>
                )}
              </div>
              <div className="notif-list">
                {notifications.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center', color: 'var(--color-text-muted)' }}>
                    All caught up — no alerts right now.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`notif-item ${!n.is_read ? 'unread' : ''}`}
                      onClick={() => !n.is_read && markAsRead(n.id)}
                    >
                      <span className={`notif-dot ${n.severity}`} />
                      <div className="notif-content">
                        <div className="notif-title">{n.title}</div>
                        <div className="notif-msg">{n.message}</div>
                        <div className="notif-time">{relativeTime(n.created_at)}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div className="dropdown-anchor" ref={profileRef}>
          <button
            className="profile-trigger"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
          >
            <div className="avatar">{getInitials(user?.full_name)}</div>
            <div className="profile-info">
              <span className="profile-name">{user?.full_name}</span>
              <span className="profile-role">{user?.role_display_name || user?.role}</span>
            </div>
            <ChevronDown size={15} className="text-subtle" />
          </button>

          {profileOpen && (
            <div className="dropdown-panel">
              <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--color-border)' }}>
                <div className="font-semibold" style={{ color: 'var(--color-navy)' }}>{user?.full_name}</div>
                <div className="text-muted" style={{ fontSize: 12 }}>{user?.email}</div>
              </div>
              <button
                className="dropdown-menu-item"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/settings');
                }}
              >
                <User size={15} /> My Profile
              </button>
              <button
                className="dropdown-menu-item"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/settings');
                }}
              >
                <Settings size={15} /> Account Settings
              </button>
              <div className="dropdown-divider" />
              <button
                className="dropdown-menu-item danger"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
              >
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
