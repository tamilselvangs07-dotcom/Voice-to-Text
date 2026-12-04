"use strict";

const STORAGE_KEY = "voicetext.transcriptions.v1";
const THEME_KEY = "voicetext.theme";
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const elements = {
  appNotice: document.querySelector("#appNotice"),
  characterCount: document.querySelector("#characterCount"),
  clearButton: document.querySelector("#clearButton"),
  clearHistoryButton: document.querySelector("#clearHistoryButton"),
  copyButton: document.querySelector("#copyButton"),
  currentYear: document.querySelector("#currentYear"),
  downloadButton: document.querySelector("#downloadButton"),
  historyList: document.querySelector("#historyList"),
  interimText: document.querySelector("#interimText"),
  languageSelect: document.querySelector("#languageSelect"),
  menuToggle: document.querySelector("#menuToggle"),
  mainNav: document.querySelector("#mainNav"),
  recordingStatus: document.querySelector("#recordingStatus"),
  recordingTimer: document.querySelector("#recordingTimer"),
  soundWave: document.querySelector("#soundWave"),
  startButton: document.querySelector("#startButton"),
  statusText: document.querySelector("#statusText"),
  stopButton: document.querySelector("#stopButton"),
  themeToggle: document.querySelector("#themeToggle"),
  transcript: document.querySelector("#transcript"),
  wordCount: document.querySelector("#wordCount"),
};

let recognition = null;
let activeEntryId = null;
let isRecording = false;
let recordingStartedAt = 0;
let timerInterval = null;
let saveTimeout = null;
let noticeTimeout = null;
let historyEntries = loadHistory();

function showNotice(message) {
  elements.appNotice.textContent = message;
  elements.appNotice.hidden = false;
  window.clearTimeout(noticeTimeout);
  noticeTimeout = window.setTimeout(() => {
    elements.appNotice.hidden = true;
  }, 6500);
}

function loadHistory() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) throw new TypeError("Saved transcription history has an invalid format.");
    return parsed.filter((entry) =>
      entry &&
      typeof entry.id === "string" &&
      typeof entry.text === "string" &&
      typeof entry.createdAt === "string"
    );
  } catch (error) {
    console.error("Could not read VoiceText history.", error);
    showNotice("Saved history could not be read. You can still create and download transcripts in this session.");
    return [];
  }
}

function persistHistory() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(historyEntries));
    return true;
  } catch (error) {
    console.error("Could not save VoiceText history.", error);
    showNotice("This browser could not save your history. Your current transcript is still available until you leave this page.");
    return false;
  }
}

function makeId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function updateCounts() {
  const text = elements.transcript.value;
  const words = text.trim() ? text.trim().split(/\s+/u).length : 0;
  elements.wordCount.textContent = String(words);
  elements.characterCount.textContent = String(text.length);
}

function formatDuration(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function updateTimer() {
  if (!recordingStartedAt) {
    elements.recordingTimer.textContent = "00:00";
    return;
  }
  const seconds = Math.floor((Date.now() - recordingStartedAt) / 1000);
  elements.recordingTimer.textContent = formatDuration(seconds);
}

function setRecordingState(recording) {
  isRecording = recording;
  elements.startButton.disabled = recording;
  elements.stopButton.disabled = !recording;
  elements.recordingStatus.classList.toggle("is-recording", recording);
  elements.soundWave.classList.toggle("is-active", recording);
  if (recording) {
    elements.statusText.textContent = "Listening to your voice…";
    recordingStartedAt = Date.now();
    updateTimer();
    timerInterval = window.setInterval(updateTimer, 1000);
  } else {
    elements.statusText.textContent = "Ready when you are";
    recordingStartedAt = 0;
    window.clearInterval(timerInterval);
    timerInterval = null;
    updateTimer();
    elements.interimText.textContent = "";
  }
}

function renderHistory() {
  elements.historyList.replaceChildren();
  elements.clearHistoryButton.hidden = historyEntries.length === 0;

  if (historyEntries.length === 0) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    const icon = document.createElement("span");
    icon.className = "empty-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "⌁";
    const copy = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = "A little space for your words.";
    const description = document.createElement("p");
    description.textContent = "Your first transcript will show up here when it’s ready.";
    copy.append(title, description);
    empty.append(icon, copy);
    elements.historyList.append(empty);
    return;
  }

  historyEntries.forEach((entry) => {
    const item = document.createElement("article");
    item.className = "history-item";
    item.dataset.id = entry.id;

    const copy = document.createElement("div");
    copy.className = "history-item-copy";
    const date = document.createElement("time");
    date.className = "history-item-date";
    const parsedDate = new Date(entry.createdAt);
    date.dateTime = entry.createdAt;
    date.textContent = Number.isNaN(parsedDate.getTime())
      ? "Saved transcript"
      : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(parsedDate);
    const text = document.createElement("span");
    text.className = "history-item-text";
    text.textContent = entry.text;
    copy.append(date, text);

    const actions = document.createElement("div");
    actions.className = "history-item-actions";
    actions.append(
      makeHistoryAction("view", "View transcript", "M3 5h18M3 12h18M3 19h18"),
      makeHistoryAction("copy", "Copy transcript", "M8 8h12v13H8z M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"),
      makeHistoryAction("delete", "Delete transcript", "M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3")
    );
    item.append(copy, actions);
    elements.historyList.append(item);
  });
}

function makeHistoryAction(action, label, path) {
  const button = document.createElement("button");
  button.className = `history-action${action === "delete" ? " delete" : ""}`;
  button.type = "button";
  button.dataset.action = action;
  button.setAttribute("aria-label", label);
  button.title = label;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  shape.setAttribute("d", path);
  svg.append(shape);
  button.append(svg);
  return button;
}

function saveTranscript(text, keepCurrentEntry) {
  const normalizedText = text.trim();
  if (!normalizedText) return;

  const existing = keepCurrentEntry && activeEntryId
    ? historyEntries.find((entry) => entry.id === activeEntryId)
    : null;
  if (existing) {
    existing.text = normalizedText;
  } else {
    const entry = { id: makeId(), text: normalizedText, createdAt: new Date().toISOString() };
    historyEntries.unshift(entry);
    activeEntryId = entry.id;
  }

  persistHistory();
  renderHistory();
}

function scheduleSave() {
  window.clearTimeout(saveTimeout);
  saveTimeout = window.setTimeout(() => {
    saveTranscript(elements.transcript.value, true);
  }, 900);
}

function handleRecognitionError(event) {
  const messages = {
    "audio-capture": "No microphone was found. Connect a microphone and try again.",
    "language-not-supported": "This recognition service does not support the selected language.",
    "network": "Speech recognition needs a network connection. Check your connection and try again.",
    "no-speech": "No speech was detected. Try speaking a little closer to your microphone.",
    "not-allowed": "Microphone access was denied. Allow microphone access in your browser settings, then try again.",
    "service-not-allowed": "Your browser or network is blocking its speech recognition service.",
    "aborted": "Recording was interrupted.",
  };
  const message = messages[event.error] || `Speech recognition stopped unexpectedly (${event.error || "unknown error"}).`;
  showNotice(message);
  if (["not-allowed", "service-not-allowed", "audio-capture", "network", "language-not-supported"].includes(event.error)) {
    setRecordingState(false);
  }
}

function startRecording() {
  if (!SpeechRecognition) {
    showNotice("Speech recognition is not available in this browser. Try the latest Chrome or Edge, or type directly into the transcript.");
    return;
  }
  if (!recognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => {
      elements.statusText.textContent = "Listening to your voice…";
    };
    recognition.onresult = (event) => {
      let interim = "";
      let finalized = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const phrase = result[0].transcript.trim();
        if (result.isFinal && phrase) finalized += `${finalized ? " " : ""}${phrase}`;
        else if (phrase) interim += `${interim ? " " : ""}${phrase}`;
      }

      if (finalized) {
        const currentText = elements.transcript.value.trim();
        elements.transcript.value = currentText ? `${currentText} ${finalized}` : finalized;
        updateCounts();
        saveTranscript(elements.transcript.value, true);
      }
      elements.interimText.textContent = interim;
    };
    recognition.onerror = handleRecognitionError;
    recognition.onend = () => {
      if (isRecording) {
        try {
          recognition.start();
        } catch (error) {
          console.error("Could not resume speech recognition.", error);
          setRecordingState(false);
          showNotice("Speech recognition could not resume. Press Start recording to try again.");
        }
      } else {
        elements.interimText.textContent = "";
      }
    };
  }

  recognition.lang = elements.languageSelect.value;
  try {
    recognition.start();
    setRecordingState(true);
  } catch (error) {
    console.error("Could not start speech recognition.", error);
    setRecordingState(false);
    showNotice("The microphone could not be started. Check browser permissions and try again.");
  }
}

function stopRecording() {
  if (recognition && isRecording) {
    setRecordingState(false);
    try {
      recognition.stop();
    } catch (error) {
      console.error("Could not stop speech recognition cleanly.", error);
      showNotice("Recording stopped, but the browser reported a problem while closing the microphone.");
    }
    saveTranscript(elements.transcript.value, true);
  }
}

async function copyText(text) {
  if (!text.trim()) {
    showNotice("There’s no transcript to copy just yet.");
    return;
  }
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.setAttribute("readonly", "");
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.append(helper);
      helper.select();
      const copied = document.execCommand("copy");
      helper.remove();
      if (!copied) throw new Error("Clipboard access is unavailable.");
    }
    showNotice("Transcript copied to your clipboard.");
  } catch (error) {
    console.error("Could not copy transcript.", error);
    showNotice("Could not copy the transcript. Check clipboard permissions and try again.");
  }
}

function downloadText(text, filename) {
  if (!text.trim()) {
    showNotice("There’s no transcript to download just yet.");
    return;
  }
  const file = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showNotice("Your transcript is ready as a text file.");
}

function setTheme(theme) {
  const isDark = theme === "dark";
  document.body.classList.toggle("dark-mode", isDark);
  elements.themeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    console.error("Could not save the selected theme.", error);
    showNotice("Your theme preference could not be saved in this browser.");
  }
}

function initializeTheme() {
  try {
    const savedTheme = window.localStorage.getItem(THEME_KEY);
    setTheme(savedTheme || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  } catch (error) {
    console.error("Could not read the selected theme.", error);
    document.body.classList.remove("dark-mode");
  }
}

elements.startButton.addEventListener("click", startRecording);
elements.stopButton.addEventListener("click", stopRecording);
elements.languageSelect.addEventListener("change", () => {
  if (isRecording) {
    stopRecording();
    showNotice("Language changed. Start recording again to use the new language.");
  }
});
elements.transcript.addEventListener("input", () => {
  updateCounts();
  scheduleSave();
});
elements.copyButton.addEventListener("click", () => copyText(elements.transcript.value));
elements.downloadButton.addEventListener("click", () => downloadText(elements.transcript.value, "voicetext-transcript.txt"));
elements.clearButton.addEventListener("click", () => {
  if (isRecording) stopRecording();
  elements.transcript.value = "";
  activeEntryId = null;
  window.clearTimeout(saveTimeout);
  updateCounts();
  showNotice("The transcript has been cleared. Saved history stays available below.");
  elements.transcript.focus();
});
elements.clearHistoryButton.addEventListener("click", () => {
  if (historyEntries.length === 0) return;
  historyEntries = [];
  activeEntryId = null;
  persistHistory();
  renderHistory();
  showNotice("All saved transcripts have been removed from this device.");
});
elements.historyList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const item = button.closest(".history-item");
  const entry = historyEntries.find((record) => record.id === item.dataset.id);
  if (!entry) return;

  if (button.dataset.action === "view") {
    item.classList.toggle("is-expanded");
    button.setAttribute("aria-label", item.classList.contains("is-expanded") ? "Collapse transcript" : "View transcript");
  } else if (button.dataset.action === "copy") {
    await copyText(entry.text);
  } else if (button.dataset.action === "delete") {
    historyEntries = historyEntries.filter((record) => record.id !== entry.id);
    if (activeEntryId === entry.id) activeEntryId = null;
    persistHistory();
    renderHistory();
    showNotice("Transcript removed from your history.");
  }
});
elements.themeToggle.addEventListener("click", () => {
  setTheme(document.body.classList.contains("dark-mode") ? "light" : "dark");
});
elements.menuToggle.addEventListener("click", () => {
  const expanded = elements.menuToggle.getAttribute("aria-expanded") === "true";
  elements.menuToggle.setAttribute("aria-expanded", String(!expanded));
  elements.menuToggle.setAttribute("aria-label", expanded ? "Open navigation menu" : "Close navigation menu");
  elements.mainNav.classList.toggle("is-open", !expanded);
});
elements.mainNav.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    elements.mainNav.classList.remove("is-open");
    elements.menuToggle.setAttribute("aria-expanded", "false");
    elements.menuToggle.setAttribute("aria-label", "Open navigation menu");
  }
});

elements.currentYear.textContent = String(new Date().getFullYear());
updateCounts();
renderHistory();
initializeTheme();

if (!SpeechRecognition) {
  elements.startButton.disabled = true;
  elements.startButton.title = "Speech recognition is not supported in this browser";
  elements.statusText.textContent = "Speech recognition is not supported here";
  showNotice("Speech recognition is unavailable in this browser. You can still type, edit, copy, download, and save transcripts.");
}
