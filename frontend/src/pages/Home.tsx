import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Flame, Sparkles } from 'lucide-react';

import Navbar from '../components/Navbar';
import Hero from '../components/Hero';
import MovieGrid from '../components/MovieGrid';
import Footer from '../components/Footer';

import {
  getApiErrorMessage,
  MovieAPI,
  type Movie,
} from '../services/api';

import '../styles/home.css';

const GENRES = [
  'All movies',
  'Action',
  'Drama',
  'Comedy',
  'Thriller',
  'Sci-Fi',
  'Horror',
];

type MovieLoadState = {
  query: string | null;
  movies: Movie[];
  loading: boolean;
  error: string;
};

const initialMovieState: MovieLoadState = {
  query: null,
  movies: [],
  loading: true,
  error: '',
};

export default function Home() {
  const [searchParams] = useSearchParams();
  const searchTerm = (searchParams.get('search') ?? '').trim();

  const [movieState, setMovieState] =
    useState<MovieLoadState>(initialMovieState);

  const [genre, setGenre] = useState('All movies');
  const activeRequestRef = useRef<AbortController | null>(null);

  const requestMovies = useCallback(
    (signal?: AbortSignal): Promise<Movie[]> => {
      if (searchTerm) {
        return MovieAPI.search(searchTerm, signal);
      }

      return MovieAPI.getAll(signal);
    },
    [searchTerm],
  );

  useEffect(() => {
    const controller = new AbortController();
    activeRequestRef.current = controller;

    requestMovies(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;

        setMovieState({
          query: searchTerm,
          movies: Array.isArray(result) ? result : [],
          loading: false,
          error: '',
        });
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;

        console.error('Movie list request failed:', requestError);

        setMovieState({
          query: searchTerm,
          movies: [],
          loading: false,
          error: getApiErrorMessage(
            requestError,
            'Could not load movies from your database.',
          ),
        });
      })
      .finally(() => {
        if (activeRequestRef.current === controller) {
          activeRequestRef.current = null;
        }
      });

    return () => {
      controller.abort();

      if (activeRequestRef.current === controller) {
        activeRequestRef.current = null;
      }
    };
  }, [requestMovies, searchTerm]);

  const retryMovies = useCallback(async () => {
    activeRequestRef.current?.abort();

    const controller = new AbortController();
    activeRequestRef.current = controller;

    setMovieState((previous) => ({
      ...previous,
      query: searchTerm,
      loading: true,
      error: '',
    }));

    try {
      const result = await requestMovies(controller.signal);

      if (controller.signal.aborted) return;

      setMovieState({
        query: searchTerm,
        movies: Array.isArray(result) ? result : [],
        loading: false,
        error: '',
      });
    } catch (requestError: unknown) {
      if (controller.signal.aborted) return;

      console.error('Movie list retry failed:', requestError);

      setMovieState({
        query: searchTerm,
        movies: [],
        loading: false,
        error: getApiErrorMessage(
          requestError,
          'Could not load movies from your database.',
        ),
      });
    } finally {
      if (activeRequestRef.current === controller) {
        activeRequestRef.current = null;
      }
    }
  }, [requestMovies, searchTerm]);

  const isCurrentQuery = movieState.query === searchTerm;
  const loading = !isCurrentQuery || movieState.loading;
  const error = isCurrentQuery ? movieState.error : '';

  // Keep the source list selection inside useMemo so the dependency is stable.
  const filteredMovies = useMemo(() => {
    const movies = isCurrentQuery ? movieState.movies : [];

    if (genre === 'All movies') {
      return movies;
    }

    const needle = genre.toLowerCase();

    return movies.filter((movie) =>
      (movie.genre ?? '').toLowerCase().includes(needle),
    );
  }, [genre, isCurrentQuery, movieState.movies]);

  return (
    <main className="page-shell">
      <Navbar />
      <Hero />

      <section className="discover-strip container">
        <div className="discover-strip__copy">
          <span className="section-kicker">
            <Flame size={14} /> WHAT'S ON
          </span>
          <h2>Find your next favourite.</h2>
        </div>

        <div className="discover-strip__note">
          <Sparkles size={17} />
          <span>Fresh picks from the CineWave catalogue</span>
        </div>
      </section>

      <div className="genre-filter container" aria-label="Filter movies by genre">
        {GENRES.map((item) => (
          <button
            key={item}
            type="button"
            className={
              genre === item ? 'filter-chip is-active' : 'filter-chip'
            }
            onClick={() => setGenre(item)}
            aria-pressed={genre === item}
          >
            {item}
          </button>
        ))}
      </div>

      {error && (
        <div className="container">
          <div className="inline-alert inline-alert--error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void retryMovies()}>
              Retry <ArrowUpRight size={14} />
            </button>
          </div>
        </div>
      )}

      <MovieGrid
        title={
          searchTerm
            ? `Results for “${searchTerm}”`
            : genre === 'All movies'
              ? 'Now showing'
              : `${genre} movies`
        }
        subtitle={
          searchTerm
            ? 'Matching titles from your PostgreSQL movie catalogue.'
            : 'Choose a story. We’ll help you find the right screen.'
        }
        movies={filteredMovies}
        loading={loading}
        emptyMessage={
          error ||
          (searchTerm
            ? `No title matched “${searchTerm}”. Try a shorter search.`
            : 'There are no movies in this category yet.')
        }
        onRetry={() => void retryMovies()}
      />

      <section className="home-promo container">
        <div className="home-promo__icon">
          <Sparkles size={22} />
        </div>

        <div>
          <span className="section-kicker">YOUR NIGHT, YOUR SEATS</span>
          <h2>Great movies deserve a great view.</h2>
          <p>
            Pick a showtime, explore the seat map, and reserve your favourite spot.
          </p>
        </div>

        <a href="#movies" className="button button--outline">
          Explore movies <ArrowUpRight size={16} />
        </a>
      </section>

      <Footer />
    </main>
  );
}
