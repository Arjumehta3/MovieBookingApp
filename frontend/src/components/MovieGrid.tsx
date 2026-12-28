import { Film, RefreshCw } from 'lucide-react';
import MovieCard from './MovieCard';
import type { Movie } from '../services/api';

type Props = { title: string; subtitle?: string; movies: Movie[]; loading?: boolean; emptyMessage?: string; onRetry?: () => void };

export default function MovieGrid({ title, subtitle, movies, loading = false, emptyMessage = 'No movies found.', onRetry }: Props) {
  return (
    <section className="movie-section container" id="movies">
      <div className="section-heading">
        <div><span className="section-kicker">THE CINEWAVE COLLECTION</span><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        {!loading && movies.length > 0 && <span className="result-count">{movies.length} titles</span>}
      </div>
      {loading ? (
        <div className="movie-grid">{Array.from({ length: 8 }, (_, index) => <div className="movie-skeleton" key={index}><div /><span /><small /></div>)}</div>
      ) : movies.length > 0 ? (
        <div className="movie-grid">{movies.map((movie, index) => <MovieCard key={movie.id} movie={movie} index={index} />)}</div>
      ) : (
        <div className="empty-state"><span className="empty-state__icon"><Film size={25} /></span><h3>Nothing on this screen yet</h3><p>{emptyMessage}</p>{onRetry && <button type="button" className="button button--outline" onClick={onRetry}><RefreshCw size={15} /> Try again</button>}</div>
      )}
    </section>
  );
}
