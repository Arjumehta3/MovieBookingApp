import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Ticket } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/api';
import '../styles/auth.css';

type LoginLocationState = { message?: string; from?: string } | null;

export default function Login() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LoginLocationState;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await signIn({ email: email.trim().toLowerCase(), password });
      const destination = state?.from?.startsWith('/') ? state.from : '/profile';
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Sign in failed. Check your email and password.'));
    } finally {
      setLoading(false);
    }
  };

  if (user) return <Navigate to="/profile" replace />;

  return (
    <main className="page-shell auth-shell">
      <Navbar />
      <section className="auth-page container" aria-labelledby="login-title">
        <div className="auth-showcase">
          <div className="auth-showcase__orbit" aria-hidden="true" />
          <span className="eyebrow"><Ticket size={14} /> YOUR MOVIE NIGHT AWAITS</span>
          <h1>Welcome back<br /><span>to the show.</span></h1>
          <p>Sign in to pick up where you left off, revisit your bookings, and save your favourite seat.</p>
          <div className="auth-showcase__ticket">
            <span className="ticket-stub">CINEWAVE</span>
            <div><small>YOUR NEXT EXPERIENCE</small><strong>Starts here.</strong></div>
            <Ticket size={25} aria-hidden="true" />
          </div>
        </div>

        <div className="auth-card-wrap">
          <section className="auth-card">
            <div className="auth-card__heading">
              <span className="auth-card__icon"><LockKeyhole size={21} /></span>
              <span className="section-kicker">MEMBER ACCESS</span>
              <h2 id="login-title">Sign in</h2>
              <p>Enter your account details to continue.</p>
            </div>

            {state?.message && <div className="auth-message auth-message--success" role="status">{state.message}</div>}
            {error && <div className="auth-message auth-message--error" role="alert">{error}</div>}

            <form onSubmit={submit} className="auth-form">
              <label htmlFor="login-email">Email address</label>
              <div className="auth-input-wrap">
                <Mail size={17} aria-hidden="true" />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(event) => { setEmail(event.target.value); setError(''); }}
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="you@example.com"
                  maxLength={255}
                  required
                  disabled={loading}
                />
              </div>

              <label htmlFor="login-password">Password</label>
              <div className="auth-input-wrap">
                <LockKeyhole size={17} aria-hidden="true" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => { setPassword(event.target.value); setError(''); }}
                  autoComplete="current-password"
                  placeholder="Your password"
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  disabled={loading}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>

              <button type="submit" className="button button--primary auth-submit" disabled={loading || !email.trim() || !password}>
                {loading ? <><span className="auth-spinner" aria-hidden="true" /> Signing in…</> : <>Sign in to CineWave <ArrowRight size={17} /></>}
              </button>
            </form>

            <p className="auth-switch">New to CineWave? <Link to="/signup">Create an account</Link></p>
          </section>
        </div>
      </section>
      <Footer />
    </main>
  );
}
