const path = require("node:path");
const { app, BrowserWindow, globalShortcut, ipcMain, shell } = require("electron");
const { readSettings, writeSettings } = require("./store");
const {
  fetchDeepgramBalance,
  fetchDeepgramModels,
  fetchGroqBalance,
  fetchGroqModels,
  getDeepgramKey
} = require("./balanceService");
const { injectText } = require("./textInjector");

let mainWindow;
let currentSettings;

function normaliseShortcut(shortcut = "") {
  return shortcut.replace(/Ctrl/gi, "CommandOrControl").trim();
}

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function registerShortcut() {
  globalShortcut.unregisterAll();
  const accelerator = normaliseShortcut(currentSettings.shortcut);

  if (!accelerator) {
    return;
  }

  globalShortcut.register(accelerator, () => {
    sendToRenderer("shortcut:toggle-recording", { shortcut: currentSettings.shortcut });
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 860,
    minWidth: 1080,
    minHeight: 720,
    backgroundColor: "#f3efe6",
    title: "VocalFlow for Windows",
    webPreferences: {
      preload: path.join(__dirname, "..", "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.removeMenu();
  mainWindow.loadFile(path.join(__dirname, "..", "renderer", "index.html"));

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

async function transcribeAudio({ audioBuffer, mimeType, settings }) {
  const deepgramApiKey = getDeepgramKey(settings);
  if (!deepgramApiKey) {
    throw new Error("Deepgram API key is missing.");
  }

  const query = new URLSearchParams({
    model: settings.selectedModel || "nova-3-general",
    language: settings.selectedLanguage || "en-US",
    punctuate: "true",
    smart_format: "true"
  });

  const response = await fetch(`https://api.deepgram.com/v1/listen?${query.toString()}`, {
    method: "POST",
    headers: {
      Authorization: `Token ${deepgramApiKey}`,
      "Content-Type": mimeType || "audio/webm"
    },
    body: Buffer.from(audioBuffer)
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.err_msg || payload.error || "Deepgram transcription failed.");
  }

  return (payload.results?.channels?.[0]?.alternatives?.[0]?.transcript || "").trim();
}

async function processWithGroq({ text, settings }) {
  if (!text) {
    return text;
  }

  if (!settings.groqApiKey || !settings.groqModel) {
    return text;
  }

  const instructions = [];
  let stepNumber = 1;

  if (settings.codeMixEnabled && settings.selectedCodeMix) {
    instructions.push(`${stepNumber}. The input is in ${settings.selectedCodeMix}. Transliterate non-Roman script into Roman script without changing the meaning.`);
    stepNumber += 1;
  }

  if (settings.correctionModeEnabled) {
    instructions.push(`${stepNumber}. Fix spelling errors without changing meaning.`);
    stepNumber += 1;
  }

  if (settings.grammarCorrectionEnabled) {
    instructions.push(`${stepNumber}. Fix grammar errors without changing meaning.`);
    stepNumber += 1;
  }

  if (settings.targetLanguageEnabled && settings.selectedTargetLanguage) {
    instructions.push(`${stepNumber}. Rewrite the text in ${settings.selectedTargetLanguage}. Return only the transformed text.`);
  }

  if (!instructions.length) {
    return text;
  }

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.groqApiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: settings.groqModel,
      temperature: 0,
      messages: [
        {
          role: "system",
          content: `Apply these steps in order:\n${instructions.join("\n")}\nReturn only the final text.`
        },
        {
          role: "user",
          content: text
        }
      ]
    })
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error?.message || "Groq processing failed.");
  }

  return payload.choices?.[0]?.message?.content?.trim() || text;
}

app.whenReady().then(() => {
  currentSettings = readSettings();
  createWindow();
  registerShortcut();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

ipcMain.handle("settings:get", async () => {
  currentSettings = readSettings();
  return currentSettings;
});

ipcMain.handle("settings:update", async (_, partialSettings) => {
  currentSettings = writeSettings({ ...currentSettings, ...partialSettings });
  registerShortcut();
  return currentSettings;
});

ipcMain.handle("deepgram:fetch-models", async (_, settingsOverride = {}) => {
  return fetchDeepgramModels({ ...currentSettings, ...settingsOverride });
});

ipcMain.handle("groq:fetch-models", async (_, groqApiKey) => {
  return fetchGroqModels(groqApiKey || currentSettings.groqApiKey);
});

ipcMain.handle("balances:refresh", async (_, settingsOverride = {}) => {
  const mergedSettings = { ...currentSettings, ...settingsOverride };
  const [deepgram, groq] = await Promise.all([
    fetchDeepgramBalance(mergedSettings),
    fetchGroqBalance(mergedSettings.groqApiKey)
  ]);

  return { deepgram, groq };
});

ipcMain.handle("audio:transcribe", async (_, payload) => {
  const mergedSettings = { ...currentSettings, ...payload.settings };
  const transcript = await transcribeAudio({
    audioBuffer: payload.audioBuffer,
    mimeType: payload.mimeType,
    settings: mergedSettings
  });

  const finalText = await processWithGroq({
    text: transcript,
    settings: mergedSettings
  });

  return {
    transcript,
    finalText
  };
});

ipcMain.handle("text:inject", async (_, text) => {
  await injectText(text);
  return true;
});
