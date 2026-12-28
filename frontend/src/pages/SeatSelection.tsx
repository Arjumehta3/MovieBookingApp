import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Armchair, ArrowLeft, Clock3, Info, LockKeyhole, MapPin, RefreshCw, ShieldCheck, Ticket, TicketCheck } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import {
  BookingAPI,
  getApiErrorMessage,
  inferCinemaBrand,
  inferScreenFormat,
  SeatAPI,
  ShowAPI,
  type BookingInfo,
  type SeatInfo,
  type ShowInfo,
} from '../services/api';
import '../styles/seat-selection.css';

const MAX_SEATS_PER_BOOKING = 8;
const CATEGORY_ORDER = ['REGULAR', 'PREMIUM', 'VIP'];

type SeatRow = { label: string; seats: SeatInfo[] };
type SeatSection = { category: string; rows: SeatRow[]; count: number };

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.random() * 16 | 0;
    return (character === 'x' ? random : (random & 0x3 | 0x8)).toString(16);
  });
}

function rowName(seat: SeatInfo): string {
  return seat.row?.trim() || seat.seatNumber?.match(/^[A-Za-z]+/)?.[0] || 'Other';
}
function columnNumber(seat: SeatInfo, index: number): number {
  if (Number.isFinite(seat.col) && Number(seat.col) > 0) return Number(seat.col);
  const match = seat.seatNumber?.match(/(\d+)$/);
  return match ? Number(match[1]) : index + 1;
}
function normalizeCategory(value?: string | null): string {
  const category = (value || 'REGULAR').toUpperCase();
  return CATEGORY_ORDER.includes(category) ? category : 'REGULAR';
}
function formatDate(value?: string | null): string {
  if (!value) return 'Date not available';
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function formatTime(value?: string | null): string {
  if (!value) return 'Time not set';
  const [hh, mm] = value.split(':');
  const hour = Number(hh);
  if (!Number.isFinite(hour)) return value;
  return `${hour % 12 || 12}:${mm || '00'} ${hour >= 12 ? 'PM' : 'AM'}`;
}

function groupSeatSections(seats: SeatInfo[]): SeatSection[] {
  const categories = new Map<string, Map<string, SeatInfo[]>>();
  CATEGORY_ORDER.forEach((category) => categories.set(category, new Map()));

  seats.forEach((seat) => {
    const category = normalizeCategory(seat.seatType);
    const name = rowName(seat);
    const rows = categories.get(category) ?? new Map<string, SeatInfo[]>();
    const rowSeats = rows.get(name) ?? [];
    rowSeats.push(seat);
    rows.set(name, rowSeats);
    categories.set(category, rows);
  });

  return CATEGORY_ORDER.map((category) => {
    const rows = categories.get(category) ?? new Map<string, SeatInfo[]>();
    const sortedRows: SeatRow[] = [...rows.entries()]
      .sort(([left], [right]) => left.localeCompare(right, undefined, { numeric: true }))
      .map(([label, rowSeats]) => ({
        label,
        seats: rowSeats.sort((left, right) => columnNumber(left, 0) - columnNumber(right, 0)
          || left.seatNumber.localeCompare(right.seatNumber)),
      }));
    return { category, rows: sortedRows, count: sortedRows.reduce((total, row) => total + row.seats.length, 0) };
  }).filter((section) => section.count > 0);
}

export default function SeatSelection() {
  const { showId: showIdParam } = useParams<{ showId: string }>();
  const showId = Number(showIdParam);
  const navigate = useNavigate();
  const { user } = useAuth();

  const [show, setShow] = useState<ShowInfo | null>(null);
  const [seats, setSeats] = useState<SeatInfo[]>([]);
  const [availableSeatIds, setAvailableSeatIds] = useState<Set<number>>(new Set());
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const selectedIdsRef = useRef<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [error, setError] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [notice, setNotice] = useState('');
  const [booking, setBooking] = useState<BookingInfo | null>(null);

  const refreshAvailability = useCallback(async (signal?: AbortSignal) => {
    const available = await BookingAPI.getAvailableSeats(showId, signal);
    if (signal?.aborted) return;
    const nextIds = new Set(available.map((seat) => Number(seat.id)));
    setAvailableSeatIds(nextIds);
    const selectedNow = selectedIdsRef.current;
    const remaining = selectedNow.filter((id) => nextIds.has(id));
    if (remaining.length !== selectedNow.length) setNotice('One of your selected seats was reserved by another customer. We removed it from your selection.');
    selectedIdsRef.current = remaining;
    setSelectedIds(remaining);
  }, [showId]);

  const loadShowAndSeats = useCallback(async (signal?: AbortSignal) => {
    const showData = await ShowAPI.getById(showId, signal);
    if (!showData.screen?.id) throw new Error('This show is not linked to a cinema screen in the database.');
    const physicalSeats = await SeatAPI.getByScreen(showData.screen.id, signal);
    if (signal?.aborted) return;
    setShow(showData);
    setSeats(physicalSeats);
    await refreshAvailability(signal);
  }, [showId, refreshAvailability]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setBookingError(''); setBooking(null); selectedIdsRef.current = []; setSelectedIds([]);
    if (!Number.isInteger(showId) || showId <= 0) {
      setError('Invalid show ID. Return to the movie page and choose a showtime.');
      setLoading(false);
      return () => controller.abort();
    }
    loadShowAndSeats(controller.signal)
      .catch((requestError: unknown) => { if (!controller.signal.aborted) setError(getApiErrorMessage(requestError, 'Could not load this cinema seating layout.')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [showId, loadShowAndSeats]);

  // Keep an open seat map fresh for customers booking at the same time.
  useEffect(() => {
    if (!showId || loading || booking) return;
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      setRefreshing(true);
      void refreshAvailability().catch((requestError: unknown) => console.warn('Seat refresh failed:', requestError))
        .finally(() => setRefreshing(false));
    };
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [showId, loading, booking, refreshAvailability]);

  const sections = useMemo(() => groupSeatSections(seats), [seats]);
  const selectedSeats = useMemo(() => seats.filter((seat) => selectedIds.includes(Number(seat.id))), [seats, selectedIds]);
  const totalPrice = Number(show?.ticketPrice ?? 0) * selectedIds.length;
  const theaterName = show?.screen?.theater?.name || 'Cinema';
  const cinemaBrand = inferCinemaBrand(theaterName);
  const screenName = show?.screen?.name || 'Screen';
  const screenFormat = inferScreenFormat(screenName);

  const toggleSeat = (seatId: number) => {
    if (!availableSeatIds.has(seatId) || bookingLoading || booking) return;
    setNotice('');
    setBookingError('');

    const current = selectedIdsRef.current;
    let next = current;
    if (current.includes(seatId)) {
      next = current.filter((id) => id !== seatId);
    } else if (current.length >= MAX_SEATS_PER_BOOKING) {
      setNotice(`You can select up to ${MAX_SEATS_PER_BOOKING} seats in one booking.`);
      return;
    } else {
      next = [...current, seatId];
    }

    // Keep the ref in sync so background availability refreshes never restore stale selections.
    selectedIdsRef.current = next;
    setSelectedIds(next);
  };

  const handleBooking = async () => {
    if (!user) {
      navigate('/login', { state: { message: 'Sign in to confirm your seats.', from: `/book/${showId}` } });
      return;
    }
    if (!selectedIds.length || bookingLoading) return;
    setBookingLoading(true); setBookingError(''); setNotice('');
    try {
      const result = await BookingAPI.create({
        userId: user.userId,
        showId,
        seatIds: selectedIds,
        idempotencyKey: makeIdempotencyKey(),
      });
      setBooking(result);
      selectedIdsRef.current = [];
      setSelectedIds([]);
      await refreshAvailability();
    } catch (requestError: unknown) {
      const message = getApiErrorMessage(requestError, 'Booking could not be completed.');
      setBookingError(message.includes('HTTP 409') || message.toLowerCase().includes('booked')
        ? 'Someone just booked one of these seats. We refreshed the seat map—please choose again.'
        : message);
      try { await refreshAvailability(); } catch (refreshError) { console.error('Seat availability refresh failed:', refreshError); }
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) return <main className="page-shell"><Navbar /><div className="page-loading"><span className="loading-orb" />Preparing your seat map…</div></main>;

  if (error || !show) return (
    <main className="page-shell"><Navbar /><section className="container page-message"><span className="section-kicker">SEAT SELECTION</span><h1>This show is not ready to book.</h1><p role="alert">{error || 'Show not found.'}</p><Link to="/" className="button button--primary"><ArrowLeft size={16} /> Back to movies</Link></section><Footer /></main>
  );

  if (booking) return (
    <main className="page-shell"><Navbar /><section className="container booking-success-wrap"><article className="booking-success-card"><span className="booking-success__icon"><TicketCheck size={34} /></span><span className="section-kicker">YOU’RE ALL SET</span><h1>Your seats are confirmed.</h1><p className="booking-success__sub">Your booking has been saved by the CineWave booking service.</p><div className="booking-success__details"><div><small>Booking reference</small><strong>#{booking.id}</strong></div><div><small>Status</small><strong className="status-confirmed">{booking.status || 'CONFIRMED'}</strong></div><div><small>Total amount</small><strong>₹{Number(booking.totalPrice ?? totalPrice).toFixed(2)}</strong></div></div><div className="booking-success__note"><ShieldCheck size={16} /> Seats are now marked unavailable for this show in the database. This demo does not include an online payment gateway.</div><div className="button-row button-row--center"><Link to="/profile" className="button button--primary">View my bookings</Link><Link to="/" className="button button--outline">Explore more movies</Link></div></article></section><Footer /></main>
  );

  return (
    <main className="page-shell seat-page">
      <Navbar />
      <section className="container seat-page__container">
        <Link to={`/movie/${show.movie?.id ?? ''}`} className="back-link seat-back"><ArrowLeft size={16} /> Back to showtimes</Link>
        <div className="seat-page-heading"><div><span className="section-kicker">PICK YOUR PERFECT VIEW</span><h1>Choose your seats</h1><p>{show.movie?.title || 'Movie'} <span>·</span> {formatDate(show.showDate)} <span>·</span> {formatTime(show.startTime)}</p></div><div className="seat-page-heading__tags"><span className="tag-pill tag-pill--soft">{screenFormat}</span><span className="tag-pill tag-pill--soft">{cinemaBrand}</span></div></div>

        <div className="seat-layout">
          <section className="seat-map-panel">
            <div className="seat-map-panel__top"><div><span className="panel-kicker">SCREEN LAYOUT</span><h2>{screenName}</h2></div><div className="seat-refresh-state">{refreshing ? <><RefreshCw className="spin" size={14} /> Updating seats</> : <><span className="live-dot" /> Live availability</>}</div></div>
            <div className="cinema-screen-wrap"><div className="cinema-screen" /><span>SCREEN THIS WAY</span></div>

            {seats.length === 0 ? (
              <div className="seat-empty"><Armchair size={28} /><h3>No physical seats found</h3><p>Your screen exists, but it has no physical seat records. Restart the backend after applying the latest Flyway migration to generate seats from this screen’s configured capacity.</p></div>
            ) : (
              <div className="seat-map-scroll">
                <div className="seat-map">
                  {sections.map((section) => (
                    <div className="seat-section" key={section.category}>
                      <div className="seat-section__heading"><span>{section.category} SEATS</span><i /> <small>{section.count} seats</small></div>
                      {section.rows.map((row) => (
                        <div className="seat-row" key={`${section.category}-${row.label}`}>
                          <span className="seat-row__label">{row.label}</span>
                          <div className="seat-row__grid">
                            {row.seats.map((seat, index) => {
                              const id = Number(seat.id);
                              const selected = selectedIds.includes(id);
                              const available = availableSeatIds.has(id);
                              const col = columnNumber(seat, index);
                              const stateClass = selected ? 'seat--selected' : available ? 'seat--available' : 'seat--booked';
                              return <button
                                key={seat.id}
                                type="button"
                                className={`seat ${stateClass}`}
                                style={{ gridColumn: col <= 6 ? col + 1 : col + 2 }}
                                disabled={!available || bookingLoading}
                                onClick={() => toggleSeat(id)}
                                aria-pressed={selected}
                                aria-label={`${seat.seatNumber}, ${selected ? 'selected' : available ? 'available' : 'booked or held'}`}
                                title={`${seat.seatNumber} · ${section.category} · ${selected ? 'Selected' : available ? 'Available' : 'Booked or held'}`}
                              ><span className="seat__number">{seat.seatNumber}</span></button>;
                            })}
                          </div>
                          <span className="seat-row__label">{row.label}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="seat-legend">
              <span><i className="legend-seat legend-seat--available" /> Available</span>
              <span><i className="legend-seat legend-seat--selected" /> Your selection</span>
              <span><i className="legend-seat legend-seat--booked" /> Booked / held</span>
            </div>
            <div className="seat-map-footnote"><Info size={14} /> Seat status refreshes automatically while this page is open.</div>
          </section>

          <aside className="seat-summary-column">
            <article className="cinema-info-card">
              <div className="cinema-info-card__brand">{cinemaBrand.slice(0, 1)}</div>
              <div><h3>{theaterName}</h3><p><MapPin size={13} /> {show.screen?.theater?.city?.name || show.screen?.theater?.address || 'Cinema location'}</p></div>
              <div className="cinema-info-card__divider" />
              <div className="cinema-info-grid"><div><small>Screen</small><strong>{screenName}</strong></div><div><small>Experience</small><strong>{screenFormat}</strong></div><div><small>Date</small><strong>{formatDate(show.showDate)}</strong></div><div><small>Time</small><strong><Clock3 size={13} /> {formatTime(show.startTime)}</strong></div></div>
            </article>

            <article className="seat-booking-card">
              <div className="seat-booking-card__header"><div><span className="panel-kicker">YOUR SELECTION</span><h2>Booking summary</h2></div><span className="selection-count">{selectedIds.length}/{MAX_SEATS_PER_BOOKING}</span></div>
              <div className="selected-seat-list">
                {selectedSeats.length ? selectedSeats.map((seat) => <span className="selected-seat-chip" key={seat.id}>{seat.seatNumber}<button type="button" aria-label={`Remove ${seat.seatNumber}`} onClick={() => toggleSeat(Number(seat.id))}>×</button></span>) : <p className="selected-seat-empty">Tap available seats on the map to add them here.</p>}
              </div>
              <div className="price-line"><span>Ticket price</span><strong>₹{Number(show.ticketPrice || 0).toFixed(2)} <small>/ seat</small></strong></div>
              <div className="price-line"><span>Seats selected</span><strong>{selectedIds.length}</strong></div>
              <div className="price-total"><span>Total amount</span><strong>₹{totalPrice.toFixed(2)}</strong></div>
              {notice && <p className="seat-notice" role="status">{notice}</p>}
              {bookingError && <p className="seat-error" role="alert">{bookingError}</p>}
              <button type="button" className="button button--primary seat-confirm-button" disabled={!selectedIds.length || bookingLoading || seats.length === 0} onClick={() => void handleBooking()}>
                {bookingLoading ? <><RefreshCw size={16} className="spin" /> Confirming…</> : <>Confirm {selectedIds.length || ''} {selectedIds.length === 1 ? 'seat' : 'seats'} <Ticket size={16} /></>}
              </button>
              {!user && <p className="seat-login-hint">You’ll be asked to sign in before the booking is created.</p>}
              <div className="seat-secure-note"><LockKeyhole size={14} /> Seat locks are enforced by the backend when you confirm.</div>
            </article>

            <article className="seat-rules-card"><h3>Good to know</h3><ul><li>You can select up to {MAX_SEATS_PER_BOOKING} seats at a time.</li><li>Unavailable seats cannot be selected.</li><li>Seat categories are loaded from your database. Current backend pricing uses one ticket price per show for every category.</li></ul></article>
          </aside>
        </div>
      </section>
      <Footer />
    </main>
  );
}
