#!/bin/bash
set -e

echo "── Installing frontend dependencies ──"
cd frontend
npm install
npm run build
cd ..

echo "── Build complete ──"
echo "Run with: cd backend && uvicorn main:app --host 0.0.0.0 --port 8000"