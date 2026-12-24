import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Box,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  BarChart3,
  Boxes,
  ArrowLeftRight,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../services/api';
import { Modal } from '../components/common/UI';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMsg, setForgotMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password, remember);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    setForgotLoading(true);
    setForgotMsg('');
    try {
      const res = await api.post('/auth/forgot-password', { email: forgotEmail.trim() });
      setForgotMsg(res.data.message);
    } catch (err) {
      setForgotMsg(getErrorMessage(err));
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Left Brand Showcase */}
      <section className="auth-visual">
        <div className="auth-visual-glow" />
        <div className="brand-mark" style={{ position: 'relative', zIndex: 2 }}>
          <div className="brand-icon" style={{ width: 42, height: 42 }}>
            <Box size={22} strokeWidth={2.4} />
          </div>
          <div className="brand-text">
            <span className="brand-title" style={{ fontSize: 19 }}>NexusWMS</span>
            <span className="brand-subtitle">Smart Warehouse Platform</span>
          </div>
        </div>

        <div className="auth-visual-content">
          <div className="auth-eyebrow">
            <ShieldCheck size={14} /> Real-Time Stock Intelligence
          </div>
          <h1 className="auth-hero-title">
            Precision Warehouse Control, Built for Speed.
          </h1>
          <p className="auth-hero-desc">
            Monitor multi-warehouse stock levels, automate purchase order replenishment,
            prevent stockouts, and track every inventory movement with transactional MySQL accuracy.
          </p>

          <div className="auth-features">
            <div className="auth-feature-card">
              <Boxes size={20} color="#06B6D4" />
              <h4>Multi-Warehouse Sync</h4>
              <p>Live SKU visibility, bin locations, and capacity utilization across every depot.</p>
            </div>
            <div className="auth-feature-card">
              <ArrowLeftRight size={20} color="#60A5FA" />
              <h4>ACID Stock Ledger</h4>
              <p>Transactional stock-in, stock-out, transfer, and audit-safe adjustments.</p>
            </div>
            <div className="auth-feature-card">
              <BarChart3 size={20} color="#34D399" />
              <h4>Actionable Analytics</h4>
              <p>Real-time valuation, low-stock forecasting, and one-click CSV reporting.</p>
            </div>
            <div className="auth-feature-card">
              <ShieldCheck size={20} color="#FBBF24" />
              <h4>Role-Based Access</h4>
              <p>Granular permissions for Admins, Warehouse Managers, Staff, and Viewers.</p>
            </div>
          </div>
        </div>

        <div className="auth-visual-footer">
          <span>Smart Warehouse Inventory & Stock Intelligence Management System</span>
          <span>Local MySQL • Secure JWT</span>
        </div>
      </section>

      {/* Right Login Card */}
      <section className="auth-form-panel">
        <div className="auth-card page-fade">
          <div className="auth-card-header">
            <h2>Welcome back</h2>
            <p>Sign in to access your warehouse operations dashboard.</p>
          </div>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 18 }}>
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email Address</label>
              <div className="input-with-icon">
                <Mail size={16} className="left-icon" />
                <input
                  id="login-email"
                  type="email"
                  className="form-control"
                  placeholder="admin@smartwarehouse.local"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">Password</label>
              <div className="input-with-icon">
                <Lock size={16} className="left-icon" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-control"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  style={{ paddingRight: 38 }}
                  required
                />
                <button
                  type="button"
                  className="right-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="auth-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                Remember me
              </label>
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  setForgotEmail(email);
                  setForgotMsg('');
                  setForgotOpen(true);
                }}
              >
                Forgot password?
              </button>
            </div>

            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting} style={{ width: '100%', marginTop: 4 }}>
              {submitting ? (
                <>
                  <Loader2 size={17} className="spin" /> Signing in...
                </>
              ) : (
                'Sign In to Dashboard'
              )}
            </button>
          </form>

          <div className="auth-switch">
            Don't have an account?{' '}
            <Link to="/register" className="btn-link">
              Create account
            </Link>
          </div>

          <div className="auth-demo-box">
            <strong>Default Local Admin (after <code>npm run db:init</code>):</strong>
            <div style={{ marginTop: 4 }}>
              Email: <code>admin@smartwarehouse.local</code><br />
              Password: <code>Admin@12345</code>
            </div>
          </div>
        </div>
      </section>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset Password"
        size="sm"
        footer={
          <button className="btn btn-secondary" onClick={() => setForgotOpen(false)}>
            Close
          </button>
        }
      >
        <p className="text-muted" style={{ marginBottom: 14 }}>
          Enter your registered email address to request a password reset from your system administrator.
        </p>
        <form onSubmit={handleForgotSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            type="email"
            className="form-control"
            placeholder="name@company.com"
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary" disabled={forgotLoading}>
            {forgotLoading ? <Loader2 size={15} className="spin" /> : null}
            Submit Request
          </button>
        </form>
        {forgotMsg && (
          <div className="alert alert-info" style={{ marginTop: 14 }}>
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{forgotMsg}</span>
          </div>
        )}
      </Modal>
    </div>
  );
}
