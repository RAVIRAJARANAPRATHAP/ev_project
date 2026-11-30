import React, { useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Moon,
  Sun,
  Zap,
} from 'lucide-react';
import {
  AppRoutePath,
  mapFirebaseAuthError,
  validateEmailFormat,
} from '../utils/authValidation';

interface LoginPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigateRoute: (route: AppRoutePath) => void;
  onLoginWithEmail: (
    email: string,
    password: string,
    rememberMe: boolean
  ) => Promise<void>;
  onLoginWithGoogle: () => Promise<void>;
}

const AUTH_VISUAL_PATH = '/src/assets/images/auth_ev_cockpit_visual_1796030730328.jpg';

export const LoginPage: React.FC<LoginPageProps> = ({
  theme,
  onToggleTheme,
  onNavigateRoute,
  onLoginWithEmail,
  onLoginWithGoogle,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [visualFailed, setVisualFailed] = useState(false);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const emailErr = validateEmailFormat(email);
    if (emailErr) {
      setErrorMessage(emailErr);
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setLoadingEmail(true);
    try {
      await onLoginWithEmail(email, password, rememberMe);
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleGoogleClick = async () => {
    setErrorMessage(null);
    setLoadingGoogle(true);
    try {
      await onLoginWithGoogle();
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setLoadingGoogle(false);
    }
  };

  const isBusy = loadingEmail || loadingGoogle;

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Left Side: EV Visual & Branding */}
      <div className="hidden lg:flex lg:col-span-6 relative bg-slate-900 text-white p-10 xl:p-14 flex-col justify-between overflow-hidden">
        {!visualFailed && (
          <img
            src={AUTH_VISUAL_PATH}
            alt="High-tech electric vehicle DC fast charging connector"
            referrerPolicy="no-referrer"
            onError={() => setVisualFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-slate-950/40" />

        <div className="relative z-10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigateRoute('/')}
            className="inline-flex items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <Zap className="w-4 h-4" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-white">
              Charge<span className="text-emerald-400">Spot</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateRoute('/')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </button>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <div className="text-xs font-semibold text-lime-400">
            EV Charging Discovery & Slot Booking
          </div>
          <h2
            className="text-3xl font-extrabold tracking-tight text-white leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Welcome Back to Your EV Charging Command Center.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Sign in to discover nearby DC fast chargers, reserve time slots with
            zero waiting, and access your digital QR check-in passes.
          </p>
          <div className="pt-3 border-t border-slate-800/90 flex items-center gap-3 text-xs text-slate-400">
            <span>Google Maps Live Network</span>
            <span>·</span>
            <span>Instant QR Pass</span>
            <span>·</span>
            <span>Role-Verified Access</span>
          </div>
        </div>
      </div>

      {/* Right Side: Login Form */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 xl:p-14">
        {/* Top bar for mobile/desktop theme toggle */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigateRoute('/')}
            className="lg:invisible inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 cursor-pointer"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-lime-400" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-700" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>

        {/* Form Container */}
        <div className="w-full max-w-md mx-auto my-8 space-y-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 lg:hidden mb-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                <Zap className="w-3.5 h-3.5" />
              </div>
              <span className="text-base font-extrabold text-slate-900 dark:text-white">
                Charge<span className="text-emerald-600 dark:text-emerald-400">Spot</span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Sign in to your account
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Enter your email and password or continue with Google.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/70 text-xs font-semibold text-rose-700 dark:text-rose-300"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => onNavigateRoute('/forgot-password')}
                  className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Remember me on this device</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full py-2.5 px-4 text-sm font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {loadingEmail && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loadingEmail ? 'Signing In...' : 'Sign In'}</span>
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
            <span className="bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-400 whitespace-nowrap">
              Or continue with
            </span>
            <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={handleGoogleClick}
            className="w-full py-2.5 px-4 text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-50 text-slate-800 dark:text-slate-100 transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer"
          >
            {loadingGoogle ? (
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.74-.06-1.47-.19-2.18H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.06Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.5 1.18-4.22 1.18-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.02 21.17 7.18 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.02 14.03c-.25-.74-.39-1.54-.39-2.37 0-.83.14-1.63.39-2.37V6.15H1.01A11.98 11.98 0 0 0 0 11.66c0 1.92.46 3.74 1.01 5.51l4.01-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.18 0 3.02 2.83 1.01 6.83l4.01 3.14c.98-2.95 3.73-5.22 6.98-5.22Z"
                />
              </svg>
            )}
            <span>{loadingGoogle ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

          <p className="text-xs sm:text-sm text-center text-slate-600 dark:text-slate-400">
            Don&apos;t have an account?{' '}
            <button
              type="button"
              onClick={() => onNavigateRoute('/register')}
              className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Create Account
            </button>
          </p>
        </div>

        <div className="text-xs text-slate-400 dark:text-slate-500 text-center">
          Protected by Firebase Authentication · ChargeSpot EV Network
        </div>
      </div>
    </div>
  );
};
