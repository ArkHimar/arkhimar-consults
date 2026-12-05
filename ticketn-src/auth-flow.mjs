export const entryPath = '/ticketn/sign-in';
export const eventsPath = '/ticketn/events';

export const screens = {
  'sign-in': ['Welcome back.', 'Your next great experience awaits.'],
  'sign-up': ['Your next experience starts here.', 'Discover more. Experience more. Live more.'],
  'forgot-password': ['Let’s get you back in.', 'Enter your email address to receive password reset instructions.'],
  'reset-password': ['A fresh start.', 'Create a new password to secure your Ticketn account.'],
  'verify-email': ['One more step.', 'Verify your email address to continue your Ticketn experience.'],
  'check-email': ['Check your inbox.', 'If an account exists for that email address, you’ll receive instructions to reset your password.'],
  onboarding: ['Make it yours.', 'Tell us what brings you here.'],
  preferences: ['Make every event yours.', 'Choose what you’d like to discover.'],
  studio: ['Digital Twin Studio', 'Manage your private discovery preferences and consent.'],
  organizer: ['Bring people together.', 'Everything you need to create extraordinary experiences.'],
  invitation: ['Be part of something great.', 'Great experiences take great teams.'],
  'two-factor': ['A little extra security.', 'Verify your identity to continue securely.'],
  'session-expired': ['Welcome back, again.', 'Sign in to pick up where you left off.'],
  error: ['That didn’t go to plan.', 'Try again or return to sign in.'],
  success: ['You’re in.', 'Extraordinary experiences are waiting.'],
};

export const interests = ['Music & Live Entertainment', 'Business & Networking', 'Arts & Culture', 'Sports & Adventure', 'Faith & Community', 'Lifestyle & Social Experiences'];
export const intentions = ['Discover events', 'Organize events', 'Join an event team'];

export function screenFrom(url) {
  const mode = url.searchParams.get('view');
  return Object.hasOwn(screens, mode) ? mode : 'sign-in';
}

export function callbackFrom(url) {
  const mode = screenFrom(url);
  return {
    mode,
    code: url.searchParams.get('code'),
    failed: url.searchParams.has('error') || new URLSearchParams(url.hash.slice(1)).has('error'),
  };
}

export function pathFor(mode) {
  return mode === 'sign-in' ? entryPath : entryPath + '?view=' + encodeURIComponent(mode);
}

export function publicError(error, mode) {
  if (error?.status === 429) return 'Too many attempts. Wait a moment and try again.';
  if (error?.code === 'email_not_confirmed') return 'Verify your email before signing in.';
  if (error?.code === 'weak_password') return 'Choose a stronger password and try again.';
  if (mode === 'sign-in') return 'Couldn’t sign in with those details. Check your email and password and try again.';
  if (mode === 'two-factor') return 'That code could not be verified. Enter the current code from your authenticator app.';
  return 'We couldn’t complete that request. Please try again.';
}
