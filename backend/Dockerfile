
FROM node:22-bookworm-slim

ENV NODE_ENV=production
ENV PORT=10000
ENV WORKERS=1
ENV HOME=/tmp
ENV TMPDIR=/tmp
ENV SOFFICE_PATH=/usr/bin/soffice
ENV XDG_CACHE_HOME=/tmp/fontconfig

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
    fontconfig \
    fonts-noto-core \
    poppler-utils \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*



RUN test -x "$SOFFICE_PATH" \
    && "$SOFFICE_PATH" --version \

    && command -v qpdf \
    && command -v gs \
    && command -v pdftoppm \
    && command -v tesseract

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev

COPY . .

RUN mkdir -p /tmp/pdfmaster-work /tmp/fontconfig \
    && chown -R node:node /app /tmp/pdfmaster-work /tmp/fontconfig

USER node

RUN node scripts/libreoffice-conversion-test.mjs

EXPOSE 10000

CMD ["node", "src/server.js"]
