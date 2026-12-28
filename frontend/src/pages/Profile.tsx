import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CalendarDays, Clock3, LogOut, Mail, Phone, RefreshCw, ShieldCheck, Ticket, UserRound } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { BookingAPI, getApiErrorMessage, UserAPI, type BookingInfo, type PublicUser } from '../services/api';
import '../styles/profile.css';

function displayTime(value?: string | null): string {
  if (!value) return 'Time not listed';
  const [h, m] = value.split(':'); const hour = Number(h);
  return Number.isFinite(hour) ? `${hour % 12 || 12}:${m || '00'} ${hour >= 12 ? 'PM' : 'AM'}` : value;
}

export default function Profile() {
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState<PublicUser | null>(null);
  const [bookings, setBookings] = useState<BookingInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [cancelingId, setCancelingId] = useState<number | null>(null);

  const loadProfile = useCallback(async (signal?: AbortSignal) => {
    if (!user) return;
    setLoading(true); setError('');
    try {
      const [profileData, bookingData] = await Promise.all([
        UserAPI.getById(user.userId, signal),
        BookingAPI.getForUser(user.userId, signal),
      ]);
      if (!signal?.aborted) { setProfile(profileData); setBookings(bookingData); }
    } catch (requestError) {
      if (!signal?.aborted) setError(getApiErrorMessage(requestError, 'Could not load your profile.'));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    void loadProfile(controller.signal);
    return () => controller.abort();
  }, [loadProfile, reload]);

  const cancelBooking = async (bookingId: number) => {
    const accepted = window.confirm(`Cancel booking #${bookingId}? The backend will release its seats if the booking is cancellable.`);
    if (!accepted) return;
    setCancelingId(bookingId); setError('');
    try {
      await BookingAPI.cancel(bookingId);
      setReload((value) => value + 1);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not cancel this booking.'));
    } finally { setCancelingId(null); }
  };

  if (!user) return <Navigate to="/login" replace state={{ message: 'Sign in to view your CineWave profile.' }} />;

  return (
    <main className="page-shell"><Navbar />
      <section className="container profile-page">
        <div className="profile-heading"><div><span className="section-kicker">YOUR CINEWAVE SPACE</span><h1>My account</h1><p>Your profile and ticket history, all in one place.</p></div><button className="button button--outline" type="button" onClick={logout}><LogOut size={16} /> Sign out</button></div>
        {error && <div className="inline-alert inline-alert--error" role="alert">{error}<button type="button" onClick={() => setReload((value) => value + 1)}>Retry <RefreshCw size={14} /></button></div>}
        <div className="profile-grid">
          <article className="profile-card profile-card--identity"><div className="profile-avatar"><UserRound size={30} /></div><span className="section-kicker">MEMBER PROFILE</span>{loading ? <div className="profile-skeleton" /> : <><h2>{profile?.name || user.email}</h2><p className="profile-email">{profile?.email || user.email}</p><div className="profile-details"><div><Mail size={16} /><span>{profile?.email || user.email}</span></div><div><Phone size={16} /><span>{profile?.phone || 'Phone not added'}</span></div><div><ShieldCheck size={16} /><span>{profile?.role || user.role || 'USER'}</span></div></div></>}</article>
          <section className="profile-card profile-card--bookings"><div className="profile-bookings-heading"><div><span className="section-kicker">YOUR TICKETS</span><h2>Booking history</h2></div><span className="booking-total"><Ticket size={14} /> {bookings.length} booking{bookings.length === 1 ? '' : 's'}</span></div>
            {loading ? <div className="profile-skeleton profile-skeleton--wide" /> : bookings.length === 0 ? <div className="profile-empty"><Ticket size={25} /><h3>No bookings yet</h3><p>Your confirmed movie tickets will appear here.</p><Link to="/" className="button button--primary">Explore movies</Link></div> : <div className="booking-history-list">{bookings.map((booking) => (
              <article className="history-ticket" key={booking.id}><div className="history-ticket__main"><div className="history-ticket__icon"><Ticket size={19} /></div><div className="history-ticket__copy"><h3>{booking.show?.movie?.title || `Booking #${booking.id}`}</h3><p><CalendarDays size={13} /> {booking.show?.showDate || 'Show date n/a'} <span>·</span> <Clock3 size={13} /> {displayTime(booking.show?.startTime)}</p><small>{booking.seats?.map((seat) => seat.seatNumber).join(', ') || 'Seat details not returned'}</small></div></div><div className="history-ticket__side"><strong>₹{Number(booking.totalPrice || 0).toFixed(2)}</strong><span className={booking.status === 'CONFIRMED' ? 'booking-status booking-status--confirmed' : 'booking-status'}>{booking.status}</span>{booking.status !== 'CANCELLED' && <button type="button" className="cancel-booking" disabled={cancelingId === booking.id} onClick={() => void cancelBooking(booking.id)}>{cancelingId === booking.id ? 'Cancelling…' : 'Cancel'}</button>}</div></article>
            ))}</div>}
          </section>
        </div>
      </section>
      <Footer />
    </main>
  );
}
