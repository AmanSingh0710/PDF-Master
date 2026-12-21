
FROM node:22-bookworm-slim

ENV NODE_ENV=production
ENV PORT=10000
ENV WORKERS=1
ENV HOME=/tmp
ENV TMPDIR=/tmp
ENV SOFFICE_PATH=/usr/bin/soffice

# PDF and Office conversion engines
RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    qpdf \
    ghostscript \
    tesseract-ocr \
    tesseract-ocr-eng \
    tesseract-ocr-hin \
    fonts-liberation \
    fonts-dejavu-core \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Verify LibreOffice installation
RUN test -x /usr/bin/soffice \
    && /usr/bin/soffice --version \
    && command -v qpdf \
    && command -v gs \
    && command -v tesseract

# Verify LibreOffice installation
RUN command -v soffice \
    && soffice --version \
    && command -v qpdf \
    && command -v gs \
    && command -v tesseract

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev

COPY . .

RUN mkdir -p /tmp/pdfmaster-work \
    && chown -R node:node /app /tmp/pdfmaster-work

USER node

EXPOSE 10000

CMD ["node", "src/server.js"]
