import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export function GoogleAuthButton({ onSuccess, onError }) {
    const [submitting, setSubmitting] = useState(false);

    async function handleCredentialSuccess(credentialResponse) {
        const idToken = credentialResponse?.credential;
        if (!idToken) {
            onError?.("Google sign-in did not return a credential token.");
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch(`${API_BASE}/api/auth/google`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ idToken }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.error || "Google authentication failed.");
            }

            onSuccess?.(data.user, Boolean(data.isNewUser));
        } catch (err) {
            onError?.(err.message || "Google authentication failed.");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className={submitting ? "opacity-60 pointer-events-none" : ""}>
            <GoogleLogin
                onSuccess={handleCredentialSuccess}
                onError={() => onError?.("Google sign-in popup was closed or failed.")}
                useOneTap
            />
        </div>
    );
}