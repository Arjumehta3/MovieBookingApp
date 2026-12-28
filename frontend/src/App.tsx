import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';

import { AuthProvider } from './context/AuthContext';
import Home from './pages/Home';
import MovieDetail from './pages/MovieDetail';
import SeatSelection from './pages/SeatSelection';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Profile from './pages/Profile';

type BoundaryProps = {
  children: ReactNode;
};

type BoundaryState = {
  hasError: boolean;
  errorMessage: string;
};

class AppErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('CineWave page crashed:', error);
    console.error('CineWave component stack:', info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="fatal-screen">
          <div className="fatal-card">
            <span className="eyebrow">A SMALL TECHNICAL PAUSE</span>
            <h1>This page hit a snag.</h1>
            <p>
              The application could not render this page. Check the error below
              and the browser console for the exact component causing it.
            </p>
            <pre className="fatal-error" role="alert">
              {this.state.errorMessage}
            </pre>
            <div className="button-row">
              <button
                className="button button--primary"
                type="button"
                onClick={() => window.location.assign('/')}
              >
                Back to movies
              </button>
              <button
                className="button button--outline"
                type="button"
                onClick={() => window.location.reload()}
              >
                Reload page
              </button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, search]);

  return null;
}

function RouteContent() {
  const location = useLocation();

  return (
    <>
      <ScrollToTop />
      <AppErrorBoundary key={location.pathname}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/movie/:id" element={<MovieDetail />} />
          <Route path="/book/:showId" element={<SeatSelection />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppErrorBoundary>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <RouteContent />
      </AuthProvider>
    </BrowserRouter>
  );
}
