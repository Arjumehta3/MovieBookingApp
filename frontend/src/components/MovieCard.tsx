import { useState } from 'react';
import { Clock3, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Movie } from '../services/api';

const POSTER_FALLBACK = 'https://images.unsplash.com/photo-1485846234645-a62644ffb467?auto=format&fit=crop&w=700&q=80';

function durationLabel(minutes?: number | null): string {
  if (!minutes || minutes <= 0) return 'Runtime n/a';
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export default function MovieCard({ movie, index = 0 }: { movie: Movie; index?: number }) {
  const [image, setImage] = useState(movie.posterUrl?.trim() || POSTER_FALLBACK);
  const [imageFailed, setImageFailed] = useState(false);
  const genre = movie.genre?.split(/[\/,]/)[0]?.trim() || 'Cinema';

  return (
    <Link to={`/movie/${movie.id}`} className="movie-card" style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}>
      <div className="movie-card__poster">
        {!imageFailed ? <img src={image} alt={`${movie.title} poster`} loading="lazy" onError={() => {
          if (image !== POSTER_FALLBACK) setImage(POSTER_FALLBACK);
          else setImageFailed(true);
        }} /> : <div className="movie-card__poster-fallback"><span>{movie.title.slice(0, 1).toUpperCase()}</span><small>CINEWAVE</small></div>}
        <div className="movie-card__poster-shade" />
        <span className="movie-card__genre">{genre}</span>
        <span className="movie-card__rating"><Star size={13} fill="currentColor" /> {movie.rating == null ? 'NR' : Number(movie.rating).toFixed(1)}</span>
        <span className="movie-card__view">View movie <span>↗</span></span>
      </div>
      <div className="movie-card__body">
        <h3>{movie.title}</h3>
        <div className="movie-card__meta"><span>{movie.language || 'Language n/a'}</span><i /> <span><Clock3 size={13} /> {durationLabel(movie.durationMinutes)}</span></div>
      </div>
    </Link>
  );
}
