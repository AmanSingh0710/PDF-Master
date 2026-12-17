import { useCallback, useEffect, useRef, useState } from "react";
import {
  deleteAdminUser,
  fetchAdminStats,
  fetchAdminUsers,
  fetchCurrentUser,
  updateAdminUser,
} from "../api/adminApi";

const PAGE_LIMIT = 15;

function getUserId(user) {
  return user?._id ?? user?.id ?? null;
}

export function AdminPanel() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 1,
  });

  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyUserId, setBusyUserId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const requestIdRef = useRef(0);

  useEffect(() => {
    let active = true;

    fetchCurrentUser()
      .then((data) => {
        if (active) {
          setCurrentUser(data?.user ?? null);
        }
      })
      .catch(() => {
        if (active) {
          setCurrentUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setAuthChecked(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const refreshStats = useCallback(async () => {
    const statsRes = await fetchAdminStats();
    setStats(statsRes?.stats ?? null);
  }, []);

  const loadAdminData = useCallback(async (pageToLoad, searchTerm) => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError("");

    try {
      const [statsRes, usersRes] = await Promise.all([
        fetchAdminStats(),
        fetchAdminUsers({ page: pageToLoad, limit: PAGE_LIMIT, search: searchTerm }),
      ]);

      if (reqId !== requestIdRef.current) {
        return;
      }

      const nextUsers = Array.isArray(usersRes?.users) ? usersRes.users : [];
      const nextPagination = usersRes?.pagination ?? {
        page: pageToLoad,
        limit: PAGE_LIMIT,
        total: nextUsers.length,
        totalPages: 1,
      };

      setStats(statsRes?.stats ?? null);
      setUsers(nextUsers);
      setPagination(nextPagination);

      if (nextUsers.length === 0 && nextPagination.page > 1) {
        setPagination((prev) => ({ ...prev, page: prev.page - 1 }));
      }
    } catch (err) {
      if (reqId === requestIdRef.current) {
        setError(err?.message || "Failed to load admin data.");
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (currentUser?.role === "admin") {
      loadAdminData(pagination.page, activeSearch);
    }
  }, [currentUser, pagination.page, activeSearch, loadAdminData]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    setConfirmDeleteId(null);
    setPagination((prev) => ({ ...prev, page: 1 }));
    setActiveSearch(searchInput.trim());
  }

  function handleSearchClear() {
    setConfirmDeleteId(null);
    setSearchInput("");
    setActiveSearch("");
    setPagination((prev) => ({ ...prev, page: 1 }));
  }

  async function handleUserPatch(userId, patch) {
    setBusyUserId(userId);
    setError("");
    setNotice("");

    try {
      const { user: updated } = await updateAdminUser(userId, patch);
      const updatedId = getUserId(updated) ?? userId;

      setUsers((prev) =>
        prev.map((u) => (getUserId(u) === userId ? { ...u, ...updated, id: updatedId } : u))
      );
      await refreshStats();
      setNotice(`Updated ${updated.email}.`);
    } catch (err) {
      setError(err?.message || "Could not update user.");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleUserDelete(user) {
    const id = getUserId(user);
    if (!id) {
      return;
    }

    setBusyUserId(id);
    setConfirmDeleteId(null);
    setError("");
    setNotice("");

    try {
      await deleteAdminUser(id);
      const remaining = users.filter((u) => getUserId(u) !== id);
      setUsers(remaining);
      await refreshStats();
      setNotice(`Deleted ${user.email}.`);

      if (remaining.length === 0 && pagination.page > 1) {
        setPagination((prev) => ({ ...prev, page: prev.page - 1 }));
      } else {
        await loadAdminData(pagination.page, activeSearch);
      }
    } catch (err) {
      setError(err?.message || "Could not delete user.");
    } finally {
      setBusyUserId(null);
    }
  }

  if (!authChecked) {
    return <div className="p-6 text-sm text-gray-600">Checking session...</div>;
  }

  if (!currentUser) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <h2 className="text-xl font-semibold">Admin Access Required</h2>
        <p className="mt-2 text-sm text-gray-600">
          Sign in with an administrator account to view this panel.
        </p>
      </div>
    );
  }

  if (currentUser.role !== "admin") {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <h2 className="text-xl font-semibold">403 — Forbidden</h2>
        <p className="mt-2 text-sm text-gray-600">
          Your account does not have administrator privileges.
        </p>
      </div>
    );
  }

  const currentAdminId = getUserId(currentUser);

  return (
    <section className="max-w-6xl mx-auto p-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">PDF Master Admin Panel</h1>
          <p className="text-sm text-gray-500">Signed in as {currentUser.email}</p>
        </div>
        <button
          type="button"
          onClick={() => loadAdminData(pagination.page, activeSearch)}
          disabled={loading}
          className="px-3 py-1.5 text-sm border rounded hover:bg-gray-50 disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded"
        >
          {notice}
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Total Users" value={stats.totalUsers} />
          <StatCard label="Free Plan" value={stats.freeUsers} />
          <StatCard label="Premium Plan" value={stats.premiumUsers} />
          <StatCard label="Admins" value={stats.adminUsers} />
        </div>
      )}

      <form onSubmit={handleSearchSubmit} className="flex gap-2">
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search users by name or email..."
          className="flex-1 px-3 py-2 text-sm border rounded"
        />
        <button
          type="submit"
          className="px-4 py-2 text-sm font-medium bg-gray-900 text-white rounded hover:bg-gray-800"
        >
          Search
        </button>
        {(activeSearch || searchInput) && (
          <button
            type="button"
            onClick={handleSearchClear}
            className="px-3 py-2 text-sm border rounded hover:bg-gray-50"
          >
            Clear
          </button>
        )}
      </form>

      <div className="overflow-x-auto border rounded">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Plan</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {users.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                  {loading ? "Loading users..." : "No matching users found."}
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const id = getUserId(user);
                const isSelf = Boolean(id && currentAdminId && id === currentAdminId);
                const isBusy = busyUserId === id;
                const isConfirmingDelete = confirmDeleteId === id;

                return (
                  <tr key={id ?? user.email}>
                    <td className="px-4 py-3 font-medium">{user.name}</td>
                    <td className="px-4 py-3 text-gray-600">{user.email}</td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Plan for ${user.email}`}
                        value={user.plan}
                        disabled={isBusy}
                        onChange={(e) => handleUserPatch(id, { plan: e.target.value })}
                        className="border rounded px-2 py-1 text-sm bg-white"
                      >
                        <option value="free">free</option>
                        <option value="premium">premium</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Role for ${user.email}`}
                        value={user.role}
                        disabled={isBusy || isSelf}
                        onChange={(e) => handleUserPatch(id, { role: e.target.value })}
                        className="border rounded px-2 py-1 text-sm bg-white disabled:opacity-60"
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUserDelete(user)}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 disabled:opacity-40"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs border rounded hover:bg-gray-50 disabled:opacity-40"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy || isSelf}
                          onClick={() => setConfirmDeleteId(id)}
                          className="px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded hover:bg-red-50 disabled:opacity-40"
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <footer className="flex items-center justify-between text-sm text-gray-600">
        <span>
          Page {pagination.page} of {pagination.totalPages} ({pagination.total} total users)
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={loading || pagination.page <= 1}
            onClick={() => {
              setConfirmDeleteId(null);
              setPagination((prev) => ({ ...prev, page: prev.page - 1 }));
            }}
            className="px-3 py-1 border rounded disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={loading || pagination.page >= pagination.totalPages}
            onClick={() => {
              setConfirmDeleteId(null);
              setPagination((prev) => ({ ...prev, page: prev.page + 1 }));
            }}
            className="px-3 py-1 border rounded disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </footer>
    </section>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="p-4 border rounded bg-white">
      <div className="text-xs uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value ?? 0}</div>
    </div>
  );
}