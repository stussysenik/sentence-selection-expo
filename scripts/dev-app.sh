#!/bin/sh
cd "$(dirname "$0")/.."
exec bun scripts/dev.ts app
