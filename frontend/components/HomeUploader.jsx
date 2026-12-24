"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, LoaderCircle, ShieldCheck, Upload } from "lucide-react";
import { API_URL } from "@/lib/api";
import { readProcessingStream } from "@/lib/processingStream.mjs";

export function HomeUploader() {
    const [file, setFile] = useState(null);
    const [tool, setTool] = useState("repair");
    const [busy, setBusy] = useState(false);
    const [processingState, setProcessingState] = useState("");
    const [progressMessage, setProgressMessage] = useState("");
    const [error, setError] = useState("");
    const processingLockRef = useRef(false);
    const abortControllerRef = useRef(null);

    useEffect(() => {
        return () => abortControllerRef.current?.abort();
    }, []);

    async function submit() {
        if (!file || processingLockRef.current) return;

        processingLockRef.current = true;
        setBusy(true);
        setError("");
        setProcessingState("Uploading");
        setProgressMessage("Uploading your PDF.");
        const controller = new AbortController();
        abortControllerRef.current = controller;

        const form = new FormData();
        form.append("files", file);

        if (tool === "watermark") {
            form.append("text", "CONFIDENTIAL");
        }

        if (tool === "rotate") {
            form.append("angle", "90");
        }

        try {
            const response = await fetch(`${API_URL}/api/tools/${tool}/stream`, {
                method: "POST",
                body: form,
                signal: controller.signal,
            });

            if (!response.ok) {
                const detail = await response.json().catch(() => null);
                throw new Error(detail?.error ?? "Couldn't process this PDF.");
            }

            const stream = await readProcessingStream(response, (state, message) => {
                setProcessingState(state);
                setProgressMessage(message);
            });
            const blob = new Blob(stream.outputChunks, {
                type: stream.metadata.contentType,
            });
            if (!blob.size) throw new Error("The generated file is empty.");
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = stream.metadata.filename;
            anchor.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
            setProcessingState("Completed");
            setProgressMessage("Your file is ready; the download has started.");
            setFile(null);
        } catch (caught) {
            if (controller.signal.aborted) {
                setProcessingState("Cancelled");
                setProgressMessage("Processing was cancelled.");
            } else {
                controller.abort();
                setProcessingState("Failed");
                setProgressMessage("Processing failed.");
                setError(
                    caught instanceof Error
                        ? caught.message
                        : "The request failed. Please try again."
                );
            }
        } finally {
            if (abortControllerRef.current === controller) {
                abortControllerRef.current = null;
            }
            processingLockRef.current = false;
            setBusy(false);
        }
    }

    function cancelProcessing() {
        if (!abortControllerRef.current) return;
        setProcessingState("Cancelling");
        setProgressMessage("Stopping processing and cleaning up temporary work.");
        abortControllerRef.current.abort();
    }

    function handleDrop(event) {
        event.preventDefault();
        if (busy) return;
        setProcessingState("");
        setProgressMessage("");
        const dropped = event.dataTransfer.files[0];

        if (dropped?.name.toLowerCase().endsWith(".pdf")) {
            setFile(dropped);
            setError("");
            setProcessingState("");
            setProgressMessage("");
        } else {
            setError("Choose a PDF file.");
        }
    }

    return (
        <div className="rounded-[28px] border border-white/80 bg-white p-3 shadow-[0_30px_90px_rgba(54,56,131,.16)] dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-2">
                <div>
                    <p className="text-sm font-bold text-ink dark:text-white">Quick PDF action</p>
                    <p className="mt-0.5 text-xs text-muted">Choose a file and an available tool</p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-brand dark:bg-slate-800">
                    <Upload size={17} />
                </span>
            </div>
            <label
                onDragOver={(event) => event.preventDefault()}
                onDrop={handleDrop}
                className="group flex min-h-[205px] cursor-pointer flex-col items-center justify-center rounded-[21px] border-2 border-dashed border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-cyan-50/70 px-6 text-center transition duration-200 hover:border-brand hover:from-indigo-50 hover:to-cyan-50 dark:border-slate-700 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800"
            >
                <input
                    type="file"
                    accept=".pdf,application/pdf"
                    className="sr-only"
                    disabled={busy}
                    onChange={(event) => {
                        setFile(event.target.files?.[0] ?? null);
                        setError("");
                        setProcessingState("");
                        setProgressMessage("");
                    }}
                />
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-brand shadow-md shadow-indigo-950/5 transition group-hover:-translate-y-0.5 group-hover:shadow-lg dark:bg-slate-800">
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
                    disabled={busy}
                    onChange={(event) => {
                        setTool(event.target.value);
                        setError("");
                        setProcessingState("");
                        setProgressMessage("");
                    }}
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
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
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-brand/20 transition hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {busy ? (
                        <>
                            <LoaderCircle size={16} className="animate-spin" />
                            Working
                        </>
                    ) : (
                        <>
                            {processingState === "Failed" || processingState === "Cancelled"
                                ? "Retry"
                                : "Get started"}
                            <ArrowRight size={16} />
                        </>
                    )}
                </button>
                {busy && (
                    <button
                        type="button"
                        onClick={cancelProcessing}
                        disabled={processingState === "Cancelling"}
                        className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-ink transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
                    >
                        {processingState === "Cancelling" ? "Cancelling…" : "Cancel"}
                    </button>
                )}
            </div>

            {processingState && (
                <p className="px-4 pb-3 text-sm text-muted" role="status" aria-live="polite">
                    <span className="font-bold text-ink">{processingState}: </span>
                    {progressMessage}
                </p>
            )}

            {error && (
                <p role="alert" className="px-4 pb-3 text-sm text-error">
                    {error}
                </p>
            )}

            <p className="flex items-center justify-center gap-1.5 pb-2 text-xs text-muted">
                <ShieldCheck size={14} className="text-success" />
                {"Private by design \u00B7 your files aren\u2019t publicly hosted"}
            </p>

            <div className="sr-only">
                <Link href="/tools">Explore every PDF tool</Link>
            </div>
        </div>
    );
}