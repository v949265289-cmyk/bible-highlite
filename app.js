localStorage.removeItem("bibleGroupDrafts");
localStorage.removeItem("bibleGroupMessages");
localStorage.removeItem("bibleCallDrafts");
localStorage.removeItem("bibleCallJoinRequests");

const state = {
  books: [],
  bookIndex: 0,
  chapterIndex: 0,
  testament: "old",
  selectedVerseIndex: 0,
  highlights: new Set(JSON.parse(localStorage.getItem("bibleHighlights") || "[]")),
  bookmarks: JSON.parse(localStorage.getItem("bibleBookmarks") || "[]"),
  notes: JSON.parse(localStorage.getItem("bibleNotes") || "{}"),
  verseLabels: JSON.parse(localStorage.getItem("bibleVerseLabels") || "{}"),
  prayerRequests: JSON.parse(localStorage.getItem("biblePrayerRequests") || "[]"),
  currentSpeechVerse: null,
  currentSpeechMode: null,
  currentSpeechWord: "",
  currentSpeechStartedAt: 0,
  speechStartVerseIndex: 0,
  currentSpeechSelectionReference: "",
  currentSpeechTimer: null,
  kidsPractice: false,
  kidsPracticeTimer: null,
  readingCelebrationTimer: null,
  quietMode: false,
  bedtimeMode: false,
  darkMode: false,
  kidsMode: false,
  backgroundTheme: "plain"
};

const OWNER_EMAIL = "v949265289@gmail.com";
const UPDATE_PROGRESS_PER_ANNOUNCEMENT = 10;
const LOCAL_ANNOUNCEMENTS_KEY = "bibleLocalAnnouncementsV1";
const PARENT_PIN_STORAGE_KEY = "bibleParentPinV1";
const PARENT_PIN_FAILURES_KEY = "bibleParentPinFailures";
const PARENT_PIN_LOCK_KEY = "bibleParentPinLockUntil";
const PARENT_PIN_ITERATIONS = 150000;
const SITE_CONFIG = window.BIBLE_SITE_CONFIG || {};
const SHARE_URL = (() => {
  const configuredUrl = typeof SITE_CONFIG.publicUrl === "string" ? SITE_CONFIG.publicUrl.trim() : "";
  const shareUrl = new URL(configuredUrl || window.location.pathname, window.location.origin);
  shareUrl.search = "";
  shareUrl.hash = "";
  return shareUrl.href;
})();
let supabaseClient = null;
let localAnnouncementMode = false;
let reminderClient = null;
let familyClient = null;
let familyChildClient = null;
let familyParentAlertsEnabled = false;
let familyChildNotificationsEnabled = false;
let familyChildProfileName = "";
let activeFamilyChildId = localStorage.getItem("bibleFamilyChildId") || "";
let parentPinAction = null;
let parentPinMode = "verify";
let noteRecognition = null;
let ownerAuthenticated = false;
let refreshNewYearCountdown = null;
let resetNewYearCountdownTestState = null;

const elements = {
  bookName: document.querySelector("#bookName"),
  chapterLabel: document.querySelector("#chapterLabel"),
  chapterTitle: document.querySelector("#chapterTitle"),
  todayDate: document.querySelector("#todayDate"),
  verses: document.querySelector("#verses"),
  bookList: document.querySelector("#bookList"),
  bookPanel: document.querySelector("#bookPanel"),
  overlay: document.querySelector("#overlay"),
  chapterSelect: document.querySelector("#chapterSelect"),
  verseSelect: document.querySelector("#verseSelect"),
  oldTestamentTab: document.querySelector("#oldTestamentTab"),
  newTestamentTab: document.querySelector("#newTestamentTab"),
  previousChapter: document.querySelector("#previousChapter"),
  nextChapter: document.querySelector("#nextChapter"),
  searchDialog: document.querySelector("#searchDialog"),
  searchInput: document.querySelector("#searchInput"),
  searchResults: document.querySelector("#searchResults"),
  playSelection: document.querySelector("#playSelection"),
  playVerse: document.querySelector("#playVerse"),
  playChapter: document.querySelector("#playChapter"),
  pauseSpeech: document.querySelector("#pauseSpeech"),
  stopSpeech: document.querySelector("#stopSpeech"),
  speechControls: document.querySelector(".speech-controls"),
  readingCelebration: document.querySelector("#readingCelebration"),
  readingCelebrationReference: document.querySelector("#readingCelebrationReference"),
  speechVoice: document.querySelector("#speechVoice"),
  speechSpeed: document.querySelector("#speechSpeed"),
  speechVolume: document.querySelector("#speechVolume"),
  speechVolumeValue: document.querySelector("#speechVolumeValue"),
  quietMode: document.querySelector("#quietMode"),
  sleepTimer: document.querySelector("#sleepTimer"),
  bedtimeMode: document.querySelector("#bedtimeMode"),
  darkMode: document.querySelector("#darkMode"),
  themeButton: document.querySelector("#themeButton"),
  kidsMode: document.querySelector("#kidsMode"),
  kidsPractice: document.querySelector("#kidsPractice"),
  readingReminderTime: document.querySelector("#readingReminderTime"),
  enableReadingReminder: document.querySelector("#enableReadingReminder"),
  disableReadingReminder: document.querySelector("#disableReadingReminder"),
  readingReminderStatus: document.querySelector("#readingReminderStatus"),
  announcementNotificationsToggle: document.querySelector("#announcementNotificationsToggle"),
  announcementNotificationsStatus: document.querySelector("#announcementNotificationsStatus"),
  backgroundTheme: document.querySelector("#backgroundTheme"),
  settingsDialog: document.querySelector("#settingsDialog"),
  parentPinDialog: document.querySelector("#parentPinDialog"),
  parentPinHeading: document.querySelector("#parentPinHeading"),
  parentPinDescription: document.querySelector("#parentPinDescription"),
  parentPinForm: document.querySelector("#parentPinForm"),
  parentPinInput: document.querySelector("#parentPinInput"),
  parentPinConfirmField: document.querySelector("#parentPinConfirmField"),
  parentPinConfirmInput: document.querySelector("#parentPinConfirmInput"),
  parentPinStatus: document.querySelector("#parentPinStatus"),
  parentPinSubmit: document.querySelector("#parentPinSubmit"),
  cancelParentPin: document.querySelector("#cancelParentPin"),
  parentPinControl: document.querySelector("#parentPinControl"),
  changeParentPin: document.querySelector("#changeParentPin"),
  accountDialog: document.querySelector("#accountDialog"),
  profileName: document.querySelector("#profileName"),
  profileForm: document.querySelector("#profileForm"),
  openFamilyDashboard: document.querySelector("#openFamilyDashboard"),
  familyDialog: document.querySelector("#familyDialog"),
  closeFamilyDashboard: document.querySelector("#closeFamilyDashboard"),
  familyLoginForm: document.querySelector("#familyLoginForm"),
  familyEmail: document.querySelector("#familyEmail"),
  sendFamilySignInLink: document.querySelector("#sendFamilySignInLink"),
  familyStatus: document.querySelector("#familyStatus"),
  familyChildLinkForm: document.querySelector("#familyChildLinkForm"),
  familyChildLinkCode: document.querySelector("#familyChildLinkCode"),
  linkFamilyChildDevice: document.querySelector("#linkFamilyChildDevice"),
  familyChildStatus: document.querySelector("#familyChildStatus"),
  enableFamilyChildReminder: document.querySelector("#enableFamilyChildReminder"),
  familyWorkspace: document.querySelector("#familyWorkspace"),
  familyChildForm: document.querySelector("#familyChildForm"),
  familyChildName: document.querySelector("#familyChildName"),
  familyChildReminderTime: document.querySelector("#familyChildReminderTime"),
  familyChildrenList: document.querySelector("#familyChildrenList"),
  enableFamilyParentAlerts: document.querySelector("#enableFamilyParentAlerts"),
  familySignOut: document.querySelector("#familySignOut"),
  ownerAccessButton: document.querySelector("#ownerAccessButton"),
  newYearCountdownTestPanel: document.querySelector("#newYearCountdownTestPanel"),
  ownerDialog: document.querySelector("#ownerDialog"),
  closeOwnerDialog: document.querySelector("#closeOwnerDialog"),
  ownerLoginForm: document.querySelector("#ownerLoginForm"),
  ownerLoginHint: document.querySelector("#ownerLoginHint"),
  ownerGoogleSignIn: document.querySelector("#ownerGoogleSignIn"),
  ownerStatus: document.querySelector("#ownerStatus"),
  localAnnouncementNotice: document.querySelector("#localAnnouncementNotice"),
  ownerWorkspace: document.querySelector("#ownerWorkspace"),
  ownerEventPanel: document.querySelector("#ownerEventPanel"),
  ownerUpdateProgressPanel: document.querySelector("#ownerUpdateProgressPanel"),
  eventTitle: document.querySelector("#eventTitle"),
  eventDate: document.querySelector("#eventDate"),
  eventTime: document.querySelector("#eventTime"),
  eventDetails: document.querySelector("#eventDetails"),
  eventLeadTime: document.querySelector("#eventLeadTime"),
  saveOwnerEvent: document.querySelector("#saveOwnerEvent"),
  clearEvent: document.querySelector("#clearEvent"),
  updateForm: document.querySelector("#updateForm"),
  updateTitle: document.querySelector("#updateTitle"),
  updateBody: document.querySelector("#updateBody"),
  ownerUpdateProgressForm: document.querySelector("#ownerUpdateProgressForm"),
  ownerUpdateProgressInput: document.querySelector("#ownerUpdateProgressInput"),
  saveOwnerUpdateProgress: document.querySelector("#saveOwnerUpdateProgress"),
  ownerUpdatesList: document.querySelector("#ownerUpdatesList"),
  refreshAnnouncementCounts: document.querySelector("#refreshAnnouncementCounts"),
  ownerSignOut: document.querySelector("#ownerSignOut"),
  updatesSection: document.querySelector("#updatesSection"),
  updatesStatus: document.querySelector("#updatesStatus"),
  publicUpdatesList: document.querySelector("#publicUpdatesList"),
  shareButton: document.querySelector("#shareButton"),
  shareDialog: document.querySelector("#shareDialog"),
  closeShare: document.querySelector("#closeShare"),
  shareLink: document.querySelector("#shareLink"),
  copyShareLink: document.querySelector("#copyShareLink"),
  shareStatus: document.querySelector("#shareStatus"),
  whatsappShare: document.querySelector("#whatsappShare"),
  shareQr: document.querySelector("#shareQr"),
  notesDialog: document.querySelector("#notesDialog"),
  verseLabelForm: document.querySelector("#verseLabelForm"),
  verseLabelInput: document.querySelector("#verseLabelInput"),
  verseLabelStatus: document.querySelector("#verseLabelStatus"),
  verseLabelsList: document.querySelector("#verseLabelsList"),
  noteReference: document.querySelector("#noteReference"),
  noteText: document.querySelector("#noteText"),
  noteDictationButton: document.querySelector("#noteDictationButton"),
  noteDictationStatus: document.querySelector("#noteDictationStatus"),
  notesList: document.querySelector("#notesList"),
  deleteNote: document.querySelector("#deleteNote"),
  prayerDialog: document.querySelector("#prayerDialog"),
  prayerText: document.querySelector("#prayerText"),
  prayerReference: document.querySelector("#prayerReference"),
  prayerList: document.querySelector("#prayerList"),
  readingStatus: document.querySelector("#readingStatus"),
  bookmarkButton: document.querySelector("#bookmarkButton"),
  bookmarksButton: document.querySelector("#bookmarksButton"),
  bookmarksDialog: document.querySelector("#bookmarksDialog"),
  bookmarksList: document.querySelector("#bookmarksList"),
  closeBookmarks: document.querySelector("#closeBookmarks")
};

async function loadBible() {
  if (!Array.isArray(ASV_BIBLE)) throw new Error("Could not load the Bible text.");
  updateTodayDate();
  window.setInterval(updateTodayDate, 60_000);
  state.books = ASV_BIBLE;
  buildBookList();
  loadSavedLocation();
  buildBookList();
  renderChapter();
  renderBookmarks();
}

function updateTodayDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  elements.todayDate.dateTime = `${year}-${month}-${day}`;
  elements.todayDate.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(now);
}

function buildBookList() {
  const start = state.testament === "old" ? 0 : 39;
  const end = state.testament === "old" ? 39 : state.books.length;
  elements.bookList.innerHTML = state.books.slice(start, end).map((book, offset) => {
    const index = start + offset;
    return `<button class="book-item${index === state.bookIndex ? " active" : ""}" type="button" data-book="${index}">${book.name}</button>`;
  }).join("");

  elements.bookList.querySelectorAll("[data-book]").forEach(button => {
    button.addEventListener("click", () => {
      state.bookIndex = Number(button.dataset.book);
      state.chapterIndex = 0;
      state.testament = state.bookIndex < 39 ? "old" : "new";
      closeBooks();
      renderChapter();
    });
  });
}

function loadSavedLocation() {
  const saved = JSON.parse(localStorage.getItem("bibleLocation") || "null");
  if (!saved) return;
  const bookIndex = state.books.findIndex(book => book.name === saved.book);
  if (bookIndex >= 0) {
    state.bookIndex = bookIndex;
    state.chapterIndex = Math.min(saved.chapter, state.books[bookIndex].chapters.length - 1);
    state.testament = bookIndex < 39 ? "old" : "new";
  }
}

function renderChapter() {
  stopSpeech(false);
  const book = state.books[state.bookIndex];
  const chapter = book.chapters[state.chapterIndex];
  state.selectedVerseIndex = Math.min(state.selectedVerseIndex, chapter.length - 1);
  const chapterNumber = state.chapterIndex + 1;

  elements.bookName.textContent = book.name;
  elements.chapterLabel.textContent = `Chapter ${chapterNumber}`;
  elements.chapterTitle.textContent = `${book.name} ${chapterNumber}`;
  document.title = `${book.name} ${chapterNumber} | Bible Highlight`;

  elements.verses.innerHTML = chapter.map((text, index) => {
    const key = verseKey(state.bookIndex, state.chapterIndex, index);
    return `<div class="verse${state.highlights.has(key) ? " selected" : ""}" data-key="${key}">
      <span class="verse-number">${index + 1}</span>
      <span>${escapeHtml(text)}</span>
      <span class="verse-labels">${renderVerseLabelBadges(key)}</span>
    </div>`;
  }).join("");

  elements.verses.querySelectorAll(".verse").forEach((verse, verseIndex) => {
    verse.addEventListener("click", () => {
      if (getPassageSelection()) return;
      state.selectedVerseIndex = verseIndex;
      elements.verseSelect.value = String(verseIndex);
      updateBookmarkButton();
      updateReadingSceneBackground(verseIndex);
      if (state.kidsMode) {
        speakVerse();
        return;
      }
      setReadingStatus(`Selected ${currentReference()}. Drag over words to choose a reading range.`);
      toggleHighlight(verse.dataset.key, verse);
    });
  });

  elements.chapterSelect.innerHTML = book.chapters.map((_, index) =>
    `<option value="${index}"${index === state.chapterIndex ? " selected" : ""}>${index + 1}</option>`
  ).join("");
  elements.verseSelect.innerHTML = chapter.map((_, index) =>
    `<option value="${index}"${index === state.selectedVerseIndex ? " selected" : ""}>V. ${index + 1}</option>`
  ).join("");
  elements.previousChapter.disabled = state.bookIndex === 0 && state.chapterIndex === 0;
  elements.nextChapter.disabled =
    state.bookIndex === state.books.length - 1 &&
    state.chapterIndex === book.chapters.length - 1;

  elements.oldTestamentTab.classList.toggle("active", state.testament === "old");
  elements.newTestamentTab.classList.toggle("active", state.testament === "new");
  elements.oldTestamentTab.setAttribute("aria-selected", state.testament === "old");
  elements.newTestamentTab.setAttribute("aria-selected", state.testament === "new");
  updateBookmarkButton();

  localStorage.setItem("bibleLocation", JSON.stringify({ book: book.name, chapter: state.chapterIndex }));
  if (state.backgroundTheme === "auto") updateReadingSceneBackground();
  window.scrollTo(0, 0);
}

function toggleHighlight(key, element) {
  if (state.highlights.has(key)) state.highlights.delete(key);
  else state.highlights.add(key);
  element.classList.toggle("selected");
  localStorage.setItem("bibleHighlights", JSON.stringify([...state.highlights]));
}

function verseKey(bookIndex, chapterIndex, verseIndex) {
  return `${bookIndex}:${chapterIndex}:${verseIndex}`;
}

function renderVerseLabelBadges(key) {
  const labels = getVerseLabels(key);
  return labels.map(label => `<span class="verse-label-badge">${escapeHtml(label)}</span>`).join("");
}

function getVerseLabels(key) {
  return Array.isArray(state.verseLabels[key])
    ? state.verseLabels[key].filter(label => typeof label === "string")
    : [];
}

function escapeHtml(text) {
  const node = document.createElement("span");
  node.textContent = text;
  return node.innerHTML;
}

function openBooks() {
  elements.bookPanel.classList.add("open");
  elements.overlay.classList.add("open");
  elements.bookPanel.setAttribute("aria-hidden", "false");
  document.querySelector("#menuButton").setAttribute("aria-expanded", "true");
}

function closeBooks() {
  elements.bookPanel.classList.remove("open");
  elements.overlay.classList.remove("open");
  elements.bookPanel.setAttribute("aria-hidden", "true");
  document.querySelector("#menuButton").setAttribute("aria-expanded", "false");
}

function currentReference(verseIndex = state.selectedVerseIndex) {
  const book = state.books[state.bookIndex];
  return `${book.name} ${state.chapterIndex + 1}:${verseIndex + 1}`;
}

function setReadingStatus(message, active = false) {
  elements.readingStatus.textContent = message;
  elements.readingStatus.classList.toggle("active", active);
}

function showReadingGoalCelebration(reference) {
  window.clearTimeout(state.readingCelebrationTimer);
  elements.readingCelebration.hidden = true;
  void elements.readingCelebration.offsetWidth;
  elements.readingCelebrationReference.textContent = `You finished ${reference}.`;
  elements.readingCelebration.hidden = false;
  state.readingCelebrationTimer = window.setTimeout(() => {
    elements.readingCelebration.hidden = true;
    state.readingCelebrationTimer = null;
  }, 3600);
}

function createUtterance(text) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = state.bedtimeMode
    ? Math.min(Number(elements.speechSpeed.value), 0.75)
    : Number(elements.speechSpeed.value);
  utterance.volume = state.quietMode ? 0 : Number(elements.speechVolume.value);
  const voices = speechSynthesis.getVoices();
  const selectedVoice = voices.find(voice => voice.voiceURI === elements.speechVoice.value);
  const automaticVoice = getPreferredEnglishVoice(voices);
  const voice = selectedVoice || automaticVoice;
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }
  return utterance;
}

function updateSpeechMediaSession(playbackState, title) {
  if (!("mediaSession" in navigator)) return;
  const mediaSession = navigator.mediaSession;
  if (title && "MediaMetadata" in window) {
    mediaSession.metadata = new MediaMetadata({
      title,
      artist: "Bible Highlight",
      album: "Bible reading"
    });
  } else if (playbackState === "none") {
    mediaSession.metadata = null;
  }
  mediaSession.playbackState = playbackState;
}

function configureSpeechMediaSession() {
  if (!("mediaSession" in navigator) || typeof navigator.mediaSession.setActionHandler !== "function") return;
  const actions = [
    ["play", resumeSpeech],
    ["pause", pauseSpeech],
    ["stop", stopSpeech]
  ];
  actions.forEach(([action, handler]) => {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch (error) {
      if (error.name !== "NotSupportedError") throw error;
    }
  });
}

function loadReadingSettings() {
  const savedVolume = localStorage.getItem("bibleSpeechVolume");
  const volume = savedVolume === null ? 1 : Number(savedVolume);
  elements.speechVolume.value = Number.isFinite(volume)
    ? String(Math.max(0, Math.min(1, volume)))
    : "1";
  elements.speechVolumeValue.value = `${Math.round(Number(elements.speechVolume.value) * 100)}%`;
  state.quietMode = localStorage.getItem("bibleQuietMode") === "true";
  state.bedtimeMode = localStorage.getItem("bibleBedtimeMode") === "true";
  const savedDarkMode = localStorage.getItem("bibleDarkMode");
  state.darkMode = savedDarkMode === null
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : savedDarkMode === "true";
  const savedKidsMode = localStorage.getItem("bibleKidsMode") === "true";
  let hasParentPin = false;
  let parentPinError = null;
  try {
    hasParentPin = Boolean(getParentPinRecord());
  } catch (error) {
    parentPinError = error;
  }
  state.kidsMode = savedKidsMode && hasParentPin;
  elements.parentPinControl.hidden = !hasParentPin;
  if (savedKidsMode && !hasParentPin) {
    localStorage.setItem("bibleKidsMode", "false");
    setReadingStatus(
      parentPinError
        ? parentPinError.message
        : "Kids Mode was turned off because it needs a parent PIN. Enable it again to set one.",
      true
    );
  }
  elements.quietMode.checked = state.quietMode;
  elements.bedtimeMode.checked = state.bedtimeMode;
  elements.darkMode.checked = state.darkMode;
  elements.kidsMode.checked = state.kidsMode;
  elements.kidsPractice.checked = false;
  elements.sleepTimer.value = localStorage.getItem("bibleSleepTimer") || "0";
  const backgroundDefaultMigrationKey = "bibleWelcomeBackgroundDefaultMigrated";
  const savedBackgroundTheme = localStorage.getItem("bibleBackgroundTheme");
  let backgroundTheme = savedBackgroundTheme || "welcome";
  if (localStorage.getItem(backgroundDefaultMigrationKey) !== "true") {
    if (!savedBackgroundTheme || savedBackgroundTheme === "plain") {
      backgroundTheme = "welcome";
    }
    localStorage.setItem(backgroundDefaultMigrationKey, "true");
  }
  applyBackgroundTheme(backgroundTheme);
  applyDarkMode(state.darkMode);
  document.body.classList.toggle("bedtime-mode", state.bedtimeMode);
  document.body.classList.toggle("kids-mode", state.kidsMode);
  elements.speechControls.open = state.kidsMode || !compactSpeechControls.matches;
}

function getParentPinRecord() {
  const stored = localStorage.getItem(PARENT_PIN_STORAGE_KEY);
  if (!stored) return null;

  let record;
  try {
    record = JSON.parse(stored);
  } catch {
    throw new Error("The saved parent PIN is damaged. Clear this site's browser data to reset it.");
  }
  if (
    !record ||
    record.version !== 1 ||
    !Number.isInteger(record.iterations) ||
    record.iterations < 100000 ||
    record.iterations > 500000 ||
    typeof record.salt !== "string" ||
    !/^[0-9a-f]{32}$/i.test(record.salt) ||
    typeof record.hash !== "string" ||
    !/^[0-9a-f]{64}$/i.test(record.hash)
  ) {
    throw new Error("The saved parent PIN is invalid. Clear this site's browser data to reset it.");
  }
  return { ...record, salt: record.salt.toLowerCase(), hash: record.hash.toLowerCase() };
}

function bytesToHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

async function hashParentPin(pin, salt, iterations = PARENT_PIN_ITERATIONS) {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error("Secure PIN storage is unavailable in this browser. Use the site over HTTPS.");
  }
  const keyMaterial = await window.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const hashBuffer = await window.crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt: typeof salt === "string" ? hexToBytes(salt) : salt,
    iterations,
    hash: "SHA-256"
  }, keyMaterial, 256);
  return bytesToHex(new Uint8Array(hashBuffer));
}

function parentPinHashesMatch(first, second) {
  if (first.length !== second.length) return false;
  let difference = 0;
  for (let index = 0; index < first.length; index += 1) {
    difference |= first.charCodeAt(index) ^ second.charCodeAt(index);
  }
  return difference === 0;
}

async function saveParentPin(pin) {
  if (!window.crypto || !window.crypto.getRandomValues) {
    throw new Error("Secure PIN storage is unavailable in this browser. Use the site over HTTPS.");
  }
  const salt = new Uint8Array(16);
  window.crypto.getRandomValues(salt);
  const saltHex = bytesToHex(salt);
  const hash = await hashParentPin(pin, salt);
  localStorage.setItem(PARENT_PIN_STORAGE_KEY, JSON.stringify({
    version: 1,
    iterations: PARENT_PIN_ITERATIONS,
    salt: saltHex,
    hash
  }));
}

function requestParentPin(action, requestedMode = null) {
  let record;
  try {
    record = getParentPinRecord();
  } catch (error) {
    setReadingStatus(error.message, true);
    return;
  }
  parentPinMode = requestedMode || (record ? "verify" : "setup");
  if (parentPinMode === "verify" && !record) {
    setReadingStatus("Set a parent PIN before using Kids Mode.", true);
    return;
  }

  parentPinAction = action;
  const isSetup = parentPinMode === "setup";
  elements.parentPinHeading.textContent = isSetup ? "Set a parent PIN" : "Parent PIN required";
  elements.parentPinDescription.textContent = isSetup
    ? "Choose a 4–8 digit PIN. A salted hash is saved only on this device; this lock helps prevent casual changes and does not replace adult supervision."
    : "Enter the parent PIN to open settings or switch off Kids Mode.";
  elements.parentPinInput.autocomplete = isSetup ? "new-password" : "current-password";
  elements.parentPinConfirmField.hidden = !isSetup;
  elements.parentPinConfirmInput.required = isSetup;
  elements.parentPinSubmit.textContent = isSetup ? "Save PIN" : "Unlock settings";
  elements.parentPinStatus.textContent = "";
  elements.parentPinStatus.classList.remove("error");
  elements.parentPinForm.reset();
  elements.parentPinDialog.showModal();
  elements.parentPinInput.focus();
}

function registerParentPinFailure() {
  const savedFailures = Number(localStorage.getItem(PARENT_PIN_FAILURES_KEY) || "0");
  const failures = (Number.isInteger(savedFailures) && savedFailures >= 0 ? savedFailures : 0) + 1;
  if (failures >= 5) {
    localStorage.removeItem(PARENT_PIN_FAILURES_KEY);
    localStorage.setItem(PARENT_PIN_LOCK_KEY, String(Date.now() + 30000));
    return 30;
  }
  localStorage.setItem(PARENT_PIN_FAILURES_KEY, String(failures));
  return 0;
}

function clearParentPinFailures() {
  localStorage.removeItem(PARENT_PIN_FAILURES_KEY);
  localStorage.removeItem(PARENT_PIN_LOCK_KEY);
}

function applyKidsMode(enabled) {
  state.kidsMode = enabled;
  elements.kidsMode.checked = enabled;
  localStorage.setItem("bibleKidsMode", String(enabled));
  recordFamilyActivity("setting", null, "Kids Mode", enabled ? "On" : "Off");
  document.body.classList.toggle("kids-mode", enabled);
  elements.speechControls.open = enabled || !compactSpeechControls.matches;
  if (enabled) elements.settingsDialog.close();
  setReadingStatus(enabled
    ? "Kids Mode is on. Tap any verse to hear it read aloud."
    : "Kids Mode is off.");
}

function applyDarkMode(enabled) {
  state.darkMode = enabled;
  document.body.classList.toggle("dark-mode", enabled);
  elements.darkMode.checked = enabled;
  elements.themeButton.textContent = enabled ? "☀" : "☾";
  elements.themeButton.setAttribute("aria-label", enabled ? "Switch to light mode" : "Switch to dark mode");
  elements.themeButton.title = enabled ? "Switch to light mode" : "Switch to dark mode";
  localStorage.setItem("bibleDarkMode", String(enabled));
}

function setOwnerStatus(message, isError = false) {
  elements.ownerStatus.textContent = message;
  elements.ownerStatus.classList.toggle("error", isError);
}

function readLocalAnnouncements() {
  const saved = localStorage.getItem(LOCAL_ANNOUNCEMENTS_KEY);
  if (saved === null) return [];

  const announcements = JSON.parse(saved);
  if (!Array.isArray(announcements) || announcements.some(update =>
    !update
    || typeof update.id !== "string"
    || typeof update.title !== "string"
    || !update.title.trim()
    || update.title.length > 120
    || typeof update.body !== "string"
    || !update.body.trim()
    || update.body.length > 3000
    || typeof update.created_at !== "string"
    || !Number.isFinite(Date.parse(update.created_at))
  )) {
    throw new Error("Saved local announcements are invalid. Remove the local announcement data and try again.");
  }
  return announcements;
}

function saveLocalAnnouncements(announcements) {
  localStorage.setItem(LOCAL_ANNOUNCEMENTS_KEY, JSON.stringify(announcements));
}

function enableLocalAnnouncementMode(message = "Local-only announcement mode is active.") {
  localAnnouncementMode = true;
  ownerAuthenticated = false;
  elements.newYearCountdownTestPanel.hidden = true;
  elements.ownerLoginForm.hidden = true;
  elements.ownerWorkspace.hidden = false;
  elements.localAnnouncementNotice.hidden = false;
  elements.ownerEventPanel.hidden = true;
  elements.ownerUpdateProgressPanel.hidden = true;
  elements.refreshAnnouncementCounts.hidden = true;
  elements.ownerSignOut.hidden = true;
  setOwnerStatus(message);
}

function renderLocalAnnouncements() {
  const announcements = readLocalAnnouncements().sort((first, second) =>
    Date.parse(second.created_at) - Date.parse(first.created_at)
  );
  elements.updatesSection.hidden = announcements.length === 0;
  elements.updatesStatus.textContent = announcements.length
    ? "These announcements are saved only in this browser."
    : "";
  elements.publicUpdatesList.replaceChildren(...announcements.map(update => renderUpdate(update)));
  elements.ownerUpdatesList.replaceChildren(...announcements.map(update => renderUpdate(update, true, 0, false)));
}

function renderUpdate(update, allowDelete = false, clickCount = 0, showClickCount = allowDelete) {
  const article = document.createElement(allowDelete ? "div" : "article");
  article.className = allowDelete ? "owner-update-item" : "public-update";
  const content = document.createElement("div");
  content.className = "update-content";
  const title = document.createElement(allowDelete ? "strong" : "h3");
  title.textContent = update.title;
  const body = document.createElement("p");
  body.textContent = update.body;
  const time = document.createElement("time");
  time.dateTime = update.created_at;
  const date = new Date(update.created_at);
  time.textContent = Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
  content.append(title, body, time);
  if (allowDelete && showClickCount) {
    const clicks = document.createElement("p");
    clicks.className = "announcement-click-count";
    clicks.textContent = clickCount === null
      ? "Notification click count unavailable"
      : `Notification clicks from devices: ${clickCount}`;
    content.appendChild(clicks);
  }
  article.appendChild(content);

  if (allowDelete) {
    const removeButton = document.createElement("button");
    removeButton.className = "owner-update-delete";
    removeButton.type = "button";
    removeButton.dataset.deleteUpdate = update.id;
    removeButton.textContent = "Delete";
    article.appendChild(removeButton);
  }
  return article;
}

function setUpdateProgressUnavailable(message) {
  const progress = document.querySelector("#updateFeatureProgress");
  const percent = document.querySelector("#updateFeatureProgressPercent");
  const note = document.querySelector("#updateFeatureProgressNote");
  if (!progress || !percent || !note) {
    throw new Error("The 2027 update progress display is missing required elements.");
  }
  progress.removeAttribute("value");
  percent.textContent = "—";
  note.textContent = message;
  if (elements.ownerUpdateProgressInput) elements.ownerUpdateProgressInput.value = "";
}

function renderUpdateProgress(value) {
  const progress = document.querySelector("#updateFeatureProgress");
  const percent = document.querySelector("#updateFeatureProgressPercent");
  const note = document.querySelector("#updateFeatureProgressNote");
  if (!progress || !percent || !note) {
    throw new Error("The 2027 update progress display is missing required elements.");
  }
  if (!Number.isInteger(value) || value < 0 || value > 100) {
    throw new Error("The saved 2027 progress must be a whole number from 0 to 100.");
  }
  progress.value = value;
  progress.textContent = `${value}%`;
  percent.textContent = `${value}%`;
  note.textContent = `The owner can set this value manually. Each new announcement adds ${UPDATE_PROGRESS_PER_ANNOUNCEMENT} points, up to 100%.`;
}

async function load2027UpdateProgress() {
  const { data, error } = await supabaseClient
    .from("new_year_update_progress")
    .select("percent")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("2027 progress has not been configured. Run supabase/setup.sql.");

  const value = data.percent;
  renderUpdateProgress(value);
  elements.ownerUpdateProgressInput.value = String(value);
  return value;
}

async function increment2027UpdateProgress() {
  const { data, error } = await supabaseClient.rpc("increment_2027_update_progress");
  if (error) throw error;
  const value = data;
  renderUpdateProgress(value);
  elements.ownerUpdateProgressInput.value = String(value);
  return value;
}

async function loadSiteUpdates(includeClickCounts = false) {
  if (localAnnouncementMode || !supabaseClient) {
    try {
      renderLocalAnnouncements();
    } catch (error) {
      elements.updatesSection.hidden = true;
      elements.updatesStatus.textContent = "";
      elements.publicUpdatesList.replaceChildren();
      elements.ownerUpdatesList.replaceChildren();
      setOwnerStatus(`Local announcements could not be loaded: ${error.message}`, true);
    }
    return;
  }

  elements.updatesSection.hidden = true;
  const { data, error } = await supabaseClient
    .from("site_updates")
    .select("id,title,body,created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    const errorMessage = String(error.message || "");
    const missingSetup = error.code === "PGRST205"
      || errorMessage.includes("public.site_updates")
      || errorMessage.includes("public.public_site_updates")
      || errorMessage.includes("public_site_updates")
      || errorMessage.includes("Could not find the table");
    if (missingSetup) {
      enableLocalAnnouncementMode("The Supabase announcements table is missing. Local-only announcements are available in this browser.");
      try {
        renderLocalAnnouncements();
      } catch (localError) {
        elements.updatesSection.hidden = true;
        elements.updatesStatus.textContent = "";
        elements.publicUpdatesList.replaceChildren();
        elements.ownerUpdatesList.replaceChildren();
        setOwnerStatus(`Local announcements could not be loaded: ${localError.message}`, true);
      }
    } else {
      elements.updatesStatus.textContent = "Announcements are temporarily unavailable.";
      if (includeClickCounts) {
        setOwnerStatus("Announcements could not be loaded.", true);
      }
    }
    return;
  }

  elements.updatesSection.hidden = false;
  elements.updatesStatus.textContent = data.length ? "" : "There are no announcements yet.";
  elements.publicUpdatesList.replaceChildren(...data.map(update => renderUpdate(update)));
  let clickCounts = new Map();
  let clickCountsUnavailable = false;
  if (includeClickCounts) {
    const { data: countRows, error: countError } = await supabaseClient.rpc("owner_announcement_click_counts");
    if (countError) {
      setOwnerStatus(`Announcement click counts could not be loaded: ${countError.message}`, true);
      clickCountsUnavailable = true;
    } else {
      clickCounts = new Map(countRows.map(row => [row.announcement_id, Number(row.click_count)]));
    }
  }
  elements.ownerUpdatesList.replaceChildren(...data.map(update => renderUpdate(
    update,
    true,
    clickCountsUnavailable ? null : clickCounts.get(update.id) || 0
  )));
}

async function loadOwnerEventReminder(userId) {
  const { data, error } = await supabaseClient
    .from("owner_event_reminders")
    .select("title,details,event_at,lead_minutes")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;

  const legacyEvent = data ? null : JSON.parse(localStorage.getItem("ownerBibleEvent") || "null");
  elements.eventTitle.value = data ? data.title : legacyEvent && typeof legacyEvent.title === "string" ? legacyEvent.title : "";
  elements.eventDetails.value = data ? data.details : legacyEvent && typeof legacyEvent.details === "string" ? legacyEvent.details : "";
  elements.eventLeadTime.value = data ? String(data.lead_minutes) : "15";
  if (!data) {
    elements.eventDate.value = legacyEvent && typeof legacyEvent.date === "string" ? legacyEvent.date : "";
    elements.eventTime.value = legacyEvent && typeof legacyEvent.time === "string" ? legacyEvent.time : "";
    return;
  }

  const eventAt = new Date(data.event_at);
  if (Number.isNaN(eventAt.getTime())) {
    throw new Error("The saved event date is invalid.");
  }
  const pad = value => String(value).padStart(2, "0");
  elements.eventDate.value = `${eventAt.getFullYear()}-${pad(eventAt.getMonth() + 1)}-${pad(eventAt.getDate())}`;
  elements.eventTime.value = `${pad(eventAt.getHours())}:${pad(eventAt.getMinutes())}`;
}

async function updateOwnerSession(session) {
  if (localAnnouncementMode) {
    enableLocalAnnouncementMode();
    await loadSiteUpdates(true);
    return;
  }

  const user = session && session.user;
  const isOwner = Boolean(
    user &&
    typeof user.email === "string" &&
    user.email.toLowerCase() === OWNER_EMAIL &&
    user.email_confirmed_at
  );
  ownerAuthenticated = isOwner;
  elements.newYearCountdownTestPanel.hidden = !isOwner;
  if (!isOwner && localStorage.getItem("newYearCountdownTestMode") === "true") {
    if (resetNewYearCountdownTestState) resetNewYearCountdownTestState();
  }
  if (refreshNewYearCountdown) refreshNewYearCountdown();
  elements.ownerLoginForm.hidden = isOwner;
  elements.ownerWorkspace.hidden = !isOwner;

  if (isOwner) {
    setOwnerStatus(`Signed in as ${user.email}.`);
    try {
      await load2027UpdateProgress();
    } catch (error) {
      setOwnerStatus(`2027 update progress could not be loaded: ${error.message}`, true);
    }
    try {
      await loadOwnerEventReminder(user.id);
    } catch (error) {
      setOwnerStatus(`Private event reminder could not be loaded: ${error.message}`, true);
    }
    await loadSiteUpdates(true);
  } else if (user && user.email) {
    setOwnerStatus("This account is not authorized for the owner panel.", true);
  }
}

async function initializeOwnerFeatures() {
  elements.ownerLoginHint.textContent = `Sign in with ${OWNER_EMAIL}.`;
  const config = window.BIBLE_SUPABASE_CONFIG;
  if (!config || !config.url || !config.anonKey) {
    if (resetNewYearCountdownTestState) resetNewYearCountdownTestState();
    setUpdateProgressUnavailable("2027 progress is unavailable until Supabase is configured.");
    enableLocalAnnouncementMode("Supabase is not configured. You can create announcements saved only in this browser.");
    await loadSiteUpdates();
    return;
  }

  try {
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    const familyAuthCallback = new URLSearchParams(window.location.search).get("family_auth") === "1";
    supabaseClient = createClient(config.url, config.anonKey, {
      auth: { detectSessionInUrl: !familyAuthCallback }
    });
    try {
      await load2027UpdateProgress();
    } catch (error) {
      setUpdateProgressUnavailable(`2027 progress could not be loaded: ${error.message}`);
    }
    elements.updatesSection.hidden = true;
    await loadSiteUpdates();
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    await updateOwnerSession(data.session);
    supabaseClient.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        updateOwnerSession(session).catch(error => {
          setOwnerStatus(`Owner session could not be checked: ${error.message}`, true);
        });
      }, 0);
    });
  } catch (error) {
    if (resetNewYearCountdownTestState) resetNewYearCountdownTestState();
    setUpdateProgressUnavailable(`2027 progress could not be loaded: ${error.message}`);
    setOwnerStatus(`Owner tools could not connect: ${error.message}`, true);
  }
}

function setFamilyStatus(message, isError = false) {
  elements.familyStatus.textContent = message;
  elements.familyStatus.classList.toggle("error", isError);
}

async function getFamilyClient() {
  if (familyClient) return familyClient;
  const config = window.BIBLE_SUPABASE_CONFIG;
  if (!config || !config.url || !config.anonKey) {
    throw new Error("Set up Supabase first. See supabase/setup.md.");
  }
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  familyClient = createClient(config.url, config.anonKey, {
    auth: {
      storageKey: "bible-family-account-auth",
      detectSessionInUrl: new URLSearchParams(window.location.search).get("family_auth") === "1"
    }
  });
  return familyClient;
}

async function getFamilyUser(client) {
  const { data, error } = await client.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("Sign in to the parent account first.");
  return data.user;
}

function setFamilyChildStatus(message, isError = false) {
  elements.familyChildStatus.textContent = message;
  elements.familyChildStatus.classList.toggle("error", isError);
}

async function getFamilyChildClient() {
  if (familyChildClient) return familyChildClient;
  const config = window.BIBLE_SUPABASE_CONFIG;
  if (!config || !config.url || !config.anonKey) {
    throw new Error("Set up Supabase first. See supabase/setup.md.");
  }
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  familyChildClient = createClient(config.url, config.anonKey, {
    auth: {
      storageKey: "bible-family-child-device-auth",
      detectSessionInUrl: false
    }
  });
  return familyChildClient;
}

async function getFamilyChildUser(client) {
  const { data, error } = await client.auth.getUser();
  if (error) throw error;
  if (!data.user || data.user.is_anonymous !== true) {
    throw new Error("Link this device to a child profile first.");
  }
  return data.user;
}

async function loadFamilyChildDevice() {
  try {
    const client = await getFamilyChildClient();
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) {
      elements.enableFamilyChildReminder.hidden = true;
      elements.familyChildLinkForm.hidden = false;
      return;
    }
    const user = await getFamilyChildUser(client);
    const { data: device, error: deviceError } = await client.from("family_child_devices")
      .select("child_id").eq("device_user_id", user.id).maybeSingle();
    if (deviceError) throw deviceError;
    if (!device) {
      elements.enableFamilyChildReminder.hidden = true;
      elements.familyChildLinkForm.hidden = false;
      if (familyChildProfileName) {
        activeFamilyChildId = "";
        familyChildProfileName = "";
        localStorage.removeItem("bibleFamilyChildId");
      }
      setFamilyChildStatus("This device is not linked to a child profile. Enter a one-time code to link it.");
      return;
    }
    const { data: child, error: childError } = await client.from("family_children")
      .select("id,name,reminder_enabled,reminder_time,timezone,push_subscription")
      .eq("id", device.child_id).maybeSingle();
    if (childError) throw childError;
    if (!child) throw new Error("The linked child profile is unavailable.");
    const deviceTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    if (child.timezone !== deviceTimezone) {
      const { error } = await client.from("family_children")
        .update({ timezone: deviceTimezone }).eq("id", child.id);
      if (error) throw error;
    }
    activeFamilyChildId = child.id;
    familyChildProfileName = child.name;
    familyChildNotificationsEnabled = Boolean(child.push_subscription);
    localStorage.setItem("bibleFamilyChildId", child.id);
    elements.familyChildLinkForm.hidden = true;
    elements.enableFamilyChildReminder.hidden = false;
    elements.enableFamilyChildReminder.textContent = familyChildNotificationsEnabled
      ? "Turn off reading notifications on this device"
      : "Enable reading notifications on this device";
    setFamilyChildStatus(
      `${child.name}'s device is linked. Completed narrated readings and app-setting changes are visible to the parent. ` +
      (child.reminder_enabled
        ? `The daily reminder is set for ${child.reminder_time}.`
        : "The parent has not set a daily reminder yet.")
    );
  } catch (error) {
    setFamilyChildStatus(`Child device setup could not be checked: ${error.message}`, true);
  }
}

async function recordFamilyActivity(activityType, reference = null, settingName = null, settingValue = null) {
  if (!activeFamilyChildId) return;
  try {
    let client = await getFamilyClient();
    let { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session || sessionData.session.user.is_anonymous) {
      client = await getFamilyChildClient();
      ({ data: sessionData, error: sessionError } = await client.auth.getSession());
      if (sessionError) throw sessionError;
      if (!sessionData.session) return;
      await getFamilyChildUser(client);
    }
    const { error } = await client.from("family_activity").insert({
      child_id: activeFamilyChildId,
      activity_type: activityType,
      reference,
      setting_name: settingName,
      setting_value: settingValue
    });
    if (error) throw error;
  } catch (error) {
    console.error("Child activity could not be saved:", error);
    setFamilyStatus(`Child activity could not be saved: ${error.message}`, true);
  }
}

function renderFamilyChildren(children, activityRows, linkedDevices = []) {
  elements.familyChildrenList.replaceChildren();
  if (!children.length) {
    const empty = document.createElement("p");
    empty.className = "settings-help";
    empty.textContent = "Add a child profile to set reading reminders and review activity.";
    elements.familyChildrenList.appendChild(empty);
    return;
  }

  const activityByChild = new Map();
  const deviceByChild = new Map(linkedDevices.map(device => [device.child_id, device]));
  for (const activity of activityRows) {
    if (!activityByChild.has(activity.child_id)) activityByChild.set(activity.child_id, []);
    activityByChild.get(activity.child_id).push(activity);
  }

  for (const child of children) {
    const card = document.createElement("article");
    card.className = "family-child-card";
    const heading = document.createElement("h3");
    heading.textContent = child.name;
    const summary = document.createElement("p");
    summary.className = "settings-help";
    summary.textContent = child.reminder_enabled
      ? `Daily reminder: ${child.reminder_time} (${child.timezone}).`
      : "Daily reminder is off.";
    if (deviceByChild.has(child.id)) summary.textContent += " One child device is linked.";
    card.append(heading, summary);

    const actions = document.createElement("div");
    actions.className = "family-child-actions";
    const useButton = document.createElement("button");
    useButton.type = "button";
    useButton.textContent = activeFamilyChildId === child.id ? "Selected on this device" : "Use on this device";
    useButton.disabled = activeFamilyChildId === child.id;
    useButton.addEventListener("click", () => {
      activeFamilyChildId = child.id;
      localStorage.setItem("bibleFamilyChildId", child.id);
      setFamilyStatus(`${child.name} is selected on this device. Reading and setting changes will be visible to the parent.`);
      loadFamilyDashboard();
    });

    const reminderTime = document.createElement("input");
    reminderTime.type = "time";
    reminderTime.value = child.reminder_time;
    reminderTime.max = "22:59";
    reminderTime.setAttribute("aria-label", `Daily reading time for ${child.name}`);
    const enableReminder = document.createElement("button");
    enableReminder.type = "button";
    enableReminder.className = "primary-action";
    enableReminder.textContent = child.reminder_enabled ? "Update reminder" : "Set reminder";
    enableReminder.addEventListener("click", async () => {
      enableReminder.disabled = true;
      try {
        const user = await getFamilyUser(familyClient);
        if (!reminderTime.value || reminderTime.value >= "23:00") {
          throw new Error("Choose a reminder time before 11:00 PM so the missed-reading alert can follow it.");
        }
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        const { error } = await familyClient.from("family_children").update({
          reminder_enabled: true,
          reminder_time: reminderTime.value,
          timezone
        }).eq("id", child.id).eq("parent_user_id", user.id);
        if (error) throw error;
        setFamilyStatus(`Daily reading reminder saved for ${child.name} at ${reminderTime.value}. Enable notifications on the child's device too.`);
        await loadFamilyDashboard();
      } catch (error) {
        setFamilyStatus(`Reminder could not be saved: ${error.message}`, true);
      } finally {
        enableReminder.disabled = false;
      }
    });

    const disableReminder = document.createElement("button");
    disableReminder.type = "button";
    disableReminder.textContent = "Turn off daily reminder";
    disableReminder.hidden = !child.reminder_enabled;
    disableReminder.addEventListener("click", async () => {
      disableReminder.disabled = true;
      try {
        const user = await getFamilyUser(familyClient);
        const { error } = await familyClient.from("family_children").update({
          reminder_enabled: false
        }).eq("id", child.id).eq("parent_user_id", user.id);
        if (error) throw error;
        setFamilyStatus(`Daily reading reminders are off for ${child.name}.`);
        await loadFamilyDashboard();
      } catch (error) {
        setFamilyStatus(`Reminder could not be turned off: ${error.message}`, true);
      } finally {
        disableReminder.disabled = false;
      }
    });

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "family-child-remove";
    removeButton.textContent = "Delete profile";
    removeButton.addEventListener("click", async () => {
      if (!window.confirm(`Delete ${child.name}'s profile and its saved activity?`)) return;
      removeButton.disabled = true;
      try {
        const user = await getFamilyUser(familyClient);
        const { error } = await familyClient.from("family_children")
          .delete().eq("id", child.id).eq("parent_user_id", user.id);
        if (error) throw error;
        if (activeFamilyChildId === child.id) {
          activeFamilyChildId = "";
          localStorage.removeItem("bibleFamilyChildId");
        }
        setFamilyStatus(`${child.name}'s profile and activity were deleted.`);
        await loadFamilyDashboard();
      } catch (error) {
        setFamilyStatus(`Profile could not be deleted: ${error.message}`, true);
        removeButton.disabled = false;
      }
    });
    actions.append(useButton, reminderTime, enableReminder, disableReminder, removeButton);
    card.appendChild(actions);

    const generateCode = document.createElement("button");
    generateCode.type = "button";
    generateCode.className = "family-device-code";
    generateCode.textContent = "Create one-time child-device code";
    const codeMessage = document.createElement("p");
    codeMessage.className = "account-setup-note";
    codeMessage.hidden = true;
    generateCode.addEventListener("click", async () => {
      generateCode.disabled = true;
      try {
        const user = await getFamilyUser(familyClient);
        const randomBytes = new Uint8Array(6);
        window.crypto.getRandomValues(randomBytes);
        const code = Array.from(randomBytes, byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
        const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
        const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
        const { error } = await familyClient.from("family_device_links").insert({
          token_hash: tokenHash,
          child_id: child.id,
          parent_user_id: user.id,
          expires_at: expiresAt
        });
        if (error) throw error;
        codeMessage.hidden = false;
        codeMessage.textContent = `One-time code: ${code}. Enter it on the child's device within 30 minutes.`;
        setFamilyStatus(`Created a one-time device code for ${child.name}.`);
      } catch (error) {
        setFamilyStatus(`Device code could not be created: ${error.message}`, true);
      } finally {
        generateCode.disabled = false;
      }
    });
    card.append(generateCode, codeMessage);

    const linkedDevice = deviceByChild.get(child.id);
    if (linkedDevice) {
      const revokeDevice = document.createElement("button");
      revokeDevice.type = "button";
      revokeDevice.className = "family-device-code";
      revokeDevice.textContent = "Unlink child device";
      revokeDevice.addEventListener("click", async () => {
        if (!window.confirm(`Unlink the device for ${child.name}? It will stop recording activity and receiving reading reminders.`)) return;
        revokeDevice.disabled = true;
        try {
          const { error } = await familyClient.rpc("revoke_family_child_device", {
            target_child_id: child.id
          });
          if (error) throw error;
          setFamilyStatus(`${child.name}'s device was unlinked.`);
          await loadFamilyDashboard();
        } catch (error) {
          setFamilyStatus(`Child device could not be unlinked: ${error.message}`, true);
          revokeDevice.disabled = false;
        }
      });
      card.appendChild(revokeDevice);
    }

    const activityHeading = document.createElement("h4");
    activityHeading.textContent = "Recent activity";
    card.appendChild(activityHeading);
    const activityList = document.createElement("ul");
    activityList.className = "family-activity-list";
    const rows = activityByChild.get(child.id) || [];
    if (!rows.length) {
      const empty = document.createElement("li");
      empty.textContent = "No reading or setting activity recorded yet.";
      activityList.appendChild(empty);
    }
    rows.slice(0, 20).forEach(activity => {
      const item = document.createElement("li");
      const happened = new Date(activity.created_at);
      const date = Number.isNaN(happened.getTime()) ? "" : `${happened.toLocaleString()}: `;
      item.textContent = activity.activity_type === "reading"
        ? `${date}Read ${activity.reference}${activity.setting_value ? ` (${activity.setting_value})` : ""}`
        : `${date}Changed ${activity.setting_name} to ${activity.setting_value}`;
      activityList.appendChild(item);
    });
    card.appendChild(activityList);
    elements.familyChildrenList.appendChild(card);
  }
}

async function loadFamilyDashboard() {
  try {
    const client = await getFamilyClient();
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    const user = sessionData.session && sessionData.session.user;
    elements.familyLoginForm.hidden = Boolean(user);
    elements.familyWorkspace.hidden = !user;
    if (!user) {
      setFamilyStatus("Sign in to create child profiles.");
      return;
    }
    if (new URLSearchParams(window.location.search).get("family_auth") === "1") {
      window.history.replaceState(null, "", SHARE_URL);
    }

    const [{ data: children, error: childrenError }, { data: parentPush, error: pushError }] = await Promise.all([
      client.from("family_children")
        .select("id,name,reminder_enabled,reminder_time,timezone")
        .eq("parent_user_id", user.id)
        .order("created_at", { ascending: true }),
      client.from("family_parent_push_subscriptions")
        .select("parent_user_id")
        .eq("parent_user_id", user.id)
        .maybeSingle()
    ]);
    if (childrenError) throw childrenError;
    if (pushError) throw pushError;
    let linkedDevices = [];
    if (children.length) {
      const { data, error } = await client.from("family_child_devices")
        .select("child_id,device_user_id")
        .in("child_id", children.map(child => child.id));
      if (error) throw error;
      linkedDevices = data;
    }
    familyParentAlertsEnabled = Boolean(parentPush);
    elements.enableFamilyParentAlerts.textContent = familyParentAlertsEnabled
      ? "Turn off missed-reading alerts on this device"
      : "Enable missed-reading alerts on this device";

    let activityRows = [];
    if (children.length) {
      const results = await Promise.all(children.map(child => client.from("family_activity")
        .select("child_id,activity_type,reference,setting_name,setting_value,created_at")
        .eq("child_id", child.id)
        .order("created_at", { ascending: false })
        .limit(20)));
      for (const result of results) {
        if (result.error) throw result.error;
        activityRows.push(...result.data);
      }
    }
    if (activeFamilyChildId && !children.some(child => child.id === activeFamilyChildId)) {
      activeFamilyChildId = "";
      localStorage.removeItem("bibleFamilyChildId");
    }
    renderFamilyChildren(children, activityRows, linkedDevices);
    elements.familyEmail.value = user.email || "";
    setFamilyStatus(`Signed in as ${user.email}.`);
  } catch (error) {
    setFamilyStatus(`Parent dashboard could not be loaded: ${error.message}`, true);
  }
}

function setReadingReminderStatus(message, isError = false) {
  elements.readingReminderStatus.textContent = message;
  elements.readingReminderStatus.classList.toggle("error", isError);
}

function setAnnouncementNotificationsStatus(message, isError = false) {
  elements.announcementNotificationsStatus.textContent = message;
  elements.announcementNotificationsStatus.classList.toggle("error", isError);
}

function setAnnouncementNotificationsToggle(enabled) {
  elements.announcementNotificationsToggle.setAttribute("aria-pressed", enabled ? "true" : "false");
  elements.announcementNotificationsToggle.classList.toggle("on", enabled);
  elements.announcementNotificationsToggle.textContent = enabled ? "Turn off announcements" : "Turn on announcements";
}

async function getReminderClient() {
  const config = window.BIBLE_SUPABASE_CONFIG;
  if (!config || !config.url || !config.anonKey) {
    throw new Error("Set up the Supabase project first. See supabase/setup.md.");
  }
  if (reminderClient) return reminderClient;

  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  reminderClient = createClient(config.url, config.anonKey, {
    auth: {
      storageKey: "bible-reading-reminder-auth",
      detectSessionInUrl: false
    }
  });
  return reminderClient;
}

async function getReminderUser(client) {
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  if (sessionData.session) return sessionData.session.user;

  const { data, error } = await client.auth.signInAnonymously();
  if (error) throw error;
  if (!data.user) throw new Error("Supabase did not create a reminder account.");
  return data.user;
}

function decodeVapidPublicKey(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const raw = window.atob(padded);
  return Uint8Array.from(raw, character => character.charCodeAt(0));
}

async function getOrCreatePushSubscription(client = null, getUser = getReminderUser) {
  const siteConfig = window.BIBLE_SITE_CONFIG || {};
  if (!siteConfig.vapidPublicKey) {
    throw new Error("Add the VAPID public key to site-config.js first.");
  }
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("This browser does not support background notifications.");
  }
  if (!window.isSecureContext) {
    throw new Error("Notifications require the site to be open over HTTPS or localhost.");
  }

  let permission = Notification.permission;
  if (permission === "default") permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Allow notifications for this site in your browser settings, then try again.");
  }

  const applicationServerKey = decodeVapidPublicKey(siteConfig.vapidPublicKey);
  if (applicationServerKey.length !== 65) {
    throw new Error("The VAPID public key in site-config.js is invalid.");
  }
  const activeClient = client || await getReminderClient();
  const user = await getUser(activeClient);
  const registration = await navigator.serviceWorker.register("./service-worker.js");
  await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  const existingKey = subscription && subscription.options.applicationServerKey;
  if (subscription && existingKey) {
    const existingKeyBytes = new Uint8Array(existingKey);
    const keysMatch = existingKeyBytes.length === applicationServerKey.length &&
      existingKeyBytes.every((byte, index) => byte === applicationServerKey[index]);
    if (!keysMatch) {
      const unsubscribed = await subscription.unsubscribe();
      if (!unsubscribed) throw new Error("The existing browser subscription could not be replaced.");
      subscription = null;
    }
  }
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey
    });
  }
  return { client: activeClient, user, subscription };
}

async function initializeReadingReminder() {
  const siteConfig = window.BIBLE_SUPABASE_CONFIG;
  if (!siteConfig || !siteConfig.url || !siteConfig.anonKey) {
    setReadingReminderStatus("Set up Supabase and the VAPID public key to enable reminders.");
    return;
  }

  try {
    const client = await getReminderClient();
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (!data.session) {
      setReadingReminderStatus("No daily reminder is enabled on this device.");
      return;
    }

    const { data: reminder, error: reminderError } = await client
      .from("reading_reminders")
      .select("enabled, reminder_time")
      .eq("user_id", data.session.user.id)
      .maybeSingle();
    if (reminderError) throw reminderError;
    if (reminder && reminder.enabled) {
      elements.readingReminderTime.value = reminder.reminder_time;
      setReadingReminderStatus(`Daily reminder is on for ${reminder.reminder_time}.`);
    } else {
      setReadingReminderStatus("No daily reminder is enabled on this device.");
    }
  } catch (error) {
    setReadingReminderStatus(`Reminder setup could not be checked: ${error.message}`, true);
  }
}

async function initializeAnnouncementNotifications() {
  const config = window.BIBLE_SUPABASE_CONFIG;
  const siteConfig = window.BIBLE_SITE_CONFIG || {};
  if (!config || !config.url || !config.anonKey || !siteConfig.vapidPublicKey) {
    setAnnouncementNotificationsToggle(false);
    setAnnouncementNotificationsStatus("Set up Supabase and the VAPID public key to enable announcement notifications.");
    return;
  }
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    setAnnouncementNotificationsToggle(false);
    setAnnouncementNotificationsStatus("This browser does not support background notifications.");
    return;
  }
  if (Notification.permission === "denied") {
    setAnnouncementNotificationsToggle(false);
    setAnnouncementNotificationsStatus("Notifications are blocked for this site. Allow them in browser settings to enable alerts.", true);
    return;
  }

  try {
    const client = await getReminderClient();
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) {
      setAnnouncementNotificationsToggle(false);
      setAnnouncementNotificationsStatus("Announcement notifications are off on this device.");
      return;
    }

    const { data, error } = await client
      .from("announcement_subscriptions")
      .select("user_id")
      .eq("user_id", sessionData.session.user.id)
      .maybeSingle();
    if (error) throw error;
    setAnnouncementNotificationsToggle(Boolean(data));
    setAnnouncementNotificationsStatus(
      data ? "Announcement notifications are enabled on this device." : "Announcement notifications are off on this device."
    );
  } catch (error) {
    setAnnouncementNotificationsToggle(false);
    setAnnouncementNotificationsStatus(`Notification setup could not be checked: ${error.message}`, true);
  }
}

async function enableReadingReminder() {
  if (!elements.readingReminderTime.value) {
    throw new Error("Choose a daily reminder time.");
  }

  const { client, user, subscription } = await getOrCreatePushSubscription();

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const { error } = await client.from("reading_reminders").upsert({
    user_id: user.id,
    enabled: true,
    reminder_time: elements.readingReminderTime.value,
    timezone,
    subscription: subscription.toJSON()
  }, { onConflict: "user_id" });
  if (error) throw error;

  setReadingReminderStatus(`Daily reminder enabled for ${elements.readingReminderTime.value}.`);
  recordFamilyActivity("setting", null, "Daily reading reminder", `On at ${elements.readingReminderTime.value}`);
}

async function disableReadingReminder() {
  if (!reminderClient) {
    setReadingReminderStatus("No reminder account is saved on this device.");
    return;
  }
  const { data, error: sessionError } = await reminderClient.auth.getSession();
  if (sessionError) throw sessionError;
  if (!data.session) {
    setReadingReminderStatus("No reminder account is saved on this device.");
    return;
  }

  const { error } = await reminderClient
    .from("reading_reminders")
    .delete()
    .eq("user_id", data.session.user.id);
  if (error) throw error;

  await removePushSubscriptionIfUnused(reminderClient, data.session.user.id);
  setReadingReminderStatus("Daily reminder turned off.");
  recordFamilyActivity("setting", null, "Daily reading reminder", "Off");
}

async function removePushSubscriptionIfUnused(client, userId) {
  const [reminderResult, announcementResult] = await Promise.all([
    client.from("reading_reminders").select("user_id").eq("user_id", userId).maybeSingle(),
    client.from("announcement_subscriptions").select("user_id").eq("user_id", userId).maybeSingle()
  ]);
  if (reminderResult.error) throw reminderResult.error;
  if (announcementResult.error) throw announcementResult.error;
  if (reminderResult.data || announcementResult.data) return;

  if (window.BIBLE_SUPABASE_CONFIG && window.BIBLE_SUPABASE_CONFIG.url && window.BIBLE_SUPABASE_CONFIG.anonKey) {
    const familyAccessClient = await getFamilyClient();
    const { data: familySession, error: familySessionError } = await familyAccessClient.auth.getSession();
    if (familySessionError) throw familySessionError;
    if (familySession.session) {
      const familyUserId = familySession.session.user.id;
      const [childResult, parentPushResult] = await Promise.all([
        familyAccessClient.from("family_children")
          .select("id")
          .eq("parent_user_id", familyUserId)
          .not("push_subscription", "is", null)
          .limit(1),
        familyAccessClient.from("family_parent_push_subscriptions")
          .select("parent_user_id")
          .eq("parent_user_id", familyUserId)
          .maybeSingle()
      ]);
      if (childResult.error) throw childResult.error;
      if (parentPushResult.error) throw parentPushResult.error;
      if ((childResult.data && childResult.data.length) || parentPushResult.data) return;
    }

    const childAccessClient = await getFamilyChildClient();
    const { data: childSession, error: childSessionError } = await childAccessClient.auth.getSession();
    if (childSessionError) throw childSessionError;
    if (childSession.session) {
      const { data: device, error: deviceError } = await childAccessClient.from("family_child_devices")
        .select("child_id")
        .eq("device_user_id", childSession.session.user.id)
        .maybeSingle();
      if (deviceError) throw deviceError;
      if (device) {
        const { data: child, error: childError } = await childAccessClient.from("family_children")
          .select("id")
          .eq("id", device.child_id)
          .not("push_subscription", "is", null)
          .maybeSingle();
        if (childError) throw childError;
        if (child) return;
      }
    }
  }
  if (!supabaseClient) return;

  const { data: ownerData, error: ownerError } = await supabaseClient.auth.getUser();
  if (ownerError) throw ownerError;
  if (
    ownerData.user &&
    ownerData.user.email?.toLowerCase() === OWNER_EMAIL &&
    ownerData.user.email_confirmed_at
  ) {
    const { data: ownerEvent, error: eventError } = await supabaseClient
      .from("owner_event_reminders")
      .select("user_id")
      .is("sent_at", null)
      .gt("event_at", new Date().toISOString())
      .maybeSingle();
    if (eventError) throw eventError;
    if (ownerEvent) return;
  } else {
    return;
  }

  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = registration && await registration.pushManager.getSubscription();
  if (subscription) await subscription.unsubscribe();
}

async function enableAnnouncementNotifications() {
  const { client, user, subscription } = await getOrCreatePushSubscription();
  const { error } = await client.from("announcement_subscriptions").upsert({
    user_id: user.id,
    subscription: subscription.toJSON()
  }, { onConflict: "user_id" });
  if (error) throw error;

  setAnnouncementNotificationsToggle(true);
  setAnnouncementNotificationsStatus("Announcement notifications are enabled on this device.");
  recordFamilyActivity("setting", null, "Announcement notifications", "On");
}

async function disableAnnouncementNotifications() {
  const client = await getReminderClient();
  const { data, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  if (!data.session) {
    setAnnouncementNotificationsToggle(false);
    setAnnouncementNotificationsStatus("Announcement notifications are already off on this device.");
    return;
  }

  const userId = data.session.user.id;
  const { error } = await client
    .from("announcement_subscriptions")
    .delete()
    .eq("user_id", userId);
  if (error) throw error;

  await removePushSubscriptionIfUnused(client, userId);
  setAnnouncementNotificationsToggle(false);
  setAnnouncementNotificationsStatus("Announcement notifications turned off.");
  recordFamilyActivity("setting", null, "Announcement notifications", "Off");
}

function stopKidsPractice() {
  const wasEnabled = state.kidsPractice;
  state.kidsPractice = false;
  elements.kidsPractice.checked = false;
  if (wasEnabled) recordFamilyActivity("setting", null, "Kids Practice", "Off");
  if (state.kidsPracticeTimer !== null) {
    window.clearTimeout(state.kidsPracticeTimer);
    state.kidsPracticeTimer = null;
  }
}

function startKidsPractice() {
  if (!("speechSynthesis" in window)) {
    elements.kidsPractice.checked = false;
    setReadingStatus("Text-to-speech is not supported in this browser.");
    return;
  }

  state.kidsPractice = true;
  recordFamilyActivity("setting", null, "Kids Practice", "On");
  state.kidsPracticeTimer = window.setTimeout(() => {
    state.kidsPracticeTimer = null;
    stopSpeech(false);
    setReadingStatus("Kids Practice stopped automatically after 50 minutes.");
  }, 50 * 60 * 1000);
  speakChapter();
}

function applyBackgroundTheme(theme) {
  const themes = ["plain", "auto", "space", "cross", "jesus", "welcome", "new-year"];
  state.backgroundTheme = themes.includes(theme) ? theme : "plain";
  elements.backgroundTheme.value = state.backgroundTheme;
  document.body.classList.remove(
    "background-auto",
    "background-space",
    "background-cross",
    "background-jesus",
    "background-welcome",
    "background-new-year",
    "reading-scene-sea",
    "reading-scene-desert",
    "reading-scene-mountains",
    "reading-scene-city",
    "reading-scene-garden",
    "reading-scene-night",
    "reading-scene-village"
  );
  if (state.backgroundTheme === "auto") {
    document.body.classList.add("background-auto");
    updateReadingSceneBackground();
  } else if (state.backgroundTheme !== "plain") {
    document.body.classList.add(`background-${state.backgroundTheme}`);
  }
  localStorage.setItem("bibleBackgroundTheme", state.backgroundTheme);
}

function updateReadingSceneBackground(verseIndex = null) {
  if (state.backgroundTheme !== "auto") return;
  const book = state.books[state.bookIndex];
  const chapter = book && book.chapters[state.chapterIndex];
  const chapterPassage = Array.isArray(chapter) ? chapter.join(" ").toLowerCase() : "";
  const scenePatterns = {
    sea: /\b(sea|seas|waters|river|lake|boat|ship|fish|shore|waves|storm)\b/g,
    desert: /\b(wilderness|deserts?|egypt|sand|drought|thirst)\b/g,
    mountains: /\b(mountain|mount|hill|sinai|horeb|zion|olivet|rock)\b/g,
    city: /\b(jerusalem|jericho|bethlehem|nazareth|temple|city|cities|gate|walls)\b/g,
    garden: /\b(garden|eden|tree|trees|vineyard|vine|fruit|field|olive)\b/g,
    night: /\b(night|stars|star|moon|darkness|dream|dawn|sunrise)\b/g
  };
  const scorePassage = passage => Object.entries(scenePatterns).map(([scene, pattern]) => ({
    scene,
    score: (passage.match(pattern) || []).length
  })).reduce((best, current) =>
    current.score > best.score ? current : best, { scene: "", score: 0 });
  const chapterMatch = scorePassage(chapterPassage);
  const versePassage = Number.isInteger(verseIndex) && Array.isArray(chapter)
    ? (chapter[verseIndex] || "").toLowerCase()
    : "";
  const verseMatch = versePassage ? scorePassage(versePassage) : null;
  const bestMatch = verseMatch && verseMatch.score > 0 ? verseMatch : chapterMatch;
  const fallbackScene = state.bookIndex < 39 ? "desert" : "village";
  const scene = bestMatch.score > 0 ? bestMatch.scene : fallbackScene;
  const sceneClasses = [
    "reading-scene-sea",
    "reading-scene-desert",
    "reading-scene-mountains",
    "reading-scene-city",
    "reading-scene-garden",
    "reading-scene-night",
    "reading-scene-village"
  ];
  document.body.classList.remove(...sceneClasses);
  document.body.classList.add(`reading-scene-${scene}`);
}

function clearSleepTimer() {
  if (state.currentSpeechTimer !== null) {
    window.clearTimeout(state.currentSpeechTimer);
    state.currentSpeechTimer = null;
  }
}

function startSleepTimer() {
  clearSleepTimer();
  const minutes = Number(elements.sleepTimer.value);
  if (!minutes) return;
  state.currentSpeechTimer = window.setTimeout(() => {
    state.currentSpeechTimer = null;
    stopSpeech(false);
    setReadingStatus("Sleep timer finished. Narration stopped.");
  }, minutes * 60 * 1000);
}

function getPreferredEnglishVoice(voices) {
  const englishVoices = voices.filter(voice => voice.lang.toLowerCase().startsWith("en"));
  return englishVoices.find(voice => /natural|neural|premium|enhanced/i.test(voice.name)) ||
    englishVoices.find(voice => /aria|jenny|samantha|zira/i.test(voice.name)) ||
    englishVoices.find(voice => /google.*english/i.test(voice.name)) ||
    englishVoices.find(voice => voice.lang.toLowerCase() === "en-us") ||
    englishVoices[0];
}

function populateSpeechVoices() {
  const voices = speechSynthesis.getVoices();
  const englishVoices = voices.filter(voice => voice.lang.toLowerCase().startsWith("en"));
  const availableVoices = englishVoices.length ? englishVoices : voices;
  const savedVoice = localStorage.getItem("bibleSpeechVoice") || "";

  elements.speechVoice.innerHTML = "";
  const automaticOption = document.createElement("option");
  automaticOption.value = "";
  const preferredVoice = getPreferredEnglishVoice(voices);
  automaticOption.textContent = preferredVoice
    ? `Automatic — ${preferredVoice.name}`
    : "System default voice";
  elements.speechVoice.appendChild(automaticOption);

  availableVoices.forEach(voice => {
    const option = document.createElement("option");
    option.value = voice.voiceURI;
    option.textContent = `${voice.name} (${voice.lang})`;
    elements.speechVoice.appendChild(option);
  });

  elements.speechVoice.value = availableVoices.some(voice => voice.voiceURI === savedVoice)
    ? savedVoice
    : "";
}

function speakVerse() {
  if (!("speechSynthesis" in window)) {
    setReadingStatus("Text-to-speech is not supported in this browser.");
    return;
  }
  stopSpeech(false);
  const book = state.books[state.bookIndex];
  const chapterNumber = state.chapterIndex + 1;
  const verseNumber = state.selectedVerseIndex + 1;
  const verseIndex = state.selectedVerseIndex;
  const text = book.chapters[state.chapterIndex][verseIndex];
  if (!text) return;
  const utterance = createUtterance(`${book.name} chapter ${chapterNumber}, verse ${verseNumber}. ${text}`);
  state.currentSpeechMode = "verse";
  state.currentSpeechVerse = verseIndex;
  utterance.addEventListener("start", () => {
    state.currentSpeechStartedAt = Date.now();
    state.speechStartVerseIndex = verseIndex;
    updateSpeechMediaSession("playing", `${currentReference(verseIndex)} — Read aloud`);
    setReadingStatus(`Reading ${currentReference(verseIndex)} — press Stop to stop`, true);
  });
  utterance.addEventListener("end", () => finishSpeechAt(verseIndex));
  utterance.addEventListener("error", event => {
    if (event.error !== "canceled" && event.error !== "interrupted") {
      if (state.kidsPractice) stopSpeech(false);
      setReadingStatus("Speech could not be played. Try again.");
    }
  });
  setReadingStatus(`Starting ${currentReference(verseIndex)}…`, true);
  speechSynthesis.speak(utterance);
  startSleepTimer();
}

function speakChapter() {
  if (!("speechSynthesis" in window)) {
    setReadingStatus("Text-to-speech is not supported in this browser.");
    return;
  }
  stopSpeech(false, state.kidsPractice);
  const book = state.books[state.bookIndex];
  const verses = book.chapters[state.chapterIndex];
  state.currentSpeechMode = "chapter";
  state.currentSpeechStartedAt = 0;
  state.speechStartVerseIndex = state.selectedVerseIndex;
  for (let index = state.selectedVerseIndex; index < verses.length; index++) {
    const text = verses[index];
    const utterance = createUtterance(`${index + 1}. ${text}`);
    utterance.addEventListener("start", () => {
      if (!state.currentSpeechStartedAt) state.currentSpeechStartedAt = Date.now();
      state.currentSpeechVerse = index;
      updateSpeechMediaSession("playing", `${currentReference(index)} — Read aloud`);
      setReadingStatus(`Reading ${currentReference(index)} — press Stop to stop`, true);
    });
    utterance.addEventListener("error", event => {
      if (event.error !== "canceled" && event.error !== "interrupted") {
        if (state.kidsPractice) stopSpeech(false);
        setReadingStatus("Speech could not be played. Try again.");
      }
    });
    if (index === verses.length - 1) {
      utterance.addEventListener("end", () => finishSpeechAt(index, true));
    }
    speechSynthesis.speak(utterance);
  }
  state.currentSpeechVerse = state.selectedVerseIndex;
  setReadingStatus(`Starting at ${currentReference()}…`, true);
  startSleepTimer();
}

function getPassageSelection() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed ||
      !elements.verses.contains(selection.anchorNode) ||
      !elements.verses.contains(selection.focusNode)) {
    return "";
  }
  return selection.toString().replace(/\s+/g, " ").trim();
}

function getPassageSelectionReference() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return "";
  const verseForNode = node => {
    const element = node && (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);
    return element && element.closest(".verse");
  };
  const anchorVerse = verseForNode(selection.anchorNode);
  const focusVerse = verseForNode(selection.focusNode);
  if (!anchorVerse || !focusVerse) return "";
  const anchor = anchorVerse.dataset.key.split(":").map(Number);
  const focus = focusVerse.dataset.key.split(":").map(Number);
  if (anchor[0] !== focus[0] || anchor[1] !== focus[1]) return "";
  const start = Math.min(anchor[2], focus[2]) + 1;
  const end = Math.max(anchor[2], focus[2]) + 1;
  const book = state.books[anchor[0]];
  if (!book) return "";
  return `${book.name} ${anchor[1] + 1}:${start}${start === end ? "" : `-${end}`}`;
}

function speakSelection() {
  const text = getPassageSelection();
  const reference = getPassageSelectionReference();
  if (!text) {
    setReadingStatus("Drag across the Bible words you want to read first.");
    return;
  }
  if (!("speechSynthesis" in window)) {
    setReadingStatus("Text-to-speech is not supported in this browser.");
    return;
  }

  stopSpeech(false);
  const utterance = createUtterance(text);
  state.currentSpeechMode = "selection";
  state.currentSpeechWord = "";
  state.currentSpeechSelectionReference = reference;
  state.currentSpeechStartedAt = 0;
  utterance.addEventListener("start", () => {
    state.currentSpeechStartedAt = Date.now();
    updateSpeechMediaSession("playing", `${reference || "Selected Bible passage"} — Read aloud`);
    setReadingStatus("Reading your selected text — press Stop to stop", true);
  });
  utterance.addEventListener("boundary", event => {
    const spokenText = text.slice(0, event.charIndex + (event.charLength || 0)).trimEnd();
    const word = spokenText.match(/[^\s]+$/);
    if (word) {
      state.currentSpeechWord = word[0];
      setReadingStatus(`Reading selected text — near “${word[0]}”`, true);
    }
  });
  utterance.addEventListener("end", () => {
    if (state.currentSpeechSelectionReference) {
      const elapsedSeconds = Math.max(0, Math.round((Date.now() - state.currentSpeechStartedAt) / 1000));
      const duration = elapsedSeconds < 60 ? "under 1 min" : `${Math.round(elapsedSeconds / 60)} min`;
      recordFamilyActivity("reading", state.currentSpeechSelectionReference, null, duration);
    }
    state.currentSpeechStartedAt = 0;
    state.currentSpeechSelectionReference = "";
    state.currentSpeechMode = null;
    state.currentSpeechWord = "";
    updateSpeechMediaSession("none");
    setReadingStatus("Finished reading the selected text.");
  });
  utterance.addEventListener("error", event => {
    if (event.error !== "canceled" && event.error !== "interrupted") {
      state.currentSpeechMode = null;
      state.currentSpeechStartedAt = 0;
      state.currentSpeechSelectionReference = "";
      updateSpeechMediaSession("none");
      setReadingStatus("Speech could not be played. Try again.");
    }
  });
  setReadingStatus("Starting your selected text…", true);
  speechSynthesis.speak(utterance);
  startSleepTimer();
}

function updateSelectionStatus() {
  const text = getPassageSelection();
  if (!text) return;
  const words = text.split(/\s+/).length;
  setReadingStatus(`${words} word${words === 1 ? "" : "s"} selected. Press Read selection.`);
}

function finishSpeechAt(index, chapterFinished = false) {
  const speechMode = state.currentSpeechMode;
  if (speechMode === "verse" || speechMode === "chapter") {
    const book = state.books[state.bookIndex];
    const chapter = state.chapterIndex + 1;
    const startVerse = state.speechStartVerseIndex + 1;
    const endVerse = index + 1;
    const reference = speechMode === "chapter"
      ? `${book.name} ${chapter}:${startVerse}-${endVerse}`
      : `${book.name} ${chapter}:${endVerse}`;
    const elapsedSeconds = state.currentSpeechStartedAt
      ? Math.max(0, Math.round((Date.now() - state.currentSpeechStartedAt) / 1000))
      : 0;
    const duration = elapsedSeconds < 60 ? "under 1 min" : `${Math.round(elapsedSeconds / 60)} min`;
    recordFamilyActivity("reading", reference, null, duration);
  }
  state.currentSpeechStartedAt = 0;
  updateSpeechMediaSession("none");
  clearSleepTimer();
  state.selectedVerseIndex = index;
  state.currentSpeechVerse = null;
  state.currentSpeechMode = null;
  elements.verseSelect.value = String(index);
  updateBookmarkButton();
  updateReadingSceneBackground(index);
  if (state.kidsPractice && chapterFinished) {
    const finishedChapter = `${state.books[state.bookIndex].name} ${state.chapterIndex + 1}`;
    stopKidsPractice();
    setReadingStatus(`Kids Practice finished reading this chapter at ${currentReference(index)}.`);
    showReadingGoalCelebration(finishedChapter);
  } else {
    setReadingStatus(`${chapterFinished ? "Finished" : "Finished reading"} at ${currentReference(index)}`);
  }
}

function stopSpeech(showStatus = true, preserveKidsPractice = false) {
  if (state.kidsPractice && !preserveKidsPractice) stopKidsPractice();
  const stoppedAt = state.currentSpeechVerse;
  const mode = state.currentSpeechMode;
  const stoppedWord = state.currentSpeechWord;
  clearSleepTimer();
  if ("speechSynthesis" in window) {
    speechSynthesis.cancel();
  }
  state.currentSpeechMode = null;
  state.currentSpeechVerse = null;
  state.currentSpeechWord = "";
  state.currentSpeechStartedAt = 0;
  state.currentSpeechSelectionReference = "";
  updateSpeechMediaSession("none");
  elements.pauseSpeech.textContent = "Ⅱ";
  elements.pauseSpeech.title = "Pause speech";
  if (!showStatus) return;
  if (mode === "selection") {
    const position = stoppedWord ? ` after “${stoppedWord}”` : "";
    setReadingStatus(`Stopped${position}. Drag to choose where to start and stop, then press Read selection.`);
  } else if (stoppedAt !== null) {
    state.selectedVerseIndex = stoppedAt;
    elements.verseSelect.value = String(stoppedAt);
    updateBookmarkButton();
    updateReadingSceneBackground(stoppedAt);
    setReadingStatus(`Stopped at ${currentReference(stoppedAt)}. Choose a word range and press Read selection.`);
  }
}

function resumeSpeech() {
  if (!("speechSynthesis" in window) || !speechSynthesis.speaking || !speechSynthesis.paused) return;
  speechSynthesis.resume();
  elements.pauseSpeech.textContent = "Ⅱ";
  elements.pauseSpeech.title = "Pause speech";
  const message = state.currentSpeechMode === "selection"
    ? state.currentSpeechWord
      ? `Reading selected text — near “${state.currentSpeechWord}”`
      : "Reading your selected text"
    : `Reading ${currentReference(state.currentSpeechVerse)} — press Stop to stop`;
  setReadingStatus(message, true);
  updateSpeechMediaSession("playing");
}

function pauseSpeech() {
  if (!("speechSynthesis" in window) || !speechSynthesis.speaking || speechSynthesis.paused) return;
  speechSynthesis.pause();
  elements.pauseSpeech.textContent = "▶";
  elements.pauseSpeech.title = "Resume speech";
  const message = state.currentSpeechMode === "selection"
    ? state.currentSpeechWord
      ? `Paused after “${state.currentSpeechWord}”`
      : "Paused in selected text"
    : `Paused at ${currentReference(state.currentSpeechVerse)}`;
  setReadingStatus(message);
  updateSpeechMediaSession("paused");
}

function saveBookmark() {
  const book = state.books[state.bookIndex];
  const chapter = state.chapterIndex + 1;
  const verse = state.selectedVerseIndex + 1;
  const id = `${state.bookIndex}:${state.chapterIndex}:${state.selectedVerseIndex}`;
  const existing = state.bookmarks.find(bookmark => bookmark.id === id);
  if (!existing) {
    state.bookmarks.unshift({
      id,
      bookIndex: state.bookIndex,
      chapterIndex: state.chapterIndex,
      verseIndex: state.selectedVerseIndex,
      label: `${book.name} ${chapter}:${verse}`
    });
  }
  localStorage.setItem("bibleBookmarks", JSON.stringify(state.bookmarks));
  updateBookmarkButton();
  renderBookmarks();
}

function updateBookmarkButton() {
  const id = `${state.bookIndex}:${state.chapterIndex}:${state.selectedVerseIndex}`;
  const saved = state.bookmarks.some(bookmark => bookmark.id === id);
  elements.bookmarkButton.textContent = saved ? "★" : "☆";
  elements.bookmarkButton.title = saved ? "Remove bookmark" : "Save bookmark";
  elements.bookmarkButton.setAttribute("aria-label", elements.bookmarkButton.title);
}

function toggleBookmark() {
  const id = `${state.bookIndex}:${state.chapterIndex}:${state.selectedVerseIndex}`;
  const saved = state.bookmarks.some(bookmark => bookmark.id === id);
  if (saved) {
    state.bookmarks = state.bookmarks.filter(bookmark => bookmark.id !== id);
  } else {
    saveBookmark();
    return;
  }
  localStorage.setItem("bibleBookmarks", JSON.stringify(state.bookmarks));
  updateBookmarkButton();
  renderBookmarks();
}

function renderBookmarks() {
  elements.bookmarksList.innerHTML = state.bookmarks.length
    ? state.bookmarks.map(bookmark => `
      <div class="bookmark-item">
        <button class="bookmark-open" type="button" data-id="${bookmark.id}">
          <strong>${escapeHtml(bookmark.label)}</strong>
        </button>
        <button class="bookmark-delete" type="button" data-id="${bookmark.id}" aria-label="Delete bookmark">×</button>
      </div>
    `).join("")
    : `<div class="search-empty">No bookmarks saved.</div>`;

  elements.bookmarksList.querySelectorAll(".bookmark-open").forEach(button => {
    button.addEventListener("click", () => {
      const bookmark = state.bookmarks.find(item => item.id === button.dataset.id);
      if (!bookmark) return;
      state.bookIndex = bookmark.bookIndex;
      state.chapterIndex = bookmark.chapterIndex;
      state.selectedVerseIndex = bookmark.verseIndex;
      state.testament = state.bookIndex < 39 ? "old" : "new";
      buildBookList();
      renderChapter();
      updateReadingSceneBackground(state.selectedVerseIndex);
      elements.bookmarksDialog.close();
      requestAnimationFrame(() => {
        const verse = elements.verses.querySelectorAll(".verse")[state.selectedVerseIndex];
        if (verse) verse.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
  });

  elements.bookmarksList.querySelectorAll(".bookmark-delete").forEach(button => {
    button.addEventListener("click", () => {
      state.bookmarks = state.bookmarks.filter(bookmark => bookmark.id !== button.dataset.id);
      localStorage.setItem("bibleBookmarks", JSON.stringify(state.bookmarks));
      updateBookmarkButton();
      renderBookmarks();
    });
  });
}

function renderNotesList() {
  const entries = Object.entries(state.notes)
    .filter(([, note]) => typeof note === "string" && note.trim())
    .sort(([left], [right]) => left.localeCompare(right, undefined, { numeric: true }));

  elements.notesList.innerHTML = entries.length
    ? entries.map(([key, note]) => {
        const [bookIndex, chapterIndex, verseIndex] = key.split(":").map(Number);
        const book = state.books[bookIndex];
        if (!book || !book.chapters[chapterIndex]) return "";
        const label = `${book.name} ${chapterIndex + 1}:${verseIndex + 1}`;
        return `<button class="note-item" type="button" data-key="${key}">
          <strong>${escapeHtml(label)}</strong>
          <span>${escapeHtml(note.slice(0, 180))}</span>
        </button>`;
      }).join("")
    : `<div class="search-empty">No notes saved yet.</div>`;

  elements.notesList.querySelectorAll(".note-item").forEach(button => {
    button.addEventListener("click", () => {
      const [bookIndex, chapterIndex, verseIndex] = button.dataset.key.split(":").map(Number);
      state.bookIndex = bookIndex;
      state.chapterIndex = chapterIndex;
      state.selectedVerseIndex = verseIndex;
      state.testament = bookIndex < 39 ? "old" : "new";
      buildBookList();
      elements.notesDialog.close();
      renderChapter();
      updateReadingSceneBackground(verseIndex);
      requestAnimationFrame(() => {
        const verse = elements.verses.querySelectorAll(".verse")[verseIndex];
        if (verse) verse.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
  });
}

function openNotes() {
  const key = verseKey(state.bookIndex, state.chapterIndex, state.selectedVerseIndex);
  elements.verseLabelInput.value = "";
  elements.verseLabelStatus.textContent = "";
  setNoteDictationStatus("");
  renderVerseLabels();
  elements.noteReference.textContent = `Note for ${currentReference()}`;
  elements.noteText.value = state.notes[key] || "";
  elements.deleteNote.disabled = !state.notes[key];
  renderNotesList();
  elements.notesDialog.showModal();
}

function setNoteDictationStatus(message, isError = false) {
  elements.noteDictationStatus.textContent = message;
  elements.noteDictationStatus.classList.toggle("error", isError);
}

function setNoteDictationActive(isActive) {
  elements.noteDictationButton.textContent = isActive ? "Stop voice typing" : "Start voice typing";
  elements.noteDictationButton.setAttribute("aria-pressed", String(isActive));
}

function stopNoteDictation() {
  if (!noteRecognition) return;
  const recognition = noteRecognition;
  noteRecognition = null;
  setNoteDictationActive(false);
  setNoteDictationStatus("Voice typing stopped.");
  try {
    recognition.stop();
  } catch (error) {
    setNoteDictationStatus(`Could not stop voice typing: ${error.message}`, true);
  }
}

function toggleNoteDictation() {
  if (noteRecognition) {
    stopNoteDictation();
    return;
  }

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    setNoteDictationStatus("Voice typing isn't supported in this browser. Try a browser with speech recognition support.", true);
    return;
  }

  const recognition = new Recognition();
  recognition.lang = navigator.language || "en-US";
  recognition.continuous = true;
  recognition.interimResults = true;
  noteRecognition = recognition;
  setNoteDictationActive(true);
  setNoteDictationStatus("Starting microphone...");

  recognition.onstart = () => {
    if (noteRecognition === recognition) {
      setNoteDictationStatus("Listening. Speak now, then press Stop voice typing.");
    }
  };
  recognition.onresult = event => {
    const finalTranscript = [];
    let interimTranscript = "";
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      if (result.isFinal) finalTranscript.push(result[0].transcript);
      else interimTranscript += result[0].transcript;
    }

    if (finalTranscript.length) {
      const transcript = finalTranscript.join("");
      const currentText = elements.noteText.value;
      const separator = currentText && !/\s$/.test(currentText) ? " " : "";
      const addition = `${separator}${transcript}`;
      const remaining = elements.noteText.maxLength - currentText.length;
      elements.noteText.value = currentText + addition.slice(0, Math.max(remaining, 0));
      elements.noteText.setSelectionRange(elements.noteText.value.length, elements.noteText.value.length);
      elements.noteText.dispatchEvent(new Event("input", { bubbles: true }));

      if (addition.length > remaining) {
        stopNoteDictation();
        setNoteDictationStatus("The note reached its 4,000-character limit. Voice typing stopped.");
        return;
      }
    }

    if (noteRecognition === recognition) {
      setNoteDictationStatus(interimTranscript
        ? `Listening: ${interimTranscript}`
        : "Listening. Speak now, then press Stop voice typing.");
    }
  };
  recognition.onerror = event => {
    if (noteRecognition !== recognition) return;
    const messages = {
      "not-allowed": "Microphone permission was denied. Allow microphone access in your browser settings.",
      "service-not-allowed": "Speech recognition is blocked by this browser or device.",
      "no-speech": "No speech was detected. Try speaking again.",
      "audio-capture": "No microphone was found.",
      network: "Speech recognition needs an internet connection in this browser."
    };
    noteRecognition = null;
    setNoteDictationActive(false);
    setNoteDictationStatus(messages[event.error] || `Voice typing failed: ${event.error}.`, true);
  };
  recognition.onend = () => {
    if (noteRecognition !== recognition) return;
    noteRecognition = null;
    setNoteDictationActive(false);
    setNoteDictationStatus("Voice typing stopped.");
  };

  try {
    recognition.start();
  } catch (error) {
    noteRecognition = null;
    setNoteDictationActive(false);
    setNoteDictationStatus(`Could not start voice typing: ${error.message}`, true);
  }
}

function renderVerseLabels() {
  const key = verseKey(state.bookIndex, state.chapterIndex, state.selectedVerseIndex);
  const labels = getVerseLabels(key);
  elements.verseLabelsList.innerHTML = labels.length
    ? labels.map((label, index) => `
      <span class="verse-label-chip">
        ${escapeHtml(label)}
        <button type="button" data-remove-label="${index}" aria-label="Remove label">×</button>
      </span>
    `).join("")
    : `<span class="verse-label-empty">No labels for this verse yet.</span>`;

  elements.verseLabelsList.querySelectorAll("[data-remove-label]").forEach(button => {
    button.addEventListener("click", () => {
      const currentLabels = getVerseLabels(key);
      currentLabels.splice(Number(button.dataset.removeLabel), 1);
      if (currentLabels.length) state.verseLabels[key] = currentLabels;
      else delete state.verseLabels[key];
      localStorage.setItem("bibleVerseLabels", JSON.stringify(state.verseLabels));
      elements.verseLabelStatus.textContent = "Label removed.";
      renderVerseLabels();
      const verse = elements.verses.querySelectorAll(".verse")[state.selectedVerseIndex];
      const badges = verse && verse.querySelector(".verse-labels");
      if (badges) badges.innerHTML = renderVerseLabelBadges(key);
    });
  });
}

function addVerseLabel(event) {
  event.preventDefault();
  const label = elements.verseLabelInput.value.trim();
  if (!label) {
    elements.verseLabelStatus.textContent = "Type a label before adding it.";
    elements.verseLabelInput.focus();
    return;
  }
  const key = verseKey(state.bookIndex, state.chapterIndex, state.selectedVerseIndex);
  const labels = getVerseLabels(key);
  if (labels.some(existing => existing.toLowerCase() === label.toLowerCase())) {
    elements.verseLabelStatus.textContent = "That label is already on this verse.";
    elements.verseLabelInput.focus();
    return;
  }
  labels.push(label);
  state.verseLabels[key] = labels;
  localStorage.setItem("bibleVerseLabels", JSON.stringify(state.verseLabels));
  elements.verseLabelInput.value = "";
  elements.verseLabelStatus.textContent = `Added "${label}" to ${currentReference()}.`;
  renderVerseLabels();
  const verse = elements.verses.querySelectorAll(".verse")[state.selectedVerseIndex];
  const badges = verse && verse.querySelector(".verse-labels");
  if (badges) badges.innerHTML = renderVerseLabelBadges(key);
}

function saveNote() {
  const key = verseKey(state.bookIndex, state.chapterIndex, state.selectedVerseIndex);
  const note = elements.noteText.value.trim();
  if (!note) {
    setReadingStatus(state.notes[key]
      ? "Use Delete note to remove this saved note."
      : "Write a note before saving.");
    return;
  }
  state.notes[key] = note;
  localStorage.setItem("bibleNotes", JSON.stringify(state.notes));
  elements.deleteNote.disabled = false;
  renderNotesList();
  setReadingStatus(`Note saved for ${currentReference()}.`);
}

function renderPrayerRequests() {
  elements.prayerList.innerHTML = state.prayerRequests.length
    ? state.prayerRequests.map(request => `
      <article class="prayer-item${request.prayed ? " prayed" : ""}">
        <div class="prayer-item-top">
          <strong>${escapeHtml(request.reference || "Prayer request")}</strong>
          <time datetime="${escapeHtml(request.createdAt)}">${new Date(request.createdAt).toLocaleDateString()}</time>
        </div>
        <p>${escapeHtml(request.text)}</p>
        <label>
          <input type="checkbox" data-prayed="${escapeHtml(request.id)}"${request.prayed ? " checked" : ""}>
          <span>Prayed for</span>
        </label>
        <button type="button" data-delete-prayer="${escapeHtml(request.id)}">Delete request</button>
      </article>
    `).join("")
    : `<div class="search-empty">Your prayer list is empty.</div>`;

  elements.prayerList.querySelectorAll("[data-prayed]").forEach(input => {
    input.addEventListener("change", () => {
      const request = state.prayerRequests.find(item => item.id === input.dataset.prayed);
      if (!request) return;
      request.prayed = input.checked;
      localStorage.setItem("biblePrayerRequests", JSON.stringify(state.prayerRequests));
      renderPrayerRequests();
    });
  });

  elements.prayerList.querySelectorAll("[data-delete-prayer]").forEach(button => {
    button.addEventListener("click", () => {
      if (!window.confirm("Delete this prayer request?")) return;
      state.prayerRequests = state.prayerRequests.filter(item => item.id !== button.dataset.deletePrayer);
      localStorage.setItem("biblePrayerRequests", JSON.stringify(state.prayerRequests));
      renderPrayerRequests();
    });
  });
}

function addPrayerRequest() {
  const text = elements.prayerText.value.trim();
  if (!text) {
    elements.prayerText.focus();
    return;
  }
  state.prayerRequests.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    text,
    reference: elements.prayerReference.value.trim(),
    createdAt: new Date().toISOString(),
    prayed: false
  });
  localStorage.setItem("biblePrayerRequests", JSON.stringify(state.prayerRequests));
  elements.prayerText.value = "";
  renderPrayerRequests();
}

function changeChapter(direction) {
  const book = state.books[state.bookIndex];
  const next = state.chapterIndex + direction;
  if (next >= 0 && next < book.chapters.length) {
    state.chapterIndex = next;
  } else if (direction > 0 && state.bookIndex < state.books.length - 1) {
    state.bookIndex++;
    state.chapterIndex = 0;
  } else if (direction < 0 && state.bookIndex > 0) {
    state.bookIndex--;
    state.chapterIndex = state.books[state.bookIndex].chapters.length - 1;
  }
  renderChapter();
}

function search(query) {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) {
    elements.searchResults.innerHTML = "";
    return;
  }

  const matches = [];
  for (let bookIndex = 0; bookIndex < state.books.length && matches.length < 100; bookIndex++) {
    const book = state.books[bookIndex];
    for (let chapterIndex = 0; chapterIndex < book.chapters.length && matches.length < 100; chapterIndex++) {
      for (let verseIndex = 0; verseIndex < book.chapters[chapterIndex].length && matches.length < 100; verseIndex++) {
        const text = book.chapters[chapterIndex][verseIndex];
        if (text.toLowerCase().includes(needle)) {
          matches.push({ bookIndex, chapterIndex, verseIndex, text });
        }
      }
    }
  }

  elements.searchResults.innerHTML = matches.length
    ? matches.map(match => {
        const book = state.books[match.bookIndex];
        const label = `${book.name} ${match.chapterIndex + 1}:${match.verseIndex + 1}`;
        return `<button class="search-result" type="button" data-book="${match.bookIndex}" data-chapter="${match.chapterIndex}">
          <strong>${label}</strong><br>${escapeHtml(match.text)}
        </button>`;
      }).join("")
    : `<div class="search-empty">No matches found.</div>`;

  elements.searchResults.querySelectorAll(".search-result").forEach(result => {
    result.addEventListener("click", () => {
      state.bookIndex = Number(result.dataset.book);
      state.chapterIndex = Number(result.dataset.chapter);
      state.testament = state.bookIndex < 39 ? "old" : "new";
      buildBookList();
      elements.searchDialog.close();
      renderChapter();
    });
  });
}

document.querySelector("#menuButton").addEventListener("click", openBooks);
document.querySelector("#bookButton").addEventListener("click", openBooks);
document.querySelector("#closeBooks").addEventListener("click", closeBooks);
elements.overlay.addEventListener("click", closeBooks);
elements.previousChapter.addEventListener("click", () => changeChapter(-1));
elements.nextChapter.addEventListener("click", () => changeChapter(1));
elements.chapterSelect.addEventListener("change", event => {
  state.chapterIndex = Number(event.target.value);
  renderChapter();
});
elements.verseSelect.addEventListener("change", event => {
  state.selectedVerseIndex = Number(event.target.value);
  updateReadingSceneBackground(state.selectedVerseIndex);
  setReadingStatus(`Selected ${currentReference()}. Drag over words to choose a reading range.`);
  updateBookmarkButton();
  const verse = elements.verses.querySelectorAll(".verse")[state.selectedVerseIndex];
  if (verse) {
    verse.scrollIntoView({ behavior: "smooth", block: "center" });
  }
});
elements.oldTestamentTab.addEventListener("click", () => {
  state.testament = "old";
  buildBookList();
  renderChapter();
});
elements.newTestamentTab.addEventListener("click", () => {
  state.testament = "new";
  buildBookList();
  renderChapter();
});
document.querySelector("#searchButton").addEventListener("click", () => {
  elements.searchDialog.showModal();
  elements.searchInput.focus();
});
document.querySelector("#settingsButton").addEventListener("click", () => {
  if (state.kidsMode) {
    requestParentPin(() => elements.settingsDialog.showModal(), "verify");
  } else {
    elements.settingsDialog.showModal();
  }
});
document.querySelector("#closeSettings").addEventListener("click", () => {
  elements.settingsDialog.close();
});
elements.parentPinForm.addEventListener("submit", async event => {
  event.preventDefault();
  const submittedMode = parentPinMode;
  elements.parentPinSubmit.disabled = true;
  elements.cancelParentPin.disabled = true;
  try {
    const pin = elements.parentPinInput.value;
    if (submittedMode === "setup") {
      if (pin !== elements.parentPinConfirmInput.value) {
        elements.parentPinStatus.textContent = "The PINs do not match.";
        elements.parentPinStatus.classList.add("error");
        elements.parentPinConfirmInput.focus();
        return;
      }
      await saveParentPin(pin);
      clearParentPinFailures();
      elements.parentPinControl.hidden = false;
    } else {
      const lockUntil = Number(localStorage.getItem(PARENT_PIN_LOCK_KEY) || "0");
      if (Number.isFinite(lockUntil) && lockUntil > Date.now()) {
        elements.parentPinStatus.textContent =
          `Too many incorrect attempts. Try again in ${Math.ceil((lockUntil - Date.now()) / 1000)} seconds.`;
        elements.parentPinStatus.classList.add("error");
        return;
      }
      const record = getParentPinRecord();
      if (!record) throw new Error("No parent PIN is set on this device.");
      const enteredHash = await hashParentPin(pin, record.salt, record.iterations);
      if (!parentPinHashesMatch(enteredHash, record.hash)) {
        const cooldown = registerParentPinFailure();
        elements.parentPinStatus.textContent = cooldown
          ? `Too many incorrect attempts. Try again in ${cooldown} seconds.`
          : "That PIN is incorrect.";
        elements.parentPinStatus.classList.add("error");
        elements.parentPinInput.value = "";
        elements.parentPinInput.focus();
        return;
      }
      clearParentPinFailures();
    }

    const action = parentPinAction;
    parentPinAction = null;
    elements.parentPinDialog.close();
    if (action) action();
  } catch (error) {
    elements.parentPinStatus.textContent = `Parent PIN could not be verified: ${error.message}`;
    elements.parentPinStatus.classList.add("error");
  } finally {
    elements.parentPinSubmit.disabled = false;
    elements.cancelParentPin.disabled = false;
  }
});
elements.cancelParentPin.addEventListener("click", () => {
  parentPinAction = null;
  elements.parentPinDialog.close();
});
elements.parentPinDialog.addEventListener("cancel", event => {
  if (elements.parentPinSubmit.disabled) {
    event.preventDefault();
    return;
  }
  parentPinAction = null;
});
elements.changeParentPin.addEventListener("click", () => {
  requestParentPin(() => {
    requestParentPin(() => setReadingStatus("Parent PIN changed on this device."), "setup");
  }, "verify");
});
elements.enableReadingReminder.addEventListener("click", async () => {
  elements.enableReadingReminder.disabled = true;
  try {
    await enableReadingReminder();
  } catch (error) {
    setReadingReminderStatus(`Reminder could not be enabled: ${error.message}`, true);
  } finally {
    elements.enableReadingReminder.disabled = false;
  }
});
elements.disableReadingReminder.addEventListener("click", async () => {
  elements.disableReadingReminder.disabled = true;
  try {
    await disableReadingReminder();
  } catch (error) {
    setReadingReminderStatus(`Reminder could not be turned off: ${error.message}`, true);
  } finally {
    elements.disableReadingReminder.disabled = false;
  }
});
elements.announcementNotificationsToggle.addEventListener("click", async () => {
  elements.announcementNotificationsToggle.disabled = true;
  try {
    if (elements.announcementNotificationsToggle.getAttribute("aria-pressed") === "true") {
      await disableAnnouncementNotifications();
    } else {
      await enableAnnouncementNotifications();
    }
  } catch (error) {
    const turningOff = elements.announcementNotificationsToggle.getAttribute("aria-pressed") === "true";
    setAnnouncementNotificationsStatus(
      `Announcement notifications could not be ${turningOff ? "turned off" : "enabled"}: ${error.message}`,
      true
    );
  } finally {
    elements.announcementNotificationsToggle.disabled = false;
  }
});
document.querySelector("#accountButton").addEventListener("click", () => {
  const savedProfile = JSON.parse(localStorage.getItem("bibleGuestProfile") || "null");
  elements.profileName.value = savedProfile && typeof savedProfile.name === "string" ? savedProfile.name : "";
  if (savedProfile && typeof savedProfile.email === "string") {
    localStorage.setItem("bibleGuestProfile", JSON.stringify({ name: savedProfile.name }));
  }
  elements.accountDialog.showModal();
});
document.querySelector("#closeAccount").addEventListener("click", () => elements.accountDialog.close());
elements.profileName.addEventListener("input", () => elements.profileName.setCustomValidity(""));
elements.profileForm.addEventListener("submit", event => {
  event.preventDefault();
  const name = elements.profileName.value.trim();
  if (!name) {
    elements.profileName.setCustomValidity("Enter a name to save this profile.");
    elements.profileName.reportValidity();
    return;
  }
  elements.profileName.value = name;
  localStorage.setItem("bibleGuestProfile", JSON.stringify({ name }));
  localStorage.setItem("bibleAccountMode", "guest");
  elements.accountDialog.close();
  setReadingStatus(`Welcome, ${name}. Your guest profile is saved on this device.`);
});
document.querySelector("#continueAsGuest").addEventListener("click", () => {
  localStorage.setItem("bibleAccountMode", "guest");
  elements.accountDialog.close();
  setReadingStatus("You're continuing as a guest without saving a name or email.");
});
elements.openFamilyDashboard.addEventListener("click", async () => {
  elements.accountDialog.close();
  elements.familyDialog.showModal();
  await Promise.all([loadFamilyDashboard(), loadFamilyChildDevice()]);
});
elements.closeFamilyDashboard.addEventListener("click", () => elements.familyDialog.close());
elements.familyLoginForm.addEventListener("submit", async event => {
  event.preventDefault();
  elements.sendFamilySignInLink.disabled = true;
  try {
    const client = await getFamilyClient();
    const { error } = await client.auth.signInWithOtp({
      email: elements.familyEmail.value.trim(),
      options: {
        emailRedirectTo: `${SHARE_URL}?family_auth=1`,
        shouldCreateUser: true
      }
    });
    if (error) throw error;
    setFamilyStatus("Check your email for a secure sign-in link. Open it on this device to continue.");
  } catch (error) {
    setFamilyStatus(`Sign-in link could not be sent: ${error.message}`, true);
  } finally {
    elements.sendFamilySignInLink.disabled = false;
  }
});
elements.familyChildLinkForm.addEventListener("submit", async event => {
  event.preventDefault();
  elements.linkFamilyChildDevice.disabled = true;
  try {
    const client = await getFamilyChildClient();
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) {
      const { error } = await client.auth.signInAnonymously();
      if (error) throw error;
    }
    await getFamilyChildUser(client);
    const { data, error } = await client.functions.invoke("link-family-child-device", {
      body: { code: elements.familyChildLinkCode.value.trim().toUpperCase() }
    });
    if (error) throw error;
    if (!data || !data.child || !data.child.id || !data.child.name) {
      throw new Error("The link service returned an invalid child profile.");
    }
    activeFamilyChildId = data.child.id;
    familyChildProfileName = data.child.name;
    localStorage.setItem("bibleFamilyChildId", data.child.id);
    elements.familyChildLinkForm.reset();
    setFamilyChildStatus(`This device is linked to ${data.child.name}. The parent can see completed readings and app-setting changes.`);
    await loadFamilyChildDevice();
  } catch (error) {
    setFamilyChildStatus(`This device could not be linked: ${error.message}`, true);
  } finally {
    elements.linkFamilyChildDevice.disabled = false;
  }
});
elements.enableFamilyChildReminder.addEventListener("click", async () => {
  elements.enableFamilyChildReminder.disabled = true;
  try {
    const client = await getFamilyChildClient();
    await getFamilyChildUser(client);
    let update;
    if (familyChildNotificationsEnabled) {
      update = await client.from("family_children").update({ push_subscription: null })
        .eq("id", activeFamilyChildId);
    } else {
      const { subscription } = await getOrCreatePushSubscription(client, getFamilyChildUser);
      update = await client.from("family_children").update({
        push_subscription: subscription.toJSON()
      }).eq("id", activeFamilyChildId);
    }
    const { error } = update;
    if (error) throw error;
    setFamilyChildStatus(
      familyChildNotificationsEnabled
        ? `Reading notifications are off for ${familyChildProfileName} on this device.`
        : `Reading notifications are enabled for ${familyChildProfileName} on this device.`
    );
    await loadFamilyChildDevice();
  } catch (error) {
    setFamilyChildStatus(`Reading notifications could not be enabled: ${error.message}`, true);
  } finally {
    elements.enableFamilyChildReminder.disabled = false;
  }
});
elements.familyChildForm.addEventListener("submit", async event => {
  event.preventDefault();
  const name = elements.familyChildName.value.trim();
  const reminderTime = elements.familyChildReminderTime.value;
  if (!name || !reminderTime || reminderTime >= "23:00") {
    setFamilyStatus("Enter a child name and a reminder time before 11:00 PM.", true);
    return;
  }
  const submitButton = elements.familyChildForm.querySelector("button[type='submit']");
  submitButton.disabled = true;
  try {
    const user = await getFamilyUser(await getFamilyClient());
    const { error } = await familyClient.from("family_children").insert({
      parent_user_id: user.id,
      name,
      reminder_enabled: false,
      reminder_time: reminderTime,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
    });
    if (error) throw error;
    elements.familyChildForm.reset();
    elements.familyChildReminderTime.value = "19:00";
    setFamilyStatus(`Added ${name}'s profile. Select it on the child's device, then enable notifications there.`);
    await loadFamilyDashboard();
  } catch (error) {
    setFamilyStatus(`Child profile could not be added: ${error.message}`, true);
  } finally {
    submitButton.disabled = false;
  }
});
elements.enableFamilyParentAlerts.addEventListener("click", async () => {
  elements.enableFamilyParentAlerts.disabled = true;
  try {
    const client = await getFamilyClient();
    const user = await getFamilyUser(client);
    if (familyParentAlertsEnabled) {
      const { error } = await client.from("family_parent_push_subscriptions")
        .delete().eq("parent_user_id", user.id);
      if (error) throw error;
      setFamilyStatus("Missed-reading alerts are off on this device.");
    } else {
      const { subscription } = await getOrCreatePushSubscription(client, getFamilyUser);
      const { error } = await client.from("family_parent_push_subscriptions").upsert({
        parent_user_id: user.id,
        subscription: subscription.toJSON(),
        updated_at: new Date().toISOString()
      }, { onConflict: "parent_user_id" });
      if (error) throw error;
      setFamilyStatus("Missed-reading alerts are enabled on this device.");
    }
    await loadFamilyDashboard();
  } catch (error) {
    setFamilyStatus(`Parent alerts could not be updated: ${error.message}`, true);
  } finally {
    elements.enableFamilyParentAlerts.disabled = false;
  }
});
elements.familySignOut.addEventListener("click", async () => {
  try {
    const client = await getFamilyClient();
    const { error } = await client.auth.signOut();
    if (error) throw error;
    activeFamilyChildId = "";
    localStorage.removeItem("bibleFamilyChildId");
    renderFamilyChildren([], []);
    await loadFamilyDashboard();
    setFamilyStatus("Signed out of the parent account.");
  } catch (error) {
    setFamilyStatus(`Could not sign out: ${error.message}`, true);
  }
});
elements.ownerAccessButton.addEventListener("click", () => {
  elements.accountDialog.close();
  elements.ownerDialog.showModal();
});
elements.closeOwnerDialog.addEventListener("click", () => elements.ownerDialog.close());
elements.ownerLoginForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!supabaseClient) {
    setOwnerStatus("Set up Supabase first. See supabase/setup.md.");
    return;
  }

  elements.ownerGoogleSignIn.disabled = true;
  try {
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: SHARE_URL
      }
    });
    if (error) throw error;
  } catch (error) {
    setOwnerStatus(`Sign-in failed: ${error.message}`, true);
    elements.ownerGoogleSignIn.disabled = false;
  }
});
elements.ownerSignOut.addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    setOwnerStatus(`Could not sign out: ${error.message}`, true);
    return;
  }
  setOwnerStatus("Signed out.");
});
elements.saveOwnerEvent.addEventListener("click", async () => {
  elements.saveOwnerEvent.disabled = true;
  try {
    if (!supabaseClient) throw new Error("Set up Supabase before saving a private event reminder.");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser();
    if (userError) throw userError;
    const user = userData.user;
    if (!user || user.email?.toLowerCase() !== OWNER_EMAIL || !user.email_confirmed_at) {
      throw new Error("Sign in with the confirmed owner account first.");
    }

    const title = elements.eventTitle.value.trim();
    const details = elements.eventDetails.value.trim();
    if (!title || !elements.eventDate.value || !elements.eventTime.value) {
      throw new Error("Enter an event name, date, and time.");
    }
    const eventAt = new Date(`${elements.eventDate.value}T${elements.eventTime.value}`);
    if (Number.isNaN(eventAt.getTime())) throw new Error("Enter a valid event date and time.");
    const leadMinutes = Number(elements.eventLeadTime.value);
    const notifyAt = new Date(eventAt.getTime() - leadMinutes * 60 * 1000);
    if (notifyAt <= new Date()) {
      throw new Error("The selected reminder time has already passed. Choose a future event or shorter lead time.");
    }

    const { subscription } = await getOrCreatePushSubscription();
    const { error } = await supabaseClient.from("owner_event_reminders").upsert({
      user_id: user.id,
      title,
      details,
      event_at: eventAt.toISOString(),
      notify_at: notifyAt.toISOString(),
      lead_minutes: leadMinutes,
      subscription: subscription.toJSON(),
      sent_at: null,
      claim_expires_at: null
    }, { onConflict: "user_id" });
    if (error) throw error;
    localStorage.removeItem("ownerBibleEvent");
    setOwnerStatus(`Private event reminder saved for ${notifyAt.toLocaleString()}.`);
  } catch (error) {
    setOwnerStatus(`Private event reminder could not be saved: ${error.message}`, true);
  } finally {
    elements.saveOwnerEvent.disabled = false;
  }
});
elements.clearEvent.addEventListener("click", async () => {
  elements.clearEvent.disabled = true;
  try {
    if (!supabaseClient) throw new Error("Set up Supabase before clearing the private event.");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser();
    if (userError) throw userError;
    const user = userData.user;
    if (!user || user.email?.toLowerCase() !== OWNER_EMAIL || !user.email_confirmed_at) {
      throw new Error("Sign in with the confirmed owner account first.");
    }

    const { error } = await supabaseClient
      .from("owner_event_reminders")
      .delete()
      .eq("user_id", user.id);
    if (error) throw error;
    localStorage.removeItem("ownerBibleEvent");
    await loadOwnerEventReminder(user.id);
    const client = await getReminderClient();
    const { data: reminderUser, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (reminderUser.session) {
      await removePushSubscriptionIfUnused(client, reminderUser.session.user.id);
    }
    setOwnerStatus("Private event reminder cleared.");
  } catch (error) {
    setOwnerStatus(`Private event reminder could not be cleared: ${error.message}`, true);
  } finally {
    elements.clearEvent.disabled = false;
  }
});
elements.ownerUpdateProgressForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!supabaseClient || !ownerAuthenticated) {
    setOwnerStatus("Sign in with the confirmed owner account to change 2027 progress.", true);
    return;
  }

  const rawValue = elements.ownerUpdateProgressInput.value.trim();
  const value = Number(rawValue);
  if (!rawValue || !Number.isInteger(value) || value < 0 || value > 100) {
    setOwnerStatus("Enter a whole-number progress value from 0 to 100.", true);
    return;
  }

  elements.saveOwnerUpdateProgress.disabled = true;
  try {
    const { data, error } = await supabaseClient
      .from("new_year_update_progress")
      .upsert(
        { id: 1, percent: value, updated_at: new Date().toISOString() },
        { onConflict: "id" }
      )
      .select("percent")
      .single();
    if (error) throw error;
    renderUpdateProgress(data.percent);
    elements.ownerUpdateProgressInput.value = String(data.percent);
    setOwnerStatus(`2027 update progress saved at ${data.percent}%.`);
  } catch (error) {
    setOwnerStatus(`2027 update progress could not be saved: ${error.message}`, true);
  } finally {
    elements.saveOwnerUpdateProgress.disabled = false;
  }
});
elements.updateForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!localAnnouncementMode && !supabaseClient) {
    setOwnerStatus("Set up Supabase before publishing announcements.", true);
    return;
  }

  const title = elements.updateTitle.value.trim();
  const body = elements.updateBody.value.trim();
  if (!title || !body) {
    setOwnerStatus("Enter an announcement title and details.", true);
    return;
  }

  const submitButton = document.querySelector("#publishUpdate");
  submitButton.disabled = true;
  try {
    if (localAnnouncementMode) {
      const announcements = readLocalAnnouncements();
      announcements.unshift({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        title,
        body,
        created_at: new Date().toISOString()
      });
      saveLocalAnnouncements(announcements);
      elements.updateForm.reset();
      await loadSiteUpdates(true);
      setOwnerStatus("Announcement saved in this browser only. It is not shared or sent as a notification.");
      return;
    }

    const { data: announcement, error } = await supabaseClient
      .from("site_updates")
      .insert({ title, body })
      .select("id")
      .single();
    if (error) throw error;
    let updateProgress = null;
    let updateProgressError = null;
    try {
      updateProgress = await increment2027UpdateProgress();
    } catch (error) {
      updateProgressError = error;
      const progressNote = document.querySelector("#updateFeatureProgressNote");
      if (progressNote) {
        progressNote.textContent = `The announcement was published, but 2027 progress could not be updated: ${error.message}`;
      }
    }
    elements.updateForm.reset();
    await loadSiteUpdates(true);
    const progressMessage = updateProgressError
      ? ` 2027 progress could not be updated: ${updateProgressError.message}`
      : ` 2027 update progress is now ${updateProgress}%.`;
    const { data: notificationResult, error: notificationError } = await supabaseClient.functions.invoke(
      "send-announcement-notifications",
      { body: { id: announcement.id, title, body } }
    );
    if (notificationError) {
      setOwnerStatus(`Announcement published, but push notifications could not be sent: ${notificationError.message}.${progressMessage}`, true);
      return;
    }
    if (notificationResult.failed || notificationResult.expired) {
      setOwnerStatus(`Announcement published; sent to ${notificationResult.sent} device(s), but ${notificationResult.failed + notificationResult.expired} could not be notified.${progressMessage}`, true);
    } else if (notificationResult.sent) {
      setOwnerStatus(`Announcement published and sent to ${notificationResult.sent} device(s).${progressMessage}`);
    } else {
      setOwnerStatus(`Announcement published. No devices are subscribed to announcement notifications yet.${progressMessage}`);
    }
  } catch (error) {
    setOwnerStatus(`Announcement could not be published: ${error.message}`, true);
  } finally {
    submitButton.disabled = false;
  }
});
elements.refreshAnnouncementCounts.addEventListener("click", async () => {
  elements.refreshAnnouncementCounts.disabled = true;
  try {
    await loadSiteUpdates(true);
  } catch (error) {
    setOwnerStatus(`Announcement counts could not be refreshed: ${error.message}`, true);
  } finally {
    elements.refreshAnnouncementCounts.disabled = false;
  }
});
elements.ownerUpdatesList.addEventListener("click", async event => {
  const button = event.target.closest("[data-delete-update]");
  if (!button || !window.confirm("Delete this announcement from the public feed?")) return;
  if (localAnnouncementMode) {
    try {
      const announcements = readLocalAnnouncements()
        .filter(update => update.id !== button.dataset.deleteUpdate);
      saveLocalAnnouncements(announcements);
      await loadSiteUpdates(true);
      setOwnerStatus("Local announcement deleted from this browser.");
    } catch (error) {
      setOwnerStatus(`Local announcement could not be deleted: ${error.message}`, true);
    }
    return;
  }

  try {
    const { error } = await supabaseClient
      .from("site_updates")
      .delete()
      .eq("id", button.dataset.deleteUpdate);
    if (error) throw error;
    setOwnerStatus("Announcement deleted.");
    await loadSiteUpdates(true);
  } catch (error) {
    setOwnerStatus(`Announcement could not be deleted: ${error.message}`, true);
  }
});
elements.shareButton.addEventListener("click", () => {
  elements.shareLink.value = SHARE_URL;
  elements.whatsappShare.href = `https://wa.me/?text=${encodeURIComponent(`Bible Highlight: ${SHARE_URL}`)}`;
  elements.shareQr.src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(SHARE_URL)}`;
  elements.shareStatus.textContent = "";
  elements.shareStatus.classList.remove("error");
  elements.shareDialog.showModal();
});
elements.closeShare.addEventListener("click", () => elements.shareDialog.close());
elements.shareLink.addEventListener("click", event => event.target.select());
elements.copyShareLink.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(SHARE_URL);
    elements.shareStatus.textContent = "Website link copied.";
  } catch (error) {
    elements.shareStatus.textContent = `Could not copy the link: ${error.message}`;
    elements.shareStatus.classList.add("error");
  }
});
elements.speechVolume.addEventListener("input", event => {
  const volume = Number(event.target.value);
  elements.speechVolumeValue.value = `${Math.round(volume * 100)}%`;
  localStorage.setItem("bibleSpeechVolume", String(volume));
});
elements.speechVolume.addEventListener("change", event => {
  recordFamilyActivity("setting", null, "Speech volume", `${Math.round(Number(event.target.value) * 100)}%`);
});
elements.quietMode.addEventListener("change", event => {
  state.quietMode = event.target.checked;
  localStorage.setItem("bibleQuietMode", String(state.quietMode));
  recordFamilyActivity("setting", null, "Quiet mode", state.quietMode ? "On" : "Off");
  if (state.quietMode && "speechSynthesis" in window && speechSynthesis.speaking) {
    stopSpeech(false);
  }
  setReadingStatus(state.quietMode
    ? "Quiet mode is on. New narration will be muted."
    : "Quiet mode is off. Narration volume restored.");
});
elements.sleepTimer.addEventListener("change", event => {
  localStorage.setItem("bibleSleepTimer", event.target.value);
  recordFamilyActivity("setting", null, "Sleep timer", event.target.selectedOptions[0].textContent);
});
elements.bedtimeMode.addEventListener("change", event => {
  state.bedtimeMode = event.target.checked;
  localStorage.setItem("bibleBedtimeMode", String(state.bedtimeMode));
  recordFamilyActivity("setting", null, "Bedtime mode", state.bedtimeMode ? "On" : "Off");
  document.body.classList.toggle("bedtime-mode", state.bedtimeMode);
  setReadingStatus(state.bedtimeMode
    ? "Bedtime mode is on: the screen is dimmed and narration is slower."
    : "Bedtime mode is off.");
});
elements.darkMode.addEventListener("change", event => {
  applyDarkMode(event.target.checked);
  recordFamilyActivity("setting", null, "Dark mode", event.target.checked ? "On" : "Off");
  setReadingStatus(event.target.checked ? "Dark mode is on." : "Dark mode is off.");
});
elements.themeButton.addEventListener("click", () => {
  if (state.kidsMode) {
    requestParentPin(() => {
      applyDarkMode(!state.darkMode);
      recordFamilyActivity("setting", null, "Dark mode", state.darkMode ? "On" : "Off");
      setReadingStatus(state.darkMode ? "Dark mode is on." : "Dark mode is off.");
    }, "verify");
    return;
  }
  applyDarkMode(!state.darkMode);
  recordFamilyActivity("setting", null, "Dark mode", state.darkMode ? "On" : "Off");
  setReadingStatus(state.darkMode ? "Dark mode is on." : "Dark mode is off.");
});
elements.kidsMode.addEventListener("change", event => {
  if (event.target.checked) {
    let hasParentPin = false;
    try {
      hasParentPin = Boolean(getParentPinRecord());
    } catch (error) {
      event.target.checked = false;
      setReadingStatus(error.message, true);
      return;
    }
    if (!hasParentPin) {
      event.target.checked = false;
      requestParentPin(() => applyKidsMode(true), "setup");
      return;
    }
  }
  applyKidsMode(event.target.checked);
});
elements.kidsPractice.addEventListener("change", event => {
  if (event.target.checked) {
    startKidsPractice();
  } else {
    stopKidsPractice();
    stopSpeech(false);
    setReadingStatus("Kids Practice is off.");
  }
});
elements.backgroundTheme.addEventListener("change", event => {
  applyBackgroundTheme(event.target.value);
  recordFamilyActivity("setting", null, "Background style", event.target.selectedOptions[0].textContent);
  const labels = {
    plain: "Plain paper",
    auto: "the scene for this chapter",
    space: "Space",
    cross: "Sunrise cross",
    jesus: "Jesus illustration",
    welcome: "Welcome to the Bible Highlights",
    "new-year": "Happy New Year 2027"
  };
  setReadingStatus(`Background set to ${labels[state.backgroundTheme]}.`);
});
document.querySelector("#openNotes").addEventListener("click", openNotes);
document.querySelector("#closeNotes").addEventListener("click", () => elements.notesDialog.close());
elements.notesDialog.addEventListener("close", stopNoteDictation);
elements.noteDictationButton.addEventListener("click", toggleNoteDictation);
elements.verseLabelForm.addEventListener("submit", addVerseLabel);
document.querySelector("#saveNote").addEventListener("click", saveNote);
elements.deleteNote.addEventListener("click", () => {
  const key = verseKey(state.bookIndex, state.chapterIndex, state.selectedVerseIndex);
  if (!state.notes[key] || !window.confirm(`Delete your note for ${currentReference()}?`)) return;
  delete state.notes[key];
  localStorage.setItem("bibleNotes", JSON.stringify(state.notes));
  elements.noteText.value = "";
  elements.deleteNote.disabled = true;
  renderNotesList();
  setReadingStatus(`Note deleted for ${currentReference()}.`);
});
document.querySelector("#openPrayerList").addEventListener("click", () => {
  elements.prayerReference.value = currentReference();
  elements.prayerText.value = "";
  renderPrayerRequests();
  elements.prayerDialog.showModal();
});
document.querySelector("#closePrayerList").addEventListener("click", () => elements.prayerDialog.close());
document.querySelector("#addPrayerRequest").addEventListener("click", addPrayerRequest);
elements.searchInput.addEventListener("input", event => search(event.target.value));
elements.verses.addEventListener("mouseup", updateSelectionStatus);
elements.verses.addEventListener("touchend", updateSelectionStatus);
document.addEventListener("selectionchange", updateSelectionStatus);
if ("speechSynthesis" in window) {
  speechSynthesis.onvoiceschanged = populateSpeechVoices;
  populateSpeechVoices();
} else {
  elements.speechVoice.disabled = true;
}
const compactSpeechControls = window.matchMedia("(max-width: 520px)");
function updateSpeechControlsLayout(event) {
  elements.speechControls.open = state.kidsMode || !event.matches;
}
updateSpeechControlsLayout(compactSpeechControls);
if (compactSpeechControls.addEventListener) {
  compactSpeechControls.addEventListener("change", updateSpeechControlsLayout);
} else {
  compactSpeechControls.addListener(updateSpeechControlsLayout);
}
if (compactSpeechControls.matches) {
  if ("ontouchstart" in window || navigator.maxTouchPoints > 0) {
    setReadingStatus("Touch and hold a word, drag the handles, then choose Read selection.");
  }
}
loadReadingSettings();
elements.speechVoice.addEventListener("change", event => {
  localStorage.setItem("bibleSpeechVoice", event.target.value);
  recordFamilyActivity("setting", null, "Narration voice", event.target.selectedOptions[0].textContent);
});
elements.speechSpeed.addEventListener("change", event => {
  recordFamilyActivity("setting", null, "Narration speed", `${event.target.value}×`);
});
elements.playSelection.addEventListener("click", speakSelection);
elements.playVerse.addEventListener("click", speakVerse);
elements.playChapter.addEventListener("click", speakChapter);
elements.stopSpeech.addEventListener("click", () => {
  stopSpeech();
});
elements.pauseSpeech.addEventListener("click", () => {
  if (!("speechSynthesis" in window) || !speechSynthesis.speaking) return;
  if (speechSynthesis.paused) {
    resumeSpeech();
  } else {
    pauseSpeech();
  }
});
configureSpeechMediaSession();
elements.bookmarkButton.addEventListener("click", toggleBookmark);
elements.bookmarksButton.addEventListener("click", () => {
  renderBookmarks();
  elements.bookmarksDialog.showModal();
});
elements.closeBookmarks.addEventListener("click", () => elements.bookmarksDialog.close());

function initializeNewYearPet() {
  const newYearPet = document.querySelector("#newYearPet");
  const closeNewYearPet = document.querySelector("#closeNewYearPet");
  const newYearWelcome = document.querySelector("#newYearWelcome");
  const newYearConfetti = document.querySelector("#newYearConfetti");
  const newYearCountdown = document.querySelector("#newYearCountdown");
  const countdownParts = {
    days: document.querySelector("#countdownDays"),
    hours: document.querySelector("#countdownHours"),
    minutes: document.querySelector("#countdownMinutes"),
    seconds: document.querySelector("#countdownSeconds")
  };
  const countdownStatus = document.querySelector("#countdownStatus");
  const updateTimelineProgress = document.querySelector("#updateTimelineProgress");
  const updateTimelinePercent = document.querySelector("#updateTimelinePercent");
  if (!newYearPet || !closeNewYearPet) {
    throw new Error("The 2027 celebration markup is missing required elements.");
  }

  if (newYearConfetti && newYearConfetti.childElementCount === 0) {
    for (let index = 0; index < 34; index += 1) {
      const piece = document.createElement("span");
      piece.className = "new-year-confetti-piece";
      piece.style.left = `${(index * 37) % 100}%`;
      piece.style.width = `${6 + (index % 5)}px`;
      piece.style.height = `${10 + (index % 8)}px`;
      piece.style.background = ["#f7c948", "#6dd5ed", "#ef476f", "#06d6a0"][index % 4];
      piece.style.animationDuration = `${5 + (index % 7)}s`;
      piece.style.animationDelay = `${-(index % 12)}s`;
      piece.style.setProperty("--confetti-drift", `${-70 + (index % 141)}px`);
      newYearConfetti.appendChild(piece);
    }
  }

  if (newYearConfetti) newYearConfetti.hidden = true;
  let celebrationTimer = null;
  function startNewYearCelebration() {
    celebrationTimer = null;
    if (newYearWelcome) newYearWelcome.hidden = true;
    newYearPet.hidden = false;
    if (newYearConfetti) newYearConfetti.hidden = false;
  }

  closeNewYearPet.addEventListener("click", () => {
    newYearPet.hidden = true;
    if (newYearConfetti) newYearConfetti.hidden = true;
  });

  if (
    newYearCountdown &&
    Object.values(countdownParts).every(Boolean) &&
    countdownStatus &&
    updateTimelineProgress &&
    updateTimelinePercent
  ) {
    const newYearStart = new Date(2027, 0, 1, 0, 0, 0);
    const updateAnnouncedAt = new Date(2026, 11, 10, 0, 0, 0);
    const countdownTestKey = "newYearCountdownTestMode";
    const celebrationBackgroundKey = "newYear2027BackgroundApplied";

    function updateNewYearCountdown() {
      const now = new Date();
      const countdownTestMode = ownerAuthenticated && localStorage.getItem(countdownTestKey) === "true";
      const countdownComplete = countdownTestMode || now >= newYearStart;
      const updateTimelineRatio = countdownComplete
        ? 1
        : Math.min(1, Math.max(0,
          (now.getTime() - updateAnnouncedAt.getTime()) /
          (newYearStart.getTime() - updateAnnouncedAt.getTime())
        ));
      const updateTimelineProgressPercent = updateTimelineRatio * 100;
      updateTimelineProgress.value = updateTimelineProgressPercent;
      updateTimelinePercent.textContent = `${Math.floor(updateTimelineProgressPercent)}%`;
      updateTimelineProgress.textContent = `${Math.floor(updateTimelineProgressPercent)}%`;

      if (countdownComplete) {
        const justArrived = !newYearCountdown.classList.contains("is-arrived");
        if (localStorage.getItem(celebrationBackgroundKey) !== "true") {
          applyBackgroundTheme("new-year");
          localStorage.setItem(celebrationBackgroundKey, "true");
        }
        countdownParts.days.textContent = "00";
        countdownParts.hours.textContent = "00";
        countdownParts.minutes.textContent = "00";
        countdownParts.seconds.textContent = "00";
        countdownStatus.textContent = countdownTestMode
          ? "Test mode: countdown complete"
          : "The 2027 update is here!";
        newYearCountdown.setAttribute(
          "aria-label",
          countdownTestMode ? "Countdown test complete: zero" : "Happy New Year 2027"
        );
        newYearCountdown.classList.add("is-arrived");
        if (justArrived) {
          if (newYearWelcome) {
            newYearWelcome.hidden = false;
            celebrationTimer = window.setTimeout(startNewYearCelebration, 10_000);
          } else {
            startNewYearCelebration();
          }
        }
        return;
      }

      const remaining = newYearStart.getTime() - now.getTime();
      const totalSeconds = Math.max(0, Math.floor(remaining / 1000));
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      countdownParts.days.textContent = String(days).padStart(2, "0");
      countdownParts.hours.textContent = String(hours).padStart(2, "0");
      countdownParts.minutes.textContent = String(minutes).padStart(2, "0");
      countdownParts.seconds.textContent = String(seconds).padStart(2, "0");
      countdownStatus.textContent = "Time until the 2027 update";
      newYearCountdown.setAttribute(
        "aria-label",
        `Countdown to 2027: ${days} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds`
      );
      newYearCountdown.classList.remove("is-arrived");
    }

    updateNewYearCountdown();
    refreshNewYearCountdown = updateNewYearCountdown;
    window.setInterval(updateNewYearCountdown, 1000);

    const testCountdownButton = document.querySelector("#testNewYearCountdown");
    const resetCountdownButton = document.querySelector("#resetNewYearCountdown");
    const countdownTestStatus = document.querySelector("#newYearCountdownTestStatus");
    if (testCountdownButton && resetCountdownButton && countdownTestStatus) {
      testCountdownButton.addEventListener("click", () => {
        if (!ownerAuthenticated) {
          countdownTestStatus.textContent = "Sign in with the confirmed owner account to run this test.";
          return;
        }
        localStorage.setItem(countdownTestKey, "true");
        localStorage.removeItem(celebrationBackgroundKey);
        updateNewYearCountdown();
        countdownTestStatus.textContent = "Countdown is at zero and the 2027 wallpaper is showing.";
      });
      resetNewYearCountdownTestState = () => {
        localStorage.removeItem(countdownTestKey);
        localStorage.removeItem(celebrationBackgroundKey);
        if (celebrationTimer !== null) {
          window.clearTimeout(celebrationTimer);
          celebrationTimer = null;
        }
        newYearWelcome.hidden = true;
        newYearPet.hidden = true;
        if (newYearConfetti) newYearConfetti.hidden = true;
        applyBackgroundTheme("welcome");
        updateNewYearCountdown();
      };
      resetCountdownButton.addEventListener("click", () => {
        if (!ownerAuthenticated) {
          countdownTestStatus.textContent = "Sign in with the confirmed owner account to reset this test.";
          return;
        }
        resetNewYearCountdownTestState();
        countdownTestStatus.textContent = "Test reset. The countdown now follows the real date until January 1, 2027.";
      });
    }
  } else {
    throw new Error("The 2027 countdown dashboard is missing required elements.");
  }
}

initializeNewYearPet();

function initializeUpdateRoadmap() {
  const dialog = document.querySelector("#updateFeatureDialog");
  const heading = document.querySelector("#updateFeatureHeading");
  const description = document.querySelector("#updateFeatureDescription");
  const detailsList = document.querySelector("#updateFeatureDetails");
  const closeButton = document.querySelector("#closeUpdateFeatureDialog");
  const roadmap = document.querySelector("#updateRoadmap");
  if (!dialog || !heading || !description || !detailsList || !closeButton || !roadmap) {
    throw new Error("The 2027 update roadmap is missing required dialog elements.");
  }

  const featureDetails = {
    contextual: {
      heading: "Milestone 1: Contextual Discovery",
      description: "The planned highlight workflow connects a selected verse with study material for that specific passage.",
      points: [
        "Offer related Bible passages and cross-references.",
        "Link original-language words to Strong’s Concordance entries.",
        "Show commentary relevant to the highlighted section."
      ]
    },
    thematic: {
      heading: "Milestone 2: Thematic Indexing",
      description: "The planned index organizes saved highlights into topical lists for focused study.",
      points: [
        "Suggest topics such as faith, forgiveness, and prophecy from highlighted text.",
        "Gather related highlights into browsable study lists.",
        "Let readers review suggested topics before relying on them."
      ]
    }
  };

  roadmap.querySelectorAll("[data-feature-details]").forEach(button => {
    button.addEventListener("click", () => {
      const details = featureDetails[button.dataset.featureDetails];
      if (!details) throw new Error(`Unknown 2027 roadmap feature: ${button.dataset.featureDetails}`);
      heading.textContent = details.heading;
      description.textContent = details.description;
      detailsList.replaceChildren(...details.points.map(point => {
        const item = document.createElement("li");
        item.textContent = point;
        return item;
      }));
      dialog.showModal();
    });
  });

  closeButton.addEventListener("click", () => dialog.close());
}

initializeUpdateRoadmap();

function initializeUpdateSoonPopup() {
  const popup = document.querySelector("#updateSoonPopup");
  const image = document.querySelector("#updateSoonImage");
  const closeButton = document.querySelector("#closeUpdateSoonPopup");
  if (!popup || !image || !closeButton) return;

  let lastImageTapAt = 0;
  function showPopup() {
    popup.hidden = false;
    closeButton.focus({ preventScroll: true });
  }
  function dismissPopup() {
    popup.hidden = true;
    lastImageTapAt = 0;
  }

  image.addEventListener("pointerup", () => {
    const now = Date.now();
    if (now - lastImageTapAt <= 600) {
      dismissPopup();
    } else {
      lastImageTapAt = now;
    }
  });
  closeButton.addEventListener("click", dismissPopup);
  popup.addEventListener("keydown", event => {
    if (event.key === "Escape") dismissPopup();
  });

  showPopup();
  window.setInterval(showPopup, 20 * 60 * 1000);
}

initializeUpdateSoonPopup();

loadBible().catch(error => {
  elements.verses.innerHTML = `<p>${escapeHtml(error.message)}</p>`;
});
initializeOwnerFeatures();
initializeReadingReminder();
initializeAnnouncementNotifications();
if (activeFamilyChildId) loadFamilyChildDevice();
