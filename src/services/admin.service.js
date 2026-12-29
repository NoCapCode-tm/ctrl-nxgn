import { apiClient } from './apiClient'

function unwrapData(res) {
  return res?.data?.data ?? res?.data ?? {}
}

function downloadBlob(data, filename, mimeType = 'text/csv;charset=utf-8;') {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export const adminService = {
  // Auth
  login: async ({ identifier, password, remember = false }) => {
    const res = await apiClient.post('/superadmin/auth/login', {
      identifier,
      password,
      remember,
    })
    return unwrapData(res).admin
  },

  logout: async () => {
    await apiClient.post('/superadmin/auth/logout')
  },

  me: async () => {
    const res = await apiClient.get('/superadmin/auth/me')
    return unwrapData(res).admin
  },

  changePassword: async ({ currentPassword, newPassword }) => {
    const res = await apiClient.patch('/superadmin/auth/password', {
      currentPassword,
      newPassword,
    })
    return unwrapData(res).admin
  },

  // Overview
  getOverview: async () => {
    const res = await apiClient.get('/superadmin/overview')
    return unwrapData(res)
  },

  // Vouchers & AppSumo
  listVouchers: async (params = {}) => {
    const res = await apiClient.get('/superadmin/vouchers', { params })
    return unwrapData(res)
  },

  getCampaignAnalytics: async () => {
    const res = await apiClient.get('/superadmin/vouchers/campaigns')
    return unwrapData(res).campaigns || []
  },

  generateVouchers: async (payload) => {
    const res = await apiClient.post('/superadmin/vouchers/generate', payload)
    return {
      data: unwrapData(res),
      message: res?.data?.message || 'Vouchers generated.',
    }
  },

  exportVouchersCsv: async ({ campaign = 'all', unredeemedOnly = false } = {}) => {
    const res = await apiClient.get('/superadmin/vouchers/export', {
      params: { campaign, unredeemedOnly },
      responseType: 'blob',
    })
    const slug = campaign && campaign !== 'all' ? campaign : 'all-campaigns'
    downloadBlob(res.data, `nexgn-vouchers-${slug}.csv`)
  },

  toggleVoucherStatus: async (id, active) => {
    const res = await apiClient.patch(`/superadmin/vouchers/${id}/toggle`, { active })
    return unwrapData(res)
  },

  toggleCampaignStatus: async (campaign, active) => {
    const res = await apiClient.patch('/superadmin/vouchers/campaign/toggle', {
      campaign,
      active,
    })
    return unwrapData(res)
  },

  updateVoucher: async (id, payload) => {
    const res = await apiClient.patch(`/superadmin/vouchers/${id}`, payload)
    return {
      data: unwrapData(res),
      message: res?.data?.message || 'Voucher updated.',
    }
  },

  deleteVoucher: async (id, { force = false } = {}) => {
    const res = await apiClient.delete(`/superadmin/vouchers/${id}`, {
      params: force ? { force: 'true' } : undefined,
    })
    return {
      data: unwrapData(res),
      message: res?.data?.message || 'Voucher deleted.',
    }
  },

  bulkDeleteVouchers: async (ids, { force = false } = {}) => {
    const res = await apiClient.post('/superadmin/vouchers/bulk-delete', { ids, force })
    return {
      data: unwrapData(res),
      message: res?.data?.message || 'Selected vouchers deleted.',
    }
  },

  deleteCampaignVouchers: async (campaign, { unredeemedOnly = true } = {}) => {
    const res = await apiClient.delete(
      `/superadmin/vouchers/campaign/${encodeURIComponent(campaign)}`,
      { params: { unredeemedOnly: String(unredeemedOnly) } },
    )
    return {
      data: unwrapData(res),
      message: res?.data?.message || 'Campaign vouchers deleted.',
    }
  },

  listRedemptions: async (params = {}) => {
    const res = await apiClient.get('/superadmin/vouchers/redemptions', { params })
    return unwrapData(res)
  },

  revokeRedemption: async ({ redemptionId, code, reason, disableVoucher }) => {
    const res = await apiClient.post('/superadmin/vouchers/revoke-redemption', {
      redemptionId,
      code,
      reason,
      disableVoucher,
    })
    return {
      data: unwrapData(res),
      message: res?.data?.message || 'Redemption revoked.',
    }
  },

  // Workspaces & Accounts
  listWorkspaces: async (params = {}) => {
    const res = await apiClient.get('/superadmin/workspaces', { params })
    return unwrapData(res)
  },

  getWorkspaceDetail: async (teamId) => {
    const res = await apiClient.get(`/superadmin/workspaces/${teamId}`)
    return unwrapData(res)
  },

  updateWorkspaceSubscription: async (teamId, payload) => {
    const res = await apiClient.patch(`/superadmin/workspaces/${teamId}/subscription`, payload)
    return unwrapData(res)
  },

  revokeWorkspaceSessions: async (teamId) => {
    const res = await apiClient.post(`/superadmin/workspaces/${teamId}/revoke-sessions`)
    return {
      data: unwrapData(res),
      message: res?.data?.message || 'Sessions revoked.',
    }
  },

  getWorkspaceDeleteSummary: async (teamId) => {
    const res = await apiClient.get(`/superadmin/workspaces/${teamId}/delete-summary`)
    return unwrapData(res)
  },

  deleteWorkspaceAccount: async (teamId, { secretCode, deleteExternalFiles = true }) => {
    const res = await apiClient.post(`/superadmin/workspaces/${teamId}/delete`, {
      secretCode,
      deleteExternalFiles,
    })
    return {
      data: unwrapData(res),
      message: res?.data?.message || 'Workspace and all linked data deleted.',
    }
  },

  listAccounts: async (params = {}) => {
    const res = await apiClient.get('/superadmin/accounts', { params })
    return unwrapData(res)
  },

  getUserDeleteSummary: async (userId) => {
    const res = await apiClient.get(`/superadmin/accounts/${userId}/delete-summary`)
    return unwrapData(res)
  },

  deleteUserAccount: async (userId, { secretCode, deleteExternalFiles = true }) => {
    const res = await apiClient.post(`/superadmin/accounts/${userId}/delete`, {
      secretCode,
      deleteExternalFiles,
    })
    return {
      data: unwrapData(res),
      message: res?.data?.message || 'Account and linked data deleted.',
    }
  },

  // GST Compliance & Webhooks
  listCompliancePayments: async (params = {}) => {
    const res = await apiClient.get('/superadmin/compliance/payments', { params })
    return unwrapData(res)
  },

  exportGstr1Csv: async () => {
    const res = await apiClient.get('/superadmin/compliance/gstr1-export', {
      responseType: 'blob',
    })
    downloadBlob(res.data, 'nexgn-gstr1-ledger.csv')
  },

  resolveLutViolation: async (paymentId, complianceStatus) => {
    const res = await apiClient.post(`/superadmin/compliance/payments/${paymentId}/resolve-lut`, {
      complianceStatus,
    })
    return unwrapData(res)
  },

  listWebhooksAndGrace: async () => {
    const res = await apiClient.get('/superadmin/compliance/webhooks')
    return unwrapData(res)
  },

  // Security & Abuse Radar
  getAbuseRadar: async () => {
    const res = await apiClient.get('/superadmin/security/abuse')
    return unwrapData(res)
  },

  listPlatformSessions: async () => {
    const res = await apiClient.get('/superadmin/security/sessions')
    return unwrapData(res).sessions || []
  },

  terminatePlatformSession: async (sessionId) => {
    await apiClient.delete(`/superadmin/security/sessions/${sessionId}`)
  },

  unlockUser2FA: async (userId) => {
    const res = await apiClient.post(`/superadmin/security/unlock-2fa/${userId}`)
    return {
      data: unwrapData(res),
      message: res?.data?.message || '2FA lockout cleared.',
    }
  },
}
