FROM node:20-bookworm-slim

# AWS Lambda Web Adapter (official AWS image) — lets this ordinary Express app
# run on Lambda, including streaming the SSE response from /api/generate.
COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:0.9.1 /lambda-adapter /opt/extensions/lambda-adapter
ENV AWS_LWA_INVOKE_MODE=response_stream
ENV AWS_LWA_READINESS_CHECK_PATH=/api/health
ENV PORT=8080

# Only /tmp is writable in Lambda; the rest of the image filesystem is read-only.
ENV OUTPUT_DIR=/tmp/output

# ffmpeg from Debian's official package repo (libass-enabled, for burned-in captions).
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*

WORKDIR /var/task
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Set after install/build so devDependencies (vite, tsx) aren't skipped above —
# the app runs its server via tsx directly, so tsx is needed at runtime too.
ENV NODE_ENV=production

CMD ["npm", "start"]
