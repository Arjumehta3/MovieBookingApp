import { ArrowRight, Clapperboard, Search, Sparkles } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function Hero() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeSearch = searchParams.get('search') ?? '';
  const [query, setQuery] = useState(activeSearch);

  useEffect(() => setQuery(activeSearch), [activeSearch]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/?search=${encodeURIComponent(value)}` : '/');
  };

  return (
    <section className="hero">
      <div className="hero__glow hero__glow--one" />
      <div className="hero__glow hero__glow--two" />
      <div className="hero__grid" />
      <div className="container hero__content">
        <div className="eyebrow"><Sparkles size={14} /> THE BIG SCREEN, YOUR WAY</div>
        <h1>Make room for<br /><span>movie magic.</span></h1>
        <p className="hero__copy">Find the stories worth watching. Discover your cinema, choose your seats, and make it a night to remember.</p>
        <form className="hero-search" onSubmit={submitSearch} role="search">
          <Search size={19} className="hero-search__icon" />
          <input id="movie-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search movies, genres, languages…" aria-label="Search movies" />
          <button type="submit" className="button button--primary">Explore <ArrowRight size={17} /></button>
        </form>
        <div className="hero__meta"><span><Clapperboard size={15} /> 100+ stories to discover</span><i /> <span>Book in a few easy steps</span></div>
      </div>
      <div className="hero__poster-stack" aria-hidden="true">
        <div className="hero-poster hero-poster--back"><span>THE<br />NEXT<br />CHAPTER</span></div>
        <div className="hero-poster hero-poster--middle"><span>YOUR<br />MOVIE<br />NIGHT</span></div>
        <div className="hero-poster hero-poster--front"><span>LIGHTS<br />CAMERA<br /><b>ACTION.</b></span><div className="hero-poster__orb" /></div>
      </div>
    </section>
  );
}
