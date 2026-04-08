# VocalFlow for Windows

Windows-focused clone of the original `Vocallabsai/vocalflow` app, rebuilt as an Electron desktop app for the internship assignment.

This version keeps the original flow intact:

- Record from the microphone
- Send audio to Deepgram for transcription
- Optionally post-process the transcript with Groq
- Paste the final text into the active Windows app
- Show Deepgram balance and Groq access status in the UI

## What Changed

The upstream repository in this workspace is a macOS-only Swift menu bar app. For this assignment, I added a Windows desktop implementation alongside the original reference source instead of trying to force the Swift/AppKit code to run on Windows.

### Windows app stack

- Electron desktop shell
- Browser `MediaRecorder` for microphone capture
- Deepgram REST transcription
- Groq chat completions for cleanup / translation
- PowerShell-based clipboard paste injection on Windows

## Project Structure

```text
config/
  deepgram.config.js        # Hardcoded Deepgram config requested in assignment
src/
  main/
    main.js                 # Electron main process, IPC, shortcut registration
    balanceService.js       # Deepgram balance + Groq validation helpers
    store.js                # Local settings persistence
    textInjector.js         # Windows clipboard paste injection
  renderer/
    index.html              # Main Windows UI
    styles.css              # Styling
    app.js                  # Renderer logic, recording, settings, balances
  preload.js                # Safe Electron bridge
Sources/
  VocalFlow/                # Original macOS Swift reference code
Resources/                  # Existing project assets
```

## Assignment Features Covered

- Windows desktop implementation
- Deepgram transcription flow
- Groq post-processing options
- Deepgram balance display
- Groq status card
- Hardcoded Deepgram config file
- Clean project organization for GitHub + zip submission

## Important Note About “Groq Balance”

As of April 8, 2026, Groq exposes public model and inference APIs but does not expose a public billing balance API. Because of that, this app shows:

- whether the Groq API key is valid
- how many Groq models are accessible with that key

Deepgram balance is fetched from the official project billing endpoints.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Set your Deepgram key in the environment before starting the app:

```powershell
$env:DEEPGRAM_API_KEY="your_deepgram_key"
```

The app reads it from [config/deepgram.config.js](/c:/Users/LENOVO/Developer/vocalflow/config/deepgram.config.js) via `process.env.DEEPGRAM_API_KEY`.

3. Start the app:

```bash
npm start
```

4. In the app:

- confirm or override the Deepgram key
- paste a Groq API key if you want post-processing
- fetch models
- refresh balances
- press `Ctrl+Shift+Space` or click the record button

## Available Scripts

```bash
npm start
npm run lint:node
npm run build:win
```

## Packaging Notes

- Do not include `node_modules` in the zip submission.
- After `npm install`, reviewers can run the app locally with `npm start`.
- If you want a Windows installer, run `npm run build:win`.

## Testing Notes

The codebase includes a lightweight syntax check script:

```bash
npm run lint:node
```

Functional testing still requires:

- Windows microphone permission
- a valid Deepgram API key
- an optional Groq API key
- active desktop focus in another app for paste injection

## Submission Checklist

- Push this repo to GitHub
- Keep `node_modules/` out of the uploaded zip
- Include the updated README
- Include the configured `config/deepgram.config.js` if the assignment requires the key to be preloaded for reviewers
- Share the environment variable setup in your submission notes if reviewers need the Deepgram key to test locally

## Original Reference

The original Swift/AppKit implementation from the source repository is still present under [Sources/VocalFlow](/c:/Users/LENOVO/Developer/vocalflow/Sources/VocalFlow) for comparison with the Windows clone.
