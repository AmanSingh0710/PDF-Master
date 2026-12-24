"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ArrowDownToLine,
    ArrowDown,
    ArrowUp,
    Check,
    FilePlus2,
    GripVertical,
    LoaderCircle,
    RotateCcw,
    RotateCw,
    ShieldCheck,
    Trash2,
    Upload,
    X,
} from "lucide-react";
import { API_URL } from "@/lib/api";
import { readProcessingStream } from "@/lib/processingStream.mjs";

export function ToolRunner({ tool }) {
    const inputRef = useRef(null);
    const [files, setFiles] = useState([]);
    const [previewUrl, setPreviewUrl] = useState("");
    const [pages, setPages] = useState("");
    const [text, setText] = useState("");
    const [angle, setAngle] = useState("90");
    const [conversionMode, setConversionMode] = useState("exact");
    const [redactionMode, setRedactionMode] = useState("text");
    const [redactionTerms, setRedactionTerms] = useState("");
    const [redactionAreas, setRedactionAreas] = useState("");
    const [organizerPages, setOrganizerPages] = useState([]);
    const [organizerSourcePageCount, setOrganizerSourcePageCount] = useState(0);
    const [organizerLoading, setOrganizerLoading] = useState(false);
    const [organizerDocumentVersion, setOrganizerDocumentVersion] = useState(0);
    const [busy, setBusy] = useState(false);
    const [processingState, setProcessingState] = useState("");
    const [progressMessage, setProgressMessage] = useState("");
    const [dragging, setDragging] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState(null);
    const router = useRouter();
    const [password, setPassword] = useState("");
    const [pageNumber, setPageNumber] = useState("1");
    const organizerPdfRef = useRef(null);
    const draggedPageIndexRef = useRef(null);
    const processingLockRef = useRef(false);
    const abortControllerRef = useRef(null);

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
        if (tool.slug !== "organize" || files.length !== 1) {
            organizerPdfRef.current = null;
            setOrganizerPages([]);
            setOrganizerSourcePageCount(0);
            setOrganizerLoading(false);
            return;
        }

        let cancelled = false;
        let loadingTask;
        async function loadPdf() {
            setOrganizerLoading(true);
            setError("");
            setOrganizerPages([]);
            setOrganizerSourcePageCount(0);
            try {
                const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
                pdfjs.GlobalWorkerOptions.workerSrc = new URL(
                    "pdfjs-dist/legacy/build/pdf.worker.mjs",
                    import.meta.url
                ).toString();
                loadingTask = pdfjs.getDocument({
                    data: new Uint8Array(await files[0].arrayBuffer()),
                    isEvalSupported: false,
                });
                const document = await loadingTask.promise;
                if (cancelled) return;
                if (document.numPages > 100) {
                    await loadingTask.destroy();
                    loadingTask = null;
                    throw new Error("The visual organizer supports PDFs up to 100 pages.");
                }
                organizerPdfRef.current = document;
                setOrganizerSourcePageCount(document.numPages);
                setOrganizerPages(
                    Array.from({ length: document.numPages }, (_, index) => ({
                        sourcePage: index + 1,
                        rotation: 0,
                        thumbnail: "",
                    }))
                );
                setOrganizerDocumentVersion((version) => version + 1);
            } catch (caught) {
                if (!cancelled) {
                    setOrganizerPages([]);
                    setError(
                        caught instanceof Error
                            ? caught.message
                            : "The PDF page previews could not be loaded."
                    );
                }
            } finally {
                if (!cancelled) setOrganizerLoading(false);
            }
        }
        loadPdf();

        return () => {
            cancelled = true;
            organizerPdfRef.current = null;
            loadingTask?.destroy().catch((cleanupError) => {
                console.error("PDF thumbnail document cleanup failed:", cleanupError);
            });
        };
    }, [files, tool.slug]);

    useEffect(() => {
        if (tool.slug !== "organize" || !organizerPages.length) return;
        const document = organizerPdfRef.current;
        if (!document) return;
        const pagesToRender = organizerPages.filter((page) => !page.thumbnail);
        if (!pagesToRender.length) return;

        let cancelled = false;
        async function renderThumbnails() {
            const thumbnails = new Map();
            for (const pageInfo of pagesToRender) {
                if (cancelled) return;
                const page = await document.getPage(pageInfo.sourcePage);
                const unscaled = page.getViewport({ scale: 1 });
                const scale = Math.min(0.35, 160 / unscaled.width);
                const viewport = page.getViewport({
                    scale,
                    rotation: page.rotate,
                });
                const canvas = window.document.createElement("canvas");
                canvas.width = Math.ceil(viewport.width);
                canvas.height = Math.ceil(viewport.height);
                const context = canvas.getContext("2d", { alpha: false });
                if (!context) throw new Error("A page thumbnail canvas could not be created.");
                try {
                    await page.render({ canvasContext: context, viewport }).promise;
                    thumbnails.set(
                        pageInfo.sourcePage,
                        canvas.toDataURL("image/jpeg", 0.68)
                    );
                } finally {
                    canvas.width = 0;
                    canvas.height = 0;
                    page.cleanup();
                }
            }
            if (!cancelled) {
                setOrganizerPages((current) =>
                    current.map((page) => ({
                        ...page,
                        thumbnail: thumbnails.get(page.sourcePage) ?? page.thumbnail,
                    }))
                );
            }
        }
        renderThumbnails().catch((caught) => {
            if (!cancelled) {
                setError(
                    caught instanceof Error
                        ? caught.message
                        : "One or more page thumbnails could not be rendered."
                );
            }
        });

        return () => {
            cancelled = true;
        };
    }, [organizerDocumentVersion, organizerPages.length, tool.slug]);

    useEffect(() => {
        return () => {
            if (result) {
                URL.revokeObjectURL(result.url);
            }
        };
    }, [result]);

    useEffect(() => {
        return () => abortControllerRef.current?.abort();
    }, []);

    function acceptFiles(incoming) {
        const chosen = Array.from(incoming);
        if (chosen.some((file) => file.size > 25 * 1024 * 1024)) {
            setError("Each file must be 25 MB or smaller.");
            return;
        }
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
        const selectedFiles =
            tool.slug === "merge" || tool.slug === "jpg-to-pdf"
                ? [...files, ...chosen]
                : chosen.slice(0, 1);
        if (selectedFiles.length > 10) {
            setError("Choose no more than 10 files for one operation.");
            return;
        }
        if (selectedFiles.reduce((total, file) => total + file.size, 0) > 250 * 1024 * 1024) {
            setError("The combined file size must be 250 MB or smaller.");
            return;
        }
        setError("");
        setProcessingState("");
        setProgressMessage("");
        setFiles(selectedFiles);
    }

    function moveOrganizerPage(fromIndex, toIndex) {
        setOrganizerPages((current) => {
            if (
                fromIndex < 0 ||
                fromIndex >= current.length ||
                toIndex < 0 ||
                toIndex >= current.length ||
                fromIndex === toIndex
            ) {
                return current;
            }
            const reordered = [...current];
            const [moved] = reordered.splice(fromIndex, 1);
            reordered.splice(toIndex, 0, moved);
            return reordered;
        });
    }

    function reset() {
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        processingLockRef.current = false;
        if (result) {
            URL.revokeObjectURL(result.url);
        }
        setResult(null);
        setProcessingState("");
        setProgressMessage("");
        setFiles([]);
        setError("");
        setPages("");
        setText("");
        setRedactionMode("text");
        setRedactionTerms("");
        setRedactionAreas("");
        setOrganizerPages([]);
        setOrganizerSourcePageCount(0);
        if (inputRef.current) {
            inputRef.current.value = "";
        }
    }

    function cancelProcessing() {
        if (!abortControllerRef.current) return;
        setProcessingState("Cancelling");
        setProgressMessage("Stopping the operation and cleaning up temporary work.");
        abortControllerRef.current.abort();
    }

    async function process() {
        if (processingLockRef.current) return;
        if (!files.length) {
            setError("Choose a file before starting.");
            return;
        }
        if (tool.slug === "organize" && !organizerPages.length) {
            setError("Keep at least one page in the organizer before processing.");
            return;
        }
        processingLockRef.current = true;
        setBusy(true);
        setError("");
        setProcessingState("Uploading");
        setProgressMessage(
            files.length === 1
                ? "Uploading your file."
                : `Uploading ${files.length} files.`
        );
        const controller = new AbortController();
        abortControllerRef.current = controller;
        const body = new FormData();
        files.forEach((file) => body.append("files", file));
        if (pages && tool.slug !== "organize") {
            body.append("pages", pages);
        }
        if (tool.slug === "organize") {
            body.append(
                "pages",
                organizerPages.map((page) => page.sourcePage).join(",")
            );
            const rotations = Array(organizerSourcePageCount).fill(0);
            organizerPages.forEach((page) => {
                rotations[page.sourcePage - 1] = page.rotation;
            });
            body.append("rotations", rotations.join(","));
        }
        if (text) {
            body.append("text", text);
        }
        body.append("angle", angle);
        if (tool.slug === "pdf-to-powerpoint") {
            body.append("mode", conversionMode);
        }
        if (tool.slug === "redact") {
            body.append("redactionMode", redactionMode);
            body.append("terms", redactionTerms);
            body.append("areas", redactionAreas);
        }
        if (password) {
            body.append("password", password);
        }
        body.append("page", pageNumber);
        try {
            const response = await fetch(
                `${API_URL}/api/tools/${tool.slug}/stream`,
                {
                    method: "POST",
                    body,
                    credentials: "include",
                    signal: controller.signal,
                }
            );
            if (!response.ok) {
                const detail = await response.json().catch(() => null);
                throw new Error(
                    detail?.error ?? "We couldn't process this file. Please try again."
                );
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
            setResult({
                url,
                name: stream.metadata.filename,
                warnings: stream.metadata.warnings ?? [],
            });
            setProcessingState("Completed");
            setProgressMessage("Your file is ready to download.");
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

    const needsPages = ["split", "extract-pages", "delete-pages", "rotate"].includes(tool.slug);
    const needsText = ["watermark", "edit", "sign"].includes(tool.slug);
    const needsPassword = ["protect", "unlock"].includes(tool.slug);
    const isImage = tool.accepts === "image";

    if (!tool.enabled) {
        return (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-card dark:border-slate-800 dark:bg-slate-900 md:p-12">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-cyan-50 text-brand dark:from-slate-800 dark:to-slate-800">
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
                    className="mt-6 rounded-xl bg-gradient-to-r from-brand to-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-brand/20 transition hover:-translate-y-0.5"
                >
                    Browse available tools
                </button>
            </div>
        );
    }

    if (result) {
        return (
            <div className="rounded-3xl border border-green-100 bg-white p-8 text-center shadow-card dark:border-green-900 dark:bg-slate-900">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-50 text-success dark:bg-green-950">
                    <Check />
                </div>
                <h2 className="mt-5 text-xl font-extrabold text-ink dark:text-white">
                    Your file is ready
                </h2>
                <p className="mt-2 text-sm text-muted dark:text-slate-400">
                    {result.name}
                </p>
                {result.warnings?.length > 0 && (
                    <ul className="mx-auto mt-4 max-w-2xl space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-left text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                        {result.warnings.map((warning) => (
                            <li key={warning}>{warning}</li>
                        ))}
                    </ul>
                )}
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                    <a
                        href={result.url}
                        download={result.name}
                        onClick={(event) => {
                            if (result.url) return;
                            event.preventDefault();
                            setResult(null);
                            setProcessingState("Failed");
                            setProgressMessage("The local download is no longer available.");
                            setError("The download expired. Process the file again to create a fresh result.");
                        }}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-brand/20 transition hover:-translate-y-0.5 hover:shadow-lg"
                    >
                        <ArrowDownToLine size={17} />
                        Download file
                    </a>
                    <button
                        type="button"
                        onClick={reset}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-ink transition hover:border-brand/30 hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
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
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card sm:p-8 dark:border-slate-800 dark:bg-slate-900">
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
                        ? "border-brand bg-indigo-50 dark:bg-indigo-950/30"
                        : "border-slate-200 bg-gradient-to-br from-slate-50 to-indigo-50/60 hover:border-brand/50 dark:border-slate-700 dark:from-slate-950 dark:to-slate-900"
                        }`}
                >
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-brand shadow-md shadow-indigo-950/5 dark:bg-slate-800">
                        <Upload size={23} />
                    </span>
                    <span className="mt-4 text-base font-bold text-ink dark:text-white">
                        Drop {isImage ? "images" : "PDF"} here to get started
                    </span>
                    <span className="mt-1 text-sm text-muted dark:text-slate-400">
                        or browse files from your device
                    </span>
                    <span className="mt-4 rounded-xl bg-gradient-to-r from-brand to-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand/20">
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
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-ink transition hover:border-brand/30 hover:bg-indigo-50/60 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
                        >
                            <FilePlus2 size={15} />
                            Add files
                        </button>
                    </div>

                    <ul className="max-h-52 divide-y divide-slate-100 overflow-auto rounded-2xl border border-slate-200/80 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
                        {files.map((file, index) => (
                            <li
                                key={`${file.name}-${index}`}
                                className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-900"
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
                                    className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-error dark:hover:bg-slate-800"
                                >
                                    <X size={17} />
                                </button>
                            </li>
                        ))}
                    </ul>

                    {previewUrl && tool.slug !== "organize" && (
                        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 shadow-sm dark:border-slate-700">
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

                    {tool.slug === "organize" && (
                        <section
                            aria-label="Visual PDF page organizer"
                            className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-700 dark:bg-slate-950/50"
                        >
                            <div className="mb-4">
                                <h3 className="font-bold text-ink dark:text-white">
                                    Page order ({organizerPages.length} of {organizerSourcePageCount})
                                </h3>
                                <p className="mt-1 text-xs text-muted dark:text-slate-400">
                                    Drag pages to reorder. Use the controls to move, rotate, or remove a page.
                                </p>
                            </div>
                            {organizerLoading ? (
                                <p className="flex items-center gap-2 text-sm text-muted" role="status">
                                    <LoaderCircle size={16} className="animate-spin" />
                                    Loading PDF pages…
                                </p>
                            ) : organizerPages.length > 0 ? (
                                <ul className="grid gap-3 sm:grid-cols-2">
                                    {organizerPages.map((page, index) => (
                                        <li
                                            key={page.sourcePage}
                                            draggable
                                            onDragStart={(event) => {
                                                draggedPageIndexRef.current = index;
                                                event.dataTransfer.effectAllowed = "move";
                                                event.dataTransfer.setData("text/plain", String(index));
                                            }}
                                            onDragOver={(event) => event.preventDefault()}
                                            onDrop={(event) => {
                                                event.preventDefault();
                                                const transferredIndex =
                                                    event.dataTransfer.getData("text/plain");
                                                const fromIndex = transferredIndex
                                                    ? Number(transferredIndex)
                                                    : draggedPageIndexRef.current;
                                                if (Number.isInteger(fromIndex)) {
                                                    moveOrganizerPage(fromIndex, index);
                                                }
                                                draggedPageIndexRef.current = null;
                                            }}
                                            onDragEnd={() => {
                                                draggedPageIndexRef.current = null;
                                            }}
                                            className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900"
                                        >
                                            <GripVertical
                                                size={18}
                                                aria-hidden="true"
                                                className="shrink-0 cursor-grab text-slate-400"
                                            />
                                            <div className="flex h-28 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                                                {page.thumbnail ? (
                                                    <img
                                                        src={page.thumbnail}
                                                        alt={`Preview of PDF page ${page.sourcePage}`}
                                                        className="max-h-full max-w-full object-contain"
                                                        style={{
                                                            transform: `rotate(${page.rotation}deg) scale(${page.rotation % 180 ? 0.72 : 1})`,
                                                        }}
                                                    />
                                                ) : (
                                                    <LoaderCircle
                                                        size={18}
                                                        className="animate-spin text-slate-400"
                                                        aria-label="Rendering page preview"
                                                    />
                                                )}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-bold text-ink dark:text-white">
                                                    Page {page.sourcePage}
                                                </p>
                                                <p className="text-xs text-muted dark:text-slate-400">
                                                    Position {index + 1}
                                                </p>
                                                <div className="mt-2 flex flex-wrap gap-1">
                                                    <button
                                                        type="button"
                                                        aria-label={`Move page ${page.sourcePage} up`}
                                                        title="Move up"
                                                        disabled={index === 0}
                                                        onClick={() => moveOrganizerPage(index, index - 1)}
                                                        className="rounded-md border border-slate-200 p-1.5 text-ink disabled:opacity-40 dark:border-slate-700 dark:text-white"
                                                    >
                                                        <ArrowUp size={15} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label={`Move page ${page.sourcePage} down`}
                                                        title="Move down"
                                                        disabled={index === organizerPages.length - 1}
                                                        onClick={() => moveOrganizerPage(index, index + 1)}
                                                        className="rounded-md border border-slate-200 p-1.5 text-ink disabled:opacity-40 dark:border-slate-700 dark:text-white"
                                                    >
                                                        <ArrowDown size={15} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label={`Rotate page ${page.sourcePage} clockwise`}
                                                        title="Rotate clockwise"
                                                        onClick={() =>
                                                            setOrganizerPages((current) =>
                                                                current.map((item) =>
                                                                    item.sourcePage === page.sourcePage
                                                                        ? {
                                                                              ...item,
                                                                              rotation: (item.rotation + 90) % 360,
                                                                          }
                                                                        : item
                                                                )
                                                            )
                                                        }
                                                        className="rounded-md border border-slate-200 p-1.5 text-ink dark:border-slate-700 dark:text-white"
                                                    >
                                                        <RotateCw size={15} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label={`Remove page ${page.sourcePage}`}
                                                        title="Remove page"
                                                        disabled={organizerPages.length === 1}
                                                        onClick={() =>
                                                            setOrganizerPages((current) =>
                                                                current.filter(
                                                                    (item) => item.sourcePage !== page.sourcePage
                                                                )
                                                            )
                                                        }
                                                        className="rounded-md border border-slate-200 p-1.5 text-error disabled:opacity-40 dark:border-slate-700"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                !error && (
                                    <p className="text-sm text-muted dark:text-slate-400">
                                        No pages are available to organize.
                                    </p>
                                )
                            )}
                        </section>
                    )}
                </div>
            )}

            {files.length > 0 && (
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {tool.slug === "pdf-to-powerpoint" && (
                        <label className="text-sm font-semibold text-ink dark:text-slate-200">
                            Conversion mode
                            <select
                                value={conversionMode}
                                onChange={(event) => setConversionMode(event.target.value)}
                                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-950"
                            >
                                <option value="exact">Exact Page Mode</option>
                                <option value="editable">Editable Mode</option>
                            </select>
                            <span className="mt-2 block text-xs font-normal text-muted dark:text-slate-400">
                                {conversionMode === "exact"
                                    ? "Preserves each page visually. Pages of different sizes share one canvas, so blank margins may appear."
                                    : "Converts supported text and images into editable elements. Unsupported graphics may remain in a raster reference layer; review any warnings."}
                            </span>
                        </label>
                    )}
                    {tool.slug === "redact" && (
                        <>
                            <label className="text-sm font-semibold text-ink dark:text-slate-200">
                                Redaction method
                                <select
                                    value={redactionMode}
                                    onChange={(event) => setRedactionMode(event.target.value)}
                                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-950"
                                >
                                    <option value="text">Find and redact text</option>
                                    <option value="area">Redact page areas</option>
                                </select>
                            </label>
                            {redactionMode === "text" ? (
                                <label className="text-sm font-semibold text-ink dark:text-slate-200">
                                    Text to remove
                                    <textarea
                                        value={redactionTerms}
                                        onChange={(event) => setRedactionTerms(event.target.value)}
                                        maxLength={10000}
                                        rows={4}
                                        placeholder={"One phrase per line"}
                                        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-950"
                                    />
                                </label>
                            ) : (
                                <label className="text-sm font-semibold text-ink dark:text-slate-200">
                                    Areas to redact
                                    <textarea
                                        value={redactionAreas}
                                        onChange={(event) => setRedactionAreas(event.target.value)}
                                        maxLength={12000}
                                        rows={4}
                                        placeholder="1,72,180,220,48"
                                        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-950"
                                    />
                                    <span className="mt-2 block text-xs font-normal text-muted dark:text-slate-400">
                                        One area per line. Coordinates are PDF points from the displayed page’s top-left; each redaction is expanded slightly for safety.
                                    </span>
                                </label>
                            )}
                            <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 sm:col-span-2">
                                Redaction rebuilds every page as a raster image, removes searchable text, metadata and embedded files, and verifies the returned PDF. Text-only redaction requires selectable PDF text; use area redaction for scanned pages.
                            </p>
                        </>
                    )}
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

            {processingState && !result && (
                <div
                    className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-950"
                    role="status"
                    aria-live="polite"
                >
                    <div className="flex min-w-0 items-center gap-3">
                        {busy && (
                            <LoaderCircle
                                size={17}
                                className="shrink-0 animate-spin text-brand"
                                aria-hidden="true"
                            />
                        )}
                        <div>
                            <p className="text-sm font-bold text-ink dark:text-white">
                                {processingState}
                            </p>
                            <p className="text-xs text-muted dark:text-slate-400">
                                {progressMessage}
                            </p>
                        </div>
                    </div>
                    {busy && (
                        <button
                            type="button"
                            onClick={cancelProcessing}
                            disabled={processingState === "Cancelling"}
                            className="rounded-full border border-slate-300 px-4 py-2 text-xs font-bold text-ink disabled:opacity-50 dark:border-slate-600 dark:text-white"
                        >
                            {processingState === "Cancelling" ? "Cancelling…" : "Cancel"}
                        </button>
                    )}
                </div>
            )}

            {error && (
                <p
                    role="alert"
                    className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-error dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                >
                    {error}
                </p>
            )}

            <div className="mt-6 flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center dark:border-slate-800">
                <p className="flex items-center gap-2 text-xs text-muted dark:text-slate-400">
                    <ShieldCheck size={15} className="text-success" />
                    Files are processed privately and not publicly hosted.
                </p>

                <button
                    type="button"
                    disabled={
                        !files.length ||
                        busy ||
                        (tool.slug === "organize" &&
                            (organizerLoading || organizerPages.length === 0))
                    }
                    onClick={process}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-indigo-600 px-7 py-3 text-sm font-bold text-white shadow-md shadow-brand/20 transition hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                    {busy ? (
                        <>
                            <LoaderCircle size={17} className="animate-spin" />
                            {"Processing\u2026"}
                        </>
                    ) : (
                        processingState === "Failed" || processingState === "Cancelled"
                            ? "Retry"
                            : "Process file"
                    )}
                </button>
            </div>
        </div>
    );
}
