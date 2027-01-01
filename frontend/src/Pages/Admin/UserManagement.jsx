import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from './Components/AdminSidebar';
import AdminGlobalSearch, { AdminNotificationBell } from './Components/AdminGlobalSearch';
import {
  Ban,
  Trash2,
  Lock,
  ChevronDown,
  BadgeCheck,
  Clock,
  Star,
  Users,
  Check,
  X,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

const API_BASE_URL = 'http://localhost:5000';

const USER_ACTION_PAST_TENSE = {
  block: 'blocked',
  unblock: 'unblocked',
  delete: 'deleted',
};

const STATUS_OPTIONS_BY_ROLE = {
  All: [
    { value: 'all', label: 'All statuses' },
    { value: 'verified', label: 'Verified sellers' },
    { value: 'not_verified', label: 'Not verified sellers' },
    { value: 'active', label: 'Active buyers' },
    { value: 'blocked', label: 'Blocked' },
  ],
  Seller: [
    { value: 'all', label: 'All statuses' },
    { value: 'verified', label: 'Verified' },
    { value: 'not_verified', label: 'Not Verified' },
    { value: 'blocked', label: 'Blocked' },
  ],
  Buyer: [
    { value: 'all', label: 'All statuses' },
    { value: 'active', label: 'Active' },
    { value: 'blocked', label: 'Blocked' },
  ],
};

const REQUEST_STATUS_PRIORITY = {
  pending: 0,
  approved: 1,
  revoked: 2,
  rejected: 3,
};

// Tailored config for each compact in-page confirmation popup
const CONFIRM_META = {
  reapprove: {
    title: 'Re-approve Seller',
    confirmLabel: 'Re-approve',
    busyLabel: 'Approving...',
    icon: BadgeCheck,
    iconWrapClass: 'bg-emerald-100 text-emerald-700',
    buttonClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    description: (name) => (
      <>
        Restore Verified status for{' '}
        <span className="font-semibold text-gray-900">{name}</span>? The Verified badge will
        appear immediately.
      </>
    ),
  },
  reject: {
    title: 'Reject Request',
    confirmLabel: 'Reject',
    busyLabel: 'Rejecting...',
    icon: X,
    iconWrapClass: 'bg-red-100 text-red-600',
    buttonClass: 'bg-red-600 hover:bg-red-700 text-white',
    description: (name) => (
      <>
        Reject the verification request from{' '}
        <span className="font-semibold text-gray-900">{name}</span>? You can still re-approve
        it later if needed.
      </>
    ),
  },
  revoke: {
    title: 'Revoke Verification',
    confirmLabel: 'Revoke',
    busyLabel: 'Revoking...',
    icon: RotateCcw,
    iconWrapClass: 'bg-amber-100 text-amber-700',
    buttonClass: 'bg-red-600 hover:bg-red-700 text-white',
    description: (name) => (
      <>
        Remove the Verified badge from{' '}
        <span className="font-semibold text-gray-900">{name}</span>? Their account will stay
        active as Not Verified.
      </>
    ),
  },
  block: {
    title: 'Block User',
    confirmLabel: 'Block User',
    busyLabel: 'Blocking...',
    icon: Ban,
    iconWrapClass: 'bg-orange-100 text-orange-600',
    buttonClass: 'bg-orange-600 hover:bg-orange-700 text-white',
    description: (name) => (
      <>
        Block <span className="font-semibold text-gray-900">{name}</span>? They will not be
        able to access their account until unblocked.
      </>
    ),
  },
  delete: {
    title: 'Delete User',
    confirmLabel: 'Delete',
    busyLabel: 'Deleting...',
    icon: Trash2,
    iconWrapClass: 'bg-red-100 text-red-600',
    buttonClass: 'bg-red-600 hover:bg-red-700 text-white',
    description: (name) => (
      <>
        Permanently delete <span className="font-semibold text-gray-900">{name}</span>? This
        action cannot be undone.
      </>
    ),
  },
};

const formatShortDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const getInitials = (name) =>
  name?.trim()
    ? name
        .trim()
        .split(/\s+/)
        .map((n) => n[0])
        .join('')
        .substring(0, 2)
        .toUpperCase()
    : 'U';

const getDisplayName = (user) =>
  user?.name || user?.fullName || user?.username || user?.email || 'Unknown User';

const isUserBlocked = (user) =>
  user?.isActive === false || String(user?.status || '').toLowerCase() === 'blocked';

const getSellerObject = (reqItem) =>
  reqItem?.sellerId && typeof reqItem.sellerId === 'object' ? reqItem.sellerId : null;

const getSellerId = (reqItem) => {
  const sellerObj = getSellerObject(reqItem);
  if (sellerObj?._id) return sellerObj._id;
  return typeof reqItem?.sellerId === 'string' ? reqItem.sellerId : null;
};

// Single source of truth so counts, pills, search, sort, and row badges always agree
const getEffectiveRequestStatus = (reqItem) => {
  const rawStatus = String(reqItem?.status || 'pending').toLowerCase();
  const seller = getSellerObject(reqItem);
  const sellerExists = Boolean(seller?._id);

  if (
    rawStatus === 'revoked' ||
    (rawStatus === 'approved' && sellerExists && seller?.isVerified === false)
  ) {
    return 'revoked';
  }
  return rawStatus;
};

const getCurrentAdminId = () => {
  try {
    const token = localStorage.getItem('token');
    if (token && token.split('.').length === 3) {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const payload = JSON.parse(atob(padded));
      if (payload?.id || payload?._id) return String(payload.id || payload._id);
    }
  } catch {
    // Ignore invalid token format
  }

  try {
    const user = JSON.parse(localStorage.getItem('user'));
    if (user?.id || user?._id) return String(user.id || user._id);
  } catch {
    // Ignore invalid stored user
  }

  return null;
};

const UserManagement = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab =
    searchParams.get('tab') === 'verifications' ? 'verifications' : 'users';

  const currentAdminId = useMemo(() => getCurrentAdminId(), []);

  // Shared UI state
  const [activeTab, setActiveTab] = useState(initialTab);
  const [searchTerm, setSearchTerm] = useState('');
  const [notice, setNotice] = useState(null); // { type: 'success' | 'error', text: string }

  // Users directory state
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');
  const [userActionId, setUserActionId] = useState(null);

  // Seller verification requests state
  const [requests, setRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestStatusFilter, setRequestStatusFilter] = useState('all');
  const [actionId, setActionId] = useState(null);

  // Reusable small confirmation popup state
  const [confirmModal, setConfirmModal] = useState(null);
  const [confirmSubmitting, setConfirmSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  // Sync tab cleanly even when navigating back to /admin/users with no ?tab param
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    setActiveTab(tabParam === 'verifications' ? 'verifications' : 'users');
  }, [searchParams]);

  // Close confirmation popup on Escape when not submitting
  useEffect(() => {
    if (!confirmModal) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !confirmSubmitting) {
        setConfirmModal(null);
        setModalError('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmModal, confirmSubmitting]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setNotice(null);
    if (tab === 'verifications') {
      setSearchParams({ tab: 'verifications' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  // Fetch all users from admin API
  const fetchUsers = useCallback(async ({ showLoader = true } = {}) => {
    if (showLoader) setUsersLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        console.error(`Failed to fetch users: status ${response.status}`);
        if (showLoader) setUsers([]);
        return {
          ok: false,
          error: data?.message || `Failed to load users (HTTP ${response.status}).`,
        };
      }

      setUsers(Array.isArray(data) ? data : data?.users || []);
      return { ok: true };
    } catch (error) {
      console.error('Error fetching users:', error);
      if (showLoader) setUsers([]);
      return { ok: false, error: 'Network error while loading users.' };
    } finally {
      if (showLoader) setUsersLoading(false);
    }
  }, []);

  // Fetch seller verification requests
  const fetchVerificationRequests = useCallback(async ({ showLoader = true } = {}) => {
    if (showLoader) setRequestsLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/verification-requests`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        console.error(`Failed to fetch verification requests: status ${response.status}`);
        if (showLoader) setRequests([]);
        return {
          ok: false,
          error:
            data?.message ||
            `Failed to load verification requests (HTTP ${response.status}).`,
        };
      }

      setRequests(Array.isArray(data?.requests) ? data.requests : []);
      return { ok: true };
    } catch (error) {
      console.error('Error loading verification requests:', error);
      if (showLoader) setRequests([]);
      return {
        ok: false,
        error: 'Network error while loading verification requests.',
      };
    } finally {
      if (showLoader) setRequestsLoading(false);
    }
  }, []);

  // Initial load for both tabs so the pending badge count displays right away
  useEffect(() => {
    let isMounted = true;

    const loadInitialData = async () => {
      const [usersRes, reqRes] = await Promise.all([
        fetchUsers({ showLoader: true }),
        fetchVerificationRequests({ showLoader: true }),
      ]);

      if (!isMounted) return;
      const errors = [usersRes, reqRes].filter((r) => !r.ok).map((r) => r.error);
      if (errors.length > 0) {
        setNotice({ type: 'error', text: errors.join(' ') });
      }
    };

    loadInitialData();

    return () => {
      isMounted = false;
    };
  }, [fetchUsers, fetchVerificationRequests]);

  // Silent refresh helper (avoids flashing "Loading..." after row actions)
  const refreshSilently = useCallback(
    async (successText) => {
      const [usersRes, reqRes] = await Promise.all([
        fetchUsers({ showLoader: false }),
        fetchVerificationRequests({ showLoader: false }),
      ]);

      const errors = [usersRes, reqRes].filter((r) => !r.ok).map((r) => r.error);
      if (errors.length > 0) {
        setNotice({
          type: 'error',
          text: `${successText} However, refreshing failed: ${errors.join(' ')}`,
        });
      }
    },
    [fetchUsers, fetchVerificationRequests]
  );

  // Map sellerId -> newest verification request
  const latestRequestBySeller = useMemo(() => {
    const map = new Map();
    for (const reqItem of requests) {
      const sellerId = getSellerId(reqItem);
      if (!sellerId) continue;
      const key = String(sellerId);
      const existing = map.get(key);
      if (
        !existing ||
        new Date(reqItem.createdAt || 0).getTime() >
          new Date(existing.createdAt || 0).getTime()
      ) {
        map.set(key, reqItem);
      }
    }
    return map;
  }, [requests]);

  // Map sellerId -> newest currently active approved request
  const latestApprovedBySeller = useMemo(() => {
    const map = new Map();
    for (const reqItem of requests) {
      if (getEffectiveRequestStatus(reqItem) !== 'approved') continue;
      const sellerId = getSellerId(reqItem);
      if (!sellerId) continue;
      const key = String(sellerId);
      const existing = map.get(key);
      if (
        !existing ||
        new Date(reqItem.reviewedAt || reqItem.createdAt || 0).getTime() >
          new Date(existing.reviewedAt || existing.createdAt || 0).getTime()
      ) {
        map.set(key, reqItem);
      }
    }
    return map;
  }, [requests]);

  // Request counts using effective status (so revoked sellers never inflate Approved)
  const requestCounts = useMemo(() => {
    const counts = {
      all: requests.length,
      pending: 0,
      approved: 0,
      revoked: 0,
      rejected: 0,
    };
    for (const r of requests) {
      const status = getEffectiveRequestStatus(r);
      if (status === 'pending') counts.pending += 1;
      else if (status === 'approved') counts.approved += 1;
      else if (status === 'revoked') counts.revoked += 1;
      else if (status === 'rejected') counts.rejected += 1;
    }
    return counts;
  }, [requests]);

  // Exact same status logic as AdminDashboard.jsx:
  // Sellers -> Blocked / Verified / Not Verified
  // Buyers / Admins -> Blocked / Active
  const getUserStatusMeta = useCallback(
    (user) => {
      const blocked = isUserBlocked(user);
      const isSeller = String(user?.role || '').toLowerCase() === 'seller';
      const latestReq = latestRequestBySeller.get(String(user?._id));
      const latestSeller = getSellerObject(latestReq);
      const isVerified =
        isSeller &&
        (user?.isVerified === true ||
          (user?.isVerified === undefined && latestSeller?.isVerified === true));

      if (blocked) {
        return {
          key: 'blocked',
          label: 'Blocked',
          title: isVerified
            ? 'Account blocked (previously verified seller)'
            : 'Account is blocked',
          className: 'bg-red-50 text-red-700 border-red-200',
          dotClass: 'bg-red-500',
          showVerifiedIcon: false,
        };
      }

      if (isSeller) {
        return isVerified
          ? {
              key: 'verified',
              label: 'Verified',
              title: 'Verified seller',
              className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
              dotClass: '',
              showVerifiedIcon: true,
            }
          : {
              key: 'not_verified',
              label: 'Not Verified',
              title: 'Seller is not verified',
              className: 'bg-gray-100 text-gray-600 border-gray-200',
              dotClass: 'bg-gray-400',
              showVerifiedIcon: false,
            };
      }

      return {
        key: 'active',
        label: 'Active',
        title:
          String(user?.role || '').toLowerCase() === 'admin'
            ? 'Active admin account'
            : 'Active buyer account',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dotClass: 'bg-emerald-500',
        showVerifiedIcon: false,
      };
    },
    [latestRequestBySeller]
  );

  // Open compact confirmation popup for user actions (block / delete)
  const openUserConfirm = (e, userId, type, targetName = 'this user') => {
    e.stopPropagation();
    setModalError('');
    setConfirmModal({
      kind: 'user',
      type,
      userId,
      targetName,
    });
  };

  // Open compact confirmation popup for verification actions (reapprove / reject / revoke)
  const openVerificationConfirm = (
    e,
    requestId,
    type,
    sellerId,
    targetName = 'this seller'
  ) => {
    e.stopPropagation();
    setModalError('');
    setConfirmModal({
      kind: 'verification',
      type,
      requestId,
      sellerId,
      targetName,
    });
  };

  const closeConfirmModal = () => {
    if (confirmSubmitting) return;
    setConfirmModal(null);
    setModalError('');
  };

  // 1-click unblock user (no confirm popup needed)
  const handleUnblockUser = async (e, userId) => {
    e.stopPropagation();
    setUserActionId(userId);
    setNotice(null);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/unblock`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice({ type: 'error', text: data?.message || 'Could not unblock user.' });
        return;
      }

      const successText = data?.message || 'User unblocked successfully.';
      setNotice({ type: 'success', text: successText });
      await refreshSilently(successText);
    } catch (error) {
      console.error('Failed to unblock user:', error);
      setNotice({ type: 'error', text: 'Server error while trying to unblock user.' });
    } finally {
      setUserActionId(null);
    }
  };

  // 1-click approve for fresh pending verification requests
  const handlePendingApprove = async (e, requestId) => {
    e.stopPropagation();
    const token = localStorage.getItem('token');
    setActionId(requestId);
    setNotice(null);

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/verification-requests/${requestId}/approve`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ adminNote: '' }),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({
          type: 'error',
          text: data?.message || 'Failed to approve verification request.',
        });
        return;
      }

      const successText = data?.message || 'Verification request approved.';
      setNotice({ type: 'success', text: successText });
      await refreshSilently(successText);
    } catch (err) {
      console.error('Error approving verification request:', err);
      setNotice({
        type: 'error',
        text: 'Network error while approving verification request.',
      });
    } finally {
      setActionId(null);
    }
  };

  // Execute action when user confirms inside the compact popup modal
  const handleConfirmAction = async () => {
    if (!confirmModal) return;

    const token = localStorage.getItem('token');
    setConfirmSubmitting(true);
    setModalError('');
    setNotice(null);

    try {
      let url = '';
      let method = 'PUT';
      let body = null;
      let fallbackSuccess = 'Action completed successfully.';

      if (confirmModal.kind === 'user') {
        setUserActionId(confirmModal.userId);
        url = `${API_BASE_URL}/api/admin/users/${confirmModal.userId}/${confirmModal.type}`;
        method = 'PUT';
        const pastTense = USER_ACTION_PAST_TENSE[confirmModal.type] || `${confirmModal.type}ed`;
        fallbackSuccess = `User ${pastTense} successfully.`;
      } else if (confirmModal.type === 'reapprove') {
        // Use admin verify endpoint so revoked and rejected sellers both succeed
        setActionId(confirmModal.requestId);
        url = `${API_BASE_URL}/api/admin/users/${confirmModal.sellerId}/verify`;
        method = 'PUT';
        body = JSON.stringify({});
        fallbackSuccess = 'Seller verified again successfully.';
      } else {
        setActionId(confirmModal.requestId);
        url = `${API_BASE_URL}/api/verification-requests/${confirmModal.requestId}/${confirmModal.type}`;
        method = 'PATCH';
        body = JSON.stringify({ adminNote: '' });
        fallbackSuccess =
          confirmModal.type === 'revoke'
            ? 'Seller verification revoked.'
            : 'Verification request rejected.';
      }

      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        ...(body ? { body } : {}),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setModalError(data?.message || `Failed to ${confirmModal.type}. Please try again.`);
        return;
      }

      const successText = data?.message || fallbackSuccess;
      setConfirmModal(null);
      setModalError('');
      setNotice({ type: 'success', text: successText });
      await refreshSilently(successText);
    } catch (error) {
      console.error('Error confirming action:', error);
      setModalError('Network error. Please check your connection and try again.');
    } finally {
      setConfirmSubmitting(false);
      setUserActionId(null);
      setActionId(null);
    }
  };

  const handleRoleFilterChange = (value) => {
    setRoleFilter(value);
    const allowed = STATUS_OPTIONS_BY_ROLE[value] || STATUS_OPTIONS_BY_ROLE.All;
    if (!allowed.some((opt) => opt.value === statusFilter)) {
      setStatusFilter('all');
    }
  };

  const statusOptions = STATUS_OPTIONS_BY_ROLE[roleFilter] || STATUS_OPTIONS_BY_ROLE.All;
  const query = searchTerm.trim().toLowerCase();

  // Filtered users list (synced with AdminGlobalSearch and exact Status badge)
  const filteredUsers = useMemo(() => {
    if (!Array.isArray(users)) return [];
    return users.filter((user) => {
      const statusMeta = getUserStatusMeta(user);
      const displayName = getDisplayName(user);

      const matchesSearch =
        !query ||
        displayName.toLowerCase().includes(query) ||
        (user.email?.toLowerCase() || '').includes(query) ||
        (user.role?.toLowerCase() || '').includes(query) ||
        statusMeta.label.toLowerCase().includes(query);

      const matchesRole =
        roleFilter === 'All' || (user.role || '').toLowerCase() === roleFilter.toLowerCase();

      const matchesStatus = statusFilter === 'all' || statusMeta.key === statusFilter;

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, query, roleFilter, statusFilter, getUserStatusMeta]);

  // Filtered & sorted verification requests using effective status
  const filteredRequests = useMemo(() => {
    const filtered = requests.filter((reqItem) => {
      const effectiveStatus = getEffectiveRequestStatus(reqItem);
      const matchesStatus =
        requestStatusFilter === 'all' || effectiveStatus === requestStatusFilter;
      if (!matchesStatus) return false;
      if (!query) return true;

      const seller = getSellerObject(reqItem);
      const sellerName = (seller?.fullName || seller?.username || '').toLowerCase();
      return (
        sellerName.includes(query) ||
        (seller?.email || '').toLowerCase().includes(query) ||
        (seller?.farmAddress || '').toLowerCase().includes(query) ||
        (seller?.contactNumber || '').toLowerCase().includes(query) ||
        effectiveStatus.includes(query)
      );
    });

    return filtered.sort((a, b) => {
      const statusA = getEffectiveRequestStatus(a);
      const statusB = getEffectiveRequestStatus(b);
      const rankA = REQUEST_STATUS_PRIORITY[statusA] ?? 4;
      const rankB = REQUEST_STATUS_PRIORITY[statusB] ?? 4;
      if (rankA !== rankB) return rankA - rankB;

      const timeA = new Date(a.reviewedAt || a.createdAt || 0).getTime();
      const timeB = new Date(b.reviewedAt || b.createdAt || 0).getTime();
      return timeB - timeA;
    });
  }, [requests, requestStatusFilter, query]);

  const activeConfirmMeta = confirmModal ? CONFIRM_META[confirmModal.type] : null;
  const ConfirmIcon = activeConfirmMeta?.icon || AlertCircle;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F9FAFB] font-sans relative">
      {/* Reusable Admin Sidebar (Locked) */}
      <div className="h-screen shrink-0 sticky top-0 overflow-y-auto">
        <Sidebar />
      </div>

      <main className="flex-1 flex flex-col h-screen overflow-y-auto min-w-0">
        {/* Top Header Section */}
        <header className="relative z-30 shrink-0 bg-white px-8 py-6 flex justify-between items-start border-b border-gray-100">
          <div>
            <h1 className="text-[32px] font-bold text-gray-900 leading-tight">
              User management
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              Monitor participants and review seller verification requests.
            </p>
          </div>
          <div className="flex items-center gap-4 mt-2">
            <AdminGlobalSearch
              placeholder="Global search..."
              onSearchChange={setSearchTerm}
            />
            <AdminNotificationBell />
          </div>
        </header>

        {/* Main Content Container */}
        <div className="p-8 space-y-5">
          {/* Status / Error Banner */}
          {notice && (
            <div
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-medium ${
                notice.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <div className="flex items-center gap-2">
                {notice.type === 'error' ? (
                  <AlertCircle size={16} className="shrink-0" />
                ) : (
                  <CheckCircle2 size={16} className="shrink-0" />
                )}
                <span>{notice.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Dismiss message"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Section Switcher Tabs */}
          <div className="inline-flex items-center bg-white border border-gray-200 rounded-xl p-1 shadow-sm">
            <button
              type="button"
              onClick={() => handleTabChange('users')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'users'
                  ? 'bg-[#1e293b] text-white'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <Users size={16} />
              All Users
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold ${
                  activeTab === 'users'
                    ? 'bg-white/20 text-white'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {users.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('verifications')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'verifications'
                  ? 'bg-[#1e293b] text-white'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <BadgeCheck size={16} />
              Verification Requests
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold ${
                  requestCounts.pending > 0
                    ? 'bg-amber-400 text-slate-900'
                    : activeTab === 'verifications'
                    ? 'bg-white/20 text-white'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {requestCounts.pending}
              </span>
            </button>
          </div>

          {/* Main Content Card */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden min-h-[420px] max-h-[calc(100vh-260px)] flex flex-col">
            {activeTab === 'users' ? (
              <>
                {/* Users Filter & Count Bar */}
                <div className="p-5 flex flex-wrap justify-between items-center gap-3 border-b border-gray-200 bg-white shrink-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative">
                      <select
                        value={roleFilter}
                        onChange={(e) => handleRoleFilterChange(e.target.value)}
                        className="appearance-none bg-white border border-gray-200 px-4 py-2 pr-10 rounded-lg text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
                      >
                        <option value="All">All roles</option>
                        <option value="Seller">Seller</option>
                        <option value="Buyer">Buyer</option>
                      </select>
                      <ChevronDown
                        className="absolute right-3 top-2.5 text-gray-400 pointer-events-none"
                        size={16}
                      />
                    </div>

                    <div className="relative">
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="appearance-none bg-white border border-gray-200 px-4 py-2 pr-10 rounded-lg text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
                      >
                        {statusOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="absolute right-3 top-2.5 text-gray-400 pointer-events-none"
                        size={16}
                      />
                    </div>

                    {requestCounts.pending > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setRequestStatusFilter('pending');
                          handleTabChange('verifications');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Clock size={14} />
                        Review Verifications ({requestCounts.pending})
                      </button>
                    )}
                  </div>

                  <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    {query
                      ? `${filteredUsers.length} of ${users.length} ${
                          users.length === 1 ? 'user' : 'users'
                        } matching search`
                      : `${filteredUsers.length} ${
                          filteredUsers.length === 1 ? 'user' : 'users'
                        }`}
                  </span>
                </div>

                {/* Users Data Table (matches AdminDashboard.jsx Status column) */}
                <div className="flex-1 overflow-x-auto overflow-y-auto">
                  <table className="w-full text-left text-sm min-w-[640px]">
                    <thead className="sticky top-0 z-10 text-[11px] text-gray-400 uppercase tracking-wider bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-3.5 font-semibold">User</th>
                        <th className="px-6 py-3.5 font-semibold">Role</th>
                        <th className="px-6 py-3.5 font-semibold">Status</th>
                        <th className="px-6 py-3.5 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {usersLoading ? (
                        <tr>
                          <td colSpan="4" className="text-center py-12 text-gray-400 text-sm">
                            Loading users...
                          </td>
                        </tr>
                      ) : filteredUsers.length > 0 ? (
                        filteredUsers.map((user) => {
                          const isBlocked = isUserBlocked(user);
                          const statusMeta = getUserStatusMeta(user);
                          const displayName = getDisplayName(user);
                          const roleLower = String(user.role || '').toLowerCase();
                          const isSeller = roleLower === 'seller';
                          const isAdmin = roleLower === 'admin';
                          const roleLabel = isSeller
                            ? 'Seller'
                            : isAdmin
                            ? 'Admin'
                            : roleLower === 'buyer'
                            ? 'Buyer'
                            : user.role || 'User';
                          const isSelf =
                            Boolean(currentAdminId) &&
                            String(user._id) === String(currentAdminId);
                          const isRowBusy = userActionId === user._id;

                          return (
                            <tr
                              key={user._id}
                              onClick={() => navigate(`/admin/users/${user._id}`)}
                              className="hover:bg-gray-50/80 transition-colors cursor-pointer"
                            >
                              {/* User Info & Avatar */}
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-full bg-[#1e293b] text-white flex items-center justify-center font-bold text-xs shrink-0">
                                    {getInitials(displayName)}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-bold text-gray-900 leading-tight truncate">
                                      {displayName}
                                      {isSelf && (
                                        <span className="ml-2 text-[10px] font-semibold text-gray-400">
                                          (You)
                                        </span>
                                      )}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                                      {user.email || '—'}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              {/* Role Badge */}
                              <td className="px-6 py-4">
                                <span
                                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                                    isSeller
                                      ? 'bg-[#d1fae5] text-green-800'
                                      : isAdmin
                                      ? 'bg-purple-50 text-purple-700'
                                      : 'bg-gray-100 text-gray-700'
                                  }`}
                                >
                                  {roleLabel}
                                </span>
                              </td>

                              {/* Unified Status Badge */}
                              <td className="px-6 py-4">
                                <span
                                  title={statusMeta.title}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${statusMeta.className}`}
                                >
                                  {statusMeta.showVerifiedIcon ? (
                                    <BadgeCheck size={13} />
                                  ) : (
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`}
                                    />
                                  )}
                                  {statusMeta.label}
                                </span>
                              </td>

                              {/* Action Buttons */}
                              <td
                                className="px-6 py-4 text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="flex justify-end gap-3 text-gray-400">
                                  {!isBlocked ? (
                                    <button
                                      type="button"
                                      disabled={isRowBusy || isSelf}
                                      onClick={(e) =>
                                        openUserConfirm(e, user._id, 'block', displayName)
                                      }
                                      className="hover:text-orange-500 transition-colors p-1 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                                      title={
                                        isSelf ? 'You cannot block your own account' : 'Block User'
                                      }
                                    >
                                      <Ban size={18} />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={isRowBusy || isSelf}
                                      onClick={(e) => handleUnblockUser(e, user._id)}
                                      className="hover:text-green-600 transition-colors p-1 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                                      title="Unblock User"
                                    >
                                      <Lock size={18} />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={isRowBusy || isSelf}
                                    onClick={(e) =>
                                      openUserConfirm(e, user._id, 'delete', displayName)
                                    }
                                    className="hover:text-red-600 transition-colors p-1 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                                    title={
                                      isSelf ? 'You cannot delete your own account' : 'Delete User'
                                    }
                                  >
                                    <Trash2 size={18} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan="4" className="text-center py-12 text-gray-400 text-sm">
                            {query
                              ? 'No users match your search.'
                              : 'No users found matching your criteria.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <>
                {/* Verification Requests Filter Pills */}
                <div className="p-5 flex flex-wrap justify-between items-center gap-3 border-b border-gray-200 bg-white shrink-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { id: 'all', label: 'All', count: requestCounts.all },
                      { id: 'pending', label: 'Pending', count: requestCounts.pending },
                      { id: 'approved', label: 'Approved', count: requestCounts.approved },
                      { id: 'revoked', label: 'Revoked', count: requestCounts.revoked },
                      { id: 'rejected', label: 'Rejected', count: requestCounts.rejected },
                    ].map((pill) => {
                      const active = requestStatusFilter === pill.id;
                      return (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => setRequestStatusFilter(pill.id)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          {pill.label}
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              active
                                ? 'bg-white/20 text-white'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {pill.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    {query
                      ? `${filteredRequests.length} of ${requests.length} matching search`
                      : `${filteredRequests.length} ${
                          filteredRequests.length === 1 ? 'request' : 'requests'
                        }`}
                  </span>
                </div>

                {/* Clean Verification Requests Table (click row to open seller profile) */}
                <div className="flex-1 overflow-x-auto overflow-y-auto">
                  <table className="w-full text-left text-sm min-w-[700px]">
                    <thead className="sticky top-0 z-10 text-[11px] text-gray-400 uppercase tracking-wider bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-3.5 font-semibold">Seller</th>
                        <th className="px-6 py-3.5 font-semibold">Farm Location</th>
                        <th className="px-6 py-3.5 font-semibold">Rating</th>
                        <th className="px-6 py-3.5 font-semibold">Status</th>
                        <th className="px-6 py-3.5 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {requestsLoading ? (
                        <tr>
                          <td colSpan="5" className="text-center py-12 text-gray-400 text-sm">
                            Loading verification requests...
                          </td>
                        </tr>
                      ) : filteredRequests.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="text-center py-12 text-gray-400 text-sm">
                            {query
                              ? 'No verification requests match your search.'
                              : 'No verification requests found.'}
                          </td>
                        </tr>
                      ) : (
                        filteredRequests.map((reqItem) => {
                          const seller = getSellerObject(reqItem);
                          const sellerName =
                            seller?.fullName || seller?.username || 'Deleted Seller';
                          const sellerExists = Boolean(seller?._id);
                          const isSellerBlocked = seller?.isActive === false;
                          const effectiveStatus = getEffectiveRequestStatus(reqItem);
                          const isPending = effectiveStatus === 'pending';
                          const isApproved = effectiveStatus === 'approved';
                          const isRevoked = effectiveStatus === 'revoked';
                          const isLatestRequest =
                            sellerExists &&
                            latestRequestBySeller.get(String(seller._id))?._id === reqItem._id;
                          const latestApproved = sellerExists
                            ? latestApprovedBySeller.get(String(seller._id))
                            : null;
                          const canRevoke =
                            sellerExists &&
                            isApproved &&
                            latestApproved?._id === reqItem._id;
                          const canReapprove =
                            sellerExists &&
                            isLatestRequest &&
                            seller?.isVerified !== true &&
                            (effectiveStatus === 'rejected' || isRevoked);
                          const rating =
                            Number(
                              reqItem.sellerRating?.rating ?? reqItem.sellerRating?.avgRating
                            ) || 0;
                          const reviewCount = Number(reqItem.sellerRating?.reviewCount) || 0;
                          const isBusy = actionId === reqItem._id;
                          const dateValue = reqItem.reviewedAt || reqItem.createdAt;
                          const dateLabel =
                            isPending || !reqItem.reviewedAt ? 'Requested ' : 'Reviewed ';

                          return (
                            <tr
                              key={reqItem._id}
                              onClick={() => {
                                if (sellerExists) navigate(`/admin/users/${seller._id}`);
                              }}
                              className={`transition-colors ${
                                sellerExists
                                  ? 'hover:bg-gray-50/80 cursor-pointer'
                                  : 'bg-gray-50/30'
                              }`}
                            >
                              {/* Seller */}
                              <td className="px-6 py-4 align-middle">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-full bg-[#1e293b] text-white flex items-center justify-center font-bold text-xs shrink-0">
                                    {getInitials(sellerName)}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <p
                                        className={`font-bold leading-tight truncate ${
                                          sellerExists ? 'text-gray-900' : 'text-gray-400'
                                        }`}
                                      >
                                        {sellerName}
                                      </p>
                                      {isSellerBlocked && (
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-600 border border-red-200/70 shrink-0">
                                          Blocked
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                                      {seller?.email || 'Account unavailable'}
                                      {seller?.contactNumber ? ` • ${seller.contactNumber}` : ''}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              {/* Farm Location */}
                              <td
                                className="px-6 py-4 align-middle text-gray-700 text-xs max-w-[200px] truncate"
                                title={seller?.farmAddress || ''}
                              >
                                {seller?.farmAddress || '—'}
                              </td>

                              {/* Seller Rating */}
                              <td className="px-6 py-4 align-middle whitespace-nowrap">
                                {reviewCount > 0 ? (
                                  <div className="inline-flex items-center gap-1 text-xs font-semibold text-gray-800">
                                    <Star
                                      size={14}
                                      className="text-amber-400 fill-amber-400 shrink-0"
                                    />
                                    <span>{rating.toFixed(1)}</span>
                                    <span className="text-gray-400 font-normal">
                                      ({reviewCount})
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-xs text-gray-400">No reviews</span>
                                )}
                              </td>

                              {/* Status & Date */}
                              <td className="px-6 py-4 align-middle whitespace-nowrap">
                                <div className="flex flex-col items-start gap-1">
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border capitalize ${
                                      isRevoked
                                        ? 'bg-gray-100 text-gray-600 border-gray-200'
                                        : isApproved
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : effectiveStatus === 'rejected'
                                        ? 'bg-red-50 text-red-700 border-red-200'
                                        : 'bg-amber-50 text-amber-700 border-amber-200'
                                    }`}
                                  >
                                    {isApproved && <BadgeCheck size={13} />}
                                    {effectiveStatus}
                                  </span>
                                  {dateValue && (
                                    <span className="text-[11px] text-gray-400">
                                      {dateLabel}
                                      {formatShortDate(dateValue)}
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Actions */}
                              <td
                                className="px-6 py-4 align-middle text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {isPending ? (
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={isBusy || !sellerExists || isSellerBlocked}
                                      title={
                                        !sellerExists
                                          ? 'Seller account deleted'
                                          : isSellerBlocked
                                          ? 'Unblock seller before approving'
                                          : 'Approve verification'
                                      }
                                      onClick={(e) => handlePendingApprove(e, reqItem._id)}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                                    >
                                      <Check size={14} />
                                      {isBusy ? 'Saving...' : 'Approve'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      title="Reject verification"
                                      onClick={(e) =>
                                        openVerificationConfirm(
                                          e,
                                          reqItem._id,
                                          'reject',
                                          seller?._id || null,
                                          sellerName
                                        )
                                      }
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                                    >
                                      <X size={14} />
                                      Reject
                                    </button>
                                  </div>
                                ) : canRevoke ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={(e) =>
                                      openVerificationConfirm(
                                        e,
                                        reqItem._id,
                                        'revoke',
                                        seller._id,
                                        sellerName
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-red-50 text-gray-600 hover:text-red-700 border border-gray-200 hover:border-red-200 text-xs font-semibold disabled:opacity-40 cursor-pointer transition-colors"
                                  >
                                    <RotateCcw size={13} />
                                    {isBusy ? 'Saving...' : 'Revoke'}
                                  </button>
                                ) : canReapprove ? (
                                  <button
                                    type="button"
                                    disabled={isBusy || isSellerBlocked}
                                    title={
                                      isSellerBlocked
                                        ? 'Unblock seller before approving'
                                        : 'Approve this verification request again'
                                    }
                                    onClick={(e) =>
                                      openVerificationConfirm(
                                        e,
                                        reqItem._id,
                                        'reapprove',
                                        seller._id,
                                        sellerName
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                                  >
                                    <Check size={14} />
                                    {isBusy ? 'Saving...' : 'Re-approve'}
                                  </button>
                                ) : (
                                  <span className="text-xs text-gray-400">Reviewed</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Compact In-Page Confirmation Popup */}
      {confirmModal && activeConfirmMeta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[1px] p-4"
          onClick={closeConfirmModal}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-gray-200 shadow-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${activeConfirmMeta.iconWrapClass}`}
              >
                <ConfirmIcon size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold text-gray-900 leading-snug">
                  {activeConfirmMeta.title}
                </h2>
                <p className="text-sm text-gray-600 mt-1 leading-relaxed break-words">
                  {activeConfirmMeta.description(confirmModal.targetName)}
                </p>
              </div>
            </div>

            {modalError && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={confirmSubmitting}
                onClick={closeConfirmModal}
                className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-40 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmSubmitting}
                onClick={handleConfirmAction}
                className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50 ${activeConfirmMeta.buttonClass}`}
              >
                {confirmSubmitting
                  ? activeConfirmMeta.busyLabel
                  : activeConfirmMeta.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagement;