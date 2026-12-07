const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

async function request(path, options = {}) {
    const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            ...(options.headers ?? {}),
        },
    });

    if (response.status === 204) {
        return null;
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const message = data.error || `Request failed with status ${response.status}`;
        const err = new Error(message);
        err.status = response.status;
        throw err;
    }

    return data;
}

export function fetchCurrentUser() {
    return request("/api/auth/me");
}

export function fetchAdminStats() {
    return request("/api/admin/stats");
}

export function fetchAdminUsers({ page = 1, limit = 15, search = "" } = {}) {
    const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
    });
    if (search.trim()) {
        params.set("search", search.trim());
    }
    return request(`/api/admin/users?${params.toString()}`);
}

export function updateAdminUser(userId, updates) {
    return request(`/api/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify(updates),
    });
}

export function deleteAdminUser(userId) {
    return request(`/api/admin/users/${userId}`, {
        method: "DELETE",
    });
}