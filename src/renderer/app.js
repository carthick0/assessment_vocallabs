const codeMixOptions = [
  "Hinglish",
  "Tanglish",
  "Benglish",
  "Kanglish",
  "Tenglish",
  "Minglish",
  "Punglish",
  "Spanglish",
  "Franglais",
  "Portunol",
  "Chinglish",
  "Japlish",
  "Konglish",
  "Arabizi",
  "Sheng",
  "Camfranglais"
];

const targetLanguages = [
  "English",
  "Hindi",
  "Spanish",
  "French",
  "German",
  "Portuguese",
  "Japanese",
  "Korean",
  "Arabic",
  "Bengali",
  "Tamil",
  "Telugu",
  "Kannada",
  "Marathi",
  "Punjabi",
  "Russian",
  "Chinese (Simplified)",
  "Italian",
  "Dutch",
  "Swahili",
  ...codeMixOptions
];

const state = {
  settings: null,
  deepgramModels: [],
  groqModels: [],
  mediaRecorder: null,
  mediaStream: null,
  audioChunks: [],
  isRecording: false,
  lastTranscript: "",
  shortcutCleanup: null
};

const elements = {
  body: document.body,
  statusTitle: document.getElementById("statusTitle"),
  statusMessage: document.getElementById("statusMessage"),
  recordButton: document.getElementById("recordButton"),
  pasteButton: document.getElementById("pasteButton"),
  transcriptOutput: document.getElementById("transcriptOutput"),
  deepgramBalanceValue: document.getElementById("deepgramBalanceValue"),
  deepgramBalanceMeta: document.getElementById("deepgramBalanceMeta"),
  groqBalanceValue: document.getElementById("groqBalanceValue"),
  groqBalanceMeta: document.getElementById("groqBalanceMeta"),
  refreshBalancesButton: document.getElementById("refreshBalancesButton"),
  saveSettingsButton: document.getElementById("saveSettingsButton"),
  loadDeepgramModelsButton: document.getElementById("loadDeepgramModelsButton"),
  loadGroqModelsButton: document.getElementById("loadGroqModelsButton"),
  deepgramApiKey: document.getElementById("deepgramApiKey"),
  groqApiKey: document.getElementById("groqApiKey"),
  deepgramModel: document.getElementById("deepgramModel"),
  deepgramLanguage: document.getElementById("deepgramLanguage"),
  groqModel: document.getElementById("groqModel"),
  shortcutInput: document.getElementById("shortcutInput"),
  correctionModeEnabled: document.getElementById("correctionModeEnabled"),
  grammarCorrectionEnabled: document.getElementById("grammarCorrectionEnabled"),
  codeMixEnabled: document.getElementById("codeMixEnabled"),
  targetLanguageEnabled: document.getElementById("targetLanguageEnabled"),
  selectedCodeMix: document.getElementById("selectedCodeMix"),
  selectedTargetLanguage: document.getElementById("selectedTargetLanguage")
};

function buildSelect(select, options, selectedValue, placeholder = "Select...") {
  select.innerHTML = "";

  if (placeholder) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = placeholder;
    select.append(option);
  }

  for (const entry of options) {
    const option = document.createElement("option");
    option.value = typeof entry === "string" ? entry : entry.id;
    option.textContent = typeof entry === "string" ? entry : entry.name;
    if (option.value === selectedValue) {
      option.selected = true;
    }
    select.append(option);
  }
}

function getSettingsFromForm() {
  return {
    deepgramApiKey: elements.deepgramApiKey.value.trim(),
    groqApiKey: elements.groqApiKey.value.trim(),
    selectedModel: elements.deepgramModel.value,
    selectedLanguage: elements.deepgramLanguage.value,
    groqModel: elements.groqModel.value,
    shortcut: elements.shortcutInput.value.trim(),
    correctionModeEnabled: elements.correctionModeEnabled.checked,
    grammarCorrectionEnabled: elements.grammarCorrectionEnabled.checked,
    codeMixEnabled: elements.codeMixEnabled.checked,
    selectedCodeMix: elements.selectedCodeMix.value,
    targetLanguageEnabled: elements.targetLanguageEnabled.checked,
    selectedTargetLanguage: elements.selectedTargetLanguage.value
  };
}

function applySettingsToForm(settings) {
  elements.deepgramApiKey.value = settings.deepgramApiKey || "";
  elements.groqApiKey.value = settings.groqApiKey || "";
  elements.shortcutInput.value = settings.shortcut || "Ctrl+Shift+Space";
  elements.correctionModeEnabled.checked = Boolean(settings.correctionModeEnabled);
  elements.grammarCorrectionEnabled.checked = Boolean(settings.grammarCorrectionEnabled);
  elements.codeMixEnabled.checked = Boolean(settings.codeMixEnabled);
  elements.targetLanguageEnabled.checked = Boolean(settings.targetLanguageEnabled);

  buildSelect(elements.selectedCodeMix, codeMixOptions, settings.selectedCodeMix);
  buildSelect(elements.selectedTargetLanguage, targetLanguages, settings.selectedTargetLanguage, null);
}

function renderModelSelectors() {
  buildSelect(elements.deepgramModel, state.deepgramModels, state.settings.selectedModel, null);

  const selected = state.deepgramModels.find((model) => model.id === state.settings.selectedModel);
  const languages = selected?.languages?.length ? selected.languages : [state.settings.selectedLanguage || "en-US"];
  buildSelect(elements.deepgramLanguage, languages, state.settings.selectedLanguage, null);

  buildSelect(elements.groqModel, state.groqModels, state.settings.groqModel);
}

function setStatus(title, message) {
  elements.statusTitle.textContent = title;
  elements.statusMessage.textContent = message;
}

function setRecordingUI(isRecording) {
  state.isRecording = isRecording;
  elements.body.classList.toggle("is-recording", isRecording);
  elements.recordButton.classList.toggle("recording", isRecording);
  elements.recordButton.textContent = isRecording ? "Stop Recording" : "Start Recording";
  setStatus(
    isRecording ? "Recording..." : "Ready to dictate",
    isRecording
      ? "Speak naturally. Stop recording to transcribe and paste the result."
      : `Press ${state.settings.shortcut || "Ctrl+Shift+Space"} or use the button to begin.`
  );
}

function showDeepgramBalance(balance) {
  if (!balance.available) {
    elements.deepgramBalanceValue.textContent = "Unavailable";
    elements.deepgramBalanceMeta.textContent = balance.message;
    return;
  }

  elements.deepgramBalanceValue.textContent = `${balance.currency} ${balance.totalAmount.toFixed(2)}`;
  elements.deepgramBalanceMeta.textContent = `${balance.projectName} • ${balance.balanceCount} balance entr${balance.balanceCount === 1 ? "y" : "ies"}`;
}

function showGroqBalance(balance) {
  if (balance.available) {
    elements.groqBalanceValue.textContent = balance.value;
    elements.groqBalanceMeta.textContent = balance.message;
    return;
  }

  elements.groqBalanceValue.textContent = balance.modelCount ? `${balance.modelCount} models` : "Unavailable";
  elements.groqBalanceMeta.textContent = balance.message;
}

function getRecordingMimeType() {
  const preferredTypes = ["audio/webm;codecs=opus", "audio/webm"];

  for (const mimeType of preferredTypes) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(mimeType)) {
      return mimeType;
    }
  }

  return "";
}

async function refreshBalances() {
  elements.refreshBalancesButton.disabled = true;
  elements.refreshBalancesButton.textContent = "Refreshing...";

  try {
    const balances = await window.vocalFlowAPI.refreshBalances(getSettingsFromForm());
    showDeepgramBalance(balances.deepgram);
    showGroqBalance(balances.groq);
  } catch (error) {
    showDeepgramBalance({ available: false, message: error.message });
    showGroqBalance({ available: false, message: "Unable to validate the Groq key right now." });
  } finally {
    elements.refreshBalancesButton.disabled = false;
    elements.refreshBalancesButton.textContent = "Refresh Balances";
  }
}

async function loadDeepgramModels() {
  elements.loadDeepgramModelsButton.disabled = true;
  elements.loadDeepgramModelsButton.textContent = "Loading...";

  try {
    state.deepgramModels = await window.vocalFlowAPI.fetchDeepgramModels(getSettingsFromForm());
    if (state.deepgramModels.length) {
      state.settings.selectedModel = state.deepgramModels.some((model) => model.id === state.settings.selectedModel)
        ? state.settings.selectedModel
        : state.deepgramModels[0].id;
      const selected = state.deepgramModels.find((model) => model.id === state.settings.selectedModel);
      state.settings.selectedLanguage = selected?.languages?.includes(state.settings.selectedLanguage)
        ? state.settings.selectedLanguage
        : selected?.languages?.[0] || "en-US";
    }
    renderModelSelectors();
  } catch (error) {
    setStatus("Model fetch failed", error.message);
  } finally {
    elements.loadDeepgramModelsButton.disabled = false;
    elements.loadDeepgramModelsButton.textContent = "Fetch Deepgram Models";
  }
}

async function loadGroqModels() {
  elements.loadGroqModelsButton.disabled = true;
  elements.loadGroqModelsButton.textContent = "Loading...";

  try {
    state.groqModels = await window.vocalFlowAPI.fetchGroqModels(elements.groqApiKey.value.trim());
    if (state.groqModels.length && !state.groqModels.some((model) => model.id === state.settings.groqModel)) {
      state.settings.groqModel = state.groqModels[0].id;
    }
    renderModelSelectors();
  } catch (error) {
    setStatus("Groq model fetch failed", error.message);
  } finally {
    elements.loadGroqModelsButton.disabled = false;
    elements.loadGroqModelsButton.textContent = "Fetch Groq Models";
  }
}

async function saveSettings() {
  state.settings = await window.vocalFlowAPI.updateSettings({
    ...state.settings,
    ...getSettingsFromForm()
  });
  applySettingsToForm(state.settings);
  renderModelSelectors();
  setRecordingUI(false);
}

async function ensureMediaStream() {
  if (!state.mediaStream) {
    state.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  }
  return state.mediaStream;
}

function stopTracks() {
  if (!state.mediaStream) {
    return;
  }

  for (const track of state.mediaStream.getTracks()) {
    track.stop();
  }

  state.mediaStream = null;
}

async function startRecording() {
  await saveSettings();
  const stream = await ensureMediaStream();
  state.audioChunks = [];
  const mimeType = getRecordingMimeType();
  state.mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

  state.mediaRecorder.addEventListener("dataavailable", (event) => {
    if (event.data.size > 0) {
      state.audioChunks.push(event.data);
    }
  });

  state.mediaRecorder.addEventListener("stop", async () => {
    setStatus("Transcribing...", "Uploading audio to Deepgram and applying your selected Groq steps.");

    try {
      const blob = new Blob(state.audioChunks, { type: state.mediaRecorder.mimeType || "audio/webm" });
      const arrayBuffer = await blob.arrayBuffer();
      const result = await window.vocalFlowAPI.transcribeAudio({
        audioBuffer: arrayBuffer,
        mimeType: blob.type,
        settings: getSettingsFromForm()
      });

      state.lastTranscript = result.finalText || result.transcript || "";
      elements.transcriptOutput.value = state.lastTranscript;

      if (state.lastTranscript) {
        await window.vocalFlowAPI.injectText(state.lastTranscript);
        setStatus("Transcript pasted", "The final text was copied and pasted into your active Windows application.");
      } else {
        setStatus("No speech detected", "Deepgram returned an empty transcript.");
      }
    } catch (error) {
      setStatus("Transcription failed", error.message);
    } finally {
      stopTracks();
      state.mediaRecorder = null;
      setRecordingUI(false);
    }
  });

  state.mediaRecorder.start();
  setRecordingUI(true);
}

function stopRecording() {
  if (state.mediaRecorder && state.mediaRecorder.state !== "inactive") {
    state.mediaRecorder.stop();
  }
}

async function toggleRecording() {
  if (state.isRecording) {
    stopRecording();
    return;
  }

  try {
    await startRecording();
  } catch (error) {
    stopTracks();
    setRecordingUI(false);
    setStatus("Microphone unavailable", error.message);
  }
}

function bindEvents() {
  elements.recordButton.addEventListener("click", () => {
    toggleRecording();
  });

  elements.pasteButton.addEventListener("click", async () => {
    if (!state.lastTranscript) {
      return;
    }

    await window.vocalFlowAPI.injectText(state.lastTranscript);
    setStatus("Transcript pasted", "The previous transcript was pasted again.");
  });

  elements.refreshBalancesButton.addEventListener("click", refreshBalances);
  elements.saveSettingsButton.addEventListener("click", saveSettings);
  elements.loadDeepgramModelsButton.addEventListener("click", loadDeepgramModels);
  elements.loadGroqModelsButton.addEventListener("click", loadGroqModels);
  elements.deepgramModel.addEventListener("change", () => {
    state.settings.selectedModel = elements.deepgramModel.value;
    renderModelSelectors();
  });
  elements.deepgramLanguage.addEventListener("change", () => {
    state.settings.selectedLanguage = elements.deepgramLanguage.value;
  });
  elements.groqModel.addEventListener("change", () => {
    state.settings.groqModel = elements.groqModel.value;
  });
}

async function initialise() {
  state.settings = await window.vocalFlowAPI.getSettings();
  applySettingsToForm(state.settings);
  bindEvents();
  state.shortcutCleanup = window.vocalFlowAPI.onShortcutToggle(() => {
    toggleRecording();
  });

  try {
    state.deepgramModels = await window.vocalFlowAPI.fetchDeepgramModels(state.settings);
  } catch {
    state.deepgramModels = [];
  }

  try {
    state.groqModels = await window.vocalFlowAPI.fetchGroqModels(state.settings.groqApiKey);
  } catch {
    state.groqModels = [];
  }

  renderModelSelectors();
  setRecordingUI(false);
  await refreshBalances();
}

initialise();
