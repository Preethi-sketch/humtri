import { useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import {
  PLATFORM_NAME,
  MIN_HOURLY_RATE_USD,
  USER_ROLES,
  ROLE_LABELS,
} from '../config/pricing';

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

export default function AuthForm({ onAuthSuccess, defaultRole = USER_ROLES.SEEKER }) {
  const [mode, setMode] = useState('signup'); // 'signup' | 'signin'
  const [role, setRole] = useState(
    defaultRole === USER_ROLES.PROVIDER ? USER_ROLES.PROVIDER : USER_ROLES.SEEKER
  );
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
      setErrorMsg(`Please confirm age eligibility before creating a free ${PLATFORM_NAME} account.`);
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            role,
            account_type: role,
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
          `Account created as ${ROLE_LABELS[role]} on ${PLATFORM_NAME}! Please check your inbox and verify your email address before expecting a full logged-in session.`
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
      const redirectUrl =
        mode === 'signup'
          ? `${window.location.origin}?role=${encodeURIComponent(role)}`
          : window.location.origin;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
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
        {mode === 'signup'
          ? `Create Your Free ${PLATFORM_NAME} Account`
          : `Sign In to ${PLATFORM_NAME}`}
      </h2>
      <p className="to-muted" style={{ marginTop: '-0.25rem', marginBottom: '1rem' }}>
        {mode === 'signup'
          ? role === USER_ROLES.PROVIDER
            ? `Task Provider sign-up: pair tasks with brief unpaid short assignments and a $${MIN_HOURLY_RATE_USD}/hr USD paid task floor.`
            : `Task Seeker sign-up: start with brief unpaid short assignments and earn at least $${MIN_HOURLY_RATE_USD}/hr USD on paid tasks.`
          : `No resume, CV, interview, or recruitment test required on ${PLATFORM_NAME}.`}
      </p>

      <div className="to-tabs" role="tablist" aria-label="Authentication mode">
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

      {mode === 'signup' && (
        <div
          className="to-form-group"
          role="group"
          aria-label="Choose sign-up role"
          style={{ marginTop: '0.85rem' }}
        >
          <label>Sign Up As</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <button
              type="button"
              className={role === USER_ROLES.SEEKER ? 'to-btn-primary' : 'to-btn-secondary'}
              onClick={() => setRole(USER_ROLES.SEEKER)}
            >
              Task Seeker
            </button>
            <button
              type="button"
              className={role === USER_ROLES.PROVIDER ? 'to-btn-primary' : 'to-btn-secondary'}
              onClick={() => setRole(USER_ROLES.PROVIDER)}
            >
              Task Provider
            </button>
          </div>
        </div>
      )}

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
            <span>
              I confirm I meet the minimum age eligibility requirement to use {PLATFORM_NAME} as a {ROLE_LABELS[role]}.
            </span>
          </label>
        )}

        <button type="submit" className="to-btn-primary" style={{ width: '100%' }} disabled={submitting}>
          {submitting
            ? 'Please wait...'
            : mode === 'signup'
              ? `Create ${ROLE_LABELS[role]} Account`
              : `Sign In to ${PLATFORM_NAME}`}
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
          {mode === 'signup'
            ? `Continue with Google as ${ROLE_LABELS[role]}`
            : 'Continue with Google'}
        </button>
      </div>

      {noticeMsg && <div className="to-notice">{noticeMsg}</div>}
      {errorMsg && <div className="to-error">{errorMsg}</div>}
    </div>
  );
}