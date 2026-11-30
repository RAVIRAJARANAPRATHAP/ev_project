export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too short' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  checks: {
    minLength: boolean;
    hasUpperAndLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
  };
}

export function validateEmailFormat(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Email address is required.';
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= 8,
    hasUpperAndLower: /[a-z]/.test(password) && /[A-Z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSpecial: /[^A-Za-z0-9]/.test(password),
  };

  if (password.length === 0 || password.length < 6) {
    return {
      score: 0,
      label: 'Too short',
      checks,
    };
  }

  let rawScore = 0;
  if (checks.minLength) rawScore += 1;
  if (checks.hasUpperAndLower) rawScore += 1;
  if (checks.hasNumber) rawScore += 1;
  if (checks.hasSpecial) rawScore += 1;

  const score = Math.max(1, Math.min(4, rawScore)) as 1 | 2 | 3 | 4;
  const labels: Record<1 | 2 | 3 | 4, PasswordStrengthResult['label']> = {
    1: 'Weak',
    2: 'Fair',
    3: 'Good',
    4: 'Strong',
  };

  return {
    score,
    label: labels[score],
    checks,
  };
}

export function validateRegistrationInput(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}): string | null {
  if (!input.fullName.trim() || input.fullName.trim().length < 2) {
    return 'Please enter your full name (at least 2 characters).';
  }
  const emailErr = validateEmailFormat(input.email);
  if (emailErr) return emailErr;

  if (input.password.length < 6) {
    return 'Password must be at least 6 characters long.';
  }
  if (input.password !== input.confirmPassword) {
    return 'Passwords do not match. Please re-enter your confirmation password.';
  }
  if (!input.acceptedTerms) {
    return 'Please accept the Terms and Conditions to create your account.';
  }
  return null;
}

export function mapFirebaseAuthError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const codeMatch = raw.match(/\((auth\/[^)]+)\)/);
  const code = codeMatch ? codeMatch[1] : raw;

  if (
    code.includes('auth/invalid-credential') ||
    code.includes('auth/wrong-password') ||
    code.includes('auth/user-not-found')
  ) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (code.includes('auth/email-already-in-use')) {
    return 'An account with this email address already exists. Please sign in instead.';
  }
  if (code.includes('auth/weak-password')) {
    return 'Password is too weak. Please use at least 6 characters with a mix of letters and numbers.';
  }
  if (code.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (code.includes('auth/too-many-requests')) {
    return 'Too many unsuccessful attempts. Please wait a moment or reset your password.';
  }
  if (code.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in Firebase Console. Enable Email/Password under Authentication → Sign-in method, or use Continue with Google.';
  }
  if (code.includes('auth/popup-closed-by-user')) {
    return 'Sign-in popup was closed before completing authentication.';
  }
  if (code.includes('auth/unauthorized-domain')) {
    return 'This domain is not yet authorized in Firebase Console. Add your domain under Authentication → Settings → Authorized domains.';
  }
  return raw.replace(/^Firebase:\s*/i, '') || 'Authentication failed. Please try again.';
}

export type AppRoutePath =
  | '/'
  | '/login'
  | '/register'
  | '/forgot-password'
  | '/discover'
  | '/bookings'
  | '/admin';

export function normalizeRoutePath(pathname: string): AppRoutePath {
  const clean = (pathname.split('?')[0] || '/').replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/':
      return '/';
    case '/login':
      return '/login';
    case '/register':
      return '/register';
    case '/forgot-password':
      return '/forgot-password';
    case '/discover':
    case '/dashboard':
      return '/discover';
    case '/bookings':
    case '/my-bookings':
      return '/bookings';
    case '/admin':
      return '/admin';
    default:
      return '/';
  }
}

export function resolveRouteGuard(params: {
  route: AppRoutePath;
  isAuthenticated: boolean;
  isAdmin: boolean;
}): { allowed: boolean; redirectTo: AppRoutePath | null } {
  const { route, isAuthenticated, isAdmin } = params;

  // Rule 5: Logged-in users visiting /login or /register are redirected to their dashboard
  if (isAuthenticated && (route === '/login' || route === '/register')) {
    return { allowed: false, redirectTo: '/discover' };
  }

  // Rule 2: Private dashboard pages require authentication
  if (
    !isAuthenticated &&
    (route === '/discover' || route === '/bookings' || route === '/admin')
  ) {
    return { allowed: false, redirectTo: '/login' };
  }

  // Rule 4: Non-admin users visiting /admin are redirected to /discover
  if (isAuthenticated && route === '/admin' && !isAdmin) {
    return { allowed: false, redirectTo: '/discover' };
  }

  return { allowed: true, redirectTo: null };
}
