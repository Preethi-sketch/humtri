import { useState } from 'react';
import { supabase } from '../lib/supabaseClient';

const COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'Ireland',
  'Canada',
  'Australia',
  'New Zealand',
  'Germany',
  'France',
  'Singapore',
  'United Arab Emirates',
  'Other',
];

export default function AuthForm({ onAuthSuccess }) {
  const [mode, setMode] = useState('signup'); // 'signup' | 'signin'
  const [fullName, setFullName] = useState('');
  const [countryOfResidence, setCountryOfResidence] = useState('India');
  const [locationTimezone, setLocationTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
  );
  const [ageEligible, setAgeEligible] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');

  async function handleSignUp(e) {
    e.preventDefault();
    setErrorMsg('');
    setNoticeMsg('');

    if (!ageEligible) {
      setErrorMsg('Please confirm age eligibility before creating a free account.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            country_of_residence: countryOfResidence,
            location_timezone: locationTimezone.trim() || 'UTC',
            age_eligible: ageEligible,
          },
        },
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      if (data?.session && data?.user) {
        onAuthSuccess?.(data.user);
      } else {
        setNoticeMsg(
          'Account created! Please check your inbox and verify your email address before expecting a full logged-in session.'
        );
      }
    } catch {
      setErrorMsg('Something went wrong while creating your account.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignIn(e) {
    e.preventDefault();
    setErrorMsg('');
    setNoticeMsg('');
    setSubmitting(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      if (data?.user) {
        onAuthSuccess?.(data.user);
      }
    } catch {
      setErrorMsg('Something went wrong while signing in.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setErrorMsg('');
    setNoticeMsg('');
    setSubmitting(true);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });

      if (error) {
        setErrorMsg(error.message);
        setSubmitting(false);
      }
    } catch {
      setErrorMsg('Could not start Google sign-in.');
      setSubmitting(false);
    }
  }

  return (
    <div className="to-card" style={{ maxWidth: '520px', margin: '0 auto' }}>
      <h2 style={{ marginTop: 0, color: 'var(--color-navy)' }}>
        {mode === 'signup' ? 'Create Your Free TaskOrbit Account' : 'Sign In to TaskOrbit'}
      </h2>
      <p className="to-muted" style={{ marginTop: '-0.25rem', marginBottom: '1rem' }}>
        No resume, CV, interview, or recruitment test required.
      </p>

      <div className="to-tabs" role="tablist">
        <button
          type="button"
          className={`to-tab ${mode === 'signup' ? 'to-tab-active' : ''}`}
          onClick={() => {
            setMode('signup');
            setErrorMsg('');
            setNoticeMsg('');
          }}
        >
          Create Account
        </button>
        <button
          type="button"
          className={`to-tab ${mode === 'signin' ? 'to-tab-active' : ''}`}
          onClick={() => {
            setMode('signin');
            setErrorMsg('');
            setNoticeMsg('');
          }}
        >
          Sign In
        </button>
      </div>

      <form onSubmit={mode === 'signup' ? handleSignUp : handleSignIn}>
        {mode === 'signup' && (
          <>
            <div className="to-form-group">
              <label htmlFor="to-fullname">Full Name</label>
              <input
                id="to-fullname"
                type="text"
                className="to-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                required
              />
            </div>

            <div className="to-form-group">
              <label htmlFor="to-country">Country of Residence</label>
              <select
                id="to-country"
                className="to-select"
                value={countryOfResidence}
                onChange={(e) => setCountryOfResidence(e.target.value)}
              >
                {COUNTRIES.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
                ))}
              </select>
            </div>

            <div className="to-form-group">
              <label htmlFor="to-timezone">Current Location / Time Zone</label>
              <input
                id="to-timezone"
                type="text"
                className="to-input"
                value={locationTimezone}
                onChange={(e) => setLocationTimezone(e.target.value)}
                placeholder="e.g., Asia/Kolkata"
                required
              />
            </div>
          </>
        )}

        <div className="to-form-group">
          <label htmlFor="to-email">Email Address</label>
          <input
            id="to-email"
            type="email"
            className="to-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </div>

        <div className="to-form-group">
          <label htmlFor="to-password">Password</label>
          <input
            id="to-password"
            type="password"
            className="to-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            minLength={6}
            required
          />
        </div>

        {mode === 'signup' && (
          <label className="to-checkbox-row">
            <input
              type="checkbox"
              checked={ageEligible}
              onChange={(e) => setAgeEligible(e.target.checked)}
              required
            />
            <span>I confirm I meet the minimum age eligibility requirement to use TaskOrbit.</span>
          </label>
        )}

        <button type="submit" className="to-btn-primary" style={{ width: '100%' }} disabled={submitting}>
          {submitting
            ? 'Please wait...'
            : mode === 'signup'
              ? 'Create Free Account'
              : 'Sign In'}
        </button>
      </form>

      <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
        <button
          type="button"
          className="to-btn-secondary"
          style={{ width: '100%' }}
          onClick={handleGoogleSignIn}
          disabled={submitting}
        >
          Continue with Google
        </button>
      </div>

      {noticeMsg && <div className="to-notice">{noticeMsg}</div>}
      {errorMsg && <div className="to-error">{errorMsg}</div>}
    </div>
  );
}