#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/backend"
echo "Zaganjam AdriaBoats strežnik na http://127.0.0.1:5000 ..."
python3 app.py
