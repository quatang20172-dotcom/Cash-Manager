#!/bin/bash
set -e
pnpm install --frozen-lockfile
# Preserve existing tables maintained outside Drizzle. A full schema push
# prompts to drop/rename those tables and cannot run safely without stdin.
pnpm --filter @workspace/db run migrate:auth
pnpm --filter @workspace/db run migrate:accounting
