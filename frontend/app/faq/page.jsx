export const metadata = { title: "Frequently asked questions", alternates: { canonical: "/faq" } };
const questions = [
    ["Are these PDF conversions real?", "Available operations are performed by the backend and return generated files. Tools marked Coming soon do not accept or process uploads."],
    ["Are my files stored?", "The current processing API keeps uploads in memory for the request and responds with the result. It does not create public file URLs or save file contents to a database."],
    ["What is the upload limit?", "The default maximum is 25 MB per file, configurable on the backend."],
    ["Can I use the tools without an account?", "Yes. The supported PDF tools do not require registration."],
    ["Are premium plans or payments available?", "No. Billing is not enabled and no payments are collected."],
];
export default function FaqPage() {
    return (
        <div className="mx-auto max-w-5xl px-5 py-14 lg:px-8 lg:py-20">
            <header className="mx-auto max-w-2xl text-center">
                <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">
                    Help center
                </p>
                <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
                    Frequently asked questions
                </h1>
                <p className="mt-4 text-base leading-7 text-body dark:text-slate-300">
                    Helpful details about AmanPilot tools, files, and accounts.
                </p>
            </header>
            <div className="mx-auto mt-10 max-w-3xl space-y-3">
                {questions.map(([question, answer]) => (
                    <section
                        key={question}
                        className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900"
                    >
                        <h2 className="font-heading font-bold text-ink dark:text-white">
                            {question}
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-muted dark:text-slate-400">
                            {answer}
                        </p>
                    </section>
                ))}
            </div>
        </div>
    );
}
