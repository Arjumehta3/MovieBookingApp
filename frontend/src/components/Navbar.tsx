import { Film, LogOut, Search, Ticket, UserRound } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link to="/" className="brand" aria-label="CineWave home">
          <span className="brand__mark"><Film size={20} strokeWidth={2.4} /></span>
          <span>Cine<span>Wave</span></span>
        </Link>

        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/" end className={({ isActive }) => isActive ? 'main-nav__link is-active' : 'main-nav__link'}>Discover</NavLink>
          {user && <NavLink to="/profile" className={({ isActive }) => isActive ? 'main-nav__link is-active' : 'main-nav__link'}>My bookings</NavLink>}
        </nav>

        <div className="site-header__actions">
          <button className="icon-button header-search" type="button" aria-label="Search movies" onClick={() => { navigate('/'); window.setTimeout(() => document.getElementById('movie-search')?.focus(), 80); }}>
            <Search size={18} />
          </button>
          {user ? (
            <>
              <Link to="/profile" className="header-profile"><span className="header-profile__avatar"><UserRound size={16} /></span><span className="header-profile__name">My account</span></Link>
              <button type="button" className="header-logout" onClick={handleLogout} aria-label="Sign out"><LogOut size={17} /></button>
            </>
          ) : (
            <>
              <Link to="/login" className="header-login">Sign in</Link>
              <Link to="/signup" className="button button--small button--primary"><Ticket size={15} /> Join CineWave</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
