export const metadata = { title: "Administration", robots: { index: false, follow: false } };

export default function AdminPage() {
    return (
        <div className="mx-auto max-w-4xl px-5 py-14 lg:px-8 lg:py-20">
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">Administration</p>
            <h1 className="mt-3 font-heading text-4xl font-extrabold text-ink dark:text-white">
                Admin console
            </h1>
            <div className="mt-7 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                The admin dashboard and management APIs are not enabled in this release. No admin controls or user data are exposed here.
            </div>
        </div>
    );
}
