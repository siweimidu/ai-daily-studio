FROM python:3.12-slim

ENV DEBIAN_FRONTEND=noninteractive \
    CHROME_PATH=/usr/bin/chromium \
    PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg chromium fonts-noto-cjk nodejs npm curl xz-utils ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt package.json ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Optionally fetch Linux biliup binary into tools/biliup/biliup
RUN mkdir -p tools/biliup && \
    curl -fsSL https://github.com/biliup/biliup-rs/releases/download/v0.2.4/biliupR-v0.2.4-x86_64-linux.tar.xz -o /tmp/biliup.tar.xz || true && \
    if [ -s /tmp/biliup.tar.xz ]; then tar -xf /tmp/biliup.tar.xz -C /tmp && find /tmp -name "biliup" -type f -exec cp {} tools/biliup/biliup \; && chmod +x tools/biliup/biliup; fi && \
    rm -f /tmp/biliup.tar.xz

ENTRYPOINT ["python", "-m", "ai_daily_daily"]
CMD ["run", "--publish", "dry-run"]
