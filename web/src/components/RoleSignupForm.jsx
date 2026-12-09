// web/src/components/RoleSignupForm.jsx
import React, { useState } from 'react';
import { PLATFORM_NAME, USER_ROLES } from '../config/pricing';
import { signUpWithRole } from '../lib/authRoleSignup';

const ROLE_COPY = {
  [USER_ROLES.SEEKER]: {
    buttonLabel: 'Sign Up as Task Seeker',
    badge: 'Task Seeker Account',
    headline: 'Prove fit via a brief unpaid short assignment — earn $20/hr+ USD on paid work',
    points: [
      'Skip multi-round live interviews with short work trials',
      'Paid tasks start at a strict $20.00/hr USD working-hour floor',
      'Work on AI evaluations, technical reviews, fact-checking, and UX audits',
    ],
  },
  [USER_ROLES.PROVIDER]: {
    buttonLabel: 'Sign Up as Task Provider',
    badge: 'Task Provider Account',
    headline: 'Review real work upfront with a transparent 15% platform fee',
    points: [
      'Pair tasks with focused unpaid short assignments before hiring',
      'Paid contributor payouts start at $20.00/hr USD for reliable quality',
      'Clear 15% platform fee calculated upfront with no hidden markups',
    ],
  },
};

export default function RoleSignupForm({ supabaseClient, initialRole = USER_ROLES.SEEKER, onSuccess }) {
  const [selectedRole, setSelectedRole] = useState(
    initialRole === USER_ROLES.PROVIDER ? USER_ROLES.PROVIDER : USER_ROLES.SEEKER
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const activeCopy = ROLE_COPY[selectedRole];

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    setSubmitting(true);

    try {
      const result = await signUpWithRole(supabaseClient, {
        email,
        password,
        role: selectedRole,
        fullName,
      });

      setStatusMsg(
        `Created ${selectedRole === USER_ROLES.PROVIDER ? 'Task Provider' : 'Task Seeker'} account for ${PLATFORM_NAME}. Check your inbox if email confirmation is enabled.`
      );

      if (typeof onSuccess === 'function') {
        onSuccess(result);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to complete sign up.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section aria-label={`${PLATFORM_NAME} Sign Up`}>
      <div role="tablist" aria-label="Choose account type">
        <button
          type="button"
          role="tab"
          aria-selected={selectedRole === USER_ROLES.SEEKER}
          onClick={() => setSelectedRole(USER_ROLES.SEEKER)}
        >
          Task Seeker Sign Up
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={selectedRole === USER_ROLES.PROVIDER}
          onClick={() => setSelectedRole(USER_ROLES.PROVIDER)}
        >
          Task Provider Sign Up
        </button>
      </div>

      <div>
        <p><strong>{activeCopy.badge}</strong></p>
        <h2>{activeCopy.headline}</h2>
        <ul>
          {activeCopy.points.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <form onSubmit={handleSubmit}>
        <label>
          Full Name
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your name"
          />
        </label>

        <label>
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </label>

        <label>
          Password
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
          />
        </label>

        {errorMsg && <p role="alert">{errorMsg}</p>}
        {statusMsg && <p role="status">{statusMsg}</p>}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Creating account...' : activeCopy.buttonLabel}
        </button>
      </form>
    </section>
  );
}