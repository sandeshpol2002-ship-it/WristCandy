#!/bin/bash
set -e

echo "Installing WristCandy API dependencies..."
npm ci

echo "Starting WristCandy API..."
npm start
