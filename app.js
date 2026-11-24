const DB_KEY = "gartenbande:v2:state";
const USER_KEY = "gartenbande:v2:user";
const SUPABASE_URL = "https://kyjcbmwzcxbymbcuwtfw.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable__hA3dloiAmPSDNqknW4GlA_NFXxTF11";

let supabaseClient = null;
let supabaseUser = null;
let remoteReady = false;
let remoteIssueShown = false;

window.addEventListener("error", (event) => {
  const target = document.querySelector("#alertStrip");
  if (target) {
    target.classList.add("has-alert");
    target.innerHTML = `<p>App-Hinweis</p><strong>${event.message}</strong>`;
  }
});

function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

const defaultPlazas = [
  "Hemmingen-Westerfeld",
  "Hiddestorf",
  "Arnum",
  "Devese",
  "Wilkenburg",
  "Harkenbleck",
  "Ohlendorf"
];

const districts = defaultPlazas;
const OBSERVATION = "Außergewöhnliche Beobachtung";
const boardKinds = {
  info: ["info"],
  help: ["help", "lend", "plants"],
  events: ["events"],
  nature: ["moment", "challenge"]
};
const observationDate = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });

const modules = [
  {
    kind: "moment",
    code: "MO",
    title: "Der Moment",
    short: "Foto, ein Satz, fertig.",
    color: "#ffd34d",
    visibleAtStart: true,
    types: ["Gartenmoment", "Tier gesichtet", "Bluete", "Ernte", "Sonnenuntergang"]
  },
  {
    kind: "plants",
    code: "PT",
    title: "Pflanzentausch",
    short: "Biete oder suche Pflanzen.",
    color: "#7fc66f",
    visibleAtStart: true,
    types: ["Biete", "Suche"]
  },
  {
    kind: "lend",
    code: "LH",
    title: "Leihen & Helfen",
    short: "Werkzeug, Ger\u00e4te, kleine Hilfe.",
    color: "#9bd9f4",
    visibleAtStart: false,
    types: ["Suche", "Biete"]
  },
  {
    kind: "help",
    code: "NH",
    title: "Nachbarschaftshilfe",
    short: "Blumen giessen, Baumarkt, Tragen.",
    color: "#ffb47b",
    visibleAtStart: true,
    types: ["Ich brauche Hilfe", "Ich kann helfen"]
  },
  {
    kind: "info",
    code: "IN",
    title: "Hinweise & Vermisst",
    short: "Wichtiges schnell teilen.",
    color: "#b92722",
    visibleAtStart: true,
    alert: true,
    types: ["Vermisst", "Achtung", "Strassensperrung", "Weg & Beleuchtung", "Fundtier", "Offenes Gartentor"]
  },
  {
    kind: "events",
    code: "DP",
    title: "Termine",
    short: "Lokale Termine und Treffen.",
    color: "#f3c467",
    visibleAtStart: false,
    types: ["Grillabend", "Strassenfest", "Pflanzentausch", "Markt", "Sonstiger Termin"]
  },
  {
    kind: "challenge",
    code: "CH",
    title: "Challenge des Monats",
    short: "Eine ruhige Monatsidee.",
    color: "#ff8daf",
    visibleAtStart: false,
    types: ["Monatschallenge"]
  }
];

const monthlyChallenges = {
  2: ["Erste Bluete", "Zeig die erste Bluete, die dir in Hemmingen auffaellt."],
  3: ["Insektenfoto", "Ein kleines Insekt, gross gesehen."],
  4: ["Schoenste Rose", "Rosenmonat ohne Wettbewerbskrach."],
  5: ["Erste Ernte", "Erdbeere, Salat, Apfel: was ist zuerst da?"],
  6: ["Sonnenblume", "Finde oder pflanze die freundlichste Sonnenblume."],
  7: ["Groesste Tomate", "Gross, krumm, schoen: Tomaten duerfen Charakter haben."],
  8: ["Herbsternte", "Apfel, Birne, Kuerbis oder ein voller Korb."],
  9: ["Kuerbis", "Der Oktober gehoert den Kuerbissen."],
  11: ["Schoenster Vorgarten", "Ein winterlicher Blick vor die Haustuer."]
};

const dailyChallenges = [
  {
    title: "Erste Tomate geerntet",
    prompt: "Wer entdeckt heute die erste rote Tomate?",
    icon: "🍅",
    tree: "🍃"
  },
  {
    title: "Sonnenblume über 1 m",
    prompt: "Zeig eine Sonnenblume, die schon ordentlich Richtung Himmel will.",
    icon: "🌻",
    tree: "🌿"
  },
  {
    title: "Schmetterling fotografiert",
    prompt: "Ein kurzer Flügelschlag reicht. Foto teilen, fertig.",
    icon: "🦋",
    tree: "🌸"
  },
  {
    title: "Erste Erdbeere",
    prompt: "Rot, klein, stolz: Wer hat die erste Erdbeere?",
    icon: "🍓",
    tree: "🍃"
  },
  {
    title: "Vogel im Garten entdeckt",
    prompt: "Amsel, Meise, Spatz: Heute zählt jeder Besuch.",
    icon: "🐦",
    tree: "🌿"
  },
  {
    title: "Regenbogen nach Regen",
    prompt: "Wenn es schimmert: schnell ein Foto für den Dorfplatz.",
    icon: "🌈",
    tree: "🌸"
  }
];

const avatarLevels = [
  {
    key: "new",
    avatar: "🌱",
    title: "Keimling",
    unlock: "Anmeldung"
  },
  {
    key: "active",
    avatar: "🌿",
    title: "Gartenfreund",
    unlock: "erster Beitrag"
  },
  {
    key: "helper",
    avatar: "🤝",
    title: "Gute Seele",
    unlock: "erste Hilfe"
  },
  {
    key: "trader",
    avatar: "🌻",
    title: "Ablegerpate",
    unlock: "erster Tausch"
  },
  {
    key: "watcher",
    avatar: "🐦",
    title: "Naturfreund",
    unlock: "erste Sichtung"
  },
  {
    key: "activist",
    avatar: "🌳",
    title: "Gartenpate",
    unlock: "10 Aktionen"
  },
  {
    key: "legend",
    avatar: "🌳🏡",
    title: "H\u00fcter der Gartenbande",
    unlock: "langfristig aktiv"
  }
];

const defaultProfile = {
  id: createId(),
  name: "",
  email: "",
  nickname: "",
  district: "Hemmingen-Westerfeld",
  rulesAccepted: false,
  isAdmin: false
};

const defaultState = {
  activeKind: "moment",
  activePlaza: "Hemmingen-Westerfeld",
  plazas: defaultPlazas.map((name) => ({ id: createId(), name, active: true, builtIn: true })),
  unlocked: false,
  introHidden: false,
  members: {},
  users: [],
  customChallenge: null,
  reactions: [],
  comments: [],
  entries: []
};

const els = {
  dailyChallengeCard: document.querySelector("#dailyChallengeCard"),
  miniFeed: document.querySelector("#miniFeed"),
  districtList: document.querySelector("#districtList"),
  resolutionPanel: document.querySelector("#resolutionPanel"),
  boardFilters: document.querySelector("#boardFilters"),
  monthlyTitle: document.querySelector("#monthlyTitle"),
  monthlyText: document.querySelector("#monthlyText"),
  pwaStatus: document.querySelector("#pwaStatus"),
  installHint: document.querySelector("#installHint"),
  installButton: document.querySelector("#installButton"),
  plazaSelect: document.querySelector("#plazaSelect"),
  activePlazaName: document.querySelector("#activePlazaName"),
  authForm: document.querySelector("#authForm"),
  authStatus: document.querySelector("#authStatus"),
  signOutButton: document.querySelector("#signOutButton"),
  moduleEyebrow: document.querySelector("#moduleEyebrow"),
  moduleTitle: document.querySelector("#moduleTitle"),
  moduleCreate: document.querySelector("#moduleCreate"),
  entryList: document.querySelector("#entryList"),
  albumHero: document.querySelector("#albumHero"),
  badgeRow: document.querySelector("#badgeRow"),
  myEntries: document.querySelector("#myEntries"),
  avatarCard: document.querySelector("#avatarCard"),
  profileForm: document.querySelector("#profileForm"),
  adminDashboard: document.querySelector("#adminDashboard"),
  moderationList: document.querySelector("#moderationList"),
  openObservationList: document.querySelector("#openObservationList"),
  challengeForm: document.querySelector("#challengeForm"),
  adminUsers: document.querySelector("#adminUsers"),
  plazaForm: document.querySelector("#plazaForm"),
  plazaList: document.querySelector("#plazaList"),
  adminButton: document.querySelector("#adminButton"),
  resetDemo: document.querySelector("#resetDemo"),
  composeDialog: document.querySelector("#composeDialog"),
  observationDialog: document.querySelector("#observationDialog"),
  observationFields: document.querySelector("#observationFields"),
  entryError: document.querySelector("#entryError"),
  entrySubmit: document.querySelector("#entrySubmit"),
  entryTextLabel: document.querySelector("#entryTextLabel"),
  entryTypeLabel: document.querySelector("#entryTypeLabel"),
  helpDialog: document.querySelector("#helpDialog"),
  helpForm: document.querySelector("#helpForm"),
  helpDistrict: document.querySelector("#helpDistrict"),
  entryDialog: document.querySelector("#entryDialog"),
  entryForm: document.querySelector("#entryForm"),
  dialogEyebrow: document.querySelector("#dialogEyebrow"),
  dialogTitle: document.querySelector("#dialogTitle"),
  entryKind: document.querySelector("#entryKind"),
  entryType: document.querySelector("#entryType"),
  entryDistrict: document.querySelector("#entryDistrict"),
  contactLabel: document.querySelector("#contactLabel"),
  swapCheckboxLabel: document.querySelector("#swapCheckboxLabel"),
  photoInput: document.querySelector("#photoInput"),
  photoDrop: document.querySelector("#photoDrop"),
  photoPreview: document.querySelector("#photoPreview"),
  photoDropText: document.querySelector("#photoDropText")
};

let state;
let profile;
let pendingImageData = "";
let deferredInstallPrompt = null;
let boardFilter = "all";
let observationEntryId;
let sessionsLoaded = false;
state = loadState();
profile = loadProfile();

function loadState() {
  try {
    const stored = JSON.parse(localStorage.getItem(DB_KEY));
    if (stored?.entries) return normalizeState(stored);
  } catch (error) {
    console.warn("Could not read state", error);
  }
  return structuredClone(defaultState);
}

function normalizeState(stored) {
  return {
    ...structuredClone(defaultState),
    ...stored,
    activePlaza: stored.activePlaza || stored?.plazas?.[0]?.name || defaultState.activePlaza,
    plazas: cleanPlazas(stored.plazas),
    members: cleanMemberCounts(stored.members),
    users: cleanUsers(stored.users),
    reactions: stored.reactions || [],
    comments: stored.comments || [],
    entries: stored.entries.filter((entry) => !isObservation(entry) && entry.userId !== "seed").map((entry) => ({
      approved: entry.kind !== "info",
      ...entry
    }))
  };
}

function cleanPlazas(plazas = []) {
  const byName = new Map();
  [...defaultState.plazas, ...(plazas || [])].forEach((plaza) => {
    const name = normalizePlazaName(plaza?.name || plaza);
    if (!name) return;
    byName.set(name.toLowerCase(), {
      id: plaza?.id || createId(),
      name,
      active: plaza?.active !== false,
      builtIn: Boolean(plaza?.builtIn)
    });
  });
  return [...byName.values()].filter((plaza) => plaza.active);
}

function normalizePlazaName(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

function villagePlazas() {
  const list = cleanPlazas(globalThis.state?.plazas || state?.plazas || defaultState.plazas);
  return list.length ? list : cleanPlazas(defaultState.plazas);
}

function plazaNames() {
  return villagePlazas().map((plaza) => plaza.name);
}

function activePlaza() {
  const names = plazaNames();
  if (names.includes(state.activePlaza)) return state.activePlaza;
  if (names.includes(profile.district)) return profile.district;
  return names[0] || "Hemmingen-Westerfeld";
}

function setActivePlaza(name) {
  state.activePlaza = plazaNames().includes(name) ? name : activePlaza();
  saveState();
}

function plazaOptions(selected = activePlaza()) {
  return plazaNames()
    .map((name) => `<option ${name === selected ? "selected" : ""}>${escapeHtml(name)}</option>`)
    .join("");
}

function renderPlazaControls() {
  const current = activePlaza();
  if (els.activePlazaName) els.activePlazaName.textContent = current;
  if (els.plazaSelect) els.plazaSelect.innerHTML = plazaOptions(current);
  if (els.profileForm?.district) els.profileForm.district.innerHTML = plazaOptions(profile.district || current);
  if (els.entryDistrict) els.entryDistrict.innerHTML = plazaOptions(current);
  if (els.helpDistrict) els.helpDistrict.innerHTML = plazaOptions(current);
}

function cleanUsers(users = []) {
  const demoNames = new Set(["Mira Gartenfreund", "Jens", "Nele"]);
  return (users || []).filter((user) => user?.id || !demoNames.has(user?.name));
}

function cleanMemberCounts(members = {}) {
  const counts = {};
  for (const district of plazaNames()) counts[district] = 0;
  return counts;
}

function loadProfile() {
  try {
    const stored = JSON.parse(localStorage.getItem(USER_KEY));
    if (stored?.id) return stored;
  } catch (error) {
    console.warn("Could not read profile", error);
  }
  localStorage.setItem(USER_KEY, JSON.stringify(defaultProfile));
  return structuredClone(defaultProfile);
}

function saveState() {
  localStorage.setItem(DB_KEY, JSON.stringify({
    ...state,
    entries: state.entries.filter((entry) => !isObservation(entry))
  }));
}

function saveProfile() {
  localStorage.setItem(USER_KEY, JSON.stringify(profile));
}

function authRedirectUrl() {
  if (location.protocol === "file:") return location.href;
  return `${location.origin}/`;
}

function readableAuthError(error) {
  const message = String(error?.message || error?.error_description || error || "").trim();
  const lower = message.toLowerCase();
  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("network error") ||
    lower.includes("remotename") ||
    lower.includes("name resolution")
  ) {
    return "Supabase ist nicht erreichbar. Bitte Projekt-URL in Supabase pruefen oder Netzwerk/DNS kurz spaeter erneut versuchen.";
  }
  if (lower.includes("redirect") || lower.includes("not allowed")) {
    return "Supabase lehnt die Weiterleitungs-Adresse ab. Bitte in Supabase die Domain als Redirect URL eintragen.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Zu viele Anmeldeversuche. Bitte kurz warten und dann erneut probieren.";
  }
  if (lower.includes("smtp") || lower.includes("email")) {
    return "Der E-Mail-Versand ist in Supabase noch nicht voll eingerichtet.";
  }
  return message || "Anmeldelink konnte nicht gesendet werden.";
}

function initSupabaseClient() {
  if (!globalThis.supabase?.createClient) return;
  supabaseClient = globalThis.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });
}

async function bootSupabase() {
  initSupabaseClient();
  if (!supabaseClient) {
    sessionsLoaded = true;
    renderAuthStatus();
    return;
  }

  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    await applySession(data.session);
    supabaseClient.auth.onAuthStateChange((_event, session) => {
      applySession(session);
    });
  } catch (error) {
    sessionsLoaded = true;
    console.warn("Supabase auth not ready", error);
    renderAuthStatus("Supabase ist noch nicht erreichbar. Lokaler Modus bleibt aktiv.");
  }
}

async function applySession(session) {
  supabaseUser = session?.user || null;
  remoteReady = Boolean(supabaseUser);

  if (!supabaseUser) {
    state.entries = state.entries.filter((entry) => !isObservation(entry));
    profile.isAdmin = false;
    saveProfile();
    sessionsLoaded = true;
    renderAuthStatus();
    render();
    return;
  }

  if (profile.id !== supabaseUser.id) {
    state.entries = state.entries.filter((entry) => !isObservation(entry));
  }
  profile = {
    ...profile,
    id: supabaseUser.id,
    email: supabaseUser.email || profile.email,
    ...(profile.email === "mira@gartenbande.local" ? {
      name: "",
      nickname: "",
      district: "Hemmingen-Westerfeld",
      rulesAccepted: false
    } : {})
  };
  saveProfile();

  await ensureRemoteProfile();
  await loadRemotePlazas();
  await loadRemoteEntries();
  await loadRemoteEntryActivity();
  await loadRemoteProfiles();
  sessionsLoaded = true;
  render();
  if (!profile.name || !profile.rulesAccepted) showView("profileView");
}

function renderAuthStatus(message = "") {
  if (!els.authStatus || !els.authForm || !els.signOutButton) return;
  const showLocalProfile = !supabaseClient;
  els.profileForm?.classList.toggle("hidden", !showLocalProfile && !supabaseUser);
  els.resetDemo?.classList.toggle("hidden", Boolean(supabaseClient));
  els.adminButton?.classList.toggle("hidden", !profile.isAdmin);
  if (!supabaseClient) {
    els.authStatus.textContent = message || "Lokaler Beta-Modus. Supabase SDK nicht geladen.";
    els.authForm.classList.remove("hidden");
    els.signOutButton.classList.add("hidden");
    return;
  }
  if (supabaseUser) {
    els.authStatus.textContent = `Angemeldet als ${supabaseUser.email}`;
    els.authForm.classList.add("hidden");
    els.signOutButton.classList.remove("hidden");
    return;
  }
  els.authStatus.textContent = message || "Einmal anmelden. Öffne die E-Mail am besten auf diesem Gerät.";
  els.authForm.classList.remove("hidden");
  els.signOutButton.classList.add("hidden");
}

function isLoginRequired() {
  return Boolean(supabaseClient && !remoteReady);
}

function requireLogin() {
  if (!isLoginRequired()) return false;
  showToast("Bitte erst per E-Mail anmelden.");
  showView("profileView");
  return true;
}

async function ensureRemoteProfile() {
  if (!remoteReady) return;
  const row = profileToRemote();
  try {
    const { data, error } = await supabaseClient
      .from("profiles")
      .upsert(row, { onConflict: "id" })
      .select()
      .single();
    if (error) throw error;
    applyRemoteProfile(data);
    saveProfile();
  } catch (error) {
    reportRemoteIssue(error);
  }
}

function profileToRemote() {
  return {
    id: supabaseUser.id,
    email: profile.email || supabaseUser.email || "",
    name: profile.name || "",
    nickname: profile.nickname || "",
    district: profile.district || "Hemmingen-Westerfeld",
    rules_accepted: Boolean(profile.rulesAccepted)
  };
}

function applyRemoteProfile(row) {
  if (!row) return;
  profile = {
    ...profile,
    id: row.id || profile.id,
    email: row.email || profile.email,
    name: row.name || profile.name,
    nickname: row.nickname || profile.nickname,
    district: row.district || profile.district,
    rulesAccepted: Boolean(row.rules_accepted),
    isAdmin: Boolean(row.is_admin)
  };
}

async function loadRemoteEntries() {
  if (!remoteReady) return;
  const accountId = supabaseUser.id;
  try {
    const [{ data, error }, published] = await Promise.all([
      supabaseClient.from("entries").select("*").order("created_at", { ascending: false }),
      supabaseClient.rpc("dorfplatz_observations")
    ]);
    if (supabaseUser?.id !== accountId) return;
    if (error) throw error;
    if (published.error && published.error.code !== "PGRST202") console.warn("Beobachtungen konnten nicht geladen werden", published.error);
    const byId = new Map((data || []).map((row) => [row.id, entryFromRemote(row)]));
    for (const row of published.data || []) {
      if (!byId.has(row.id)) byId.set(row.id, entryFromRemote(row));
    }
    state.entries = [...byId.values()];
    saveState();
  } catch (error) {
    reportRemoteIssue(error);
  }
}

async function loadRemoteEntryActivity() {
  if (!remoteReady) return;
  try {
    const [{ data: reactions, error: reactionsError }, { data: comments, error: commentsError }] = await Promise.all([
      supabaseClient.from("entry_reactions").select("*"),
      supabaseClient.from("entry_comments").select("*").order("created_at", { ascending: true })
    ]);
    if (reactionsError) throw reactionsError;
    if (commentsError) throw commentsError;
    state.reactions = (reactions || []).map(reactionFromRemote);
    state.comments = (comments || []).map(commentFromRemote);
    saveState();
  } catch (error) {
    console.warn("Entry activity unavailable", error);
    state.reactions = state.reactions || [];
    state.comments = state.comments || [];
    saveState();
  }
}

async function loadRemotePlazas() {
  if (!remoteReady) return;
  try {
    const { data, error } = await supabaseClient
      .from("village_plazas")
      .select("id,name,active,built_in")
      .eq("active", true)
      .order("name", { ascending: true });
    if (error) throw error;
    state.plazas = cleanPlazas((data || []).map((row) => ({
      id: row.id,
      name: row.name,
      active: row.active,
      builtIn: row.built_in
    })));
    if (!plazaNames().includes(state.activePlaza)) state.activePlaza = activePlaza();
    saveState();
  } catch (error) {
    reportRemoteIssue(error);
  }
}

async function saveRemotePlaza(plaza) {
  if (!remoteReady || !profile.isAdmin) return plaza;
  const { data, error } = await supabaseClient
    .from("village_plazas")
    .insert({
      name: plaza.name,
      active: true,
      built_in: false
    })
    .select()
    .single();
  if (error) throw error;
  return {
    id: data.id,
    name: data.name,
    active: data.active,
    builtIn: data.built_in
  };
}

async function loadRemoteProfiles() {
  if (!remoteReady || !profile.isAdmin) {
    state.users = cleanUsers(state.users);
    state.members = memberCountsFromUsers(state.users);
    saveState();
    return;
  }

  try {
    const { data, error } = await supabaseClient
      .from("profiles")
      .select("id,email,name,nickname,district,status,is_admin,created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    state.users = (data || []).map(profileUserFromRemote);
    state.members = memberCountsFromUsers(state.users);
    saveState();
  } catch (error) {
    reportRemoteIssue(error);
    state.users = cleanUsers(state.users);
    state.members = memberCountsFromUsers(state.users);
    saveState();
  }
}

function profileUserFromRemote(row) {
  return {
    id: row.id,
    email: row.email || "",
    name: row.nickname || row.name || row.email || "Nachbar",
    district: row.district || "Hemmingen-Westerfeld",
    status: row.status || "aktiv",
    isAdmin: Boolean(row.is_admin)
  };
}

function memberCountsFromUsers(users = []) {
  const counts = {};
  for (const district of districts) counts[district] = 0;
  for (const user of cleanUsers(users)) {
    const district = user.district || "Hemmingen-Westerfeld";
    counts[district] = (counts[district] || 0) + 1;
  }
  return counts;
}

function entryToRemote(entry) {
  return {
    id: entry.id,
    kind: entry.kind,
    type: entry.type || "",
    text: entry.text || "",
    district: entry.district || profile.district || "Hemmingen-Westerfeld",
    contact: entry.contact || "",
    image_data: entry.imageData || "",
    approved: Boolean(entry.approved),
    user_id: supabaseUser.id,
    user_name: profile.nickname || profile.name || "Nachbar",
    created_at: entry.createdAt,
    ...(isObservation(entry) ? { observed_at: entry.observedAt, area: entry.area } : {})
  };
}

function entryFromRemote(row) {
  return {
    id: row.id,
    kind: row.kind,
    type: row.type || "",
    text: row.text || "",
    district: row.district || "Hemmingen-Westerfeld",
    contact: row.contact || "",
    imageData: row.image_data || "",
    approved: Boolean(row.approved),
    userId: row.user_id,
    userName: row.user_name || "Nachbar",
    createdAt: row.created_at,
    observedAt: row.observed_at,
    area: row.area,
    resolution: row.resolution,
    resolvedAt: row.resolved_at
  };
}

function reactionFromRemote(row) {
  return {
    id: row.id,
    entryId: row.entry_id,
    userId: row.user_id,
    reaction: row.reaction,
    createdAt: row.created_at
  };
}

function commentFromRemote(row) {
  return {
    id: row.id,
    entryId: row.entry_id,
    userId: row.user_id,
    userName: row.user_name || "Nachbar",
    text: row.text || "",
    createdAt: row.created_at
  };
}

async function saveRemoteReaction(entryId, reaction) {
  if (!remoteReady) return null;
  const { data, error } = await supabaseClient
    .from("entry_reactions")
    .upsert({
      entry_id: entryId,
      user_id: supabaseUser.id,
      reaction
    }, { onConflict: "entry_id,user_id,reaction" })
    .select()
    .single();
  if (error) throw error;
  return reactionFromRemote(data);
}

async function saveRemoteComment(entryId, text) {
  if (!remoteReady) return null;
  const { data, error } = await supabaseClient
    .from("entry_comments")
    .insert({
      entry_id: entryId,
      user_id: supabaseUser.id,
      user_name: profile.nickname || profile.name || "Nachbar",
      text
    })
    .select()
    .single();
  if (error) throw error;
  return commentFromRemote(data);
}

async function saveRemoteEntry(entry) {
  if (!remoteReady) return entry;
  const { data, error } = await supabaseClient
    .from("entries")
    .insert(entryToRemote(entry))
    .select()
    .single();
  if (error?.code === "23505" && isObservation(entry)) {
    const existing = await supabaseClient.from("entries").select("*")
      .eq("id", entry.id).eq("user_id", entry.userId).single();
    if (existing.error) throw existing.error;
    return entryFromRemote(existing.data);
  }
  if (error) throw error;
  return entryFromRemote(data);
}

function entryAsSwap(momentEntry) {
  return {
    ...momentEntry,
    id: createId(),
    kind: "plants",
    type: "Biete",
    contact: momentEntry.contact || "Aus einem Gartenmoment ins Tauschbeet gelegt.",
    createdAt: new Date().toISOString()
  };
}

async function updateRemoteEntry(id, values) {
  if (!remoteReady) return;
  const { error } = await supabaseClient.from("entries").update(values).eq("id", id);
  if (error) throw error;
}

async function updateRemoteProfileStatus(id, status) {
  if (!remoteReady || !profile.isAdmin) return;
  const { error } = await supabaseClient.from("profiles").update({ status }).eq("id", id);
  if (error) throw error;
}

async function deleteRemoteEntry(id) {
  if (!remoteReady) return;
  const { error } = await supabaseClient.from("entries").delete().eq("id", id);
  if (error) throw error;
}

function reportRemoteIssue(error) {
  console.warn("Supabase sync issue", error);
  renderAuthStatus("Supabase-Tabellen fehlen noch oder sind nicht freigegeben.");
  if (!remoteIssueShown) {
    remoteIssueShown = true;
    showToast("Supabase ist verbunden. Bitte SQL-Schema einmal anlegen.");
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getModule(kind) {
  return modules.find((item) => item.kind === kind) || modules[0];
}

function isObservation(entry) {
  return entry.kind === "info" && entry.type === OBSERVATION;
}

function isPublished(entry) {
  return entry.kind !== "info" || Boolean(entry.approved);
}

function newestFirst(a, b) {
  return new Date(b.resolvedAt || b.createdAt) - new Date(a.resolvedAt || a.createdAt);
}

function monthlyChallenge() {
  if (state.customChallenge?.title) {
    return [state.customChallenge.title, `${state.customChallenge.startDate || ""} bis ${state.customChallenge.endDate || ""}`.trim()];
  }
  return monthlyChallenges[new Date().getMonth()] || ["Gartenmoment des Monats", "Teile einen kleinen Moment aus Hemmingen."];
}

function todayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function seededIndex(seed, length) {
  let hash = 0;
  for (const char of seed) hash = ((hash << 5) - hash) + char.charCodeAt(0);
  return Math.abs(hash) % length;
}

function dailyChallenge(date = new Date()) {
  const key = todayKey(date);
  const challenge = dailyChallenges[seededIndex(key, dailyChallenges.length)];
  return { ...challenge, key };
}

function dailyChallengeCountdown(now = new Date()) {
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  const remaining = Math.max(0, end.getTime() - now.getTime());
  const hours = Math.floor(remaining / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")} Std.`;
}

function dailyChallengeEntries(challenge = dailyChallenge()) {
  return state.entries.filter((entry) => (
    entry.kind === "challenge" &&
    entry.type === challenge.title &&
    entry.createdAt?.slice(0, 10) === challenge.key
  ));
}

function myEntries() {
  return state.entries.filter((entry) => entry.userId === profile.id);
}

function hasSightedNature(entries) {
  return entries.some((entry) => (
    entry.kind === "moment" &&
    /tier|sichtung|vogel|igel|biene|insekt|katze|hund|natur/i.test(`${entry.type} ${entry.text}`)
  ));
}

function avatarStatus() {
  const entries = myEntries().filter((entry) => !isObservation(entry));
  const actionCount = entries.length;
  const firstEntry = entries.length > 0;
  const firstHelp = entries.some((entry) => entry.kind === "help" || entry.kind === "lend");
  const firstTrade = entries.some((entry) => entry.kind === "plants");
  const firstSighting = hasSightedNature(entries);
  const firstCreated = entries.length ? Math.min(...entries.map((entry) => new Date(entry.createdAt).getTime())) : Date.now();
  const daysActive = Math.floor((Date.now() - firstCreated) / 86400000);

  let level = avatarLevels[0];
  if (firstEntry) level = avatarLevels[1];
  if (firstHelp) level = avatarLevels[2];
  if (firstTrade) level = avatarLevels[3];
  if (firstSighting) level = avatarLevels[4];
  if (actionCount >= 10) level = avatarLevels[5];
  if (actionCount >= 30 || (actionCount >= 10 && daysActive >= 180)) level = avatarLevels[6];

  const next = avatarLevels.find((item) => !isAvatarUnlocked(item.key, entries, actionCount, daysActive));
  return { level, next, entries, actionCount };
}

function isAvatarUnlocked(key, entries, actionCount, daysActive) {
  if (key === "new") return true;
  if (key === "active") return actionCount >= 1;
  if (key === "helper") return entries.some((entry) => entry.kind === "help" || entry.kind === "lend");
  if (key === "trader") return entries.some((entry) => entry.kind === "plants");
  if (key === "watcher") return hasSightedNature(entries);
  if (key === "activist") return actionCount >= 10;
  if (key === "legend") return actionCount >= 30 || (actionCount >= 10 && daysActive >= 180);
  return false;
}

function render() {
  const openDiscussions = new Set([...document.querySelectorAll("details.entry-discussion[open]")].map((entry) => entry.dataset.entryDiscussion));
  renderAuthStatus();
  renderPlazaControls();
  renderProfile();
  renderHome();
  renderModule();
  renderAlbum();
  renderAdminClean();
  renderPwaStatus();
  document.querySelectorAll("details.entry-discussion").forEach((entry) => {
    entry.open = openDiscussions.has(entry.dataset.entryDiscussion);
  });
}

function renderProfile() {
  els.profileForm.name.value = profile.name || "";
  els.profileForm.nickname.value = profile.nickname || "";
  els.profileForm.district.value = profile.district || "Hemmingen-Westerfeld";
  els.profileForm.rulesAccepted.checked = Boolean(profile.rulesAccepted);
  els.profileForm.classList.toggle("hidden", Boolean(supabaseClient && !supabaseUser));
  renderAvatarCard();
  if (els.adminButton) els.adminButton.classList.toggle("hidden", !profile.isAdmin);
  if (els.resetDemo) els.resetDemo.classList.toggle("hidden", Boolean(supabaseClient));
}

function renderAvatarCard() {
  const visible = !supabaseClient || Boolean(supabaseUser);
  els.avatarCard.classList.toggle("hidden", !visible);
  if (!visible) return;
  const { level, next, actionCount } = avatarStatus();
  els.avatarCard.innerHTML = `
    <p class="microcopy">Gartenprofil</p>
    <h3>${escapeHtml(level.title)}</h3>
    <p>${actionCount} ${actionCount === 1 ? "Aktion" : "Aktionen"} im Garten</p>
    ${next ? `<small>Nächste Stufe: ${escapeHtml(next.title)} (${escapeHtml(next.unlock)})</small>` : ""}
  `;
}

function renderDailyChallenge() {
  if (!els.dailyChallengeCard) return;
  const challenge = dailyChallenge();
  const entries = dailyChallengeEntries(challenge);
  const joined = entries.some((entry) => entry.userId === profile.id);
  els.dailyChallengeCard.innerHTML = `
    <p class="microcopy">Tageschallenge · ${dailyChallengeCountdown()}</p>
    <h3>${escapeHtml(challenge.title)}</h3>
    <p>${escapeHtml(challenge.prompt)}</p>
    <div class="daily-challenge-foot">
      <small>${entries.length} ${entries.length === 1 ? "Nachbar macht" : "Nachbarn machen"} mit</small>
      <button class="small-action" data-join-daily-challenge type="button">${joined ? "Schon dabei" : "Mitmachen"}</button>
    </div>
  `;
}

function renderHome() {
  renderDailyChallenge();
  const [title, text] = monthlyChallenge();
  els.monthlyTitle.textContent = title;
  els.monthlyText.textContent = text;
  renderMiniFeed();
  renderDistricts();
}

function entriesSince(hours) {
  const cutoff = Date.now() - hours * 60 * 60 * 1000;
  return state.entries.filter((entry) => new Date(entry.createdAt).getTime() >= cutoff);
}

function activePlazaEntries() {
  const plaza = activePlaza();
  return state.entries.filter((entry) => (entry.district || defaultState.activePlaza) === plaza && isPublished(entry));
}

function wantedEntries() {
  return activePlazaEntries().filter((entry) => (
    boardKinds.help.includes(entry.kind) &&
    /suche|brauche|hilfe|sitter|wer kann|benoetige|benötige/i.test(`${entry.type} ${entry.text}`)
  ));
}

function renderMiniFeed() {
  const entries = activePlazaEntries().sort(newestFirst);
  const filtered = boardFilter === "all" ? entries : entries.filter((entry) => boardKinds[boardFilter].includes(entry.kind));
  const emptyMessage = isLoginRequired()
    ? '<div class="empty-state"><p>Melde dich an, um Beiträge aus dem Ortsteil zu lesen.</p><button class="small-action" data-sign-in type="button">Per E-Mail anmelden</button></div>'
    : '<p class="empty-state">Hier gibt es noch keine Beiträge in dieser Ansicht.</p>';
  els.miniFeed.innerHTML = filtered.length ? (boardFilter === "all" ? filtered.slice(0, 8) : filtered).map(renderEntry).join("") : emptyMessage;

  const resolved = entries.find((entry) => isObservation(entry) && entry.resolvedAt && entry.resolution);
  els.resolutionPanel.classList.toggle("hidden", !resolved);
  els.resolutionPanel.innerHTML = resolved ? `
    <p class="microcopy">Was daraus wurde</p><h2>Geklärt</h2>
    <p>${escapeHtml(resolved.resolution)}</p>
    <button class="small-action" data-open-module="info" type="button">Hinweise ansehen</button>
  ` : "";
}

function renderDistricts() {
  els.districtList.innerHTML = plazaNames().map((district) => {
    const count = state.entries.filter((entry) => entry.district === district && isPublished(entry)).length;
    return `
      <button class="district-item" data-visit-plaza="${escapeHtml(district)}" type="button">
        <strong>${escapeHtml(district)}</strong>
        <span>${count} ${count === 1 ? "Beitrag" : "Beiträge"}</span>
      </button>
    `;
  }).join("");
}

function renderModule() {
  const module = getModule(state.activeKind);
  const entries = activePlazaEntries()
    .filter((entry) => entry.kind === module.kind)
    .sort(newestFirst);

  els.moduleEyebrow.textContent = module.alert ? "Dorfplatz" : "Bereich";
  els.moduleTitle.textContent = module.title;
  els.moduleCreate.textContent = createLabel(module.kind);
  document.querySelector("#moduleQuickHelp").classList.toggle("hidden", module.kind !== "help");
  els.entryList.innerHTML = entries.length
    ? entries.map(renderEntry).join("")
    : document.querySelector("#emptyTemplate").innerHTML;
}

function createLabel(kind) {
  return {
    moment: "Moment teilen",
    plants: "Pflanze anbieten oder suchen",
    lend: "Werkzeug eintragen",
    help: "Hilfe eintragen",
    info: "Info melden",
    events: "Termin eintragen",
    challenge: "Zur Challenge beitragen"
  }[kind] || "Eintrag erstellen";
}

const reactionOptions = [
  { key: "schoen", label: "Schön" },
  { key: "danke", label: "Danke" },
  { key: "gesehen", label: "Gesehen" },
  { key: "helfe", label: "Ich helfe" }
];

function reactionsForEntry(entryId) {
  return (state.reactions || []).filter((reaction) => reaction.entryId === entryId);
}

function commentsForEntry(entryId) {
  return (state.comments || []).filter((comment) => comment.entryId === entryId);
}

function swapEntryExistsForMoment(entry) {
  return state.entries.some((item) => (
    item.kind === "plants" &&
    item.userId === entry.userId &&
    item.text === entry.text &&
    item.imageData === entry.imageData
  ));
}

function renderEntryActivity(entry) {
  const reactions = reactionsForEntry(entry.id);
  const comments = commentsForEntry(entry.id);
  return `
    <div class="entry-actions">
      ${reactionOptions.map((option) => {
        const count = reactions.filter((reaction) => reaction.reaction === option.key).length;
        const active = reactions.some((reaction) => reaction.reaction === option.key && reaction.userId === profile.id);
        return `<button class="reaction-chip ${active ? "active" : ""}" data-react-entry="${entry.id}" data-reaction="${option.key}" type="button">${option.label}${count ? ` ${count}` : ""}</button>`;
      }).join("")}
    </div>
    <div class="entry-comments">
      ${comments.length ? comments.map((comment) => `
        <div class="entry-comment">
          <strong>${escapeHtml(comment.userName)}</strong>
          <span>${escapeHtml(comment.text)}</span>
        </div>
      `).join("") : ""}
      <form class="comment-form" data-comment-entry="${entry.id}">
        <input name="comment" maxlength="240" placeholder="Kurz antworten">
        <button class="small-action" type="submit">Antwort</button>
      </form>
    </div>
  `;
}

function renderEntry(entry) {
  const module = getModule(entry.kind);
  const mine = entry.userId === profile.id;
  if (isObservation(entry)) return renderObservation(entry, mine);
  return `
    <article class="entry-item">
      ${entry.imageData ? `<div class="entry-photo"><img src="${escapeHtml(entry.imageData)}" alt="${escapeHtml(entry.text)}" loading="lazy"></div>` : ""}
      <div class="entry-body">
        <div class="entry-meta">
          <span class="pill">${escapeHtml(entry.type || module.title)}</span>
          <time>${observationDate.format(new Date(entry.createdAt))}</time>
          ${!isPublished(entry) ? '<span class="report-status">In Prüfung</span>' : ""}
        </div>
        <p class="entry-text">${escapeHtml(entry.text)}</p>
        ${entry.contact ? `<small>${escapeHtml(entry.contact)}</small>` : ""}
        <small>${escapeHtml(entry.userName)} · ${escapeHtml(entry.district)}</small>
        ${isPublished(entry) ? `<details class="entry-discussion" data-entry-discussion="${escapeHtml(entry.id)}"><summary>${commentsForEntry(entry.id).length ? `Antworten (${commentsForEntry(entry.id).length})` : "Antworten"}</summary>${renderEntryActivity(entry)}</details>` : ""}
        ${mine && entry.kind === "moment" && !swapEntryExistsForMoment(entry) ? `<button class="small-action" data-move-to-swap="${escapeHtml(entry.id)}" type="button">Ins Tauschbeet</button>` : ""}
        ${mine ? `<button class="danger-action" data-delete-entry="${escapeHtml(entry.id)}" type="button">Löschen</button>` : ""}
      </div>
    </article>
  `;
}

function renderObservation(entry, mine) {
  return `
    <article class="entry-item observation-item">
      <div class="entry-body">
        <div class="entry-meta">
          <span class="pill">Beobachtung</span>
          <span class="report-status">${entry.resolvedAt ? "Geklärt" : entry.approved ? "Offen" : "In Prüfung"}</span>
        </div>
        <p class="entry-text">${escapeHtml(entry.text)}</p>
        <small>${escapeHtml(entry.district)} · ${escapeHtml(entry.area)} · ${observationDate.format(new Date(entry.observedAt))}</small>
        ${entry.resolution ? `<p class="entry-resolution"><strong>Rückmeldung</strong> ${escapeHtml(entry.resolution)}</p>` : ""}
        ${mine ? `<button class="danger-action" data-delete-entry="${escapeHtml(entry.id)}" type="button">Löschen</button>` : ""}
      </div>
    </article>
  `;
}

function renderAlbum() {
  const mine = myEntries().sort(newestFirst);
  const badges = calculateBadges(mine.filter((entry) => !isObservation(entry)));
  els.albumHero.innerHTML = `<strong>${mine.length} eigene Beiträge</strong><p>Hier siehst du auch Beobachtungen, die geprüft werden.</p>`;
  els.badgeRow.innerHTML = badges.map((badge) => `<span class="badge">${escapeHtml(badge.name)}</span>`).join("");
  els.myEntries.innerHTML = mine.length ? mine.map(renderEntry).join("") : document.querySelector("#emptyTemplate").innerHTML;
}

function renderAdminClean() {
  if (!profile.isAdmin) {
    els.moderationList.replaceChildren();
    els.openObservationList.replaceChildren();
    els.adminUsers.replaceChildren();
    els.adminDashboard.replaceChildren();
    return;
  }
  const infoOpen = state.entries.filter((entry) => entry.kind === "info" && !entry.approved);
  const users = cleanUsers(state.users);

  els.adminDashboard.innerHTML = `
    <div class="admin-stat"><strong>${users.length}</strong><span>Mitglieder</span></div>
    <div class="admin-stat"><strong>${entriesSince(24).length}</strong><span>neue Beiträge</span></div>
    <div class="admin-stat"><strong>${infoOpen.length}</strong><span>Freigaben</span></div>
    <div class="admin-stat"><strong>${wantedEntries().length}</strong><span>offene Suchen</span></div>
  `;

  els.moderationList.innerHTML = infoOpen.length ? infoOpen.map((entry) => `
    <article class="entry-item">
      <div class="entry-body">
        <div class="entry-meta"><span class="pill">${escapeHtml(entry.type)}</span><span>${escapeHtml(entry.district)}</span></div>
        ${isObservation(entry) ? `
          <form class="moderation-form" data-moderate-observation="${escapeHtml(entry.id)}">
            <small>${observationDate.format(new Date(entry.observedAt))}</small>
            <label>Text zur Veröffentlichung<textarea name="text" maxlength="450" required>${escapeHtml(entry.text)}</textarea></label>
            <label>Grober Ort<input name="area" maxlength="80" value="${escapeHtml(entry.area)}" required></label>
            <button class="small-action" type="submit">Freigeben</button>
          </form>
          <button class="danger-action" data-delete-entry="${escapeHtml(entry.id)}" type="button">Meldung löschen</button>
        ` : `<p>${escapeHtml(entry.text)}</p><button class="small-action" data-approve-entry="${escapeHtml(entry.id)}" type="button">Freigeben</button>`}
      </div>
    </article>
  `).join("") : '<p class="empty-state">Es wartet keine Meldung auf Freigabe.</p>';

  const open = state.entries.filter((entry) => isObservation(entry) && entry.approved && !entry.resolvedAt).sort(newestFirst);
  els.openObservationList.innerHTML = open.length ? open.map((entry) => `
    <form class="entry-item entry-body moderation-form" data-resolve-observation="${escapeHtml(entry.id)}">
      <p>${escapeHtml(entry.text)}</p>
      <small>${escapeHtml(entry.district)} · ${escapeHtml(entry.area)}</small>
      <label>Was wurde geklärt?<textarea name="resolution" maxlength="450" required></textarea></label>
      <button class="small-action" type="submit">Als geklärt veröffentlichen</button>
    </form>
  `).join("") : '<p class="empty-state">Es gibt keine offenen Beobachtungen.</p>';
  els.adminUsers.innerHTML = users.length ? users.map(renderAdminUser).join("") : document.querySelector("#emptyTemplate").innerHTML;
  renderPlazaAdmin();

  if (state.customChallenge?.title) {
    els.challengeForm.title.value = state.customChallenge.title;
    els.challengeForm.startDate.value = state.customChallenge.startDate || "";
    els.challengeForm.endDate.value = state.customChallenge.endDate || "";
    els.challengeForm.image.value = state.customChallenge.image || "";
  }
}

function renderPlazaAdmin() {
  if (!els.plazaList) return;
  const plazas = villagePlazas();
  els.plazaList.innerHTML = plazas.map((plaza) => {
    const entries = state.entries.filter((entry) => entry.district === plaza.name).length;
    const members = state.members?.[plaza.name] || 0;
    return `
      <div class="admin-user">
        <strong>${escapeHtml(plaza.name)}</strong>
        <span>${members} Mitglieder · ${entries} Einträge${plaza.builtIn ? " · Startbestand" : ""}</span>
      </div>
    `;
  }).join("");
}

function renderAdminUser(user) {
  const isSelf = user.id === supabaseUser?.id;
  const meta = `${user.district} · ${user.status}${user.isAdmin ? " · Admin" : ""}`;
  return `
    <div class="admin-user">
      <strong>${escapeHtml(user.name)}</strong>
      <span>${escapeHtml(meta)}</span>
      ${isSelf
        ? `<span class="self-admin-note">Du</span>`
        : `<button class="small-action" data-toggle-user="${escapeHtml(user.id)}" type="button">${user.status === "aktiv" ? "Sperren" : "Aktivieren"}</button>`}
    </div>
  `;
}

function calculateBadges(entries) {
  const badges = [{ code: "GB", name: "Gartenbande" }];
  if (entries.some((entry) => entry.kind === "moment")) badges.push({ code: "FE", name: "Fruehlingsentdecker" });
  if (entries.some((entry) => entry.kind === "plants")) badges.push({ code: "PP", name: "Pflanzenpate" });
  if (entries.some((entry) => entry.kind === "lend")) badges.push({ code: "HH", name: "Helfende Hand" });
  if (entries.some((entry) => entry.kind === "help")) badges.push({ code: "NH", name: "Nachbarschaftsheld" });
  if (entries.some((entry) => entry.kind === "info")) badges.push({ code: "TR", name: "Tierretter" });
  if (entries.some((entry) => entry.kind === "challenge")) badges.push({ code: "GF", name: "Gartenfreund" });
  return badges;
}

function renderPwaStatus() {
  els.pwaStatus.textContent = navigator.onLine ? "Online · Offline-Speicher aktiv" : "Offline · lokale Nutzung aktiv";
  if ("serviceWorker" in navigator) {
    els.installHint.textContent = "Installierbar als PWA. Auf iPhone: Teilen > Zum Home-Bildschirm.";
  }
}

function showView(viewId) {
  if (viewId === "adminView" && !profile.isAdmin) {
    showToast("Der G\u00e4rtnerraum ist nur f\u00fcr Admins sichtbar.");
    viewId = "homeView";
  }
  document.querySelectorAll(".view").forEach((view) => view.classList.toggle("active", view.id === viewId));
  document.querySelectorAll(".nav-item").forEach((item) => {
    const active = item.dataset.view === viewId ||
      (item.dataset.view === "gardenView" && (viewId === "albumView" || (viewId === "moduleView" && ["moment", "plants", "challenge"].includes(state.activeKind)))) ||
      (item.dataset.view === "homeView" && viewId === "moduleView" && !["moment", "plants", "challenge"].includes(state.activeKind));
    item.classList.toggle("active", active);
    if (active) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  const heading = document.querySelector(`#${viewId} h1, #${viewId} h2`);
  heading?.setAttribute("tabindex", "-1");
  heading?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function openModule(kind) {
  state.activeKind = kind;
  saveState();
  render();
  showView("moduleView");
}

function openEntryDialog(kind) {
  if (requireLogin()) return false;
  const observation = kind === "observation";
  if (observation && !remoteReady) {
    showToast("Beobachtungen können nur online eingereicht werden.");
    return false;
  }
  if (!profile.rulesAccepted) {
    showToast("Bitte zuerst dein Profil einrichten.");
    showView("profileView");
    return false;
  }
  const module = getModule(kind);
  pendingImageData = "";
  if (observation) observationEntryId = createId();
  els.entryForm.reset();
  els.entryError.classList.add("hidden");
  els.entryKind.value = kind;
  els.dialogEyebrow.textContent = observation ? "Hinweis für den Ortsteil" : "Neuer Eintrag";
  els.dialogTitle.textContent = observation ? OBSERVATION : module.title;
  els.entryType.innerHTML = module.types.map((type) => `<option>${escapeHtml(type)}</option>`).join("");
  els.entryDistrict.innerHTML = plazaOptions();
  els.contactLabel.classList.toggle("hidden", observation || ["moment", "challenge"].includes(kind));
  els.entryTypeLabel.classList.toggle("hidden", observation);
  els.swapCheckboxLabel.classList.toggle("hidden", kind !== "moment");
  els.photoDrop.classList.toggle("hidden", observation);
  els.photoDrop.classList.remove("has-image");
  els.photoInput.disabled = observation;
  els.photoPreview.removeAttribute("src");
  els.photoDropText.textContent = ["moment", "challenge"].includes(kind) ? "Foto aufnehmen oder auswählen" : "Foto optional";
  els.observationFields.classList.toggle("hidden", !observation);
  for (const field of [els.entryForm.observedAt, els.entryForm.area]) {
    field.disabled = !observation;
    field.required = observation;
  }
  els.entryForm.text.maxLength = observation ? 450 : 180;
  els.entryForm.text.placeholder = observation ? "Zum Beispiel: Am Gerätehaus stand das Tor offen." : "Was möchtest du teilen?";
  els.entryTextLabel.textContent = observation ? "Was hast du selbst beobachtet?" : "Ein Satz";
  els.entrySubmit.textContent = observation || kind === "info" ? "Zur Prüfung einreichen" : "Auf den Dorfplatz setzen";
  els.entryDialog.showModal();
  return true;
}

function openDailyChallengeDialog() {
  const challenge = dailyChallenge();
  if (!openEntryDialog("challenge")) return;
  els.entryType.innerHTML = `<option>${escapeHtml(challenge.title)}</option>`;
  els.dialogEyebrow.textContent = "Tageschallenge";
  els.dialogTitle.textContent = challenge.title;
  els.entryForm.text.placeholder = challenge.prompt;
}

function classifyHelp(text) {
  const normalized = text.toLowerCase();
  if (/tomate|pflanze|ableger|samen|staude|lavendel|kraeuter|kräuter|erdbeer/.test(normalized)) {
    return { kind: "plants", type: "Suche", contact: "automatisch als Pflanzengesuch eingeordnet" };
  }
  if (/haecksler|häcksler|leiter|bohrmaschine|anhaenger|anhänger|vertikutierer|hochdruck|werkzeug/.test(normalized)) {
    return { kind: "lend", type: "Suche", contact: "automatisch als Werkzeuganfrage eingeordnet" };
  }
  if (/katze|hund|schildkroete|schildkröte|vermisst|gefunden|offenes gartentor|unfall|sperrung|verdächtig|verdaechtig/.test(normalized)) {
    return { kind: "info", type: /vermisst|katze|hund|schild/.test(normalized) ? "Vermisst" : "Achtung", contact: "automatisch als wichtige Info eingeordnet" };
  }
  return { kind: "help", type: "Ich brauche Hilfe", contact: "automatisch als Nachbarschaftshilfe eingeordnet" };
}

async function compressImage(file) {
  const dataUrl = await readFileAsDataUrl(file);
  const image = await loadImage(dataUrl);
  const maxSize = 900;
  const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.78);
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function showToast(message) {
  document.querySelector(".toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  (document.querySelector("dialog[open]") || document.body).append(toast);
  setTimeout(() => toast.remove(), 2600);
}

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.kind) openModule(button.dataset.kind);
    if (button.dataset.view) showView(button.dataset.view);
  });
});

document.querySelectorAll("[data-view-target]").forEach((button) => {
  button.addEventListener("click", () => showView(button.dataset.viewTarget));
});

els.plazaSelect.addEventListener("change", (event) => {
  setActivePlaza(event.target.value);
  render();
});

els.boardFilters.addEventListener("click", (event) => {
  const filter = event.target.closest("[data-board-filter]");
  if (!filter) return;
  boardFilter = filter.dataset.boardFilter;
  els.boardFilters.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button === filter));
  });
  renderMiniFeed();
});

els.districtList?.addEventListener("click", (event) => {
  const plazaButton = event.target.closest("[data-visit-plaza]");
  if (!plazaButton) return;
  setActivePlaza(plazaButton.dataset.visitPlaza);
  render();
  showView("homeView");
  showToast(`Dorfplatz ${plazaButton.dataset.visitPlaza} geöffnet.`);
});

els.plazaForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = normalizePlazaName(new FormData(els.plazaForm).get("name"));
  if (!name) return;
  if (plazaNames().some((existing) => existing.toLowerCase() === name.toLowerCase())) {
    showToast("Diesen Dorfplatz gibt es schon.");
    return;
  }
  const plaza = { id: createId(), name, active: true, builtIn: false };
  try {
    const savedPlaza = await saveRemotePlaza(plaza);
    state.plazas = cleanPlazas([...villagePlazas(), savedPlaza]);
  } catch (error) {
    reportRemoteIssue(error);
    state.plazas = cleanPlazas([...villagePlazas(), plaza]);
  }
  setActivePlaza(name);
  saveState();
  els.plazaForm.reset();
  render();
  showToast("Dorfplatz hinzugefügt.");
});

document.body.addEventListener("click", async (event) => {
  const closeDialog = event.target.closest("[data-close-dialog]");
  const react = event.target.closest("[data-react-entry]");
  const joinDailyChallenge = event.target.closest("[data-join-daily-challenge]");
  const moveToSwap = event.target.closest("[data-move-to-swap]");
  const create = event.target.closest("[data-create-kind]");
  const remove = event.target.closest("[data-delete-entry]");
  const approve = event.target.closest("[data-approve-entry]");
  const toggleUser = event.target.closest("[data-toggle-user]");
  if (closeDialog) {
    document.querySelector(`#${closeDialog.dataset.closeDialog}`)?.close();
    return;
  }
  if (react) {
    if (requireLogin()) return;
    const entryId = react.dataset.reactEntry;
    const reaction = react.dataset.reaction;
    const exists = (state.reactions || []).some((item) => item.entryId === entryId && item.userId === profile.id && item.reaction === reaction);
    if (exists) {
      showToast("Schon gemerkt.");
      return;
    }
    const localReaction = {
      id: createId(),
      entryId,
      userId: profile.id,
      reaction,
      createdAt: new Date().toISOString()
    };
    try {
      const savedReaction = await saveRemoteReaction(entryId, reaction);
      state.reactions.push(savedReaction || localReaction);
      saveState();
      render();
    } catch (error) {
      reportRemoteIssue(error);
      state.reactions.push(localReaction);
      saveState();
      render();
    }
    return;
  }
  if (joinDailyChallenge) {
    if (requireLogin()) return;
    const challenge = dailyChallenge();
    if (dailyChallengeEntries(challenge).some((entry) => entry.userId === profile.id)) {
      showToast("Du bist heute schon im Challenge-Baum.");
      return;
    }
    openDailyChallengeDialog();
    return;
  }
  if (moveToSwap) {
    if (requireLogin()) return;
    const entry = state.entries.find((item) => item.id === moveToSwap.dataset.moveToSwap);
    if (!entry || entry.userId !== profile.id || entry.kind !== "moment") return;
    if (swapEntryExistsForMoment(entry)) {
      showToast("Dieser Moment liegt schon im Tauschbeet.");
      return;
    }
    const swapEntry = entryAsSwap(entry);
    try {
      const savedSwapEntry = await saveRemoteEntry(swapEntry);
      state.entries.unshift(savedSwapEntry);
      saveState();
      render();
      openModule("plants");
      showToast("Ins Tauschbeet gelegt.");
    } catch (error) {
      reportRemoteIssue(error);
      state.entries.unshift(swapEntry);
      saveState();
      render();
      openModule("plants");
    }
    return;
  }
  const openModuleButton = event.target.closest("[data-open-module]");
  if (openModuleButton) openModule(openModuleButton.dataset.openModule);
  if (event.target.closest("[data-open-compose]")) els.composeDialog.showModal();
  if (event.target.closest("[data-sign-in]")) showView("profileView");
  if (create) {
    if (els.composeDialog.open) els.composeDialog.close();
    if (create.dataset.createKind === "observation") els.observationDialog.showModal();
    else openEntryDialog(create.dataset.createKind);
  }
  if (event.target.closest("[data-observation-continue]")) {
    if (!sessionsLoaded) {
      showToast("Die Anmeldung wird geprüft. Versuch es gleich noch einmal.");
      return;
    }
    els.observationDialog.close();
    openEntryDialog("observation");
  }
  if (event.target.closest("[data-open-help]")) {
    if (els.composeDialog.open) els.composeDialog.close();
    if (requireLogin()) return;
    els.helpForm.reset();
    els.helpDistrict.innerHTML = plazaOptions();
    els.helpDialog.showModal();
  }
  if (remove) {
    try {
      await deleteRemoteEntry(remove.dataset.deleteEntry);
      state.entries = state.entries.filter((entry) => entry.id !== remove.dataset.deleteEntry);
      saveState();
      render();
      showToast("Eintrag geloescht.");
    } catch (error) {
      reportRemoteIssue(error);
    }
  }
  if (approve && profile.isAdmin) {
    try {
      await updateRemoteEntry(approve.dataset.approveEntry, { approved: true });
      const entry = state.entries.find((item) => item.id === approve.dataset.approveEntry);
      if (entry) entry.approved = true;
      saveState();
      render();
      showToast("Info freigegeben.");
    } catch (error) {
      reportRemoteIssue(error);
    }
  }
  if (toggleUser) {
    const user = cleanUsers(state.users).find((item) => item.id === toggleUser.dataset.toggleUser);
    if (!user) return;
    if (user.id === supabaseUser?.id) {
      showToast("Du kannst dein eigenes Admin-Konto nicht sperren.");
      return;
    }
    const nextStatus = user.status === "aktiv" ? "gesperrt" : "aktiv";
    try {
      await updateRemoteProfileStatus(user.id, nextStatus);
      user.status = nextStatus;
      state.users = cleanUsers(state.users).map((item) => item.id === user.id ? { ...item, status: nextStatus } : item);
      state.members = memberCountsFromUsers(state.users);
      saveState();
      render();
      showToast(nextStatus === "aktiv" ? "Nutzer aktiviert." : "Nutzer gesperrt.");
    } catch (error) {
      reportRemoteIssue(error);
    }
  }
});

document.body.addEventListener("submit", async (event) => {
  const moderationForm = event.target.closest("[data-moderate-observation], [data-resolve-observation]");
  if (moderationForm) {
    event.preventDefault();
    if (!profile.isAdmin || !remoteReady) return;
    const entry = state.entries.find((item) => item.id === (moderationForm.dataset.moderateObservation || moderationForm.dataset.resolveObservation));
    if (!entry || !isObservation(entry)) return;
    const values = new FormData(moderationForm);
    const publishing = moderationForm.hasAttribute("data-moderate-observation");
    const text = String(values.get("text") || "").trim();
    const area = String(values.get("area") || "").trim();
    const resolution = String(values.get("resolution") || "").trim();
    if (publishing ? (!text || !area || entry.approved) : (!resolution || !entry.approved || entry.resolvedAt)) {
      showToast("Bitte prüfe die Angaben und den Status.");
      return;
    }
    const update = publishing ? { text, area, approved: true } : { resolution, resolved_at: new Date().toISOString() };
    const button = event.submitter;
    if (button) button.disabled = true;
    try {
      const { data, error } = await supabaseClient.from("entries").update(update).eq("id", entry.id)
        .eq("approved", !publishing).is("resolved_at", null).select().maybeSingle();
      if (error) throw error;
      if (!data) {
        await loadRemoteEntries();
        showToast("Die Meldung wurde inzwischen bearbeitet.");
      } else {
        const index = state.entries.findIndex((item) => item.id === entry.id);
        if (index >= 0) state.entries[index] = entryFromRemote(data);
        showToast(publishing ? "Beobachtung freigegeben." : "Rückmeldung veröffentlicht.");
      }
      render();
    } catch (error) {
      console.warn("Beobachtung konnte nicht bearbeitet werden", error);
      showToast("Die Änderung konnte nicht gespeichert werden.");
    } finally {
      if (button) button.disabled = false;
    }
    return;
  }
  const commentForm = event.target.closest("[data-comment-entry]");
  if (!commentForm) return;
  event.preventDefault();
  if (requireLogin()) return;

  const text = String(new FormData(commentForm).get("comment") || "").trim();
  if (!text) return;

  const entryId = commentForm.dataset.commentEntry;
  const localComment = {
    id: createId(),
    entryId,
    userId: profile.id,
    userName: profile.nickname || profile.name || "Nachbar",
    text,
    createdAt: new Date().toISOString()
  };

  try {
    const savedComment = await saveRemoteComment(entryId, text);
    state.comments.push(savedComment || localComment);
    saveState();
    render();
    showToast("Antwort gespeichert.");
  } catch (error) {
    reportRemoteIssue(error);
    state.comments.push(localComment);
    saveState();
    render();
  }
});

els.moduleCreate.addEventListener("click", () => openEntryDialog(state.activeKind));
els.photoInput.addEventListener("change", async () => {
  const file = els.photoInput.files?.[0];
  if (!file) return;
  try {
    pendingImageData = await compressImage(file);
    els.photoPreview.src = pendingImageData;
    els.photoDrop.classList.add("has-image");
    els.photoDropText.textContent = "Bild gewaehlt";
  } catch (error) {
    console.error(error);
    showToast("Das Bild konnte nicht gelesen werden.");
  }
});

els.entryForm.addEventListener("submit", async (event) => {
  if (event.submitter?.value === "cancel") return;
  event.preventDefault();
  const formData = new FormData(els.entryForm);
  const kind = String(formData.get("kind") || "moment");
  const observation = kind === "observation";
  const text = String(formData.get("text") || "").trim();
  const area = String(formData.get("area") || "").trim();
  const observedAt = new Date(String(formData.get("observedAt") || ""));
  if (observation && (!text || !area || !Number.isFinite(observedAt.getTime()) || observedAt.getTime() > Date.now() || !remoteReady)) {
    els.entryError.textContent = "Bitte gib einen groben Ort, deine Beobachtung und einen vergangenen Zeitpunkt an. Zum Einreichen musst du online sein.";
    els.entryError.classList.remove("hidden");
    return;
  }
  if (els.entrySubmit.disabled) return;
  const entry = {
    id: observation ? observationEntryId : createId(),
    kind: observation ? "info" : kind,
    type: observation ? OBSERVATION : String(formData.get("type") || ""),
    text,
    district: String(formData.get("district") || profile.district),
    contact: observation ? "" : String(formData.get("contact") || "").trim(),
    imageData: observation ? "" : pendingImageData,
    approved: !observation && kind !== "info",
    userId: profile.id,
    userName: profile.nickname || profile.name,
    createdAt: new Date().toISOString(),
    ...(observation ? { area, observedAt: observedAt.toISOString() } : {})
  };
  if (observation) {
    els.entrySubmit.disabled = true;
    els.entryError.classList.add("hidden");
    const submitterId = profile.id;
    try {
      const saved = await saveRemoteEntry(entry);
      if (profile.id !== submitterId || !remoteReady) return;
      state.entries = [saved, ...state.entries.filter((item) => item.id !== saved.id)];
      els.entryDialog.close();
      render();
      showView("albumView");
      showToast("Eingereicht. Deine Beobachtung ist in Prüfung.");
    } catch (error) {
      console.warn("Beobachtung konnte nicht eingereicht werden", error);
      els.entryError.textContent = "Die Beobachtung konnte nicht gesendet werden. Bitte versuch es erneut.";
      els.entryError.classList.remove("hidden");
    } finally {
      els.entrySubmit.disabled = false;
    }
    return;
  }
  const alsoSwap = kind === "moment" && formData.get("alsoSwap") === "on";

  try {
    const savedEntry = await saveRemoteEntry(entry);
    state.entries.unshift(savedEntry);
    if (alsoSwap) {
      const swapEntry = entryAsSwap(savedEntry);
      const savedSwapEntry = await saveRemoteEntry(swapEntry);
      state.entries.unshift(savedSwapEntry);
    }
    state.unlocked = true;
    saveState();
    els.entryDialog.close();
    render();
    openModule(alsoSwap ? "plants" : kind);
    if (kind === "info") showView("albumView");
    showToast(alsoSwap ? "Moment und Tauschbeet angelegt." : kind === "info" ? "Eingereicht. Dein Hinweis ist in Prüfung." : "Auf den Dorfplatz gesetzt.");
  } catch (error) {
    reportRemoteIssue(error);
    state.entries.unshift(entry);
    if (alsoSwap) state.entries.unshift(entryAsSwap(entry));
    state.unlocked = true;
    saveState();
    els.entryDialog.close();
    render();
    openModule(alsoSwap ? "plants" : kind);
  }
});

els.helpForm.addEventListener("submit", async (event) => {
  if (event.submitter?.value === "cancel") return;
  event.preventDefault();
  const formData = new FormData(els.helpForm);
  const text = String(formData.get("text") || "").trim();
  const classified = classifyHelp(text);
  const entry = {
    id: createId(),
    kind: classified.kind,
    type: classified.type,
    text,
    district: String(formData.get("district") || profile.district),
    contact: classified.contact,
    imageData: "",
    approved: classified.kind !== "info",
    userId: profile.id,
    userName: profile.nickname || profile.name,
    createdAt: new Date().toISOString()
  };

  try {
    const savedEntry = await saveRemoteEntry(entry);
    state.entries.unshift(savedEntry);
    state.unlocked = true;
    saveState();
    els.helpDialog.close();
    render();
    openModule(classified.kind);
    showToast(`Eingeordnet als ${getModule(classified.kind).title}.`);
  } catch (error) {
    reportRemoteIssue(error);
    state.entries.unshift(entry);
    state.unlocked = true;
    saveState();
    els.helpDialog.close();
    render();
    openModule(classified.kind);
  }
});

els.profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(els.profileForm);
  profile = {
    ...profile,
    name: String(formData.get("name") || "").trim(),
    email: supabaseUser?.email || profile.email || "",
    nickname: String(formData.get("nickname") || "").trim(),
    district: String(formData.get("district") || ""),
    rulesAccepted: formData.get("rulesAccepted") === "on"
  };
  saveProfile();
  setActivePlaza(profile.district);
  await ensureRemoteProfile();
  render();
  showView("homeView");
  showToast("Gartenprofil gespeichert.");
});

els.authForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = String(new FormData(els.authForm).get("email") || "").trim();
  if (!email) return;
  if (!supabaseClient) {
    showToast("Supabase SDK wurde nicht geladen.");
    return;
  }

  try {
    const { error } = await supabaseClient.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: authRedirectUrl()
      }
    });
    if (error) throw error;
    renderAuthStatus("E-Mail ist unterwegs. Bitte auf diesem Gerät öffnen und Gartenbande bestätigen.");
    showToast("Zugang per E-Mail verschickt.");
  } catch (error) {
    console.warn(error);
    const message = readableAuthError(error);
    renderAuthStatus(message);
    showToast(message);
  }
});

els.signOutButton?.addEventListener("click", async () => {
  if (supabaseClient) await supabaseClient.auth.signOut();
  supabaseUser = null;
  remoteReady = false;
  state.entries = state.entries.filter((entry) => !isObservation(entry));
  profile.isAdmin = false;
  saveProfile();
  render();
  showView("homeView");
  showToast("Abgemeldet.");
});

els.challengeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(els.challengeForm);
  state.customChallenge = {
    title: String(formData.get("title") || "").trim(),
    startDate: String(formData.get("startDate") || ""),
    endDate: String(formData.get("endDate") || ""),
    image: String(formData.get("image") || "")
  };
  saveState();
  render();
  showToast("Monatschallenge aktualisiert.");
});

els.resetDemo.addEventListener("click", () => {
  localStorage.removeItem(DB_KEY);
  state = structuredClone(defaultState);
  saveState();
  render();
  showView("homeView");
});

window.addEventListener("online", renderPwaStatus);
window.addEventListener("offline", renderPwaStatus);

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  els.installButton.classList.remove("hidden");
  els.installHint.textContent = "Diese App kann auf dem Geraet installiert werden.";
});

els.installButton.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  els.installButton.classList.add("hidden");
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.warn("Service worker registration failed", error);
    });
  });
}

render();
bootSupabase();
drawPlazaGraphic();
setInterval(renderDailyChallenge, 60000);

function drawPlazaGraphic() {
  const canvas = document.querySelector("#plazaGraphic");
  const context = canvas.getContext("2d");
  if (!context) return;
  canvas.width = 960;
  canvas.height = 520;
  context.scale(2, 2);
  context.fillStyle = "#214b40";
  context.fillRect(0, 0, 480, 260);
  context.strokeStyle = "#577567";
  context.lineWidth = 1;
  const fields = [
    [[-5, 18], [113, 6], [151, 79], [127, 111], [-5, 74]],
    [[133, -5], [274, -5], [281, 61], [234, 84], [165, 63]],
    [[294, -4], [484, -4], [484, 61], [401, 73], [320, 48]],
    [[-5, 97], [109, 134], [85, 181], [-5, 150]],
    [[129, 137], [167, 86], [229, 112], [211, 169], [171, 196]],
    [[256, 108], [313, 68], [378, 90], [353, 158], [276, 170]],
    [[397, 96], [484, 79], [484, 180], [372, 158]],
    [[-5, 176], [81, 201], [109, 264], [-5, 264]],
    [[104, 208], [174, 217], [224, 194], [260, 264], [129, 264]],
    [[249, 190], [350, 178], [330, 232], [285, 261]],
    [[374, 178], [484, 199], [484, 264], [340, 264]]
  ];
  fields.forEach((points, index) => {
    context.beginPath();
    context.moveTo(...points[0]);
    points.slice(1).forEach((point) => context.lineTo(...point));
    context.closePath();
    context.fillStyle = ["#2c5849", "#315c4d", "#254f43"][index % 3];
    context.fill();
    context.stroke();
  });
  context.strokeStyle = "#cbd8c3";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, 87);
  context.bezierCurveTo(92, 116, 154, 112, 230, 176);
  context.bezierCurveTo(267, 203, 345, 147, 480, 190);
  context.stroke();
  context.strokeStyle = "#9cb3a2";
  context.beginPath();
  context.moveTo(290, 0);
  context.bezierCurveTo(279, 84, 406, 48, 365, 164);
  context.bezierCurveTo(349, 211, 344, 233, 320, 260);
  context.stroke();
  context.strokeStyle = context.fillStyle = "#efd584";
  context.beginPath();
  context.arc(250, 182, 15, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.arc(250, 182, 6, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.moveTo(250, 198);
  context.lineTo(250, 216);
  context.lineTo(278, 216);
  context.stroke();
  const fade = context.createLinearGradient(0, 0, 112, 0);
  fade.addColorStop(0, "#143c33");
  fade.addColorStop(1, "#143c3300");
  context.fillStyle = fade;
  context.fillRect(0, 0, 112, 260);
}
