
import { Film, Camera, Code2 } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">

        {/* Brand */}
        <div className="site-footer__brand">
          <Link to="/" className="brand">
            <span className="brand__mark">
              <Film size={19} />
            </span>

            <span>
              Cine<span>Wave</span>
            </span>
          </Link>

          <p>Your next great movie night starts here.</p>
        </div>

        {/* Navigation Links */}
        <div className="site-footer__links">
          <Link to="/">Explore movies</Link>
          <Link to="/profile">My bookings</Link>

          <a
            href="http://localhost:8080/swagger-ui/index.html"
            target="_blank"
            rel="noreferrer"
          >
            API docs
          </a>
        </div>

        {/* Social Icons */}
        <div
          className="site-footer__social"
          aria-label="Social links"
        >
          <span title="Instagram" aria-label="Instagram">
            <Camera size={18} />
          </span>

          <span title="GitHub" aria-label="GitHub">
            <Code2 size={18} />
          </span>
        </div>

      </div>

      {/* Footer Bottom */}
      <div className="site-footer__bottom">
        <span>
          © {new Date().getFullYear()} CineWave. Built for movie lovers.
        </span>

        <span>
          Powered by Spring Boot · React · PostgreSQL
        </span>
      </div>
    </footer>
  );
}
