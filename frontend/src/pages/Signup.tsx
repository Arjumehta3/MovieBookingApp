import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  UserRound,
  UserPlus,
  Ticket,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/api';
import '../styles/auth.css';

export default function Signup() {
  const { user, signUp } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    const cleanName = name.trim().replace(/\s+/g, ' ');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) {
      setError('Please enter your name.');
      return;
    }
    if (password.length < 8 || password.length > 100) {
      setError('Your password must contain between 8 and 100 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match. Please check both fields.');
      return;
    }

    setLoading(true);
    try {
      const signedIn = await signUp({
        name: cleanName,
        email: cleanEmail,
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      });

      if (signedIn) {
        navigate('/profile', { replace: true, state: { welcome: true } });
      } else {
        navigate('/login', {
          replace: true,
          state: { message: 'Your account was created successfully. Please sign in to continue.' },
        });
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'We could not create your account. Please check your details and try again.'));
    } finally {
      setLoading(false);
    }
  };

  if (user) return <Navigate to="/profile" replace />;

  return (
    <main className="page-shell auth-shell">
      <Navbar />
      <section className="auth-page auth-page--signup container" aria-labelledby="signup-title">
        <div className="auth-showcase">
          <div className="auth-showcase__orbit" aria-hidden="true" />
          <span className="eyebrow"><Ticket size={14} /> MAKE IT A MOVIE NIGHT</span>
          <h1>Good stories.<br /><span>Better seats.</span></h1>
          <p>Create your CineWave account to discover films, reserve seats, and keep your booking details close.</p>
          <div className="auth-showcase__ticket">
            <span className="ticket-stub">CINEWAVE</span>
            <div><small>FIRST SHOWING</small><strong>Yours to choose.</strong></div>
            <UserPlus size={25} aria-hidden="true" />
          </div>
        </div>

        <div className="auth-card-wrap">
          <section className="auth-card">
            <div className="auth-card__heading">
              <span className="auth-card__icon"><UserPlus size={21} /></span>
              <span className="section-kicker">JOIN THE CLUB</span>
              <h2 id="signup-title">Create account</h2>
              <p>Just a few details before the opening credits.</p>
            </div>

            {error && <div className="auth-message auth-message--error" role="alert">{error}</div>}

            <form onSubmit={submit} className="auth-form">
              <label htmlFor="signup-name">Full name</label>
              <div className="auth-input-wrap">
                <UserRound size={17} aria-hidden="true" />
                <input
                  id="signup-name"
                  name="name"
                  type="text"
                  value={name}
                  onChange={(event) => { setName(event.target.value); setError(''); }}
                  autoComplete="name"
                  placeholder="Your name"
                  maxLength={100}
                  required
                  disabled={loading}
                />
              </div>

              <label htmlFor="signup-email">Email address</label>
              <div className="auth-input-wrap">
                <Mail size={17} aria-hidden="true" />
                <input
                  id="signup-email"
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

              <label htmlFor="signup-phone">Phone number <span className="optional-label">Optional</span></label>
              <div className="auth-input-wrap">
                <Phone size={17} aria-hidden="true" />
                <input
                  id="signup-phone"
                  name="phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => { setPhone(event.target.value); setError(''); }}
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="Mobile number"
                  maxLength={64}
                  disabled={loading}
                />
              </div>

              <label htmlFor="signup-password">Password</label>
              <div className="auth-input-wrap">
                <LockKeyhole size={17} aria-hidden="true" />
                <input
                  id="signup-password"
                  name="new-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => { setPassword(event.target.value); setError(''); }}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={100}
                  placeholder="At least 8 characters"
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

              <label htmlFor="signup-confirm-password">Confirm password</label>
              <div className="auth-input-wrap">
                <LockKeyhole size={17} aria-hidden="true" />
                <input
                  id="signup-confirm-password"
                  name="confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(event) => { setConfirmPassword(event.target.value); setError(''); }}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={100}
                  placeholder="Enter password again"
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowConfirmPassword((value) => !value)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  aria-pressed={showConfirmPassword}
                  disabled={loading}
                >
                  {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>

              <button type="submit" className="button button--primary auth-submit" disabled={loading || !name.trim() || !email.trim() || !password || !confirmPassword}>
                {loading ? <><span className="auth-spinner" aria-hidden="true" /> Creating account…</> : <>Create my account <ArrowRight size={17} /></>}
              </button>
            </form>

            <p className="auth-switch">Already a member? <Link to="/login">Sign in</Link></p>
          </section>
        </div>
      </section>
      <Footer />
    </main>
  );
}
