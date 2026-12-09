import { useEffect, useState } from 'react';
import Logo from './components/Logo';
import AuthForm from './components/AuthForm';
import RoleSignupForm from './components/RoleSignupForm';
import TaskExplorer from './components/TaskExplorer';
import TaskWorkspace from './components/TaskWorkspace';
import AdminPanel from './components/AdminPanel';
import { supabase } from './lib/supabaseClient';
import {
  PLATFORM_NAME,
  MIN_HOURLY_RATE_USD,
  PLATFORM_FEE_RATE,
  USER_ROLES,
  ROLE_LABELS,
} from './config/pricing';

const FEE_PERCENT = Math.round(PLATFORM_FEE_RATE * 100);
const MIN_WEEKLY_HOURS = 10;

const ROLE_RATES = [
  {
    role: 'Executive & AI-Operations Virtual Assistant',
    rateRange: '$22–$55/hr',
    minWorkload: `${MIN_WEEKLY_HOURS} hrs/week minimum`,
    scope: 'AI workflow setup, inbox & calendar triage, CRM cleanup, research briefs, and executive operations.',
  },
];

const CATEGORIES = ROLE_RATES.map((item) => item.role);

const HOW_IT_WORKS = [
  { step: 'Step 1', text: `Choose a Task Seeker or Task Provider account on ${PLATFORM_NAME}.` },
  { step: 'Step 2', text: 'Complete your basic profile and availability preferences.' },
  { step: 'Step 3', text: 'Browse available Executive & AI-Operations Virtual Assistant tasks.' },
  { step: 'Step 4', text: 'Complete a brief 10-minute unpaid short assignment upfront or start a paid task.' },
  { step: 'Step 5', text: `Commit to at least ${MIN_WEEKLY_HOURS} hours per week on ongoing paid engagements and submit your work.` },
  {
    step: 'Step 6',
    text: `Receive payout (minimum amount $${MIN_HOURLY_RATE_USD}/hr USD on paid tasks) after approval or per provider schedule.`,
  },
];

const WHY_HUMTRI = [
  'No traditional recruitment.',
  'No resume submission.',
  'No multi-round interviews.',
  'No bidding wars.',
  'Brief 10-minute unpaid short assignments upfront.',
  `${MIN_WEEKLY_HOURS} hrs/week minimum workload on paid engagements.`,
  `Minimum $${MIN_HOURLY_RATE_USD}/hr USD payout floor on paid tasks.`,
  `Transparent ${FEE_PERCENT}% platform fee.`,
];

const FAQS = [
  {
    q: 'Do I need a resume, CV, or live job interview to start?',
    a: `No. ${PLATFORM_NAME} pairs clear task instructions with brief 10-minute unpaid short assignments and direct task discovery instead of resumes, interviews, or bidding wars.`,
  },
  {
    q: 'How do unpaid short assignments, weekly hours, and paid task rates work?',
    a: `Short assignments are unpaid upfront work trials so fit and quality are clear before paid work; paid Executive & AI-Operations Virtual Assistant tasks require a minimum workload of ${MIN_WEEKLY_HOURS} hours per week and enforce a minimum amount of $${MIN_HOURLY_RATE_USD}/hr USD per working hour with a transparent ${FEE_PERCENT}% platform fee.`,
  },
  {
    q: 'Am I responsible for local taxes and laws in my country?',
    a: 'Yes. Users must independently comply with applicable local tax, employment, immigration, and contractor regulations.',
  },
];

const POLICY_LINKS = [
  'About Us',
  'Contact Us',
  'Privacy Policy',
  'Terms and Conditions',
  'Cookie Policy',
  'Payment Policy',
  'Refund Policy',
  'Task Provider Guidelines',
  'User Conduct Policy',
  'Country Eligibility Disclaimer',
  'Earnings Disclaimer',
];

export default function App() {
  const [sessionUser, setSessionUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [lastStartedTask, setLastStartedTask] = useState(null);
  const [signupRole, setSignupRole] = useState(USER_ROLES.SEEKER);

  const [loadingStats, setLoadingStats] = useState(true);
  const [availableCount, setAvailableCount] = useState(0);
  const [addedTodayCount, setAddedTodayCount] = useState(0);
  const [countriesCount, setCountriesCount] = useState(0);
  const [providersCount, setProvidersCount] = useState(0);
  const [statsError, setStatsError] = useState('');

  async function fetchUserProfile(userId) {
    if (!userId) {
      setUserProfile(null);
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (!error && data) {
      setUserProfile(data);
    }
  }

  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      const { data } = await supabase.auth.getSession();
      if (!isMounted) return;
      const currentUser = data?.session?.user ?? null;
      setSessionUser(currentUser);
      if (currentUser) {
        await fetchUserProfile(currentUser.id);
      }
      if (isMounted) {
        setAuthChecking(false);
      }
    }

    initAuth();

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!isMounted) return;
      const currentUser = session?.user ?? null;
      setSessionUser(currentUser);
      if (currentUser) {
        await fetchUserProfile(currentUser.id);
      } else {
        setUserProfile(null);
      }
      setAuthChecking(false);
    });

    return () => {
      isMounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadLiveHomepageData() {
      setLoadingStats(true);
      setStatsError('');

      try {
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const [
          availableRes,
          todayRes,
          providersRes,
          countriesRes,
        ] = await Promise.all([
          supabase
            .from('tasks')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'Available'),
          supabase
            .from('tasks')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'Available')
            .gte('published_at', startOfToday.toISOString()),
          supabase
            .from('task_providers')
            .select('*', { count: 'exact', head: true })
            .eq('verification_status', 'Verified Provider')
            .eq('is_blocked', false),
          supabase
            .from('task_country_eligibility')
            .select('country_code')
            .eq('eligibility_status', 'Country Eligible'),
        ]);

        if (!isMounted) return;

        const firstError =
          availableRes.error ||
          todayRes.error ||
          providersRes.error ||
          countriesRes.error;

        if (firstError) {
          setStatsError('Unable to load live database statistics right now.');
          setAvailableCount(0);
          setAddedTodayCount(0);
          setProvidersCount(0);
          setCountriesCount(0);
        } else {
          const uniqueCountries = new Set(
            (countriesRes.data || []).map((row) => row.country_code).filter(Boolean)
          );

          setAvailableCount(availableRes.count ?? 0);
          setAddedTodayCount(todayRes.count ?? 0);
          setProvidersCount(providersRes.count ?? 0);
          setCountriesCount(uniqueCountries.size);
        }
      } catch {
        if (isMounted) {
          setStatsError('Unable to load live database statistics right now.');
        }
      } finally {
        if (isMounted) {
          setLoadingStats(false);
        }
      }
    }

    loadLiveHomepageData();

    return () => {
      isMounted = false;
    };
  }, []);

  async function handleSignOut() {
    await supabase.auth.signOut();
    setSessionUser(null);
    setUserProfile(null);
    setLastStartedTask(null);
  }

  function jumpToRoleSignup(role) {
    setSignupRole(role);
    const el = document.getElementById('auth-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  const activeRole =
    userProfile?.role ||
    sessionUser?.user_metadata?.role ||
    USER_ROLES.SEEKER;

  return (
    <div>
      <header className="to-header">
        <div
          className="to-container"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <Logo brandName={PLATFORM_NAME} />
          <div className="to-actions">
            {sessionUser ? (
              <button type="button" className="to-btn-secondary" onClick={handleSignOut}>
                Sign Out
              </button>
            ) : (
              <>
                <a href="#latest-tasks" className="to-btn-secondary" style={{ textDecoration: 'none' }}>
                  Explore Available Tasks
                </a>
                <button
                  type="button"
                  className="to-btn-secondary"
                  onClick={() => jumpToRoleSignup(USER_ROLES.PROVIDER)}
                >
                  Task Provider Sign Up
                </button>
                <button
                  type="button"
                  className="to-btn-primary"
                  onClick={() => jumpToRoleSignup(USER_ROLES.SEEKER)}
                >
                  Task Seeker Sign Up
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {authChecking ? (
        <main className="to-section">
          <div className="to-container">
            <p className="to-muted">Checking session...</p>
          </div>
        </main>
      ) : sessionUser ? (
        <main className="to-section to-surface">
          <div className="to-container">
            <div className="to-card">
              <span className="to-badge-green">
                {ROLE_LABELS[activeRole] || 'Account Active'}
              </span>
              <h1 style={{ margin: '0.75rem 0 0.25rem', color: 'var(--color-navy)' }}>
                Welcome to {PLATFORM_NAME}! Here are the latest tasks available to you.
              </h1>
              <p className="to-muted" style={{ margin: '0 0 1rem' }}>
                Signed in as <strong>{userProfile?.full_name || sessionUser.email}</strong> ({sessionUser.email})
              </p>
              <div className="to-grid-3">
                <div>
                  <div className="to-muted">Country of Residence</div>
                  <strong>{userProfile?.country_of_residence || 'Not set yet'}</strong>
                </div>
                <div>
                  <div className="to-muted">Time Zone</div>
                  <strong>{userProfile?.location_timezone || 'Not set yet'}</strong>
                </div>
                <div>
                  <div className="to-muted">Preferred Currency</div>
                  <strong>{userProfile?.preferred_currency || 'USD'}</strong>
                </div>
              </div>
            </div>

            <div style={{ marginTop: '1.5rem' }}>
              <h2 style={{ color: 'var(--color-navy)' }}>Available Tasks</h2>
              <TaskExplorer
                sessionUser={sessionUser}
                userProfile={userProfile}
                onTaskStarted={(task) => setLastStartedTask(task)}
              />
            </div>

            <div style={{ marginTop: '2rem' }}>
              <h2 style={{ color: 'var(--color-navy)' }}>My Task Workspace &amp; Earnings</h2>
              <TaskWorkspace
                sessionUser={sessionUser}
                activeTaskFromExplorer={lastStartedTask}
              />
            </div>

            <AdminPanel sessionUser={sessionUser} />
          </div>
        </main>
      ) : (
        <main>
          {/* Hero Section */}
          <section className="to-hero">
            <div className="to-container">
              <h1>Your Next Remote Task on {PLATFORM_NAME} Is Just a Click Away.</h1>
              <p>
                Prove fit with brief 10-minute unpaid short assignments, commit to at least {MIN_WEEKLY_HOURS} hours/week on paid work with a minimum amount of ${MIN_HOURLY_RATE_USD}/hr USD, and collaborate with a transparent {FEE_PERCENT}% platform fee.
              </p>
              <div className="to-actions">
                <button
                  type="button"
                  className="to-btn-primary"
                  onClick={() => jumpToRoleSignup(USER_ROLES.SEEKER)}
                >
                  Sign Up as Task Seeker
                </button>
                <button
                  type="button"
                  className="to-btn-secondary"
                  onClick={() => jumpToRoleSignup(USER_ROLES.PROVIDER)}
                >
                  Sign Up as Task Provider
                </button>
                <a href="#latest-tasks" className="to-btn-secondary" style={{ textDecoration: 'none' }}>
                  Explore Available Tasks
                </a>
              </div>

              <div className="to-grid-4" style={{ marginTop: '2rem' }}>
                <div className="to-card">
                  <strong>10-Min Unpaid Short Assignments</strong>
                  <p className="to-muted" style={{ margin: '0.35rem 0 0' }}>
                    Focused unpaid short trials let you demonstrate real work quality without screening calls.
                  </p>
                </div>
                <div className="to-card">
                  <strong>{MIN_WEEKLY_HOURS} Hrs/Week Minimum Workload</strong>
                  <p className="to-muted" style={{ margin: '0.35rem 0 0' }}>
                    Paid engagements require at least {MIN_WEEKLY_HOURS} hours per week for consistent execution.
                  </p>
                </div>
                <div className="to-card">
                  <strong>${MIN_HOURLY_RATE_USD}/hr USD Minimum Floor</strong>
                  <p className="to-muted" style={{ margin: '0.35rem 0 0' }}>
                    Paid tasks start at a minimum amount of ${MIN_HOURLY_RATE_USD}/hr USD per working hour.
                  </p>
                </div>
                <div className="to-card">
                  <strong>Transparent {FEE_PERCENT}% Platform Fee</strong>
                  <p className="to-muted" style={{ margin: '0.35rem 0 0' }}>
                    Clear pricing with a {FEE_PERCENT}% platform fee on paid tasks and no hidden markups.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Role Sign Up & Login Section */}
          <section id="auth-section" className="to-section to-surface">
            <div className="to-container">
              <div className="to-grid-2" style={{ gap: '1.5rem', alignItems: 'start' }}>
                <div className="to-card">
                  <RoleSignupForm
                    supabaseClient={supabase}
                    initialRole={signupRole}
                    onSuccess={(result) => {
                      if (result?.data?.user) {
                        setSessionUser(result.data.user);
                        fetchUserProfile(result.data.user.id);
                      }
                    }}
                  />
                </div>
                <div className="to-card">
                  <h2 style={{ marginTop: 0, color: 'var(--color-navy)' }}>Sign In to {PLATFORM_NAME}</h2>
                  <AuthForm
                    defaultRole={signupRole}
                    onAuthSuccess={(user) => {
                      setSessionUser(user);
                      fetchUserProfile(user.id);
                    }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Live Task Statistics */}
          <section className="to-section">
            <div className="to-container">
              <h2 style={{ color: 'var(--color-navy)', marginTop: 0 }}>Live {PLATFORM_NAME} Statistics</h2>
              {statsError ? (
                <div className="to-card">
                  <p className="to-muted" style={{ margin: 0 }}>{statsError}</p>
                </div>
              ) : (
                <div className="to-grid-4">
                  <div className="to-card">
                    <div className="to-muted">Currently available tasks</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--color-navy)' }}>
                      {loadingStats ? '—' : availableCount}
                    </div>
                  </div>
                  <div className="to-card">
                    <div className="to-muted">New tasks added today</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--color-teal)' }}>
                      {loadingStats ? '—' : addedTodayCount}
                    </div>
                  </div>
                  <div className="to-card">
                    <div className="to-muted">Countries supported</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--color-navy)' }}>
                      {loadingStats ? '—' : countriesCount}
                    </div>
                  </div>
                  <div className="to-card">
                    <div className="to-muted">Verified task providers</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--color-green)' }}>
                      {loadingStats ? '—' : providersCount}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Latest Available Tasks */}
          <section id="latest-tasks" className="to-section to-surface">
            <div className="to-container">
              <h2 style={{ color: 'var(--color-navy)', marginTop: 0 }}>Latest Available Tasks</h2>
              <TaskExplorer sessionUser={sessionUser} userProfile={userProfile} />
            </div>
          </section>

          {/* Featured Task Role & Rate */}
          <section className="to-section">
            <div className="to-container">
              <h2 style={{ color: 'var(--color-navy)', marginTop: 0 }}>Featured Task Role</h2>
              <div className="to-card">
                {ROLE_RATES.map((item) => (
                  <div key={item.role}>
                    <h3 style={{ margin: '0 0 0.35rem', color: 'var(--color-navy)' }}>{item.role}</h3>
                    <div className="to-muted" style={{ marginBottom: '0.5rem' }}>
                      Typical Rate: <strong>{item.rateRange} USD</strong> &bull; Workload: <strong>{item.minWorkload}</strong>
                    </div>
                    <p style={{ margin: 0 }}>{item.scope}</p>
                  </div>
                ))}
              </div>
              <p className="to-muted" style={{ marginTop: '0.75rem', fontSize: '0.88rem' }}>
                Paid tasks on {PLATFORM_NAME} require a minimum workload of {MIN_WEEKLY_HOURS} hours/week and enforce a minimum amount of ${MIN_HOURLY_RATE_USD}/hr USD after brief 10-minute unpaid short assignments.
              </p>
            </div>
          </section>

          {/* How It Works */}
          <section id="how-it-works" className="to-section to-surface">
            <div className="to-container">
              <h2 style={{ color: 'var(--color-navy)', marginTop: 0 }}>How {PLATFORM_NAME} Works</h2>
              <div className="to-grid-3">
                {HOW_IT_WORKS.map((item) => (
                  <div key={item.step} className="to-card">
                    <strong style={{ color: 'var(--color-teal)' }}>{item.step}</strong>
                    <p style={{ margin: '0.35rem 0 0' }}>{item.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Why Humtri? */}
          <section className="to-section">
            <div className="to-container">
              <h2 style={{ color: 'var(--color-navy)', marginTop: 0 }}>Why {PLATFORM_NAME}?</h2>
              <div className="to-grid-4">
                {WHY_HUMTRI.map((point) => (
                  <div key={point} className="to-card">
                    <span>{point}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Frequently Asked Questions */}
          <section className="to-section to-surface">
            <div className="to-container">
              <h2 style={{ color: 'var(--color-navy)', marginTop: 0 }}>Frequently Asked Questions</h2>
              <div className="to-grid-3">
                {FAQS.map((faq) => (
                  <div key={faq.q} className="to-card">
                    <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.05rem', color: 'var(--color-navy)' }}>{faq.q}</h3>
                    <p className="to-muted" style={{ margin: 0 }}>{faq.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Footer */}
      <footer className="to-footer">
        <div className="to-container">
          <Logo brandName={PLATFORM_NAME} />
          <p className="to-muted" style={{ margin: '0.75rem 0 0', maxWidth: '760px', fontSize: '0.92rem' }}>
            {PLATFORM_NAME} is a task discovery and human-in-the-loop marketplace platform. Task availability is controlled by providers, 10-minute short assignments are unpaid work trials, paid tasks require a minimum workload of {MIN_WEEKLY_HOURS} hours/week and enforce a minimum amount of ${MIN_HOURLY_RATE_USD}/hr USD with a {FEE_PERCENT}% platform fee, earnings are not guaranteed, and users are responsible for local tax and legal compliance.
          </p>
          <ul className="to-footer-links">
            {POLICY_LINKS.map((label) => (
              <li key={label}>
                <a href={`#${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>{label}</a>
              </li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  );
}