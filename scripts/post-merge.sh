#!/bin/bash
set -e
pnpm install --no-frozen-lockfile
tsc -b lib/object-storage-web --force
pnpm --filter db push
