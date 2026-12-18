import { Combine, Scissors, Minimize2, FileText, FileSpreadsheet, Presentation, Image, RotateCw, LayoutGrid, Trash2, Copy, Stamp, ListOrdered, LockKeyhole, UnlockKeyhole, ScanText, FileSearch, Pencil, PenLine, Wrench, FileImage, ShieldCheck } from "lucide-react";
export const tools = [
    { slug: "merge", name: "Merge PDF", description: "Combine PDFs in the order you choose.", icon: Combine, category: "Organize", enabled: true, accepts: "pdf" },
    { slug: "split", name: "Split PDF", description: "Save selected pages as separate files.", icon: Scissors, category: "Organize", enabled: true, accepts: "pdf" },
    { slug: "compress", name: "Compress PDF", description: "Reduce file size while keeping documents readable.", icon: Minimize2, category: "Optimize", enabled: true, accepts: "pdf" },
    { slug: "pdf-to-word", name: "PDF to Word", description: "Turn a PDF into an editable Word document.", icon: FileText, category: "Convert", enabled: true, accepts: "pdf" },
    { slug: "word-to-pdf", name: "Word to PDF", description: "Convert Word documents into PDFs.", icon: FileText, category: "Convert", enabled: true, accepts: "office" },
    { slug: "pdf-to-excel", name: "PDF to Excel", description: "Extract PDF tables into a spreadsheet.", icon: FileSpreadsheet, category: "Convert", enabled: true, accepts: "pdf" },
    { slug: "excel-to-pdf", name: "Excel to PDF", description: "Convert spreadsheets into PDFs.", icon: FileSpreadsheet, category: "Convert", enabled: true, accepts: "office" },
    { slug: "pdf-to-powerpoint", name: "PDF to PowerPoint", description: "Convert PDF pages into a presentation.", icon: Presentation, category: "Convert", enabled: true, accepts: "pdf" },
    { slug: "powerpoint-to-pdf", name: "PowerPoint to PDF", description: "Convert presentations into PDFs.", icon: Presentation, category: "Convert", enabled: true, accepts: "office" },
    { slug: "jpg-to-pdf", name: "JPG to PDF", description: "Create a PDF from JPEG or PNG images.", icon: Image, category: "Convert", enabled: true, accepts: "image" },
    { slug: "pdf-to-jpg", name: "PDF to JPG", description: "Export each PDF page as an image.", icon: FileImage, category: "Convert", enabled: true, accepts: "pdf" },
    { slug: "rotate", name: "Rotate PDF", description: "Rotate all pages or selected pages.", icon: RotateCw, category: "Edit", enabled: true, accepts: "pdf" },
    { slug: "organize", name: "Organize PDF", description: "Reorder pages with a visual page organizer.", icon: LayoutGrid, category: "Edit", enabled: true, accepts: "pdf" },
    { slug: "delete-pages", name: "Delete PDF pages", description: "Remove pages you no longer need.", icon: Trash2, category: "Edit", enabled: true, accepts: "pdf" },
    { slug: "extract-pages", name: "Extract PDF pages", description: "Create a new PDF from selected pages.", icon: Copy, category: "Edit", enabled: true, accepts: "pdf" },
    { slug: "watermark", name: "Add watermark", description: "Place a text watermark on every page.", icon: Stamp, category: "Edit", enabled: true, accepts: "pdf" },
    { slug: "page-numbers", name: "Add page numbers", description: "Number pages in your PDF.", icon: ListOrdered, category: "Edit", enabled: true, accepts: "pdf" },
    { slug: "protect", name: "Protect PDF", description: "Encrypt a PDF with a password.", icon: LockKeyhole, category: "Security", enabled: true, accepts: "pdf" },
    { slug: "unlock", name: "Unlock PDF", description: "Unlock a document you are authorized to access.", icon: UnlockKeyhole, category: "Security", enabled: true, accepts: "pdf" },
    { slug: "redact", name: "Redact PDF", description: "Permanently remove sensitive content from a PDF.", icon: ShieldCheck, category: "Security", enabled: true, accepts: "pdf" },
    { slug: "ocr", name: "PDF OCR", description: "Make scanned pages searchable with OCR.", icon: ScanText, category: "Convert", enabled: true, accepts: "pdf" },
    { slug: "pdf-to-text", name: "PDF to Text", description: "Extract text from a PDF document.", icon: FileSearch, category: "Convert", enabled: true, accepts: "pdf" },
    { slug: "edit", name: "Edit PDF", description: "Add text and annotations to your document.", icon: Pencil, category: "Edit", enabled: true, accepts: "pdf" },
    { slug: "sign", name: "Sign PDF", description: "Add your signature to a PDF.", icon: PenLine, category: "Edit", enabled: true, accepts: "pdf" },
    { slug: "repair", name: "Repair PDF", description: "Re-save a readable PDF to refresh its structure.", icon: Wrench, category: "Optimize", enabled: true, accepts: "pdf" },
];
export function getTool(slug) {
    return tools.find((tool) => tool.slug === slug);
}
