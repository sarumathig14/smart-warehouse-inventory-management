import { useState } from 'react';
import { Save, KeyRound, ShieldCheck, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../services/api';
import { PageHeader, Badge } from '../components/common/UI';
import { getInitials } from '../utils/format';

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    department: user?.department || 'Operations',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [savingPw, setSavingPw] = useState(false);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put('/auth/profile', profile);
      setUser(res.data.data);
      const storage = localStorage.getItem('nexuswms_token') ? localStorage : sessionStorage;
      storage.setItem('nexuswms_user', JSON.stringify(res.data.data));
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwords.new_password.length < 8) {
      return toast.error('New password must be at least 8 characters long.');
    }
    if (passwords.new_password !== passwords.confirm_password) {
      return toast.error('New password and confirmation do not match.');
    }
    setSavingPw(true);
    try {
      await api.put('/auth/change-password', {
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      });
      toast.success('Password changed successfully.');
      setPasswords({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="page-fade">
      <PageHeader title="Account Settings" subtitle="Manage your personal profile, department details, and password security." />

      <div className="grid-2">
        {/* Profile Card */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Profile Information</h3>
            <Badge variant="info"><ShieldCheck size={12} /> {user?.role_display_name || user?.role}</Badge>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 22 }}>
              <div className="avatar avatar-lg">{getInitials(user?.full_name)}</div>
              <div>
                <h4 style={{ fontSize: 18 }}>{user?.full_name}</h4>
                <p className="text-muted">{user?.email}</p>
              </div>
            </div>

            <form onSubmit={handleProfileSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input className="form-control" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input className="form-control" value={user?.email || ''} disabled />
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input className="form-control" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Department</label>
                  <input className="form-control" value={profile.department} onChange={(e) => setProfile({ ...profile, department: e.target.value })} />
                </div>
              </div>
              <div>
                <button className="btn btn-primary" type="submit" disabled={savingProfile}>
                  {savingProfile ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Security Card */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Change Password</h3>
          </div>
          <div className="card-body">
            <p className="text-muted" style={{ marginBottom: 18 }}>
              Use a strong password with at least 8 characters including letters, numbers, and symbols.
            </p>
            <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Current Password</label>
                <input type="password" className="form-control" value={passwords.current_password} onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">New Password</label>
                <input type="password" className="form-control" value={passwords.new_password} onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Confirm New Password</label>
                <input type="password" className="form-control" value={passwords.confirm_password} onChange={(e) => setPasswords({ ...passwords, confirm_password: e.target.value })} required />
              </div>
              <div>
                <button className="btn btn-navy" type="submit" disabled={savingPw}>
                  {savingPw ? <Loader2 size={15} className="spin" /> : <KeyRound size={15} />}
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
