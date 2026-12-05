import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient, type User } from '@supabase/supabase-js';
import { callbackFrom, eventsPath, intentions, pathFor, publicError, screens } from './auth-flow.mjs';
import { TwinPreferences } from './twin-preferences';

type Mode = keyof typeof screens;
type Settings = { url?: string; key?: string; google?: boolean; privacy?: string; terms?: string; help?: string };
const config: Settings = (globalThis as typeof globalThis & { __TICKETN_AUTH__?: Settings }).__TICKETN_AUTH__ ?? {};
const ticketnStorageKey = 'ticketn.auth.v1';
const unavailable = 'Account access is unavailable in this preview.';
const callback = callbackFrom(new URL(location.href));
if (callback.code || callback.failed || location.hash) history.replaceState(null, '', pathFor(callback.mode));

function storage(persistent: boolean) {
  return persistent ? localStorage : sessionStorage;
}

let remember = false;
try {
  remember = localStorage.getItem(ticketnStorageKey + '.remember') === 'yes';
} catch { /* Storage can be restricted by the browser. */ }

const sessionStorageAdapter = {
  getItem: (key: string) => storage(remember).getItem(key),
  setItem: (key: string, value: string) => storage(remember).setItem(key, value),
  removeItem: (key: string) => storage(remember).removeItem(key),
};

function persistence(value: boolean) {
  if (remember === value) return;
  const previous = storage(remember);
  previous.removeItem(ticketnStorageKey);
  previous.removeItem(ticketnStorageKey + '-code-verifier');
  remember = value;
  localStorage.setItem(ticketnStorageKey + '.remember', value ? 'yes' : 'no');
}

const client = config.url && config.key ? createClient(config.url, config.key, {
  auth: {
    flowType: 'pkce',
    detectSessionInUrl: false,
    storageKey: ticketnStorageKey,
    storage: sessionStorageAdapter,
  },
}) : null;

const iconPaths = {
  email: <><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-9 6a2 2 0 0 1-2 0L2 7"/></>,
  lock: <><rect x="4" y="11" width="16" height="11" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></>,
  hidden: <><path d="M3 3l18 18M10 5.2a10 10 0 0 1 2-.2c6.4 0 10 7 10 7a16 16 0 0 1-2.4 3.2M6.3 6.4C3.5 8.5 2 12 2 12s3.6 7 10 7a10 10 0 0 0 5.5-1.7"/><path d="M10 10a3 3 0 0 0 4 4"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  diagonal: <path d="M5 19 19 5M7 5h12v12"/>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/></>,
};
function Icon({name, size = 17}: {name: keyof typeof iconPaths; size?: number}) {
  return <svg className={name} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconPaths[name]}</svg>;
}

function Mark({small = false}: {small?: boolean}) {
  return <svg className={small ? undefined : 'auth-mark'} viewBox="0 0 38 34" aria-hidden="true">
    <path d="M0 3Q0 0 3 0H35Q38 0 38 3V10A7 7 0 0 0 38 24V31Q38 34 35 34H3Q0 34 0 31V24A7 7 0 0 0 0 10Z" fill="var(--mark)"/>
    <path d="M8 9H30V14H22V26H16V14H8Z" fill="var(--cut)"/>
  </svg>;
}

function GoogleMark() {
  return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-1.9 4.6-4.1 6v5.1h6.6c3.9-3.6 6.1-8.8 6.1-14.8Z"/>
    <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-5l-6.6-5.1c-1.8 1.2-4.2 2-6.9 2-5.3 0-9.8-3.6-11.4-8.5H5.8v5.3A20 20 0 0 0 24 44Z"/>
    <path fill="#FBBC05" d="M12.6 27.4a12 12 0 0 1 0-6.8v-5.3H5.8a20 20 0 0 0 0 17.4l6.8-5.3Z"/>
    <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.9 3.1l5.8-5.8A19.3 19.3 0 0 0 24 4 20 20 0 0 0 5.8 15.3l6.8 5.3c1.6-4.9 6.1-8.5 11.4-8.5Z"/>
  </svg>;
}

function Field({label, name, type = 'text', placeholder, autoComplete, minLength, defaultValue, help}: {
  label: string; name: string; type?: string; placeholder?: string; autoComplete?: string; minLength?: number; defaultValue?: string; help?: string;
}) {
  const [visible, setVisible] = useState(false);
  const password = type === 'password';
  const input = useRef<HTMLInputElement>(null);
  const togglePassword = () => {
    const selection = input.current && [input.current.selectionStart, input.current.selectionEnd] as const;
    setVisible(value => !value);
    requestAnimationFrame(() => { if (selection?.[0] != null && selection[1] != null) input.current?.setSelectionRange(...selection); });
  };
  return <div className="field">
    <label htmlFor={name}>{label}</label>
    <div className="field-box">
      <Icon name={type === 'email' ? 'email' : password || name === 'code' ? 'lock' : 'user'}/>
      <input id={name} ref={input} name={name} type={visible ? 'text' : type} autoComplete={autoComplete}
        placeholder={placeholder} defaultValue={defaultValue} minLength={minLength} maxLength={name === 'code' ? 6 : 254}
        pattern={name === 'code' ? '[0-9]{6}' : undefined} inputMode={name === 'code' ? 'numeric' : undefined}
        aria-describedby={help ? name + '-help' : undefined} onInput={event => {
          if (event.currentTarget.hasAttribute('aria-invalid')) {
            event.currentTarget.removeAttribute('aria-invalid');
            event.currentTarget.removeAttribute('aria-describedby');
          }
        }} required />
      {password && <button className="icon-button" type="button" aria-label={visible ? 'Hide password' : 'Show password'}
        aria-controls={name} onPointerDown={event => event.preventDefault()} onClick={togglePassword}><Icon name={visible ? 'hidden' : 'eye'}/></button>}
    </div>
    {help && <p id={name + '-help'} className="field-help">{help}</p>}
  </div>;
}

function Choices({label, options, values = []}: {label: string; options: string[]; values?: string[]}) {
  return <fieldset className="choice-group" aria-label={label}>{options.map(option =>
    <label className="choice" key={option}><input type="checkbox" name="choice" value={option} defaultChecked={values.includes(option)}/>{option}</label>
  )}</fieldset>;
}

const publicViews: Mode[] = ['sign-in', 'sign-up', 'forgot-password', 'verify-email', 'check-email', 'session-expired', 'invitation', 'error'];
function App() {
  const initial = callback.mode as Mode;
  const [view, setView] = useState<Mode>(publicViews.includes(initial) ? initial : 'sign-in');
  const [dark, setDark] = useState(document.documentElement.dataset.theme !== 'light');
  const [busy, setBusy] = useState(Boolean(client));
  const [alert, setAlert] = useState('');
  const [notice, setNotice] = useState('');
  const [email, setEmail] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const signedIn = useRef(false);
  const [factorId, setFactorId] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [recovery, setRecovery] = useState(false);
  const card = useRef<HTMLElement>(null);
  const pending = useRef(Boolean(client));
  const holdUntil = useRef(0);
  const first = useRef(true);

  function navigate(mode: Mode, replace = false) {
    setAlert('');
    setNotice('');
    setView(mode);
    if (replace) history.replaceState(null, '', pathFor(mode));
    else if (location.pathname + location.search !== pathFor(mode)) history.pushState(null, '', pathFor(mode));
  }

  async function complete(user: User) {
    if (!client) return;
    setUser(user);
    const {data, error} = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) throw error;
    if (data.nextLevel === 'aal2' && data.currentLevel !== 'aal2') {
      const {data: factors, error: factorError} = await client.auth.mfa.listFactors();
      if (factorError) throw factorError;
      if (!factors.totp[0]) {
        navigate('error', true);
        setAlert('Your account requires a verification method this page does not currently support.');
        return;
      }
      setFactorId(factors.totp[0].id);
      navigate('two-factor', true);
      return;
    }
    signedIn.current = true;
    if (initial === 'studio') {
      navigate('studio', true);
      return;
    }
    navigate(user.user_metadata.onboarding_complete === true ? 'success' : 'onboarding', true);
  }

  useEffect(() => {
    const onPop = () => {
      const mode = callbackFrom(new URL(location.href)).mode as Mode;
      navigate(publicViews.includes(mode) || (mode === 'studio' && signedIn.current) ? mode : 'sign-in', true);
    };
    const onVisibility = () => document.body.classList.toggle('auth-paused', document.hidden);
    addEventListener('popstate', onPop);
    document.addEventListener('visibilitychange', onVisibility);
    onVisibility();
    const start = async () => {
      if (callback.failed) {
        navigate('error', true);
        setAlert(initial === 'reset-password' ? 'This reset link is invalid or has expired.' : 'The sign-in or verification request was cancelled or expired.');
        return;
      }
      if (!client) {
        if (callback.code || initial === 'reset-password') { navigate('error', true); setAlert(unavailable); }
        return;
      }
      if (callback.code) {
        const {data, error} = await client.auth.exchangeCodeForSession(callback.code);
        if (error || !data.session) {
          navigate('error', true);
          setAlert(initial === 'reset-password' ? 'This reset link is invalid or has expired. Request a fresh link.' : 'This link expired or was opened in a different browser. Start again.');
          return;
        }
        const redirectType = 'redirectType' in data ? data.redirectType : null;
        if (redirectType === 'recovery') {
          setRecovery(true);
          navigate('reset-password', true);
          return;
        }
        await complete(data.session.user);
      } else if (initial === 'reset-password') {
        navigate('error', true);
        setAlert('Open the password reset link from your email or request a fresh link.');
      } else if (initial === 'sign-in' || initial === 'success' || initial === 'onboarding' || initial === 'studio') {
        const {data} = await client.auth.getSession();
        if (data.session) {
          const {data: verified, error} = await client.auth.getUser();
          if (!error && verified.user) await complete(verified.user);
        }
      }
    };
    start().catch(() => { navigate('error', true); setAlert('Your session could not be verified. Please sign in again.'); })
      .finally(() => { pending.current = false; setBusy(false); });
    return () => {
      removeEventListener('popstate', onPop);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    document.title = screens[view][0] + ' | Ticketn';
    if (first.current) { first.current = false; return; }
    document.getElementById('auth-heading')?.focus({preventScroll: true});
  }, [view]);

  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown(Math.max(0, Math.ceil((holdUntil.current - Date.now()) / 1000))), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  function beginCooldown() {
    holdUntil.current = Date.now() + 60000;
    setCooldown(60);
  }

  const switchView = (event: React.MouseEvent<HTMLAnchorElement>, mode: Mode) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (!pending.current) navigate(mode);
  };

  const back = (mode: Mode, text: string) => <a href={pathFor(mode)} onClick={event => switchView(event, mode)}>{text}</a>;
  const redirect = (mode: Mode) => new URL(pathFor(mode), location.origin).href;

  async function transaction(work: () => Promise<void>) {
    if (pending.current) return;
    setAlert('');
    setNotice('');
    if (!client) { setAlert(unavailable); return; }
    pending.current = true;
    setBusy(true);
    try { await work(); }
    catch (error) { setAlert(publicError(error, view)); }
    finally { pending.current = false; setBusy(false); }
  }

  async function requestEmail(address: string, verify: boolean) {
    if (!client || Date.now() < holdUntil.current) return;
    const {error} = verify ? await client.auth.resend({type: 'signup', email: address, options: {emailRedirectTo: redirect('verify-email')}})
      : await client.auth.resetPasswordForEmail(address, {redirectTo: redirect('reset-password')});
    if (error && (error.status === 429 || !error.status || error.status >= 500)) throw error;
    beginCooldown();
    setEmail(address);
    navigate(verify ? 'verify-email' : 'check-email');
    if (verify) setNotice('If verification is still needed, look for a link in your inbox.');
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) || '');
    const address = value('email').trim();
    const password = value('password');
    if (pending.current) return;
    if (view === 'reset-password' && password !== value('confirm')) {
      setAlert('The passwords don’t match.');
      const confirmation = form.querySelector<HTMLInputElement>('#confirm');
      confirmation?.setAttribute('aria-invalid', 'true');
      confirmation?.setAttribute('aria-describedby', 'auth-error');
      confirmation?.focus();
      return;
    }
    void transaction(async () => {
      if (!client) return;
      if (view === 'sign-in' || view === 'session-expired') {
        persistence(data.has('remember'));
        const {data: result, error} = await client.auth.signInWithPassword({email: address, password});
        if (error) throw error;
        if (result.user && result.session) await complete(result.user);
      } else if (view === 'sign-up') {
        const {data: result, error} = await client.auth.signUp({
          email: address, password,
          options: {emailRedirectTo: redirect('verify-email'), data: {full_name: value('full-name').trim()}},
        });
        if (error && error.code !== 'user_already_exists') throw error;
        if (result.session && result.user) await complete(result.user);
        else {
          setEmail(address);
          beginCooldown();
          navigate('verify-email');
          setNotice('If verification is needed, look for a link in your inbox.');
        }
      } else if (view === 'forgot-password' || view === 'verify-email') {
        await requestEmail(address, view === 'verify-email');
      } else if (view === 'reset-password' && recovery) {
        const {error} = await client.auth.updateUser({password});
        if (error) throw error;
        setRecovery(false);
        const {error: signOutError} = await client.auth.signOut({scope: 'global'});
        if (signOutError) await client.auth.signOut({scope: 'local'});
        navigate('sign-in', true);
        setNotice('Your password was updated. Sign in with your new password.');
      } else if (view === 'two-factor' && factorId && user) {
        const {error} = await client.auth.mfa.challengeAndVerify({factorId, code: value('code')});
        if (error) throw error;
        await complete(user);
      } else if (user && view === 'onboarding') {
        const selected = data.getAll('choice').filter(item => typeof item === 'string' && intentions.includes(item)) as string[];
        const {data: result, error} = await client.auth.updateUser({data: {ticketn_intentions: selected}});
        if (error) throw error;
        setUser(result.user);
        navigate(selected.includes('Organize events') ? 'organizer' : 'preferences');
      } else if (user && view === 'organizer') {
        const {data: result, error} = await client.auth.updateUser({data: {
          ticketn_organizer_profile: {name: value('organization').trim(), country: value('country').trim(), currency: value('currency').trim().toUpperCase()},
        }});
        if (error) throw error;
        setUser(result.user);
        navigate('preferences');
      }
    });
  }

  async function finishOnboarding() {
    if (!client || !user) return;
    const {data, error} = await client.auth.updateUser({data: {
      onboarding_complete: true,
    }});
    if (error) throw error;
    setUser(data.user);
    navigate('success', true);
  }

  function google() {
    if (!config.google) {
      setAlert('Google sign-in is unavailable in this preview.');
      return;
    }
    void transaction(async () => {
      if (!client) return;
      const {error} = await client.auth.signInWithOAuth({provider: 'google', options: {redirectTo: redirect('sign-in')}});
      if (error) throw error;
    });
  }

  function clearTilt() {
    card.current?.style.removeProperty('--rx');
    card.current?.style.removeProperty('--ry');
  }

  function tilt(event: React.PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse' || pending.current || matchMedia('(prefers-reduced-motion: reduce)').matches ||
      event.currentTarget.contains(document.activeElement)) return clearTilt();
    const {left, top, width, height} = event.currentTarget.getBoundingClientRect();
    const clamp = (v: number) => Math.max(-3, Math.min(v, 3));
    event.currentTarget.style.setProperty('--rx', clamp(3 - (event.clientY - top) * 6 / height) + 'deg');
    event.currentTarget.style.setProperty('--ry', clamp((event.clientX - left) * 6 / width - 3) + 'deg');
  }

  const signIn = view === 'sign-in' || view === 'session-expired';
  const signUp = view === 'sign-up';
  const credentials = signIn || signUp;
  const [heading, description] = screens[view];
  const emailField = <Field name="email" label="Email address" type="email" placeholder="you@example.com" autoComplete="email" defaultValue={email}/>;
  const actionLabel: Partial<Record<Mode, string>> = {
    'sign-up': 'Create Account', 'forgot-password': 'Send Reset Link', 'reset-password': 'Reset Password',
    'verify-email': 'Resend Verification Link', 'two-factor': 'Verify Code', onboarding: 'Continue', preferences: 'Continue', organizer: 'Continue',
  };
  const action = signIn ? 'Sign In' : actionLabel[view];
  const terms = config.terms && config.privacy;

  return <div className="auth-page">
    <svg className="auth-orbits" viewBox="0 0 760 410" preserveAspectRatio="xMidYMin slice" fill="none" stroke="currentColor" aria-hidden="true">
      {Array.from({length: 16}, (_, index) => <ellipse key={index} cx="380" cy="-80" rx={190 + index * 24} ry={145 + index * 20} strokeWidth=".6"/>)}
    </svg>
    <header className="auth-header">
      <a className="wordmark" href="/ticketn/" aria-label="Ticketn home"><Mark small/>ticketn</a>
      <a className="back-link" href={eventsPath}>Back to events <Icon name="diagonal" size={13}/></a>
    </header>
    <main className="auth-stage" id="main">
      <section className="auth-card" aria-labelledby="auth-heading" onPointerMove={tilt} onPointerLeave={clearTilt} onFocusCapture={clearTilt} ref={card}>
        <div className="auth-intro">
          <Mark/>
          <h1 id="auth-heading" tabIndex={-1}>{heading}</h1>
          <p>{description}</p>
        </div>
        {(view === 'preferences' || view === 'studio') && client && user
          ? <TwinPreferences key={view} client={client} onboarding={view === 'preferences'} finish={finishOnboarding}/>
          : <form className="auth-form" key={view} onSubmit={submit} aria-busy={busy}>
          {signUp && <Field name="full-name" label="Full name" autoComplete="name" placeholder="Your full name"/>}
          {(credentials || view === 'forgot-password' || view === 'verify-email') && emailField}
          {(credentials || view === 'reset-password') && <Field name="password" label={view === 'reset-password' ? 'New password' : 'Password'}
            type="password" autoComplete={signIn ? 'current-password' : 'new-password'}
            placeholder={signIn ? 'Enter your password' : 'Enter a password'} minLength={signIn ? undefined : 8}
            help={signIn ? undefined : 'Use at least 8 characters.'}/>}
          {view === 'reset-password' && <Field name="confirm" label="Confirm new password" type="password" autoComplete="new-password" placeholder="Re-enter your password"/>}
          {signIn && <div className="auth-options">
            <label><input name="remember" type="checkbox" defaultChecked={remember}/> Remember me</label>
            {back('forgot-password', 'Forgot password?')}
          </div>}
          {view === 'two-factor' && <Field name="code" label="Authenticator code" autoComplete="one-time-code" placeholder="6-digit code"/>}
          {view === 'onboarding' && <Choices label="What brings you to Ticketn?" options={intentions} values={user?.user_metadata.ticketn_intentions}/>}
          {view === 'organizer' && <>
            <Field name="organization" label="Organizer or organization name" autoComplete="organization"/>
            <Field name="country" label="Country" autoComplete="country-name"/>
            <div className="field"><label htmlFor="currency">Preferred currency</label><select id="currency" name="currency" className="field-box" defaultValue="NGN"><option value="NGN">NGN – Nigerian naira</option><option value="GHS">GHS – Ghanaian cedi</option><option value="GBP">GBP – British pound</option><option value="USD">USD – US dollar</option><option value="EUR">EUR – Euro</option><option value="OTHER">Other</option></select></div>
          </>}
          <p id="auth-error" className="message" role="alert">{alert}</p>
          <p className="message info" role="status">{notice}</p>
          {action && <button className="auth-button" type="submit" disabled={busy || ((view === 'verify-email' || view === 'forgot-password') && cooldown > 0)}>
            {busy ? 'Please wait…' : (view === 'verify-email' || view === 'forgot-password') && cooldown ? 'Try again in ' + cooldown + 's' : action}{!busy && <Icon name="arrow"/>}
          </button>}
          {credentials && <>
            <div className="auth-divider">or</div>
            <button type="button" className="auth-button secondary" disabled={busy} onClick={google}><GoogleMark/>Continue with Google</button>
          </>}
          {signUp && terms && <p className="field-help">By creating an account, you agree to the <a href={config.terms}>Terms of Service</a> and <a href={config.privacy}>Privacy Policy</a>.</p>}
          {view === 'check-email' && <button className="auth-button secondary" type="button" disabled={busy || cooldown > 0 || !email}
            onClick={() => void transaction(() => requestEmail(email, false))}>{cooldown ? 'Resend in ' + cooldown + 's' : 'Resend instructions'}</button>}
          {view === 'success' && user && <>
            <a className="auth-button" href="/ticketn/dashboard">Organizer’s Workspace <Icon name="arrow"/></a>
            <a className="auth-button secondary" href={eventsPath}>Explore Events</a>
          </>}
          {view === 'success' && user && <a className="auth-button secondary" href={pathFor('studio')}>Digital Twin Studio</a>}
          {view === 'invitation' && <p className="field-help">Event team invitations are unavailable in this preview. Ask your event organizer about access.</p>}
        </form>}
        {signIn && <p className="auth-links">New to Ticketn? {back('sign-up', 'Create an account')}</p>}
        {signUp && <p className="auth-links">Already have an account? {back('sign-in', 'Sign in')}</p>}
        {(['verify-email', 'forgot-password', 'reset-password', 'check-email', 'error', 'invitation'] as Mode[]).includes(view) && <p className="auth-links">{back('sign-in', 'Back to Sign In')}{view === 'check-email' || view === 'error' ? <> · {back('forgot-password', view === 'check-email' ? 'Change email address' : 'Request reset link')}</> : null}</p>}
        {view === 'organizer' && <p className="auth-links"><button type="button" disabled={busy} onClick={() => navigate('preferences')}>Set up later</button></p>}
        {view === 'two-factor' && <p className="auth-links"><button type="button" disabled={busy} onClick={() => void transaction(async () => {
          const {error} = await client!.auth.signOut({scope: 'local'});
          if (error) throw error;
          signedIn.current = false;
          setUser(null);
          setFactorId('');
          navigate('sign-in', true);
        })}>Cancel and sign out</button></p>}
        {view === 'success' && <p className="auth-links"><button type="button" disabled={busy} onClick={() => void transaction(async () => {
          const {error} = await client!.auth.signOut({scope: 'local'});
          if (error) throw error;
          signedIn.current = false;
          setUser(null);
          navigate('sign-in', true);
        })}>Sign out</button></p>}
      </section>
    </main>
    <footer className="auth-footer">
      <strong>Life happens live.</strong>
      <nav aria-label="Account information">
        {config.privacy && <a href={config.privacy}>Privacy Policy</a>}
        {config.terms && <a href={config.terms}>Terms of Service</a>}
        {config.help && <a href={config.help}>Help Centre</a>}
        <button type="button" onClick={() => {
          const theme = dark ? 'light' : 'dark';
          document.documentElement.dataset.theme = theme;
          try { localStorage.setItem('ticketn.theme', theme); } catch { /* Apply for the current page. */ }
          setDark(!dark);
        }}>{dark ? 'Light theme' : 'Dark theme'}</button>
      </nav>
    </footer>
  </div>;
}

try {
  if (localStorage.getItem('ticketn.theme') === 'light') document.documentElement.dataset.theme = 'light';
} catch { /* The default matches the supplied sign-in reference. */ }
createRoot(document.getElementById('ticketn-auth')!).render(<App/>);
