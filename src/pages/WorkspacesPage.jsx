import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import Modal from '@/components/ui/Modal'
import { useToast } from '@/hooks/useAdminContexts'
import { usePageReveal } from '@/hooks/usePageReveal'
import { adminService } from '@/services/admin.service'
import { formatDateTime, formatMoney, formatShortDate } from '@/utils/format'

const SUMMARY_COUNT_LABELS = [
  ['users', 'User Accounts'],
  ['workspaces', 'Workspace'],
  ['documents', 'Documents'],
  ['signatureRequests', 'Signature Requests'],
  ['signatures', 'Recorded Signatures'],
  ['certificates', 'Audit Certificates'],
  ['templates', 'Templates'],
  ['templateWidgets', 'Template Widgets'],
  ['contacts', 'Contacts'],
  ['subscriptions', 'Subscriptions'],
  ['payments', 'Payments & Invoices'],
  ['voucherRedemptions', 'Voucher Redemptions'],
  ['googleDrives', 'Google Drive Connections'],
  ['driveFiles', 'Drive Files'],
  ['cloudinaryAssets', 'Dedicated Vault Assets'],
  ['sessions', 'Active/Past Sessions'],
]

export default function WorkspacesPage() {
  const { notify } = useToast()
  const pageRef = useRef(null)
  const [tab, setTab] = useState('workspaces')

  // Workspaces state
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [plan, setPlan] = useState('all')
  const [billingSource, setBillingSource] = useState('all')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(false)

  // All User Accounts state
  const [accounts, setAccounts] = useState([])
  const [acctSearch, setAcctSearch] = useState('')
  const [acctScope, setAcctScope] = useState('all')
  const [acctStatus, setAcctStatus] = useState('all')
  const [acctPage, setAcctPage] = useState(1)
  const [acctTotalPages, setAcctTotalPages] = useState(1)
  const [acctLoading, setAcctLoading] = useState(false)

  // Inspector & Support overrides modals
  const [detail, setDetail] = useState(null)
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState({
    planSlug: '',
    extendDays: 0,
    isLifetime: false,
    customEnvelopeLimit: '',
    customSeatLimit: '',
    ownerStatus: 'Active',
    adminNotes: '',
  })
  const [saving, setSaving] = useState(false)

  // Delete Account / Workspace modal
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteSummary, setDeleteSummary] = useState(null)
  const [deleteSummaryLoading, setDeleteSummaryLoading] = useState(false)
  const [secretCode, setSecretCode] = useState('')
  const [showSecret, setShowSecret] = useState(false)
  const [deleteExternalFiles, setDeleteExternalFiles] = useState(true)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const loadWorkspaces = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminService.listWorkspaces({
        page,
        limit: 20,
        search: search || undefined,
        plan,
        billingSource,
      })
      setItems(res.items || [])
      setTotalPages(res.totalPages || 1)
    } catch (err) {
      notify(err?.userMessage || 'Failed to load workspaces', 'error')
    } finally {
      setLoading(false)
    }
  }, [page, search, plan, billingSource, notify])

  const loadAccounts = useCallback(async () => {
    setAcctLoading(true)
    try {
      const res = await adminService.listAccounts({
        page: acctPage,
        limit: 25,
        search: acctSearch || undefined,
        scope: acctScope,
        status: acctStatus,
      })
      setAccounts(res.items || [])
      setAcctTotalPages(res.totalPages || 1)
    } catch (err) {
      notify(err?.userMessage || 'Failed to load user accounts', 'error')
    } finally {
      setAcctLoading(false)
    }
  }, [acctPage, acctSearch, acctScope, acctStatus, notify])

  useEffect(() => {
    const id = window.setTimeout(() => {
      if (tab === 'workspaces') void loadWorkspaces()
      else void loadAccounts()
    }, 0)
    return () => window.clearTimeout(id)
  }, [tab, loadWorkspaces, loadAccounts])

  usePageReveal(pageRef, tab)

  const openInspector = async (teamId) => {
    try {
      const res = await adminService.getWorkspaceDetail(teamId)
      setDetail(res)
    } catch (err) {
      notify(err?.userMessage || 'Failed to inspect workspace', 'error')
    }
  }

  const openEditor = (ws) => {
    setEditTarget(ws)
    setEditForm({
      planSlug: ws.planSlug || 'free',
      extendDays: 0,
      isLifetime: Boolean(ws.isLifetime),
      customEnvelopeLimit: ws.customEnvelopeLimit ?? '',
      customSeatLimit: ws.customSeatLimit ?? '',
      ownerStatus: ws.owner?.status || 'Active',
      adminNotes: '',
    })
  }

  const handleSaveEdit = async (e) => {
    e.preventDefault()
    if (!editTarget) return
    setSaving(true)
    try {
      await adminService.updateWorkspaceSubscription(editTarget.teamId, editForm)
      notify(`Updated ${editTarget.companyName}`)
      setEditTarget(null)
      loadWorkspaces()
    } catch (err) {
      notify(err?.userMessage || 'Update failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleRevokeSessions = async (ws) => {
    try {
      const res = await adminService.revokeWorkspaceSessions(ws.teamId)
      notify(res.message)
      if (detail?.team?._id === ws.teamId) openInspector(ws.teamId)
    } catch (err) {
      notify(err?.userMessage || 'Failed to revoke sessions', 'error')
    }
  }

  const openDeleteModal = async ({ type, id, label, subtitle = '' }) => {
    setDeleteTarget({ type, id, label, subtitle })
    setDeleteSummary(null)
    setSecretCode('')
    setShowSecret(false)
    setDeleteExternalFiles(true)
    setDeleteError('')
    setDeleteSummaryLoading(true)

    try {
      const summary =
        type === 'workspace'
          ? await adminService.getWorkspaceDeleteSummary(id)
          : await adminService.getUserDeleteSummary(id)
      setDeleteSummary(summary)
    } catch (err) {
      setDeleteError(err?.userMessage || 'Failed to load linked records preview.')
    } finally {
      setDeleteSummaryLoading(false)
    }
  }

  const closeDeleteModal = () => {
    if (deleting) return
    setDeleteTarget(null)
    setDeleteSummary(null)
    setSecretCode('')
    setDeleteError('')
  }

  const handleConfirmDelete = async (e) => {
    e.preventDefault()
    if (!deleteTarget || deleting) return

    const cleanSecret = secretCode.trim()
    if (!/^\d{8}$/.test(cleanSecret)) {
      setDeleteError('Enter the exact 8-digit backend deletion secret code.')
      return
    }

    setDeleting(true)
    setDeleteError('')
    try {
      const res =
        deleteTarget.type === 'workspace'
          ? await adminService.deleteWorkspaceAccount(deleteTarget.id, {
              secretCode: cleanSecret,
              deleteExternalFiles,
            })
          : await adminService.deleteUserAccount(deleteTarget.id, {
              secretCode: cleanSecret,
              deleteExternalFiles,
            })

      notify(res.message)
      const deletedTeamId = deleteSummary?.workspace?.teamId || null
      const wasTeamMemberOnly = deleteSummary?.mode === 'team_member'

      setDeleteTarget(null)
      setDeleteSummary(null)
      setSecretCode('')

      if (tab === 'workspaces') void loadWorkspaces()
      else void loadAccounts()

      if (detail?.team?._id) {
        if (wasTeamMemberOnly && deletedTeamId && String(detail.team._id) === String(deletedTeamId)) {
          void openInspector(detail.team._id)
        } else {
          setDetail(null)
        }
      }
    } catch (err) {
      setDeleteError(err?.userMessage || 'Permanent deletion failed. Verify the 8-digit secret code.')
    } finally {
      setDeleting(false)
    }
  }

  const renderDeleteSummaryGrid = () => {
    const counts = deleteSummary?.counts || {}
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(11.5em, 1fr))',
          gap: '0.55em',
          padding: '0.85em',
          borderRadius: '0.75em',
          background: 'var(--app-surface-2)',
          border: '1px solid var(--app-line)',
        }}
      >
        {SUMMARY_COUNT_LABELS.map(([key, title]) => {
          const val = Number(counts[key] || 0)
          return (
            <div
              key={key}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5em',
                fontSize: '0.82rem',
              }}
            >
              <span className="nx-muted">{title}</span>
              <strong className="nx-mono" style={{ color: val > 0 ? 'var(--app-ink)' : 'var(--app-muted)' }}>
                {val}
              </strong>
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div ref={pageRef} className="nx-page">
      <div className="nx-toolbar">
        <div className="nx-tabs">
          <button
            type="button"
            className="nx-tab"
            data-active={tab === 'workspaces'}
            onClick={() => setTab('workspaces')}
          >
            Workspaces
          </button>
          <button
            type="button"
            className="nx-tab"
            data-active={tab === 'accounts'}
            onClick={() => setTab('accounts')}
          >
            All User Accounts
          </button>
        </div>
      </div>

      {tab === 'workspaces' && (
        <section className="nx-card" data-anim="card">
          <div className="nx-card-header">
            <div className="nx-controls">
              <input
                type="search"
                className="nx-input"
                placeholder="Search company, org ID, owner email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                style={{ minWidth: '17em' }}
              />
              <select
                className="nx-select"
                value={plan}
                onChange={(e) => {
                  setPlan(e.target.value)
                  setPage(1)
                }}
              >
                <option value="all">All Plans</option>
                <option value="free">Free</option>
                <option value="starter">Starter</option>
                <option value="business">Business</option>
              </select>
              <select
                className="nx-select"
                value={billingSource}
                onChange={(e) => {
                  setBillingSource(e.target.value)
                  setPage(1)
                }}
              >
                <option value="all">All Sources</option>
                <option value="razorpay">Razorpay Paid</option>
                <option value="redeem_code">Redeem Code</option>
                <option value="admin_grant">Admin Grant</option>
                <option value="free">Free</option>
              </select>
            </div>
            <button type="button" className="nx-btn nx-btn-sm" onClick={loadWorkspaces} disabled={loading}>
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>
          </div>

          {items.length === 0 ? (
            <div className="nx-empty">{loading ? 'Loading workspaces...' : 'No workspaces found.'}</div>
          ) : (
            <div className="nx-table-wrap">
              <table className="nx-table">
                <thead>
                  <tr>
                    <th>Workspace</th>
                    <th>Owner &amp; Status</th>
                    <th>Plan &amp; Source</th>
                    <th>Monthly Usage</th>
                    <th>GST State</th>
                    <th style={{ textAlign: 'right' }}>Operations</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((w) => (
                    <tr key={w.teamId}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{w.companyName}</div>
                        <div className="nx-muted nx-mono">{w.orgId}</div>
                      </td>
                      <td>
                        <div>{w.owner?.email || '—'}</div>
                        <span className={`nx-badge ${w.owner?.status === 'Active' ? 'nx-badge-success' : 'nx-badge-danger'}`}>
                          {w.owner?.status || 'Unknown'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <span className={`nx-badge ${w.planSlug === 'business' ? 'nx-badge-brand' : w.planSlug === 'starter' ? 'nx-badge-info' : 'nx-badge-neutral'}`}>
                            {w.planName}
                          </span>
                          <span className="nx-badge nx-badge-neutral">{w.billingSource}</span>
                          {w.isLifetime && <span className="nx-badge nx-badge-warn">Lifetime</span>}
                          {w.activeRedeemCode && (
                            <span className="nx-badge nx-badge-info nx-mono">{w.activeRedeemCode}</span>
                          )}
                        </div>
                        <div className="nx-muted" style={{ marginTop: '0.25rem' }}>
                          {w.isLifetime
                            ? `Stacked: ${w.stackedCodesCount || 1}`
                            : w.expiresAt
                              ? `Ends ${formatShortDate(w.expiresAt)}`
                              : 'Ongoing'}
                        </div>
                      </td>
                      <td className="nx-mono">
                        <div>
                          Env: {w.envelopesUsed} / {w.envelopeLimit < 0 ? '∞' : w.envelopeLimit}
                        </div>
                        <div className="nx-muted">
                          Seats: {w.seatsUsed} / {w.seatLimit < 0 ? '∞' : w.seatLimit}
                        </div>
                      </td>
                      <td>
                        <div>{w.taxState}</div>
                        {w.gstin && <div className="nx-muted nx-mono">{w.gstin}</div>}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="nx-controls" style={{ justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="nx-btn nx-btn-sm"
                            onClick={() => openInspector(w.teamId)}
                          >
                            <Eye size={13} />
                            <span>Inspect</span>
                          </button>
                          <button
                            type="button"
                            className="nx-btn nx-btn-sm nx-btn-dark"
                            onClick={() => openEditor(w)}
                          >
                            <SlidersHorizontal size={13} />
                            <span>Manage</span>
                          </button>
                          <button
                            type="button"
                            className="nx-btn nx-btn-sm nx-btn-danger"
                            onClick={() =>
                              openDeleteModal({
                                type: 'workspace',
                                id: w.teamId,
                                label: w.companyName,
                                subtitle: `${w.orgId}${w.owner?.email ? ` · ${w.owner.email}` : ''}`,
                              })
                            }
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="nx-pagination">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="nx-controls">
              <button type="button" className="nx-btn nx-btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Prev
              </button>
              <button type="button" className="nx-btn nx-btn-sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </button>
            </div>
          </div>
        </section>
      )}

      {tab === 'accounts' && (
        <section className="nx-card" data-anim="card">
          <div className="nx-card-header">
            <div className="nx-controls">
              <input
                type="search"
                className="nx-input"
                placeholder="Search user name, email, workspace, org ID..."
                value={acctSearch}
                onChange={(e) => {
                  setAcctSearch(e.target.value)
                  setAcctPage(1)
                }}
                style={{ minWidth: '18em' }}
              />
              <select
                className="nx-select"
                value={acctScope}
                onChange={(e) => {
                  setAcctScope(e.target.value)
                  setAcctPage(1)
                }}
              >
                <option value="all">All Account Roles</option>
                <option value="owners">Workspace Owners (Admin)</option>
                <option value="subadmins">Team Sub-Admins</option>
                <option value="standalone">Standalone (No Workspace)</option>
              </select>
              <select
                className="nx-select"
                value={acctStatus}
                onChange={(e) => {
                  setAcctStatus(e.target.value)
                  setAcctPage(1)
                }}
              >
                <option value="all">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Not-Active">Not-Active</option>
                <option value="Declined">Declined</option>
              </select>
            </div>
            <button type="button" className="nx-btn nx-btn-sm" onClick={loadAccounts} disabled={acctLoading}>
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>
          </div>

          {accounts.length === 0 ? (
            <div className="nx-empty">{acctLoading ? 'Loading accounts...' : 'No user accounts found.'}</div>
          ) : (
            <div className="nx-table-wrap">
              <table className="nx-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Role &amp; Auth</th>
                    <th>Workspace</th>
                    <th>Linked Assets</th>
                    <th>Created</th>
                    <th style={{ textAlign: 'right' }}>Delete Account</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((acc) => (
                    <tr key={acc.userId}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{acc.name || 'Unnamed'}</div>
                        <div className="nx-muted">{acc.email}</div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <span className={`nx-badge ${acc.isWorkspaceOwner ? 'nx-badge-brand' : 'nx-badge-neutral'}`}>
                            {acc.role}
                          </span>
                          <span className={`nx-badge ${acc.status === 'Active' ? 'nx-badge-success' : 'nx-badge-danger'}`}>
                            {acc.status}
                          </span>
                          {acc.twoFAenabled && <span className="nx-badge nx-badge-info">2FA</span>}
                        </div>
                        <div className="nx-muted" style={{ marginTop: '0.2rem' }}>
                          {acc.authProvider === 'google' ? 'Google SSO' : 'Password'}
                        </div>
                      </td>
                      <td>
                        {acc.team ? (
                          <div>
                            <div style={{ fontWeight: 600 }}>{acc.team.companyName}</div>
                            <div className="nx-muted nx-mono">{acc.team.orgId}</div>
                          </div>
                        ) : (
                          <span className="nx-muted">Standalone</span>
                        )}
                      </td>
                      <td className="nx-mono">
                        <div>Docs: {acc.counts?.documents || 0}</div>
                        <div className="nx-muted">
                          Templates: {acc.counts?.templates || 0} · Sessions: {acc.counts?.sessions || 0}
                        </div>
                      </td>
                      <td>{formatShortDate(acc.createdAt)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="nx-controls" style={{ justifyContent: 'flex-end' }}>
                          {acc.team?.teamId && (
                            <button
                              type="button"
                              className="nx-btn nx-btn-sm"
                              onClick={() => openInspector(acc.team.teamId)}
                            >
                              <Eye size={13} />
                              <span>Workspace</span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="nx-btn nx-btn-sm nx-btn-danger"
                            onClick={() =>
                              openDeleteModal({
                                type: 'user',
                                id: acc.userId,
                                label: acc.name || acc.email,
                                subtitle: `${acc.email} · ${acc.role}${acc.team ? ` (${acc.team.companyName})` : ''}`,
                              })
                            }
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="nx-pagination">
            <span>
              Page {acctPage} of {acctTotalPages}
            </span>
            <div className="nx-controls">
              <button type="button" className="nx-btn nx-btn-sm" disabled={acctPage <= 1} onClick={() => setAcctPage((p) => p - 1)}>
                Prev
              </button>
              <button type="button" className="nx-btn nx-btn-sm" disabled={acctPage >= acctTotalPages} onClick={() => setAcctPage((p) => p + 1)}>
                Next
              </button>
            </div>
          </div>
        </section>
      )}

      {/* INSPECTOR MODAL */}
      <Modal
        open={Boolean(detail)}
        onClose={() => {
          if (!deleteTarget) setDetail(null)
        }}
        title={detail?.team?.company_name ? `${detail.team.company_name} (${detail.team.org_id})` : 'Workspace Detail'}
        width="50em"
      >
        {detail && (
          <div style={{ display: 'grid', gap: '1.15em' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65em' }}>
              <div>
                <div style={{ fontWeight: 700 }}>{detail.team?.owner?.name}</div>
                <div className="nx-muted">{detail.team?.owner?.email}</div>
              </div>
              <div className="nx-controls">
                <button
                  type="button"
                  className="nx-btn nx-btn-sm"
                  onClick={() => handleRevokeSessions({ teamId: detail.team._id })}
                >
                  <LogOut size={13} />
                  <span>Force Logout All ({detail.activeSessions?.length || 0})</span>
                </button>
                <button
                  type="button"
                  className="nx-btn nx-btn-sm nx-btn-danger"
                  onClick={() =>
                    openDeleteModal({
                      type: 'workspace',
                      id: detail.team._id,
                      label: detail.team.company_name || 'Workspace',
                      subtitle: `${detail.team.org_id}${detail.team?.owner?.email ? ` · ${detail.team.owner.email}` : ''}`,
                    })
                  }
                >
                  <Trash2 size={13} />
                  <span>Delete Workspace &amp; All Data</span>
                </button>
              </div>
            </div>

            <div className="nx-grid-2">
              <div className="nx-card" style={{ padding: '0.9em' }}>
                <div style={{ fontWeight: 700, marginBottom: '0.35em' }}>Usage &amp; Tax Profile</div>
                <div className="nx-muted">Monthly Envelopes: {detail.usage?.monthlyEnvelopes ?? 0}</div>
                <div className="nx-muted">Total Documents: {detail.usage?.totalDocuments ?? 0}</div>
                <div className="nx-muted">State: {detail.taxProfile?.state || 'Uttar Pradesh'}</div>
                <div className="nx-muted nx-mono">GSTIN: {detail.taxProfile?.gstin || '—'}</div>
              </div>
              <div className="nx-card" style={{ padding: '0.9em' }}>
                <div style={{ fontWeight: 700, marginBottom: '0.35em' }}>Team Members ({detail.members?.length || 0})</div>
                {(detail.members || []).map((m) => (
                  <div
                    key={m._id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5em',
                      fontSize: '0.86em',
                      marginBottom: '0.35em',
                    }}
                  >
                    <span>
                      <strong>{m.email}</strong> · {m.role} · {m.status}
                    </span>
                    <button
                      type="button"
                      className="nx-btn nx-btn-sm nx-btn-danger"
                      onClick={() =>
                        openDeleteModal({
                          type: 'user',
                          id: m._id,
                          label: m.name || m.email,
                          subtitle: `${m.email} · ${m.role}`,
                        })
                      }
                    >
                      <Trash2 size={12} />
                      <span>Delete</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontWeight: 700, marginBottom: '0.45em' }}>Recent Payments &amp; Receipts</div>
              {detail.payments?.length === 0 ? (
                <div className="nx-muted">No payment rows.</div>
              ) : (
                <div className="nx-table-wrap">
                  <table className="nx-table">
                    <thead>
                      <tr>
                        <th>Invoice</th>
                        <th>Tax Type</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.payments.map((p) => (
                        <tr key={p._id}>
                          <td className="nx-mono">{p.invoiceNumber || p.razorpayPaymentId || p._id}</td>
                          <td>{p.taxType}</td>
                          <td className="nx-mono">{formatMoney(p.amount, p.currency)}</td>
                          <td>{p.status}</td>
                          <td>{formatDateTime(p.paidAt || p.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* SUPPORT OVERRIDES MODAL */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={editTarget ? `Support Controls · ${editTarget.companyName}` : 'Manage Workspace'}
        width="38em"
      >
        {editTarget && (
          <form onSubmit={handleSaveEdit} style={{ display: 'grid', gap: '1em' }}>
            <div className="nx-grid-2">
              <div className="nx-field">
                <label className="nx-label">Plan Override</label>
                <select
                  className="nx-select"
                  value={editForm.planSlug}
                  onChange={(e) => setEditForm((f) => ({ ...f, planSlug: e.target.value }))}
                >
                  <option value="free">Free</option>
                  <option value="starter">Starter</option>
                  <option value="business">Business</option>
                </select>
              </div>
              <div className="nx-field">
                <label className="nx-label">Extend Trial / Expiry (+Days)</label>
                <input
                  type="number"
                  min="0"
                  className="nx-input"
                  value={editForm.extendDays}
                  onChange={(e) => setEditForm((f) => ({ ...f, extendDays: Number(e.target.value) }))}
                />
              </div>
              <div className="nx-field">
                <label className="nx-label">Custom Envelope Limit (-1 = Unlimited)</label>
                <input
                  type="number"
                  className="nx-input"
                  placeholder="Use default plan limit"
                  value={editForm.customEnvelopeLimit}
                  onChange={(e) => setEditForm((f) => ({ ...f, customEnvelopeLimit: e.target.value }))}
                />
              </div>
              <div className="nx-field">
                <label className="nx-label">Custom Seat Limit</label>
                <input
                  type="number"
                  className="nx-input"
                  placeholder="Use default plan limit"
                  value={editForm.customSeatLimit}
                  onChange={(e) => setEditForm((f) => ({ ...f, customSeatLimit: e.target.value }))}
                />
              </div>
              <div className="nx-field">
                <label className="nx-label">Owner Account Status</label>
                <select
                  className="nx-select"
                  value={editForm.ownerStatus}
                  onChange={(e) => setEditForm((f) => ({ ...f, ownerStatus: e.target.value }))}
                >
                  <option value="Active">Active</option>
                  <option value="Not-Active">Suspended (Not-Active)</option>
                </select>
              </div>
              <div className="nx-field" style={{ alignContent: 'end' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={editForm.isLifetime}
                    onChange={(e) => setEditForm((f) => ({ ...f, isLifetime: e.target.checked }))}
                  />
                  <span>Lifetime Subscription</span>
                </label>
              </div>
            </div>

            <div className="nx-field">
              <label className="nx-label">Admin Notes</label>
              <textarea
                className="nx-textarea"
                value={editForm.adminNotes}
                onChange={(e) => setEditForm((f) => ({ ...f, adminNotes: e.target.value }))}
                placeholder="Ticket reference or reason for manual override"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
              <button type="button" className="nx-btn" onClick={() => setEditTarget(null)}>
                Cancel
              </button>
              <button type="submit" className="nx-btn nx-btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Workspace Overrides'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* PERMANENT ACCOUNT / WORKSPACE DELETION MODAL WITH 8-DIGIT SECRET */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={closeDeleteModal}
        title={deleteTarget ? `Permanent Delete · ${deleteTarget.label}` : 'Delete Account'}
        width="40em"
      >
        {deleteTarget && (
          <form onSubmit={handleConfirmDelete} style={{ display: 'grid', gap: '1em' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.7em',
                padding: '0.85em',
                borderRadius: '0.75em',
                background: 'color-mix(in srgb, var(--app-brand) 8%, transparent)',
                border: '1px solid color-mix(in srgb, var(--app-brand) 28%, transparent)',
              }}
            >
              <ShieldAlert size={18} color="var(--app-brand)" style={{ flexShrink: 0, marginTop: '0.1em' }} />
              <div style={{ fontSize: '0.87rem', lineHeight: 1.45 }}>
                <strong>Irreversible Action:</strong>{' '}
                {deleteSummary?.mode === 'team_member'
                  ? 'Deleting this team Sub-Admin removes their login, sessions, Google Drive link, and personal logs while keeping workspace documents under the workspace owner.'
                  : 'This permanently deletes the account, workspace, all members, documents, templates, certificates, signatures, contacts, subscriptions, redemptions, billing profiles, and logs.'}
                {deleteTarget.subtitle && (
                  <div className="nx-muted" style={{ marginTop: '0.25em' }}>
                    {deleteTarget.subtitle}
                  </div>
                )}
              </div>
            </div>

            {deleteSummaryLoading ? (
              <div className="nx-empty" style={{ padding: '1.25em' }}>
                Scanning linked documents, templates, and records...
              </div>
            ) : deleteSummary ? (
              <>
                {renderDeleteSummaryGrid()}

                {deleteSummary.deleteSecretConfigured === false && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: '0.75em',
                      padding: '0.75em',
                      borderRadius: '0.65em',
                      background: 'color-mix(in srgb, var(--app-warn) 12%, transparent)',
                      border: '1px solid color-mix(in srgb, var(--app-warn) 35%, transparent)',
                      fontSize: '0.84rem',
                    }}
                  >
                    <div>
                      <strong>Backend configuration required:</strong> Add an 8-digit{' '}
                      <code className="nx-mono">SUPERADMIN_DELETE_SECRET</code> (unquoted) in the
                      server <code className="nx-mono">Nexgn-backend/.env</code> and recreate the
                      running container (<code className="nx-mono">docker compose up -d --force-recreate</code>).
                    </div>
                    <button
                      type="button"
                      className="nx-btn nx-btn-sm"
                      onClick={() => openDeleteModal(deleteTarget)}
                      disabled={deleteSummaryLoading}
                    >
                      Re-check
                    </button>
                  </div>
                )}
              </>
            ) : null}

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.55em',
                cursor: 'pointer',
                fontSize: '0.86rem',
              }}
            >
              <input
                type="checkbox"
                checked={deleteExternalFiles}
                disabled={deleting}
                onChange={(e) => setDeleteExternalFiles(e.target.checked)}
              />
              <span>
                Also delete linked PDFs &amp; assets from connected Google Drive / Dedicated Vault
                (Razorpay recurring billing is always cancelled)
              </span>
            </label>

            <div className="nx-field">
              <label
                htmlFor="superadmin-delete-secret"
                className="nx-label"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4em' }}>
                  <KeyRound size={14} />
                  <span>8-Digit Backend Deletion Secret Code</span>
                </span>
                <span className="nx-muted nx-mono">{secretCode.length} / 8 digits</span>
              </label>
              <div style={{ display: 'flex', gap: '0.5em' }}>
                <input
                  id="superadmin-delete-secret"
                  type={showSecret ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={8}
                  placeholder="Enter 8-digit secret code"
                  className="nx-input nx-mono"
                  style={{ flex: 1, letterSpacing: '0.16em' }}
                  value={secretCode}
                  disabled={deleting}
                  onChange={(e) => {
                    setSecretCode(e.target.value.replace(/\D/g, '').slice(0, 8))
                    if (deleteError) setDeleteError('')
                  }}
                />
                <button
                  type="button"
                  className="nx-btn nx-btn-sm"
                  onClick={() => setShowSecret((v) => !v)}
                  aria-label={showSecret ? 'Hide secret code' : 'Show secret code'}
                >
                  {showSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {deleteError && (
              <div style={{ color: 'var(--app-brand)', fontSize: '0.85rem', fontWeight: 600 }} role="alert">
                {deleteError}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65em' }}>
              <button type="button" className="nx-btn" disabled={deleting} onClick={closeDeleteModal}>
                Cancel
              </button>
              <button
                type="submit"
                className="nx-btn nx-btn-danger"
                disabled={deleting || deleteSummaryLoading || !/^\d{8}$/.test(secretCode)}
              >
                <Trash2 size={14} />
                <span>{deleting ? 'Deleting All Linked Data...' : 'Permanently Delete Account'}</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
