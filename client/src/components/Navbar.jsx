import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';
import { api } from '../lib/api';

export default function Navbar() {
  const { user, isSteward, logout } = useAuth();
  const { items } = useWishlist();
  const [open, setOpen] = useState(false);
  const [readyHolds, setReadyHolds] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => setOpen(false), [location.pathname]);

  // Waitlist notification badge: how many of my held items are ready to collect.
  useEffect(() => {
    if (!user || isSteward) return setReadyHolds(0);
    api('/waitlist/mine')
      .then((rows) => setReadyHolds(rows.filter((r) => r.status === 'NOTIFIED').length))
      .catch(() => {});
  }, [user, isSteward, location.pathname]);

  const link = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          <span aria-hidden>♻️</span> Shiriki
        </Link>
        <button className="nav-toggle" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span /><span /><span />
        </button>
        <nav className={`nav-links${open ? ' open' : ''}`}>
          <NavLink to="/" end className={link}>Catalog</NavLink>
          {user && !isSteward && (
            <>
              <NavLink to="/wishlist" className={link}>
                Saved {items.length > 0 && <span className="pill">{items.length}</span>}
              </NavLink>
              <NavLink to="/my-borrows" className={link}>My loans</NavLink>
              <NavLink to="/waitlist" className={link}>
                Waitlist {readyHolds > 0 && <span className="pill pill-accent" title="Items ready for you">{readyHolds}</span>}
              </NavLink>
            </>
          )}
          {user && <NavLink to="/spaces" className={link}>Workspaces</NavLink>}
          {isSteward && (
            <>
              <NavLink to="/admin/items" className={link}>Items</NavLink>
              <NavLink to="/admin/borrow-requests" className={link}>Loans</NavLink>
              <NavLink to="/admin/bookings" className={link}>Bookings</NavLink>
              <NavLink to="/admin/waitlist" className={link}>Waitlists</NavLink>
            </>
          )}
          <div className="nav-auth">
            {user ? (
              <>
                <span className="nav-user" title={user.email}>
                  {user.name.split(' ')[0]}
                  {isSteward && <span className="badge badge-neutral">Steward</span>}
                </span>
                <button className="btn btn-ghost btn-sm" onClick={() => { logout(); navigate('/'); }}>Log out</button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={link}>Log in</NavLink>
                <Link to="/register" className="btn btn-primary btn-sm">Sign up</Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
