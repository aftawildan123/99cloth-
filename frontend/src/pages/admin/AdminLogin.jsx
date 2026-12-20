import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch, setAdminSession } from '../../lib/api';

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAdminSession(res.token, res.user, rememberMe);
      navigate('/admin', { replace: true });
    } catch (err) {
      if (err?.status === 429) {
        setError('Terlalu banyak percobaan. Coba lagi dalam 1 menit.');
      } else if (err?.status === 401) {
        setError('Email atau kata sandi salah.');
      } else {
        setError(err?.message || 'Gagal masuk. Silakan coba lagi.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-8">
        <div className="text-center">
          <Link to="/" className="inline-block font-display text-4xl tracking-wider text-text">
            99 CLOTH
          </Link>
          <p className="mt-1 font-mono text-xs font-semibold uppercase tracking-widest text-accent">
            Admin Panel Surabaya
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          {error && (
            <div role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="admin-email" className="block text-xs font-semibold text-text mb-1">
              Email / Username
            </label>
            <input
              id="admin-email"
              type="text"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin"
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-semibold text-text mb-1">
              Kata Sandi
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-3.5 pr-24 py-2.5 rounded-xl border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full font-mono text-xs uppercase tracking-wider text-muted hover:text-accent cursor-pointer"
              >
                {showPassword ? 'Sembunyi' : 'Tampilkan'}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-muted cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-line bg-bg accent-accent"
            />
            <span>Ingat sesi saya</span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary w-full min-h-[44px] py-3 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            {loading ? 'Memproses...' : 'Masuk ke Dashboard'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link to="/" className="font-mono text-xs uppercase tracking-wider text-muted hover:text-accent">
            ← Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
