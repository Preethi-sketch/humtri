import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

function formatSeconds(totalSeconds) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export default function TaskWorkspace({ sessionUser, activeTaskFromExplorer }) {
  const [activities, setActivities] = useState([]);
  const [selectedActivityId, setSelectedActivityId] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState(null);

  const [submissionText, setSubmissionText] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [submissions, setSubmissions] = useState([]);
  const [timeLogs, setTimeLogs] = useState([]);
  const [transactions, setTransactions] = useState([]);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  async function loadWorkspaceData() {
    if (!sessionUser?.id) return;

    const [actRes, subRes, logRes, txRes] = await Promise.all([
      supabase
        .from('user_task_activity')
        .select('*, tasks(id, title, payment_amount, payment_currency, payment_type, status)')
        .eq('user_id', sessionUser.id)
        .order('started_at', { ascending: false }),
      supabase
        .from('task_submissions')
        .select('*')
        .eq('user_id', sessionUser.id)
        .order('updated_at', { ascending: false }),
      supabase
        .from('task_time_logs')
        .select('*')
        .eq('user_id', sessionUser.id)
        .order('created_at', { ascending: false })
        .limit(15),
      supabase
        .from('payment_transactions')
        .select('*')
        .eq('user_id', sessionUser.id)
        .order('created_at', { ascending: false }),
    ]);

    if (!actRes.error) {
      const rows = actRes.data || [];
      setActivities(rows);
      if (rows.length > 0 && !selectedActivityId) {
        setSelectedActivityId(rows[0].id);
      }
    }
    if (!subRes.error) setSubmissions(subRes.data || []);
    if (!logRes.error) setTimeLogs(logRes.data || []);
    if (!txRes.error) setTransactions(txRes.data || []);
  }

  useEffect(() => {
    loadWorkspaceData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionUser?.id]);

  useEffect(() => {
    if (activeTaskFromExplorer?.id && activities.length > 0) {
      const matched = activities.find((a) => a.task_id === activeTaskFromExplorer.id);
      if (matched) {
        setSelectedActivityId(matched.id);
      }
    } else if (activeTaskFromExplorer?.id) {
      loadWorkspaceData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTaskFromExplorer?.id]);

  useEffect(() => {
    if (!timerRunning) return undefined;

    const intervalId = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(intervalId);
  }, [timerRunning]);

  const currentActivity = activities.find((a) => a.id === selectedActivityId) || null;

  function handleStartTimer() {
    setErrorMsg('');
    setNotice('');
    if (!currentActivity) {
      setErrorMsg('Select an active task first to start timing your work.');
      return;
    }
    if (!sessionStartTime) {
      setSessionStartTime(new Date().toISOString());
    }
    setTimerRunning(true);
  }

  function handlePauseTimer() {
    setTimerRunning(false);
  }

  async function handleSaveTimeLog() {
    setErrorMsg('');
    setNotice('');

    if (!currentActivity) {
      setErrorMsg('Select an active task first.');
      return;
    }
    if (elapsedSeconds <= 0) {
      setErrorMsg('Run the timer for at least 1 second before saving a work session.');
      return;
    }

    setBusy(true);
    setTimerRunning(false);

    const endedAt = new Date().toISOString();
    const startedAt = sessionStartTime || new Date(Date.now() - elapsedSeconds * 1000).toISOString();

    const { error } = await supabase.from('task_time_logs').insert({
      user_id: sessionUser.id,
      task_id: currentActivity.task_id,
      activity_id: currentActivity.id,
      started_at: startedAt,
      ended_at: endedAt,
      duration_seconds: elapsedSeconds,
      notes: `Logged ${elapsedSeconds}s work session`,
    });

    setBusy(false);

    if (error) {
      setErrorMsg('Could not save work session to task_time_logs.');
      return;
    }

    setElapsedSeconds(0);
    setSessionStartTime(null);
    setNotice('Work session saved to task_time_logs.');
    await loadWorkspaceData();
  }

  async function handleFileUpload(file) {
    if (!file || !sessionUser?.id) return null;

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${sessionUser.id}/${Date.now()}_${safeName}`;

    const { error } = await supabase.storage
      .from('task-submissions')
      .upload(storagePath, file, { upsert: false });

    if (error) {
      throw new Error('Could not upload file to the private task-submissions bucket.');
    }

    return storagePath;
  }

  async function handleSaveSubmission(isDraft) {
    setErrorMsg('');
    setNotice('');

    if (!currentActivity) {
      setErrorMsg('Start or select a task before saving a draft or submitting work.');
      return;
    }

    setBusy(true);
    try {
      let filePath = attachmentUrl;
      if (uploadedFile) {
        filePath = await handleFileUpload(uploadedFile);
        setAttachmentUrl(filePath);
      }

      const payload = {
        user_id: sessionUser.id,
        task_id: currentActivity.task_id,
        activity_id: currentActivity.id,
        submission_text: submissionText,
        attachment_url: filePath || null,
        is_draft: isDraft,
        status: isDraft ? 'draft' : 'submitted',
        submitted_at: isDraft ? null : new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase.from('task_submissions').insert(payload);

      if (error) {
        setErrorMsg('Could not save your submission right now.');
        return;
      }

      if (!isDraft) {
        await supabase
          .from('user_task_activity')
          .update({ status: 'submitted', completed_at: new Date().toISOString() })
          .eq('id', currentActivity.id)
          .eq('user_id', sessionUser.id);
      }

      setUploadedFile(null);
      setNotice(
        isDraft
          ? 'Draft saved safely to task_submissions.'
          : 'Work submitted! Payouts and the 15% platform fee are verified and calculated on the server side.'
      );
      await loadWorkspaceData();
    } catch (err) {
      setErrorMsg(err.message || 'Upload or submission failed.');
    } finally {
      setBusy(false);
    }
  }

  if (!sessionUser) {
    return (
      <div className="to-card">
        <p className="to-muted" style={{ margin: 0 }}>
          Sign in to access your internal task workspace, time logs, drafts, and earnings ledger.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* 1. Active Task & Work Timer */}
      <div className="to-card">
        <h3 style={{ marginTop: 0, color: 'var(--color-navy)' }}>1. Task Workspace & Work Timer</h3>

        {activities.length === 0 ? (
          <p className="to-muted" style={{ margin: 0 }}>
            No active tasks started yet. Click <strong>Start This Task</strong> on any eligible task to begin.
          </p>
        ) : (
          <>
            <div className="to-form-group">
              <label htmlFor="to-active-task">Active Started Task</label>
              <select
                id="to-active-task"
                className="to-select"
                value={selectedActivityId}
                onChange={(e) => {
                  setTimerRunning(false);
                  setElapsedSeconds(0);
                  setSessionStartTime(null);
                  setSelectedActivityId(e.target.value);
                }}
              >
                {activities.map((act) => (
                  <option key={act.id} value={act.id}>
                    {act.tasks?.title || act.task_id} — ({act.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="to-timer-box">
              <div>
                <div className="to-muted" style={{ fontSize: '0.85rem' }}>Elapsed Session Time</div>
                <div className="to-timer-display">{formatSeconds(elapsedSeconds)}</div>
              </div>
              <div className="to-actions">
                {!timerRunning ? (
                  <button type="button" className="to-btn-primary" onClick={handleStartTimer} disabled={busy}>
                    Start Timer
                  </button>
                ) : (
                  <button type="button" className="to-btn-secondary" onClick={handlePauseTimer} disabled={busy}>
                    Pause Timer
                  </button>
                )}
                <button type="button" className="to-btn-accent" onClick={handleSaveTimeLog} disabled={busy}>
                  Save Work Session
                </button>
              </div>
            </div>

            {timeLogs.length > 0 && (
              <div className="to-table-wrap">
                <table className="to-table">
                  <thead>
                    <tr>
                      <th>Duration</th>
                      <th>Logged At</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeLogs.map((log) => (
                      <tr key={log.id}>
                        <td>{formatSeconds(log.duration_seconds || 0)}</td>
                        <td>{log.created_at ? new Date(log.created_at).toLocaleString() : '—'}</td>
                        <td>{log.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {/* 2. Drafts & Private Bucket Submissions */}
      <div className="to-card">
        <h3 style={{ marginTop: 0, color: 'var(--color-navy)' }}>2. Drafts & File Submissions</h3>
        <p className="to-muted" style={{ marginTop: 0 }}>
          Files (documents, spreadsheets, images, or archives) are uploaded to the private <code>task-submissions</code> bucket.
        </p>

        <div className="to-form-group">
          <label htmlFor="to-submission-text">Deliverable Notes / Written Work</label>
          <textarea
            id="to-submission-text"
            className="to-input"
            rows={4}
            value={submissionText}
            onChange={(e) => setSubmissionText(e.target.value)}
            placeholder="Write your task notes, links, or completed text here..."
          />
        </div>

        <div className="to-form-group">
          <label htmlFor="to-submission-file">Attach File / Spreadsheet / Document / Image</label>
          <input
            id="to-submission-file"
            type="file"
            className="to-input"
            onChange={(e) => setUploadedFile(e.target.files?.[0] || null)}
          />
          {attachmentUrl && (
            <span className="to-muted" style={{ fontSize: '0.84rem' }}>
              Stored private path: <code>{attachmentUrl}</code>
            </span>
          )}
        </div>

        <div className="to-actions">
          <button
            type="button"
            className="to-btn-secondary"
            onClick={() => handleSaveSubmission(true)}
            disabled={busy || !currentActivity}
          >
            Save Draft
          </button>
          <button
            type="button"
            className="to-btn-primary"
            onClick={() => handleSaveSubmission(false)}
            disabled={busy || !currentActivity}
          >
            Submit Final Work
          </button>
        </div>

        {submissions.length > 0 && (
          <div className="to-table-wrap">
            <table className="to-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Draft?</th>
                  <th>Attachment</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((sub) => (
                  <tr key={sub.id}>
                    <td>{sub.status}</td>
                    <td>{sub.is_draft ? 'Yes (Draft)' : 'No (Submitted)'}</td>
                    <td>{sub.attachment_url ? 'Uploaded (Private)' : 'Text only'}</td>
                    <td>{sub.updated_at ? new Date(sub.updated_at).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 3. Earnings Ledger */}
      <div className="to-card">
        <h3 style={{ marginTop: 0, color: 'var(--color-navy)' }}>3. Earnings Ledger</h3>
        <p className="to-muted" style={{ marginTop: 0 }}>
          No minimum withdrawal amount applies. Gross pay, the <strong>15% platform fee</strong>, net earnings, and <code>paid</code> status are calculated and verified on the server/database side—never marked paid in browser code. Live gateway payouts (Razorpay, PayPal, Wise, Stripe Connect) require account setup and verified server webhooks.
        </p>

        {transactions.length === 0 ? (
          <p className="to-muted" style={{ margin: 0 }}>No payment transactions recorded yet.</p>
        ) : (
          <div className="to-table-wrap">
            <table className="to-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Gross Amount</th>
                  <th>15% Platform Fee</th>
                  <th>Net Earnings</th>
                  <th>Currency</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td>
                      <span
                        className={
                          tx.status === 'paid'
                            ? 'to-badge-green'
                            : tx.status === 'approved'
                              ? 'to-badge-teal'
                              : 'to-badge-warn'
                        }
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td>{Number(tx.gross_amount ?? 0).toFixed(2)}</td>
                    <td>{Number(tx.platform_fee_amount ?? 0).toFixed(2)}</td>
                    <td><strong>{Number(tx.net_amount ?? 0).toFixed(2)}</strong></td>
                    <td>{tx.currency || 'USD'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {notice && <div className="to-notice">{notice}</div>}
      {errorMsg && <div className="to-error">{errorMsg}</div>}
    </div>
  );
}