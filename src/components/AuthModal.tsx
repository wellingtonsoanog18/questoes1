import React, { useState } from 'react';
import { User, Lock, ArrowRight, Sparkles, X, ShieldCheck, CloudCheck } from 'lucide-react';
import { UserProfile } from '../types/auth';
import { getFirestoreUser, saveFirestoreUser } from '../services/firebase';
import { createDefaultUserProfile } from '../utils/authLogic';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (profile: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess
}) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nome, setNome] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();

    try {
      if (tab === 'login') {
        // 1. Try server first
        let loginOk = false;
        let userProfileData: UserProfile | null = null;

        try {
          const resp = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: cleanUser, password: cleanPass })
          });
          const data = await resp.json();
          if (resp.ok && data.success && data.profile) {
            loginOk = true;
            userProfileData = data.profile;
          }
        } catch (serverErr) {
          console.warn('Server login error, attempting Firestore directly:', serverErr);
        }

        // 2. If server didn't succeed, check Firestore directly (cross-device fallback)
        if (!loginOk) {
          try {
            const fireUser = await getFirestoreUser(cleanUser);
            if (fireUser && fireUser.password === cleanPass) {
              loginOk = true;
              userProfileData = fireUser.profile;
              // Synchronize with server cache in background
              fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: cleanUser, password: cleanPass })
              }).catch(() => {});
            }
          } catch (fireErr) {
            console.warn('Firestore fallback login error:', fireErr);
          }
        }

        if (loginOk && userProfileData) {
          onLoginSuccess(userProfileData);
          onClose();
          return;
        }

        throw new Error('Usuário ou senha incorretos.');
      } else {
        // Tab === 'register'
        let regOk = false;
        let newProf: UserProfile | null = null;

        // Try server register
        try {
          const resp = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: cleanUser, password: cleanPass, nome: nome.trim() || cleanUser })
          });
          const data = await resp.json();
          if (resp.ok && data.success && data.profile) {
            regOk = true;
            newProf = data.profile;
          } else if (data.error && data.error.includes('já está cadastrado')) {
            throw new Error(data.error);
          }
        } catch (err: any) {
          if (err.message && err.message.includes('já está cadastrado')) {
            throw err;
          }
        }

        // If server failed due to network/container, write directly to Firestore
        if (!regOk) {
          try {
            const existing = await getFirestoreUser(cleanUser);
            if (existing) {
              throw new Error('Este nome de usuário já está cadastrado em outro dispositivo');
            }

            const freshProfile = createDefaultUserProfile(cleanUser, nome.trim() || cleanUser);
            await saveFirestoreUser({
              username: cleanUser,
              password: cleanPass,
              profile: freshProfile
            });

            regOk = true;
            newProf = freshProfile;

            // Notify server in background
            fetch('/api/auth/register', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ username: cleanUser, password: cleanPass, nome: nome.trim() || cleanUser })
            }).catch(() => {});
          } catch (fireErr: any) {
            throw new Error(fireErr.message || 'Erro ao criar conta na nuvem.');
          }
        }

        if (regOk && newProf) {
          onLoginSuccess(newProf);
          onClose();
          return;
        }

        throw new Error('Não foi possível concluir o cadastro.');
      }
    } catch (err: any) {
      setError(err.message || 'Erro ao processar');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'aluno', password: '123' })
      });
      const data = await resp.json();
      if (data.success) {
        onLoginSuccess(data.profile);
        onClose();
      }
    } catch (err: any) {
      setError('Erro ao entrar com usuário demo');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#18181b] border border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                {tab === 'login' ? 'Área do Candidato' : 'Criar Conta de Estudos'}
              </h2>
              <p className="text-xs text-slate-400">
                Grave seus acertos, erros e receba diagnósticos do que estudar mais
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="flex border-b border-zinc-800 px-5 pt-3 gap-6 text-sm">
          <button
            onClick={() => { setTab('login'); setError(null); }}
            className={`pb-3 font-medium transition-colors relative cursor-pointer ${
              tab === 'login' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Entrar
            {tab === 'login' && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />}
          </button>

          <button
            onClick={() => { setTab('register'); setError(null); }}
            className={`pb-3 font-medium transition-colors relative cursor-pointer ${
              tab === 'register' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Cadastrar Novo Aluno
            {tab === 'register' && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />}
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/40 text-rose-300 text-xs">
              {error}
            </div>
          )}

          {tab === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Seu Nome Completo
              </label>
              <input
                type="text"
                placeholder="Ex: Wellington Silva"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#202024] border border-zinc-800 text-slate-200 text-sm focus:outline-none focus:border-blue-500 placeholder:text-zinc-600"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Usuário (Login)
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Ex: wellington"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 pl-9 rounded-xl bg-[#202024] border border-zinc-800 text-slate-200 text-sm focus:outline-none focus:border-blue-500 placeholder:text-zinc-600"
              />
              <User className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Senha
            </label>
            <div className="relative">
              <input
                type="password"
                placeholder="Sua senha simples"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 pl-9 rounded-xl bg-[#202024] border border-zinc-800 text-slate-200 text-sm focus:outline-none focus:border-blue-500 placeholder:text-zinc-600"
              />
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#1d4ed8] hover:bg-[#2563eb] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-blue-900/30"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <span>{tab === 'login' ? 'Entrar e Acompanhar Estudos' : 'Criar Conta'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {/* Quick Demo Login */}
          <div className="pt-2 border-t border-zinc-800/80 text-center">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full py-2 px-3 rounded-xl bg-zinc-800/80 hover:bg-zinc-700 text-slate-300 text-xs font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Entrar como Aluno Demo (com histórico e diagnóstico pré-carregado)</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
