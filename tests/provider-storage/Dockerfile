# Isolated synthetic test service; never deployed as Crest's storage provider.
FROM supabase/storage-api:v1.104.2@sha256:a8744caf180e649286576ff833e9b2ebeff037c5d8b747720d2ad3d10d0d04ab
USER root
WORKDIR /app
COPY package.json package-lock.json /app/
COPY UPSTREAM-LICENSE /app/CREST_TEST_UPSTREAM_LICENSE
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund && node -e 'const fs=require("node:fs"),c=require("node:crypto");if(c.createHash("sha256").update(fs.readFileSync("package-lock.json")).digest("hex")!=="ca5f5bbdefbefc175466861980f97a45c4580c454f9b4bf08e59fa8c0d63b9da")throw Error("FIXED_STORAGE_LOCK_REQUIRED")'
RUN apk upgrade --no-cache && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
