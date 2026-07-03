#!/bin/bash
# App Launcher script for FundSight Web Application

echo "Note: If you haven't yet, please execute setup_triggers.sql in your database (port 8889) to create the triggers."
echo ""

cd "$(dirname "$0")/src"

if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
fi

echo "Starting FundSight Web App..."
echo "Open http://localhost:3000 in your browser"
echo ""
node server.js
