# PDF Master

The application source is implemented in JavaScript and JSX. It does not require TypeScript or TypeScript configuration.

PDF Master is an independently designed PDF toolkit with a Next.js frontend and an Express API. Working tools include PDF merge, split, rotate, page removal/extraction and organization, watermarking, page numbering, repair/re-save, image and Office conversions, OCR, PowerPoint export, and permanent redaction. The interface also catalogs the requested tools and clearly identifies tools that are not enabled yet; it never reports a conversion as successful unless the API produced a file.

## Project structure

```text
PDF-MASTER/
├── backend/                 # Express REST API and PDF processing
│   ├── src/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── frontend/                # Next.js App Router UI
│   ├── app/
│   ├── components/
│   ├── lib/
│   ├── .env.example
│   └── package.json
├── docker-compose.yml       # Local MongoDB
├── render.yaml              # Render API deployment
└── README.md
```

## Requirements

- Node.js 22 or newer
- MongoDB 7+ (local or Atlas) for registration and login
- npm

## Run locally (PowerShell)

1. Copy `backend\.env.example` to `backend\.env` and set a random `JWT_SECRET` (at least 32 characters) and your MongoDB connection string.
2. Copy `frontend\.env.example` to `frontend\.env.local`.
3. Start local MongoDB (Docker Compose is included):

```powershell
cd C:\Users\Dell\PDF-MASTER
docker compose up -d mongo
```

4. In two terminals:

```powershell
cd C:\Users\Dell\PDF-MASTER\backend
npm.cmd install
npm.cmd run dev
```

```powershell
cd C:\Users\Dell\PDF-MASTER\frontend
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:3000`. The API listens on `http://localhost:4000`.

To run the backend operation smoke tests, keep the API running and execute `npm.cmd run test:smoke` from `backend`.
To run the account/database integration tests, start the API with an isolated MongoDB test database, then execute `npm.cmd run test:mongoose` from `backend` with `MONGODB_URI` and `API_URL` set. The suite creates unique test accounts and removes those accounts after the run.
The Docker image includes LibreOffice Writer, Calc, Impress, Ghostscript, QPDF, Poppler, Tesseract, Fontconfig, and required fonts. Its image build verifies utility versions and real DOCX/XLSX/PPTX-to-PDF conversions. Run the Dockerized API and its complete operation smoke suite with `cd backend && npm run test:docker-smoke`; this requires Docker and uses only generated local test documents.

## API

- `GET /api/health`
- `POST /api/auth/register`, `/login`, `/logout`
- `GET /api/auth/me`
- `POST /api/tools/:tool` (multipart fields: `files[]`, plus operation options)
- `POST /api/tools/:tool/stream` (same upload contract; emits backend processing events followed by the binary output)

PDFs are processed in memory and returned directly; originals and results are not exposed through public URLs or retained by this service. The frontend uses an abortable progress stream; the original binary endpoint remains available for compatibility. Uploads are capped at 25 MB per file and the tool endpoint is rate-limited. Split results are a ZIP archive. Page lists use 1-based page numbers and accept comma-separated values and ranges (for example `1,3-5`).

The visual organizer renders page thumbnails in the browser and submits their 1-based source-page order to `POST /api/tools/organize`. Its optional `rotations` field contains one clockwise rotation (0, 90, 180, or 270) per source page; omitting source pages deletes them. Redaction supports text terms or page areas and rebuilds pages as raster images before independently verifying that text and hidden document content were removed.

## Current scope and operational requirements

The enabled tools are real PDF operations, not mocked conversions. Processing is request-bound rather than queued; cancellation stops supported rendering, OCR, and subprocess work and cleans up temporary files. Payments, ads, and the full administration/usage dashboard are not part of this release. Those need additional services and production configuration; the site marks unavailable operations rather than fabricating output. The account API is a basic MongoDB-backed registration/login foundation, not a complete account recovery or email-verification system.

Before public deployment, configure HTTPS, a production MongoDB cluster, secure cookie settings, secrets, monitoring, and an isolated worker/storage service for large jobs. Do not deploy with the example secrets.

For Vercel, deploy the `frontend` directory and set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SITE_URL`. For Render, use the included `render.yaml` and configure the MongoDB Atlas URI and frontend origin. The public support inbox and legal drafts must also be replaced/reviewed before launch.
