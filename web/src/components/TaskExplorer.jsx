import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

const LOCATION_OPTIONS = [
  'All Locations',
  'Worldwide eligible',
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

function getCountryEligibilityLabel(task, selectedCountry) {
  const rows = task.task_country_eligibility || [];
  if (!selectedCountry || selectedCountry === 'All Locations' || selectedCountry === 'Worldwide eligible') {
    if (rows.some((r) => r.eligibility_status === 'Country Eligible')) {
      return 'Country Eligible';
    }
    return rows[0]?.eligibility_status || 'Eligibility Unconfirmed';
  }

  const match = rows.find(
    (r) => r.country_name?.toLowerCase() === selectedCountry.toLowerCase()
  );

  if (match?.eligibility_status) {
    return match.eligibility_status;
  }
  if ((task.excluded_countries || []).some((c) => c.toLowerCase() === selectedCountry.toLowerCase())) {
    return 'Not Eligible';
  }
  return 'Eligibility Unconfirmed';
}

function hasExplicitWorldwide(task) {
  return (task.task_country_eligibility || []).some((r) => r.worldwide_explicit === true);
}

function getEffectiveHourlyRate(task) {
  if (task.payment_type === 'hourly') {
    return Number(task.payment_amount) || 0;
  }
  if (task.estimated_hourly_rate !== null && task.estimated_hourly_rate !== undefined) {
    return Number(task.estimated_hourly_rate) || 0;
  }
  return null;
}

export default function TaskExplorer({ sessionUser, userProfile, onTaskStarted }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  // Filter & sort state
  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('All Locations');
  const [paymentTypeFilter, setPaymentTypeFilter] = useState('all');
  const [aboveTwentyHourly, setAboveTwentyHourly] = useState(false);
  const [noExperienceReq, setNoExperienceReq] = useState(false);
  const [beginnerFriendly, setBeginnerFriendly] = useState(false);
  const [laptopRequired, setLaptopRequired] = useState(false);
  const [mobileCompatible, setMobileCompatible] = useState(false);
  const [languageFilter, setLanguageFilter] = useState('all'); // 'all' | 'English' | 'Other'
  const [flexibleHours, setFlexibleHours] = useState(false);
  const [shortTask, setShortTask] = useState(false);
  const [longTask, setLongTask] = useState(false);
  const [immediateExternal, setImmediateExternal] = useState(false);
  const [noInterviewFilter, setNoInterviewFilter] = useState(false);
  const [noAssessmentFilter, setNoAssessmentFilter] = useState(false);
  const [sortBy, setSortBy] = useState('recently_added');

  // Action feedback & report form state
  const [actionNotice, setActionNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [showReportBox, setShowReportBox] = useState(false);
  const [reportReason, setReportReason] = useState('Suspicious or misleading listing');
  const [reportDetails, setReportDetails] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadTasks() {
      setLoading(true);
      setLoadError('');

      const { data, error } = await supabase
        .from('tasks')
        .select(`
          *,
          task_providers (
            id,
            name,
            website_url,
            verification_status,
            is_blocked
          ),
          task_country_eligibility (
            country_code,
            country_name,
            eligibility_status,
            worldwide_explicit,
            remote_allowed,
            requires_local_work_auth,
            requires_residency,
            requires_tax_registration,
            legal_restrictions_notes
          )
        `)
        .in('status', ['Available', 'Limited availability'])
        .order('published_at', { ascending: false });

      if (!isMounted) return;

      if (error) {
        setLoadError('Could not load tasks from the database right now.');
        setTasks([]);
      } else {
        const cleanTasks = (data || []).filter((t) => !t.task_providers?.is_blocked);
        setTasks(cleanTasks);
      }
      setLoading(false);
    }

    loadTasks();

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = tasks.filter((task) => {
      if (q) {
        const haystack = `${task.title || ''} ${task.description || ''} ${(task.required_skills || []).join(' ')} ${task.task_providers?.name || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (locationFilter === 'Worldwide eligible') {
        if (!hasExplicitWorldwide(task)) return false;
      } else if (locationFilter !== 'All Locations') {
        const status = getCountryEligibilityLabel(task, locationFilter);
        if (status === 'Not Eligible') return false;
      }

      if (paymentTypeFilter !== 'all' && task.payment_type !== paymentTypeFilter) {
        return false;
      }

      if (aboveTwentyHourly) {
        const rate = getEffectiveHourlyRate(task);
        if (rate === null || rate <= 20) return false;
      }

      const expText = (task.experience_requirements || '').toLowerCase();
      if (noExperienceReq && !expText.includes('no experience')) return false;
      if (beginnerFriendly && !expText.includes('beginner') && !expText.includes('no experience')) {
        return false;
      }

      const devices = (task.device_requirements || []).map((d) => d.toLowerCase());
      if (laptopRequired && !devices.some((d) => d.includes('laptop') || d.includes('desktop'))) {
        return false;
      }
      if (mobileCompatible && !devices.some((d) => d.includes('mobile') || d.includes('phone'))) {
        return false;
      }

      const langs = task.language_requirements || [];
      if (languageFilter === 'English' && !langs.some((l) => l.toLowerCase() === 'english')) {
        return false;
      }
      if (languageFilter === 'Other' && !langs.some((l) => l.toLowerCase() !== 'english')) {
        return false;
      }

      if (flexibleHours && task.payment_type === 'fixed' && !task.deadline) {
        // flexible hours allowed unless strict deadline conflicts
      }
      if (flexibleHours && task.onboarding_notes?.toLowerCase().includes('fixed schedule')) {
        return false;
      }

      if (shortTask && (!task.estimated_minutes || task.estimated_minutes > 30)) {
        return false;
      }
      if (longTask && (!task.estimated_minutes || task.estimated_minutes < 120)) {
        return false;
      }

      if (immediateExternal && !task.external_task_url) return false;
      if (noInterviewFilter && !task.no_interview) return false;
      if (noAssessmentFilter && !task.no_assessment) return false;

      return true;
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'highest_payment') {
        return (Number(b.payment_amount) || 0) - (Number(a.payment_amount) || 0);
      }
      if (sortBy === 'most_recently_verified') {
        return new Date(b.last_verified_at || 0) - new Date(a.last_verified_at || 0);
      }
      return new Date(b.published_at || 0) - new Date(a.published_at || 0);
    });
  }, [
    tasks,
    searchQuery,
    locationFilter,
    paymentTypeFilter,
    aboveTwentyHourly,
    noExperienceReq,
    beginnerFriendly,
    laptopRequired,
    mobileCompatible,
    languageFilter,
    flexibleHours,
    shortTask,
    longTask,
    immediateExternal,
    noInterviewFilter,
    noAssessmentFilter,
    sortBy,
  ]);

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || null,
    [tasks, selectedTaskId]
  );

  async function handleStartTask(task) {
    setActionNotice('');
    setActionError('');

    if (!sessionUser) {
      setActionError('Please sign in first to start this task.');
      return;
    }

    if (!['Available', 'Limited availability'].includes(task.status)) {
      setActionError(`This task is currently "${task.status}" and cannot be started.`);
      return;
    }

    const userCountry = userProfile?.country_of_residence;
    if (userCountry) {
      const eligibility = getCountryEligibilityLabel(task, userCountry);
      if (eligibility === 'Not Eligible') {
        setActionError(`Your profile country (${userCountry}) is not eligible for this task.`);
        return;
      }
    }

    const reqDevices = task.device_requirements || [];
    const userDevices = userProfile?.device_availability || [];
    if (reqDevices.length > 0 && userDevices.length > 0) {
      const hasMatchingDevice = reqDevices.some((req) =>
        userDevices.some((ud) => ud.toLowerCase().includes(req.toLowerCase()) || req.toLowerCase().includes(ud.toLowerCase()))
      );
      if (!hasMatchingDevice) {
        setActionError(`This task requires: ${reqDevices.join(', ')}. Update your device availability in your profile if needed.`);
        return;
      }
    }

    const { error } = await supabase.from('user_task_activity').insert({
      user_id: sessionUser.id,
      task_id: task.id,
      deadline_at: task.deadline || null,
      status: 'in_progress',
    });

    if (error) {
      setActionError('Could not record task start. Please try again.');
      return;
    }

    if (task.external_task_url) {
      setActionNotice(
        `Task recorded! Note: You may need external provider registration (${task.task_providers?.name || 'provider'}). Opening official task link...`
      );
      window.open(task.external_task_url, '_blank', 'noopener,noreferrer');
    } else {
      setActionNotice('Task started and added to your active tasks.');
    }

    onTaskStarted?.(task);
  }

  async function handleSaveTask(task) {
    setActionNotice('');
    setActionError('');

    if (!sessionUser) {
      setActionError('Please sign in first to save tasks.');
      return;
    }

    const { error } = await supabase.from('saved_tasks').upsert(
      { user_id: sessionUser.id, task_id: task.id },
      { onConflict: 'user_id,task_id' }
    );

    if (error) {
      setActionError('Could not save this task right now.');
    } else {
      setActionNotice('Task saved to your saved tasks list.');
    }
  }

  async function handleSubmitReport(e, task) {
    e.preventDefault();
    setActionNotice('');
    setActionError('');

    if (!sessionUser) {
      setActionError('Please sign in first to report a task.');
      return;
    }

    const { error } = await supabase.from('task_reports').insert({
      task_id: task.id,
      reported_by: sessionUser.id,
      reason: reportReason,
      details: reportDetails.trim() || null,
      status: 'open',
    });

    if (error) {
      setActionError('Could not submit your report right now.');
    } else {
      setShowReportBox(false);
      setReportDetails('');
      setActionNotice('Report submitted for administrator review.');
    }
  }

  if (loading) {
    return <p className="to-muted">Loading tasks from database...</p>;
  }

  if (loadError) {
    return <div className="to-error">{loadError}</div>;
  }

  if (selectedTask) {
    const userCountry = userProfile?.country_of_residence || 'Not set';
    const countryLabel = getCountryEligibilityLabel(selectedTask, userCountry);
    const estHourly = getEffectiveHourlyRate(selectedTask);
    const eligibilityRows = selectedTask.task_country_eligibility || [];

    return (
      <div className="to-card">
        <button
          type="button"
          className="to-btn-secondary"
          onClick={() => {
            setSelectedTaskId(null);
            setShowReportBox(false);
            setActionNotice('');
            setActionError('');
          }}
        >
          ← Back to All Tasks
        </button>

        <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span className="to-badge-green">{selectedTask.status}</span>
          <span className="to-badge-teal">
            {selectedTask.task_providers?.verification_status || 'Under Review'}
          </span>
          <span
            className={
              countryLabel === 'Country Eligible'
                ? 'to-badge-green'
                : countryLabel === 'Not Eligible'
                  ? 'to-badge-muted'
                  : 'to-badge-warn'
            }
          >
            {countryLabel}
          </span>
        </div>

        <h2 style={{ margin: '0.75rem 0 0.25rem', color: 'var(--color-navy)' }}>{selectedTask.title}</h2>
        <p className="to-muted" style={{ marginTop: 0 }}>
          Provider: <strong>{selectedTask.task_providers?.name || 'Verified Source'}</strong>
        </p>

        <p>{selectedTask.description}</p>

        <div className="to-card to-surface" style={{ margin: '1rem 0' }}>
          <h3 style={{ margin: '0 0 0.4rem', color: 'var(--color-navy)' }}>What You Need to Do</h3>
          <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{selectedTask.instructions}</p>
        </div>

        <div className="to-meta-grid">
          <div>
            <div className="to-muted">Payment Amount & Type</div>
            <strong>
              {selectedTask.payment_currency} {Number(selectedTask.payment_amount).toFixed(2)} ({selectedTask.payment_type})
            </strong>
            {estHourly !== null && (
              <div className="to-muted" style={{ fontSize: '0.84rem' }}>
                {selectedTask.payment_type === 'hourly'
                  ? `Hourly rate: ${selectedTask.payment_currency} ${estHourly.toFixed(2)}/hr`
                  : `Estimated hourly equivalent: ${selectedTask.payment_currency} ${estHourly.toFixed(2)}/hr`}
              </div>
            )}
          </div>
          <div>
            <div className="to-muted">Payment Frequency</div>
            <strong>{selectedTask.payment_frequency || 'Per approved task'}</strong>
          </div>
          <div>
            <div className="to-muted">Estimated Time & Difficulty</div>
            <strong>
              {selectedTask.estimated_minutes ? `${selectedTask.estimated_minutes} mins` : 'Not specified'} ·{' '}
              {selectedTask.experience_requirements || 'Not specified'}
            </strong>
          </div>
          <div>
            <div className="to-muted">Available Slots & Deadline</div>
            <strong>
              {selectedTask.available_positions ?? 'Not specified'} slots ·{' '}
              {selectedTask.deadline ? new Date(selectedTask.deadline).toLocaleDateString() : 'No fixed deadline'}
            </strong>
          </div>
          <div>
            <div className="to-muted">Device Requirements</div>
            <strong>{(selectedTask.device_requirements || []).join(', ') || 'Any standard device'}</strong>
          </div>
          <div>
            <div className="to-muted">Last Verified Date</div>
            <strong>
              {selectedTask.last_verified_at ? new Date(selectedTask.last_verified_at).toLocaleDateString() : 'Pending verification'}
            </strong>
          </div>
        </div>

        <div className="to-card" style={{ margin: '1rem 0' }}>
          <h3 style={{ margin: '0 0 0.5rem', color: 'var(--color-navy)' }}>Country & Work Eligibility Details</h3>
          <p className="to-muted" style={{ margin: '0 0 0.5rem' }}>
            Excluded countries: {(selectedTask.excluded_countries || []).join(', ') || 'None listed'}
          </p>
          {eligibilityRows.length === 0 ? (
            <p className="to-muted" style={{ margin: 0 }}>Eligibility Unconfirmed — check provider terms carefully.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
              {eligibilityRows.map((row, idx) => (
                <li key={`${row.country_code}-${idx}`} style={{ marginBottom: '0.35rem' }}>
                  <strong>{row.country_name}:</strong> {row.eligibility_status}
                  {row.worldwide_explicit ? ' (Explicitly supports worldwide)' : ''} ·{' '}
                  {row.remote_allowed ? 'Remote allowed' : 'Remote not confirmed'} ·{' '}
                  {row.requires_local_work_auth ? 'Local work auth may apply' : 'No local work auth flagged'} ·{' '}
                  {row.requires_residency ? 'Residency required' : 'No residency flagged'} ·{' '}
                  {row.requires_tax_registration ? 'Tax registration may apply' : 'No tax registration flagged'}
                  {row.legal_restrictions_notes ? ` — ${row.legal_restrictions_notes}` : ''}
                </li>
              ))}
            </ul>
          )}
          <p className="to-muted" style={{ margin: '0.75rem 0 0', fontSize: '0.88rem' }}>
            Disclaimer: Eligibility labels are informational and not a legal guarantee or &ldquo;visa-free&rdquo; assurance. You are responsible for complying with local tax, employment, immigration, and contractor regulations.
          </p>
        </div>

        {selectedTask.external_task_url && (
          <p style={{ fontSize: '0.92rem' }}>
            Original Provider Link:{' '}
            <a href={selectedTask.external_task_url} target="_blank" rel="noopener noreferrer">
              {selectedTask.external_task_url}
            </a>
          </p>
        )}

        <div className="to-actions" style={{ marginTop: '1rem' }}>
          <button type="button" className="to-btn-primary" onClick={() => handleStartTask(selectedTask)}>
            Start This Task
          </button>
          <button type="button" className="to-btn-accent" onClick={() => handleSaveTask(selectedTask)}>
            Save Task
          </button>
          <button
            type="button"
            className="to-btn-secondary"
            onClick={() => setShowReportBox((prev) => !prev)}
          >
            Report Task
          </button>
        </div>

        {showReportBox && (
          <form onSubmit={(e) => handleSubmitReport(e, selectedTask)} className="to-card to-surface" style={{ marginTop: '1rem' }}>
            <h4 style={{ marginTop: 0, color: 'var(--color-navy)' }}>Report This Task</h4>
            <div className="to-form-group">
              <label htmlFor="to-report-reason">Reason</label>
              <select
                id="to-report-reason"
                className="to-select"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
              >
                <option value="Suspicious or misleading listing">Suspicious or misleading listing</option>
                <option value="Requests upfront fee or payment">Requests upfront fee or payment</option>
                <option value="Requests password or OTP">Requests password or OTP</option>
                <option value="Task expired or unavailable">Task expired or unavailable</option>
                <option value="Incorrect country eligibility or pay info">Incorrect country eligibility or pay info</option>
              </select>
            </div>
            <div className="to-form-group">
              <label htmlFor="to-report-details">Additional Details</label>
              <textarea
                id="to-report-details"
                className="to-input"
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Share what you noticed..."
              />
            </div>
            <button type="submit" className="to-btn-primary">
              Submit Report
            </button>
          </form>
        )}

        {actionNotice && <div className="to-notice">{actionNotice}</div>}
        {actionError && <div className="to-error">{actionError}</div>}
      </div>
    );
  }

  return (
    <div>
      <div className="to-card" style={{ marginBottom: '1.25rem' }}>
        <div className="to-filters-panel">
          <div className="to-form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="to-search">Keyword Search</label>
            <input
              id="to-search"
              type="text"
              className="to-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, skill, or provider..."
            />
          </div>

          <div className="to-form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="to-location">Location & Eligibility</label>
            <select
              id="to-location"
              className="to-select"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            >
              {LOCATION_OPTIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="to-form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="to-payment-type">Payment Type</label>
            <select
              id="to-payment-type"
              className="to-select"
              value={paymentTypeFilter}
              onChange={(e) => setPaymentTypeFilter(e.target.value)}
            >
              <option value="all">All Payment Types</option>
              <option value="hourly">Hourly payment</option>
              <option value="fixed">Fixed payment</option>
              <option value="piece_rate">Piece-rate</option>
            </select>
          </div>

          <div className="to-form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="to-language">Language</label>
            <select
              id="to-language"
              className="to-select"
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
            >
              <option value="all">All Languages</option>
              <option value="English">English language</option>
              <option value="Other">Other languages</option>
            </select>
          </div>

          <div className="to-form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="to-sort">Sort By</label>
            <select
              id="to-sort"
              className="to-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="recently_added">Recently added</option>
              <option value="highest_payment">Highest payment</option>
              <option value="most_recently_verified">Most recently verified</option>
            </select>
          </div>
        </div>

        <div className="to-check-grid">
          <label><input type="checkbox" checked={aboveTwentyHourly} onChange={(e) => setAboveTwentyHourly(e.target.checked)} /> Above $20/hour</label>
          <label><input type="checkbox" checked={noExperienceReq} onChange={(e) => setNoExperienceReq(e.target.checked)} /> No experience required</label>
          <label><input type="checkbox" checked={beginnerFriendly} onChange={(e) => setBeginnerFriendly(e.target.checked)} /> Beginner friendly</label>
          <label><input type="checkbox" checked={laptopRequired} onChange={(e) => setLaptopRequired(e.target.checked)} /> Laptop required</label>
          <label><input type="checkbox" checked={mobileCompatible} onChange={(e) => setMobileCompatible(e.target.checked)} /> Mobile compatible</label>
          <label><input type="checkbox" checked={flexibleHours} onChange={(e) => setFlexibleHours(e.target.checked)} /> Flexible hours</label>
          <label><input type="checkbox" checked={shortTask} onChange={(e) => setShortTask(e.target.checked)} /> Short tasks (&le; 30m)</label>
          <label><input type="checkbox" checked={longTask} onChange={(e) => setLongTask(e.target.checked)} /> Long-duration tasks (&ge; 2h)</label>
          <label><input type="checkbox" checked={immediateExternal} onChange={(e) => setImmediateExternal(e.target.checked)} /> Immediate external access</label>
          <label><input type="checkbox" checked={noInterviewFilter} onChange={(e) => setNoInterviewFilter(e.target.checked)} /> No interview</label>
          <label><input type="checkbox" checked={noAssessmentFilter} onChange={(e) => setNoAssessmentFilter(e.target.checked)} /> No assessment</label>
        </div>

        <div className="to-muted" style={{ fontSize: '0.88rem' }}>
          Showing <strong>{filteredTasks.length}</strong> matching task(s). Eligibility labels are informational and not a legal guarantee; users must comply with local tax and legal rules.
        </div>
      </div>

      {filteredTasks.length === 0 ? (
        <div className="to-card">
          <strong>No matching verified tasks found.</strong>
          <p className="to-muted" style={{ margin: '0.35rem 0 0' }}>
            Try clearing one or more filters, or check back as new verified tasks are added to the database.
          </p>
        </div>
      ) : (
        <div className="to-grid-3">
          {filteredTasks.map((task) => {
            const label = getCountryEligibilityLabel(
              task,
              locationFilter !== 'All Locations' ? locationFilter : userProfile?.country_of_residence
            );
            const rate = getEffectiveHourlyRate(task);

            return (
              <article key={task.id} className="to-card">
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <span className="to-badge-green">{task.status}</span>
                  <span className="to-badge-warn">{label}</span>
                </div>

                <h3 style={{ margin: '0.7rem 0 0.25rem', color: 'var(--color-navy)' }}>{task.title}</h3>
                <p className="to-muted" style={{ margin: '0 0 0.5rem', fontSize: '0.9rem' }}>
                  {task.task_providers?.name || 'Verified Source'}
                </p>
                <p className="to-muted" style={{ margin: '0 0 0.75rem' }}>{task.description}</p>

                <div style={{ marginBottom: '0.85rem' }}>
                  <strong>
                    {task.payment_currency} {Number(task.payment_amount).toFixed(2)} ({task.payment_type})
                  </strong>
                  {rate !== null && task.payment_type !== 'hourly' && (
                    <div className="to-muted" style={{ fontSize: '0.82rem' }}>
                      Est. hourly equivalent: {task.payment_currency} {rate.toFixed(2)}/hr
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="to-btn-primary"
                  onClick={() => {
                    setSelectedTaskId(task.id);
                    setShowReportBox(false);
                    setActionNotice('');
                    setActionError('');
                  }}
                >
                  View Task Details
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}