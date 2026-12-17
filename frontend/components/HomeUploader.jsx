"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, LoaderCircle, ShieldCheck, Upload } from "lucide-react";
import { API_URL } from "@/lib/api";

export function HomeUploader() {
    const [file, setFile] = useState(null);
    const [tool, setTool] = useState("repair");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    async function submit() {
        if (!file) {
            return;
        }

        setBusy(true);
        setError("");

        const form = new FormData();
        form.append("files", file);

        if (tool === "watermark") {
            form.append("text", "CONFIDENTIAL");
        }

        if (tool === "rotate") {
            form.append("angle", "90");
        }

        try {
            const response = await fetch(`${API_URL}/api/tools/${tool}`, {
                method: "POST",
                body: form,
            });

            if (!response.ok) {
                const detail = await response.json().catch(() => null);
                throw new Error(detail?.error ?? "Couldn't process this PDF.");
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            const disposition = response.headers.get("content-disposition") ?? "";
            const name =
                /filename="?([^";]+)"?/i.exec(disposition)?.[1] ??
                `${file.name.replace(/\.pdf$/i, "")}-${tool}.pdf`;

            anchor.href = url;
            anchor.download = name;
            anchor.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
            setFile(null);
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : "The request failed. Please try again."
            );
        } finally {
            setBusy(false);
        }
    }

    function handleDrop(event) {
        event.preventDefault();
        const dropped = event.dataTransfer.files[0];

        if (dropped?.name.toLowerCase().endsWith(".pdf")) {
            setFile(dropped);
            setError("");
        } else {
            setError("Choose a PDF file.");
        }
    }

    return (
        <div className="rounded-[28px] border border-white/80 bg-white p-3 shadow-[0_30px_90px_rgba(54,56,131,.16)]">
            <label
                onDragOver={(event) => event.preventDefault()}
                onDrop={handleDrop}
                className="group flex min-h-[205px] cursor-pointer flex-col items-center justify-center rounded-[21px] border-2 border-dashed border-violet-200 bg-violet-50/40 px-6 text-center transition hover:border-brand hover:bg-violet-50"
            >
                <input
                    type="file"
                    accept=".pdf,application/pdf"
                    className="sr-only"
                    onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-brand shadow-sm group-hover:scale-105">
                    <Upload size={21} />
                </span>
                <span className="mt-3 font-bold text-ink">
                    {file ? file.name : "Drop your PDF here"}
                </span>
                <span className="mt-1 text-sm text-muted">
                    {file
                        ? `${(file.size / (1024 * 1024)).toFixed(2)} MB · click to change`
                        : "or click to browse · up to 25 MB"}
                </span>
            </label>

            <div className="flex flex-col gap-3 p-3 sm:flex-row">
                <select
                    value={tool}
                    onChange={(event) => setTool(event.target.value)}
                    className="min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-ink outline-none focus:border-brand"
                >
                    <option value="repair">Refresh PDF structure</option>
                    <option value="rotate">Rotate pages</option>
                    <option value="watermark">Add watermark</option>
                    <option value="page-numbers">Add page numbers</option>
                </select>

                <button
                    type="button"
                    disabled={!file || busy}
                    onClick={submit}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-dark disabled:opacity-50"
                >
                    {busy ? (
                        <>
                            <LoaderCircle size={16} className="animate-spin" />
                            Working
                        </>
                    ) : (
                        <>
                            Get started
                            <ArrowRight size={16} />
                        </>
                    )}
                </button>
            </div>

            {error && (
                <p role="alert" className="px-4 pb-3 text-sm text-rose-600">
                    {error}
                </p>
            )}

            <p className="flex items-center justify-center gap-1.5 pb-2 text-xs text-muted">
                <ShieldCheck size={14} className="text-emerald-500" />
                {"Private by design \u00B7 your files aren\u2019t publicly hosted"}
            </p>

            <div className="sr-only">
                <Link href="/tools">Explore every PDF tool</Link>
            </div>
        </div>
    );
}