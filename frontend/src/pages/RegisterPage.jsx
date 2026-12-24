import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Box, User, Mail, Lock, Phone, Building2, Loader2, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    department: 'Operations',
    password: '',
    confirm_password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.full_name.trim().length < 2) return setError('Please enter your full name.');
    if (!form.email.trim()) return setError('Please enter a valid email address.');
    if (form.password.length < 8) return setError('Password must be at least 8 characters long.');
    if (form.password !== form.confirm_password) return setError('Passwords do not match.');

    setSubmitting(true);
    try {
      await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        department: form.department.trim(),
        password: form.password,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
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
          <h1 className="auth-hero-title">Join Your Operations Workspace</h1>
          <p className="auth-hero-desc">
            New accounts are provisioned with Warehouse Staff access so you can immediately monitor
            inventory and record stock movements. Administrators can update roles anytime in Users &amp; Roles.
          </p>
        </div>
        <div className="auth-visual-footer">
          <span>Encrypted with bcrypt &amp; signed JWT tokens</span>
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-card page-fade" style={{ maxWidth: 460 }}>
          <div className="auth-card-header">
            <h2>Create your account</h2>
            <p>Start managing warehouse inventory and stock movements.</p>
          </div>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 16 }}>
              <AlertCircle size={17} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Full Name <span className="req">*</span></label>
              <div className="input-with-icon">
                <User size={16} className="left-icon" />
                <input className="form-control" placeholder="e.g. Ananya Rao" value={form.full_name} onChange={handleChange('full_name')} required />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Email Address <span className="req">*</span></label>
              <div className="input-with-icon">
                <Mail size={16} className="left-icon" />
                <input type="email" className="form-control" placeholder="you@company.com" value={form.email} onChange={handleChange('email')} required />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Phone</label>
                <div className="input-with-icon">
                  <Phone size={15} className="left-icon" />
                  <input className="form-control" placeholder="+91 98..." value={form.phone} onChange={handleChange('phone')} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Department</label>
                <div className="input-with-icon">
                  <Building2 size={15} className="left-icon" />
                  <input className="form-control" value={form.department} onChange={handleChange('department')} />
                </div>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Password <span className="req">*</span></label>
              <div className="input-with-icon">
                <Lock size={16} className="left-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-control"
                  placeholder="Minimum 8 characters"
                  value={form.password}
                  onChange={handleChange('password')}
                  style={{ paddingRight: 38 }}
                  required
                />
                <button type="button" className="right-btn" onClick={() => setShowPassword((v) => !v)}>
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Confirm Password <span className="req">*</span></label>
              <div className="input-with-icon">
                <Lock size={16} className="left-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-control"
                  placeholder="Re-enter password"
                  value={form.confirm_password}
                  onChange={handleChange('confirm_password')}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting} style={{ width: '100%' }}>
              {submitting ? <><Loader2 size={16} className="spin" /> Creating Account...</> : 'Create Account'}
            </button>
          </form>

          <div className="auth-switch">
            Already have an account?{' '}
            <Link to="/login" className="btn-link">Sign in</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
