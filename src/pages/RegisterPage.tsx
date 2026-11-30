import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Moon,
  Sun,
  User,
  Zap,
} from 'lucide-react';
import {
  AppRoutePath,
  evaluatePasswordStrength,
  mapFirebaseAuthError,
  validateRegistrationInput,
} from '../utils/authValidation';

interface RegisterPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigateRoute: (route: AppRoutePath) => void;
  onRegisterWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<void>;
  onRegisterWithGoogle: () => Promise<void>;
}

const AUTH_VISUAL_PATH = '/src/assets/images/auth_ev_cockpit_visual_1796030730328.jpg';

export const RegisterPage: React.FC<RegisterPageProps> = ({
  theme,
  onToggleTheme,
  onNavigateRoute,
  onRegisterWithEmail,
  onRegisterWithGoogle,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [visualFailed, setVisualFailed] = useState(false);

  const strength = evaluatePasswordStrength(password);
  const passwordsMatch =
    confirmPassword.length > 0 && password.length > 0 && password === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const validationError = validateRegistrationInput({
      fullName,
      email,
      password,
      confirmPassword,
      acceptedTerms,
    });
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setLoadingEmail(true);
    try {
      await onRegisterWithEmail(fullName.trim(), email.trim(), password);
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setErrorMessage(null);
    setLoadingGoogle(true);
    try {
      await onRegisterWithGoogle();
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setLoadingGoogle(false);
    }
  };

  const isBusy = loadingEmail || loadingGoogle;

  const strengthBarColor =
    strength.score <= 1
      ? 'bg-rose-500'
      : strength.score === 2
      ? 'bg-amber-500'
      : strength.score === 3
      ? 'bg-emerald-500'
      : 'bg-lime-500';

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
            Create Your EV Driver Account
          </div>
          <h2
            className="text-3xl font-extrabold tracking-tight text-white leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Reserve Fast-Charging Slots Before You Arrive.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Join ChargeSpot to discover compatible CCS2, Type 2, and CHAdeMO chargers,
            lock in guaranteed time slots, and check in with your digital QR pass.
          </p>
          <div className="pt-3 border-t border-slate-800/90 flex items-center gap-3 text-xs text-slate-400">
            <span>Real-Time Station Discovery</span>
            <span>·</span>
            <span>Transparent Tariffs</span>
            <span>·</span>
            <span>QR Pass Check-In</span>
          </div>
        </div>
      </div>

      {/* Right Side: Registration Form */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 xl:p-12">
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

        <div className="w-full max-w-md mx-auto my-6 space-y-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 lg:hidden mb-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                <Zap className="w-3.5 h-3.5" />
              </div>
              <span className="text-base font-extrabold text-slate-900 dark:text-white">
                Charge<span className="text-emerald-600 dark:text-emerald-400">Spot</span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Create your account
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Start discovering EV charging stations and booking charging slots.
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

          <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
            {/* Full Name */}
            <div>
              <label
                htmlFor="register-fullname"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="register-fullname"
                  type="text"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Email Address */}
            <div>
              <label
                htmlFor="register-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="register-email"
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

            {/* Password */}
            <div>
              <label
                htmlFor="register-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters recommended"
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

              {/* Password Strength Indicator */}
              {password.length > 0 && (
                <div className="mt-2 space-y-1.5" aria-live="polite">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400">
                      Password strength
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {strength.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((level) => (
                      <div
                        key={level}
                        className={`h-1.5 rounded-full transition-colors ${
                          strength.score >= level
                            ? strengthBarColor
                            : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span
                      className={
                        strength.checks.minLength
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : ''
                      }
                    >
                      8+ chars
                    </span>
                    <span>·</span>
                    <span
                      className={
                        strength.checks.hasUpperAndLower
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : ''
                      }
                    >
                      Upper & lower case
                    </span>
                    <span>·</span>
                    <span
                      className={
                        strength.checks.hasNumber
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : ''
                      }
                    >
                      Number
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label
                htmlFor="register-confirm-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="register-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {passwordsMatch && (
                <p className="mt-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Passwords match</span>
                </p>
              )}
              {passwordsMismatch && (
                <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                  Passwords do not match yet
                </p>
              )}
            </div>

            {/* Terms and Conditions Checkbox */}
            <div className="pt-1">
              <label className="inline-flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>
                  I agree to the ChargeSpot Terms of Service and Privacy Policy for EV
                  station reservations.
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full py-2.5 px-4 text-sm font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {loadingEmail && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loadingEmail ? 'Creating Account...' : 'Create Account'}</span>
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
            <span className="bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-400 whitespace-nowrap">
              Or sign up with
            </span>
            <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={handleGoogleSignUp}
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
            <span>{loadingGoogle ? 'Connecting to Google...' : 'Sign Up with Google'}</span>
          </button>

          <p className="text-xs sm:text-sm text-center text-slate-600 dark:text-slate-400">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => onNavigateRoute('/login')}
              className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Sign In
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
