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
    return (
      <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8" role="status">
        <div className="h-8 w-52 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="mt-6 h-40 animate-pulse rounded-3xl bg-white shadow-sm dark:bg-slate-900" />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-heading text-xl font-bold text-ink dark:text-white">Admin Access Required</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Sign in with an administrator account to view this panel.
        </p>
        </div>
      </div>
    );
  }

  if (currentUser.role !== "admin") {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <div className="rounded-3xl border border-red-100 bg-white p-8 shadow-card dark:border-red-900 dark:bg-slate-900">
        <h2 className="font-heading text-xl font-bold text-ink dark:text-white">403 — Forbidden</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Your account does not have administrator privileges.
        </p>
        </div>
      </div>
    );
  }

  const currentAdminId = getUserId(currentUser);

  return (
    <section className="mx-auto max-w-7xl space-y-6 px-5 py-12 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">AmanPilot administration</p>
          <h1 className="mt-1 font-heading text-3xl font-extrabold text-ink dark:text-white">Admin Panel</h1>
          <p className="mt-1 text-sm text-muted">Signed in as {currentUser.email}</p>
        </div>
        <button
          type="button"
          onClick={() => loadAdminData(pagination.page, activeSearch)}
          disabled={loading}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-brand/30 hover:bg-indigo-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-success dark:border-green-900 dark:bg-green-950/30 dark:text-green-300"
        >
          {notice}
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatCard label="Total Users" value={stats.totalUsers} />
          <StatCard label="Free Plan" value={stats.freeUsers} />
          <StatCard label="Premium Plan" value={stats.premiumUsers} />
          <StatCard label="Admins" value={stats.adminUsers} />
        </div>
      )}

      <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search users by name or email..."
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
        <button
          type="submit"
          className="rounded-xl bg-gradient-to-r from-brand to-indigo-600 px-5 py-2.5 text-sm font-bold text-white transition hover:-translate-y-0.5"
        >
          Search
        </button>
        {(activeSearch || searchInput) && (
          <button
            type="button"
            onClick={handleSearchClear}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-ink hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
          >
            Clear
          </button>
        )}
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
          <thead className="bg-slate-50 text-left dark:bg-slate-800/70">
            <tr>
              <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Name</th>
              <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Email</th>
              <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Plan</th>
              <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Role</th>
              <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Joined</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-600 dark:text-slate-300">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
            {users.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted">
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
                    <td className="px-4 py-3 font-medium text-ink dark:text-white">{user.name}</td>
                    <td className="px-4 py-3 text-body dark:text-slate-300">{user.email}</td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Plan for ${user.email}`}
                        value={user.plan}
                        disabled={isBusy}
                        onChange={(e) => handleUserPatch(id, { plan: e.target.value })}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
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
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUserDelete(user)}
                            className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy || isSelf}
                          onClick={() => setConfirmDeleteId(id)}
                          className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/30"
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

      <footer className="flex flex-col gap-3 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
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
            className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-ink disabled:opacity-40 dark:border-slate-700 dark:text-white"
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
            className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-ink disabled:opacity-40 dark:border-slate-700 dark:text-white"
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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="text-xs font-bold uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-2 font-heading text-3xl font-extrabold text-ink dark:text-white">{value ?? 0}</div>
    </div>
  );
}