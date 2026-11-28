import { useEffect, useState } from 'react';
import Logo from './components/Logo';
import { supabase } from './lib/supabaseClient';

const CATEGORIES = [
  'Virtual Assistant Tasks',
  'Data Entry',
  'Web Research',
  'Internet Research',
  'Email Management',
  'Calendar Management',
  'Document Formatting',
  'Data Collection',
  'Spreadsheet Management',
  'Transcription',
  'Audio Categorization',
  'Image Categorization',
  'Content Moderation',
  'Product Listing',
  'E-commerce Support',
  'Customer Support',
  'AI Data Annotation',
  'AI Training Tasks',
  'Search Evaluation',
  'Social Media Assistance',
  'Lead Research',
  'Administrative Tasks',
  'Online Form Filling',
  'Document Verification',
];

const HOW_IT_WORKS = [
  { step: 'Step 1', text: 'Create a free account.' },
  { step: 'Step 2', text: 'Complete your basic profile.' },
  { step: 'Step 3', text: 'Browse available tasks.' },
  { step: 'Step 4', text: 'Select a task and start working.' },
  { step: 'Step 5', text: 'Submit your completed work.' },
  { step: 'Step 6', text: 'Receive payment after approval or according to the provider’s payment schedule.' },
];

const WHY_TASKORBIT = [
  'No traditional recruitment.',
  'No resume submission.',
  'No interviews.',
  'No bidding.',
  'Flexible task selection.',
  'Global task discovery.',
  'Competitive and transparent earnings.',
  'Real-time availability updates.',
];

const FAQS = [
  {
    q: 'Do I need a resume, CV, or job interview to start?',
    a: 'No. TaskOrbit focuses on direct task discovery without interviews, recruitment tests, resumes, or freelancer bidding wars.',
  },
  {
    q: 'Are the task counts and earnings numbers on the homepage simulated?',
    a: 'No. Every live task count and listing comes from real database records, and earnings are never guaranteed.',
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
  const [loadingStats, setLoadingStats] = useState(true);
  const [availableCount, setAvailableCount] = useState(0);
  const [addedTodayCount, setAddedTodayCount] = useState(0);
  const [countriesCount, setCountriesCount] = useState(0);
  const [providersCount, setProvidersCount] = useState(0);
  const [latestTasks, setLatestTasks] = useState([]);
  const [statsError, setStatsError] = useState('');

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
          latestTasksRes,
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
          supabase
            .from('tasks')
            .select('id, title, description, payment_amount, payment_currency, payment_type, published_at, status')
            .eq('status', 'Available')
            .order('published_at', { ascending: false })
            .limit(6),
        ]);

        if (!isMounted) return;

        const firstError =
          availableRes.error ||
          todayRes.error ||
          providersRes.error ||
          countriesRes.error ||
          latestTasksRes.error;

        if (firstError) {
          setStatsError('Unable to load live database statistics right now.');
          setAvailableCount(0);
          setAddedTodayCount(0);
          setProvidersCount(0);
          setCountriesCount(0);
          setLatestTasks([]);
        } else {
          const uniqueCountries = new Set(
            (countriesRes.data || []).map((row) => row.country_code).filter(Boolean)
          );

          setAvailableCount(availableRes.count ?? 0);
          setAddedTodayCount(todayRes.count ?? 0);
          setProvidersCount(providersRes.count ?? 0);
          setCountriesCount(uniqueCountries.size);
          setLatestTasks(latestTasksRes.data || []);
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

  return (
    <div>
      <header className="to-header">
        <div className="to-container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <Logo />
          <div className="to-actions">
            <a href="#latest-tasks" className="to-btn-secondary" style={{ textDecoration: 'none' }}>
              Explore Available Tasks
            </a>
            <a href="#get-started" className="to-btn-primary" style={{ textDecoration: 'none' }}>
              Create Free Account
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section id="get-started" className="to-hero">
          <div className="to-container">
            <h1>Your Next Remote Task Is Just a Click Away.</h1>
            <p>
              Discover high-paying legitimate online tasks, start working without interviews, and earn money from wherever you&apos;re eligible to work.
            </p>
            <div className="to-actions">
              <a href="#latest-tasks" className="to-btn-primary" style={{ textDecoration: 'none' }}>
                Explore Available Tasks
              </a>
              <a href="#how-it-works" className="to-btn-secondary" style={{ textDecoration: 'none' }}>
                Create Free Account
              </a>
            </div>

            <div className="to-grid-4" style={{ marginTop: '2rem' }}>
              <div className="to-card">
                <strong>No Interviews</strong>
                <p className="to-muted" style={{ margin: '0.35rem 0 0' }}>Jump straight to eligible tasks without screening calls.</p>
              </div>
              <div className="to-card">
                <strong>No Recruitment Tests</strong>
                <p className="to-muted" style={{ margin: '0.35rem 0 0' }}>No lengthy hiring exams or resume barriers.</p>
              </div>
              <div className="to-card">
                <strong>Remote Opportunities</strong>
                <p className="to-muted" style={{ margin: '0.35rem 0 0' }}>Work from your home based on verified country eligibility.</p>
              </div>
              <div className="to-card">
                <strong>Competitive and Transparent Payments</strong>
                <p className="to-muted" style={{ margin: '0.35rem 0 0' }}>Clear payment terms and a transparent 5% platform fee.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Live Task Statistics */}
        <section className="to-section">
          <div className="to-container">
            <h2 style={{ color: 'var(--color-navy)', marginTop: 0 }}>Live Task Statistics</h2>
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
            {loadingStats ? (
              <p className="to-muted">Checking verified tasks in database...</p>
            ) : availableCount === 0 || latestTasks.length === 0 ? (
              <div className="to-card">
                <strong>No verified tasks are currently listed.</strong>
                <p className="to-muted" style={{ margin: '0.4rem 0 0' }}>
                  TaskOrbit only displays genuine, verified opportunities from real database records—no placeholder or simulated tasks are shown.
                </p>
              </div>
            ) : (
              <div className="to-grid-3">
                {latestTasks.map((task) => (
                  <article key={task.id} className="to-card">
                    <span className="to-badge-green">{task.status}</span>
                    <h3 style={{ margin: '0.75rem 0 0.35rem', color: 'var(--color-navy)' }}>{task.title}</h3>
                    <p className="to-muted" style={{ margin: '0 0 0.75rem' }}>{task.description}</p>
                    <strong>
                      {task.payment_currency} {Number(task.payment_amount).toFixed(2)} ({task.payment_type})
                    </strong>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Browse by Category */}
        <section className="to-section">
          <div className="to-container">
            <h2 style={{ color: 'var(--color-navy)', marginTop: 0 }}>Browse by Category</h2>
            <ul className="to-category-list">
              {CATEGORIES.map((category) => (
                <li key={category} className="to-category-pill">
                  {category}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="to-section to-surface">
          <div className="to-container">
            <h2 style={{ color: 'var(--color-navy)', marginTop: 0 }}>How It Works</h2>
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

        {/* Why TaskOrbit? */}
        <section className="to-section">
          <div className="to-container">
            <h2 style={{ color: 'var(--color-navy)', marginTop: 0 }}>Why TaskOrbit?</h2>
            <div className="to-grid-4">
              {WHY_TASKORBIT.map((point) => (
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

      {/* Footer */}
      <footer className="to-footer">
        <div className="to-container">
          <Logo />
          <p className="to-muted" style={{ margin: '0.75rem 0 0', maxWidth: '760px', fontSize: '0.92rem' }}>
            TaskOrbit is a task discovery and marketplace platform. Task availability is controlled by providers, earnings are not guaranteed, and users are responsible for local tax and legal compliance.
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