import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import '../styles/auth.css';
import { GoogleLogin } from '@react-oauth/google';


export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [needsOtp, setNeedsOtp] = useState(false);
  const [otp, setOtp] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

 const { login, verifyOtp, resendOtp, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      if (err.response?.data?.requiresVerification) {
        setNeedsOtp(true);
        setInfoMessage('Account not verified yet. Sending a fresh 6-digit OTP...');
        await resendOtp(email).catch(() => {});
        setInfoMessage(`Enter the 6-digit OTP sent to ${email}`);
      } else {
        setError(err.response?.data?.message || 'Login failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await verifyOtp(email, otp);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      {!needsOtp ? (
        <form onSubmit={handleSubmit} className="auth-card">
          <h2 className="auth-title">Welcome Back</h2>
          <p className="auth-subtitle">Sign in to your Kanban workspace</p>

          {error && <div className="auth-error">{error}</div>}

          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="auth-input"
          />

          <div className="password-wrapper">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="auth-input"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="password-toggle-btn"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <button type="submit" disabled={loading} className="auth-button">
  {loading ? 'Signing in...' : 'Log In'}
</button>

<div style={{ textAlign: 'center', fontSize: '12px', color: '#4a6358', fontWeight: 600 }}>
  OR
</div>

<div style={{ display: 'flex', justifyContent: 'center' }}>
  <GoogleLogin
    onSuccess={async (credentialResponse) => {
      setError('');
      try {
        await loginWithGoogle(credentialResponse.credential);
        navigate('/dashboard');
      } catch (err) {
        setError(err.response?.data?.message || 'Google sign-in failed');
      }
    }}
    onError={() => setError('Google sign-in was cancelled or failed')}
    shape="pill"
    text="continue_with"
  />
</div>


          <p className="auth-footer">
            Don't have an account? <Link to="/register">Register</Link>
          </p>
        </form>
      ) : (
        <form onSubmit={handleVerifySubmit} className="auth-card">
          <h2 className="auth-title">Verify Your Email</h2>
          <p className="auth-subtitle">{infoMessage}</p>

          {error && <div className="auth-error">{error}</div>}

          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="Enter 6-digit OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
            required
            className="auth-input"
            style={{
              textAlign: 'center',
              fontSize: '20px',
              fontWeight: 700,
              letterSpacing: '6px',
            }}
          />

                  <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '13px',
              marginTop: '4px',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setNeedsOtp(false);
                setOtp('');
                setError('');
                setInfoMessage('');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                background: 'none',
                border: 'none',
                color: '#4a6358',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={14} /> Back to Login
            </button>

            <button
              type="button"
              onClick={async () => {
                setError('');
                try {
                  const res = await resendOtp(email);
                  setInfoMessage(res.message || 'New OTP sent!');
                } catch (err) {
                  setError(err.response?.data?.message || 'Failed to resend OTP');
                }
              }}
              style={{
                background: 'none',
                border: 'none',
                color: '#2d6a4f',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Resend OTP
            </button>
          </div>

        </form>
      )}
    </div>
  );
}
