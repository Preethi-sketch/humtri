import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

export default function AdminPanel({ sessionUser }) {
  const [checkingAdmin, setCheckingAdmin] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState('tasks');

  const [usersList, setUsersList] = useState([]);
  const [tasksList, setTasksList] = useState([]);
  const [providersList, setProvidersList] = useState([]);
  const [reportsList, setReportsList] = useState([]);
  const [payoutsList, setPayoutsList] = useState([]);
  const [syncLogsList, setSyncLogsList] = useState([]);

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  async function loadAdminData() {
    setErrorMsg('');

    const [profilesRes, tasksRes, providersRes, reportsRes, payoutsRes, logsRes] =
      await Promise.all([
        supabase.from('profiles').select('id, full_name, country_of_residence, preferred_currency').limit(25),
        supabase.from('tasks').select('id, title, status, payment_amount, payment_currency, last_verified_at').order('created_at', { ascending: false }).limit(25),
        supabase.from('task_providers').select('id, name, verification_status, is_blocked').limit(25),
        supabase.from('task_reports').select('id, task_id, reason, status, created_at').order('created_at', { ascending: false }).limit(25),
        supabase.from('payment_transactions').select('id, user_id, gross_amount, platform_fee_amount, net_amount, currency, status').order('created_at', { ascending: false }).limit(25),
        supabase.from('synchronization_logs').select('id, provider_id, status, message, created_at').order('created_at', { ascending: false }).limit(15),
      ]);

    if (!profilesRes.error) setUsersList(profilesRes.data || []);
    if (!tasksRes.error) setTasksList(tasksRes.data || []);
    if (!providersRes.error) setProvidersList(providersRes.data || []);
    if (!reportsRes.error) setReportsList(reportsRes.data || []);
    if (!payoutsRes.error) setPayoutsList(payoutsRes.data || []);
    if (!logsRes.error) setSyncLogsList(logsRes.data || []);
  }

  useEffect(() => {
    let isMounted = true;

    async function verifyAdminAccess() {
      if (!sessionUser?.id) {
        if (isMounted) {
          setIsAdmin(false);
          setCheckingAdmin(false);
        }
        return;
      }

      setCheckingAdmin(true);
      const { data, error } = await supabase.rpc('is_admin');

      if (!isMounted) return;

      if (error || data !== true) {
        setIsAdmin(false);
        setCheckingAdmin(false);
        return;
      }

      setIsAdmin(true);
      setCheckingAdmin(false);
      await loadAdminData();
    }

    verifyAdminAccess();

    return () => {
      isMounted = false;
    };
  }, [sessionUser?.id]);

  async function handleTaskStatusChange(taskId, nextStatus) {
    setStatusMsg('');
    setErrorMsg('');

    const { error } = await supabase
      .from('tasks')
      .update({
        status: nextStatus,
        last_verified_at: nextStatus === 'Available' ? new Date().toISOString() : undefined,
      })
      .eq('id', taskId);

    if (error) {
      setErrorMsg('Could not update task status.');
    } else {
      setStatusMsg(`Task updated to "${nextStatus}".`);
      await loadAdminData();
    }
  }

  async function handleProviderChange(providerId, updates) {
    setStatusMsg('');
    setErrorMsg('');

    const { error } = await supabase
      .from('task_providers')
      .update(updates)
      .eq('id', providerId);

    if (error) {
      setErrorMsg('Could not update provider record.');
    } else {
      setStatusMsg('Provider record updated.');
      await loadAdminData();
    }
  }

  async function handleReportStatus(reportId, nextStatus) {
    setStatusMsg('');
    setErrorMsg('');

    const { error } = await supabase
      .from('task_reports')
      .update({ status: nextStatus })
      .eq('id', reportId);

    if (error) {
      setErrorMsg('Could not update report status.');
    } else {
      setStatusMsg(`Report marked as "${nextStatus}".`);
      await loadAdminData();
    }
  }

  if (checkingAdmin) {
    return <p className="to-muted">Checking admin permissions...</p>;
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="to-card" style={{ marginTop: '2rem' }}>
      <span className="to-badge-teal">Admin Access Verified</span>
      <h2 style={{ margin: '0.65rem 0 0.25rem', color: 'var(--color-navy)' }}>
        TaskOrbit Admin Quality & Operations Panel
      </h2>
      <p className="to-muted" style={{ marginTop: 0 }}>
        Protected by <code>public.is_admin()</code>, <code>admin_users</code>, and Row Level Security.
      </p>

      <div className="to-tabs" role="tablist">
        <button type="button" className={`to-tab ${activeTab === 'tasks' ? 'to-tab-active' : ''}`} onClick={() => setActiveTab('tasks')}>
          Tasks ({tasksList.length})
        </button>
        <button type="button" className={`to-tab ${activeTab === 'providers' ? 'to-tab-active' : ''}`} onClick={() => setActiveTab('providers')}>
          Providers ({providersList.length})
        </button>
        <button type="button" className={`to-tab ${activeTab === 'reports' ? 'to-tab-active' : ''}`} onClick={() => setActiveTab('reports')}>
          Reports ({reportsList.length})
        </button>
        <button type="button" className={`to-tab ${activeTab === 'payouts' ? 'to-tab-active' : ''}`} onClick={() => setActiveTab('payouts')}>
          Payouts ({payoutsList.length})
        </button>
        <button type="button" className={`to-tab ${activeTab === 'users' ? 'to-tab-active' : ''}`} onClick={() => setActiveTab('users')}>
          Users ({usersList.length})
        </button>
        <button type="button" className={`to-tab ${activeTab === 'logs' ? 'to-tab-active' : ''}`} onClick={() => setActiveTab('logs')}>
          Sync Logs ({syncLogsList.length})
        </button>
      </div>

      {activeTab === 'tasks' && (
        <div className="to-table-wrap">
          <table className="to-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Pay</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasksList.map((t) => (
                <tr key={t.id}>
                  <td>{t.title}</td>
                  <td>{t.status}</td>
                  <td>{t.payment_currency} {Number(t.payment_amount || 0).toFixed(2)}</td>
                  <td>
                    <div className="to-actions">
                      <button type="button" className="to-btn-accent" onClick={() => handleTaskStatusChange(t.id, 'Available')}>
                        Verify & Publish
                      </button>
                      <button type="button" className="to-btn-secondary" onClick={() => handleTaskStatusChange(t.id, 'Expired')}>
                        Expire
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'providers' && (
        <div className="to-table-wrap">
          <table className="to-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Verification</th>
                <th>Blocked</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {providersList.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.verification_status}</td>
                  <td>{p.is_blocked ? 'Yes' : 'No'}</td>
                  <td>
                    <div className="to-actions">
                      <button
                        type="button"
                        className="to-btn-accent"
                        onClick={() => handleProviderChange(p.id, { verification_status: 'Verified Provider', is_blocked: false })}
                      >
                        Verify
                      </button>
                      <button
                        type="button"
                        className="to-btn-secondary"
                        onClick={() => handleProviderChange(p.id, { is_blocked: !p.is_blocked })}
                      >
                        {p.is_blocked ? 'Unblock' : 'Block'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="to-table-wrap">
          <table className="to-table">
            <thead>
              <tr>
                <th>Reason</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reportsList.map((r) => (
                <tr key={r.id}>
                  <td>{r.reason}</td>
                  <td>{r.status}</td>
                  <td>
                    <div className="to-actions">
                      <button type="button" className="to-btn-accent" onClick={() => handleReportStatus(r.id, 'resolved')}>
                        Resolve
                      </button>
                      <button type="button" className="to-btn-secondary" onClick={() => handleReportStatus(r.id, 'dismissed')}>
                        Dismiss
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'payouts' && (
        <div className="to-table-wrap">
          <table className="to-table">
            <thead>
              <tr>
                <th>Gross</th>
                <th>5% Fee</th>
                <th>Net</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {payoutsList.map((tx) => (
                <tr key={tx.id}>
                  <td>{tx.currency} {Number(tx.gross_amount || 0).toFixed(2)}</td>
                  <td>{tx.currency} {Number(tx.platform_fee_amount || 0).toFixed(2)}</td>
                  <td><strong>{tx.currency} {Number(tx.net_amount || 0).toFixed(2)}</strong></td>
                  <td>{tx.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="to-table-wrap">
          <table className="to-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Country</th>
                <th>Currency</th>
              </tr>
            </thead>
            <tbody>
              {usersList.map((u) => (
                <tr key={u.id}>
                  <td>{u.full_name || '—'}</td>
                  <td>{u.country_of_residence || '—'}</td>
                  <td>{u.preferred_currency || 'USD'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="to-table-wrap">
          <table className="to-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Message</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {syncLogsList.map((log) => (
                <tr key={log.id}>
                  <td>{log.status}</td>
                  <td>{log.message}</td>
                  <td>{log.created_at ? new Date(log.created_at).toLocaleString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {statusMsg && <div className="to-notice">{statusMsg}</div>}
      {errorMsg && <div className="to-error">{errorMsg}</div>}
    </div>
  );
}