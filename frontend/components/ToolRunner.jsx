"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ArrowDownToLine,
    Check,
    FilePlus2,
    LoaderCircle,
    RotateCcw,
    ShieldCheck,
    Upload,
    X,
} from "lucide-react";
import { API_URL } from "@/lib/api";

export function ToolRunner({ tool }) {
    const inputRef = useRef(null);
    const [files, setFiles] = useState([]);
    const [previewUrl, setPreviewUrl] = useState("");
    const [pages, setPages] = useState("");
    const [text, setText] = useState("");
    const [angle, setAngle] = useState("90");
    const [busy, setBusy] = useState(false);
    const [dragging, setDragging] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState(null);
    const router = useRouter();
    const [password, setPassword] = useState("");
    const [pageNumber, setPageNumber] = useState("1");

    useEffect(() => {
        if (files.length !== 1) {
            setPreviewUrl("");
            return;
        }
        const url = URL.createObjectURL(files[0]);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [files]);

    useEffect(() => {
        return () => {
            if (result) {
                URL.revokeObjectURL(result.url);
            }
        };
    }, [result]);

    function acceptFiles(incoming) {
        const chosen = Array.from(incoming);
        if (
            tool.accepts === "pdf" &&
            chosen.some((file) => !file.name.toLowerCase().endsWith(".pdf"))
        ) {
            setError("Please choose PDF files for this tool.");
            return;
        }
        if (
            tool.accepts === "image" &&
            chosen.some((file) => !/\.(jpe?g|png)$/i.test(file.name))
        ) {
            setError("Please choose JPEG or PNG images.");
            return;
        }
        const officeExtensions = {
            "word-to-pdf": /\.(docx?|odt|rtf)$/i,
            "excel-to-pdf": /\.(xlsx?|ods)$/i,
            "powerpoint-to-pdf": /\.(pptx?|odp)$/i,
        };
        if (
            officeExtensions[tool.slug] &&
            chosen.some((file) => !officeExtensions[tool.slug].test(file.name))
        ) {
            setError("Please choose a supported Office document.");
            return;
        }
        setError("");
        setFiles(
            tool.slug === "merge" || tool.slug === "jpg-to-pdf"
                ? [...files, ...chosen]
                : chosen.slice(0, 1)
        );
    }

    function reset() {
        if (result) {
            URL.revokeObjectURL(result.url);
        }
        setResult(null);
        setFiles([]);
        setError("");
        setPages("");
        setText("");
        if (inputRef.current) {
            inputRef.current.value = "";
        }
    }

    async function process() {
        if (!files.length) {
            setError("Choose a file before starting.");
            return;
        }
        setBusy(true);
        setError("");
        const body = new FormData();
        files.forEach((file) => body.append("files", file));
        if (pages) {
            body.append("pages", pages);
        }
        if (text) {
            body.append("text", text);
        }
        body.append("angle", angle);
        if (password) {
            body.append("password", password);
        }
        body.append("page", pageNumber);
         
try {
    const response = await fetch(`${API_URL}/api/tools/${tool.slug}`, {
        method: "POST",
        body,
        credentials: "include",
    });

    if (!response.ok) {
        const detail = await response.json().catch(() => null);
        throw new Error(
            detail?.error ?? "We couldn't process this file. Please try again."
        );
    }

    const disposition =
        response.headers.get("content-disposition") ?? "";

    const filenameMatch = disposition.match(
        /filename\*?=(?:UTF-8''|")?([^";]+)/i
    );

    const extensionMap = {
        "pdf-to-powerpoint": ".pptx",
        "pdf-to-excel": ".xlsx",
        "pdf-to-word": ".docx",
        "word-to-pdf": ".pdf",
        "excel-to-pdf": ".pdf",
        "powerpoint-to-pdf": ".pdf",
        "pdf-to-jpg": ".zip",
        "pdf-to-text": ".txt",
        "jpg-to-pdf": ".pdf",
    };

    let name = filenameMatch
        ? decodeURIComponent(filenameMatch[1].replace(/"$/, "").trim())
        : `${tool.slug}-result${extensionMap[tool.slug] || ".pdf"}`;

    const expectedExtension = extensionMap[tool.slug];

    if (
        expectedExtension &&
        !name.toLowerCase().endsWith(expectedExtension)
    ) {
        name = name.replace(/\.[^.]+$/, "") + expectedExtension;
    }

    const blob = await response.blob();

    if (!blob.size) {
        throw new Error("The generated file is empty.");
    }

    const url = URL.createObjectURL(blob);
    setResult({ url, name });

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

    const needsPages = ["split", "extract-pages", "delete-pages", "rotate", "organize"].includes(tool.slug);
    const needsText = ["watermark", "edit", "sign"].includes(tool.slug);
    const needsPassword = ["protect", "unlock"].includes(tool.slug);
    const isImage = tool.accepts === "image";

    if (!tool.enabled) {
        return (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-card dark:border-slate-800 dark:bg-slate-900 md:p-12">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800">
                    <ShieldCheck />
                </div>
                <h2 className="mt-5 text-xl font-extrabold text-ink dark:text-white">
                    {"This tool isn\u2019t available yet"}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted dark:text-slate-400">
                    {
                        "We\u2019re building this feature. We won\u2019t upload or convert your files until the tool is ready."
                    }
                </p>
                <button
                    type="button"
                    onClick={() => router.push("/tools")}
                    className="mt-6 rounded-full bg-brand px-5 py-3 text-sm font-bold text-white"
                >
                    Browse available tools
                </button>
            </div>
        );
    }

    if (result) {
        return (
            <div className="rounded-3xl border border-emerald-100 bg-white p-8 text-center shadow-card dark:border-emerald-900 dark:bg-slate-900">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950">
                    <Check />
                </div>
                <h2 className="mt-5 text-xl font-extrabold text-ink dark:text-white">
                    Your file is ready
                </h2>
                <p className="mt-2 text-sm text-muted dark:text-slate-400">
                    {result.name}
                </p>
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                    <a
                        href={result.url}
                        download={result.name}
                        className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-bold text-white hover:bg-brand-dark"
                    >
                        <ArrowDownToLine size={17} />
                        Download file
                    </a>
                    <button
                        type="button"
                        onClick={reset}
                        className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-3 text-sm font-bold text-ink hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
                    >
                        <RotateCcw size={16} />
                        Process another
                    </button>
                </div>
                <p className="mt-6 text-xs text-muted dark:text-slate-500">
                    Your file was processed in this session and is not stored for public access.
                </p>
            </div>
        );
    }

    return (
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <input
                ref={inputRef}
                type="file"
                className="hidden"
                multiple={tool.slug === "merge" || isImage}
                accept={tool.slug === "word-to-pdf" ? ".doc,.docx,.odt,.rtf" : tool.slug === "excel-to-pdf" ? ".xls,.xlsx,.ods" : tool.slug === "powerpoint-to-pdf" ? ".ppt,.pptx,.odp" : tool.accepts === "image" ? ".jpg,.jpeg,.png" : ".pdf,application/pdf"}
                onChange={(event) => event.target.files && acceptFiles(event.target.files)}
            />

            {!files.length ? (
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    onDragOver={(event) => {
                        event.preventDefault();
                        setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(event) => {
                        event.preventDefault();
                        setDragging(false);
                        acceptFiles(event.dataTransfer.files);
                    }}
                    className={`flex min-h-[245px] w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 text-center transition ${dragging
                        ? "border-brand bg-violet-50 dark:bg-violet-950/30"
                        : "border-slate-200 bg-slate-50/70 hover:border-violet-300 dark:border-slate-700 dark:bg-slate-950"
                        }`}
                >
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-brand shadow-sm dark:bg-slate-800">
                        <Upload size={23} />
                    </span>
                    <span className="mt-4 text-base font-bold text-ink dark:text-white">
                        Drop {isImage ? "images" : "PDF"} here to get started
                    </span>
                    <span className="mt-1 text-sm text-muted dark:text-slate-400">
                        or browse files from your device
                    </span>
                    <span className="mt-4 rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-white">
                        Choose {tool.slug === "merge" ? "PDFs" : "file"}
                    </span>
                    <span className="mt-4 text-xs text-muted dark:text-slate-500">
                        {isImage
                            ? "JPEG or PNG · up to 25 MB per image"
                            : "PDF · up to 25 MB"}
                    </span>
                </button>
            ) : (
                <div>
                    <div className="mb-5 flex items-center justify-between gap-3">
                        <div>
                            <p className="font-bold text-ink dark:text-white">
                                {files.length} {files.length === 1 ? "file" : "files"} selected
                            </p>
                            <p className="text-xs text-muted dark:text-slate-400">
                                Add or remove files before processing.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => inputRef.current?.click()}
                            className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-ink dark:border-slate-700 dark:text-white"
                        >
                            <FilePlus2 size={15} />
                            Add files
                        </button>
                    </div>

                    <ul className="max-h-52 divide-y divide-slate-100 overflow-auto rounded-xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                        {files.map((file, index) => (
                            <li
                                key={`${file.name}-${index}`}
                                className="flex items-center justify-between gap-3 px-4 py-3"
                            >
                                <span className="min-w-0 truncate text-sm font-medium text-ink dark:text-slate-200">
                                    {file.name}
                                    <span className="ml-2 text-xs text-muted">
                                        {(file.size / (1024 * 1024)).toFixed(2)} MB
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    aria-label={`Remove ${file.name}`}
                                    onClick={() =>
                                        setFiles(
                                            files.filter((_, itemIndex) => itemIndex !== index)
                                        )
                                    }
                                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-500"
                                >
                                    <X size={17} />
                                </button>
                            </li>
                        ))}
                    </ul>

                    {previewUrl && (
                        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                            {tool.accepts === "pdf" ? (
                                <iframe
                                    title={`Preview of ${files[0].name}`}
                                    src={previewUrl}
                                    className="h-64 w-full bg-slate-100 dark:bg-slate-950"
                                />
                            ) : (
                                <img
                                    src={previewUrl}
                                    alt={`Preview of ${files[0].name}`}
                                    className="mx-auto max-h-64 max-w-full object-contain p-3"
                                />
                            )}
                        </div>
                    )}
                </div>
            )}

            {files.length > 0 && (
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {needsPages && (
                        <label className="text-sm font-semibold text-ink dark:text-slate-200">
                            Pages{" "}
                            <span className="font-normal text-muted">
                                (for example 1,3-5)
                            </span>
                            <input
                                value={pages}
                                onChange={(event) => setPages(event.target.value)}
                                placeholder={
                                    tool.slug === "rotate"
                                        ? "Leave blank for all pages"
                                        : "1,3-5"
                                }
                                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-950"
                            />
                        </label>
                    )}

                    {tool.slug === "rotate" && (
                        <label className="text-sm font-semibold text-ink dark:text-slate-200">
                            Rotation
                            <select
                                value={angle}
                                onChange={(event) => setAngle(event.target.value)}
                                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-950"
                            >
                                <option value="90">{"90\u00B0 clockwise"}</option>
                                <option value="180">{"180\u00B0"}</option>
                                <option value="270">{"270\u00B0 clockwise"}</option>
                            </select>
                        </label>
                    )}

                    {needsText && (
                        <label className="text-sm font-semibold text-ink dark:text-slate-200">
                            Watermark text
                            <input
                                value={text}
                                onChange={(event) => setText(event.target.value)}
                                maxLength={100}
                                placeholder="CONFIDENTIAL"
                                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-950"
                            />
                        </label>
                    )}

                    {needsPassword && (
                        <label className="text-sm font-semibold">
                            {tool.slug === "protect" ? "New PDF password" : "Existing PDF password"}
                            <input
                                type="password"
                                value={password}
                                onChange={(event) => setPassword(event.target.value)}
                                maxLength={128}
                                placeholder="Enter password"
                                className="mt-2 w-full rounded-xl border px-4 py-3"
                            />
                        </label>
                    )}

                    {["edit", "sign"].includes(tool.slug) && (
                        <label className="text-sm font-semibold">
                            Page number
                            <input
                                type="number"
                                min="1"
                                value={pageNumber}
                                onChange={(event) => setPageNumber(event.target.value)}
                                className="mt-2 w-full rounded-xl border px-4 py-3"
                            />
                        </label>
                    )}
                </div>
            )}

            {error && (
                <p
                    role="alert"
                    className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                >
                    {error}
                </p>
            )}

            <div className="mt-6 flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center dark:border-slate-800">
                <p className="flex items-center gap-2 text-xs text-muted dark:text-slate-400">
                    <ShieldCheck size={15} className="text-emerald-500" />
                    Files are processed privately and not publicly hosted.
                </p>

                <button
                    type="button"
                    disabled={!files.length || busy}
                    onClick={process}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-brand px-7 py-3 text-sm font-bold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                    {busy ? (
                        <>
                            <LoaderCircle size={17} className="animate-spin" />
                            {"Processing\u2026"}
                        </>
                    ) : (
                        "Process file"
                    )}
                </button>
            </div>
        </div>
    );
}
