const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("vocalFlowAPI", {
  getSettings: () => ipcRenderer.invoke("settings:get"),
  updateSettings: (settings) => ipcRenderer.invoke("settings:update", settings),
  fetchDeepgramModels: (settings) => ipcRenderer.invoke("deepgram:fetch-models", settings),
  fetchGroqModels: (groqApiKey) => ipcRenderer.invoke("groq:fetch-models", groqApiKey),
  refreshBalances: (settings) => ipcRenderer.invoke("balances:refresh", settings),
  transcribeAudio: (payload) => ipcRenderer.invoke("audio:transcribe", payload),
  injectText: (text) => ipcRenderer.invoke("text:inject", text),
  onShortcutToggle: (callback) => {
    const listener = (_, payload) => callback(payload);
    ipcRenderer.on("shortcut:toggle-recording", listener);
    return () => ipcRenderer.removeListener("shortcut:toggle-recording", listener);
  }
});
