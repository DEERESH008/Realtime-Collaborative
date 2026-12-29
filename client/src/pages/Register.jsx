import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import '../styles/auth.css';
import { GoogleLogin } from '@react-oauth/google';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 2: OTP Verification state
  const [step, setStep] = useState('register'); // 'register' | 'otp'
  const [otp, setOtp] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { register, verifyOtp, resendOtp ,loginWithGoogle} = useAuth();
  const navigate = useNavigate();

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await register(name, email, password);
      setInfoMessage(res.message || `We sent a 6-digit code to ${email}`);
      setStep('otp');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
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

  const handleResend = async () => {
    setError('');
    setInfoMessage('');
    try {
      const res = await resendOtp(email);
      setInfoMessage(res.message || 'New OTP sent!');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to resend OTP');
    }
  };

  return (
    <div className="auth-container">
      {step === 'register' ? (
        <form onSubmit={handleRegisterSubmit} className="auth-card">
              <Link
            to="/login"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              alignSelf: 'flex-start',
              fontSize: '13px',
              fontWeight: 600,
              color: '#4a6358',
              textDecoration: 'none',
            }}
          >
            <ArrowLeft size={15} /> Back to Login
          </Link>
          <h2 className="auth-title">Create Account</h2>
          <p className="auth-subtitle">Start collaborating in real time</p>

          {error && <div className="auth-error">{error}</div>}

          <input
            type="text"
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="auth-input"
          />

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
              placeholder="Password (min 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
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
            Already have an account? <Link to="/login">Log In</Link>
          </p>
        </form>
      ) : (
        <form onSubmit={handleVerifySubmit} className="auth-card">
          <h2 className="auth-title">Verify Your Email</h2>
          <p className="auth-subtitle">
            Enter the 6-digit code sent to <strong>{email}</strong>
          </p>

          {infoMessage && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                background: '#dcfce7',
                color: '#166534',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              {infoMessage}
            </div>
          )}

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

          <button type="submit" disabled={loading || otp.length !== 6} className="auth-button">
            {loading ? 'Verifying...' : 'Verify & Continue'}
          </button>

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
                setStep('register');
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
              <ArrowLeft size={14} /> Back
            </button>

            <button
              type="button"
              onClick={handleResend}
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
