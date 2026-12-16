# Relay Transcript Desk

Cross-platform Electron starter for a locally run Webex Contact Center transcript exporter. The renderer never receives the OAuth access token; the local Node process performs OAuth and calls Captures.

## Beginner setup

### macOS

1. Install the current Node.js LTS release from [nodejs.org](https://nodejs.org/). Open Terminal and confirm `node --version` and `npm --version` work.
2. In Terminal, go to the project folder: `cd ~/Documents/Playground` (adjust if you cloned it elsewhere).
3. Install the app dependencies: `npm install`.
4. Copy the example configuration: `cp .env.example .env`. Open `.env` in a text editor and fill in the Webex values below.
5. In the Webex Developer Portal, create an OAuth integration for Webex Contact Center. Register the exact redirect URI `http://localhost:4173/oauth/callback`. Select only the scopes approved for your tenant and Captures API use. Ask your Webex administrator to approve the integration if required.
6. Start the app with `npm start`. Click **Connect Webex**, sign in, paste interaction/task IDs, search, then select and export JSON.

### Windows

1. Install the current Node.js LTS release from [nodejs.org](https://nodejs.org/). Open PowerShell and confirm `node --version` and `npm --version` work. If Windows asks about developer tools, the standard Node.js installer is usually enough to run Electron dependencies.
2. In PowerShell, go to the project folder, for example: `cd $HOME\Documents\Playground` (adjust if you cloned it elsewhere).
3. Install the app dependencies: `npm install`.
4. Copy the example configuration: `Copy-Item .env.example .env`. Edit `.env` with Notepad or another text editor and fill in the Webex values below.
5. Register the same exact OAuth redirect URI `http://localhost:4173/oauth/callback` in the Webex integration. Sign-in, ID search, and export work the same as on macOS.
6. Start the app with `npm start`. Windows may show a firewall prompt for the local app; allow local/private network access if prompted. The app binds its local service to `127.0.0.1` only.

**What differs:** the application and Webex setup are the same on both systems. The terminal app and commands differ (`Terminal`/`cp` on Mac, `PowerShell`/`Copy-Item` on Windows), and the local credential store for a future production build should use macOS Keychain on Mac and Windows Credential Manager on Windows. This repository currently runs from Node/Electron; it does not yet provide signed `.dmg` or `.exe` installers.

### Webex values (both systems)

In `.env`, fill in the client ID, client secret, the exact approved scope string, organization ID, and Contact Center API base URL for your tenant's region. Do not include `Bearer` in any value. Never commit `.env` or send its secret to anyone. Each person should create their own local `.env` file.

To run it in a browser during development instead, run `npm run start:web` and open `http://localhost:4173`.

## Share through a private GitHub repository

1. Check that `.env` is ignored by Git (`.gitignore` already excludes it). Commit `.env.example`, source files, `package.json`, and this guide, but never a populated `.env`, OAuth secret, access token, or real transcript export.
2. On GitHub, create a **Private** repository. Push this project using GitHub Desktop or the commands GitHub provides for an existing repository. Keep the repository private and invite collaborators by their GitHub account with the minimum access they need.
3. Send collaborators the private repository link and this README. Each person clones it, installs Node.js, runs `npm install`, creates their own `.env`, and uses their own approved Webex credentials. Do not distribute one shared OAuth client secret over chat or email.
4. Revoke and replace any credential that was ever committed, even if the repository was private. Private repositories limit visibility but do not replace secret management.

If you want nontechnical users to install the app without Node.js or Terminal, the next release task is to build, test, and sign macOS and Windows installers (for example a notarized `.dmg` and a signed Windows installer), then share those releases separately from the source repository.

## What the current implementation does

- Opens an OAuth authorization-code flow and checks the returned state value.
- Keeps the access token in local process memory and calls Captures from the local backend.
- Splits ID lists into Captures requests of at most 10 IDs and asks for all digital transcript versions.
- Downloads transcript artifacts using their short-lived `filePath` URL and exports the JSON locally.
- Provides a desktop shell with Electron context isolation and sandboxing enabled.

## Before production use

This is an integration POC foundation, not a production release. Confirm the tenant's exact API host, OAuth scopes, Captures response shape, retention policy, and organization ID with Cisco/Webex documentation and your administrator. Current known gaps: refresh-token handling, OS keychain integration, local HTTP origin/CSRF hardening, installer signing/notarization, automatic updates, audit logging, tests, retry/rate-limit handling, and actual SFTP/cloud delivery are not implemented. Do not put real customer transcripts into an unreviewed build.

Production hardening should keep OAuth and storage secrets in macOS Keychain / Windows Credential Manager, validate TLS and SFTP host keys, use an explicit export folder, log metadata without transcript content or tokens, and package/sign the app for each OS. If this becomes a managed multi-user service, move OAuth and storage credentials to a secured backend rather than sharing a desktop client secret.
