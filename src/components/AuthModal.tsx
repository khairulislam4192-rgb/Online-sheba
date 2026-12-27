import React, { useState } from 'react';
import { Lock, Mail, Store, ArrowRight, ShieldCheck, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { signIn, signUp } from '../lib/api';
import { UserProfile } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onSuccess: (user: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onSuccess }) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shopName, setShopName] = useState('Online Sheba');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (mode === 'signin') {
        const user = await signIn(email, password);
        onSuccess(user);
      } else {
        if (!shopName.trim()) {
          throw new Error('Please enter your business or shop name.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters long.');
        }
        const user = await signUp(email, password, shopName);
        onSuccess(user);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickDemo = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const demoEmail = 'owner@onlinesheba.com';
      const demoPass = 'sheba1234';
      try {
        const user = await signIn(demoEmail, demoPass);
        onSuccess(user);
      } catch {
        const user = await signUp(demoEmail, demoPass, 'Online Sheba');
        onSuccess(user);
      }
    } catch (err: any) {
      setError(err.message || 'Demo login failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#0B1210]/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111A17] rounded-xl max-w-md w-full border border-[#E2E5DE] dark:border-[#1F2D28] overflow-hidden">
        <div className="p-6 text-center bg-[#F4F5F2] dark:bg-[#0E1614] border-b border-[#E2E5DE] dark:border-[#1F2D28]">
          <div className="mx-auto w-11 h-11 rounded-lg bg-[#0F3D34] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#081210] flex items-center justify-center font-bold text-base mb-3">
            OS
          </div>
          <h2 className="text-xl font-bold text-[#14201C] dark:text-[#EDF4F0] tracking-tight">
            Online Sheba
          </h2>
          <p className="text-xs text-[#5A6A63] dark:text-[#8CA097] mt-1">
            Daily Accounts, Sales & Agent Ledger
          </p>
          <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-[#0E7A5F] dark:text-[#34D399] font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Private & isolated business accounts</span>
          </p>
        </div>

        <div className="px-6 pt-4 flex border-b border-[#ECEFE9] dark:border-[#1B2823]">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`flex-1 pb-3 text-xs font-semibold border-b-2 transition-colors ${
              mode === 'signin'
                ? 'border-[#0F3D34] text-[#0F3D34] dark:border-[#2DD4BF] dark:text-[#2DD4BF]'
                : 'border-transparent text-[#6A7B73] hover:text-[#14201C] dark:hover:text-[#EDF4F0]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`flex-1 pb-3 text-xs font-semibold border-b-2 transition-colors ${
              mode === 'signup'
                ? 'border-[#0F3D34] text-[#0F3D34] dark:border-[#2DD4BF] dark:text-[#2DD4BF]'
                : 'border-transparent text-[#6A7B73] hover:text-[#14201C] dark:hover:text-[#EDF4F0]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#3A1616] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3] mb-1.5">
                Shop / Business Name
              </label>
              <div className="relative">
                <Store className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7A8A82]" />
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Online Sheba Computer"
                  className="w-full pl-9 pr-3 py-2.5 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs font-medium text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3] mb-1.5">
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7A8A82]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-9 pr-3 py-2.5 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs font-medium text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3] mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7A8A82]" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2.5 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs font-medium text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A8A82] hover:text-[#14201C] dark:hover:text-[#EDF4F0]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0F3D34] hover:bg-[#155E4E] text-[#F4F5F2] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF] dark:text-[#081210] text-xs font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{isLoading ? 'Processing...' : mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={handleQuickDemo}
              disabled={isLoading}
              className="text-xs text-[#0F3D34] dark:text-[#2DD4BF] hover:underline font-semibold"
            >
              Quick Demo Sign In
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
