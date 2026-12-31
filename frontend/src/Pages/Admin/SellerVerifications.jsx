import React, { useCallback, useEffect, useState } from 'react';
// Replace with the exact relative path to your admin sidebar file in frontend/src
import Sidebar from './Components/AdminSidebar';

function SellerVerifications() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [notes, setNotes] = useState({});
  const [message, setMessage] = useState('');

  const fetchRequests = useCallback(async () => {
    const token = localStorage.getItem('token');
    setLoading(true);
    try {
      const res = await fetch('http://localhost:5000/api/verification-requests', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (res.ok) {
        setRequests(data.requests || []);
      } else {
        setMessage(data.message || 'Failed to load verification requests.');
      }
    } catch (err) {
      console.error('Error loading requests:', err);
      setMessage('Network error loading verification requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleDecision = async (id, decision) => {
    const token = localStorage.getItem('token');
    setActionId(id);
    setMessage('');
    try {
      const res = await fetch(
        `http://localhost:5000/api/verification-requests/${id}/${decision}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ adminNote: notes[id] || '' }),
        }
      );
      const data = await res.json();
      if (res.ok) {
        setMessage(data.message || `Request ${decision}d.`);
        await fetchRequests();
      } else {
        setMessage(data.message || `Failed to ${decision} request.`);
      }
    } catch (err) {
      console.error(`Error ${decision}ing request:`, err);
      setMessage('Network error while updating request.');
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900">
      <Sidebar />

      <main className="flex-1 p-6 md:p-8 overflow-y-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Seller Verification Requests</h1>
          <p className="text-sm text-slate-500 mt-1">
            Review seller applications and manually grant or reject verified seller status.
          </p>
        </div>

        {message && (
          <div className="mb-4 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 font-medium">
            {message}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                <th className="px-6 py-4">Seller</th>
                <th className="px-6 py-4">Farm Location</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Admin Note</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center text-slate-500">
                    Loading verification requests...
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center text-slate-500">
                    No verification requests found.
                  </td>
                </tr>
              ) : (
                requests.map((reqItem) => {
                  const seller = reqItem.sellerId || {};
                  const isPending = reqItem.status === 'pending';

                  return (
                    <tr key={reqItem._id} className="hover:bg-slate-50/60">
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-900">
                          {seller.fullName || seller.username || 'Unknown Seller'}
                        </div>
                        <div className="text-xs text-slate-500">{seller.email || ''}</div>
                      </td>
                      <td className="px-6 py-4 text-slate-700">
                        {seller.farmAddress || '—'}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                            reqItem.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : reqItem.status === 'rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {reqItem.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {isPending ? (
                          <input
                            type="text"
                            value={notes[reqItem._id] ?? ''}
                            onChange={(e) =>
                              setNotes((prev) => ({ ...prev, [reqItem._id]: e.target.value }))
                            }
                            placeholder="Optional note..."
                            className="w-48 border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-emerald-600"
                          />
                        ) : (
                          <span className="text-xs text-slate-500">
                            {reqItem.adminNote || '—'}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {isPending ? (
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              disabled={actionId === reqItem._id}
                              onClick={() => handleDecision(reqItem._id, 'approve')}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={actionId === reqItem._id}
                              onClick={() => handleDecision(reqItem._id, 'reject')}
                              className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Reviewed</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}

export default SellerVerifications;