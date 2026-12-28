import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Clock3, MapPin, Play, Star, Ticket } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { getApiErrorMessage, inferCinemaBrand, inferScreenFormat, MovieAPI, ShowAPI, type Movie, type ShowInfo } from '../services/api';
import '../styles/movie-detail.css';

const FALLBACK_POSTER = 'https://images.unsplash.com/photo-1485846234645-a62644ffb467?auto=format&fit=crop&w=1200&q=80';
const FORMAT_OPTIONS = ['All formats', '2D', '3D', 'IMAX', 'IMAX 3D', '4DX'];

function formatDate(value?: string | null): string {
  if (!value) return 'Date not set';
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}
function formatTime(value?: string | null): string {
  if (!value) return 'Time tba';
  const [hourText, minuteText] = value.split(':');
  const hour = Number(hourText);
  if (!Number.isFinite(hour)) return value;
  const suffix = hour >= 12 ? 'PM' : 'AM';
  return `${hour % 12 || 12}:${minuteText || '00'} ${suffix}`;
}
function movieDuration(minutes?: number | null): string {
  if (!minutes || minutes <= 0) return 'Runtime not available';
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export default function MovieDetail() {
  const { id } = useParams<{ id: string }>();
  const movieId = Number(id);
  const [movie, setMovie] = useState<Movie | null>(null);
  const [shows, setShows] = useState<ShowInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showLoading, setShowLoading] = useState(false);
  const [error, setError] = useState('');
  const [showError, setShowError] = useState('');
  const [formatFilter, setFormatFilter] = useState('All formats');
  const [brandFilter, setBrandFilter] = useState('All cinemas');
  const [dateFilter, setDateFilter] = useState('All dates');

  useEffect(() => {
    const controller = new AbortController();
    setMovie(null); setShows([]); setLoading(true); setError(''); setShowError('');
    if (!Number.isInteger(movieId) || movieId <= 0) {
      setError('This movie link is not valid. Return to the catalogue and choose a movie.');
      setLoading(false);
      return () => controller.abort();
    }
    MovieAPI.getById(movieId, controller.signal)
      .then(setMovie)
      .catch((requestError) => { if (!controller.signal.aborted) setError(getApiErrorMessage(requestError, 'Could not load this movie.')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [movieId]);

  useEffect(() => {
    if (!movie?.id) return;
    const controller = new AbortController();
    setShowLoading(true); setShowError(''); setShows([]);
    ShowAPI.getByMovie(movie.id, controller.signal)
      .then((items) => setShows([...items].sort((a, b) => `${a.showDate}T${a.startTime}`.localeCompare(`${b.showDate}T${b.startTime}`))))
      .catch((requestError) => { if (!controller.signal.aborted) setShowError(getApiErrorMessage(requestError, 'Could not load showtimes.')); })
      .finally(() => { if (!controller.signal.aborted) setShowLoading(false); });
    return () => controller.abort();
  }, [movie?.id]);

  const brands = useMemo(() => [...new Set(shows.map((show) => inferCinemaBrand(show.screen?.theater?.name)).filter(Boolean))], [shows]);
  const activeFormats = useMemo(() => new Set(shows.map((show) => inferScreenFormat(show.screen?.name))), [shows]);
  const dates = useMemo(() => [...new Set(shows.map((show) => show.showDate))].sort(), [shows]);
  const visibleShows = useMemo(() => shows.filter((show) => {
    const format = inferScreenFormat(show.screen?.name);
    const brand = inferCinemaBrand(show.screen?.theater?.name);
    return (formatFilter === 'All formats' || format === formatFilter)
      && (brandFilter === 'All cinemas' || brand === brandFilter)
      && (dateFilter === 'All dates' || show.showDate === dateFilter);
  }), [shows, formatFilter, brandFilter, dateFilter]);

  if (loading) return <main className="page-shell"><Navbar /><div className="page-loading"><span className="loading-orb" />Loading movie details…</div></main>;
  if (error || !movie) return <main className="page-shell"><Navbar /><section className="container page-message"><span className="section-kicker">MOVIE DETAILS</span><h1>We couldn’t open this movie.</h1><p role="alert">{error || 'Movie not found.'}</p><Link className="button button--primary" to="/"><ArrowLeft size={16} /> Back to movies</Link></section><Footer /></main>;

  const poster = movie.posterUrl?.trim() || FALLBACK_POSTER;
  const genres = (movie.genre || 'Cinema').split(/[\/,]/).map((item) => item.trim()).filter(Boolean);

  return (
    <main className="page-shell">
      <Navbar />
      <section className="movie-detail-hero" style={{ backgroundImage: `linear-gradient(90deg, rgba(9,8,30,.96) 0%, rgba(9,8,30,.80) 48%, rgba(9,8,30,.30) 100%), linear-gradient(0deg, #0b0a24 0%, transparent 48%), url("${poster}")` }}>
        <div className="container movie-detail-hero__inner">
          <Link to="/" className="back-link"><ArrowLeft size={16} /> Back to catalogue</Link>
          <div className="movie-detail-main">
            <img className="movie-detail-poster" src={poster} alt={`${movie.title} poster`} onError={(event) => { event.currentTarget.src = FALLBACK_POSTER; }} />
            <div className="movie-detail-copy">
              <div className="tag-row">{genres.map((genre) => <span key={genre} className="tag-pill">{genre}</span>)}</div>
              <span className="section-kicker">NOW PLAYING ON CINEWAVE</span>
              <h1>{movie.title}</h1>
              <div className="movie-facts">
                <span className="movie-facts__rating"><Star size={14} fill="currentColor" /> {movie.rating == null ? 'Not rated' : Number(movie.rating).toFixed(1)}</span>
                <span><Clock3 size={16} /> {movieDuration(movie.durationMinutes)}</span>
                <span><CalendarDays size={16} /> {movie.releaseDate || 'Release date n/a'}</span>
                <span>{movie.language || 'Language n/a'}</span>
              </div>
              <p className="movie-detail-description">{movie.description || 'A great story is waiting to be discovered. Choose a cinema and showtime below.'}</p>
              <a href="#showtimes" className="button button--primary"><Play size={15} fill="currentColor" /> Find showtimes</a>
            </div>
          </div>
        </div>
      </section>

      <section className="showtime-section container" id="showtimes">
        <div className="section-heading section-heading--compact"><div><span className="section-kicker">CHOOSE YOUR EXPERIENCE</span><h2>Showtimes near you</h2><p>Select a screen, a cinema and the time that works for you.</p></div><span className="result-count">{shows.length} show{shows.length === 1 ? '' : 's'}</span></div>

        {showLoading ? <div className="showtime-loading">Finding available showtimes…</div> : showError ? <div className="inline-alert inline-alert--error" role="alert">{showError}</div> : shows.length === 0 ? (
          <div className="empty-state empty-state--wide"><span className="empty-state__icon"><Ticket size={25} /></span><h3>No showtimes have been configured yet</h3><p>This movie is in the catalogue, but the database does not have any show records linked to it. Add a show for this movie and a screen to enable seat booking.</p></div>
        ) : (
          <>
            <div className="show-filters">
              <div className="show-filter-group"><label>Experience</label><div className="show-filter-options">{FORMAT_OPTIONS.map((format) => {
                const active = format === 'All formats' ? true : activeFormats.has(format);
                return <button key={format} type="button" disabled={format !== 'All formats' && !active} className={formatFilter === format ? 'filter-chip is-active' : 'filter-chip'} onClick={() => setFormatFilter(format)}>{format}{format !== 'All formats' && !active ? ' · soon' : ''}</button>;
              })}</div></div>
              {brands.length > 1 && <div className="show-filter-group"><label>Cinema chain</label><div className="show-filter-options"><button type="button" className={brandFilter === 'All cinemas' ? 'filter-chip is-active' : 'filter-chip'} onClick={() => setBrandFilter('All cinemas')}>All cinemas</button>{brands.map((brand) => <button key={brand} type="button" className={brandFilter === brand ? 'filter-chip is-active' : 'filter-chip'} onClick={() => setBrandFilter(brand)}>{brand}</button>)}</div></div>}
              {dates.length > 1 && <div className="show-filter-group"><label>Show date</label><select className="date-select" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)}><option>All dates</option>{dates.map((date) => <option key={date} value={date}>{formatDate(date)}</option>)}</select></div>}
            </div>
            {visibleShows.length === 0 ? <div className="empty-state"><h3>No shows match these filters</h3><p>Try a different cinema or experience.</p><button type="button" className="button button--outline" onClick={() => { setFormatFilter('All formats'); setBrandFilter('All cinemas'); setDateFilter('All dates'); }}>Clear filters</button></div> : (
              <div className="showtime-list">{visibleShows.map((show) => {
                const theater = show.screen?.theater;
                const format = inferScreenFormat(show.screen?.name);
                const brand = inferCinemaBrand(theater?.name);
                return <article className="showtime-card" key={show.id}>
                  <div className="showtime-card__cinema"><span className="cinema-logo">{brand.slice(0, 1).toUpperCase()}</span><div><h3>{theater?.name || 'Cinema'}</h3><p><MapPin size={13} /> {theater?.city?.name || theater?.address || 'Location not listed'} · {show.screen?.name || 'Screen'}</p></div></div>
                  <div className="showtime-card__meta"><span className="tag-pill tag-pill--soft">{format}</span><span>{formatDate(show.showDate)}</span><strong>₹{Number(show.ticketPrice || 0).toFixed(0)} <small>/ seat</small></strong></div>
                  <Link className="showtime-slot" to={`/book/${show.id}`}><span>{formatTime(show.startTime)}</span><small>Select</small></Link>
                </article>;
              })}</div>
            )}
          </>
        )}
        <p className="format-disclaimer">Format is read from the screen name (for example, “IMAX 1”); cinema brands such as PVR and INOX come from the theatre name. Your current backend does not store a separate format field yet.</p>
      </section>
      <Footer />
    </main>
  );
}
