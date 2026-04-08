const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { app } = require("electron");
const deepgramConfig = require("../../config/deepgram.config");

const defaultSettings = {
  deepgramApiKey: deepgramConfig.deepgramApiKey || "",
  groqApiKey: "",
  selectedModel: deepgramConfig.defaultModel || "nova-3-general",
  selectedLanguage: deepgramConfig.defaultLanguage || "en-US",
  groqModel: "",
  correctionModeEnabled: false,
  grammarCorrectionEnabled: false,
  codeMixEnabled: false,
  selectedCodeMix: "",
  targetLanguageEnabled: false,
  selectedTargetLanguage: "English",
  shortcut: deepgramConfig.defaultShortcut || "Ctrl+Shift+Space"
};

function getSettingsPath() {
  const baseDir = app ? app.getPath("userData") : path.join(os.homedir(), "AppData", "Roaming", "VocalFlow");
  return path.join(baseDir, "settings.json");
}

function ensureDirectoryExists(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function readSettings() {
  const settingsPath = getSettingsPath();

  if (!fs.existsSync(settingsPath)) {
    ensureDirectoryExists(settingsPath);
    fs.writeFileSync(settingsPath, JSON.stringify(defaultSettings, null, 2));
    return { ...defaultSettings };
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    return {
      ...defaultSettings,
      ...parsed,
      deepgramApiKey: parsed.deepgramApiKey || defaultSettings.deepgramApiKey
    };
  } catch {
    return { ...defaultSettings };
  }
}

function writeSettings(nextSettings) {
  const settingsPath = getSettingsPath();
  ensureDirectoryExists(settingsPath);
  const merged = { ...defaultSettings, ...nextSettings };
  fs.writeFileSync(settingsPath, JSON.stringify(merged, null, 2));
  return merged;
}

module.exports = {
  defaultSettings,
  readSettings,
  writeSettings
};
