#!/usr/bin/env bash
# Runs a command in WSL (Windows blocks Hardhat's unsigned native binary). Syncs sources to ~/dd first.
set -e
SRC=/mnt/r/GLobal/darwindesk/contracts
wsl -d Ubuntu -- bash -lc "mkdir -p ~/dd && cd ~/dd && rsync -a --delete --exclude node_modules --exclude cache --exclude artifacts --exclude types --exclude package-lock.json $SRC/ ./ && [ -d node_modules ] || npm install --no-audit --no-fund; $*"
