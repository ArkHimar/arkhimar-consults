import React, { useEffect, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

type Preferences = {
  categories?: string[];
  topics?: string[];
  languages?: string[];
  city?: string;
  country?: string;
  format?: string;
  price?: string;
  availability?: string;
  time?: string;
  distance?: number;
  minimum?: number;
  maximum?: number;
  latitude?: number;
  longitude?: number;
  recommendations?: boolean;
};
type Snapshot = {
  id?: string;
  status?: 'active' | 'paused' | 'archived';
  revision?: number;
  preferences: Preferences;
  memoryConsent: boolean;
};
const categories = ['Music', 'Business', 'Arts & culture', 'Sports', 'Faith', 'Technology', 'Food & lifestyle'];
const steps = ['Discover interests', 'Personalise discovery', 'Configure intelligence'];

function parseList(text: string) {
  return [...new Set(text.split(',').map(value => value.trim()).filter(Boolean))].slice(0, 20);
}

export function TwinPreferences({ client, onboarding, finish }: {
  client: SupabaseClient;
  onboarding: boolean;
  finish: () => Promise<void>;
}) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [values, setValues] = useState<Preferences>({});
  const [topics, setTopics] = useState('');
  const [languages, setLanguages] = useState('');
  const [memory, setMemory] = useState(false);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(true);
  const [locationBusy, setLocationBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<'reset' | 'delete' | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const stepChanged = useRef(false);

  function apply(data: Snapshot) {
    setSnapshot(data);
    setValues(data.preferences);
    setTopics(data.preferences.topics?.join(', ') ?? '');
    setLanguages(data.preferences.languages?.join(', ') ?? '');
    setMemory(data.memoryConsent);
  }

  async function refresh() {
    const {data, error} = await client.rpc('ticketn_twin_preferences');
    if (error) throw error;
    apply(data);
  }

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await operation();
    } catch (error) {
      const code = (error as {code?: string}).code;
      setError(code === '40001' || code === '23505'
        ? 'Your preferences changed in another session. Reload preferences before retrying.'
        : 'Ticketn couldn’t complete this request. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void run(refresh); }, [client]);
  useEffect(() => {
    if (stepChanged.current) heading.current?.focus();
  }, [step]);

  function changeStep(next: number) {
    stepChanged.current = true;
    setError('');
    setStep(next);
  }

  function change<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setValues(previous => ({...previous, [key]: value}));
  }

  async function save(preferences: Preferences, consent: boolean) {
    const {data, error} = await client.rpc('ticketn_twin_save_preferences', {
      p_revision: snapshot?.revision ?? null, p_preferences: preferences, p_memory_consent: consent,
    });
    if (error) throw error;
    apply(data);
  }

  async function lifecycle(action: 'pause' | 'resume' | 'delete') {
    if (!snapshot?.id) return;
    const {error} = await client.rpc('ticketn_twin_manage', {
      p_action: action, p_id: snapshot.id, p_revision: snapshot.revision,
    });
    if (error) throw error;
    setConfirmation(null);
    await refresh();
    setNotice({pause: 'Personalisation paused.', resume: 'Personalisation resumed.', delete: 'Digital Twin deleted.'}[action]);
  }

  function requestLocation() {
    setError('');
    if (!navigator.geolocation) {
      setError('Location access is unavailable in this browser.');
      return;
    }
    setLocationBusy(true);
    navigator.geolocation.getCurrentPosition(({coords}) => {
      setValues(previous => ({
        ...previous,
        latitude: Number(coords.latitude.toFixed(1)),
        longitude: Number(coords.longitude.toFixed(1)),
      }));
      setLocationBusy(false);
    }, () => {
      setError('Ticketn couldn’t access your location. You can enter a city instead.');
      setLocationBusy(false);
    }, {enableHighAccuracy: false, timeout: 10000, maximumAge: 60000});
  }

  function textField(key: 'city' | 'country', label: string) {
    return <label className="field">{label}<input className="field-box twin-field" maxLength={80}
      value={values[key] ?? ''} onChange={event => change(key, event.target.value)}/></label>;
  }

  function numberField(key: 'distance' | 'minimum' | 'maximum', label: string, limit: number) {
    return <label className="field">{label}<input className="field-box twin-field" type="number" min="0" max={limit}
      step={key === 'distance' ? '1' : '0.01'} value={values[key] ?? ''}
      onChange={event => change(key, event.target.value === '' ? undefined : event.target.valueAsNumber)}/></label>;
  }

  function selectField(key: 'format' | 'price' | 'availability' | 'time', label: string, options: string[]) {
    return <label className="field">{label}<select className="field-box twin-field" value={values[key] ?? ''}
      onChange={event => change(key, event.target.value)}>
      <option value="">No preference</option>{options.map(option => <option key={option}>{option}</option>)}
    </select></label>;
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !snapshot) return;
    if ((values.maximum ?? Infinity) < (values.minimum ?? 0)) {
      setError('Maximum ticket price must be at least the minimum.');
      return;
    }
    if (onboarding && step < 2) return changeStep(step + 1);
    const preferences = Object.fromEntries(Object.entries({
      ...values, city: values.city?.trim(), country: values.country?.trim(),
      topics: parseList(topics), languages: parseList(languages),
    }).filter(([, value]) => value !== undefined && value !== '' && (!Array.isArray(value) || value.length)));
    void run(async () => {
      await save(preferences, memory);
      if (onboarding) await finish();
      else setNotice('Preferences saved.');
    });
  }

  return <form className="auth-form twin-form" onSubmit={submit} aria-busy={busy}>
    {!snapshot && <p className="field-help">{busy ? 'Loading preferences…' : 'Preferences are temporarily unavailable.'}</p>}
    {snapshot?.status && !onboarding && <p className="field-help">Personalisation status · {snapshot.status}</p>}
    {snapshot && <fieldset className="twin-editor" disabled={busy || snapshot.status === 'archived'}>
      {onboarding && <><p className="field-help">Step {step + 1} of 3</p>
        <h2 ref={heading} tabIndex={-1}>{steps[step]}</h2></>}
      {(!onboarding || step === 0) && <>
        <fieldset className="choice-group twin-chips"><legend>Event categories</legend>
          {categories.map(category => <label className="choice" key={category}>
            <input type="checkbox" checked={values.categories?.includes(category) ?? false}
              onChange={event => change('categories', event.target.checked
                ? [...(values.categories ?? []), category]
                : values.categories?.filter(value => value !== category))}/>{category}
          </label>)}
        </fieldset>
        <label className="field">Topics <span className="field-help">Separate topics with commas.</span>
          <input className="field-box twin-field" value={topics} maxLength={400} onChange={event => setTopics(event.target.value)}/>
        </label>
        {onboarding && selectField('format', 'Preferred format', ['Physical', 'Virtual', 'Hybrid'])}
      </>}
      {(!onboarding || step === 1) && <>
        {!onboarding && <h2>{steps[1]}</h2>}
        <div className="twin-fields">{textField('city', 'Preferred city')}{textField('country', 'Preferred country')}</div>
        <p className="field-help">Location access is optional. Ticketn saves an approximate area when you save your preferences.</p>
        {values.latitude === undefined
          ? <button className="auth-button secondary" type="button" disabled={locationBusy} onClick={requestLocation}>
            {locationBusy ? 'Requesting location…' : 'Use approximate location'}</button>
          : <button className="auth-button secondary" type="button" onClick={() => setValues(previous => ({
            ...previous, latitude: undefined, longitude: undefined,
          }))}>Remove approximate location</button>}
        {numberField('distance', 'Maximum travel distance (km)', 10000)}
        <div className="twin-fields">
          {selectField('price', 'Ticket price preference', ['Free', 'Paid'])}
          {selectField('format', 'Event format', ['Physical', 'Virtual', 'Hybrid'])}
          {numberField('minimum', 'Minimum price (NGN)', 100000000)}
          {numberField('maximum', 'Maximum price (NGN)', 100000000)}
          {selectField('availability', 'Availability', ['Weekdays', 'Weekends'])}
          {selectField('time', 'Preferred time', ['Morning', 'Afternoon', 'Evening'])}
        </div>
        <label className="field">Preferred languages <span className="field-help">Separate languages with commas.</span>
          <input className="field-box twin-field" value={languages} maxLength={400} onChange={event => setLanguages(event.target.value)}/>
        </label>
      </>}
      {(!onboarding || step === 2) && <>
        {!onboarding && <h2>{steps[2]}</h2>}
        <p className="field-help">Your private Digital Twin stores the preferences you enter. Future recommendations can use those choices to suggest matching events. You can pause, reset or delete personalisation in this studio.</p>
        <label className="choice"><input type="checkbox" checked={values.recommendations ?? false}
          onChange={event => change('recommendations', event.target.checked)}/>Use my stated preferences for recommendations when available</label>
        <label className="choice"><input type="checkbox" checked={false} disabled/>Allow behavioural personalisation</label>
        <p className="field-help">Behavioural personalisation is currently unavailable. Ticketn does not collect browsing activity for the Digital Twin.</p>
        <label className="choice"><input type="checkbox" checked={memory} onChange={event => setMemory(event.target.checked)}/>
          Allow long-term memory when available</label>
        <p className="field-help">Optional. This records your choice for future approved memories. Long-term memory is currently off.</p>
      </>}
      <button className="auth-button" type="submit" disabled={locationBusy}>{onboarding && step < 2 ? 'Continue' : 'Save preferences'}</button>
      {onboarding && step > 0 && <button className="auth-button secondary" type="button" onClick={() => changeStep(step - 1)}>Back</button>}
    </fieldset>}
    <p className="message" role="alert">{error}</p>
    <p className="message info" role="status">{notice}</p>
    {error && <button className="auth-button secondary" type="button" disabled={busy}
      onClick={() => void run(refresh)}>Reload preferences</button>}
    {onboarding && <button className="auth-button secondary" type="button" disabled={busy} onClick={() => void run(finish)}>Skip for now</button>}
    {!onboarding && snapshot?.id && <div className="twin-editor">
      {(snapshot.status === 'active' || snapshot.status === 'paused') && <button className="auth-button secondary" type="button" disabled={busy}
        onClick={() => void run(() => lifecycle(snapshot.status === 'active' ? 'pause' : 'resume'))}>
        {snapshot.status === 'active' ? 'Pause personalisation' : 'Resume personalisation'}</button>}
      {snapshot.status !== 'archived' && <button className="auth-button secondary" type="button" disabled={busy}
        onClick={() => setConfirmation('reset')}>Reset preferences</button>}
      <button className="auth-button secondary" type="button" disabled={busy} onClick={() => setConfirmation('delete')}>Delete Digital Twin</button>
      {confirmation && <>
        <p className="field-help">{confirmation === 'reset' ? 'Clear your saved preferences and memory consent?' : 'Permanently delete your Digital Twin and its private data?'}</p>
        <button className="auth-button" type="button" disabled={busy} onClick={() => void run(async () => {
          if (confirmation === 'delete') await lifecycle('delete');
          else {
            await save({}, false);
            setConfirmation(null);
            setNotice('Preferences reset.');
          }
        })}>Confirm {confirmation}</button>
        <button className="auth-button secondary" type="button" disabled={busy} onClick={() => setConfirmation(null)}>Cancel</button>
      </>}
    </div>}
  </form>;
}
