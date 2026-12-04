import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, Mail, Sparkles } from 'lucide-react';

interface AdminLoginProps {
  onLoginSuccess: (
    token: string,
    admin: { name: string; email: string; role: string }
  ) => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('admin@vccloset.com.br');
  const [password, setPassword] = useState('vccloset2026');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const rawText = await res.text();
      let data: {
        error?: string;
        token?: string;
        admin?: { name: string; email: string; role: string };
      } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }

      if (!res.ok || !data.token || !data.admin) {
        setError(
          data.error ||
            `Não foi possível autenticar (HTTP ${res.status}). Verifique a conexão com a API.`
        );
        return;
      }
      onLoginSuccess(data.token, data.admin);
    } catch {
      setError('Erro de conexão com o servidor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#6E655F] hover:text-[#1B1715] mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para a Vitrine VC Closet</span>
        </Link>

        <div className="bg-white rounded-3xl border border-[#E6DDD0] shadow-[0_20px_50px_rgba(27,23,21,0.07)] p-6 sm:p-8">
          <div className="text-center pb-6 border-b border-[#F3EDE4]">
            <span className="font-editorial text-3xl font-semibold tracking-[0.18em] text-[#1B1715] block">
              VC CLOSET
            </span>
            <span className="text-[10px] uppercase tracking-[0.26em] text-[#9E533E] font-semibold mt-1 block">
              Painel Administrativo & Estoque
            </span>
          </div>

          {/* Quick Demo Credentials Helper */}
          <div className="mt-5 p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-between gap-3">
            <div className="text-xs">
              <p className="font-semibold text-[#1B1715] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#9E533E]" />
                <span>Acesso Demonstrativo Lojista</span>
              </p>
              <p className="text-[11px] text-[#6E655F] mt-0.5">
                admin@vccloset.com.br • Senha: <strong>vccloset2026</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEmail('admin@vccloset.com.br');
                setPassword('vccloset2026');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#F3EDE4] hover:bg-[#E6DDD0] text-[11px] font-semibold text-[#1B1715] shrink-0"
            >
              Preencher
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            autoComplete="on"
            className="mt-5 space-y-4"
          >
            <div>
              <label
                htmlFor="admin-login-email"
                className="text-xs font-semibold text-[#1B1715] block mb-1.5"
              >
                E-mail Corporativo
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#6E655F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-sm outline-none focus:border-[#9E533E]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-login-password"
                className="text-xs font-semibold text-[#1B1715] block mb-1.5"
              >
                Senha de Acesso
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#6E655F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-sm outline-none focus:border-[#9E533E]"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-6 rounded-full bg-[#1B1715] hover:bg-[#9E533E] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors min-h-[48px]"
            >
              <Lock className="w-4 h-4" />
              <span>{loading ? 'Autenticando...' : 'Entrar no Painel'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
