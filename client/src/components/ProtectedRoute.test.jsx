import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
import { useAuth } from '../context/AuthContext';

const renderAt = (role) =>
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <Routes>
        <Route path="/" element={<p>home</p>} />
        <Route path="/login" element={<p>login page</p>} />
        <Route path="/admin" element={<ProtectedRoute role={role}><p>secret admin</p></ProtectedRoute>} />
      </Routes>
    </MemoryRouter>,
  );

describe('ProtectedRoute', () => {
  it('redirects signed-out users to /login', () => {
    useAuth.mockReturnValue({ user: null, ready: true });
    renderAt('STEWARD');
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('sends a member away from a steward page', () => {
    useAuth.mockReturnValue({ user: { role: 'MEMBER' }, ready: true });
    renderAt('STEWARD');
    expect(screen.getByText('home')).toBeInTheDocument();
  });

  it('shows the page to a steward', () => {
    useAuth.mockReturnValue({ user: { role: 'STEWARD' }, ready: true });
    renderAt('STEWARD');
    expect(screen.getByText('secret admin')).toBeInTheDocument();
  });
});
