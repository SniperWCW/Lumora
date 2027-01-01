/* Lumora
 * Schnelle, abhängigkeitsfreie Karte: Startseite mit gefilterten Meldungen + Räume je Etage/Area + Kameras.
 * Einbindung: Ressource /local/lumora/lumora.js (Typ: JavaScript-Modul), Karte: type: custom:lumora-card (Panel-Ansicht). Optional: theme: sand | sage | night | auto.
 */
const VERSION = '0.0.0-dev';
const KEY = 'lumora_panel';
const DEF = {
  alerts: { door: true, window: true, motion: true, smoke: true, alarm: true, lock: false, weather: true, climate: true },
  chips: { warn: false, ice: false, power: false, unav: false, media: false, sun: false, upd: false },
  excludeEntities: [],
  excludeAreas: ['fahrzeug'],
  pinned: [],
  homeCams: [],
  hidden: [],
  hiddenAreas: [],
  order: {},
  roomSensors: {},
  sources: {},
  quick: [],
  qhl: {},
  vis: {},
  custom: [],
  embeds: [],
  devices: [],
  size: {},
  place: {},
  ignore: [],
  battLimit: 20,
  fx: {},
  snooze: {},
  notify: { push: '', tts: '', min: 0 },
  door: { bell: [], motion: [], cam: '', secs: 30 },
  ptz: { cam: '' },
  look: {},
};
/* Design und Anordnung: Vorlage (Layout), Farben, Rundung, Kartenstil, Abstand, Schrift, Kopfzeile, Blöcke der Kachel-Startseite */
const LOOK_DEF = {
  layout: 'classic', theme: '', accent: '', bg1: '', bg2: '', radius: '', cards: '', gap: '', font: '', anim: '',
  title: 'Zuhause', sub: 'Willkommen daheim ♡', greet: 'Schön, dass du da bist!', greetImg: '', statusOk: 'Alles in Ordnung', statusSub: '', statusStyle: 'rings', calm: 0,
  showClock: true, showWeather: true, roomImg: true, roomHero: true, hideUnavail: false, roomBlocks: true, roomMax: 4, rooms: [], kpis: ['lights', 'heat', 'temp'], cals: [], evMax: 3,
};
/* Tablet-Ansicht: je Block oder Karte nur An oder Aus (x), die Spalte wählt Lumora selbst. Gilt nur im Tablet, gespeichert im Layout unter look.tab */
const TAB_SIDES = [['an', 'An'], ['x', 'Aus']];
const TAB_STORED = ['an', 'x', 'l', 'r', 'u']; /* l, r, u stammen aus älteren Versionen und gelten als „An“ */
const TAB_SIDE = { head: 'l', chips: 'l', alerts: 'l', cams: 'l', status: 'r', kpis: 'r', termine: 'r', greeting: 'r', reg: 'r', rooms: 'x' };
/* Vorbelegung für Karten nach Name: Abfall links, Pakete, Planer, Angebote und PV-Karten im Tablet aus */
const TAB_NAME = [[/abfall|waste|muell|müll/i, 'l'], [/paket|planer|familie|angebot|offers|scheduler|\bpv\b|solar|ersparnis/i, 'x']];
const LOOK_V = 3;
/* id, Name, Standardbreite (von 12 Spalten), Standard an */
const BLOCK_DEF = [
  ['head', 'Kopfzeile', 12, 1], ['chips', 'Chips', 12, 1], ['alerts', 'Hinweise und Meldungen', 12, 1], ['kpis', 'Kennzahlen', 12, 1], ['rooms', 'Räume', 12, 1],
  ['termine', 'Termine', 4, 1], ['status', 'Hausstatus', 4, 1], ['greeting', 'Grußkachel', 4, 1],
  ['reg', 'Karten (Energie, Familie …)', 12, 1], ['cams', 'Kameras', 12, 0],
];
const BLOCK_W = [[3, '¼'], [4, '⅓'], [6, '½'], [8, '⅔'], [12, 'Voll']];
const KPI_DEF = { lights: ['Beleuchtung', 'mdi:lightbulb-on-outline'], heat: ['Heizung', 'mdi:radiator'], temp: ['Raumtemperatur Ø', 'mdi:thermometer'], hum: ['Luftfeuchte Ø', 'mdi:water-percent'], power: ['Verbrauch', 'mdi:flash-outline'], open: ['Offene Fenster/Türen', 'mdi:window-open-variant'], persons: ['Zu Hause', 'mdi:account-multiple-outline'], entity: ['Eigene Kennzahl', 'mdi:gauge'] };
const LOOK_THEMES = [['', 'Aus Karte'], ['sand', 'Sand'], ['sage', 'Salbei'], ['night', 'Mitternacht'], ['perle', 'Perle (hell)'], ['perled', 'Perle (dunkel)'], ['studio', 'Studio (dunkel)'], ['auto', 'Auto']];
const LOOK_RADIUS = { sm: '10px', md: '20px', lg: '30px' };
const LOOK_GAP = { s: '6px', m: '10px', l: '16px' };
const LOOK_FONT = { round: 'ui-rounded,"SF Pro Rounded","Varela Round",Nunito,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', serif: '"Iowan Old Style","Palatino Linotype",Georgia,"Times New Roman",serif' };
/* Vorlage Studio ordnet die Startseite neu: Kopfzeile mit Uhr, Hinweise, Kennzahlen als Kachelreihe, Räume als große Kacheln, darunter Status, Termine und Gruß. Eigene Karten bleiben dahinter erhalten, An/Aus-Schalter bleiben unverändert. Tablet: links Kopf und Räume, rechts Kennzahlen und Status */
const STUDIO_ORDER = [['head', 12], ['alerts', 12], ['chips', 12], ['kpis', 12], ['rooms', 12], ['status', 4], ['termine', 4], ['greeting', 4]];
const studioLayout = (L) => {
  const old = Array.isArray(L.blocks) ? L.blocks : [];
  const core = STUDIO_ORDER.map(([id, w]) => { const b = old.find((x) => x.id === id); return { id, w, on: id === 'rooms' ? true : b ? b.on !== false : true }; });
  const rest = old.filter((b) => !STUDIO_ORDER.some((x) => x[0] === b.id));
  L.blocks = [...core, ...rest];
  L.tab = { ...(L.tab || {}), head: 'l', alerts: 'l', chips: 'l', rooms: 'l', kpis: 'r', status: 'r', termine: 'r', greeting: 'r' };
  L.showClock = true;
};
const LOOK_PRESETS = {
  sand: { layout: 'classic', theme: 'sand', accent: '', bg1: '', bg2: '', radius: '', cards: 'flat', gap: '', font: '' },
  sage: { layout: 'tiles', theme: 'sage', accent: '', bg1: '', bg2: '', radius: 'lg', cards: 'soft', gap: 'm', font: 'round' },
  night: { layout: 'tiles', theme: 'night', accent: '', bg1: '', bg2: '', radius: 'lg', cards: 'glass', gap: 'm', font: 'round' },
  perle: { layout: 'tiles', theme: 'perle', accent: '', bg1: '', bg2: '', radius: 'lg', cards: 'flat', gap: 'm', font: '' },
  perled: { layout: 'tiles', theme: 'perled', accent: '', bg1: '', bg2: '', radius: 'lg', cards: 'flat', gap: 'm', font: '' },
  studio: { layout: 'tiles', theme: 'studio', accent: '', bg1: '', bg2: '', radius: 'md', cards: 'flat', gap: 'm', font: '' },
};
const EV_CALX = /abfall|muell|waste|tonne|entsorg|garbage|trash|holiday|feiertag|geburtstag.*feiertag/;
const ROOM_ICONS = [[/wohn|stube|living/, 'mdi:sofa-outline'], [/schlaf|bed/, 'mdi:bed-outline'], [/buro|office|arbeit/, 'mdi:briefcase-outline'], [/kuche|kitchen/, 'mdi:silverware-fork-knife'], [/bad|wc|dusche|gaste/, 'mdi:shower'], [/kind|spiel/, 'mdi:teddy-bear'], [/garten|aussen|terrasse|balkon/, 'mdi:tree-outline'], [/flur|diele|eingang/, 'mdi:door'], [/keller/, 'mdi:stairs-down'], [/garage/, 'mdi:garage-variant'], [/ess/, 'mdi:table-furniture'], [/dach|spitz|dg/, 'mdi:home-roof'], [/wasch|hauswirt|technik/, 'mdi:washing-machine']];
const roomIcon = (name) => { const n = norm(name); const m = ROOM_ICONS.find((x) => x[0].test(n)); return m ? m[1] : 'mdi:door-open'; };
const LOOK_IN = ['accent', 'bg1', 'bg2', 'title', 'sub', 'greet', 'greetImg', 'statusOk', 'statusSub'];
const mergeLook = (v) => {
  v = v || {};
  const o = { ...LOOK_DEF, ...v };
  o.kpis = (Array.isArray(v.kpis) ? v.kpis : LOOK_DEF.kpis).map((x) => (typeof x === 'string' ? { k: x } : x)).filter((x) => x && KPI_DEF[x.k]).map((x) => ({ k: x.k, id: x.id || '', title: x.title || '' })).slice(0, 8);
  o.v = LOOK_V;
  o.tab = {};
  if (v.tab && typeof v.tab === 'object') Object.keys(v.tab).slice(0, 200).forEach((k) => { if (k.length <= 130 && TAB_STORED.includes(v.tab[k])) o.tab[k] = v.tab[k]; });
  o.statusStyle = ['text', 'orb', 'bar'].includes(o.statusStyle) ? o.statusStyle : 'rings';
  o.rooms = Array.isArray(v.rooms) ? [...v.rooms] : [];
  o.cals = Array.isArray(v.cals) ? [...v.cals] : [];
  o.roomMax = Math.max(1, Math.min(12, parseInt(v.roomMax, 10) || LOOK_DEF.roomMax));
  o.evMax = Math.max(1, Math.min(8, parseInt(v.evMax, 10) || LOOK_DEF.evMax));
  const out = [];
  ((v.v || 0) >= LOOK_V && Array.isArray(v.blocks) ? v.blocks : []).forEach((b) => {
    const id = b && b.id; const d = BLOCK_DEF.find((x) => x[0] === id); const card = typeof id === 'string' && /^c:.{1,120}$/.test(id) && !/^c:(?:energyhome|espark)$/.test(id);
    if ((d || card) && !out.some((x) => x.id === id)) out.push({ id, w: BLOCK_W.some((x) => x[0] === b.w) ? b.w : (d ? d[2] : 6), on: b.on !== false });
  });
  BLOCK_DEF.forEach((d) => { if (!out.some((x) => x.id === d[0])) out.push({ id: d[0], w: d[2], on: !!d[3] }); });
  o.blocks = out;
  return o;
};
/* Stimmungs-Kugel (Hausstatus). Idee und Optik angelehnt an „Aura domu“ (krystianokris/aura-domu, MIT): Farbe nach Innentemperatur, Puls nach Verbrauch, Gelb/Rot bei Meldungen */
const ORB_STOPS = [[17, [122, 178, 232]], [21, [242, 185, 138]], [26, [229, 104, 79]]];
const orbMix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const orbTone = (temp, sev) => {
  let c = [226, 196, 160]; /* neutral, solange keine Temperatur bekannt ist */
  if (typeof sev === 'number' && sev < 9) c = sev === 0 ? [217, 83, 74] : [232, 166, 58];
  else if (typeof temp === 'number' && isFinite(temp)) {
    const s = ORB_STOPS;
    c = temp <= s[0][0] ? s[0][1] : temp >= s[2][0] ? s[2][1] : temp < s[1][0] ? orbMix(s[0][1], s[1][1], (temp - s[0][0]) / (s[1][0] - s[0][0])) : orbMix(s[1][1], s[2][1], (temp - s[1][0]) / (s[2][0] - s[1][0]));
  }
  const rgb = (a) => `rgb(${a.join(',')})`;
  return { hi: rgb(orbMix(c, [255, 255, 255], 0.78)), mid: rgb(orbMix(c, [255, 255, 255], 0.3)), lo: rgb(orbMix(c, [0, 0, 0], 0.2)), base: c };
};
/* Pulsdauer in Sekunden: ruhig ohne Verbrauch, schneller bei hoher Last (nie unter 2,8 s) */
const orbTempo = (watts) => (typeof watts === 'number' && isFinite(watts) && watts > 0 ? Math.max(2.8, 7 - watts / 1000) : 6.5);
/* „Automatisch“ für niedrige Querformat-Bildschirme (Wandtablet): etwas kleiner, damit mehr auf einen Blick passt */
const autoScale = (w, h) => (w > h ? (h < 560 ? 0.8 : h < 700 ? 0.9 : 1) : 1);
/* Tablet-Ansicht „Automatisch“: Wandtablets im Querformat (z. B. Fire HD 8, ca. 960 × 600) mit Touch; Handys im Querformat sind zu niedrig, Laptops und Desktops haben keinen Touch */
/* Haupt-Wetterentität mit Werten der Ersatzentität (DWD) für alles, was fehlt; Zustand und Entity-ID bleiben die der Hauptentität */
const mergeWx = (m, d) => {
  if (!m || !d) return m || null; const a = { ...(m.attributes || {}) }; const da = d.attributes || {};
  ['temperature', 'humidity', 'pressure', 'wind_speed', 'wind_bearing', 'visibility', 'uv_index', 'dew_point', 'cloud_coverage', 'wind_gust_speed'].forEach((k) => { if ((a[k] === undefined || a[k] === null) && da[k] !== undefined && da[k] !== null) a[k] = da[k]; });
  return { ...m, attributes: a };
};
const isTabScreen = (w, h, touch) => !!touch && w > h && w >= 800 && w <= 1400 && h >= 480 && h <= 720;
/* Raum-Banner: Tageszeit (nach Sonnenstand, sonst Uhrzeit), Licht im Raum und Saison bestimmen das Bild. Idee: Raumbild mit Zustandswechsel wie im Dashboard von ruudmens (MIT). Rein berechnet, damit es testbar bleibt */
const heroMood = (o) => {
  const hr = o.hour; const night = o.sun ? o.sun === 'below_horizon' : (hr < 7 || hr >= 20);
  const part = night ? 'Nacht' : hr < 10 ? 'Morgen' : hr < 17 ? 'Tag' : 'Abend';
  return { night, part, icon: night ? 'mdi:weather-night' : part === 'Morgen' ? 'mdi:weather-sunset-up' : part === 'Tag' ? 'mdi:weather-sunny' : 'mdi:weather-sunset-down', tree: o.month === 11 && o.day >= 11 && /wohn|stube|living|ess/.test(norm(o.name)) };
};
/* Raum-Banner: Hinweise, die nur erscheinen, wenn sie gerade zutreffen (offene Fenster und Türen, Medien, Heizen, Bewegung) */
const heroFacts = (ents) => {
  const dc = (x) => x.attributes && x.attributes.device_class; const d = (x) => String(x.entity_id).split('.')[0];
  const bs = ents.filter((x) => d(x) === 'binary_sensor' && x.state === 'on');
  const win = bs.filter((x) => ['window', 'opening'].includes(dc(x))).length; const door = bs.filter((x) => ['door', 'garage_door'].includes(dc(x))).length;
  const mov = bs.some((x) => ['motion', 'occupancy'].includes(dc(x)));
  const pl = ents.filter((x) => d(x) === 'media_player' && x.state === 'playing'); const tv = pl.some((x) => dc(x) === 'tv'); const mu = pl.some((x) => dc(x) !== 'tv');
  const heat = ents.some((x) => d(x) === 'climate' && x.attributes && x.attributes.hvac_action === 'heating');
  const out = [];
  if (win) out.push({ i: 'mdi:window-open-variant', t: win === 1 ? 'Fenster offen' : `${win} Fenster offen` });
  if (door) out.push({ i: 'mdi:door-open', t: door === 1 ? 'Tür offen' : `${door} Türen offen` });
  if (tv) out.push({ i: 'mdi:television-play', t: 'TV läuft' });
  if (mu) out.push({ i: 'mdi:music', t: 'Musik läuft' });
  if (heat) out.push({ i: 'mdi:radiator', t: 'Heizung heizt' });
  if (mov) out.push({ i: 'mdi:motion-sensor', t: 'Bewegung' });
  return out;
};
const lumOf = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return 0;
  const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
const norm = (t) => String(t || '').toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');
const PV = '(?:^|[^a-z])pv(?:[^a-z]|$)|solar|photovolt';
const PVT = '(?:^|[^a-z])pv(?:[^a-z]|$)';
const BAT = 'batter|akku|speicher';
const BADDEV = /phone|ipad|watch|handy|mobil|tablet|remote|fernbedienung|kamera|camera/;
const P = ['sensor'];
const SLOTS = {
  dwd_wx: { g: 'Wetter', l: 'DWD-Wetterstation (Zusatzwerte)', d: ['weather'], re: /(?!)/ },
  e_pv: { g: 'Energie', l: 'PV-Leistung', d: P, dc: 'power', re: new RegExp(PV), no: new RegExp(`prognos|forecast|solcast|ersparnis|${BAT}|netz|grid|verbrauch|consum|total|gesamt|einspeis`), pri: /out|leistung|power|erzeug|prod/ },
  e_consumption: { g: 'Energie', l: 'Hausverbrauch', d: P, dc: 'power', re: /verbrauch|consum|house|home.?load|(^|[^a-z])load/, no: new RegExp(`netz|grid|${PVT}|${BAT}|einspeis|gas|wasser|water|drucker|printer|pool|spa(?:[^a-z]|$)|kaffee|steckdose`), pri: /haus|house|total|gesamt|aktuell|in(?:[^a-z]|$)/ },
  e_grid_in: { g: 'Energie', l: 'Netzbezug', d: P, dc: 'power', re: /grid|netz|bezug|import/, no: new RegExp(`out|einspeis|export|${BAT}|${PVT}|feed|verg|erl|energy|total`), pri: /in|bezug|import/ },
  e_grid_out: { g: 'Energie', l: 'Einspeisung', d: P, dc: 'power', re: /einspeis|export|grid.?out|netz.?out|feed/, no: /energy|verg|erl|compens|total|gesamt|prognos|batter|akku/ },
  e_battery_in: { g: 'Energie', l: 'Batterie laden', d: P, dc: 'power', re: new RegExp(`(?:${BAT}).*(?:in|lad|charge)|charge|laden`), no: new RegExp(`dis|entlad|soc|stand|level|ladestand|${BADDEV.source}`) },
  e_battery_out: { g: 'Energie', l: 'Batterie entladen', d: P, dc: 'power', re: new RegExp(`(?:${BAT}).*(?:out|entlad|discharge)|discharge`), no: BADDEV },
  e_soc: { g: 'Energie', l: 'Batterie-Ladestand', d: P, dc: 'battery', re: new RegExp(`(?:${PV}|${BAT}|home.?batt).*(?:soc|batter|stand|level|ladung)|soc`), no: BADDEV, pri: /soc/ },
  e_forecast: { g: 'Energie', l: 'PV-Prognose heute', d: P, re: /(?:prognos|forecast|solcast).*(?:heute|today|peak|spitze|power|leistung)|(?:heute|today).*(?:prognos|forecast|solcast)/, no: /morgen|tomorrow/ },
  meter: { g: 'Zähler', l: 'Stromzähler (Leistung)', d: P, dc: 'power', re: /smart.?meter|stromz[a-z]*hler|zahler|meter/, no: /gas|wasser|water|energy|total|batter|solar|pv/ },
  gas: { g: 'Zähler', l: 'Gaszähler', d: P, re: /(?=.*gas)(?=.*(?:value|zahler|stand|meter|total))/, no: /preis|price|rate|status|problem|ersparnis|kosten|cost|flow|error|raw|timestamp|pre$/ },
  water: { g: 'Zähler', l: 'Wasserzähler', d: P, re: /(?=.*(?:wasser|water))(?=.*(?:value|zahler|stand|meter|total))/, no: /preis|price|rate|status|problem|kosten|cost|flow|error|raw|timestamp|pre$/ },
  saving_total: { g: 'Zähler', l: 'PV-Ersparnis gesamt', d: P, re: /ersparnis|savings?/, no: /jahr|year|monat|month|tag|day|woche|week/, pri: /gesamt|total/ },
  saving_year: { g: 'Zähler', l: 'Ersparnis pro Jahr', d: P, re: /(?=.*(?:ersparnis|savings?))(?=.*(?:jahr|year))/ },
  packages: { g: 'Haushalt', l: 'Pakete', d: P, re: /paket|package|parcel/, no: /status|tracking|batter/ },
  tank: { g: 'Haushalt', l: 'Tankzeit', d: P, re: /tankzeit|tank.?zeit|best.?time.?fuel/ },
  printer_status: { g: '3D-Drucker', l: 'Druckstatus', d: P, re: /print.*status|druck.*status|printer.*state|print_state/, no: /camera/ },
  printer_plug: { g: '3D-Drucker', l: 'Drucker-Steckdose', d: ['switch'], re: /3d.?(?:drucker|printer)|(?:drucker|printer).*(?:steckdose|plug|socket)|steckdose.*(?:drucker|printer)|anycubic/, no: /kobra|feeder|ace_|mqtt|fehlererkennung|nachfullen|firmware|identif|wiedereinschalt/ },
  printer_plugw: { g: '3D-Drucker', l: 'Drucker-Verbrauch', d: P, u: /^k?w$/i, re: /3d.?(?:drucker|printer)|(?:drucker|printer).*(?:steckdose|plug|socket)|steckdose.*(?:drucker|printer)|anycubic/, no: /kobra|feeder|ace_|mqtt|fehlererkennung|nachfullen|firmware|identif|wiedereinschalt/ },
  printer_boxt: { g: '3D-Drucker', l: 'Gehäuse-Temperatur', d: P, u: /°/, re: /3d.?(?:drucker|printer)/, no: /nozzle|bed|dusen|bett/ },
  printer_boxh: { g: '3D-Drucker', l: 'Gehäuse-Luftfeuchte', d: P, u: /%/, re: /3d.?(?:drucker|printer).*(?:humid|feucht)/ },
  printer_time: { g: '3D-Drucker', l: 'Druckzeit gesamt', d: P, re: /druckzeit|print.?time/, no: /left|rest|verbleib|remain/ },
  pool_temp: { g: 'Pool', l: 'Pooltemperatur', d: P, u: /°/, re: /pool|spa(?:[^a-z]|$)|spa_|layz/, no: /garten|aussen|outdoor|luft|air|weather|max|ziel|target|soll/ },
  pool_power: { g: 'Pool', l: 'Pool-Leistung', d: P, u: /^k?w$/i, re: /pool|spa(?:[^a-z]|$)|spa_|layz/ },
  pool_pump: { g: 'Pool', l: 'Pool-Pumpe', d: ['switch'], re: /(?:pool|spa|layz).*pump|pump.*(?:pool|spa|layz)/ },
  pool_heat: { g: 'Pool', l: 'Pool-Heizung', d: ['switch'], re: /(?:pool|spa|layz).*(?:heat|heiz)|(?:heat|heiz).*(?:pool|spa|layz)/ },
  pool_rec: { g: 'Pool', l: 'Pool-Empfehlung (Smart Pool Assistant)', d: P, at: 'last_calculation', re: /pool.?empfehl|pool.?recommend/ },
  pool_fetch: { g: 'Pool', l: 'PoolLab-Abruf (Button)', any: true, d: ['button'], re: /poollab.*(?:abruf|fetch)|messwerte.?abrufen/ },
  pool_winter: { g: 'Pool', l: 'Pool-Winterschlaf (blendet Karte aus)', d: ['input_boolean', 'switch'], re: /winter/ },
  lz_conn: { g: 'Pool', l: 'LayzSpa Verbindung', d: ['binary_sensor'], re: /layz.*(?:connect|verbind)|(?:connect|verbind).*layz/ },
  lz_ip: { g: 'Pool', l: 'LayzSpa IP-Adresse', d: P, re: /layz.*(?:^|[^a-z])ip(?:[^a-z]|$)/ },
  lz_rssi: { g: 'Pool', l: 'LayzSpa WLAN-Signal', d: P, re: /layz.*(?:rssi|wlan|wifi|signal)/ },
  lz_bubbles: { g: 'Pool', l: 'LayzSpa Blubber', d: ['switch'], re: /layz.*(?:bubble|blubb|air)/ },
  lz_temp: { g: 'Pool', l: 'LayzSpa Ist-Temperatur', d: P, u: /°/, re: /layz|(?:^|[^a-z])spa(?:[^a-z]|$)/, no: /target|ziel|soll|setpoint/, pri: /temp_c|current|aktuell/ },
  lz_target: { g: 'Pool', l: 'LayzSpa Ziel-Temperatur (Anzeige)', d: P, u: /°/, re: /layz.*(?:target|ziel|soll)|(?:target|ziel|soll).*layz/ },
  lz_ctl: { g: 'Pool', l: 'LayzSpa Zieltemperatur steuern (climate/number)', d: ['climate', 'number'], re: /layz/ },
  lz_error: { g: 'Pool', l: 'LayzSpa Fehlercode', d: P, re: /layz.*(?:error|fehler)/ },
  health: { g: 'System', l: 'HA-Health-Score', d: P, re: /health.?score|ha.?health|haghs/, no: /hardware|application|zombie/ },
  pihole_ratio: { g: 'System', l: 'Pi-hole blockiert', d: P, re: /(?=.*pi.?hole)(?=.*(?:blockiert|blocked|ratio|percent|prozent|anteil))/ },
  pihole_queries: { g: 'System', l: 'Pi-hole Abfragen', d: P, re: /(?=.*pi.?hole)(?=.*(?:abfragen|queries))/, no: /blockiert|blocked|unique|einzigartig|anteil/ },
  pihole_clients: { g: 'System', l: 'Pi-hole Clients', d: P, re: /(?=.*pi.?hole)(?=.*clients)/ },
  pihole_switch: { g: 'System', l: 'Pi-hole Schalter', d: ['switch'], re: /pi.?hole/ },
  lage: { g: 'System', l: 'Lage Deutschland', d: P, re: /lage.*score|score.*lage/ },
  vent: { g: 'Hinweise', l: 'Hauslüftung (Room Climate)', d: P, re: /room.?climate.*haus.*luft|hausluftung/ },
  day: { g: 'Hinweise', l: 'Tageslage (Room Climate)', d: P, re: /room.?climate.*tageslage/ },
  ice: { g: 'Hinweise', l: 'Eiswarnung', d: P, at: 'is_ice_warning' },
  bike: { g: 'Hinweise', l: 'Fahrrad-Hinweis', d: P, re: /fahrrad|bike|cycl/, no: /batter|akku|speed|heart|puls|dist|status|power/ },
  pollen: { g: 'Hinweise', l: 'Pollen', d: P, re: /pollen|allergy/, no: /warnung|maximum|forecast_/, pri: /allergy_risk|risk|risiko/ },
};
const APPL_TYPES = [
  { re: /waschmaschine|washer|washing/, title: 'Waschmaschine', icon: 'mdi:washing-machine', hint: 'Wäsche entnehmen' },
  { re: /trockner|dryer/, title: 'Trockner', icon: 'mdi:tumble-dryer', hint: 'Wäsche entnehmen' },
  { re: /spulmaschine|geschirrspul|dishwasher/, title: 'Spülmaschine', icon: 'mdi:dishwasher', hint: 'Geschirr ausräumen' },
];
const WXL = { 'clear-night': 'Klare Nacht', sunny: 'Sonnig', cloudy: 'Bewölkt', partlycloudy: 'Teils bewölkt', rainy: 'Regen', pouring: 'Starkregen', snowy: 'Schnee', fog: 'Nebel', windy: 'Windig', lightning: 'Gewitter', 'lightning-rainy': 'Gewitter mit Regen', hail: 'Hagel', exceptional: 'Außergewöhnlich' };
const APL = { wash: 'Wäscht', washing: 'Wäscht', rinse: 'Spült', spin: 'Schleudert', drying: 'Trocknet', run: 'Läuft', running: 'Läuft', finished: 'Fertig', end: 'Fertig', pause: 'Pausiert', paused: 'Pausiert', ready: 'Bereit', idle: 'Bereit', off: 'Aus' };
/* Rohwerte von Herstellern (snake_case) in lesbaren Klartext übersetzen; Unbekanntes wird zumindest sauber formatiert */
const HUMAN = {
  power_off: 'Aus', standby: 'Bereit', not_running: 'Bereit', in_use: 'In Betrieb', programmed: 'Programmiert', waiting_to_start: 'Wartet auf Start', delayed_start: 'Verzögerter Start', delay_start: 'Verzögerter Start',
  door_open: 'Tür offen', error: 'Fehler', aborting: 'Bricht ab', pre_wash: 'Vorwäsche', main_wash: 'Hauptwäsche', cooling: 'Kühlt ab', anti_crease: 'Knitterschutz', program_ended: 'Programm beendet', cleaning_is_complete: 'Reinigung fertig',
  eco: 'Eco', auto: 'Automatik', quick: 'Schnell', intensive: 'Intensiv', normal: 'Normal', cotton: 'Baumwolle', delicates: 'Feinwäsche', wool: 'Wolle', mixed: 'Mix', easy_care: 'Pflegeleicht', rinse_hold: 'Spülstopp', sportswear: 'Sportbekleidung', shirts: 'Hemden',
};
const human = (v) => {
  const k = String(v ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_'); if (HUMAN[k]) return HUMAN[k];
  if (!/^[a-z0-9]+(_[a-z0-9]+)+$/.test(k)) return v;
  const t = k.replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1);
};
const SEV = ['Kritisch', 'Warnung', 'Info'];
const PKG_DAYS = 5;
const WX = {
  'clear-night': 'mdi:weather-night', sunny: 'mdi:weather-sunny', cloudy: 'mdi:weather-cloudy', partlycloudy: 'mdi:weather-partly-cloudy',
  rainy: 'mdi:weather-rainy', pouring: 'mdi:weather-pouring', snowy: 'mdi:weather-snowy', fog: 'mdi:weather-fog', windy: 'mdi:weather-windy',
  lightning: 'mdi:weather-lightning', 'lightning-rainy': 'mdi:weather-lightning-rainy', hail: 'mdi:weather-hail',
};
const VAC = { docked: 'In der Station', cleaning: 'Saugt', returning: 'Fährt zur Station', paused: 'Pausiert', idle: 'Bereit', error: 'Fehler', unavailable: 'Nicht verfügbar' };
const OUTDOOR = ['garten', 'aussenbereich_vorne', 'fahrzeug', 'system', 'allgemein'];
const DOM_ICON = {
  light: 'mdi:lightbulb', switch: 'mdi:toggle-switch', input_boolean: 'mdi:toggle-switch', cover: 'mdi:window-shutter',
  climate: 'mdi:thermostat', media_player: 'mdi:speaker', camera: 'mdi:cctv', fan: 'mdi:fan', lock: 'mdi:lock',
  vacuum: 'mdi:robot-vacuum', scene: 'mdi:palette', script: 'mdi:script-text', sensor: 'mdi:eye',
  binary_sensor: 'mdi:checkbox-blank-circle-outline', humidifier: 'mdi:air-humidifier',
  button: 'mdi:gesture-tap-button', alarm_control_panel: 'mdi:shield-home', automation: 'mdi:robot', input_button: 'mdi:gesture-tap-button', update: 'mdi:package-up', lawn_mower: 'mdi:robot-mower', valve: 'mdi:valve',
};
/* Animiertes Zustands-Icon: welche Bewegung das Icon der Kachel gerade zeigt (leer = ruhig) */
const ICON_ANIM_DC = { smoke: 'shake', gas: 'shake', carbon_monoxide: 'shake', moisture: 'shake', motion: 'ping', occupancy: 'ping', presence: 'ping', door: 'sway', window: 'sway', opening: 'sway', garage_door: 'sway' };
const iconAnim = (st) => {
  const d = dom(st.entity_id); const s = st.state; const a = st.attributes || {};
  if (d === 'fan') return s === 'on' ? 'spin' : '';
  if (d === 'humidifier') return s === 'on' ? 'pulse' : '';
  if (d === 'light') return s === 'on' ? 'glow' : '';
  if (d === 'cover') return s === 'opening' || s === 'closing' ? 'bob' : '';
  if (d === 'lock') return s === 'unlocking' || s === 'jammed' ? 'shake' : '';
  if (d === 'media_player') return s === 'playing' ? 'bounce' : '';
  if (d === 'vacuum') return s === 'cleaning' || s === 'returning' ? 'sway' : '';
  if (d === 'climate') return a.hvac_action === 'heating' || a.hvac_action === 'cooling' ? 'pulse' : a.hvac_action === 'fan' ? 'spin' : '';
  if (d === 'binary_sensor') return s === 'on' ? ICON_ANIM_DC[a.device_class] || '' : '';
  if (d === 'switch' && s === 'on' && /ventil|luefter|lufter|fan/.test(norm(`${st.entity_id} ${a.friendly_name || ''}`))) return 'spin';
  return '';
};
const NAME_ICON = [[/stumm|mute|silence/i, 'mdi:bell-off'], [/restart|neustart|reboot/i, 'mdi:restart'], [/identify|finden|locate/i, 'mdi:map-marker-radius']];
const DC_ICON = {
  door: ['mdi:door-open', 'mdi:door-closed'], garage_door: ['mdi:garage-open', 'mdi:garage'],
  window: ['mdi:window-open-variant', 'mdi:window-closed-variant'], opening: ['mdi:square-outline', 'mdi:square-outline'],
  motion: ['mdi:motion-sensor', 'mdi:motion-sensor-off'], occupancy: ['mdi:motion-sensor', 'mdi:motion-sensor-off'],
  presence: ['mdi:account', 'mdi:account-off'], smoke: ['mdi:smoke-detector-variant-alert', 'mdi:smoke-detector-variant'],
  moisture: ['mdi:water-alert', 'mdi:water-off'], gas: ['mdi:gas-cylinder', 'mdi:gas-cylinder'],
  temperature: 'mdi:thermometer', humidity: 'mdi:water-percent', power: 'mdi:flash', co2: 'mdi:molecule-co2',
  illuminance: 'mdi:brightness-5', energy: 'mdi:lightning-bolt',
};
const INACTIVE = ['off', 'unavailable', 'unknown', 'idle', 'closed', 'locked', 'standby', 'disarmed', 'paused', 'docked', 'not_home', 'none'];
/* Raum-Blöcke: Schlüssel, Name, Icon, Domänen */
const ROOM_BLOCKS = [['light', 'Lichter', 'mdi:lightbulb-group-outline', ['light']], ['cover', 'Rollläden', 'mdi:blinds', ['cover']], ['climate', 'Klima', 'mdi:thermostat', ['climate', 'fan', 'humidifier']], ['lock', 'Schlösser', 'mdi:lock-outline', ['lock']], ['media', 'Medien', 'mdi:play-circle-outline', ['media_player']], ['scene', 'Szenen', 'mdi:palette-outline', ['scene']], ['switch', 'Schalter und Geräte', 'mdi:toggle-switch-outline', ['switch', 'vacuum']], ['sens', 'Sensoren', 'mdi:eye-outline', ['binary_sensor', 'sensor']]];
const SEC_CLASSES = ['door', 'garage_door', 'opening', 'window', 'motion', 'occupancy', 'presence', 'smoke', 'gas', 'carbon_monoxide', 'moisture'];
const SEC_ALARM = { armed_home: 'Scharf (zuhause)', armed_away: 'Scharf (abwesend)', armed_night: 'Scharf (Nacht)', armed_vacation: 'Scharf (Urlaub)', armed_custom_bypass: 'Scharf', disarmed: 'Unscharf', triggered: 'Ausgelöst', pending: 'Wartet', arming: 'Wird scharf' };
const ROOM_DOMAINS = ['light', 'switch', 'cover', 'climate', 'media_player', 'camera', 'fan', 'lock', 'vacuum', 'humidifier', 'scene', 'binary_sensor', 'sensor'];
const BS_CLASSES = ['door', 'window', 'opening', 'garage_door', 'motion', 'occupancy', 'smoke', 'moisture', 'gas'];
const SENSOR_CLASSES = ['power', 'co2', 'illuminance'];
const FLT = {
  all: null, light: ['light'], switch: ['switch', 'input_boolean', 'fan'], climate: ['climate'],
  camera: ['camera'], scene: ['scene', 'script'], sensor: ['sensor', 'binary_sensor'], media: ['media_player', 'vacuum'],
};
const FLT_LABEL = { all: 'Alle', light: 'Licht', switch: 'Schalter', climate: 'Klima', camera: 'Kamera', scene: 'Szene', sensor: 'Sensor', media: 'Medien' };

const moreBtn = (id, open) => `<button class="more" data-act="xmore" data-id="${String(id).replace(/"/g, '')}">${open ? 'Weniger' : 'Alles anzeigen'}</button>`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dom = (id) => id.split('.')[0];
/* Label-Ausblendung (Idee aus simon42-dashboard-strategy): Entitäten mit dem HA-Label "no-dboard" (oder "no-lumora") tauchen in Lumora nirgends auf; "no_seclog" nimmt sie nur aus dem Sicherheits-Verlauf aus */
const NO_DB = ['no_dboard', 'no_lumora'];
const NO_SEC = ['no_seclog'];
const lblHit = (r, list) => !!(r && Array.isArray(r.labels) && r.labels.some((l) => list.includes(String(l).toLowerCase().replace(/-/g, '_'))));
const isHid = (r) => !!(r && (r.hidden || lblHit(r, NO_DB)));
/* ---------- Mini-YAML (für Fremdkarten) ----------
   Reicht für Karten-Konfigurationen: Maps, Listen, verschachtelt, Zeichenketten in Anführungszeichen, [a, b] und {a: b},
   Block-Texte (| und >) und Kommentare. Anker, Tags und mehrere Dokumente werden nicht unterstützt. */
const yamlScalar = (x) => {
  const s = x.trim();
  if (s === '' || s === '~' || s === 'null') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (s[0] === '"' || s[0] === "'") {
    if (s.length < 2 || s[s.length - 1] !== s[0]) throw new Error('Anführungszeichen nicht geschlossen');
    const b = s.slice(1, -1);
    return s[0] === '"' ? b.replace(/\\(["\\nt])/g, (m, c) => (c === 'n' ? '\n' : c === 't' ? '\t' : c)) : b.replace(/''/g, "'");
  }
  if (s[0] === '[' || s[0] === '{') return yamlFlow(s);
  return s;
};
const yamlFlow = (src) => {
  let i = 0;
  const ws = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  const quoted = () => {
    const q = src[i]; let j = i + 1;
    while (j < src.length && src[j] !== q) j++;
    if (j >= src.length) throw new Error('Anführungszeichen nicht geschlossen');
    const r = yamlScalar(src.slice(i, j + 1)); i = j + 1; return r;
  };
  const plain = (stop) => {
    let j = i; while (j < src.length && !stop.includes(src[j])) j++;
    const r = src.slice(i, j); i = j; return r;
  };
  const key = () => { ws(); if (src[i] === '"' || src[i] === "'") return String(quoted()); return plain(':,}]').trim(); };
  const val = () => {
    ws();
    if (src[i] === '[') {
      i++; const a = []; ws();
      if (src[i] === ']') { i++; return a; }
      for (;;) {
        a.push(val()); ws();
        if (src[i] === ',') { i++; ws(); if (src[i] === ']') { i++; return a; } continue; }
        if (src[i] === ']') { i++; return a; }
        throw new Error('Liste in [ ] ist nicht korrekt');
      }
    }
    if (src[i] === '{') {
      i++; const o = {}; ws();
      if (src[i] === '}') { i++; return o; }
      for (;;) {
        const k = key(); ws();
        if (src[i] !== ':') throw new Error('Objekt in { } ist nicht korrekt');
        i++; o[k] = val(); ws();
        if (src[i] === ',') { i++; ws(); if (src[i] === '}') { i++; return o; } continue; }
        if (src[i] === '}') { i++; return o; }
        throw new Error('Objekt in { } ist nicht korrekt');
      }
    }
    if (src[i] === '"' || src[i] === "'") return quoted();
    return yamlScalar(plain(',]}'));
  };
  const r = val(); ws();
  if (i < src.length) throw new Error('Unerwartete Zeichen nach ] oder }');
  return r;
};
const yamlStrip = (s) => {
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") { if (i === 0 || /[\s:[{,-]/.test(s[i - 1])) q = c; } else if (c === '#' && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i);
  }
  return s;
};
const yamlKey = (tx) => {
  if (tx[0] === '[' || tx[0] === '{') return null;
  if (tx[0] === '"' || tx[0] === "'") {
    const e = tx.indexOf(tx[0], 1);
    if (e < 0 || tx[e + 1] !== ':' || (tx[e + 2] && tx[e + 2] !== ' ')) return null;
    return [tx.slice(1, e), tx.slice(e + 2).trim()];
  }
  const m = /^(.*?):(?:\s+(.*))?$/.exec(tx);
  return m ? [m[1].trim(), (m[2] || '').trim()] : null;
};
const parseYaml = (text) => {
  const src = String(text || '');
  const t = src.trim();
  if (!t) return null;
  if (t[0] === '{' || t[0] === '[') { try { return JSON.parse(t); } catch (_) { return yamlFlow(t); } }
  const L = src.replace(/\r/g, '').split('\n').map((raw, n) => {
    if (/^\t/.test(raw)) throw new Error(`Zeile ${n + 1}: Tabulator statt Leerzeichen`);
    return { raw, n: n + 1 };
  });
  let p = 0;
  const indOf = (r) => r.match(/^ */)[0].length;
  const skip = () => { while (p < L.length) { const x = L[p].raw.trim(); if (x === '' || x[0] === '#' || x === '---') p++; else break; } };
  const isSeq = (tx) => tx === '-' || tx.startsWith('- ');
  const value = (rest, ind, ln) => {
    if (rest === '') {
      skip(); if (p >= L.length) return null;
      const i = indOf(L[p].raw); const tx = yamlStrip(L[p].raw).trim();
      return i > ind || (i === ind && isSeq(tx)) ? block() : null;
    }
    if (/^[|>][+-]?\d*$/.test(rest)) {
      const ls = []; let bi = -1;
      while (p < L.length) {
        const r = L[p].raw;
        if (r.trim() === '') { ls.push(''); p++; continue; }
        const i = indOf(r); if (i <= ind) break;
        if (bi < 0) bi = i;
        ls.push(r.slice(Math.min(bi, i))); p++;
      }
      while (ls.length && ls[ls.length - 1] === '') ls.pop();
      const body = rest[0] === '|' ? ls.join('\n') : ls.join(' ');
      return rest.includes('-') ? body : `${body}\n`;
    }
    if (rest[0] === '[' || rest[0] === '{') {
      const bal = (x) => { let d = 0; let q = null; for (const c of x) { if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '[' || c === '{') d++; else if (c === ']' || c === '}') d--; } return d; };
      let s2 = rest;
      while (bal(s2) > 0 && p < L.length) { s2 += ` ${yamlStrip(L[p].raw).trim()}`; p++; }
      return yamlFlow(s2);
    }
    try { return yamlScalar(rest); } catch (e) { throw new Error(`Zeile ${ln.n}: ${e.message}`); }
  };
  const map = (ind) => {
    const o = {};
    for (;;) {
      skip(); if (p >= L.length) break;
      const ln = L[p]; const i = indOf(ln.raw);
      if (i < ind) break;
      if (i > ind) throw new Error(`Zeile ${ln.n}: Einrückung passt nicht`);
      const tx = yamlStrip(ln.raw).trim(); const kv = yamlKey(tx);
      if (!kv) { if (isSeq(tx)) break; throw new Error(`Zeile ${ln.n}: „schlüssel: wert“ erwartet`); }
      p++; o[kv[0]] = value(kv[1], ind, ln);
    }
    return o;
  };
  const seq = (ind) => {
    const a = [];
    for (;;) {
      skip(); if (p >= L.length) break;
      const ln = L[p]; const i = indOf(ln.raw);
      if (i < ind) break;
      if (i > ind) throw new Error(`Zeile ${ln.n}: Einrückung passt nicht`);
      const tx = yamlStrip(ln.raw).trim();
      if (!isSeq(tx)) break;
      const after = tx.slice(1); const rest = after.replace(/^\s+/, ''); const sp = after.length - rest.length;
      if (!rest) { p++; skip(); a.push(p < L.length && indOf(L[p].raw) > ind ? block() : null); } else { L[p] = { raw: `${' '.repeat(i + 1 + sp)}${rest}`, n: ln.n }; a.push(block()); }
    }
    return a;
  };
  const block = () => {
    skip(); if (p >= L.length) return null;
    const ln = L[p]; const i = indOf(ln.raw); const tx = yamlStrip(ln.raw).trim();
    if (isSeq(tx)) return seq(i);
    if (yamlKey(tx)) return map(i);
    p++; return value(tx, i - 1, ln);
  };
  const r = block(); skip();
  if (p < L.length) throw new Error(`Zeile ${L[p].n}: Einrückung passt nicht`);
  return r;
};
/* Konfiguration einer Fremdkarte prüfen: { cfg } oder { err } */
const embedConfig = (yaml) => {
  if (!String(yaml || '').trim()) return { empty: true };
  try {
    const cfg = parseYaml(yaml);
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return { err: 'Erwartet wird eine Karte mit „type: …“' };
    if (!cfg.type || typeof cfg.type !== 'string') return { err: 'Es fehlt „type: …“ (z. B. type: custom:mushroom-chips-card)' };
    return { cfg };
  } catch (e) { return { err: e.message || String(e) }; }
};
/* Sichtbarkeitsregeln pro Karte: Zustand, Anwesenheit, Tag/Nacht, Uhrzeit, Wochentage, Benutzer.
 * Format je Karte: { act: 'show' | 'hide', mode: 'all' | 'any', rules: [...] }; ohne Regeln ist die Karte immer sichtbar. */
const VIS_TYPES = [['state', 'Zustand', 'mdi:toggle-switch-outline'], ['person', 'Anwesenheit', 'mdi:home-account'], ['sun', 'Tag oder Nacht', 'mdi:theme-light-dark'], ['time', 'Uhrzeit', 'mdi:clock-outline'], ['wd', 'Wochentage', 'mdi:calendar-week'], ['user', 'Benutzer', 'mdi:account-outline']];
const VIS_WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const VIS_VALS = [['on', 'an'], ['off', 'aus'], ['open', 'offen'], ['closed', 'zu'], ['home', 'zu Hause'], ['not_home', 'weg'], ['unavailable', 'nicht erreichbar']];
const visMin = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? Math.min(23, +m[1]) * 60 + Math.min(59, +m[2]) : null; };
const visRule = (r) => {
  if (!r || typeof r !== 'object') return null;
  const str = (x, n) => String(x === undefined || x === null ? '' : x).slice(0, n || 120);
  switch (r.t) {
    case 'state': return { t: 'state', id: str(r.id), op: r.op === 'ne' ? 'ne' : 'eq', v: str(r.v, 60) };
    case 'person': return { t: 'person', id: str(r.id), v: r.v === 'away' ? 'away' : 'home' };
    case 'sun': return { t: 'sun', v: r.v === 'night' ? 'night' : 'day' };
    case 'time': return { t: 'time', from: visMin(r.from) === null ? '07:00' : str(r.from, 5), to: visMin(r.to) === null ? '20:00' : str(r.to, 5) };
    case 'wd': return { t: 'wd', days: [...new Set((Array.isArray(r.days) ? r.days : []).map(Number).filter((d) => d >= 0 && d <= 6))].sort() };
    case 'user': return { t: 'user', ids: (Array.isArray(r.ids) ? r.ids : []).map((x) => str(x)).filter(Boolean).slice(0, 12) };
    default: return null;
  }
};
const visClean = (v) => {
  const o = {}; if (!v || typeof v !== 'object') return o;
  Object.keys(v).slice(0, 200).forEach((k) => {
    const c = v[k]; const rules = (c && Array.isArray(c.rules) ? c.rules : []).map(visRule).filter(Boolean).slice(0, 10);
    if (rules.length) o[k] = { act: c.act === 'hide' ? 'hide' : 'show', mode: c.mode === 'any' ? 'any' : 'all', rules };
  });
  return o;
};
/* x: { states, now: Date, userId } */
const visEval = (cfg, x) => {
  const rs = cfg && Array.isArray(cfg.rules) ? cfg.rules : [];
  if (!rs.length) return true;
  const st = (id) => (x.states && x.states[id]) || null;
  const one = (r) => {
    switch (r.t) {
      case 'state': { const e = st(r.id); const hit = (e ? String(e.state) : 'unavailable').toLowerCase() === String(r.v || '').toLowerCase(); return r.op === 'ne' ? !hit : hit; }
      case 'person': {
        const ps = r.id ? [st(r.id)].filter(Boolean) : Object.keys(x.states || {}).filter((k) => k.startsWith('person.')).map((k) => x.states[k]);
        const home = ps.some((p) => p.state === 'home'); return r.v === 'away' ? !home : home;
      }
      case 'sun': { const e = st('sun.sun'); const hr = x.now.getHours(); const day = e ? e.state === 'above_horizon' : hr >= 6 && hr < 20; return r.v === 'night' ? !day : day; }
      case 'time': {
        const a = visMin(r.from); const b = visMin(r.to); if (a === null || b === null || a === b) return true;
        const n = x.now.getHours() * 60 + x.now.getMinutes(); return a < b ? n >= a && n < b : n >= a || n < b;
      }
      case 'wd': return !(r.days && r.days.length) || r.days.includes((x.now.getDay() + 6) % 7);
      case 'user': return !(r.ids && r.ids.length) || r.ids.some((id) => { const e = st(id); return !!(e && e.attributes && e.attributes.user_id && e.attributes.user_id === x.userId); });
      default: return true;
    }
  };
  const ok = cfg.mode === 'any' ? rs.some(one) : rs.every(one);
  return cfg.act === 'hide' ? !ok : ok;
};
const merge = (v) => {
  v = v || {};
  const arr = (k) => [...(v[k] || DEF[k])];
  const r = { alerts: { ...DEF.alerts, ...v.alerts }, chips: { ...DEF.chips, ...v.chips }, excludeEntities: arr('excludeEntities'), excludeAreas: arr('excludeAreas'), pinned: arr('pinned'), homeCams: arr('homeCams'), hidden: arr('hidden'), hiddenAreas: arr('hiddenAreas'), order: { ...v.order }, roomSensors: JSON.parse(JSON.stringify(v.roomSensors || {})), sources: { ...v.sources }, quick: arr('quick'), qhl: { ...v.qhl }, vis: visClean(v.vis), custom: JSON.parse(JSON.stringify(v.custom || [])), embeds: JSON.parse(JSON.stringify(v.embeds || [])), devices: JSON.parse(JSON.stringify(v.devices || [])), size: { ...v.size }, camW: { ...v.camW }, place: { ...v.place }, ignore: arr('ignore'), battLimit: v.battLimit || DEF.battLimit, fx: mergeFx(v.fx), _pub: v._pub || 0, _base: v._base || 0, snooze: { ...v.snooze }, notify: { ...DEF.notify, ...v.notify }, ptz: { ...DEF.ptz, ...v.ptz }, door: { ...DEF.door, ...v.door, bell: [...((v.door && v.door.bell) || [])], motion: [...((v.door && v.door.motion) || [])] }, look: mergeLook(v.look) };
  if (((v.look && v.look.v) || 0) < LOOK_V) delete r.order.lookb;
  return r;
};
const ago = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return 'gerade eben';
  if (m < 60) return `seit ${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `seit ${h} h` : `seit ${Math.floor(h / 24)} d`;
};
const EVT_SUFFIX = [[/\s+Latest\s+Object\s+Detector\s+Snapshot\s*$/i, 'Letzte Erkennung'], [/\s+Latest\s+Thumbnail\s*$/i, 'Letztes Ereignis']];
const cleanName = (n) => {
  let s = String(n || '').replace(/\s*(Motion Detected|Belegung|Bewegung|Person Detection|Motion Alarm)\s*$/i, '').trim();
  let tail = '';
  for (const [re, label] of EVT_SUFFIX) if (re.test(s)) { s = s.replace(re, '').trim(); tail = label; break; }
  const w = s.split(' ');
  const half = w.length / 2;
  if (Number.isInteger(half) && w.slice(0, half).join(' ') === w.slice(half).join(' ')) s = w.slice(0, half).join(' ');
  return tail ? `${s} · ${tail}` : s;
};

const CARD_SEL = ['.en', '.cl', '.vc', '.pl:not(.on)', '.card', '.tile', '.ap', '.qs', '.dvc', '.pool', '.kp', '.tl', '.rm', '.gt'];
const CARD_CSS = `${CARD_SEL.map((x) => `:host([data-cs=soft]) ${x}`).join(',')}{box-shadow:var(--shadow-soft,0 8px 22px rgba(90,70,40,.13),0 1px 2px rgba(90,70,40,.08))}
${CARD_SEL.map((x) => `:host([data-cs=glass]) ${x}`).join(',')}{background-color:var(--glass,rgba(255,255,255,.4));-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:inset 0 0 0 1px var(--glass-line,rgba(255,255,255,.35))}
:host([theme=dark]){--glass:rgba(255,255,255,.12)}
${CARD_SEL.map((x) => `:host([data-cs=float]) ${x}`).join(',')}{box-shadow:0 14px 30px rgba(40,30,20,.2),0 2px 4px rgba(40,30,20,.1)}
:host([data-cs=glow]) .tile.on,:host([data-cs=glow]) .pl.on,:host([data-cs=glow]) .qa.ok{box-shadow:inset 0 0 0 1.5px var(--accent),0 0 18px var(--accent)}
:host([data-cs=glow]) .tile.on .ic,:host([data-cs=glow]) .pl.on .plt ha-icon{box-shadow:0 0 14px var(--accent)}
:host([data-cs=glow]) .tile.bad{box-shadow:inset 0 0 0 1.5px rgba(205,65,50,.8),0 0 18px rgba(205,65,50,.55)}
.ic ha-icon{display:inline-flex}
.row.gal{flex-wrap:wrap;cursor:pointer}.gpv{width:100%;max-height:190px;overflow:hidden;pointer-events:none;border-radius:var(--r,16px);position:relative;-webkit-mask-image:linear-gradient(#000 78%,transparent);mask-image:linear-gradient(#000 78%,transparent)}.gpv .gps{-webkit-user-select:none;user-select:none}.gpv.none{max-height:none;font-size:12px;color:var(--fg2);-webkit-mask-image:none;mask-image:none}
:host(:not([data-ia=off])) .ia-spin ha-icon{animation:lia-spin 2.4s linear infinite}
:host(:not([data-ia=off])) .ia-pulse ha-icon{animation:lia-pulse 2.2s ease-in-out infinite}
:host(:not([data-ia=off])) .ia-glow ha-icon{animation:lia-glow 3s ease-in-out infinite}
:host(:not([data-ia=off])) .ia-bob ha-icon{animation:lia-bob 1.1s ease-in-out infinite}
:host(:not([data-ia=off])) .ia-shake ha-icon{animation:lia-shake .7s ease-in-out infinite}
:host(:not([data-ia=off])) .ia-ping ha-icon{animation:lia-ping 1.6s ease-out infinite}
:host(:not([data-ia=off])) .ia-sway ha-icon{animation:lia-sway 1.8s ease-in-out infinite}
:host(:not([data-ia=off])) .ia-bounce ha-icon{animation:lia-bounce .9s ease-in-out infinite}
@-webkit-keyframes lia-spin{to{-webkit-transform:rotate(360deg)}}@keyframes lia-spin{to{transform:rotate(360deg)}}
@keyframes lia-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.2)}}
@keyframes lia-glow{0%,100%{-webkit-filter:drop-shadow(0 0 1px currentColor);filter:drop-shadow(0 0 1px currentColor)}50%{-webkit-filter:drop-shadow(0 0 6px currentColor);filter:drop-shadow(0 0 6px currentColor)}}
@keyframes lia-bob{0%,100%{transform:translateY(-3px)}50%{transform:translateY(3px)}}
@keyframes lia-shake{0%,100%{transform:rotate(0)}25%{transform:rotate(-14deg)}75%{transform:rotate(14deg)}}
@keyframes lia-ping{0%{transform:scale(1);opacity:1}60%{transform:scale(1.3);opacity:.55}100%{transform:scale(1);opacity:1}}
@keyframes lia-sway{0%,100%{transform:translateX(-2px) rotate(-6deg)}50%{transform:translateX(2px) rotate(6deg)}}
@keyframes lia-bounce{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.75)}}
@media (prefers-reduced-motion:reduce){.ia-spin ha-icon,.ia-pulse ha-icon,.ia-glow ha-icon,.ia-bob ha-icon,.ia-shake ha-icon,.ia-ping ha-icon,.ia-sway ha-icon,.ia-bounce ha-icon{animation:none!important}}
.lkl{font-size:12.5px;color:var(--fg2);margin:8px 2px 4px}.lkc input[type=color]{margin:0}
.lkb button{display:inline-flex;align-items:center;justify-content:center;min-width:34px}.lkb ha-icon{--mdc-icon-size:18px}.lkb button[disabled]{opacity:.35;cursor:default}
`;
const CSS = `
:host{display:block;height:calc(100vh - var(--header-height,56px));height:calc(100dvh - var(--header-height,56px));
 --fg:#3b3226;--fg2:rgba(59,50,38,.68);--a:rgba(110,88,56,.11);--b:rgba(255,255,255,.75);--from:#f2eadb;--to:#d6c5a8;
 --sheet:#f6f0e4;--selbg:#4a3c2b;--selfg:#f6f0e4;--accent:#e6b655;--accentfg:#3a2a00;--on:rgba(238,176,52,.46);--onring:rgba(205,140,20,.6);--line:rgba(59,50,38,.12);--nav:rgba(255,255,255,.5);
 --bad:rgba(205,65,50,.25);--badfg:#7d1f16;--warn:rgba(224,160,40,.32);--okbg:rgba(100,150,80,.22);--scrim:rgba(40,30,15,.45);--shadow:0 1px 3px rgba(80,60,30,.14);
 color:var(--fg);font-family:var(--ff,Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif)}
:host([theme=dark]){--on:rgba(255,190,70,.3);--onring:rgba(255,205,110,.65);--fg:#fff;--fg2:rgba(255,255,255,.72);--a:rgba(255,255,255,.12);--b:rgba(255,255,255,.2);--from:#5b7248;--to:#232f21;
 --sheet:#1f2a1e;--selbg:rgba(255,255,255,.88);--selfg:#223;--line:rgba(255,255,255,.1);--nav:rgba(0,0,0,.18);
 --bad:rgba(244,67,54,.5);--badfg:#fff;--warn:rgba(255,193,7,.28);--okbg:rgba(120,200,120,.25);--scrim:rgba(0,0,0,.55);--shadow:none}
:host([theme=sage]){--fg:#2f3b2a;--fg2:rgba(47,59,42,.62);--a:rgba(255,253,247,.86);--b:rgba(107,143,78,.16);--from:#f8f0e4;--to:#ebdcc4;
 --sheet:#fbf7ee;--selbg:#4b6b3a;--selfg:#fbf7ee;--accent:#6b8f4e;--accentfg:#fff;--on:rgba(247,216,132,.6);--onring:rgba(214,160,40,.5);--line:rgba(47,59,42,.1);--nav:rgba(255,253,247,.72);
 --bad:rgba(205,65,50,.22);--badfg:#7d1f16;--warn:rgba(224,160,40,.28);--okbg:rgba(107,143,78,.2);--scrim:rgba(40,40,20,.4);--shadow:0 8px 22px rgba(120,95,50,.13),0 1px 2px rgba(120,95,50,.08);--r:24px}
:host([theme=night]){color-scheme:dark;--fg:#f5f7ff;--fg2:rgba(226,232,255,.6);--a:rgba(255,255,255,.085);--b:rgba(132,152,222,.3);--glass:rgba(255,255,255,.085);--glass-line:rgba(255,255,255,.1);--from:#1b2a52;--to:#0a1021;
 --sheet:#151d36;--selbg:#eef1fb;--selfg:#16203b;--accent:#9fb4ff;--accentfg:#0d1530;--on:rgba(255,196,92,.3);--onring:rgba(255,206,112,.62);--line:rgba(255,255,255,.1);--nav:rgba(255,255,255,.1);
 --bad:rgba(255,92,80,.34);--badfg:#ffe0dc;--warn:rgba(255,196,60,.26);--okbg:rgba(110,214,150,.22);--scrim:rgba(4,8,22,.62);--shadow:none;--r:32px}
:host([theme=perle]),:host([theme=perled]){--r:30px;--shadow:none}
:host([theme=perle]){--fg:#272c38;--fg2:rgba(39,44,56,.58);--a:#eaedf3;--b:rgba(255,255,255,.65);--from:#eceff5;--to:#e4e8f0;--sheet:#eceff5;--selbg:#272c38;--selfg:#fff;--accent:#d9775a;--accentfg:#fff;--on:rgba(217,119,90,.2);--onring:rgba(217,119,90,.5);--line:rgba(39,44,56,.09);--nav:#eaedf3;--bad:rgba(214,78,66,.2);--badfg:#8a2a22;--warn:rgba(228,160,50,.24);--okbg:rgba(100,160,120,.2);--scrim:rgba(30,36,50,.4);
 --ng:linear-gradient(145deg,#f2f4f9,#e6e9f0);--nmo:9px 9px 20px rgba(163,173,194,.55),-9px -9px 20px rgba(255,255,255,.95);--nms:5px 5px 11px rgba(163,173,194,.5),-5px -5px 11px rgba(255,255,255,.9);--nmi:inset 4px 4px 9px rgba(163,173,194,.55),inset -4px -4px 9px rgba(255,255,255,.9)}
:host([theme=perled]){color-scheme:dark;--fg:#e9ecf4;--fg2:rgba(233,236,244,.58);--a:#232833;--b:rgba(255,255,255,.07);--from:#1f232d;--to:#191c24;--sheet:#232833;--selbg:#e9ecf4;--selfg:#1f232d;--accent:#ec8b6d;--accentfg:#2a1308;--on:rgba(236,139,109,.22);--onring:rgba(236,139,109,.55);--line:rgba(255,255,255,.08);--nav:#232833;--bad:rgba(255,92,80,.3);--badfg:#ffe0dc;--warn:rgba(255,196,60,.22);--okbg:rgba(110,214,150,.2);--scrim:rgba(4,6,12,.62);
 --ng:linear-gradient(145deg,#282d39,#1f232d);--nmo:9px 9px 20px rgba(8,10,15,.6),-8px -8px 18px rgba(60,68,88,.28);--nms:5px 5px 11px rgba(8,10,15,.55),-4px -4px 10px rgba(60,68,88,.25);--nmi:inset 4px 4px 9px rgba(8,10,15,.6),inset -3px -3px 8px rgba(60,68,88,.25)}
:host([theme=night]) .app{background:radial-gradient(120% 55% at 78% 34%,rgba(92,122,200,.5),rgba(92,122,200,0) 64%),radial-gradient(90% 40% at 8% 70%,rgba(70,92,170,.28),rgba(70,92,170,0) 70%),linear-gradient(172deg,var(--zp-from,#15213f) 0%,var(--zp-to,#0a1021) 100%)}
:host([theme=night]) .hd2 .clk{background:transparent;box-shadow:none;padding:0;gap:18px}
:host([theme=night]) .hd2 .clk small{font-size:12px;letter-spacing:.1em;text-transform:uppercase;font-weight:500;white-space:nowrap}
:host([theme=night]) .hd2 .clk b{font-size:clamp(52px,15vw,84px);font-weight:300;letter-spacing:-.02em;line-height:1}
:host([theme=night]) .hd2 .clk .wxx b{font-size:clamp(24px,6vw,34px);font-weight:400}
:host([theme=night]) .hd2 .rb,:host([theme=night]) .hd2 .cp{background:rgba(120,140,210,.3);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
:host([theme=night]) .hd2 .rb.sel{background:var(--selbg);color:var(--selfg)}
:host([theme=night]) .pill{background:rgba(120,140,210,.26);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
:host([theme=night]) .pill.sel{background:#8e9ab9;color:#fff;box-shadow:none}
:host([theme=night]) .pill.warn{background:var(--warn)}:host([theme=night]) .pill.bad{background:var(--bad);color:var(--badfg)}:host([theme=night]) .pill.ok{background:var(--okbg)}
:host([theme=night]) .rm{background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.05));box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:var(--fg)}
:host([theme=night]) .rm.img{color:#fff}
:host([theme=night]) .rm .bt{background:rgba(255,255,255,.13);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
:host([theme=night]) .rm .bt ha-icon{color:#ffd68a}
:host([theme=night]) .rm .bt .go{background:rgba(255,255,255,.18);color:#fff}
:host([theme=night]) .rm .st.off{background:rgba(255,255,255,.2)}
:host([theme=night]) .kp.heat{--kc:rgba(255,150,90,.3);--kf:#ffa66e}:host([theme=night]) .kp.temp{--kc:rgba(130,200,120,.28);--kf:#a4d98f}:host([theme=night]) .kp.hum{--kc:rgba(110,180,240,.3);--kf:#82c8f6}:host([theme=night]) .kp.power{--kc:rgba(250,210,90,.3);--kf:#f6d468}:host([theme=night]) .kp.open{--kc:rgba(240,130,110,.3);--kf:#f59383}:host([theme=night]) .kp.persons{--kc:rgba(160,160,240,.3);--kf:#b4b4f6}:host([theme=night]) .kp.entity{--kc:rgba(190,180,150,.26);--kf:#d7c9a2}
:host([theme=night]) .kp,:host([theme=night]) .tl,:host([theme=night]) .qs,:host([theme=night]) .adv{background-image:linear-gradient(160deg,rgba(255,255,255,.1),rgba(255,255,255,.025))}
:host([theme=night]) .gt{background-image:linear-gradient(135deg,rgba(120,140,210,.4),rgba(255,255,255,.07));box-shadow:inset 0 0 0 1px rgba(255,255,255,.1)}
:host([theme=night]) .gt.img:before{background:rgba(10,16,33,.35)}
:host([theme=night]) .kp .t{overflow:hidden}:host([theme=night]) .kp .t b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:host([theme=night]) .kp .t strong{font-size:clamp(26px,5vw,36px)}
:host([theme=night]) .kp .go{background:rgba(255,255,255,.12);color:var(--fg)}
:host([theme=night]) .nav{margin:0 14px calc(10px + env(safe-area-inset-bottom));padding:7px;gap:4px;border-radius:99px;background:var(--nav);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),0 10px 30px rgba(3,8,24,.45);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px)}
:host([theme=night]) .nav button.sel{background:#fff;color:#16203b}
:host([theme=night]) .hs .ck{box-shadow:0 0 0 8px rgba(255,255,255,.1)}
:host([theme=night]) input,:host([theme=night]) select,:host([theme=night]) textarea{color:var(--fg)}
:host([theme=night]) .srch,:host([theme=night]) .lkin{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);color:var(--fg)}
:host([theme=night]) .row{border-color:rgba(255,255,255,.08)}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
.bl{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:var(--gap,10px);align-items:stretch}
.bl>.b{grid-column:span 12;min-width:0}.bl>.w3{grid-column:span 3}.bl>.w4{grid-column:span 4}.bl>.w6{grid-column:span 6}.bl>.w8{grid-column:span 8}
@media(max-width:900px){.bl>.w3,.bl>.w4,.bl>.w6{grid-column:span 6}.bl>.w8{grid-column:span 12}}
@media(max-width:600px){.bl>.b{grid-column:span 12}}
.hd2{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:4px 2px}
.hd2 .lg{width:60px;height:60px;display:grid;place-items:center;color:var(--accent);flex:none}.hd2 .lg ha-icon{--mdc-icon-size:54px}
.hd2 .tx{flex:1 1 180px;min-width:0}.hd2 h1{font-size:clamp(28px,6vw,42px)}.hd2 .sub{font-size:clamp(14px,2.6vw,18px);color:var(--fg2);margin-top:2px}
.hd2 .clk{display:flex;align-items:center;gap:14px;background:var(--a);border-radius:99px;padding:10px 22px;box-shadow:var(--shadow);cursor:default}
.hd2 .clk .dt{display:flex;flex-direction:column;align-items:flex-start}.hd2 .clk small{font-size:12.5px;color:var(--fg2)}.hd2 .clk b{font-size:clamp(24px,5vw,34px);font-weight:600;letter-spacing:-.01em;line-height:1.05}
.hd2 .clk .sp{width:1px;align-self:stretch;background:var(--line)}.hd2 .clk .wxx{display:flex;align-items:center;gap:8px;cursor:pointer}.hd2 .clk .wxx ha-icon{--mdc-icon-size:34px;color:#e0a63a}
.hd2 .clk .wxx div{display:flex;flex-direction:column}.hd2 .clk .wxx b{font-size:clamp(22px,4.6vw,30px)}
.hd2 .tb{display:flex;gap:8px;align-items:center;margin-left:auto}
.hd2 .rb{width:40px;height:40px;border-radius:50%;border:0;background:var(--a);color:inherit;display:grid;place-items:center;cursor:pointer;padding:0;box-shadow:var(--shadow)}.hd2 .rb.sel{background:var(--selbg);color:var(--selfg)}
.kps{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:var(--gap,10px)}
.kp{display:flex;align-items:center;gap:14px;background:var(--a);border-radius:var(--r,24px);padding:16px 16px 16px 14px;cursor:pointer;min-width:0}
.kp .ic{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;flex:none;background:radial-gradient(circle at 50% 40%,var(--kc,rgba(255,215,120,.6)),transparent 72%)}.kp .ic ha-icon{--mdc-icon-size:38px;color:var(--kf,#c98a2b)}
.kp .t{flex:1;min-width:0}.kp .t b{display:block;font-size:15px;font-weight:600}.kp .t strong{display:block;font-size:clamp(28px,5.4vw,38px);font-weight:600;letter-spacing:-.02em;line-height:1.1;white-space:nowrap}.kp .t strong small{font-size:.58em;font-weight:500;color:var(--fg2)}.kp .t span{font-size:13px;color:var(--fg2)}
.kp .go{width:38px;height:38px;border-radius:50%;background:var(--b);display:grid;place-items:center;flex:none;color:var(--accent)}.kp .go ha-icon{--mdc-icon-size:22px}
.kp.heat{--kc:rgba(240,150,80,.4);--kf:#d9742c}.kp.temp{--kc:rgba(120,170,100,.38);--kf:#4b6b3a}.kp.hum{--kc:rgba(110,170,210,.38);--kf:#2f78a8}.kp.power{--kc:rgba(240,200,80,.45);--kf:#b98a10}.kp.open{--kc:rgba(220,120,100,.35);--kf:#b24a3c}.kp.persons{--kc:rgba(150,150,200,.35);--kf:#5a5a9a}
.rms{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:var(--gap,10px)}
.rm{position:relative;border-radius:var(--r,24px);overflow:hidden;min-height:190px;cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(160deg,rgba(255,250,240,.9),rgba(222,206,176,.9));background-size:cover;background-position:center;color:var(--fg)}
.rm.img{color:#fff}.rm.img:before{content:"";position:absolute;top:0;right:0;bottom:0;left:0;background:linear-gradient(180deg,rgba(0,0,0,.28) 0%,rgba(0,0,0,0) 38%,rgba(0,0,0,.05) 62%,rgba(0,0,0,.35) 100%)}
.rm .tp{position:relative;display:flex;align-items:center;gap:8px;padding:12px 12px 0;font-weight:600;font-size:16px}.rm .tp ha-icon{--mdc-icon-size:28px}.rm .tp span.n{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rm .st{font-size:12px;font-weight:700;letter-spacing:.04em;padding:4px 10px;border-radius:99px;background:var(--accent);color:var(--accentfg);display:inline-flex;align-items:center;gap:6px;flex:none}.rm .st:after{content:"";width:7px;height:7px;border-radius:50%;background:#bff0a0}.rm .st.off{background:rgba(120,120,120,.7);color:#fff}.rm .st.off:after{background:#ddd}
.rm .bt{position:relative;display:flex;align-items:center;gap:14px;margin:0 10px 10px;padding:8px 8px 8px 14px;border-radius:99px;background:rgba(255,253,247,.82);color:var(--fg);font-size:14px;font-weight:600;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.rm .bt span{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}.rm .bt ha-icon{--mdc-icon-size:18px;color:#b98a30}.rm .bt .go{margin-left:auto;width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.9);display:grid;place-items:center;color:var(--fg)}
.tl{background:var(--a);border-radius:var(--r,24px);padding:16px;min-width:0;height:100%}
.tl .th{display:flex;align-items:center;gap:10px;font-size:18px;font-weight:600}.tl .th ha-icon{--mdc-icon-size:30px;color:var(--accent)}.tl .th .all{margin-left:auto;font-size:13px;font-weight:500;color:var(--fg2);cursor:pointer;display:inline-flex;align-items:center}
.tl .th .all ha-icon{--mdc-icon-size:18px;color:var(--fg2)}
.ev{display:flex;gap:10px;margin-top:12px;cursor:pointer}.ev i{width:10px;height:10px;border-radius:50%;background:var(--line);margin-top:5px;flex:none}.ev.today i{background:var(--accent)}
.ev b{display:block;font-size:13.5px;font-weight:600}.ev span{display:block;font-size:13px;color:var(--fg2)}.ev em{font-style:normal;margin-right:10px}.ev .tt{color:var(--fg)}
.ev.none{cursor:default;color:var(--fg2);font-size:13.5px}
.hs{display:flex;align-items:center;gap:14px;min-height:100px;position:relative;overflow:hidden}
.hs .th{position:absolute;top:14px;left:16px}.hs .ck{width:76px;height:76px;border-radius:50%;background:var(--accent);color:var(--accentfg);display:grid;place-items:center;flex:none;box-shadow:0 0 0 8px var(--b);margin-top:34px}.hs .ck ha-icon{--mdc-icon-size:44px}
.hs .ck.warn{background:#e0a63a;color:#fff}.hs .ck.bad{background:#d0524a;color:#fff}.hs .tx{margin-top:34px;min-width:0}.hs .tx b{display:block;font-size:clamp(17px,3.4vw,21px);font-weight:600}.hs .tx span{font-size:13px;color:var(--fg2)}
.gt{display:flex;align-items:center;justify-content:center;text-align:center;min-height:120px;border-radius:var(--r,24px);padding:18px;background:linear-gradient(135deg,rgba(176,200,140,.5),rgba(247,240,222,.7));background-size:cover;background-position:center;position:relative;overflow:hidden;height:100%}
.gt.img:before{content:"";position:absolute;top:0;right:0;bottom:0;left:0;background:rgba(255,253,247,.3)}
.gt .s{position:relative;font-family:"Segoe Script","Bradley Hand","Snell Roundhand","Brush Script MT","Apple Chancery","Comic Sans MS",cursive;font-size:clamp(24px,4.6vw,32px);line-height:1.25;color:var(--fg);transform:rotate(-4deg)}
.gt .s ha-icon{display:block;margin:6px auto 0;--mdc-icon-size:30px}
@media(max-width:600px){
 .hd2 .tb{order:2;margin-left:auto}.hd2 .clk{order:3;width:100%;justify-content:space-between}
 .kps{grid-template-columns:repeat(2,minmax(0,1fr))}.kp:last-child:nth-child(odd){grid-column:1/-1}.kp{padding:12px;gap:10px}.kp .ic{width:48px;height:48px}.kp .ic ha-icon{--mdc-icon-size:28px}.kp .go{display:none}
 .rms{grid-template-columns:repeat(2,minmax(0,1fr))}.rm{min-height:150px}.rm .tp{padding:10px 8px 0;font-size:14px;gap:6px}.rm .tp ha-icon{--mdc-icon-size:22px}.rm .bt{margin:0 6px 6px;padding:6px 6px 6px 10px;gap:8px;font-size:12.5px}.rm .bt .go{width:26px;height:26px}
}
.bl>.b{position:relative}
.b.ed{outline:1.5px dashed var(--fg2);outline-offset:4px;border-radius:var(--r,20px);min-height:48px;padding-top:14px}.b.ed.hid{opacity:.5}
.b .bn{position:absolute;top:-10px;left:14px;z-index:3;font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;background:var(--selbg);color:var(--selfg);border-radius:99px;padding:2px 9px;pointer-events:none}
.b>.tools{position:absolute;top:-13px;right:10px;display:flex;gap:4px;z-index:3}.b>.tools .mini{background:var(--selbg);color:var(--selfg)}
.mini.t{width:auto;min-width:26px;padding:0 9px;font-size:12px;font-weight:600}
.kp.entity{--kc:rgba(170,150,110,.32);--kf:#7a6a4a}
.lkc{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.lkc input[type=color]{width:46px;height:36px;border:0;padding:0;border-radius:10px;background:none;cursor:pointer}
.lkc .pill{padding:7px 12px;font-size:13px}.lkc .pill.sel{background:var(--selbg);color:var(--selfg)}
.lkb{display:flex;align-items:center;gap:6px}.lkb button{min-width:34px}

.app{height:100%;display:flex;flex-direction:column;background:linear-gradient(165deg,var(--zp-from,var(--from)) 0%,var(--zp-to,var(--to)) 100%)}
.body{flex:1;overflow:auto;padding:20px 18px 16px}
.top{display:flex;align-items:center;gap:12px}
.logo{width:48px;height:48px;border-radius:14px;background:var(--a);display:grid;place-items:center}
.ttl{font-size:18px;font-weight:600;flex:1}
[data-act]{cursor:pointer;-webkit-tap-highlight-color:transparent}[data-act=noop]{cursor:auto}
.pill.hid{opacity:.5}
.tools .mini.vsa,.b>.tools .mini.vsa{background:var(--accent);color:var(--accentfg)}
.pill{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:99px;background:var(--a);cursor:pointer;border:0;color:inherit;font:inherit;font-size:14px}
.pill.warn{background:var(--warn)}.pill.bad{background:var(--bad);color:var(--badfg)}.pill.ok{background:var(--okbg)}
.pill ha-icon{--mdc-icon-size:18px}
.vent{display:flex;gap:10px;align-items:center;margin:2px 0 6px;color:var(--fg2);font-size:13px;cursor:pointer}.vent b{display:block;font-size:14px;font-weight:600;color:var(--fg)}.vent ha-icon{--mdc-icon-size:22px;flex:none}.hs .tx .vent{margin:8px 0 0;font-size:12.5px;align-items:flex-start}.hs .tx .vent b{font-size:13.5px}.hs .tx .vent ha-icon{--mdc-icon-size:18px;margin-top:1px}.hs .tx .vent span{font-size:12px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.vent.warn ha-icon{color:#c98a2b}.vent.bad ha-icon{color:#c0504a}
.meta{margin:26px 0 6px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--fg2)}
h1{margin:0;font-size:clamp(26px,7.4vw,38px);line-height:1.1;font-weight:600;letter-spacing:-.02em}
.hello{display:flex;gap:14px;align-items:center;margin:14px 0 14px}.hello .sub{font-size:14px;color:var(--fg2);margin-top:4px}
.av{width:42px;height:42px;border-radius:50%;background:var(--b);display:grid;place-items:center;position:relative;font-weight:600;flex:none}
.av img{width:100%;height:100%;border-radius:50%;object-fit:cover}
.av i{position:absolute;right:-1px;bottom:-1px;width:12px;height:12px;border-radius:50%;background:#9a9a9a;border:2px solid var(--from)}
.hello .av{width:64px;height:64px;font-size:24px}.pp.home .av i{background:#4caf50}
.pp{position:relative;display:flex;align-items:center;gap:10px;background:var(--a);border-radius:99px;padding:5px 16px 5px 5px;cursor:pointer}
.pp b{display:block;font-size:14px;font-weight:600}.pp span{font-size:12px;color:var(--fg2)}
.en{background:var(--a);border-radius:var(--r,20px);padding:16px;cursor:pointer}
.en .hd{display:flex;align-items:center;gap:12px}.en .ib{width:44px;height:44px;border-radius:14px;background:var(--b);display:grid;place-items:center;flex:none}
.en .hd b{display:block;font-size:16px;font-weight:600}.en .hd span{font-size:12.5px;color:var(--fg2)}
.en .big{margin-left:auto;font-size:30px;font-weight:600;white-space:nowrap}
.en .rw{margin-top:12px}.en .rl{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14px}
.en .rl span:last-child{font-weight:600}.en .rl ha-icon{--mdc-icon-size:18px;margin-right:6px}
.bar{height:8px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:6px}.bar i{display:block;height:100%;border-radius:99px;background:var(--accent)}
.bar.g i{background:#8da3b8}.bar.b i{background:#82b06c}
.cl,.vc{background:var(--a);border-radius:var(--r,20px);padding:14px;display:flex;gap:10px;min-height:156px;position:relative;min-width:0}
.cl.heat{background:rgba(226,140,70,.2)}.cl.hid,.vc.hid{opacity:.45}
.clm,.vm{flex:1;min-width:0;display:flex;flex-direction:column;cursor:pointer}
.clt{display:flex;align-items:center;gap:6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--fg2);margin-bottom:auto}
.clt ha-icon{--mdc-icon-size:22px;color:var(--fg)}.clt em{font-style:normal;margin-left:auto}
.cv{font-size:34px;font-weight:600;letter-spacing:-.02em;margin-top:10px}.cn{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs{font-size:12px;color:var(--fg2);margin-top:2px}
.vs{position:relative;width:46px;flex:none;border-radius:23px;background:var(--line);touch-action:none;cursor:ns-resize;user-select:none}
.vf{position:absolute;left:0;right:0;bottom:0;border-radius:23px;background:var(--b)}
.vt{position:absolute;left:5px;width:36px;height:36px;border-radius:50%;background:#fff;color:#222;display:grid;place-items:center;box-shadow:0 1px 4px rgba(0,0,0,.25)}
.vt i{font-style:normal;font-size:11px;font-weight:600}
.vm ha-icon{--mdc-icon-size:26px;margin-bottom:auto}.vm b{font-size:15px;font-weight:600;display:block;margin-top:10px}.vm span{font-size:12.5px;color:var(--fg2)}
.vc.run{background:rgba(120,170,110,.25)}.vb{display:flex;flex-direction:column;gap:8px;justify-content:center}
.cl .tools{top:8px;right:68px}.cl .x{top:8px;left:8px}

.mw{position:relative;min-width:0}.mw.wide{grid-column:1/-1}.mw.hid{opacity:.45}
.mw .tools{position:absolute;top:8px;right:8px;display:flex;gap:4px;z-index:2}
.ap{background:var(--a);border-radius:var(--r,18px);padding:14px;display:flex;flex-direction:column;gap:10px;cursor:pointer;min-height:92px;min-width:0}
.ap.run{background:rgba(70,170,190,.22)}.ap .h{display:flex;gap:10px;align-items:center}.ap ha-icon{--mdc-icon-size:26px;flex:none}
.ap b{display:block;font-size:15px;font-weight:600}.ap span{font-size:12.5px;color:var(--fg2)}
.pl{background:var(--a);border-radius:var(--r,20px);padding:14px;min-height:140px;display:flex;flex-direction:column;position:relative;min-width:0}
.pl.on{background:var(--on);box-shadow:inset 0 0 0 1.5px var(--onring),var(--shadow)}.pl.on .plt ha-icon{color:var(--accentfg)}
.plt{display:flex;align-items:center;gap:6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--fg2);cursor:pointer}
.plt ha-icon{--mdc-icon-size:24px;color:var(--fg)}.plt em{font-style:normal;margin-left:auto}
.plv{font-size:30px;font-weight:600;margin-top:auto;cursor:pointer}.plv small{font-size:16px;font-weight:500;color:var(--fg2);margin-left:4px}
.pl .cn{margin-top:2px}.pl .cs{margin-top:8px;font-size:11px;letter-spacing:.1em;text-transform:uppercase}
.pkr{margin-top:12px}.pkr b{display:block;font-size:14px}.pkr span{font-size:12.5px;color:var(--fg2)}
.en img{width:100%;border-radius:12px;display:block;margin-top:12px;aspect-ratio:16/9;object-fit:cover}
.en .pills{margin:12px 0 0}
.sq{width:46px;height:46px;border-radius:14px;border:0;background:var(--b);color:inherit;display:grid;place-items:center;cursor:pointer;padding:0}
.note{display:flex;gap:10px;align-items:center;font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:var(--fg2);margin-bottom:14px;cursor:pointer}
.note ha-icon{--mdc-icon-size:20px;flex:none}.note.sv0{color:#e5484d}.note.sv1{color:#e8a13a}.sev{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:var(--fg2)}.sev.s0{background:#e5484d}.sev.s1{background:#e8a13a}
.pills{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px}
h3{margin:22px 0 10px;font-size:13px;font-weight:500;letter-spacing:.08em;text-transform:uppercase;color:var(--fg2);display:flex;justify-content:space-between;align-items:center}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--gap,10px)}
@media(min-width:760px){.grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
.card,.tile{background:var(--a);border-radius:var(--r,18px);padding:14px;display:flex;gap:12px;align-items:center;min-width:0;position:relative;cursor:pointer}
.card{flex-direction:column;align-items:flex-start;gap:8px;min-height:92px}
.card b,.tile b{display:block;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card span,.tile span{font-size:12.5px;color:var(--fg2)}
.card ha-icon{--mdc-icon-size:24px}
.card.add{border:1.5px dashed var(--fg2);background:transparent;justify-content:center;align-items:center;flex-direction:row;color:var(--fg2)}
.x,.mini{border:0;color:inherit;display:grid;place-items:center;cursor:pointer;padding:0}
.x{position:absolute;top:6px;left:6px;width:26px;height:26px;border-radius:50%;background:rgba(0,0,0,.35);color:#fff;z-index:2}
.mini{width:26px;height:26px;border-radius:50%;background:rgba(0,0,0,.1)}
.mini.tabm{position:relative}.mini.tabm.on{background:var(--accent);color:var(--accentfg)}.mini.tabm.off::after{content:"";position:absolute;left:18%;right:18%;top:calc(50% - 1px);height:2px;background:currentColor;transform:rotate(-45deg)}
.mini ha-icon{--mdc-icon-size:16px}
.pill .tools{display:inline-flex;gap:3px;margin-left:8px}.pill .tools .mini{width:22px;height:22px}
.hint{font-size:12.5px;color:var(--fg2);background:var(--a);border-radius:12px;padding:8px 12px;margin:0 0 10px}
.tile .tools,.cam .tools,.vc .tools,.cl .tools{position:absolute;top:6px;right:6px;display:flex;gap:4px;z-index:2}
.hid{opacity:.45}
.mini.po{position:absolute;top:6px;left:38px;z-index:2;background:rgba(40,30,20,.72);color:#fff;width:26px;height:26px}
.tools .mini{width:36px;height:36px;background:rgba(40,30,20,.72);color:#fff}.tools .mini ha-icon{--mdc-icon-size:20px}
.pill .tools .mini{width:26px;height:26px}.pill .tools .mini ha-icon{--mdc-icon-size:16px}
:host(.ed) .tile,:host(.ed) .card,:host(.ed) .pl,:host(.ed) .cam,:host(.ed) .pill,:host(.ed) .mw,:host(.ed) .vc,:host(.ed) .cl,:host(.ed) .ap{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;cursor:grab}
:host(.ed) .tile{padding-right:78px}:host(.ed) .plt em{margin-right:42px}
.dgo{z-index:50!important;box-shadow:0 12px 30px rgba(0,0,0,.35)!important;opacity:.92;transition:none!important;pointer-events:none}
.dgt{outline:3px solid var(--fg)!important;outline-offset:-3px}
.tile .ic{width:42px;height:42px;border-radius:50%;background:var(--a);display:grid;place-items:center;flex:none}
.tile .tx{min-width:0;flex:1}
.tile.on{background:var(--on);box-shadow:inset 0 0 0 1.5px var(--onring),var(--shadow)}.tile.bad{background:var(--bad);box-shadow:inset 0 0 0 1.5px rgba(205,65,50,.6)}.tile.bad .ic{background:rgba(205,65,50,.75);color:#fff}.tile.on .ic{background:var(--accent);color:var(--accentfg)}
.tile.sens .ic{background:transparent}
.cams.hc{grid-template-columns:repeat(12,minmax(0,1fr))}.cams.hc .cam{grid-column:span 6}.cams.hc:not(.cz) .cam:last-child:nth-child(odd){grid-column:1/-1}.cams.hc .cam[data-w="3"]{grid-column:span 3}.cams.hc .cam[data-w="4"]{grid-column:span 4}.cams.hc .cam[data-w="6"]{grid-column:span 6}.cams.hc .cam[data-w="8"]{grid-column:span 8}.cams.hc .cam[data-w="12"]{grid-column:1/-1}@media(max-width:560px){.cams.hc .cam[data-w="3"],.cams.hc .cam[data-w="4"]{grid-column:span 6}.cams.hc .cam[data-w="8"]{grid-column:1/-1}}.grid .cam{grid-column:span 2}
.cams{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}
.ptz{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:var(--a);border-radius:16px;padding:10px 14px;margin-bottom:10px}.ptz .ptzh{display:flex;align-items:center;gap:8px}.ptz .ptzn{opacity:.7;font-size:14px}.ptz .pills{margin:0;flex:1}
.ptz .pad{display:grid;grid-template-columns:repeat(3,44px);grid-template-rows:repeat(2,44px);gap:6px;margin-left:auto}.ptz .pb{border:0;border-radius:12px;background:var(--selbg);color:var(--selfg);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}.ptz .pb:active{filter:brightness(.85)}
.ptz .pb.UP{grid-column:2;grid-row:1}.ptz .pb.LEFT{grid-column:1;grid-row:2}.ptz .pb.DOWN{grid-column:2;grid-row:2}.ptz .pb.RIGHT{grid-column:3;grid-row:2}
.cam{border-radius:18px;overflow:hidden;background:rgba(0,0,0,.3);position:relative;aspect-ratio:16/9;cursor:pointer}
.cam img{width:100%;height:100%;object-fit:cover;display:block}.cam img.bad{visibility:hidden}.cam .cs{position:absolute;inset:0;pointer-events:none;background:#000}.cam .cs ha-camera-stream{display:block;width:100%;height:100%;object-fit:cover}.cam.old::after,.cam.nb::after{content:'Letztes Ereignis';position:absolute;left:10px;top:10px;padding:2px 9px;border-radius:99px;font-size:11px;font-weight:600;background:rgba(190,110,0,.9);color:#fff;pointer-events:none}.cam.nb::after{content:'Kein Bild verfügbar';left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(0,0,0,.55)}
.cam .lv{position:absolute;top:8px;left:8px;display:flex;align-items:center;gap:3px;min-width:30px;height:30px;padding:0 8px;box-sizing:border-box;justify-content:center;border-radius:99px;background:rgba(0,0,0,.5);color:#fff;font-size:12px;z-index:2;cursor:pointer}.cam .lv.on{background:#c0392b}.cam .lv ha-icon{--mdc-icon-size:18px}
.rblk{margin-bottom:6px}.rblk>.tools{display:none}.rblk>h3{margin:14px 0 8px}.rblk>h3>span:first-child{display:flex;align-items:center;gap:6px}.rblk>h3 ha-icon{--mdc-icon-size:18px}.rblk>h3 .cnt{opacity:.6;font-size:12px;letter-spacing:0}.rblk>.cams{margin-bottom:4px}:host(.ed) .rblk>h3{cursor:grab;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.cam span.n{position:absolute;left:10px;bottom:8px;font-size:13px;background:rgba(0,0,0,.5);color:#fff;padding:3px 9px;border-radius:99px}
.tabs{display:flex;gap:8px;overflow:auto;padding-bottom:8px;margin:0 -2px}
.tabs .pill{white-space:nowrap}.pill.sel{background:var(--selbg);color:var(--selfg)}
.rh{display:flex;justify-content:space-between;align-items:center;margin:10px 0 12px;gap:10px}
.rh h2{margin:0;font-size:30px;font-weight:600}.rh .inf{font-size:14px;color:var(--fg2);display:flex;gap:10px;align-items:center}
/* Raum-Banner (Räume-Seite): ohne inset und aspect-ratio, damit es auch auf älteren iPads läuft */
.hero{position:relative;overflow:hidden;border-radius:var(--r,24px);min-height:128px;margin:0 0 12px;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,.35);background-color:#d9cdb8;background-position:center;background-size:cover;background-repeat:no-repeat}
.hero .hnt,.hero .hgl,.hero .htr{position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;pointer-events:none}
.hero .htr{right:8px}
.hero .hhl{position:absolute;left:0;bottom:0;width:100%;height:38%;pointer-events:none}
.hero .hsu,.hero .hmo,.hero .hsr{position:absolute;border-radius:50%;pointer-events:none}
.hero .hsu{width:34px;height:34px;background:#fff4c7;box-shadow:0 0 26px 10px rgba(255,244,199,.55)}
.hero .hmo{width:26px;height:26px;background:#f3eed8;box-shadow:0 0 18px 4px rgba(243,238,216,.35)}
.hero .hsr{width:3px;height:3px;background:#fff;opacity:.85}
.hero .hnt{background:rgba(10,16,40,.52)}
.hero .hgl{background:radial-gradient(70% 110% at 18% 105%,rgba(255,196,110,.7),rgba(255,196,110,0) 70%)}
.hero .hst{position:relative;display:flex;align-items:center;gap:8px;font-size:14px;font-weight:500}
.hero .hst ha-icon{--mdc-icon-size:20px}
.hero .hfa{position:relative;display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.hero .hfa span{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:99px;background:rgba(20,24,40,.45);font-size:12px;text-shadow:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.hero .hfa ha-icon{--mdc-icon-size:14px}
.hero .tabs{position:relative;padding-bottom:0;margin:10px -2px 0}
.hero .tabs .pill{background:rgba(20,24,40,.45);color:#fff;text-shadow:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.hero .tabs .pill.sel{background:#fff;color:#222}
.empty{color:var(--fg2);font-size:14px;padding:10px 0}
.nav{display:flex;gap:8px;padding:10px 14px calc(12px + env(safe-area-inset-bottom));background:var(--nav)}
.nav button{flex:1;border:0;background:transparent;color:var(--fg2);display:flex;flex-direction:column;align-items:center;gap:2px;font:inherit;font-size:12px;padding:6px;border-radius:99px;cursor:pointer}
.nav button.sel{background:var(--b);color:var(--fg)}.nav ha-icon{--mdc-icon-size:22px}
.sbg{position:absolute;top:0;right:0;bottom:0;left:0;background:var(--scrim);display:flex;align-items:flex-end;justify-content:center;z-index:5}
.adv{background:var(--a);border-radius:20px;padding:16px}.adv .hd{display:flex;align-items:center;gap:12px}.adv .ib{width:44px;height:44px;border-radius:14px;background:var(--b);display:grid;place-items:center;flex:none}
.adv .hd b{display:block;font-size:16px;font-weight:600}.adv .hd span{font-size:12.5px;color:var(--fg2)}
.advg{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin-top:14px}
.advd{position:relative;aspect-ratio:1;border:0;border-radius:14px;color:#fff;font:inherit;font-size:18px;font-weight:700;cursor:pointer;display:grid;place-items:center;text-shadow:0 1px 3px rgba(0,0,0,.35);touch-action:manipulation}
.advd.lock{opacity:.4}.advd.today{outline:3px solid var(--selbg);outline-offset:2px}.advd ha-icon{position:absolute;right:3px;bottom:3px;--mdc-icon-size:15px;opacity:.95}
.advd.open{filter:saturate(.55);opacity:.85}
@container (max-width:300px){.advg{grid-template-columns:repeat(4,minmax(0,1fr))}}
.advm{position:relative;border-radius:18px;overflow:hidden;aspect-ratio:16/9;display:grid;place-items:center;color:#fff;margin-bottom:12px}
.advm>ha-icon{--mdc-icon-size:72px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.3))}.advm img,.advm video{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}
.advt{font-size:16px;margin:0 0 12px;line-height:1.4}
.sheet{width:100%;max-width:560px;max-height:82%;overflow:auto;background:var(--sheet);border-radius:24px 24px 0 0;padding:18px 18px 28px}
.sxw{position:sticky;top:-6px;height:0;z-index:3;display:flex;justify-content:flex-end;overflow:visible}.sx{width:44px;height:44px;margin:-8px -8px 0 0;border:0;border-radius:50%;background:var(--b);color:var(--fg);display:grid;place-items:center;cursor:pointer;box-shadow:var(--shadow);touch-action:manipulation}.sx ha-icon{--mdc-icon-size:24px}
.sheet h2{margin:0 52px 12px 0;font-size:20px}.sheet h4{margin:18px 0 8px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--fg2);font-weight:500}
.row{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
.row .t{flex:1;min-width:0}.row .t b{display:block;font-size:15px;font-weight:500}.row .t span{font-size:12.5px;color:var(--fg2)}
.row button{border:0;border-radius:99px;padding:7px 12px;background:var(--a);color:inherit;font:inherit;font-size:13px;cursor:pointer}
.row button.sel{background:var(--selbg);color:var(--selfg)}
.srch,.ccin,.embyaml,.lkin{width:100%;padding:12px 14px;border-radius:12px;border:0;background:var(--a);color:var(--fg);font:inherit;font-size:15px;margin-bottom:10px;outline:none}
.srch::placeholder,.ccin::placeholder,.embyaml::placeholder,.lkin::placeholder{color:var(--fg2)}
textarea.embyaml{resize:vertical;min-height:140px;font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre;overflow:auto}
.emb{display:block;min-width:0}.emb:empty{min-height:56px}.embe{padding:12px;border-radius:14px;background:var(--a);color:var(--fg2);font-size:13px}
:host(.ed) .emb>*{pointer-events:none}
.tile.sz-w,.pl.sz-w{grid-column:span 2}.tile.sz-f,.pl.sz-f{grid-column:1/-1}
.tile .tools .mini{width:30px;height:30px}.tile .tools .mini ha-icon{--mdc-icon-size:17px}
.mw{container-type:inline-size}.enw{height:100%}.enw>.en{height:100%;box-sizing:border-box}
.en .hd>div:nth-child(2){min-width:0}.en .hd b,.en .rl span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.en .rl span:first-child{min-width:0}
@container (max-width:270px){.en{padding:12px}.en .hd{flex-wrap:wrap;gap:8px}.en .ib{width:34px;height:34px}.en .hd>div:nth-child(2){flex:1;min-width:0}.en .hd b{font-size:14px}.en .hd span{font-size:11.5px}.en .big{margin-left:0;flex-basis:100%;font-size:26px}.en .rl{font-size:12.5px}.en .rl ha-icon{margin-right:4px}.en .rl span:first-child{white-space:normal}.en .rw{margin-top:10px}}
.en .rl span:last-child{white-space:nowrap;flex:none}
.mw.sz-w{grid-column:span 2}.mw.sz-f{grid-column:1/-1}
.mw>.card,.mw>.en,.mw>.qs{height:100%;box-sizing:border-box}
.dbp{position:fixed;top:0;right:0;bottom:0;left:0;z-index:50}
.dbb{position:absolute;top:0;right:0;bottom:0;left:0;background:var(--scrim);display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box}
.dbc{width:100%;max-width:720px;max-height:100%;overflow:auto;background:var(--sheet);color:var(--fg);border-radius:24px;padding:14px;box-sizing:border-box}
.dbh{display:flex;align-items:center;gap:12px;margin-bottom:10px}.dbh>div{flex:1;min-width:0}.dbh b{display:block;font-size:18px}.dbh span{font-size:12.5px;color:var(--fg2)}.dbh>ha-icon{--mdc-icon-size:28px;color:var(--accent)}
.dbv{position:relative;height:0;padding-top:56.25%;border-radius:16px;overflow:hidden;background:#000}.dbv img,.dbv ha-camera-stream{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;display:block}
.dbs{position:absolute;left:10px;bottom:10px;z-index:2;padding:3px 10px;border-radius:99px;font-size:11.5px;font-weight:600;background:rgba(0,0,0,.55);color:#fff;pointer-events:none}.dbs.live{background:rgba(200,40,40,.85)}.dbs.old{background:rgba(190,110,0,.9)}
.dbbar{height:4px;border-radius:2px;background:var(--line);margin:10px 0;overflow:hidden}.dbbar i{display:block;height:100%;background:var(--accent);animation:dbbar linear forwards}
@keyframes dbbar{from{width:100%}to{width:0}}
.dbf{display:flex;gap:8px;justify-content:flex-end}
.mw.qw{align-self:start}.mw.qw>.qs{height:auto}
[data-act]:focus{outline:none}[data-act]:focus-visible{outline:2px solid var(--accent,#c28a2c);outline-offset:2px}
.card.sz-w,.vc.sz-w,.cl.sz-w,.ap.sz-w{grid-column:span 2}.card.sz-f,.vc.sz-f,.cl.sz-f,.ap.sz-f{grid-column:1/-1}
.mw .tools{flex-wrap:wrap;justify-content:flex-end;max-width:100%}.mw .tools .mini{width:30px;height:30px}.mw .tools .mini ha-icon{--mdc-icon-size:17px}
.mini.sz{position:absolute;top:6px;left:70px;z-index:2;background:rgba(40,30,20,.72);color:#fff;width:26px;height:26px}
.grid.reg{margin:4px 0 12px}
.en.nopt{cursor:default}
.qs{background:var(--a);border-radius:var(--r,20px);padding:14px}
.qh{display:flex;gap:8px;align-items:center;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--fg2);margin-bottom:10px}.qh ha-icon{--mdc-icon-size:18px}
.qc{display:flex;flex-wrap:wrap;gap:8px}
.qa{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:99px;padding:10px 14px;background:var(--b);color:inherit;font:inherit;font-size:14px;cursor:pointer;box-shadow:var(--shadow);transition:background .2s}
.qa ha-icon{--mdc-icon-size:20px}.qa.ok{background:var(--accent);color:var(--accentfg)}
.qa.hl{background:var(--on);box-shadow:0 0 0 1.5px var(--onring),0 0 14px var(--onring);transition:box-shadow .3s,background .3s}
.qx.qhs{margin-right:-2px;background:rgba(0,0,0,.18)}.qx.qhs.set{background:var(--accent);color:var(--accentfg)}
.qa.add{background:transparent;box-shadow:none;border:1.5px dashed var(--fg2);color:var(--fg2)}
.qx{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:rgba(0,0,0,.25);color:#fff;margin-right:-6px}.qx ha-icon{--mdc-icon-size:14px}
.br{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line);cursor:pointer;margin-top:4px}
.br .t{flex:1;min-width:0}.br .t b{display:block;font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.br .t span{font-size:12px;color:var(--fg2)}
.br em{font-style:normal;font-size:14px;font-weight:600}.br>ha-icon{--mdc-icon-size:22px;flex:none}
.spk{display:block;width:100%;color:var(--fg);overflow:visible}.spk.a{color:var(--accent)}
.spi{width:64px;display:inline-block}
.card.on,.card.cu.on{background:var(--on);box-shadow:inset 0 0 0 1.5px var(--onring),var(--shadow)}.card.on>ha-icon{color:var(--accentfg)}
.card.cu.sp{gap:6px;width:100%;box-sizing:border-box}.card.cu .spt{display:flex;gap:12px;align-items:center;width:100%}
.card.cu .spl{font-size:12px;color:var(--fg2)}
.en .rw .spk{margin-top:6px}
.pool{--ok:#3d8b40;--wn:#b4731a;--bd:#c0392b;--bl:#23729e;background:var(--a);border-radius:20px;padding:16px;min-width:0}
:host([theme=dark]) .pool{--ok:#8fd18f;--wn:#ffcf66;--bd:#ff9a90;--bl:#8ccdf2}
.pool b{font-weight:600}
.pool .s-ok{color:var(--ok)}.pool .s-wn{color:var(--wn)}.pool .s-bd{color:var(--bd)}.pool .s-bl{color:var(--bl)}
.pool-hd{display:flex;align-items:center;gap:12px}
.pool-hd .ib{width:44px;height:44px;border-radius:14px;background:var(--b);display:grid;place-items:center;flex:none}
.pool-hd .tt{flex:1;min-width:0}.pool-hd .tt b{display:block;font-size:16px}.pool-hd .tt span{display:block;font-size:12.5px;color:var(--fg2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pool-hd .big{font-size:30px;font-weight:600;white-space:nowrap;cursor:pointer}
.pool-err{display:flex;gap:10px;align-items:flex-start;margin-top:12px;padding:10px 12px;border-radius:14px;background:var(--bad);color:var(--badfg);font-size:13px;line-height:1.4}
.pool-err ha-icon{--mdc-icon-size:22px;flex:none}
.pool-strip{display:grid;grid-template-columns:1fr 1fr 1.1fr;gap:8px;margin-top:12px}
.pool-seg{border-radius:14px;padding:10px 12px;background:var(--b);min-width:0;display:flex;flex-direction:column;gap:3px}
.pool-seg.ok{background:var(--okbg)}.pool-seg.wn{background:var(--warn)}.pool-seg.bd{background:var(--bad)}.pool-seg.bl{background:rgba(60,150,210,.2)}
.pool-seg small{font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--fg2)}
.pool-seg b{font-size:14.5px;line-height:1.25}.pool-seg i{font-style:normal;font-size:12px;color:var(--fg2);line-height:1.3}
.pool-seg.ok b{color:var(--ok)}.pool-seg.wn b{color:var(--wn)}.pool-seg.bd b{color:var(--badfg)}.pool-seg.bl b{color:var(--bl)}
.pool-seg .pool-ab{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;flex-wrap:wrap}
.pool-tag{font-size:10.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;border-radius:99px;padding:3px 8px;background:var(--a)}
.pool-btn{border:0;border-radius:99px;padding:8px 14px;background:var(--selbg);color:var(--selfg);font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
.pool-btn:disabled{opacity:.55;cursor:default}
.pool-btn.alt{background:var(--b);color:var(--fg)}.pool-btn.sel{background:var(--accent);color:var(--accentfg)}
.pool-vals{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:12px}
.pool-v{background:var(--b);border-radius:14px;padding:10px 8px;text-align:center;min-width:0;cursor:pointer}
.pool-v small{display:block;font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--fg2)}
.pool-v b{display:block;font-size:19px;margin-top:2px;white-space:nowrap}.pool-v em{display:block;font-style:normal;font-size:11px;color:var(--fg2);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pool-rr{display:flex;gap:12px;margin-top:14px}.pool-rr>ha-icon{--mdc-icon-size:26px;flex:none;margin-top:1px}
.pool-rc{flex:1;min-width:0;font-size:14px;line-height:1.45}
.pool-hist{font-size:12px;color:var(--fg2);font-style:italic;margin-top:2px}
.pool-note{margin-top:6px;padding:8px 10px;border-radius:12px;background:var(--b);font-size:13px;line-height:1.4}
.pool-sp{font-size:12px;color:var(--fg2)}
.pool-in{display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin-top:8px}
.pool-in label{display:flex;flex-direction:column;gap:3px;flex:1 1 90px;min-width:80px;font-size:11px;font-weight:600;color:var(--fg2)}
.pool-in>input{flex:1 1 90px;width:auto!important}
.pool input[type=number]{width:100%;min-width:0;height:38px;border-radius:12px;border:0;background:var(--b);color:var(--fg);font:inherit;font-size:15px;padding:0 10px;outline:none}
.pool input::placeholder{color:var(--fg2)}.pool input:disabled{opacity:.5}
.pool-ok{height:38px;border:0;border-radius:12px;padding:0 16px;background:var(--selbg);color:var(--selfg);font:inherit;font-size:14px;font-weight:600;cursor:pointer;flex:none}
.pool-ok:disabled{opacity:.45;cursor:default}
.pool-lnk{display:inline-block;margin-top:6px;font-size:12.5px;color:var(--fg2);cursor:pointer;text-decoration:underline}
.pool-bk{margin-top:6px;padding:8px 10px;border-radius:12px;background:var(--b);font-size:12.5px}
.pool-bk div{display:flex;justify-content:space-between;gap:10px;padding:2px 0}.pool-bk div.sum{border-top:1px solid var(--line);margin-top:4px;padding-top:6px;font-weight:600}
.pool-sec{background:var(--b);border-radius:16px;margin-top:10px;overflow:hidden}
.pool-sh{display:flex;align-items:center;gap:8px;padding:12px 12px;cursor:pointer;min-width:0}
.pool-sh>ha-icon{--mdc-icon-size:22px;flex:none}.pool-sh b{font-size:14px;white-space:nowrap}
.pool-ss{flex:1;min-width:0;text-align:right;font-size:12px;color:var(--fg2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pool-sh .pool-ch{color:var(--fg2)}
.pool-sb{padding:2px 12px 14px;font-size:13.5px}
.pool-tb{display:flex;flex-direction:column}
.pool-tr{display:grid;grid-template-columns:minmax(80px,1fr) minmax(70px,.9fr) minmax(70px,.9fr) minmax(100px,1.2fr);gap:10px;padding:8px 0;border-bottom:1px solid var(--line);align-items:center}
.pool-tr:last-child{border-bottom:0}.pool-tr.th{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--fg2);padding-top:4px}
.pool-tr .r{text-align:right;color:var(--fg2);font-size:12.5px}.pool-tr small{display:block;font-size:11px;color:var(--fg2);font-weight:400}
.pool-tr.hs{grid-template-columns:minmax(60px,.8fr) minmax(90px,1.4fr) minmax(70px,.8fr) minmax(80px,.9fr)}
.pool-wx{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.pool-wc{background:var(--a);border-radius:14px;padding:10px}.pool-wc .d{font-size:12px;color:var(--fg2)}
.pool-wc .t{display:flex;justify-content:space-between;align-items:center;margin-top:2px}.pool-wc .t ha-icon{--mdc-icon-size:26px}
.pool-wc .m{display:flex;justify-content:space-between;font-size:12.5px;margin-top:4px;gap:8px}.pool-wc .m span{color:var(--fg2)}
.pool-kv{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid var(--line);font-size:13px}
.pool-kv:last-child{border-bottom:0}.pool-kv span{color:var(--fg2)}.pool-kv b{text-align:right;min-width:0}
.pool-2c{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.pool-card2{background:var(--a);border-radius:14px;padding:10px 12px}.pool-card2 h5{margin:0 0 6px;font-size:14px;display:flex;justify-content:space-between;gap:8px}
.pool-ctrl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}
.pool-cb{border:0;border-radius:14px;padding:12px 6px;background:var(--a);color:inherit;font:inherit;font-size:13px;display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer}
.pool-cb ha-icon{--mdc-icon-size:24px}.pool-cb.on{background:var(--accent);color:var(--accentfg)}.pool-cb:disabled{opacity:.45;cursor:default}
.pool-tmp{display:flex;align-items:center;justify-content:center;gap:16px;margin-top:12px}.pool-tmp div{text-align:center}.pool-tmp small{display:block;font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--fg2)}.pool-tmp b{font-size:24px}
.pool-adj{display:flex;align-items:center;gap:12px;margin-top:12px}.pool-adj span{flex:1;text-align:center;font-size:12.5px;color:var(--fg2)}
.pool-adj button{width:44px;height:40px;border:0;border-radius:12px;background:var(--selbg);color:var(--selfg);font:inherit;font-size:22px;line-height:1;cursor:pointer}.pool-adj button:disabled{opacity:.45;cursor:default}
.pool-eta{margin-top:12px;padding:10px 12px;border-radius:12px;background:var(--a);text-align:center}.pool-eta small{display:block;font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--fg2)}.pool-eta b{display:block;font-size:17px;margin-top:2px}.pool-eta i{display:block;font-style:normal;font-size:12px;color:var(--fg2);margin-top:1px}
.pool-chips{display:flex;gap:8px;flex-wrap:wrap}.pool-chip{background:var(--a);border-radius:12px;padding:7px 10px;font-size:12.5px;display:flex;flex-direction:column}.pool-chip small{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--fg2)}
.pool-modes{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.pool-ft{margin-top:12px;font-size:11.5px;color:var(--fg2);line-height:1.5}
.pool-lz{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;border-radius:99px;padding:3px 9px;background:var(--a);flex:none}
.pool-lz i{width:8px;height:8px;border-radius:50%;background:var(--bd);display:block}.pool-lz.on i{background:var(--ok)}
.prn-cam{margin-top:12px;border-radius:14px;overflow:hidden;background:var(--b);cursor:pointer}.prn-cam img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}
.prn-bar{margin-top:12px}.prn-t{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:6px;font-size:12.5px;color:var(--fg2)}
.prn-ch{margin-top:12px}.prn-ch .pool-chip{cursor:pointer;flex:1 1 90px}.prn-ch .pool-chip b{display:flex;align-items:center;gap:4px;font-size:15px}.prn-ch .pool-chip b i{font-style:normal;font-size:12px;color:var(--fg2)}.prn-ch ha-icon{--mdc-icon-size:16px;width:16px;height:16px}
.prn-act{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}.prn-act .pool-btn{flex:1 1 90px;display:flex;align-items:center;justify-content:center;gap:6px}.prn-act ha-icon{--mdc-icon-size:18px;width:18px;height:18px}
.pool-btn.prn-pa{background:#ffad45;color:#2b1a00}.pool-btn.prn-re{background:#3f9d56;color:#fff}.pool-btn.prn-st{background:#e5484d;color:#fff}.pool-btn.cf{outline:2px solid var(--fg);outline-offset:1px}
.prn-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}
.prn-box{display:flex;align-items:center;gap:10px;background:var(--b);border-radius:14px;padding:9px 10px;min-width:0;cursor:pointer}
.prn-box .i{width:34px;height:34px;border-radius:10px;background:var(--a);display:grid;place-items:center;flex:none}
.prn-box small,.prn-c small{display:block;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--fg2)}
.prn-box b{font-size:17px;white-space:nowrap}.prn-box b i,.prn-c b i{font-style:normal;font-size:11px;color:var(--fg2);margin-left:2px}
.prn-4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:8px}
.prn-c{background:var(--b);border-radius:14px;padding:9px 4px;display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}
.prn-c ha-icon{--mdc-icon-size:18px;width:18px;height:18px}.prn-c b{font-size:16px;white-space:nowrap;cursor:pointer}
.prn-c .sp{display:flex;align-items:center;gap:6px;margin-top:4px}.prn-c .sp button{width:30px;height:30px;border-radius:99px;border:0;background:var(--a);color:var(--fg);font:inherit;font-size:17px;line-height:1;cursor:pointer}
.prn-job{margin-top:6px;font-size:12.5px;color:var(--fg2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.prn-sp{margin-top:12px}.prn-sp small,.prn-sec>small{display:block;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--fg2);margin-bottom:6px}.prn-sp>div{display:flex;gap:6px;flex-wrap:wrap}.prn-sp .pool-btn{flex:1 1 70px}
.prn-sec{margin-top:14px;display:flex;flex-direction:column;gap:10px}.prn-sec>small{margin-bottom:0}.prn-sec .prn-act,.prn-sec .prn-ch,.prn-sec .prn-4{margin-top:0}
.prn-dry{display:flex;align-items:center;gap:10px;background:var(--b);border-radius:14px;padding:10px 12px}.prn-dry b{display:block}.prn-dry span{font-size:12.5px;color:var(--fg2)}
.prn-d2{grid-template-columns:repeat(2,minmax(0,1fr))}.prn-sw .pool-btn{flex:1 1 150px}
.prn-jog{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.prn-jog .pool-btn{padding:12px 14px;font-size:15px}
.prn-pv{margin-top:12px;border-radius:14px;overflow:hidden;cursor:pointer}.prn-pv img{display:block;width:100%;max-height:280px;object-fit:contain;background:var(--b)}
@container (max-width:520px){
  .pool{padding:12px}
  .pool-strip{grid-template-columns:1fr}
  .pool-vals{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pool-2c{grid-template-columns:1fr}
  .pool-tr{grid-template-columns:1fr 1fr;row-gap:2px}.pool-tr.th{display:none}.pool-tr .r{text-align:left}
  .pool-tr.hs{grid-template-columns:1fr 1fr}
  .pool-hd .big{font-size:26px}
  .prn-4{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pool-ss{display:none}
}
.dvc{background:var(--a);border-radius:var(--r,20px);padding:14px;display:flex;flex-direction:column;gap:12px;min-width:0;position:relative}
.dvc.run{background:rgba(120,170,110,.25)}
.dvh{display:flex;align-items:center;gap:12px;cursor:pointer;min-width:0}.dvh .ib{width:42px;height:42px;border-radius:14px;background:var(--line);display:grid;place-items:center;flex:none}
.dvh .tt{min-width:0;flex:1;display:flex;flex-direction:column}.dvh .tt b{font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dvh .tt span{font-size:12.5px;color:var(--fg2)}
.dvh .big{font-size:30px;font-weight:600;letter-spacing:-.02em;flex:none}
.dvb{display:flex;gap:8px;flex-wrap:wrap}.dvb .sq{width:44px;height:44px}
.dvf{display:flex;gap:6px;flex-wrap:wrap}.dvf.axt{align-items:center;gap:8px;background:var(--line);border-radius:14px;padding:8px 12px;cursor:pointer}.axt b{font-size:18px;font-variant-numeric:tabular-nums}.axt span{color:var(--fg2);font-size:12px}
.dvs{display:grid;grid-template-columns:repeat(auto-fit,minmax(88px,1fr));gap:8px}
.dvs>div{background:var(--line);border-radius:14px;padding:8px 10px;min-width:0;cursor:pointer}.dvs small{display:block;font-size:11px;color:var(--fg2)}.dvs b{font-size:15px;font-weight:600}
.dvm{display:flex;flex-direction:column;gap:8px}.dvm>div{display:grid;grid-template-columns:1fr auto;gap:2px 10px;font-size:13px;cursor:pointer}.dvm span{color:var(--fg2)}
.dve{display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--line);padding-top:12px}
.dve .dh{display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer}.dve .dh b{display:block;font-size:14px;font-weight:600}.dve .dh span{font-size:12px;color:var(--fg2)}
.dve .big{font-size:26px;font-weight:600;white-space:nowrap}
.dve .rw{cursor:pointer;min-width:0}.dve .rl{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13.5px}
.dve .rl span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dve .rl span:last-child{font-weight:600;white-space:nowrap;flex:none}.dve .rl ha-icon{--mdc-icon-size:18px;margin-right:6px}
.dve .spk{margin-top:6px}
.dvm i{grid-column:1/-1;height:5px;border-radius:3px;background:var(--line);overflow:hidden}.dvm i u{display:block;height:100%;background:var(--b)}.dvm i.lo u{background:#c9694f}
.rcr{display:flex;flex-direction:column;gap:6px;font-size:12.5px;color:var(--fg2);line-height:1.35}.rcr b{color:var(--fg);font-weight:600}
.dverr{display:flex;gap:8px;align-items:center;background:rgba(200,80,60,.16);border-radius:12px;padding:8px 10px;font-size:13px}.dverr ha-icon{--mdc-icon-size:20px;flex:none}
.bb{height:5px;border-radius:3px;background:var(--line);overflow:hidden;margin-top:5px}.bb u{display:block;height:100%;background:#7fa56a}.bb.wn u{background:#d9a441}.bb.lo u{background:#c9694f}
.br em.lo,.br>ha-icon.lo{color:#c9694f}.br em.wn,.br>ha-icon.wn{color:#b8862b}
.px{display:grid;grid-template-columns:auto minmax(0,1fr) 74px 74px;gap:4px 10px;align-items:center;padding:9px 0;border-top:1px solid var(--line);cursor:pointer;margin-top:4px}
.px>ha-icon{--mdc-icon-size:22px}.px .t{min-width:0}.px .t b{display:block;font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.px .t span{font-size:12px;color:var(--fg2)}
.px>span{font-size:12.5px;text-align:right;white-space:nowrap}.px.off>ha-icon,.px.off .st{color:#c9694f}.px.na{opacity:.55}.px .st{grid-column:span 2;font-weight:600}
.dvc.pxoff{opacity:.85}
.mg .mgu{font-size:14px;font-weight:500}.mg .mge{font-size:13px;color:var(--fg2);padding:4px 2px}.mgz{font-size:12px;color:var(--fg2)}
.mgr{background:var(--line);border-radius:16px;padding:10px 12px;display:flex;flex-direction:column;gap:7px;min-width:0}
.mgt{display:flex;align-items:center;gap:8px;min-width:0}.mgt b{flex:1;min-width:0;font-size:14.5px;font-weight:600;overflow-wrap:anywhere}.mgt a{color:inherit;text-decoration:none}.mgf{--mdc-icon-size:18px;color:#d98a2b;flex:none}
.mgs{flex:none;border-radius:99px;padding:2px 9px;font-size:12.5px;font-weight:600;background:var(--a)}.mgs.ok{background:var(--okbg)}.mgs.mid{background:var(--warn)}.mgs.lo{background:var(--bad);color:var(--badfg)}
.mgl{display:flex;flex-direction:column;gap:3px;font-size:13px}.mgl small{font-size:11px;color:var(--fg2)}.mgl>span{display:flex;flex-wrap:wrap;gap:4px}.mgl .mgb{color:var(--fg2)}
.mgc{font-style:normal;background:var(--a);border-radius:99px;padding:2px 9px;font-size:12.5px}.mgc.ex{color:#c9694f;font-weight:700}.mgc.wn{color:#c27a1f;font-weight:700}.mgc.mi{background:var(--warn)}
.mga{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.mga .pill{padding:6px 12px;font-size:13px}.mga .pill ha-icon{--mdc-icon-size:16px}.mga .pill[disabled]{opacity:.45;cursor:default}
.mgd{font:inherit;font-size:13px;color:inherit;background:var(--a);border:0;border-radius:99px;padding:5px 10px;min-width:0;max-width:100%}
.mgk{display:flex;gap:6px;align-items:center;font-size:12.5px;background:var(--okbg);border-radius:10px;padding:6px 9px}.mgk.bad{background:var(--bad);color:var(--badfg)}.mgk ha-icon{--mdc-icon-size:16px;flex:none}
.mgn{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;color:var(--fg2)}.mgn .pill{padding:6px 12px;font-size:13px}.mgn .pill[disabled]{opacity:.45;cursor:default}
.mgp{display:flex;flex-direction:column;gap:2px}.mgp>small{font-size:11px;color:var(--fg2);margin-bottom:2px}.mgp>div{display:grid;grid-template-columns:96px minmax(0,1fr) auto;gap:8px;align-items:baseline;padding:6px 0;border-top:1px solid var(--line);font-size:13px}.mgp>div.mge{display:block}
.mgp span em{display:block;font-style:normal;font-size:11px;color:var(--fg2)}.mgp b{font-weight:500;overflow-wrap:anywhere}.mgp i{font-style:normal;font-size:11.5px;color:var(--fg2)}
.mgq{display:flex;align-items:center;gap:8px;background:var(--line);border-radius:99px;padding:0 12px}.mgq ha-icon{--mdc-icon-size:18px;flex:none}.mgq input{flex:1;min-width:0;border:0;background:transparent;color:inherit;font:inherit;font-size:14px;padding:9px 0;outline:0}
.mgg{display:flex;flex-direction:column}.mgh{display:flex;align-items:center;gap:6px;padding:8px 2px;border-top:1px solid var(--line);cursor:pointer}.mgh ha-icon{--mdc-icon-size:20px;flex:none}.mgh b{flex:1;min-width:0;font-size:14px;font-weight:600}.mgh span{font-size:12.5px;color:var(--fg2)}
.mgi{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:5px 6px 5px 26px;font-size:13px}.mgi>div{min-width:0}.mgi b{font-weight:500;overflow-wrap:anywhere}.mgi small{display:block;font-size:11px;color:var(--fg2)}.mgi>span{flex:none;color:var(--fg2);white-space:nowrap}
.mgi em,.dvs b.ex,.dvs b.wn{font-style:normal;font-size:11px;font-weight:600;margin-left:6px}.mgi em.ex,.dvs b.ex{color:#c9694f}.mgi em.wn,.dvs b.wn{color:#c27a1f}.dvs b.ex,.dvs b.wn{margin:0;font-size:15px}
.dvm.mgv>div{cursor:pointer}.dvm.mgv b{display:flex;align-items:center;gap:6px;min-width:0;font-weight:500}.dvm.mgv b ha-icon{--mdc-icon-size:18px;flex:none}.dvm i.mid u{background:#d9a441}
.ofr{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:4px 18px;align-items:start}.ofr .ofc{display:flex;flex-direction:column;min-width:0}.ofr .ofs{display:flex;align-items:center;gap:6px;padding:8px 2px 4px;border-top:1px solid var(--line);font-size:13px;font-weight:600}.ofr .ofs span{margin-left:auto;font-size:12px;font-weight:400;color:var(--fg2)}
.ofi{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:5px 2px;font-size:13px}.ofi>div{min-width:0}.ofi b{font-weight:500;overflow-wrap:anywhere}.ofi small{display:block;font-size:11px;color:var(--fg2)}.ofi>span{flex:none;text-align:right;white-space:nowrap;font-weight:600}.ofi>span s{display:block;font-size:11px;font-weight:400;color:var(--fg2)}
.ofi em{font-style:normal;font-size:11px;font-weight:600;margin-left:6px;border-radius:99px;padding:1px 7px;background:var(--okbg)}.ofi.lst b{font-weight:700}
.mgx{grid-column:1/-1;display:flex;flex-direction:column;gap:2px;font-size:12px;color:var(--fg2);padding-top:2px}
.wc .wch{display:flex;align-items:center;gap:12px;background:var(--line);border-radius:18px;padding:12px 14px;box-shadow:inset 4px 0 0 var(--wc);min-width:0;cursor:pointer}
.wc .wci{position:relative;width:46px;height:46px;border-radius:14px;display:grid;place-items:center;flex:none;color:var(--fg);overflow:hidden}
.wc .wci::before{content:'';position:absolute;top:0;left:0;right:0;bottom:0;background:var(--wc);opacity:.35}
.wc .wci ha-icon{position:relative}
.wc .wch .tt{flex:1;min-width:0;display:flex;flex-direction:column}
.wc .wch small{font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--fg);opacity:.75}
.wc .wch .tt b{font-size:20px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wc .wch .tt span{font-size:13px;color:var(--fg);opacity:.8}
.bfs .dvh .ib{background:rgba(120,170,110,.28)}
.bfs.t1 .dvh .ib{background:rgba(220,160,50,.4)}.bfs.t2 .dvh .ib{background:rgba(214,120,60,.45)}.bfs.t3 .dvh .ib{background:rgba(214,96,88,.5)}
.bfs .dvh .tt small{font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;opacity:.75}
.bfs .dvh .big small{font-size:12px;font-weight:600;opacity:.7;margin-left:3px}
.bfs .bfl{display:flex;flex-direction:column;gap:2px}
.bfs .bfr{display:flex;align-items:center;gap:8px;background:var(--line);border-radius:12px;padding:7px 10px;font-size:13.5px}
.bfs .bfn{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bfs .bfr small{flex:none;opacity:.7}.bfs .bfr b{flex:none;min-width:48px;text-align:right}
.bfs .bfd{flex:none;width:9px;height:9px;border-radius:50%;background:#7fae6e}.bfs .bfd.t1{background:#dca032}.bfs .bfd.t2{background:#d6783c}.bfs .bfd.t3{background:#d66058}
.bfs .bff{font-size:11.5px;opacity:.65;line-height:1.35}
.dvc.slg{padding:0;background:none;border:0;box-shadow:none}
.elf .elfe{font-size:26px;line-height:1}
.elf .dvh .ib{background:rgba(196,58,58,.22)}
.elf .dvh .tt small{font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;opacity:.75}
.elf .dvh .big small{font-size:12px;font-weight:600;opacity:.7;margin-left:3px}
.elf .elq{background:var(--line);border-radius:16px;padding:10px 12px;font-size:14px;line-height:1.35;font-style:italic}
.elf .els{background:var(--line);border-radius:16px;padding:10px 12px;font-size:13.5px;line-height:1.4;cursor:pointer}
.elf .els b{display:flex;align-items:center;gap:8px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.8}
.elf .els ha-icon{--mdc-icon-size:18px}
.elf .els p{margin:8px 0 0}
.elf .elt{display:flex;gap:10px;align-items:flex-start;background:rgba(120,170,110,.22);border-radius:16px;padding:10px 12px;font-size:13.5px;line-height:1.35}
.elf .elt ha-icon{--mdc-icon-size:20px;flex:none;color:#d9a62e}
.elf .elt b{display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;opacity:.75;margin-bottom:2px}
.wcp{flex:none;border-radius:999px;padding:6px 14px;font-size:13px;font-weight:700;background:rgba(128,128,128,.22);color:var(--fg);white-space:nowrap}
.wcp.t0{background:rgba(214,96,88,.4)}.wcp.t1{background:rgba(220,160,50,.4)}
.wcg{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:8px}
.wct{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;background:var(--line);border-radius:16px;padding:12px 8px;box-shadow:inset 3px 0 0 var(--wc);min-width:0;cursor:pointer}
.wct .wci{width:38px;height:38px;border-radius:12px;margin-bottom:2px}
.wct b{font-size:14px;font-weight:600;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wct .wcs{font-size:11.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--fg);border-radius:999px;padding:3px 10px;background:rgba(128,128,128,.2)}
.wct .wcs.in{background:none;opacity:.8}.wct .wcs.out{background:rgba(120,150,200,.35)}.wct .wcs.todo{background:rgba(220,160,50,.45)}
.wct small{font-size:12px;color:var(--fg);opacity:.75}
.sdc{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;flex-wrap:wrap}.sdc>div{display:flex;align-items:center;gap:6px}.sdc b{min-width:64px;text-align:center}.sdc .pill{display:inline-flex;align-items:center;gap:4px}.sdc .pill ha-icon{--mdc-icon-size:16px}
.dvt{display:inline-flex;align-items:center;gap:4px}.dvt ha-icon{--mdc-icon-size:18px}
.sdm small{display:block;font-size:11px;color:var(--fg2);margin-bottom:4px}.sdh{display:flex;align-items:flex-end;gap:3px;height:36px}.sdh i{flex:1;min-width:0;background:var(--b);border-radius:2px 2px 0 0;opacity:.85}
.kx .dvm b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.kxc>.kxr{display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:default}.kxr>div{display:flex;align-items:center;gap:6px}.kxr b{min-width:56px;text-align:center}
.kxs{display:flex;gap:10px;flex-wrap:wrap}.kxs>div{display:flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer;min-width:44px}.kxs i{width:26px;height:26px;border-radius:50%;border:2px solid var(--line);box-sizing:border-box;background:var(--line)}.kxs .on i{border-color:var(--b);box-shadow:0 0 0 2px var(--b)}.kxs small{font-size:11px;color:var(--fg2)}
@media (max-width:480px){.px{grid-template-columns:auto minmax(0,1fr) 62px 62px;gap:4px 6px}.px>span{font-size:12px}}
.ps{padding:10px 0 2px;border-top:1px solid var(--line);margin-top:10px;cursor:pointer}.ps:first-of-type{margin-top:12px}
.ps .pt{display:flex;align-items:center;gap:10px;min-width:0}.ps .pt>ha-icon{--mdc-icon-size:22px;flex:none}.ps .pt .t{min-width:0;flex:1}
.ps .pt b{display:block;font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ps .pt span{display:block;font-size:12px;color:var(--fg2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ps .pt em{font-style:normal;font-size:13px;font-weight:600;white-space:nowrap}
.pz{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:10px}
.pz>div{background:var(--line);border-radius:14px;padding:8px 6px;text-align:center;min-width:0;cursor:pointer}.pz small{display:block;font-size:11px;color:var(--fg2)}.pz b{font-size:17px;font-weight:600}
.pz>div.wn b{color:#b8862b}.pz>div.lo b{color:#c9694f}.pz>div.na{opacity:.5}
@media (max-width:480px){.pz{gap:6px}.pz>div{border-radius:12px;padding:7px 4px}.pz b{font-size:16px}}
.fpg{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:12px}
.fpp{display:flex;gap:10px;background:var(--a);border-radius:14px;padding:10px 12px;min-width:0}
.fpa{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:700;background:var(--cb);border:2px solid var(--c)}
.fpl{min-width:0;flex:1}.fpl>b{display:block;font-size:14px;font-weight:600;margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fpe{display:flex;gap:8px;font-size:13px;line-height:1.45;min-width:0}.fpe i{font-style:normal;font-weight:600;flex:none;min-width:40px;font-variant-numeric:tabular-nums}
.fpe span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fpe.now i{color:var(--c)}.fpe.now span{font-weight:600}.fpe.tm{color:var(--fg2)}
.fpn{font-size:12.5px;color:var(--fg2);line-height:1.45}
.fpun{display:flex;align-items:center;gap:8px;margin-top:10px;padding:8px 12px;border-radius:12px;background:var(--warn);font-size:13px}.fpun ha-icon{--mdc-icon-size:18px}
.fpnav{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px}.fpnav .pill{padding:8px 12px}.fpsp{flex:1}
.fpt{font-weight:600;color:var(--fg)}
.fps{margin-top:14px}.fph{display:flex;align-items:center;gap:10px;margin-bottom:4px}.fph b{font-size:15px;font-weight:600}.fph span{margin-left:auto;font-size:12.5px;color:var(--fg2)}
.fpr{display:flex;gap:12px;padding:8px 0;border-bottom:1px solid var(--line)}.fpr time{flex:none;width:100px;white-space:nowrap;font-size:13px;font-weight:600;font-variant-numeric:tabular-nums}
.fpr div{min-width:0;flex:1}.fpr b{display:block;font-size:14px;font-weight:500}.fpr div span{display:block;font-size:12.5px;color:var(--fg2)}
.fps .fpr{border-left:3px solid var(--c);padding-left:10px}.fpr.now{background:var(--cb);border-radius:10px}.fpr.past{opacity:.55}
.fpd{display:flex;gap:12px;margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}.fpd.today .fpdh{background:var(--selbg);color:var(--selfg)}
.fpdh{flex:none;width:48px;height:56px;border:0;border-radius:14px;background:var(--a);color:inherit;font:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer}
.fpdh b{font-size:12px;font-weight:500;text-transform:uppercase}.fpdh span{font-size:17px;font-weight:600}
.fpdl{flex:1;min-width:0}.fpdl .fpr:first-child{padding-top:0}.fpdl .fpr:last-child{border-bottom:0}.fpdl .fpr time{width:64px}
.fpr b .fpdots{display:inline-flex;gap:3px;margin-right:6px;vertical-align:middle;font-size:inherit;color:inherit}.fpdot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--c)}
.fpu{padding:8px 0;border-bottom:1px solid var(--line)}.fpu b{display:block;font-size:14px;font-weight:500}.fpu>span{font-size:12.5px;color:var(--fg2)}
.fpbt{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.fpbt .pill{padding:6px 12px;font-size:13px;background:var(--cb)}.fpbt .pill .fpdot{margin-right:2px}
@media (max-width:480px){.fpr time{width:92px;font-size:12.5px}.fpdl .fpr time{width:60px}.fpp{padding:9px 10px;gap:8px}}
/* Thema Perle: weich gewölbte Flächen (Licht oben links, Schatten unten rechts) */
:host([theme=perle]) .kp,:host([theme=perled]) .kp,:host([theme=perle]) .tl,:host([theme=perled]) .tl,:host([theme=perle]) .qs,:host([theme=perled]) .qs,:host([theme=perle]) .adv,:host([theme=perled]) .adv,:host([theme=perle]) .card,:host([theme=perled]) .card,:host([theme=perle]) .en,:host([theme=perled]) .en,:host([theme=perle]) .cl,:host([theme=perled]) .cl,:host([theme=perle]) .vc,:host([theme=perled]) .vc,:host([theme=perle]) .pool,:host([theme=perled]) .pool,:host([theme=perle]) .ap,:host([theme=perled]) .ap,:host([theme=perle]) .dvc,:host([theme=perled]) .dvc,:host([theme=perle]) .tile:not(.on):not(.bad),:host([theme=perled]) .tile:not(.on):not(.bad),:host([theme=perle]) .pl:not(.on),:host([theme=perled]) .pl:not(.on){background-image:var(--ng);box-shadow:var(--nmo)}
:host([theme=perle]) .rm,:host([theme=perled]) .rm,:host([theme=perle]) .gt,:host([theme=perled]) .gt,:host([theme=perle]) .tile.on,:host([theme=perled]) .tile.on{box-shadow:var(--nmo)}
:host([theme=perle]) .pill:not(.sel):not(.warn):not(.bad):not(.ok),:host([theme=perled]) .pill:not(.sel):not(.warn):not(.bad):not(.ok),:host([theme=perle]) .hd2 .clk,:host([theme=perled]) .hd2 .clk,:host([theme=perle]) .hd2 .rb:not(.sel),:host([theme=perled]) .hd2 .rb:not(.sel),:host([theme=perle]) .hd2 .cp,:host([theme=perled]) .hd2 .cp,:host([theme=perle]) .kp .go,:host([theme=perled]) .kp .go{background-image:var(--ng);box-shadow:var(--nms)}
:host([theme=perle]) .pill.sel,:host([theme=perled]) .pill.sel,:host([theme=perle]) .hd2 .rb.sel,:host([theme=perled]) .hd2 .rb.sel{background:var(--a);color:var(--accent);box-shadow:var(--nmi)}
:host([theme=perle]) .nav,:host([theme=perled]) .nav{margin:0 14px calc(10px + env(safe-area-inset-bottom));padding:7px;gap:4px;border-radius:99px;background:var(--a);box-shadow:var(--nmo)}
:host([theme=perle]) .nav button.sel,:host([theme=perled]) .nav button.sel{background:transparent;color:var(--accent);box-shadow:var(--nmi)}
:host([theme=perle]) .srch,:host([theme=perled]) .srch,:host([theme=perle]) .lkin,:host([theme=perled]) .lkin,:host([theme=perle]) input[type=text],:host([theme=perled]) input[type=text],:host([theme=perle]) textarea,:host([theme=perled]) textarea{background:var(--a);border:0;box-shadow:var(--nmi);color:var(--fg)}
:host([theme=perle]) .hd2 .clk b,:host([theme=perled]) .hd2 .clk b{font-weight:500}
:host([theme=perle]) .gt:not(.img),:host([theme=perled]) .gt:not(.img){background-color:var(--a);background-image:linear-gradient(145deg,var(--on),var(--a) 78%)}
/* Kugel mit Bahnen: Ellipsen stehen fest, nur der innere Kreis dreht sich (transform), die Punkte wandern so auf der Bahn */
.hs.orb.rings .oz{margin:44px 20px 18px}
.hs.orb .orr{position:absolute;top:-30px;right:-30px;bottom:-30px;left:-30px;pointer-events:none}
.hs.orb .rw{position:absolute;top:0;right:0;bottom:0;left:0}
.hs.orb .w1{transform:rotate(-22deg) scaleY(.58)}.hs.orb .w2{transform:rotate(28deg) scale(.88,.64)}.hs.orb .w3{transform:rotate(-68deg) scale(.76,.5)}
.hs.orb .rs{position:absolute;top:0;right:0;bottom:0;left:0;border-radius:50%;animation:orbSpin 34s linear infinite;animation-delay:var(--r1d,0s)}
.hs.orb .w2 .rs{animation-duration:48s;animation-direction:reverse;animation-delay:var(--r2d,0s)}.hs.orb .w3 .rs{animation-duration:62s;animation-delay:var(--r3d,0s)}
.hs.orb .rs:before{content:"";position:absolute;top:0;right:0;bottom:0;left:0;border-radius:50%;border:1px solid var(--o2);opacity:.4}
.hs.orb .w2 .rs:before{border-style:dashed;opacity:.32}
.hs.orb .rs:after{content:"";position:absolute;top:-3px;left:50%;width:6px;height:6px;margin-left:-3px;border-radius:50%;background:var(--o3);box-shadow:0 0 7px var(--o2)}
@keyframes orbSpin{to{transform:rotate(360deg)}}
:host([data-ia=off]) .hs.orb .rs{animation:none}
@media (prefers-reduced-motion:reduce){.hs.orb .rs{animation:none}}
@media (max-width:480px){.hs.orb.rings .oz{margin:40px 18px 16px}.hs.orb .orr{top:-24px;right:-24px;bottom:-24px;left:-24px}}
/* Hausstatus als Stimmungs-Kugel: nur transform und opacity werden animiert (schonend für Wandtablets) */
.hs.orb{min-height:124px}
.hs.orb .oz{position:relative;width:92px;height:92px;flex:none;margin-top:30px}
.hs.orb .oh{position:absolute;top:-14px;right:-14px;bottom:-14px;left:-14px;border-radius:50%;background:radial-gradient(closest-side,var(--o2),rgba(255,255,255,0) 72%);opacity:.5;animation:orbHalo var(--ot,6s) ease-in-out infinite;animation-delay:var(--od,0s)}
.hs.orb .ob{position:absolute;top:0;right:0;bottom:0;left:0;border-radius:50%;display:grid;place-items:center;color:#fff;background:radial-gradient(ellipse at 32% 22%,rgba(255,255,255,.95),rgba(255,255,255,0) 34%),radial-gradient(ellipse at 70% 80%,var(--o2),rgba(255,255,255,0) 44%),radial-gradient(circle at 35% 28%,var(--o1),var(--o2) 54%,var(--o3) 96%);box-shadow:inset -7px -9px 16px rgba(50,40,30,.22),inset 4px 6px 10px rgba(255,255,255,.55),0 0 0 1px rgba(255,255,255,.5);animation:orbFloat var(--ot,6s) ease-in-out infinite;animation-delay:var(--od,0s)}
.hs.orb .ob ha-icon{--mdc-icon-size:34px;filter:drop-shadow(0 1px 3px rgba(0,0,0,.35))}
.hs.orb .oc{position:absolute;left:14%;right:14%;bottom:-12px;height:12px;border-radius:50%;background:radial-gradient(closest-side,rgba(40,30,20,.3),rgba(40,30,20,0));animation:orbShadow var(--ot,6s) ease-in-out infinite;animation-delay:var(--od,0s)}
.hs.orb.warn .ob{box-shadow:inset -7px -9px 16px rgba(50,40,30,.22),inset 4px 6px 10px rgba(255,255,255,.5),0 0 0 3px rgba(232,166,58,.5)}
.hs.orb.bad .ob{box-shadow:inset -7px -9px 16px rgba(50,40,30,.22),inset 4px 6px 10px rgba(255,255,255,.5),0 0 0 3px rgba(217,83,74,.6)}
.hs.orb.bad .oh{opacity:.8;animation-duration:1.4s}
@keyframes orbFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes orbHalo{0%,100%{opacity:.38;transform:scale(.95)}50%{opacity:.75;transform:scale(1.07)}}
@keyframes orbShadow{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.82);opacity:.6}}
@media (max-width:480px){.hs.orb .oz{width:76px;height:76px}.hs.orb .ob ha-icon{--mdc-icon-size:28px}}
:host([data-ia=off]) .hs.orb .oh,:host([data-ia=off]) .hs.orb .ob,:host([data-ia=off]) .hs.orb .oc{animation:none}
@media (prefers-reduced-motion:reduce){.hs.orb .oh,.hs.orb .ob,.hs.orb .oc{animation:none}}
/* Ruhemodus (Einstellung dieses Geräts): alle Animationen stehen, bis jemand das Display berührt */
.bdw{position:absolute;left:8px;right:8px;bottom:70px;height:92px;z-index:4;pointer-events:none}
.bdt{position:absolute;left:0;bottom:0;right:84px;height:100%;pointer-events:none}.bdt.fix{right:0;display:flex;justify-content:center}
.bdf{position:relative;width:84px;height:100%;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent}
.bdf img{position:absolute;left:50%;bottom:0;height:88%;width:auto;max-width:none;transform:translateX(-50%);-webkit-user-select:none;user-select:none}
.bdf img.p.schirm{height:90%}.bdf img.p.schlaeft{height:86%}
.bdt.walk{animation:bud-x 40s linear infinite;animation-delay:var(--bd)}
.bdt.walk img{animation:40s linear infinite;animation-delay:var(--bd);opacity:0}
.bdt.walk img.r{animation-name:bud-r}.bdt.walk img.l{animation-name:bud-l;transform:translateX(-50%) scaleX(-1)}.bdt.walk img.w{animation-name:bud-w}.bdt.walk img.s{animation-name:bud-s}
.bdt.walk .bdf{animation:bud-hop .6s ease-in-out infinite}
.bdt.ueberrascht .bdf,.bdt.jubelt .bdf{animation:bud-hop .6s ease-in-out infinite}.bdt.schlaeft .bdf{animation:bud-hop 4s ease-in-out infinite}
.bdt.walk.out img.p{animation:none;opacity:1}
.bdw.zz{opacity:.75}
.bdb{position:absolute;left:50%;bottom:96%;transform:translateX(-50%);white-space:nowrap;background:var(--sheet);color:var(--fg);border-radius:14px;padding:7px 12px;font-size:13px;box-shadow:0 4px 14px rgba(0,0,0,.3)}
@keyframes bud-x{0%{transform:translateX(0)}30%,50%{transform:translateX(100%)}80%,100%{transform:translateX(0)}}
@keyframes bud-r{0%,29.9%{opacity:1}30%,100%{opacity:0}}
@keyframes bud-l{0%,49.9%{opacity:0}50%,79.9%{opacity:1}80%,100%{opacity:0}}
@keyframes bud-w{0%,29.9%{opacity:0}30%,36.9%{opacity:1}37%,79.9%{opacity:0}80%,86.9%{opacity:1}87%,100%{opacity:0}}
@keyframes bud-s{0%,36.9%{opacity:0}37%,49.9%{opacity:1}50%,86.9%{opacity:0}87%,100%{opacity:1}}
@keyframes bud-hop{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
.bds{position:relative;height:150px;margin-top:10px;border-radius:16px;overflow:hidden;background:linear-gradient(#5fb4ee,#cfeaff)}
.bds.grey{background:linear-gradient(#7d8c9b,#c3ccd4)}.bds.rain{background:linear-gradient(#475669,#8695a5)}.bds.night{background:linear-gradient(#0c1330,#2b3a66)}
.bds .bdg{position:absolute;left:-10%;right:-10%;bottom:-38px;height:70px;border-radius:50% 50% 0 0;background:linear-gradient(#6fbf4b,#3f8a34)}
.bds.night .bdg{background:linear-gradient(#2f5b3c,#1b3626)}
.bds .bdt{top:18px;bottom:12px;height:auto;left:8px;right:92px}.bds .bdt.fix{right:8px}
.bds .bdr,.bds .bdn{position:absolute;left:0;right:0;top:-40px;bottom:0;pointer-events:none}
.bds .bdr{background-image:radial-gradient(1px 7px at 50% 50%,rgba(225,240,255,.9) 90%,rgba(225,240,255,0));background-size:23px 40px;animation:bud-rain .5s linear infinite}
.bds .bdn{background-image:radial-gradient(circle,#fff 2px,rgba(255,255,255,0) 3px);background-size:29px 40px;animation:bud-rain 3s linear infinite}
@keyframes bud-rain{from{transform:translateY(0)}to{transform:translateY(40px)}}
@media (prefers-reduced-motion:reduce){.bdt,.bdt *,.bds i{animation:none!important}.bdt.walk img.s{opacity:1}}
:host([data-still]) *{animation-play-state:paused!important}
/* Menü seitlich (Einstellung dieses Geräts), nur auf breiten Bildschirmen */
@media (min-width:700px){
:host([data-nav=side]) .app{flex-direction:row-reverse}
:host([data-nav=side]) .nav{flex-direction:column;justify-content:center;gap:6px;width:88px;flex:none;margin:10px 0 10px 10px;padding:12px 8px;overflow:auto;border-radius:28px}
:host([data-nav=side]) .nav button{flex:0 0 auto;padding:10px 4px}
}
/* Tablet-Ansicht (Einstellung dieses Geräts, z. B. Fire HD 8): zwei Spalten ohne Scrollen, kompakte Kopfzeile und Kacheln */
:host([data-tab]) .body{padding:10px 14px 8px}
:host([data-tab]) .hero{min-height:84px;padding:8px 12px;margin-bottom:8px}
:host([data-tab]) .bl.tab{grid-template-columns:minmax(0,7fr) minmax(0,5fr)}
:host([data-tab]) .tc{display:flex;flex-direction:column;gap:var(--gap,10px);min-width:0}
:host([data-tab]) .tc>.b{min-width:0}
:host([data-tab]) .bl.tab>.tu{grid-column:1/-1}
/* Die Startseite füllt genau die Bildschirmhöhe: Kameras und Grußkachel geben nach, statt unten abgeschnitten zu werden */
:host([data-tab]) .body{display:flex;flex-direction:column}
:host([data-tab]) .body>*{flex-shrink:0}
:host([data-tab]) .bl.tab{flex:1 1 auto;min-height:0;align-items:stretch}
:host([data-tab]) .tc{min-height:0}
:host([data-tab]) .tc>.b{flex:none}
:host([data-tab]) .tc>.b.fx{flex:1 1 0;min-height:64px;display:flex;flex-direction:column}
:host([data-tab]) .b.fx>h3{flex:none}
:host([data-tab]) .b.fx .cams.hc{flex:1 1 0;min-height:0;grid-auto-rows:minmax(0,1fr)}
:host([data-tab]) .b.fx .cam{aspect-ratio:auto;height:100%}
:host([data-tab]) .b.fx>.gt{flex:1 1 auto;min-height:0;padding:8px}
:host([data-tab]) .gt .s{font-size:24px}
/* Abfallkarte im Tablet: eine Zeile für die nächste Abholung, darunter nur Tonnen mit Handlungsbedarf */
:host([data-tab]) .dvc.wc{padding:8px;gap:6px}
:host([data-tab]) .wc .wch{padding:6px 10px;gap:10px;border-radius:14px}
:host([data-tab]) .wc .wci{width:34px;height:34px;border-radius:11px}
:host([data-tab]) .wc .wch small{font-size:10px}
:host([data-tab]) .wc .wch .tt b{font-size:17px}
:host([data-tab]) .wc .wch .tt span{font-size:12px}
:host([data-tab]) .wcp{padding:4px 12px;font-size:12.5px}
:host([data-tab]) .wcg{grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px}
:host([data-tab]) .wct{flex-direction:row;justify-content:flex-start;text-align:left;gap:8px;padding:5px 10px;border-radius:12px}
:host([data-tab]) .wct .wci{width:26px;height:26px;margin:0}
:host([data-tab]) .wct small{display:none}
:host([data-tab]) .tc .grid.reg{margin:0;grid-template-columns:minmax(0,1fr)}
:host([data-tab]) .tc .grid.reg>.mw{grid-column:1/-1}
:host([data-tab]) .hd2{gap:6px 12px;padding:0}
:host([data-tab]) .hd2 .lg{display:none}
:host([data-tab]) .hd2 .tx{flex:1 1 110px}
:host([data-tab]) .hd2 h1{font-size:28px;line-height:1.1}
:host([data-tab]) .hd2 .sub{font-size:13px;margin-top:1px}
:host([data-tab]) .hd2 .clk{padding:6px 16px;gap:10px}
:host([data-tab]) .hd2 .clk b{font-size:26px}
:host([data-tab]) .hd2 .clk small{font-size:11.5px}
:host([data-tab]) .hd2 .clk .wxx b{font-size:22px}
:host([data-tab]) .hd2 .clk .wxx ha-icon{--mdc-icon-size:28px}
:host([data-tab]) .hd2 .tb{margin-left:0}
:host([data-tab]) .hd2 .rb{width:34px;height:34px}
:host([data-tab]) .pills{gap:6px;margin:0}
:host([data-tab]) .pill{padding:6px 11px;font-size:13px;gap:5px}
:host([data-tab]) .pill ha-icon{--mdc-icon-size:17px}
:host([data-tab]) h3{margin:2px 0 6px}
:host([data-tab]) .cams.hc .cam{grid-column:span 6!important;border-radius:14px}
:host([data-tab]) .cams.hc .cam:only-child{grid-column:1/-1!important}
:host([data-tab]) .kps{grid-template-columns:repeat(2,minmax(0,1fr))}
:host([data-tab]) .kp:last-child:nth-child(odd){grid-column:1/-1}
:host([data-tab]) .kp{padding:12px 10px 12px 8px;gap:8px}
:host([data-tab]) .kp .ic{width:46px;height:46px}
:host([data-tab]) .kp .ic ha-icon{--mdc-icon-size:28px}
:host([data-tab]) .kp .go{display:none}
:host([data-tab]) .kp .t b{font-size:13.5px}
:host([data-tab]) .kp .t strong{font-size:30px}
:host([data-tab]) .kp .t span{font-size:12px}
:host([data-tab]) .tl{padding:12px}
:host([data-tab]) .hs{min-height:0;gap:12px}
:host([data-tab]) .hs.orb{min-height:0}
:host([data-tab]) .hs .th{top:10px;left:12px;font-size:15px}
:host([data-tab]) .hs .th ha-icon{--mdc-icon-size:22px}
:host([data-tab]) .hs .tx{margin-top:26px}
:host([data-tab]) .hs .tx b{font-size:19px}
:host([data-tab]) .hs .tx .vent{margin-top:6px}
:host([data-tab]) .hs .tx .vent b{font-size:13px;line-height:1.25}
:host([data-tab]) .hs .tx .vent span{-webkit-line-clamp:1}
:host([data-tab]) .hs.orb .oz{width:68px;height:68px;margin-top:26px}
:host([data-tab]) .hs.orb.rings .oz{margin:36px 16px 12px}
:host([data-tab]) .hs.orb .ob ha-icon{--mdc-icon-size:26px}
:host([data-tab]) .hs.orb .orr{top:-22px;right:-22px;bottom:-22px;left:-22px}
:host([theme=studio]){color-scheme:dark;--fg:#f2f4f7;--fg2:rgba(228,233,242,.56);--a:#23262c;--b:rgba(255,255,255,.08);--glass:#23262c;--glass-line:rgba(255,255,255,.06);--from:#15171b;--to:#0e0f12;--sheet:#1d2025;--selbg:#f2f4f7;--selfg:#15171b;--accent:#3fd0b0;--accentfg:#06241d;--on:rgba(63,208,176,.22);--onring:rgba(63,208,176,.55);--line:rgba(255,255,255,.08);--nav:#1a1c21;--bad:rgba(255,92,80,.32);--badfg:#ffe0dc;--warn:rgba(255,196,60,.24);--okbg:rgba(80,200,140,.2);--scrim:rgba(0,0,0,.62);--shadow:none;--r:22px}
/* Theme Studio: dunkle, ruhige Kacheln mit großen dünnen Werten, Seitenleiste am Tablet, flache Leiste unten am Handy. Optik angelehnt an das Dashboard von ruudmens (MIT). Kein Raumbild, nur Verläufe und Symbole, damit es auf schwachen Tablets flüssig bleibt */
:host([theme=studio]) .app{background:radial-gradient(80% 46% at 10% 0%,rgba(50,150,135,.26),rgba(50,150,135,0) 66%),linear-gradient(180deg,var(--zp-from,#15171b) 0%,var(--zp-to,#0e0f12) 100%)}
:host([theme=studio]) .kp,:host([theme=studio]) .tl,:host([theme=studio]) .qs,:host([theme=studio]) .adv,:host([theme=studio]) .rm:not(.img){background-image:linear-gradient(160deg,rgba(255,255,255,.055),rgba(255,255,255,.01));box-shadow:inset 0 0 0 1px rgba(255,255,255,.055)}
:host([theme=studio]) .rm:not(.img){background-color:#23262c;color:var(--fg)}
:host([theme=studio]) .gt:not(.img){background-image:linear-gradient(135deg,rgba(63,208,176,.26),rgba(255,255,255,.03));box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}
:host([theme=studio]) .kp{position:relative;flex-direction:column;align-items:stretch;gap:10px;padding:14px 16px;min-height:112px}
:host([theme=studio]) .kp .ic{width:38px;height:38px;border-radius:12px;background:var(--kc,rgba(255,255,255,.08))}
:host([theme=studio]) .kp .ic ha-icon{--mdc-icon-size:22px}
:host([theme=studio]) .kp .t{display:flex;flex-direction:column;overflow:hidden}
:host([theme=studio]) .kp .t b{order:0;font-size:13px;font-weight:500;color:var(--fg2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:host([theme=studio]) .kp .t strong{order:1;font-size:clamp(30px,6vw,42px);font-weight:300;letter-spacing:-.03em;margin:2px 0}
:host([theme=studio]) .kp .t span{order:2;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:host([theme=studio]) .kp .go{position:absolute;top:12px;right:12px;width:28px;height:28px;background:rgba(255,255,255,.08);color:var(--fg2)}
:host([theme=studio]) .kp .go ha-icon{--mdc-icon-size:18px}
:host([theme=studio]) .kp.heat{--kc:rgba(255,150,90,.22);--kf:#ffa66e}:host([theme=studio]) .kp.temp{--kc:rgba(130,200,120,.2);--kf:#a4d98f}:host([theme=studio]) .kp.hum{--kc:rgba(110,180,240,.22);--kf:#82c8f6}:host([theme=studio]) .kp.power{--kc:rgba(250,210,90,.22);--kf:#f6d468}:host([theme=studio]) .kp.open{--kc:rgba(240,130,110,.22);--kf:#f59383}:host([theme=studio]) .kp.persons{--kc:rgba(160,160,240,.22);--kf:#b4b4f6}:host([theme=studio]) .kp.entity{--kc:rgba(190,180,150,.2);--kf:#d7c9a2}
:host([theme=studio]) .hd2 .clk{background:transparent;box-shadow:none;padding:0;gap:18px}
:host([theme=studio]) .hd2 .clk small{font-size:12px;letter-spacing:.1em;text-transform:uppercase;font-weight:500;white-space:nowrap}
:host([theme=studio]) .hd2 .clk b{font-size:clamp(52px,15vw,84px);font-weight:200;letter-spacing:-.03em;line-height:1}
:host([theme=studio]) .hd2 .clk .wxx b{font-size:clamp(24px,6vw,34px);font-weight:300}
:host([theme=studio]) .hd2 .rb,:host([theme=studio]) .hd2 .cp{background:rgba(255,255,255,.08);box-shadow:none}
:host([theme=studio]) .hd2 .rb.sel{background:var(--accent);color:var(--accentfg)}
:host([theme=studio]) .pill{background:rgba(255,255,255,.07);box-shadow:none}
:host([theme=studio]) .pill.sel{background:var(--accent);color:var(--accentfg)}
:host([theme=studio]) .pill.warn{background:var(--warn)}:host([theme=studio]) .pill.bad{background:var(--bad);color:var(--badfg)}:host([theme=studio]) .pill.ok{background:var(--okbg)}
:host([theme=studio]) .rm .bt{background:rgba(255,255,255,.08);color:#fff;box-shadow:none}
:host([theme=studio]) .rm .bt ha-icon{color:var(--accent)}
:host([theme=studio]) .rm .bt .go{background:rgba(255,255,255,.14);color:#fff}
:host([theme=studio]) .hero{box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}
:host([theme=studio]) .hero:not(.pic){background-image:linear-gradient(135deg,#2a4a47,#1a2226)!important}
:host([theme=studio]) .hero:not(.pic) .hhl path{fill:#10181a}
:host([theme=studio]) .nav{padding:8px 14px calc(8px + env(safe-area-inset-bottom));gap:4px;background:var(--nav);border-top:1px solid rgba(255,255,255,.06)}
:host([theme=studio]) .nav button{border-radius:14px}
:host([theme=studio]) .nav button.sel{background:transparent;color:var(--accent)}
:host([theme=studio]) .srch,:host([theme=studio]) .lkin{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);color:var(--fg)}
:host([theme=studio]) input,:host([theme=studio]) select,:host([theme=studio]) textarea{color:var(--fg)}
:host([theme=studio]) .row{border-color:rgba(255,255,255,.08)}
:host([theme=studio][data-tab]) .app{flex-direction:row}
:host([theme=studio][data-tab]) .body{flex:1 1 auto;min-width:0}
:host([theme=studio][data-tab]) .nav{order:-1;flex:none;border-radius:0;margin:0;box-shadow:none;flex-direction:column;justify-content:flex-start;width:68px;padding:14px 8px;gap:8px;border-top:0;border-right:1px solid rgba(255,255,255,.06);background:rgba(255,255,255,.025)}
:host([theme=studio][data-tab]) .nav button{flex:none;padding:10px 0;font-size:10.5px}
:host([theme=studio][data-tab]) .nav button.sel{background:rgba(63,208,176,.16)}
:host([theme=studio][data-tab]) .rms{grid-template-columns:repeat(4,minmax(0,1fr))}
:host([theme=studio][data-tab]) .rm{min-height:86px}
:host([theme=studio][data-tab]) .rm .tp{padding:9px 9px 0;font-size:14px}
:host([theme=studio][data-tab]) .tc>.b.fx{min-height:150px}
:host([theme=studio][data-tab]) .kp{min-height:0;padding:10px 12px;gap:6px}
:host([theme=studio][data-tab]) .kp .ic{width:30px;height:30px;border-radius:10px}
:host([theme=studio][data-tab]) .kp .t strong{font-size:30px}
/* Ruhige Variante (Studio): flache Flächen, ein Radius, wenige Schriftgrößen, eine Akzentfarbe; eingebettete Fremdkarten übernehmen die dunklen Farben */
:host([theme=studio]){--a:#1f2422;--glass:#1f2422;--glass-line:transparent;--sheet:#1f2422;--nav:#1a1e1d;--from:#141716;--to:#141716;--accent:#6fcfb0;--accentfg:#0e241d;--r:16px;
--card-background-color:#1f2422;--ha-card-background:#1f2422;--primary-background-color:#141716;--secondary-background-color:#2b312f;--primary-text-color:#f2f4f3;--secondary-text-color:#98a19d;--text-primary-color:#0e241d;--divider-color:#2b312f;--primary-color:#6fcfb0;--ha-card-border-width:0;--ha-card-border-radius:16px;--table-row-background-color:#1f2422;--table-row-alternative-background-color:#232927}
:host([theme=studio]) .app{background:#141716}
:host([theme=studio]) .kp,:host([theme=studio]) .tl,:host([theme=studio]) .qs,:host([theme=studio]) .adv,:host([theme=studio]) .rm:not(.img){background-image:none;box-shadow:none;background-color:#1f2422}
:host([theme=studio]) .bl{gap:var(--gap,16px)}
:host([theme=studio]) .hd2 .lg,:host([theme=studio]) .hd2 .tx{display:none}
:host([theme=studio]) .hd2 .tb{margin-left:auto}
:host([theme=studio]) .kps{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
:host([theme=studio]) .kp{min-height:0;padding:12px;gap:4px}
:host([theme=studio]) .kps>.kp:last-child:nth-child(odd){grid-column:auto}
:host([theme=studio]) .kp .ic,:host([theme=studio]) .kp .go,:host([theme=studio]) .kp .t span{display:none}
:host([theme=studio]) .kp .t b{font-size:13px;white-space:normal;line-height:1.25;hyphens:auto;overflow-wrap:anywhere}
:host([theme=studio]) .kp .t strong{font-size:22px;font-weight:400}
:host([theme=studio]) .rm:not(.img){min-height:96px}
:host([theme=studio][data-tab]) .cams.hc .cam{grid-column:1/-1!important}
:host([theme=studio]) .calmst{display:flex;flex-direction:column;gap:8px}
:host([theme=studio]) .calmst .vent,:host([theme=studio]) .calmst .note{margin:0;border-radius:16px;padding:16px}
:host([theme=studio]) .calmst .vent{background:#2a2519}
:host([theme=studio]) .mds{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:8px}
:host([theme=studio]) .mds.two{grid-template-columns:repeat(2,minmax(0,1fr))}
:host([theme=studio]) .wct0{font-size:13px;color:var(--fg2);padding:4px 4px 0}
:host([theme=studio]) .emb{border-radius:16px;overflow:hidden;--ha-card-header-font-size:16px;--switch-checked-color:#6fcfb0;--switch-checked-button-color:#6fcfb0;--switch-checked-track-color:#2f6b58;--ha-switch-checked-background-color:#2f6b58;--ha-switch-checked-thumb-background-color:#6fcfb0}
:host([theme=studio]) .md{min-height:48px;border:0;border-radius:12px;background:#1f2422;color:var(--fg);font:inherit;text-align:left;padding:6px 10px;display:flex;flex-direction:column;justify-content:center;gap:2px;cursor:pointer}
:host([theme=studio]) .md b{font-size:13px}
:host([theme=studio]) .md span{font-size:12px;opacity:.7}
:host([theme=studio]) .md.on{background:var(--accent);color:var(--accentfg)}
:host([theme=studio]) .pill{background:transparent;padding:6px 8px;color:var(--fg2)}
:host([theme=studio]) .pill.sel{color:var(--accentfg)}
:host([theme=studio]) .pill.warn,:host([theme=studio]) .pill.bad,:host([theme=studio]) .pill.ok{color:var(--fg)}
:host([theme=studio]) .pill.warn{background:var(--warn)}:host([theme=studio]) .pill.bad{background:var(--bad)}:host([theme=studio]) .pill.ok{background:var(--okbg)}
:host([theme=studio]) .wcg{grid-template-columns:minmax(0,1fr);gap:4px}
:host([theme=studio]) .wct{flex-direction:row;justify-content:flex-start;text-align:left;gap:12px;padding:8px 12px;border-radius:12px}
:host([theme=studio]) .wct .wci{width:28px;height:28px;margin:0}
:host([theme=studio]) .pkr b{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
:host([theme=studio]) .more{display:block;width:100%;min-height:44px;margin-top:8px;border:0;border-radius:12px;background:#2b312f;color:var(--fg);font:inherit;font-size:13px;cursor:pointer}
${CARD_CSS}
`;

const SIZES = ['s', 'w', 'f'];
const SIZE_ICON = { s: 'mdi:size-s', w: 'mdi:size-m', f: 'mdi:size-l' };
const BATX = /phone|ipad|watch|handy|tablet|pixel|galaxy|saug|vacuum|robo|laptop|macbook/;
/* Karten-Register: jede Karte ist ein Objekt { id, label, icon, home, fixed, size, items(card) -> [{ id, html, size, cfg }] }.
   Auch von außen erweiterbar: window.LumoraCards.register({...}). */
const REG = [];
const ADV_ICONS = ['mdi:unicorn', 'mdi:crown', 'mdi:star-four-points', 'mdi:castle', 'mdi:butterfly', 'mdi:heart'];
/* Anycubic Cloud & LAN (Nino6689/hass-anycubic, Domain anycubic_cloud): Entitäten des Druckers werden über den translation_key gefunden,
   der unabhängig von der Sprache ist. Fehlt er, greift der Namens-Fallback (deutsch und englisch). Format: [translation_key, Domain, Fallback, Ausschluss]. */
const AC_MAP = {
  status: ['job_state', 'sensor', /druckstatus|print.?status|job.?state/], cur: ['current_status', 'sensor', /aktueller.?status|current.?status/],
  online: ['printer_online', 'binary_sensor', /drucker.?online|printer.?online/], failed: ['job_failed', 'binary_sensor', /fehlgeschlagen|job.?failed/],
  short: ['job_filament_insufficient', 'binary_sensor', /reicht.?nicht|insufficient/],
  job: ['job_name', 'sensor', /druckauftrag|job.?name/], progress: ['job_progress', 'sensor', /druckfortschritt|job.?progress/],
  left: ['job_time_remaining', 'sensor', /restzeit|time.?remaining/], elapsed: ['job_time_elapsed', 'sensor', /verstrichene|elapsed/], eta: ['job_eta', 'sensor', /voraussichtliches.?ende|job.?eta/],
  layer: ['job_current_layer', 'sensor', /aktuelle.?schicht|current.?layer/], layers: ['job_total_layers', 'sensor', /schichten.?gesamt|total.?layers/],
  mat: ['job_filament_used', 'sensor', /verbrauchtes.?filament|filament.?used/], prev: ['job_image_url', 'image', /druckvorschau|preview/], cam: ['camera', 'camera', /kamera|camera/, /cloud/],
  nozzle: ['curr_nozzle_temp', 'sensor', /dusentemperatur|nozzle.?temp/, /einstellen|soll|target/], bed: ['curr_hotbed_temp', 'sensor', /betttemperatur|hotbed.?temp|bed.?temp/, /einstellen|soll|target/],
  chamber: ['chamber_temperature', 'sensor', /kammertemperatur|chamber.?temp/],
  nozt: ['set_target_nozzle_temp', 'number', /dusentemperatur.?einstellen|set.?nozzle/], bedt: ['set_target_hotbed_temp', 'number', /betttemperatur.?einstellen|set.?bed/],
  fan: ['set_fan_speed_pct', 'number', /luftergeschwindigkeit.?einstellen|set.?fan.?speed/], aux: ['set_aux_fan_speed_pct', 'number', /hilfslufter|set.?aux/],
  boxfan: ['set_box_fan_level', 'number', /kammerlufterstufe.?einstellen|set.?chamber.?fan/],
  speed: ['set_speed_mode', 'select', /druckgeschwindigkeitsmodus|speed.?mode/], light: ['printer_light', 'light', /beleuchtung|printer.?light/],
  pause: ['pause_print', 'button', /druck.?pausieren|pause.?print/], resume: ['resume_print', 'button', /druck.?fortsetzen|resume.?print/], stop: ['cancel_print', 'button', /druck.?abbrechen|cancel.?print/],
  aceload: ['ace_loaded_slot', 'sensor', /geladenes.?ace|loaded.?slot/], acet: ['ace_current_temperature', 'sensor', /ace.?aktuelle.?temperatur|ace.?current.?temp/], aceh: ['ace_humidity', 'sensor', /ace.?luftfeuchtigkeit|ace.?humidity/],
  dry: ['dry_status_is_drying', 'binary_sensor', /trocknen.?aktiv|is.?drying/], dryrem: ['dry_status_remaining_time', 'sensor', /trocknung.?restzeit|drying.?remaining/], drytgt: ['dry_status_target_temperature', 'sensor', /trocknen.?solltemperatur|drying.?target/],
  drytmp: ['drying_set_temperature', 'number', /trocknungstemperatur|drying.?set.?temp/], drydur: ['drying_set_duration', 'number', /trocknungsdauer|drying.?set.?dur/],
  drystart: ['drying_start', 'button', /trocknung.?starten|drying.?start/, /voreinstellung|preset/], drystop: ['drying_stop', 'button', /trocknen.?stoppen|drying.?stop/],
  retract: ['ace_retract', 'button', /zuruckziehen|retract/], refill: ['multi_color_box_runout_refill', 'switch', /nachfullen|refill/], ai: ['ai_detection_enabled', 'switch', /ki.?fehlererkennung|ai.?detection/],
  fw: ['fw_version', 'update', /drucker.?firmware|printer.?firmware/], acefw: ['multi_color_box_fw_version', 'update', /ace.?firmware/],
  home_all: ['axis_home_all', 'button', /alle.?achsen|home.?all/], home_xy: ['axis_home_xy', 'button', /x.?und.?y|home.?x/], home_z: ['axis_home_z', 'button', /z.?achse.?referenz|home.?z/], motors: ['axis_motors_off', 'button', /motoren.?freigeben|motors.?off/],
  jx_m: ['axis_move_x_minus', 'button', /x.?minus/], jx_p: ['axis_move_x_plus', 'button', /x.?plus/], jy_m: ['axis_move_y_minus', 'button', /y.?minus/], jy_p: ['axis_move_y_plus', 'button', /y.?plus/], jz_m: ['axis_move_z_minus', 'button', /z.?minus/], jz_p: ['axis_move_z_plus', 'button', /z.?plus/],
  step: ['axis_step', 'select', /schrittweite|axis.?step/],
  cost: ['last_job_cost', 'sensor', /kosten.?letzter|last.?job.?cost/], costt: ['filament_cost_total', 'sensor', /filamentkosten.?gesamt|filament.?cost.?total/], wear: ['nozzle_wear_percent', 'sensor', /dusenverschleiss|nozzle.?wear/],
  count: ['print_count_total', 'sensor', /druckauftrage.?gesamt|print.?count/], tott: ['print_time_total_hrs', 'sensor', /druckzeit.?gesamt|print.?time.?total/], matt: ['material_used_total', 'sensor', /material.?gesamt|material.?used.?total/],
  stock: ['spool_inventory_remaining', 'sensor', /filamentbestand|inventory.?remaining/], err: ['last_error', 'sensor', /letzter.?fehler$|last.?error$/], errc: ['last_error_code', 'sensor', /fehlercode|error.?code/],
};
[1, 2, 3, 4].forEach((n) => {
  AC_MAP[`ace${n}`] = [`ace_slot_${n}`, 'sensor', new RegExp(`(?:fach|slot)[ _]?${n}(?![0-9])`), /remain|verbleib|feed(?!er)|einzieh|reset|zurucks|preis|price|gewicht|weight/];
  AC_MAP[`acep${n}`] = [`ace_slot_${n}_filament_remaining_percent`, 'sensor', new RegExp(`(?:fach|slot)[ _]?${n}(?![0-9]).*(?:remain|verbleib).*%`)];
});
const hmMin = (m) => { const hh = Math.floor(m / 60); const mm = m % 60; return hh <= 0 ? `${mm} min` : mm <= 0 ? `${hh} h` : `${hh} h ${mm} min`; };
const dvStat = (c, l, s2, d) => (s2 ? `<div data-act="info" data-id="${s2.entity_id}"><small>${l}</small><b>${c._dvVal(s2, d)}</b></div>` : '');
/* DWD-Zusatzwerte (Integration dwd_weather): die Sensoren hängen am selben Gerät wie die weather-Entität und werden am Ende der Entity-ID erkannt (deutsch und englisch). */
const DWDK = {
  pop: /_(?:niederschlagswahrscheinlichkeit|precipitation_probability)$/, fog: /_(?:nebelwahrscheinlichkeit|fog_probability)$/,
  gust: /_(?:windboen|wind_gusts?)$/, wind: /_(?:windgeschwindigkeit|wind_speed)$/, dir: /_(?:windrichtung|wind_direction)$/,
  vis: /_(?:sichtweite|visibility)$/, uv: /_uv_index$/, sun: /_(?:sonnenscheindauer_heute|sunshine_duration_today)$/,
  press: /_(?:druck|pressure)$/, dew: /_(?:taupunkt|dew_point)$/, rain: /_(?:niederschlag|precipitation)$/,
  wf: /_(?:waldbrandgefahrenindex|woodland_fire_danger_index)$/, gf: /_(?:graslandfeuerindex|grassland_fire_index)$/,
};
const DWD_IDX = ['', 'sehr gering', 'gering', 'mittel', 'hoch', 'sehr hoch'];
const DWD_DIR = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
const dwdSeason = (d = new Date()) => d.getMonth() >= 3 && d.getMonth() <= 8; /* April bis September: Wald- und Graslandbrand */
const dwdKmh = (v, u) => { const k = { 'm/s': 3.6, kn: 1.852, mph: 1.609 }[String(u || '').toLowerCase()]; return v * (k || 1); };
const newItems = () => { const items = []; return { items, add: (id, html, wide) => { if (html) items.push({ id, html, size: wide ? 'f' : 's' }); } }; };
const registerCard = (def) => { const i = REG.findIndex((x) => x.id === def.id); if (i >= 0) REG[i] = def; else REG.push(def); };

/* ---------- Effekte (Overlay über dem ganzen Dashboard) ---------- */
const FX_KEYS = ['weather', 'night', 'autumn', 'halloween', 'christmas'];
const FX_LABEL = {
  weather: ['Wetter', 'Regen, Schnee, Hagel, Gewitter, Nebel und Wolken passend zur Wetter-Entität'],
  night: ['Nachthimmel', 'Sterne, Mond mit Phase und Sternschnuppen nach Sonnenstand'],
  autumn: ['Herbst', 'Fallende Blätter, automatisch 22.9. bis 30.11.'],
  halloween: ['Halloween', 'Fledermäuse, Spinne, Geister, automatisch 24.10. bis 1.11.'],
  christmas: ['Weihnachten', 'Schnee und Schlitten, automatisch ab 1. Advent bis 6.1.'],
};
const FX_MODES = ['auto', 'on', 'off'];
const FX_MODE_L = { auto: 'Auto', on: 'Immer an', off: 'Aus' };
const FX_WMODES = ['auto', 'rain', 'snow', 'storm', 'fog', 'off'];
const FX_WMODE_L = { auto: 'Auto', rain: 'Test: Regen', snow: 'Test: Schnee', storm: 'Test: Gewitter', fog: 'Test: Nebel', off: 'Aus' };
const FX_DURS = [0, 30, 60, 300, 900, 3600];
const durL = (d) => (!d ? 'Dauerhaft' : d < 60 ? `${d} s` : d < 3600 ? `${d / 60} Min.` : `${d / 3600} Std.`);
const FX_LEVELS = [['Wenig', 0.5], ['Mittel', 1], ['Viel', 1.6]];
const fxDate = (now) => {
  const y = now.getFullYear(); const m = now.getMonth(); const d = now.getDate();
  const day = (mm, dd) => mm * 100 + dd; const cur = day(m, d);
  const f4 = new Date(y, 11, 24); f4.setDate(24 - f4.getDay());
  const f1 = new Date(f4); f1.setDate(f4.getDate() - 21);
  return {
    autumn: cur >= day(8, 22) && cur <= day(10, 30),
    halloween: cur >= day(9, 24) && cur <= day(10, 1),
    christmas: now >= f1 || cur <= day(0, 6),
  };
};
const moonPhase = () => { const jd = Date.now() / 86400000 + 2440587.5; const p = ((jd - 2451550.1) / 29.530588853) % 1; return p < 0 ? p + 1 : p; };
const Fx = (() => {
  let cv = null; let ctx = null; let W = 0; let H = 0; let raf = 0; let last = 0; let dpr = 1; let chk = 0;
  const owners = new Set(); let hiddenAt = 0;
  let conf = { level: 1, act: {} };
  const S = {}; // Zustand je Effekt
  const R = (a, b) => a + Math.random() * (b - a);
  const scale = () => Math.max(0.5, Math.min(1.6, (W * H) / (1280 * 720)));
  const get = (k) => S[k] || (S[k] = { a: 0, t0: 0, on: false, p: [], v: '', tm: 0 });
  const resize = () => {
    if (!cv) return;
    /* nur bei echter Größenänderung neu anlegen (iOS meldet beim Scrollen/Leistenwechsel ständig resize; jedes Neuanlegen kostet und flackert) */
    const nd = Math.min(window.devicePixelRatio || 1, 1.5); const nw = cv.clientWidth || window.innerWidth; const nh = cv.clientHeight || window.innerHeight;
    if (cv.width && Math.abs(nw - W) < 2 && Math.abs(nh - H) < 2 && nd === dpr) return;
    dpr = nd; W = nw; H = nh;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const vis = () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 30000) FX_KEYS.forEach((k) => { if (S[k]) S[k].t0 = Date.now(); });
    hiddenAt = 0; kick();
  };
  const mount = () => {
    if (cv) return;
    cv = document.createElement('canvas'); cv.id = 'lumora-fx';
    cv.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:5';
    cv.setAttribute('aria-hidden', 'true');
    ctx = cv.getContext('2d'); document.body.appendChild(cv); resize();
    window.addEventListener('resize', resize); document.addEventListener('visibilitychange', vis);
  };
  const unmount = () => {
    cancelAnimationFrame(raf); raf = 0;
    window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', vis);
    if (cv) cv.remove(); cv = null; ctx = null; blobs.clear(); FX_KEYS.forEach((k) => delete S[k]);
  };
  const kick = () => { if (!raf && cv && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };

  /* --- Partikel-Fabriken --- */
  const n = (base) => Math.round(base * conf.level * scale());
  const fill = (arr, count, mk) => { while (arr.length < count) arr.push(mk(true)); if (arr.length > count + 8) arr.length = count; };
  const mkDrop = (init, heavy) => ({ x: R(-100, W + 100), y: init ? R(-H, H) : R(-60, -5), l: R(heavy ? 14 : 10, heavy ? 26 : 20), s: R(heavy ? 900 : 650, heavy ? 1300 : 900) });
  const mkFlake = (init, big) => ({ x: R(0, W), y: init ? R(0, H) : R(-10, -2), r: R(1, big ? 4 : 3), s: R(30, 75), ph: R(0, 6.28), w: R(0.5, 1.4) });
  const mkLeaf = (init) => ({ x: R(0, W), y: init ? R(0, H) : R(-30, -10), sz: R(9, 17), s: R(35, 80), ph: R(0, 6.28), w: R(0.6, 1.5), rot: R(0, 6.28), rs: R(-2, 2), c: ['#c0562a', '#d98a1f', '#a63a1e', '#8a5a2b', '#e0b030', '#b8481c'][Math.floor(R(0, 6))] });
  const mkStar = () => ({ x: R(0, W), y: R(0, H * 0.7), r: R(0.4, 1.5), ph: R(0, 6.28), sp: R(0.8, 2.4) });
  const mkBat = (init) => { const dir = Math.random() < 0.5 ? 1 : -1; return { x: init ? R(0, W) : (dir > 0 ? -50 : W + 50), y: R(40, H * 0.5), dir, s: R(70, 140), sz: R(26, 40), ph: R(0, 6.28), amp: R(20, 60), f: R(0.8, 1.6) }; };
  const mkGhost = () => ({ x: R(0, W), y: R(H * 0.2, H * 0.8), s: R(10, 25), ph: R(0, 6.28), sz: R(34, 52) });

  /* --- Zeichnen --- */
  const rain = (st, dt, a, heavy, slant) => {
    fill(st.p, n(heavy ? 170 : 90), () => mkDrop(true, heavy));
    ctx.strokeStyle = `rgba(175,205,255,${0.5 * a})`; ctx.lineWidth = 1.2; ctx.beginPath();
    st.p.forEach((d, i) => {
      d.y += d.s * dt; d.x += d.s * dt * slant;
      if (d.y > H) st.p[i] = mkDrop(false, heavy);
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.l * slant, d.y - d.l);
    });
    ctx.stroke();
  };
  /* Tropfen an der Scheibe: wachsen langsam, laufen ab einer Größe als Schlieren nach unten */
  const mkPane = (init) => ({ x: R(0, W), y: R(0, H), r: init ? R(1, 4.5) : R(0.8, 1.6), sl: 0, vy: 0, y0: 0 });
  const pane = (st, dt, a, heavy) => {
    const arr = st.pd || (st.pd = []); const cnt = n(heavy ? 46 : 28);
    while (arr.length < cnt) arr.push(mkPane(true));
    if (arr.length > cnt + 8) arr.length = cnt;
    ctx.fillStyle = `rgba(205,225,255,${0.2 * a})`; ctx.strokeStyle = `rgba(255,255,255,${0.32 * a})`; ctx.lineWidth = 0.8;
    ctx.beginPath(); const trail = [];
    arr.forEach((d, i) => {
      if (!d.sl) {
        d.r += dt * (heavy ? 0.45 : 0.25);
        if (d.r > 5 + (i % 3)) { d.sl = 1; d.vy = R(30, 70); d.y0 = d.y; }
      } else {
        d.y += d.vy * dt; d.r -= dt * 0.7;
        trail.push(d);
        if (d.y > H || d.r < 1) { arr[i] = mkPane(false); return; }
      }
      ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, 6.283);
    });
    ctx.fill(); ctx.stroke();
    if (trail.length) { ctx.strokeStyle = `rgba(205,225,255,${0.12 * a})`; ctx.lineWidth = 1.6; ctx.beginPath(); trail.forEach((d) => { ctx.moveTo(d.x, d.y0); ctx.lineTo(d.x, d.y); }); ctx.stroke(); }
  };
  const snow = (st, dt, a, big, cnt, t) => {
    fill(st.p, n(cnt), () => mkFlake(true, big));
    ctx.fillStyle = `rgba(255,255,255,${0.85 * a})`;
    st.p.forEach((f, i) => {
      f.y += f.s * dt; f.x += Math.sin(t * f.w + f.ph) * 22 * dt;
      if (f.y > H + 6) st.p[i] = mkFlake(false, big);
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    });
  };
  /* Weiche Kreise einmal vorrendern und nur noch zeichnen: pro Frame neue Radialverläufe (Nebel 6, Wolken 20) waren auf älteren iPads der Hauptgrund fürs Ruckeln */
  const blobs = new Map();
  const blob = (r, rgb) => {
    const rr = Math.max(10, Math.round(r / 10) * 10); const key = `${rr}|${rgb}`; let c = blobs.get(key);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = rr * 2; const x = c.getContext('2d');
      const g = x.createRadialGradient(rr, rr, 0, rr, rr, rr); g.addColorStop(0, `rgba(${rgb},0.2)`); g.addColorStop(1, `rgba(${rgb},0)`);
      x.fillStyle = g; x.fillRect(0, 0, rr * 2, rr * 2); blobs.set(key, c);
    }
    return c;
  };
  const drawBlob = (x, y, r, rgb, a) => { if (!Number.isFinite(x + y + r + a)) return; ctx.globalAlpha = a; ctx.drawImage(blob(r, rgb), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; };
  const fogs = (st, dt, a) => {
    fill(st.p, 6, () => ({ x: R(0, W), y: R(H * 0.1, H * 0.95), r: R(220, 420), s: R(6, 18) * (Math.random() < 0.5 ? 1 : -1) }));
    st.p.forEach((f) => {
      f.x += f.s * dt; if (f.x > W + f.r) f.x = -f.r; if (f.x < -f.r) f.x = W + f.r;
      drawBlob(f.x, f.y, f.r, '200,208,215', a);
    });
  };
  const clouds = (st, dt, a) => {
    fill(st.p, 5, () => ({ x: R(0, W), y: R(20, H * 0.35), r: R(120, 220), s: R(4, 10) }));
    st.p.forEach((c) => {
      c.x += c.s * dt; if (c.x > W + c.r * 2) c.x = -c.r * 2;
      [[0, 0, 1], [0.7, 0.15, 0.75], [-0.7, 0.2, 0.7], [0.3, -0.25, 0.7]].forEach(([dx, dy, k]) => drawBlob(c.x + dx * c.r, c.y + dy * c.r, c.r * k, '205,212,222', a));
    });
  };
  const bolt = (st, dt, a) => {
    st.tm -= dt;
    if (st.tm <= 0) {
      st.tm = R(5, 13); st.fl = 1; st.dbl = Math.random() < 0.45 ? 1 : 0;
      let x = R(W * 0.1, W * 0.9); let y = 0; const pts = [[x, y]];
      while (y < H * R(0.45, 0.8)) { y += R(20, 50); x += R(-35, 35); pts.push([x, y]); }
      st.bolt = pts;
    }
    if (st.fl > 0) {
      ctx.fillStyle = `rgba(235,240,255,${0.3 * st.fl * a})`; ctx.fillRect(0, 0, W, H);
      if (st.bolt && st.fl > 0.45) {
        ctx.strokeStyle = `rgba(255,255,255,${st.fl * a})`; ctx.lineWidth = 2.4; ctx.shadowColor = '#bcd'; ctx.shadowBlur = 14;
        ctx.beginPath(); st.bolt.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); ctx.shadowBlur = 0;
      }
      st.fl -= dt * 2.2;
      if (st.fl <= 0 && st.dbl) { st.dbl = 0; st.fl = 0.75; }
    }
  };
  const sun = (a, t) => {
    const g = ctx.createRadialGradient(W * 0.88, 0, 0, W * 0.88, 0, Math.max(W, H) * 0.6);
    g.addColorStop(0, `rgba(255,214,120,${(0.2 + 0.03 * Math.sin(t * 0.6)) * a})`); g.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  };
  /* Mond weicht der Kopfzeile aus (Alarm-Pille, HA-Leiste): neben ihr, bei Platzmangel darunter */
  let mpAt = 0; let mp = null;
  const moonPos = (r) => {
    const now = Date.now();
    if (!mp || mp.r !== r || now - mpAt > 500) {
      mpAt = now; let y = 56 + r * 2.2;
      try {
        const o = owners.values().next().value; const top = o && o.shadowRoot && o.shadowRoot.querySelector('.top');
        if (top) {
          const b = top.getBoundingClientRect(); const last = top.lastElementChild; const lr = last ? last.getBoundingClientRect() : b;
          y = (W - lr.right) < r * 3.4 + 12 ? b.bottom + r * 2 : b.top + b.height / 2;
        }
      } catch { /* ignore */ }
      mp = { r, x: W - r * 2.4 - 8, y: Math.max(56 + r * 2, Math.min(y, H * 0.3)) };
    }
    return [mp.x, mp.y];
  };
  const drawMoon = (a) => {
    const r = W < 600 ? 16 : Math.max(22, Math.min(34, W * 0.03)); const [mx, my] = moonPos(r); const p = moonPhase();
    ctx.save(); ctx.translate(mx, my);
    const g = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 3.2);
    g.addColorStop(0, `rgba(230,236,255,${0.28 * a})`); g.addColorStop(1, 'rgba(230,236,255,0)');
    ctx.fillStyle = g; ctx.fillRect(-r * 3.2, -r * 3.2, r * 6.4, r * 6.4);
    ctx.fillStyle = `rgba(40,52,84,${0.55 * a})`; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
    const k = Math.cos(p * 6.283); const waxing = p < 0.5;
    ctx.fillStyle = `rgba(245,243,225,${0.95 * a})`; ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, !waxing);
    ctx.ellipse(0, 0, Math.max(0.01, r * Math.abs(k)), r, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === waxing);
    ctx.fill(); ctx.restore();
  };
  const night = (st, dt, a, t) => {
    ctx.fillStyle = `rgba(8,14,40,${0.16 * a})`; ctx.fillRect(0, 0, W, H);
    fill(st.p, n(110), mkStar);
    st.p.forEach((s) => { const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * s.sp + s.ph)); ctx.fillStyle = `rgba(255,255,235,${tw * a * 0.9})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill(); });
    drawMoon(a);
    st.tm -= dt;
    if (st.tm <= 0) { st.tm = R(5, 12); st.sh = st.sh || []; st.sh.push({ x: R(W * 0.1, W * 0.9), y: R(0, H * 0.35), vx: R(-520, -340), vy: R(200, 320), life: 1, len: R(90, 160) }); }
    (st.sh || []).forEach((s) => {
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * 1.1;
      const m = Math.hypot(s.vx, s.vy); const tx = s.x - (s.vx / m) * s.len; const ty = s.y - (s.vy / m) * s.len;
      const g = ctx.createLinearGradient(s.x, s.y, tx, ty); g.addColorStop(0, `rgba(255,255,255,${Math.max(0, s.life) * a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(tx, ty); ctx.stroke();
    });
    if (st.sh) st.sh = st.sh.filter((s) => s.life > 0);
  };
  const leaf = (l, a) => {
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.rot); ctx.scale(1, Math.cos(l.rot * 1.3) * 0.6 + 0.5);
    ctx.globalAlpha = 0.85 * a; ctx.fillStyle = l.c; ctx.beginPath();
    ctx.moveTo(0, -l.sz); ctx.quadraticCurveTo(l.sz * 0.9, -l.sz * 0.2, 0, l.sz); ctx.quadraticCurveTo(-l.sz * 0.9, -l.sz * 0.2, 0, -l.sz); ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,10,.5)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, -l.sz); ctx.lineTo(0, l.sz); ctx.stroke(); ctx.restore();
  };
  const autumn = (st, dt, a, t) => {
    fill(st.p, n(20), mkLeaf);
    st.p.forEach((l, i) => { l.y += l.s * dt; l.x += Math.sin(t * l.w + l.ph) * 40 * dt + 14 * dt; l.rot += l.rs * dt; if (l.y > H + 20 || l.x > W + 30) st.p[i] = mkLeaf(false); leaf(l, a); });
  };
  const emoji = (ch, x, y, sz, a, sx) => { ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); if (sx !== undefined) ctx.scale(sx, 1); ctx.font = `${sz}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, 0, 0); ctx.restore(); };
  const halloween = (st, dt, a, t) => {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(255,120,0,0)'); g.addColorStop(1, `rgba(255,110,0,${0.16 * a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    fill(st.p, n(4), mkBat);
    st.p.forEach((b, i) => {
      b.x += b.dir * b.s * dt; const yy = b.y + Math.sin(t * b.f + b.ph) * b.amp;
      if ((b.dir > 0 && b.x > W + 60) || (b.dir < 0 && b.x < -60)) st.p[i] = mkBat(false);
      emoji('\u{1F987}', b.x, yy, b.sz, 0.9 * a, (b.dir > 0 ? -1 : 1) * (0.55 + 0.45 * Math.abs(Math.sin(t * 9 + b.ph))));
    });
    st.g = st.g || []; fill(st.g, n(2), mkGhost);
    st.g.forEach((q) => { q.y -= q.s * dt; q.x += Math.sin(t * 0.7 + q.ph) * 24 * dt; if (q.y < -50) { q.y = H + 40; q.x = R(0, W); } emoji('\u{1F47B}', q.x, q.y, q.sz, 0.55 * a); });
    st.tm -= dt;
    if (!st.sp && st.tm <= 0) { st.sp = { x: R(W * 0.1, W * 0.9), y: 0, ph: 0, wait: 0 }; st.tm = R(18, 35); }
    if (st.sp) {
      const q = st.sp;
      if (q.ph === 0) { q.y += 90 * dt; if (q.y > H * 0.28) { q.ph = 1; q.wait = 2.2; } }
      else if (q.ph === 1) { q.wait -= dt; q.y += Math.sin(t * 3) * 10 * dt; if (q.wait <= 0) q.ph = 2; }
      else { q.y -= 110 * dt; if (q.y < -30) st.sp = null; }
      if (st.sp) { ctx.strokeStyle = `rgba(200,200,200,${0.7 * a})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(q.x, 0); ctx.lineTo(q.x, q.y); ctx.stroke(); emoji('\u{1F577}\u{FE0F}', q.x, q.y + 10, 34, a); }
    }
  };
  const christmas = (st, dt, a, t) => {
    snow(st, dt, a * 0.8, true, 45, t);
    st.tm -= dt;
    if (!st.sl && st.tm <= 0) { st.sl = { x: W + 120, y: R(H * 0.12, H * 0.3), ph: R(0, 6) }; st.tm = R(45, 90); }
    if (st.sl) { const q = st.sl; q.x -= 160 * dt; if (q.x < -160) st.sl = null; else emoji('\u{1F98C}\u{1F98C}\u{1F6F7}', q.x, q.y + Math.sin(t * 2 + q.ph) * 8, 34, a); }
  };

  const frame = (ts) => {
    raf = 0; if (!cv) return;
    if (!Number.isFinite(ts)) ts = performance.now();
    /* 30 fps reichen für Stimmungseffekte und halbieren die Last (Scrollen bleibt flüssig) */
    if (last && ts - last < 30) { raf = requestAnimationFrame(frame); return; }
    let dt = last ? (ts - last) / 1000 : 0.016; if (!Number.isFinite(dt) || dt <= 0) dt = 0.016; dt = Math.min(0.05, dt); last = ts; const t = ts / 1000; const now = Date.now();
    /* Größe sekündlich prüfen: meldet die App beim Start eine falsche Fensterbreite, wäre die Lichterkette sonst bis zum Neuladen vergrößert und unscharf */
    if (ts - (chk || 0) > 250) { chk = ts; resize(); }
    ctx.clearRect(0, 0, W, H);
    let busy = false;
    FX_KEYS.forEach((k) => { try {
      const st = get(k); const c = conf.act[k]; let want = 0;
      if (c) { if (!st.on) { st.on = true; st.t0 = now; } want = (!c.dur || (now - st.t0) / 1000 < c.dur) ? 1 : 0; } else st.on = false;
      st.a += Math.max(-1, Math.min(1, (want - st.a))) * Math.min(1, dt * 1.2);
      if (st.a < 0.01 && !want) { st.a = 0; st.p = []; st.pd = null; st.dbl = 0; st.g = null; st.sh = null; st.sp = null; st.sl = null; st.el = null; st.bolt = null; st.fl = 0; return; }
      busy = true; const a = st.a; const v = c ? c.v : st.v; st.v = v || st.v;
      if (k === 'weather') {
        const rainy = ['rain', 'pouring', 'storm', 'lightning-rainy', 'snowy-rainy'].includes(v);
        if (v === 'fog') fogs(st, dt, a);
        else if (v === 'cloud') clouds(st, dt, a);
        else if (v === 'sun') sun(a, t);
        else {
          if (v === 'storm' || v === 'lightning-rainy' || v === 'lightning') { ctx.fillStyle = `rgba(20,28,50,${0.18 * a})`; ctx.fillRect(0, 0, W, H); bolt(st, dt, a); }
          if (rainy) { rain(st, dt, a, v === 'pouring' || v === 'storm', v === 'storm' ? 0.28 : 0.08); pane(st, dt, a, v === 'pouring' || v === 'storm'); }
          if (v === 'snow' || v === 'snowy-rainy') snow(st, dt, a, false, 110, t);
          if (v === 'hail') { fill(st.p, n(80), () => mkDrop(true, true)); ctx.fillStyle = `rgba(235,245,255,${0.85 * a})`; st.p.forEach((d, i) => { d.y += d.s * 1.1 * dt; if (d.y > H) st.p[i] = mkDrop(false, true); ctx.beginPath(); ctx.arc(d.x, d.y, 2, 0, 6.283); ctx.fill(); }); }
        }
      } else if (k === 'night') night(st, dt, a, t);
      else if (k === 'autumn') autumn(st, dt, a, t);
      else if (k === 'halloween') halloween(st, dt, a, t);
      else if (k === 'christmas') christmas(st, dt, a, t);
    } catch (_) {
      /* ein Fehler in einem Effekt darf die Animationsschleife nicht beenden (sonst Ruckeln/Neustart alle paar Sekunden) */
      const s = S[k]; if (s) { s.p = []; s.pd = null; s.g = null; s.sh = null; s.sp = null; s.sl = null; s.el = null; s.bolt = null; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; ctx.shadowBlur = 0; busy = true;
    } });
    if (busy) raf = requestAnimationFrame(frame);
    else if (!Object.keys(conf.act).length) unmount();
  };
  return {
    attach(o) { owners.add(o); },
    detach(o) { owners.delete(o); if (!owners.size) unmount(); },
    set(act, level) {
      conf = { level: level || 1, act: act || {} };
      if (Object.keys(conf.act).length) { mount(); kick(); }
      else if (cv && !FX_KEYS.some((k) => S[k] && S[k].a > 0)) unmount();
      else kick();
    },
  };
})();

const mergeFx = (f) => {
  f = f || {}; const e = {};
  FX_KEYS.forEach((k) => { const x = (f.e && f.e[k]) || {}; e[k] = { m: x.m || 'auto', d: FX_DURS.includes(x.d) ? x.d : 0 }; });
  return { on: f.on !== false, level: FX_LEVELS.some((l) => l[1] === f.level) ? f.level : 1, respect: f.respect !== false, e };
};
class LumoraCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._view = 'home'; this._floor = null; this._area = null; this._sheet = null;
    this._edit = false; this._q = ''; this._flt = 'all'; this._only = false; this._chipMode = false; this._ai = 0;
    this._set = merge({}); this._loaded = false; this._sig = '';
    this.shadowRoot.addEventListener('click', (e) => this._click(e));
    this.shadowRoot.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.dataset && t.dataset.c) this._camErr(t); }, true);
    this.shadowRoot.addEventListener('scroll', () => { this._scAt = Date.now(); }, true);
    this.shadowRoot.addEventListener('pointerdown', (e) => {
      this._down = true;
      if (this._edit) { this._dgStart(e); return; }
      const v = e.target.closest && e.target.closest('.vs'); if (!v) return;
      e.preventDefault(); this._drag = { el: v, id: v.dataset.id, min: +v.dataset.min, max: +v.dataset.max, step: +v.dataset.step, val: null };
      try { v.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      this._dragTo(e);
    });
    this.shadowRoot.addEventListener('pointermove', (e) => { if (this._dg) this._dgMove(e); else if (this._drag) this._dragTo(e); });
    this.shadowRoot.addEventListener('touchmove', (e) => { if (this._dg && this._dg.on && e.cancelable) e.preventDefault(); }, { passive: false });
    this.shadowRoot.addEventListener('contextmenu', (e) => { if (this._edit) e.preventDefault(); });
    this.shadowRoot.addEventListener('focusout', (e) => {
      if (e.target.dataset && e.target.dataset.pk) setTimeout(() => { if (!this._plFocus() && this._hass) { this._sig = ''; this.hass = this._hass; } }, 200);
    });
    this.shadowRoot.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this._db) { this._doorHide(true); return; }
      if (e.key === 'Escape' && this._sheet) { this._sheet = null; this._sig = ''; this._render(); return; }
      const ka = e.target && e.target.closest && e.target.closest('[data-act]');
      if ((e.key === 'Enter' || e.key === ' ') && ka && ka === e.target && !/^(BUTTON|INPUT|TEXTAREA|SELECT|A)$/.test(ka.tagName) && !e.target.dataset.go) { e.preventDefault(); ka.click(); return; }
      if (e.key !== 'Enter' || !e.target.dataset || !e.target.dataset.go) return;
      e.preventDefault(); if (this._poolClick({ dataset: { k: e.target.dataset.go } }, 'pl-go')) { this._sig = ''; this._render(); }
    });
    const end = (e) => {
      this._down = false;
      if (this._dg) { this._dgEnd(e); return; }
      if (this._pend) { this._pend = false; this._sig = ''; this.hass = this._hass; }
      const d = this._drag; if (!d) return; this._drag = null;
      if (d.val !== null) this._hass.callService('climate', 'set_temperature', { entity_id: d.id, temperature: d.val });
      setTimeout(() => this._render(), 400);
    };
    this.shadowRoot.addEventListener('pointerup', end);
    this.shadowRoot.addEventListener('pointercancel', end);
    this.shadowRoot.addEventListener('input', (e) => {
      if (e.target.classList.contains('srch')) { this._q = e.target.value; this._fillList(); }
      else if (e.target.classList.contains('ccin')) {
        const cu = this._set.custom.find((x) => x.id === this._ccId); if (!cu) return;
        cu.title = e.target.value; clearTimeout(this._ct); this._ct = setTimeout(() => this._save(), 600);
      } else if (e.target.classList.contains('embyaml')) {
        const em = this._set.embeds.find((x) => x.id === this._embId); if (!em) return;
        em.yaml = e.target.value; const r = embedConfig(em.yaml);
        const st = this.shadowRoot.querySelector('.embst'); if (st) st.textContent = r.err ? r.err : r.cfg ? `Karte: ${r.cfg.type}` : '';
        clearTimeout(this._ct); this._ct = setTimeout(() => this._save(), 600);
      } else if (e.target.classList.contains('lkin') && !e.target.classList.contains('visin')) {
        const k = e.target.dataset.k;
        if (e.target.dataset.i !== undefined) { const x = this._set.look.kpis[Number(e.target.dataset.i)]; if (x) x.title = e.target.value; } else if (LOOK_IN.includes(k)) this._set.look[k] = e.target.value; else return;
        this._applyLook(); clearTimeout(this._ct); this._ct = setTimeout(() => this._save(), 500);
      } else if (e.target.classList.contains('visin')) {
        const i = Number(e.target.dataset.i); const f = e.target.dataset.f; const val = e.target.value;
        const id = this._vid; const c = this._set.vis[id]; const r = c && c.rules[i]; if (!r || !['v', 'from', 'to'].includes(f)) return;
        r[f] = val; clearTimeout(this._ct); this._ct = setTimeout(() => { this._save(); this._sig = ''; }, 500);
      } else if (e.target.classList.contains('mgsrch')) {
        mgS(this).q[e.target.dataset.id] = e.target.value; this._sig = ''; clearTimeout(this._mgt); this._mgt = setTimeout(() => this._render(), 150);
      } else if (e.target.classList.contains('dvin')) {
        const iv = this._set.devices.find((x) => x.id === this._dvId); if (!iv) return;
        iv.title = e.target.value; clearTimeout(this._ct); this._ct = setTimeout(() => { this._save(); this._sig = ''; }, 600);
      }
    });
  }
  setConfig(cfg) {
    this._cfg = cfg || {};
    this._applyLook();
  }
  /* Farbthema (eigene Wahl vor Karten-YAML), Akzent, Hintergrund, Rundung, Abstand, Schrift und Kartenstil anwenden */
  _applyLook() {
    const cfg = this._cfg || {}; const L = (this._set && this._set.look) || mergeLook({});
    if (this._mq && this._mqf) { try { this._mq.removeEventListener('change', this._mqf); } catch (_) { /* ältere Browser */ } this._mq = this._mqf = null; }
    let th = L.theme || cfg.theme || '';
    if (th === 'forest' || th === 'dark') th = 'sand'; /* Wald gibt es nicht mehr */
    if (th === 'auto' && window.matchMedia) {
      this._mq = window.matchMedia('(prefers-color-scheme: dark)');
      this._mqf = () => { this.setAttribute('theme', this._mq.matches ? 'dark' : 'sand'); this._applyCs(); };
      this._mqf();
      try { this._mq.addEventListener('change', this._mqf); } catch (_) { /* ältere Browser */ }
    } else if (th) this.setAttribute('theme', th);
    else if (this.removeAttribute) this.removeAttribute('theme');
    const sp = (k, v) => { if (v) this.style.setProperty(k, v); else if (this.style.removeProperty) this.style.removeProperty(k); };
    const own = L.theme !== 'studio'; sp('--zp-from', L.bg1 || (own ? cfg.color_from : '')); sp('--zp-to', L.bg2 || (own ? cfg.color_to : ''));
    sp('--r', LOOK_RADIUS[L.radius]); sp('--gap', LOOK_GAP[L.gap]); sp('--ff', LOOK_FONT[L.font]);
    const ac = /^#[0-9a-f]{6}$/i.test(L.accent) ? L.accent : '';
    sp('--accent', ac); sp('--accentfg', ac ? (lumOf(ac) > 0.6 ? '#2a2200' : '#fff') : '');
    this._applyCs();
  }
  _applyCs() {
    const L = (this._set && this._set.look) || mergeLook({});
    this.setAttribute('data-cs', L.cards || ({ sage: 'soft', night: 'glass' }[this.getAttribute('theme')] || 'flat'));
    this.setAttribute('data-ia', L.anim === 'off' ? 'off' : 'on');
    this._applyDev();
  }
  /* Einstellungen nur für dieses Gerät (Größe, Menü, Ruhemodus): im Browser gespeichert, nicht im Benutzerprofil, weil Handy und Wandtablet verschieden sein sollen */
  _dev(k, d) { try { const v = localStorage.getItem(`lumora_dev_${k}`); return v === null ? d : v; } catch (_) { return d; } }
  _devSet(k, v) { try { if (v === '' || v === null || v === undefined) localStorage.removeItem(`lumora_dev_${k}`); else localStorage.setItem(`lumora_dev_${k}`, String(v)); } catch (_) { /* privater Modus */ } }
  _scale() {
    if (this._edit) return 1; /* beim Verschieben müssen Bildschirm- und Elementkoordinaten übereinstimmen */
    const v = this._dev('scale', '100');
    if (v === 'auto') return this._isTab() ? (window.innerHeight < 520 ? 0.9 : 1) : autoScale(window.innerWidth, window.innerHeight);
    const n = Number(v); return [80, 90, 100, 110, 120].includes(n) ? n / 100 : 1;
  }
  /* zoom skaliert auch die Pixelhöhe: Höhe und Breite deshalb durch den Faktor teilen, damit die Karte den Platz genau füllt */
  _appStyle() {
    const z = this._scale(); const H = this.clientHeight; const W = this.clientWidth;
    return z !== 1 && H > 0 && W > 0 ? `;zoom:${z};height:${Math.floor(H / z)}px;width:${Math.floor(W / z)}px` : '';
  }
  /* Tablet-Ansicht (Einstellung dieses Geräts): Automatisch, Standard oder Tablet; beim Bearbeiten immer Standard, weil dort Ziehen und Anordnen gebraucht wird */
  _isTab() {
    if (this._edit) return false;
    const v = this._dev('layout', 'auto'); if (v === 'std') return false; if (v === 'tab') return true;
    let touch = false; try { touch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (_) { /* ohne matchMedia */ }
    return isTabScreen(window.innerWidth, window.innerHeight, touch);
  }
  _applyTab() {
    const tab = this._isTab(); this._lastTab = tab;
    if (tab) this.setAttribute('data-tab', ''); else if (this.removeAttribute) this.removeAttribute('data-tab');
    /* Menü: Auf dem Tablet standardmäßig seitlich (spart Höhe), solange nichts anderes gewählt wurde */
    if (this._dev('nav', tab ? 'side' : 'bottom') === 'side') this.setAttribute('data-nav', 'side'); else if (this.removeAttribute) this.removeAttribute('data-nav');
  }
  _applyDev() {
    this._applyTab();
    this._idleInit();
  }
  _idleSec() { return Number(this._dev('idle', '0')) || 0; }
  _idleInit() {
    clearTimeout(this._idT);
    if (!this._idleSec()) { this._still(false); this._idleOff(); return; }
    if (!this._idOn && typeof window.addEventListener === 'function') {
      this._idOn = () => this._wake();
      this._idVis = () => (document.hidden ? this._still(true) : this._wake());
      ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((e) => window.addEventListener(e, this._idOn, { passive: true }));
      document.addEventListener('visibilitychange', this._idVis);
    }
    this._wake();
  }
  _idleOff() {
    if (!this._idOn) return;
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((e) => window.removeEventListener(e, this._idOn));
    document.removeEventListener('visibilitychange', this._idVis);
    this._idOn = this._idVis = null;
  }
  _wake() {
    clearTimeout(this._idT);
    if (this._stillOn) this._still(false);
    const s = this._idleSec(); if (s) this._idT = setTimeout(() => this._still(true), s * 1000);
  }
  _still(on) {
    this._stillOn = !!on;
    if (on) this.setAttribute('data-still', ''); else if (this.removeAttribute) this.removeAttribute('data-still');
  }
  getCardSize() { return 12; }
  connectedCallback() {
    Fx.attach(this);
    this._idleInit();
    /* Größe „Automatisch“ oder feste Größe: bei Drehen oder Größenänderung neu berechnen (nicht, solange ein Dialog offen ist) */
    this._rz = () => {
      if (this._sheet || (this._lastZ === 1 && this._scale() === 1 && this._lastTab === this._isTab())) return;
      clearTimeout(this._rzt); this._rzt = setTimeout(() => { this._sig = ''; this._render(); }, 250);
    };
    window.addEventListener('resize', this._rz);
    this._tick = setInterval(() => {
      this._tk = (this._tk || 0) + 1; if (this._tk % 2 === 0) this._refreshCams();
      if (this._edit || this._dg) return;
      const el = this.shadowRoot.querySelector('.note-t');
      const al = this._hass ? this._noteAl(this._alerts()) : [];
      if (el && al.length > 1) { this._ai = (this._ai + 1) % al.length; el.textContent = al[this._ai].text; if (el.parentElement) el.parentElement.className = `note sv${al[this._ai].sev}`; }
    }, 5000);
    this._tkA = setInterval(() => { /* Alexa-Timer: Countdown jede Sekunde nachführen, ohne neu zu zeichnen */
      const r = this.shadowRoot; if (!r) return;
      r.querySelectorAll('.axc[data-end]').forEach((el) => { const l = Number(el.dataset.end) - Date.now(); el.textContent = axFmt(l > 0 ? l : 0); });
    }, 1000);
  }
  disconnectedCallback() { clearTimeout(this._budT); clearTimeout(this._idT); clearTimeout(this._rzt); this._idleOff(); if (this._rz) window.removeEventListener('resize', this._rz); clearInterval(this._tick); clearInterval(this._tkA); clearTimeout(this._fpr); this._doorHide(); Fx.detach(this); }

  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    this._embHass(h); this._slgHass(h);
    if (first) this._load();
    if (this._loaded) this._notifyAlerts();
    if (this._loaded) this._doorCheck();
    if (this._loaded) this._budCheck();
    if (!this._loaded || ['add', 'srcpick', 'quick', 'cc', 'emb', 'dv', 'dvadd', 'dvmain', 'dvpick', 'dbpick', 'look', 'lkblk', 'lkpick', 'lkcards', 'vis', 'vispick'].includes(this._sheet) || this._drag || this._dg || this._edit) return;
    if (this._down && this._edit) { this._pend = true; return; }
    if (this._plFocus()) return;
    this._fxUpdate();
    const sig = this._signature();
    if (sig !== this._sig) {
      this._sig = sig;
      clearTimeout(this._rt);
      this._rt = setTimeout(() => this._renderIdle(), 200);
    }
  }
  /* Automatische Neuaufbauten (Sensor-Änderung, Minutentakt) warten, bis nicht mehr gescrollt oder getippt wird, sonst springt die Ansicht */
  _renderIdle() {
    if (Date.now() - (this._scAt || 0) < 600 && (this._idleTries = (this._idleTries || 0) + 1) < 25) { clearTimeout(this._rt); this._rt = setTimeout(() => this._renderIdle(), 400); return; }
    this._idleTries = 0; this._render();
  }
  _signature() {
    const h = this._hass;
    if (this._view === 'cams') return ['cams', this._live || '', this._sheet, this._edit, this._set.ptz.cam, this._ptzCam(), this._set.hidden.join(), (this._set.order.cams || []).join(), Object.values(h.states).filter((x) => dom(x.entity_id) === 'camera').map((x) => x.entity_id + (x.state === 'unavailable' ? 'x' : '') + (x.attributes.entity_picture || '')).join()].join('|'); const parts = [this._view, this._live || '', this._floor, this._area, this._sheet, this._edit, (this._live ? 0 : Math.floor(Date.now() / 60000)), this._set.pinned.length, this._set.hidden.length, this._set.hiddenAreas.length, JSON.stringify(this._set.look), JSON.stringify(this._set.camW)];
    const cuSet = new Set(this._set.custom.map((x) => x.entity));
    const doms = ['weather', 'light', 'media_player', 'vacuum', 'person', 'alarm_control_panel', 'lock', 'binary_sensor', 'camera', 'switch', 'cover', 'climate', 'fan'];
    for (const id in h.states) {
      const d = dom(id);
      if (d === 'camera' && this._view === 'cams') continue;
      if (doms.includes(d)) { const s = h.states[id]; parts.push(id + s.state + (d === 'climate' ? `${s.attributes.current_temperature}/${s.attributes.temperature}/${s.attributes.hvac_action}` : '')); }
      else if (this._view === 'rooms' && d === 'sensor') parts.push(id + h.states[id].state);
      else if (this._view === 'home' && this._set.look.layout === 'tiles' && d === 'sensor' && ['temperature', 'humidity'].includes(h.states[id].attributes.device_class)) parts.push(id + h.states[id].state);
      else if (d === 'sensor' && (h.states[id].attributes.warning_count !== undefined || h.states[id].attributes.is_ice_warning !== undefined)) parts.push(id + h.states[id].state + h.states[id].attributes.warning_count);
      else if (id.startsWith('sensor.room_climate_')) parts.push(id + h.states[id].state + h.states[id].attributes.mold_risk);
      else if (this._auto().tracked.has(id)) parts.push(id + h.states[id].state);
      else if (cuSet.has(id) || this._set.pinned.some((p) => p.entity === id)) parts.push(id + h.states[id].state);
    }
    for (const iv of this._dvAll()) { try { const m = this._dvMap(iv); parts.push(iv.main + (h.states[iv.main] ? h.states[iv.main].state + (h.states[iv.main].attributes.fan_speed || '') + (DEVTPL[iv.type].attrSig ? h.states[iv.main].last_updated : '') : '')); Object.values(m).forEach((x) => { if (x && h.states[x]) parts.push(x + h.states[x].state + (h.states[x].attributes.color_hex || '') + (h.states[x].attributes.humidex_felt === undefined ? '' : h.states[x].attributes.humidity)); }); } catch (_) { /* ignore */ } }
    if (this._dvAll().some((x) => x.type === 'packstation')) { for (const id in h.states) if (PS_RE.test(id)) parts.push(id + h.states[id].state); }
    if (this._dvAll().some((x) => x.type === 'waste')) parts.push(`wc${new Date().toDateString()}${new Date().getHours()}`);
    if (this._dvAll().some((x) => x.type === 'bfs')) { parts.push(`bfs${BFS.t}${BFS.busy ? 1 : 0}`); for (const id in h.states) if (/^sensor\..*_gamma_odl_1h$/.test(id)) parts.push(id + h.states[id].state); }
    if (this._dvAll().some((x) => x.type === 'elf')) parts.push(`elf${new Date().toDateString()}${this._elfOff || 0}${this._elfOpen ? 1 : 0}`);
    if (['home', 'more', 'rooms'].includes(this._view)) { parts.push(this._plSig()); parts.push(this._prSig()); }
    if (!this._bd || Date.now() - this._bd.t > 30000) this._bd = { t: Date.now(), s: this._batteries().map((x) => x.id + x.v).join() + '|' + this._offline().map((x) => x.did).join() };
    parts.push(this._bd.s);
    parts.push('sn' + this._snoozed().length); parts.push(this._visSig()); parts.push(this._qhlSig()); parts.push(this._chipSig());
    for (const id of ['input_text.advent_geoffnet', 'input_text.advent_gefunden', 'input_boolean.advent_testmodus']) if (h.states[id]) parts.push(id + h.states[id].state);
    parts.push(this._fpSig());
    if (this._view === 'rooms') { const sn = h.states['sun.sun']; parts.push(`hero${sn ? sn.state : ''}${new Date().getHours()}${new Date().getDate()}`); }
    return parts.join('|');
  }

  _fxUpdate(force) {
    const now = Date.now(); if (!force && now - (this._fxAt || 0) < 4000) return;
    this._fxAt = now; const h = this._hass; if (!h || !this._loaded) return;
    const s = this._set.fx; const act = {};
    const still = s.respect && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (s.on && !still) {
      const dt = fxDate(new Date(now)); const sunE = h.states['sun.sun'];
      const dark = sunE ? sunE.state === 'below_horizon' : (new Date(now).getHours() < 7 || new Date(now).getHours() >= 18);
      const put = (k, ok, v) => { const c = s.e[k]; if (c.m !== 'off' && ok) act[k] = { dur: c.d, v }; };
      const wx = this._wx(); const m = s.e.weather.m;
      const MAP = { rainy: 'rain', pouring: 'pouring', snowy: 'snow', 'snowy-rainy': 'snowy-rainy', hail: 'hail', lightning: 'lightning', 'lightning-rainy': 'lightning-rainy', fog: 'fog', cloudy: 'cloud', partlycloudy: 'cloud', exceptional: 'storm', sunny: dark ? '' : 'sun' };
      const TEST = { rain: 'rain', snow: 'snow', storm: 'storm', fog: 'fog' };
      const wv = TEST[m] || (m === 'auto' && wx ? MAP[wx.state] || '' : '');
      put('weather', !!wv && !(this._calm() && m === 'auto' && /cloud|fog/.test(wv)), wv);
      put('night', s.e.night.m === 'on' || dark, '');
      put('autumn', s.e.autumn.m === 'on' || dt.autumn, '');
      put('halloween', s.e.halloween.m === 'on' || dt.halloween, '');
      put('christmas', s.e.christmas.m === 'on' || dt.christmas, '');
    }
    Fx.set(act, s.level);
  }

  async _load() {
    let mine = null;
    try {
      const r = await this._hass.callWS({ type: 'frontend/get_user_data', key: KEY });
      if (r && r.value) mine = r.value;
    } catch {
      try { const j = localStorage.getItem(KEY); if (j) mine = JSON.parse(j); } catch (_) { /* ignore */ }
    }
    const base = this._cfg && this._cfg.layout && this._cfg.shared !== false ? this._cfg.layout : null;
    /* Jeder Benutzer darf bearbeiten: eigene Einstellungen haben Vorrang, sonst gilt das veröffentlichte Gruppenlayout */
    this._hasBase = !!base;
    /* Wurde das Gruppenlayout nach den eigenen Einstellungen veröffentlicht, gilt es (Stempel _pub/_base) */
    const bp = base ? (base._pub || 0) : 0; const useMine = !!mine && (!base || (mine._base || 0) >= bp);
    const pick = useMine ? mine : base;
    if (pick) { this._set = merge(pick); if (!useMine) this._set._base = bp; }
    this._loaded = true; this._applyLook(); this._sig = this._signature(); this._fxUpdate(true); this._render(); this._budCheck();
  }
  async _save() {
    this._applyLook(); this._fxUpdate(true);
    try { localStorage.setItem(KEY, JSON.stringify(this._set)); } catch (_) { /* ignore */ }
    try { await this._hass.callWS({ type: 'frontend/set_user_data', key: KEY, value: this._set }); } catch (_) { /* ignore */ }
  }

  /* Eigene Einstellungen verwerfen, danach gilt wieder das veröffentlichte Gruppenlayout */
  async _resetMine() {
    const base = this._cfg && this._cfg.layout; if (!base) return;
    this._set = merge(base); this._set._base = base._pub || 0; this._applyLook();
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    try { await this._hass.callWS({ type: 'frontend/set_user_data', key: KEY, value: null }); } catch { /* ignore */ }
    this._msg = 'Zurückgesetzt: Es gilt wieder das Gruppenlayout.'; this._sig = ''; this._render();
  }

  /* ---------- Daten ---------- */
  _areaOf(id) {
    const h = this._hass; const r = h.entities && h.entities[id];
    if (!r) return null;
    return r.area_id || (r.device_id && h.devices && h.devices[r.device_id] && h.devices[r.device_id].area_id) || null;
  }
  _aname(id) { const a = this._hass.areas && this._hass.areas[id]; return a ? a.name : ''; }
  _state(st) {
    let r; try { r = this._hass.formatEntityState ? this._hass.formatEntityState(st) : st.state; } catch { r = st.state; }
    return r === st.state ? human(r) : r;
  }
  _icon(st) {
    const a = st.attributes; const d = dom(st.entity_id); const on = !INACTIVE.includes(st.state);
    if (a.icon) return a.icon;
    const dc = a.device_class;
    if ((d === 'binary_sensor' || d === 'sensor') && DC_ICON[dc]) return Array.isArray(DC_ICON[dc]) ? DC_ICON[dc][on ? 0 : 1] : DC_ICON[dc];
    if (d === 'light') return on ? 'mdi:lightbulb' : 'mdi:lightbulb-outline';
    if (d === 'cover') return st.state === 'open' ? 'mdi:window-shutter-open' : 'mdi:window-shutter';
    if (d === 'lock') return st.state === 'unlocked' ? 'mdi:lock-open' : 'mdi:lock';
    if (d === 'button' || d === 'input_button') { const nm = NAME_ICON.find(([re]) => re.test(`${st.entity_id} ${a.friendly_name || ''}`)); if (nm) return nm[1]; }
    return DOM_ICON[d] || 'mdi:circle-outline';
  }
  _alerts() {
    const h = this._hass; const s = this._set; const out = []; const seen = new Set();
    for (const id in h.states) {
      const st = h.states[id]; const d = dom(id);
      if (d !== 'binary_sensor' && d !== 'alarm_control_panel' && d !== 'lock') continue;
      const reg = h.entities && h.entities[id];
      if (isHid(reg)) continue;
      if (s.excludeEntities.includes(id)) continue;
      const area = this._areaOf(id);
      if (area && s.excludeAreas.includes(area)) continue;
      const nm = st.attributes.friendly_name || id;
      const where = area ? this._aname(area) : cleanName(nm);
      let a = null;
      if (d === 'alarm_control_panel') {
        if (s.alerts.alarm && ['triggered', 'pending'].includes(st.state)) a = { sev: 0, text: st.state === 'triggered' ? 'Alarm ausgelöst' : 'Alarm wartet', icon: 'mdi:shield-alert', k: id };
      } else if (d === 'lock') {
        if (s.alerts.lock && st.state === 'unlocked') a = { sev: 1, text: `${nm} entsperrt`, icon: 'mdi:lock-open', k: id };
      } else if (st.state === 'on') {
        const dc = st.attributes.device_class;
        if (['smoke', 'gas', 'carbon_monoxide', 'moisture'].includes(dc) && s.alerts.smoke) a = { sev: 0, text: `${dc === 'smoke' ? 'Rauch' : dc === 'moisture' ? 'Wasser' : 'Gas'}: ${where}`, icon: this._icon(st), k: id };
        else if (['door', 'garage_door', 'opening'].includes(dc) && s.alerts.door) a = { sev: 1, text: `${nm} offen`, icon: this._icon(st), k: id };
        else if (dc === 'window' && s.alerts.window) a = { sev: 1, text: `${nm} offen`, icon: this._icon(st), k: id };
        else if (['motion', 'occupancy', 'moving', 'presence'].includes(dc) && s.alerts.motion) {
          const key = 'm:' + where; if (seen.has(key)) continue; seen.add(key);
          a = { sev: 2, text: `Bewegung: ${where}`, icon: 'mdi:motion-sensor', k: id, motion: where };
        }
      }
      if (a) out.push({ ...a, id, since: st.last_changed });
    }
    if (s.alerts.weather) out.push(...this._warnAlerts());
    if (s.alerts.climate) out.push(...this._climAlerts());
    const now = Date.now(); const sn = s.snooze || {};
    return out.filter((a) => !(sn[a.id] > now)).sort((x, y) => x.sev - y.sev);
  }
  _ntfOpts(k) {
    const h = this._hass;
    if (k === 'push') return [''].concat(Object.keys((h.services && h.services.notify) || {}).filter((x) => !['send_message', 'persistent_notification'].includes(x)).sort());
    if (k === 'tts') return [''].concat(Object.keys(h.states).filter((id) => dom(id) === 'media_player').sort());
    return [0, 1, 2];
  }
  _ntfRows() {
    const n = this._set.notify; const nm = (id) => (id && this._hass.states[id] && this._hass.states[id].attributes.friendly_name) || id;
    const row = (k, l, v) => `<div class="row"><div class="t"><b>${l}</b></div><button class="${v === 'Aus' ? '' : 'sel'}" data-act="ntf" data-k="${k}">${esc(v)}</button></div>`;
    return row('push', 'Push-Nachricht', n.push ? `notify.${n.push}` : 'Aus') + row('tts', 'Ansage auf Lautsprecher', n.tts ? nm(n.tts) : 'Aus') + row('min', 'Ab Schweregrad', ['Kritisch', 'Warnung', 'Alle'][n.min] || 'Kritisch') + '<div class="empty" style="padding:6px 0;font-size:12px">Wirkt nur, solange Lumora geöffnet ist (z. B. am Wandtablet).</div>';
  }
  _snoozed() {
    const now = Date.now(); const sn = this._set.snooze || {};
    return Object.keys(sn).filter((id) => sn[id] > now).map((id) => ({ id, until: sn[id], name: (this._hass.states[id] && this._hass.states[id].attributes.friendly_name) || id }));
  }
  /* Neue Meldungen per Push (notify.*) und/oder Ansage (tts.speak) melden; beim ersten Durchlauf nur merken */
  _notifyAlerts() {
    const n = this._set.notify; if (!n || (!n.push && !n.tts)) return;
    const now = Date.now(); if (now - (this._ntAt || 0) < 10000) return; this._ntAt = now;
    const h = this._hass; let seen = {};
    try { seen = JSON.parse(localStorage.getItem('lumora_notified') || '{}'); } catch { seen = {}; }
    const first = !this._ntInit; this._ntInit = true;
    const cur = {}; const fresh = [];
    this._alerts().filter((a) => a.id && a.sev <= n.min).forEach((a) => { const k = `${a.id}|${a.text}`; cur[k] = seen[k] || now; if (!seen[k] && !first) fresh.push(a); });
    try { localStorage.setItem('lumora_notified', JSON.stringify(cur)); } catch { /* ignore */ }
    if (!fresh.length) return;
    const msg = fresh.map((a) => a.text).join('. ');
    if (n.push) Promise.resolve(h.callService('notify', n.push, { title: 'Lumora', message: msg })).catch(() => {});
    const tts = Object.keys(h.states).find((id) => dom(id) === 'tts');
    if (n.tts && tts) Promise.resolve(h.callService('tts', 'speak', { entity_id: tts, media_player_entity_id: n.tts, message: msg })).catch(() => {});
  }
  _climAlerts() {
    const h = this._hass; const s = this._set; const out = []; const T = {
      schimmelrisiko: [1, 'Schimmelrisiko', 'mdi:mushroom-outline'], fenster_schliessen: [1, 'Fenster schließen', 'mdi:window-closed'],
      lueften_jetzt: [2, 'Jetzt lüften', 'mdi:window-open-variant'], rollladen_schliessen: [2, 'Rollladen schließen', 'mdi:blinds'], heizung_herunterregeln: [2, 'Heizung herunterregeln', 'mdi:radiator-off'],
    };
    const moldRooms = new Set();
    for (const id in h.states) {
      const st = h.states[id];
      const m = /^binary_sensor\.room_climate_(.+?)_(schimmelrisiko|fenster_schliessen|lueften_jetzt|rollladen_schliessen|heizung_herunterregeln)$/.exec(id);
      if (m) {
        if (st.state !== 'on' || s.excludeEntities.includes(id)) continue;
        const area = this._areaOf(id); if (area && s.excludeAreas.includes(area)) continue;
        const room = area ? this._aname(area) : m[1]; const t = T[m[2]];
        if (m[2] === 'schimmelrisiko') moldRooms.add(room);
        out.push({ sev: t[0], text: `${t[1]}: ${room}`, icon: t[2], k: id, id, since: st.last_changed });
      } else if (/^sensor\.room_climate_.+_recommendation$/.test(id) && st.attributes.mold_risk === 'high' && !s.excludeEntities.includes(id)) {
        const room = st.attributes.room_name || cleanName(st.attributes.friendly_name);
        if (moldRooms.has(room)) continue;
        out.push({ sev: 1, text: `Schimmelrisiko hoch: ${room}`, icon: 'mdi:mushroom-outline', k: id, id, since: st.last_changed });
      }
    }
    const day = h.states[this._inf().day];
    if (!out.length && this._ok(day) && day.attributes.has_actions && !s.excludeEntities.includes(day.entity_id)) (day.attributes.actions || []).forEach((t, i) => out.push({ sev: 2, text: String(t), icon: 'mdi:home-thermometer-outline', k: `${day.entity_id}:${i}`, id: day.entity_id, since: day.last_changed }));
    return out;
  }
  /* Lüften steht nur einmal da: als Zeile im Hausstatus (Kachel-Startseite) oder, ohne Hausstatus, als eine Zeile; die Einzelmeldungen „Jetzt lüften: Raum“ erscheinen dann nicht noch einmal als Hinweiszeile */
  _isVentAlert(a) { return !!a && (/^binary_sensor\.room_climate_.+_lueften_jetzt$/.test(a.id || '') || (!!a.id && a.id === this._inf().day && /lüften/i.test(a.text || ''))); }
  _ventRec() { const st = this._hass.states[this._inf().vent]; return this._ok(st) && !['keep_windows_closed', 'unknown'].includes(st.state); }
  _noteAl(al) { return this._ventRec() ? al.filter((a) => !this._isVentAlert(a)) : al; }
  _vent(inCard) {
    const st = this._hass.states[this._inf().vent]; if (!this._ok(st)) return '';
    const a = st.attributes; const calm = ['keep_windows_closed', 'unknown'].includes(st.state);
    const rooms = (a.recommended_rooms || []).length ? `Zuerst: ${a.recommended_rooms.join(', ')}` : '';
    const win = a.next_window && a.next_window.available && !(this._calm() && /recommended/.test(st.state)) ? `Nächstes Fenster ${a.next_window.label}` : '';
    const dur = a.duration_minutes && /recommended/.test(st.state) && !String(a.title || '').includes(`${a.duration_minutes} Min`) ? ` · ${a.duration_minutes} min` : '';
    const cls = a.color === 'red' ? 'bad' : a.color === 'orange' || a.color === 'yellow' ? 'warn' : '';
    return `<div class="vent ${cls}${inCard ? ' in' : ''}" data-act="info" data-id="${st.entity_id}"><ha-icon icon="${calm ? 'mdi:window-closed-variant' : 'mdi:window-open-variant'}"></ha-icon><div><b>${esc(a.title || st.state)}${dur}</b><span>${esc([rooms, win].filter(Boolean).join(' · ') || a.reason || '')}</span></div></div>`;
  }
  _chipOn(k) { const v = this._set.chips[k]; return v === undefined ? true : v; }
  /* Opt-in (Design): Karten, Chips und Kacheln von Geräten, die gerade nicht erreichbar sind, ausblenden (nicht im Bearbeiten-Modus) */
  _ua(id) { if (!this._set.look.hideUnavail || this._edit) return false; const st = this._hass.states[id]; return !!st && st.state === 'unavailable'; }
  _cands(k, loose) {
    const d = SLOTS[k]; const h = this._hass; const out = [];
    for (const id in h.states) {
      if (!d.d.includes(dom(id))) continue;
      const r = h.entities && h.entities[id]; if (isHid(r)) continue;
      const st = h.states[id]; const a = st.attributes || {};
      if (d.dc && a.device_class !== d.dc) continue;
      const txt = norm(`${id} ${a.friendly_name || ''}`);
      const unit = String(a.unit_of_measurement || '');
      let ok = !(d.at && a[d.at] === undefined) && !(d.u && !d.u.test(unit)) && (!d.re || d.re.test(txt)) && !(d.no && d.no.test(txt));
      if (ok && !loose && !d.any && ['unavailable', 'unknown', ''].includes(st.state)) ok = false;
      if (!ok && !loose) continue;
      out.push({ id, ok, pri: d.pri && d.pri.test(txt) ? 1 : 0, name: a.friendly_name || id });
    }
    return out.sort((x, y) => (y.ok - x.ok) || (y.pri - x.pri) || x.id.length - y.id.length || x.id.localeCompare(y.id));
  }
  _auto() {
    const now = Date.now(); if (this._ac && now - this._ac.t < 30000) return this._ac;
    const h = this._hass; const v = {}; const tracked = new Set();
    if (h) {
      Object.keys(SLOTS).forEach((k) => { const c = this._cands(k, false)[0]; if (c) { v[k] = c.id; tracked.add(c.id); } });
      const travel = []; const trains = []; const appls = [];
      Object.values(h.states).forEach((st) => {
        const a = st.attributes || {}; const id = st.entity_id; if (dom(id) !== 'sensor') return;
        if (a.route !== undefined && a.distance !== undefined && a.duration !== undefined && parseFloat(st.state) > 0) { travel.push([cleanName(a.friendly_name) || id, id]); tracked.add(id); }
        else if (Array.isArray(a.trips)) { trains.push([cleanName(a.friendly_name) || id, id]); tracked.add(id); }
        const m = /^sensor\.(.+)_zustand$/.exec(id);
        if (m) { const ty = APPL_TYPES.find((t) => t.re.test(norm(`${id} ${a.friendly_name || ''}`))); if (ty) { appls.push({ base: `sensor.${m[1]}`, title: ty.title, icon: ty.icon, hint: ty.hint }); ['zustand', 'programm', 'fortschritt', 'verbleibende_zeit'].forEach((x) => tracked.add(`sensor.${m[1]}_${x}`)); } }
      });
      travel.sort((x, y) => x[0].localeCompare(y[0], 'de')); trains.sort((x, y) => x[0].localeCompare(y[0], 'de'));
      this._ac = { t: now, v, travel, trains, appls, tracked };
      const acA = this._acxFor(v.printer_status); if (acA) Object.values(acA).forEach((x) => tracked.add(x));
      const ps = v.printer_status && /^sensor\.(.+)_print_status$/.exec(v.printer_status);
      if (ps) ['print_progress', 'print_time_left', 'nozzle_temperature', 'bed_temperature', 'working_layer', 'total_layers', 'used_material_length'].forEach((x) => tracked.add(`sensor.${ps[1]}_${x}`));
      return this._ac;
    }
    return { t: 0, v, travel: [], trains: [], appls: [], tracked };
  }
  _acxFor(sid) {
    const h = this._hass; const reg = (h && h.entities) || {}; const r = sid && reg[sid];
    if (!r || r.platform !== 'anycubic_cloud') return null;
    const C = this._acC; const now = Date.now();
    if (C && C.sid === sid && now - C.t < 20000) return C.v;
    const dv = h.devices || {}; const pd = r.device_id; const own = []; const all = [];
    for (const id in reg) {
      const e = reg[id]; if (!e || e.platform !== 'anycubic_cloud' || e.hidden || !h.states[id]) continue;
      all.push(id);
      if (!pd || e.device_id === pd || (dv[e.device_id] && dv[e.device_id].via_device_id === pd)) own.push(id);
    }
    const txt = (id) => norm(`${id} ${h.states[id].attributes.friendly_name || ''}`);
    const find = (def) => {
      const [tk, d, re, no] = def;
      for (const ids of [own, all]) {
        const hit = ids.filter((id) => dom(id) === d && reg[id].translation_key === tk);
        const pool = hit.length ? hit : ids.filter((id) => dom(id) === d && !reg[id].translation_key && re.test(txt(id)) && !(no && no.test(txt(id))));
        if (pool.length) return pool.find((id) => !['unavailable', 'unknown'].includes(h.states[id].state)) || pool[0];
      }
      return null;
    };
    const v = {}; for (const k in AC_MAP) { const id = find(AC_MAP[k]); if (id) v[k] = id; }
    v.status = sid; this._acC = { sid, t: now, v };
    return v;
  }
  _acx() { const sid = this._slot('printer_status'); return sid ? this._acxFor(sid) : null; }
  _slot(k) {
    const c = this._cfg || {};
    const ov = k.startsWith('e_') ? (c.energy && c.energy[k.slice(2)]) : ((c.extras && c.extras[k]) || (c.info && c.info[k]));
    if (ov) return ov;
    const ch = this._set.sources[k]; if (ch === '-') return null; if (ch) return ch;
    if (this._pdv && k in this._pdv) return this._pdv[k];
    if (k.startsWith('printer_') && !['printer_status', 'printer_plug', 'printer_plugw', 'printer_boxt', 'printer_boxh', 'printer_time'].includes(k)) {
      const A = this._acx(); if (A) return A[k.slice(8)] || null;
      const st = this._slot('printer_status'); const m = st && /^sensor\.(.+)_print_status$/.exec(st); if (!m) return null;
      const p = m[1]; const st0 = this._hass.states;
      const map = { printer_progress: `sensor.${p}_print_progress`, printer_left: `sensor.${p}_print_time_left`, printer_nozzle: `sensor.${p}_nozzle_temperature`, printer_bed: `sensor.${p}_bed_temperature`,
        printer_pause: `button.${p}_pause_print`, printer_resume: `button.${p}_resume_print`, printer_stop: `button.${p}_stop_print`,
        printer_bedt: `number.${p}_bed_target`, printer_nozt: `number.${p}_nozzle_target`, printer_tune: `number.${p}_print_tuning`,
        printer_layer: `sensor.${p}_working_layer`, printer_layers: `sensor.${p}_total_layers`, printer_mat: `sensor.${p}_used_material_length`, printer_prev: `image.${p}_current_print_preview` };
      if (map[k]) return st0[map[k]] ? map[k] : null;
      if (k === 'printer_cam') return Object.keys(st0).find((i) => i.startsWith(`camera.${p}`)) || null;
      return null;
    }
    return this._auto().v[k] || null;
  }
  _inf() {
    const c = (this._cfg && this._cfg.info) || {}; const a = this._auto();
    return { vent: this._slot('vent'), day: this._slot('day'), ice: this._slot('ice'), bike: this._slot('bike'), pollen: this._slot('pollen'), travel: c.travel || a.travel, trains: c.trains || a.trains };
  }
  _ok(st) { return !!st && !['unavailable', 'unknown', ''].includes(st.state); }
  _ice() {
    const h = this._hass; let st = h.states[this._inf().ice];
    if (!st) st = Object.values(h.states).find((x) => x.attributes && x.attributes.is_ice_warning !== undefined);
    return st ? { id: st.entity_id, warn: st.attributes.is_ice_warning === true, possible: st.attributes.is_ice_possible === true } : null;
  }
  /* DWD-Zusatzwerte: { wx, s: {pop, fog, gust, ...} } oder null, wenn keine dwd_weather-Station (oder manuell gewählte Station) mit Sensoren gefunden wird */
  /* Haupt-Wetter: Karten-Einstellung weather, sonst die erste Wetter-Entität, die nicht vom DWD kommt (z. B. met.no). Fehlende Werte (Temperatur, Feuchte, Wind, Sicht …) ergänzt die DWD-Entität */
  _wx() {
    const h = this._hass; const reg = h.entities || {}; const all = Object.keys(h.states).filter((id) => dom(id) === 'weather');
    if (!all.length) return null;
    const isD = (id) => !!(reg[id] && reg[id].platform === 'dwd_weather') || /dwd/i.test((h.states[id].attributes || {}).attribution || '');
    const pref = this._cfg && this._cfg.weather; const main = (pref && h.states[pref] && pref) || all.find((id) => !isD(id)) || all[0];
    const dw = all.find((id) => id !== main && isD(id)); const m = h.states[main];
    return mergeWx(m, dw ? h.states[dw] : null);
  }
  _dwd() {
    const now = Date.now(); if (this._dw && now - this._dw.t < 15000) return this._dw.v;
    const h = this._hass; const reg = h.entities || {}; const ov = (this._set.sources || {}).dwd_wx; let v = null;
    if (ov !== '-') {
      const wid = ov || Object.keys(h.states).find((id) => dom(id) === 'weather' && reg[id] && reg[id].platform === 'dwd_weather');
      const wx = wid && h.states[wid];
      if (wx) {
        const dev = reg[wid] && reg[wid].device_id; const base = `sensor.${wid.slice(8)}_`; const s = {}; let n = 0;
        for (const id in h.states) {
          if (dom(id) !== 'sensor') continue; const r = reg[id];
          if (!((dev && r && r.device_id === dev) || id.startsWith(base)) || isHid(r)) continue;
          const k = Object.keys(DWDK).find((x) => !s[x] && DWDK[x].test(id)); if (!k || !this._ok(h.states[id])) continue;
          s[k] = h.states[id]; n++;
        }
        if (n) v = { wx, s };
      }
    }
    this._dw = { t: now, v }; return v;
  }
  _dwdN(st) { const n = st ? parseFloat(st.state) : NaN; return isNaN(n) ? null : n; }
  _dwdKmh(st) { const n = this._dwdN(st); return n === null ? null : dwdKmh(n, st.attributes.unit_of_measurement); }
  /* Chips nur bei Bedarf: Regen, Nebel, Böen, Brandgefahr (nur im Sommerhalbjahr) */
  _dwdPills() {
    const d = this._dwd(); if (!d) return ''; const S = d.s; const out = [];
    const pill = (st, icon, txt, warn) => out.push(`<button class="pill ${warn ? 'warn' : ''}" data-act="info" data-id="${st.entity_id}"><ha-icon icon="${icon}"></ha-icon>${esc(txt)}</button>`);
    const pop = this._dwdN(S.pop); if (pop !== null && pop >= 30) pill(S.pop, 'mdi:weather-rainy', `Regen ${Math.round(pop)} %`, pop >= 70);
    const fog = this._dwdN(S.fog); const vis = this._dwdN(S.vis);
    const visKm = vis === null ? null : (/^m$/i.test(S.vis.attributes.unit_of_measurement || '') ? vis / 1000 : vis);
    if ((fog !== null && fog >= 40) || (visKm !== null && visKm < 1)) pill(S.fog || S.vis, 'mdi:weather-fog', fog !== null && fog >= 40 ? `Nebel ${Math.round(fog)} %` : `Sicht ${this._de(visKm, 1)} km`, visKm !== null && visKm < 0.5);
    const g = this._dwdKmh(S.gust); if (g !== null && g >= 40) pill(S.gust, 'mdi:weather-windy', `Böen ${Math.round(g)} km/h`, g >= 60);
    if (dwdSeason()) [['wf', 'Waldbrand', 'mdi:fire-alert'], ['gf', 'Graslandbrand', 'mdi:grass']].forEach(([k, l, ic]) => { const x = this._dwdN(S[k]); if (x !== null && x >= 3) pill(S[k], ic, `${l}: ${DWD_IDX[Math.min(5, Math.round(x))]}`, x >= 4); });
    return out.join('');
  }
  /* Detailkarte im Tab Mehr */
  _dwdCard() {
    const d = this._dwd(); if (!d) return ''; const S = d.s; const t = [];
    const tile = (l, v, st) => { if (v) t.push(`<div data-act="info" data-id="${st.entity_id}"><small>${l}</small><b>${esc(v)}</b></div>`); };
    const w = this._dwdKmh(S.wind); const g = this._dwdKmh(S.gust); const dr = this._dwdN(S.dir);
    const dn = dr === null ? '' : DWD_DIR[Math.round((((dr % 360) + 360) % 360) / 45) % 8];
    if (w !== null) tile('Wind', `${dn ? `${dn} ` : ''}${Math.round(w)} km/h${g !== null && g > w + 1 ? ` · Böen ${Math.round(g)}` : ''}`, S.wind);
    else if (g !== null) tile('Böen', `${Math.round(g)} km/h`, S.gust);
    const pop = this._dwdN(S.pop); const rn = this._dwdN(S.rain);
    if (pop !== null) tile('Regen', `${Math.round(pop)} %${rn !== null && rn > 0 ? ` · ${this._de(rn, 1)} mm/h` : ''}`, S.pop);
    else if (rn !== null && rn > 0) tile('Regen', `${this._de(rn, 1)} mm/h`, S.rain);
    const fog = this._dwdN(S.fog); if (fog !== null) tile('Nebel', `${Math.round(fog)} %`, S.fog);
    const vis = this._dwdN(S.vis); if (vis !== null) tile('Sicht', `${this._de(vis, 1)} ${S.vis.attributes.unit_of_measurement || 'km'}`, S.vis);
    const dw = this._dwdN(S.dew); if (dw !== null) tile('Taupunkt', `${this._de(dw, 1)} °C`, S.dew);
    const pr = this._dwdN(S.press); if (pr !== null) tile('Luftdruck', `${this._de(pr, 0)} hPa`, S.press);
    const sn = this._dwdN(S.sun); if (sn !== null) tile('Sonne heute', `${this._de(sn / 3600, 1)} h`, S.sun);
    const m = new Date().getMonth(); const uv = this._dwdN(S.uv); if (uv !== null && uv >= 1 && m >= 2 && m <= 9) tile('UV-Index', this._de(uv, 0), S.uv);
    if (dwdSeason()) [['wf', 'Waldbrand'], ['gf', 'Graslandbrand']].forEach(([k, l]) => { const x = this._dwdN(S[k]); if (x !== null) tile(l, `${DWD_IDX[Math.min(5, Math.max(1, Math.round(x)))]} (${Math.round(x)})`, S[k]); });
    if (!t.length) return '';
    const a = d.wx.attributes;
    return this._panel('mdi:weather-partly-cloudy', 'DWD-Details', a.station_name || a.friendly_name || '', '', `<div class="dvs">${t.join('')}</div>`, d.wx.entity_id);
  }
  _when(start, end) {
    const now = new Date(); const f = (d) => { const t = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === now.toDateString() ? t : `${d.toLocaleDateString('de-DE', { weekday: 'short' })} ${t}`; };
    const a = start ? new Date(start) : null; const b = end ? new Date(end) : null;
    if (a && a > now) return `ab ${f(a)}`; return b ? `bis ${f(b)}` : '';
  }
  _warns() {
    const h = this._hass; const out = []; const seen = new Set();
    const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim();
    for (const id in h.states) {
      const st = h.states[id]; const a = st.attributes || {}; const d = dom(id);
      if (d === 'sensor' && a.warning_count > 0) {
        for (let i = 1; i <= a.warning_count; i++) {
          const w = a[`warning_${i}`]; if (!w) continue;
          let title = clean(w.headline || w.event || 'Warnung').replace(/^amtliche\s+\S*warnung\s+vor\s+/i, '');
          if (title === title.toUpperCase()) title = title.charAt(0) + title.slice(1).toLowerCase();
          const key = title + w.start_time; if (seen.has(key)) continue; seen.add(key);
          const lv = w.level || 1;
          out.push({ kind: 'dwd', id, sev: lv >= 3 ? 0 : 1, title, sub: this._when(w.start_time, w.end_time), desc: clean(w.description).slice(0, 220), ins: '', icon: /frost|eis|glatt/i.test(title) ? 'mdi:snowflake-alert' : 'mdi:weather-cloudy-alert', since: st.last_changed });
        }
      } else if (d === 'binary_sensor' && st.state === 'on' && (a.headline || /warnung_\d+$/.test(id)) && (a.sender !== undefined || a.headline !== undefined)) {
        const sv = String(a.severity || '').toLowerCase();
        out.push({ kind: 'nina', id, sev: ['extreme', 'severe'].includes(sv) ? 0 : 1, title: clean(a.headline || a.friendly_name), sub: this._when(a.start, a.expires), desc: clean(a.description).slice(0, 220), ins: '', icon: 'mdi:alert-octagon-outline', since: st.last_changed });
      }
    }
    return out;
  }
  _warnAlerts() {
    const s = this._set; const out = [];
    this._warns().forEach((w) => { if (s.excludeEntities.includes(w.id)) return; out.push({ sev: w.sev, text: `${w.kind === 'nina' ? 'NINA' : 'DWD'}: ${w.title}${w.sub ? ` · ${w.sub}` : ''}`, icon: w.icon, k: w.id, id: w.id, since: w.since }); });
    const ice = this._ice();
    if (ice && ice.warn && !s.excludeEntities.includes(ice.id)) out.push({ sev: 1, text: 'Eisgefahr', icon: 'mdi:snowflake-alert', k: ice.id, id: ice.id, since: this._hass.states[ice.id].last_changed });
    return out;
  }
  /* Eigene Chips: frei gewählte Entitäten, optional nur sichtbar, solange sie aktiv sind (Einstellung unter Chips) */
  _pinChips() {
    const h = this._hass;
    return this._set.pinned.map((p) => {
      const st = h.states[p.entity]; if (!st || this._ua(p.entity)) return '';
      const idle = !!p.only && INACTIVE.includes(st.state);
      if (idle && !this._edit) return '';
      if (this._calm() && ['input_boolean', 'switch'].includes(dom(p.entity))) return '';
      if (!this._edit && this._isTab() && INACTIVE.includes(st.state)) return '';
      return `<button class="pill ${idle ? 'hid' : ''}" data-act="info" data-id="${esc(p.entity)}"><ha-icon icon="${this._icon(st)}"></ha-icon>${esc(st.attributes.friendly_name || p.entity)} · ${esc(this._state(st))}</button>`;
    }).join('');
  }
  _infoPills(al) {
    const h = this._hass; const inf = this._inf(); const out = []; const on = (k) => this._chipOn(k);
    if (on('warn')) this._warns().forEach((w) => out.push(`<button class="pill ${w.sev === 0 ? 'bad' : 'warn'}" data-act="warns"><ha-icon icon="${w.icon}"></ha-icon>${esc(w.title)}${w.sub ? ` · ${esc(w.sub)}` : ''}</button>`));
    const ice = this._ice();
    if (on('ice') && ice && (ice.warn || ice.possible)) out.push(`<button class="pill ${ice.warn ? 'warn' : ''}" data-act="warns"><ha-icon icon="mdi:snowflake-alert"></ha-icon>${ice.warn ? 'Eisgefahr' : 'Glätte möglich'}</button>`);
    if (on('dwd')) out.push(this._dwdPills());
    const bk = h.states[inf.bike];
    if (on('bike') && this._ok(bk)) out.push(`<button class="pill" data-act="warns"><ha-icon icon="mdi:bike"></ha-icon>${esc(bk.state.split(' · ')[0])}</button>`);
    const pl = h.states[inf.pollen];
    if (on('pollen') && this._ok(pl) && Number(pl.attributes.numeric_state) > 0) out.push(`<button class="pill warn" data-act="warns"><ha-icon icon="mdi:flower-pollen"></ha-icon>Pollen: ${esc(pl.attributes.named_state || pl.state)}</button>`);
    const mo = [...new Set((al || []).filter((x) => x.motion).map((x) => x.motion))];
    if (on('motion') && mo.length && !this._calm()) out.push(`<button class="pill" data-act="alerts"><ha-icon icon="mdi:motion-sensor"></ha-icon>Bewegung · ${esc(mo.slice(0, 2).join(', '))}${mo.length > 2 ? ` +${mo.length - 2}` : ''}</button>`);
    const hasTr = inf.travel.some(([, id]) => this._ok(h.states[id])) || inf.trains.some(([, id]) => this._ok(h.states[id]));
    if (on('trav') && hasTr) out.push('<button class="pill" data-act="trav"><ha-icon icon="mdi:car-clock"></ha-icon>Fahrzeiten</button>');
    if (on('power')) { const e = this._slot('e_consumption'); const v = e ? this._num(e) : null; if (v !== null) out.push(`<button class="pill" data-act="info" data-id="${esc(e)}"><ha-icon icon="mdi:flash-outline"></ha-icon>${esc(this._w(v))}</button>`); }
    if (on('unav')) { const u = this._unavail(); if (u.length) out.push(`<button class="pill warn" data-act="lst" data-k="unav"><ha-icon icon="mdi:lan-disconnect"></ha-icon>${u.length} nicht erreichbar</button>`); }
    if (on('media')) { const m = this._playing(); if (m.length) out.push(m.length === 1 ? `<button class="pill" data-act="info" data-id="${esc(m[0].entity_id)}"><ha-icon icon="mdi:play-circle-outline"></ha-icon>${esc(m[0].attributes.friendly_name || m[0].entity_id)}</button>` : `<button class="pill" data-act="lst" data-k="media"><ha-icon icon="mdi:play-circle-outline"></ha-icon>${m.length} Medien laufen</button>`); }
    const sn = h.states['sun.sun'];
    if (on('sun') && sn) { const up = sn.state === 'above_horizon'; const t = sn.attributes[up ? 'next_setting' : 'next_rising']; if (t) out.push(`<button class="pill" data-act="info" data-id="sun.sun"><ha-icon icon="${up ? 'mdi:weather-sunset-down' : 'mdi:weather-sunset-up'}"></ha-icon>${up ? 'Sonnenuntergang' : 'Sonnenaufgang'} ${esc(new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }))}</button>`); }
    if (on('upd')) { const u = this._updates(); if (u.length) out.push(u.length === 1 ? `<button class="pill" data-act="info" data-id="${esc(u[0].entity_id)}"><ha-icon icon="mdi:update"></ha-icon>Update: ${esc(cleanName(u[0].attributes.friendly_name || u[0].entity_id).replace(/\s*Update$/i, ''))}</button>` : `<button class="pill" data-act="lst" data-k="upd"><ha-icon icon="mdi:update"></ha-icon>${u.length} Updates</button>`); }
    return out.join('');
  }
  /* Geräte (oder Einzelentitäten) mit nicht erreichbaren Entitäten; versteckte, Diagnose- und ignorierte Entitäten zählen nicht (15 s Zwischenspeicher) */
  _unavail() {
    const now = Date.now(); if (this._ux && now - this._ux.t < 15000) return this._ux.l;
    const h = this._hass; const ig = this._set.ignore; const dev = {};
    for (const id in h.states) {
      if (h.states[id].state !== 'unavailable') continue;
      const r = h.entities && h.entities[id]; if (!r || isHid(r) || r.entity_category || ig.includes(id)) continue;
      const d = dom(id); if (d === 'update' || d === 'event') continue;
      const key = r.device_id || id; const o = dev[key] || (dev[key] = { id, n: 0, name: r.device_id ? this._devName(id) : (h.states[id].attributes.friendly_name || id) });
      o.n++;
    }
    const l = Object.values(dev).sort((x, y) => x.name.localeCompare(y.name, 'de'));
    this._ux = { t: now, l }; return l;
  }
  _playing() { return Object.values(this._hass.states).filter((x) => dom(x.entity_id) === 'media_player' && x.state === 'playing' && !isHid(this._hass.entities && this._hass.entities[x.entity_id])); }
  _updates() { return Object.values(this._hass.states).filter((x) => dom(x.entity_id) === 'update' && x.state === 'on' && !isHid(this._hass.entities && this._hass.entities[x.entity_id]) && !this._set.ignore.includes(x.entity_id)); }
  _chipSig() { const c = this._set.chips; const h = this._hass; const p = []; if (c.unav) p.push('u' + this._unavail().map((x) => x.id + x.n).join()); if (c.sun && h.states['sun.sun']) p.push('s' + h.states['sun.sun'].state); if (c.upd) p.push('p' + this._updates().length); return p.join('|'); }
  /* ---------- Sicherheits-Verlauf: Logbuch der letzten 24 Stunden (Label no_seclog nimmt Entitäten aus) ---------- */
  _slIds() {
    const h = this._hass; const s = this._set; const out = [];
    for (const id in h.states) {
      const d = dom(id); if (d !== 'binary_sensor' && d !== 'lock' && d !== 'alarm_control_panel') continue;
      const r = h.entities && h.entities[id]; if (isHid(r) || lblHit(r, NO_SEC)) continue;
      if (s.excludeEntities.includes(id)) continue;
      const area = this._areaOf(id); if (area && s.excludeAreas.includes(area)) continue;
      if (d === 'binary_sensor' && !SEC_CLASSES.includes(h.states[id].attributes.device_class)) continue;
      out.push(id);
    }
    return out;
  }
  _slLoad(force) {
    const now = Date.now(); const c = this._sl;
    if (c && c.busy) return;
    if (!force && c && now - c.t < 60000) return;
    const ids = this._slIds();
    if (!ids.length) { this._sl = { t: now, rows: [], n: 0 }; return; }
    this._sl = { ...(c || { rows: [] }), t: c ? c.t : 0, busy: true, n: ids.length };
    const end = new Date(); const start = new Date(end.getTime() - 24 * 3600 * 1000);
    const done = (rows, err) => { this._sl = { t: Date.now(), rows, err, n: ids.length }; if (this._sheet === 'seclog') { this._sig = ''; this._render(); } };
    Promise.resolve(this._hass.callWS({ type: 'logbook/get_events', start_time: start.toISOString(), end_time: end.toISOString(), entity_ids: ids })).then((ev) => done(this._slRows(Array.isArray(ev) ? ev : []))).catch((x) => done([], (x && (x.message || x.code)) || 'Logbuch nicht lesbar'));
  }
  _slRows(ev) {
    const h = this._hass; const rows = [];
    ev.forEach((e) => {
      const id = e.entity_id; const state = e.state; if (!id || !state || ['unavailable', 'unknown'].includes(state)) return;
      const st = h.states[id]; const dc = st && st.attributes.device_class; const d = dom(id); const nm = cleanName((st && st.attributes.friendly_name) || e.name || id);
      let ic; let tx;
      if (d === 'lock') { if (state === 'locked') { ic = 'mdi:lock'; tx = `${nm} verriegelt`; } else if (state === 'unlocked') { ic = 'mdi:lock-open'; tx = `${nm} entsperrt`; } else return; }
      else if (d === 'alarm_control_panel') { ic = 'mdi:shield-home'; tx = `${nm}: ${SEC_ALARM[state] || state}`; }
      else if (['motion', 'occupancy', 'presence'].includes(dc)) { if (state !== 'on') return; ic = 'mdi:motion-sensor'; tx = `Bewegung: ${nm}`; }
      else if (['smoke', 'gas', 'carbon_monoxide', 'moisture'].includes(dc)) { ic = state === 'on' ? 'mdi:alert-circle' : 'mdi:check-circle-outline'; tx = `${dc === 'smoke' ? 'Rauch' : dc === 'moisture' ? 'Wasser' : 'Gas'}: ${nm} ${state === 'on' ? 'meldet' : 'wieder in Ordnung'}`; }
      else { ic = dc === 'window' ? (state === 'on' ? 'mdi:window-open-variant' : 'mdi:window-closed-variant') : (state === 'on' ? 'mdi:door-open' : 'mdi:door-closed'); tx = `${nm} ${state === 'on' ? 'geöffnet' : 'geschlossen'}`; }
      let ts = typeof e.when === 'number' ? (e.when > 1e11 ? e.when : e.when * 1000) : Date.parse(e.when); if (isNaN(ts)) return;
      rows.push({ id, ic, tx, ts, bad: ['smoke', 'gas', 'carbon_monoxide', 'moisture'].includes(dc) && state === 'on' || state === 'triggered' });
    });
    rows.sort((x, y) => y.ts - x.ts);
    return rows.slice(0, 120);
  }
  _slHtml() {
    this._slLoad(false);
    const c = this._sl || { rows: [] }; const now = new Date(); let last = '';
    const day = (d) => (d.toDateString() === now.toDateString() ? 'Heute' : d.toDateString() === new Date(now.getTime() - 864e5).toDateString() ? 'Gestern' : d.toLocaleDateString('de-DE'));
    const rows = c.rows.map((r) => { const d = new Date(r.ts); const dl = day(d); const hd = dl !== last ? `<h4>${dl}</h4>` : ''; last = dl; return `${hd}<div class="row" data-act="info" data-id="${esc(r.id)}"><ha-icon icon="${r.ic}"></ha-icon><div class="t"><b>${r.bad ? '<i class="sev s0"></i>' : ''}${esc(r.tx)}</b><span>${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span></div></div>`; }).join('');
    const empty = c.busy && !c.rows.length ? 'Lade …' : c.err ? `Verlauf nicht lesbar (${esc(c.err)})` : c.n === 0 ? 'Keine Türen, Fenster, Bewegungsmelder oder Schlösser gefunden.' : 'In den letzten 24 Stunden ist nichts passiert.';
    return `<h2>Verlauf · 24 Stunden</h2><div class="hint">Türen, Fenster, Bewegung, Rauch, Schlösser und Alarm aus dem Logbuch. Einzelne Entitäten lassen sich in Home Assistant mit dem Label <b>no_seclog</b> ausnehmen.</div>${rows || `<div class="empty">${empty}</div>`}<div class="row" style="border:0;margin-top:10px"><button data-act="slreload">${c.busy ? 'Lade …' : 'Aktualisieren'}</button><button class="sel" data-act="close">Fertig</button></div>`;
  }
  /* ---------- DeskBuddy: Ereignisse und Geist ---------- */
  _budIv() { return this._dvAll().find((x) => x.type === 'buddy'); }
  _budEvent() { const e = this._budEv; return e && (!e.until || Date.now() < e.until) ? e : null; }
  _budRedraw() { if (this._edit || this._dg || this._drag || this._sheet) return; this._sig = ''; this._render(); }
  /* Klingel und „fertig“ bleiben bis zum Antippen, eine Person 2 Minuten (wie am Gerät) */
  _budCheck() {
    const iv = this._budIv(); const h = this._hass; if (!iv || !h) return;
    const F = this._dvMap(iv); const prev = this._budPrev || (this._budPrev = {});
    const bells = [F.bell, ...((this._set.door && this._set.door.bell) || [])];
    const list = [...new Set(bells.filter(Boolean))].map((id) => [id, 'bell', 'Es hat geklingelt']);
    if (F.person) list.push([F.person, 'person', 'Jemand ist am Eingang']);
    [['done1', 'Waschmaschine'], ['done2', 'Trockner'], ['done3', 'Spülmaschine']].forEach(([k, n]) => { if (F[k]) list.push([F[k], 'done', `${n} ist fertig`]); });
    let hit = null;
    list.forEach(([id, kind, text]) => {
      const st = h.states[id]; const was = prev[id]; prev[id] = st ? st.state : undefined;
      if (!st || was === undefined || was === st.state || was === 'unavailable' || ['unavailable', 'unknown', 'off'].includes(st.state)) return;
      if (Date.now() - new Date(st.last_changed).getTime() > 30000) return;
      if (kind === 'person' && this._budEvent() && this._budEv.kind !== 'person') return;
      hit = { kind, text, until: kind === 'person' ? Date.now() + 120000 : 0 };
    });
    if (!hit) return;
    this._budEv = hit; this._budSay = 0; clearTimeout(this._budT);
    if (hit.until) this._budT = setTimeout(() => this._budRedraw(), hit.until - Date.now() + 100);
    this._budRedraw();
  }
  _budTap() {
    if (this._budEvent()) { this._budEv = null; this._budSay = 0; } else {
      this._budSay = Date.now() + 4000; clearTimeout(this._budT); this._budT = setTimeout(() => this._budRedraw(), 4100);
    }
    this._sig = ''; this._render();
  }
  _budGhost() {
    const iv = this._budIv();
    if (!iv || this._edit || !dvOpt(iv, 'ghost') || this._dev('buddy', 'on') === 'off') return '';
    const L = budState(this, this._dvMap(iv)); const ev = this._budEvent(); const say = !ev && Date.now() < (this._budSay || 0);
    const pose = say ? (L.sleep ? 'schlaeft' : 'winkt') : budPose({ ev, ...L });
    const txt = ev ? ev.text : say ? (L.sleep ? 'Pssst …' : 'Hallo!') : '';
    return `<div class="bdw${L.sleep ? ' zz' : ''}">${txt ? `<div class="bdb">${esc(txt)}</div>` : ''}${budFigure(pose, true)}</div>`;
  }
  /* Der Geist steht direkt über dem Menü; bei seitlichem Menü am unteren Rand */
  _budPlace() {
    const r = this.shadowRoot; if (!r || !r.querySelector) return;
    const g = r.querySelector('.bdw'); const n = r.querySelector('.nav'); if (!g || !n) return;
    const side = n.offsetHeight > n.offsetWidth;
    g.style.bottom = `${side ? 4 : n.offsetHeight + 4}px`; g.style.left = `${side ? n.offsetWidth + 16 : 8}px`;
  }

  /* ---------- Türklingel & Bewegung: Kamera-Popup ---------- */
  _doorCheck() {
    const d = this._set.door; const h = this._hass; if (!d || !h) return;
    const prev = this._dbPrev || (this._dbPrev = {}); const first = !this._dbInit; this._dbInit = true;
    const BAD = ['unavailable', 'unknown', 'off', 'idle', 'none', 'clear', 'closed', 'not_home', 'standby'];
    [...d.bell.map((id) => [id, 'bell']), ...d.motion.map((id) => [id, 'motion'])].forEach(([id, kind]) => {
      const st = h.states[id]; const was = prev[id]; prev[id] = st ? st.state : undefined;
      if (!st || first || was === undefined || was === st.state || was === 'unavailable' || BAD.includes(st.state)) return;
      if (Date.now() - new Date(st.last_changed).getTime() > 30000) return;
      this._doorShow(id, kind);
    });
  }

  _doorCam(id, kind) {
    const h = this._hass; const d = this._set.door;
    const area = id && this._areaOf(id);
    const inArea = area ? (Object.values(h.states).find((s) => dom(s.entity_id) === 'camera' && s.state !== 'unavailable' && this._areaOf(s.entity_id) === area && !/_latest_(thumbnail|object_detector_snapshot)$/.test(s.entity_id)) || {}).entity_id : '';
    const order = kind === 'bell' ? [d.cam, inArea] : [inArea, d.cam];
    return order.find((c) => c && h.states[c]) || '';
  }

  _doorShow(id, kind) {
    const h = this._hass; const d = this._set.door; const now = Date.now();
    if (kind === 'motion' && now < (this._dbCool || 0)) return;
    if (this._db && this._db.kind === 'bell' && kind !== 'bell') return;
    const cam = this._doorCam(id, kind); if (!cam) return;
    const st = h.states[id]; const area = id && this._areaOf(id);
    const title = kind === 'bell' ? 'Es hat geklingelt' : `Bewegung${area ? ` · ${this._aname(area)}` : ''}`;
    const sub = `${(st && st.attributes.friendly_name) || ''}${st ? ' · ' : ''}${new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
    clearTimeout(this._dbT);
    this._dbT = setTimeout(() => this._doorHide(), Math.max(5, d.secs || 30) * 1000);
    if (this._db && this._db.cam === cam && this._db.kind === kind) { this._doorBar(); return; }
    this._doorHide(); this._db = { cam, kind };
    const el = document.createElement('div'); el.className = 'dbp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', title);
    const secs = Math.max(5, d.secs || 30);
    el.innerHTML = `<div class="dbb" data-act="dbclose"><div class="dbc" data-act="noop"><div class="dbh"><ha-icon icon="${kind === 'bell' ? 'mdi:bell-ring' : 'mdi:motion-sensor'}"></ha-icon><div><b>${esc(title)}</b><span>${esc(sub)}</span></div></div><div class="dbv"></div><div class="dbbar"><i style="animation-duration:${secs}s"></i></div><div class="dbf"><button class="pill" data-act="dbopen" data-id="${esc(cam)}"><ha-icon icon="mdi:cctv"></ha-icon>Details</button><button class="pill sel" data-act="dbclose">Schließen</button></div></div></div>`;
    this._dbEl = el; this.shadowRoot.appendChild(el); this._doorMedia();
    this._dbI = setInterval(() => this._doorMedia(), 2000);
    this._a11y();
  }

  _doorBar() {
    const i = this._dbEl && this._dbEl.querySelector('.dbbar i'); if (!i) return;
    i.style.animation = 'none'; void i.offsetWidth; i.style.animation = '';
  }

  /* Läuft in einem (verschachtelten) Shadow-DOM wirklich ein Video? */
  _deepPlaying(root, depth = 0) {
    if (!root || depth > 8) return false;
    const vids = root.querySelectorAll ? root.querySelectorAll('video') : [];
    for (const v of vids) if (v.videoWidth > 0 && v.readyState >= 2 && !v.paused) return true;
    const all = root.querySelectorAll ? root.querySelectorAll('*') : [];
    for (const el of all) if (el.shadowRoot && this._deepPlaying(el.shadowRoot, depth + 1)) return true;
    return false;
  }

  _doorMedia() {
    const v = this._dbEl && this._dbEl.querySelector('.dbv'); const st = this._db && this._hass.states[this._db.cam]; if (!v || !st) return;
    /* Standbild immer als Grundlage (auch für Kameras ohne Stream oder bei Stream-Fehlern); der Livestream liegt unsichtbar darüber und wird erst eingeblendet, wenn wirklich Video läuft */
    const db = this._db; const live = db.live; const now = Date.now();
    const base = st.attributes.entity_picture;
    const canStream = !!((Number(st.attributes.supported_features) & 2) && customElements.get('ha-camera-stream'));
    let img = v.querySelector('img');
    if (!img) {
      img = document.createElement('img'); img.alt = ''; v.insertBefore(img, v.firstChild);
      img.addEventListener('load', () => { img._busy = false; img._fail = 0; img._err = false; img._at = Date.now(); img.style.visibility = ''; if (!img._alt && this._db) this._db.useAlt = false; this._doorBadge(); });
      /* Fällt das Standbild der Kamera aus (z. B. RTSP-Sitzungslimit), kein kaputtes „?“ zeigen: sofort auf ein Ersatzbild (Viseron) wechseln und die Kamera nur noch selten neu versuchen */
      img.addEventListener('error', () => {
        img._busy = false; img._fail = (img._fail || 0) + 1; img._err = true; img._at = 0; img.style.visibility = 'hidden';
        const d = this._db; if (d) { if (img._alt) d.ai = (d.ai || 0) + 1; else d.useAlt = true; if (this._doorAlts(d.cam).length) img._try = 0; }
        this._doorBadge();
      });
    }
    if (img._busy && now - (img._try || 0) > 10000) { img._busy = false; img._fail = (img._fail || 0) + 1; }
    /* Jeder Standbild-Abruf lässt Home Assistant eine RTSP-Verbindung zur Kamera öffnen und konkurriert mit dem Livestream (Kameras erlauben nur wenige Sitzungen, sonst „Operation not permitted“). Darum: sofort ein Standbild, danach bei Stream-Kameras nur selten. */
    if (base && !live && !img._busy && now - (img._try || 0) >= (canStream ? 6000 : 2000)) {
      /* nach wiederholten Fehlern auf ein anderes Standbild (z. B. Viseron-Snapshot) in diesem Bereich ausweichen; das wird im Popup als ältere Aufnahme gekennzeichnet */
      let src = base; let altId = ''; const alts = this._doorAlts(db.cam);
      if (db.useAlt && alts.length && now - (db.pAt || 0) < 60000) { altId = alts[(db.ai || 0) % alts.length]; const a = this._hass.states[altId]; if (a && a.attributes.entity_picture) src = a.attributes.entity_picture; else altId = ''; }
      if (src === base) db.pAt = now;
      img._alt = src !== base; db.altId = img._alt ? altId : '';
      img._busy = true; img._try = now; img.src = `${src}${src.includes('?') ? '&' : '?'}_t=${now}`;
    }
    if (canStream) {
      let s = v.querySelector('ha-camera-stream');
      /* Kommt nach 15 s kein Video, Stream-Element neu aufbauen (höchstens 3-mal) */
      if (s && !live && now - (db.sAt || now) > 15000 && (db.retry || 0) < 3) { db.retry = (db.retry || 0) + 1; s.remove(); s = null; db.sAt = 0; }
      if (!s) { s = document.createElement('ha-camera-stream'); s.muted = true; s.controls = false; s.setAttribute('muted', ''); s.setAttribute('playsinline', ''); s.style.opacity = '0'; s.style.pointerEvents = 'none'; v.appendChild(s); db.sAt = now; }
      if (s.stateObj !== st || !s.hass) { s.hass = this._hass; s.stateObj = st; }
      const ok = this._deepPlaying(s.shadowRoot);
      db.live = ok;
      s.style.opacity = ok ? '1' : '0'; s.style.pointerEvents = ok ? '' : 'none';
    }
    db.canStream = canStream; this._doorBadge();
  }

  /* Statusanzeige im Popup: Live, aktuelles Standbild oder ältere Aufnahme (mit Uhrzeit), damit ein altes Bild nicht für Live gehalten wird */
  _doorBadge() {
    const v = this._dbEl && this._dbEl.querySelector('.dbv'); const db = this._db; if (!v || !db) return;
    let b = v.querySelector('.dbs'); if (!b) { b = document.createElement('span'); b.className = 'dbs'; v.appendChild(b); }
    const img = v.querySelector('img'); const hm = (d) => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    let txt = 'Verbinde …'; let cls = '';
    if (db.live) { txt = 'Live'; cls = 'live'; }
    else if (img && img._err && !(db.useAlt && this._doorAlts(db.cam).length)) { txt = `Kein Standbild verfügbar${db.canStream ? ' · Live verbindet …' : ''}`; cls = 'old'; }
    else if (img && img._at && img._alt && db.altId) {
      const a = this._hass.states[db.altId]; const iso = a && (a.attributes.updated_at || a.attributes.start_time || a.last_updated); const d = iso ? new Date(iso) : null;
      txt = d && !isNaN(d) ? `Ältere Aufnahme · ${d.toDateString() === new Date().toDateString() ? '' : `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })} `}${hm(d)}` : 'Ältere Aufnahme'; cls = 'old';
    } else if (img && img._at) {
      txt = `Standbild · ${new Date(img._at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}${db.canStream ? (Date.now() - (db.sAt || Date.now()) > 15000 ? ' · kein Live-Bild' : ' · Live verbindet …') : ''}`; cls = 'still';
    }
    if (b.textContent !== txt) b.textContent = txt; b.className = `dbs ${cls}`;
  }

  _doorAlts(cam) {
    const h = this._hass; const area = this._areaOf(cam); if (!area) return [];
    return Object.values(h.states).filter((x) => dom(x.entity_id) === 'camera' && x.entity_id !== cam && x.state !== 'unavailable' && this._areaOf(x.entity_id) === area && x.attributes.entity_picture).map((x) => x.entity_id)
      .sort((a, b) => (/_latest_(thumbnail|object_detector_snapshot)$/.test(a) ? 0 : 1) - (/_latest_(thumbnail|object_detector_snapshot)$/.test(b) ? 0 : 1));
  }

  _doorHide(manual) {
    clearTimeout(this._dbT); clearInterval(this._dbI);
    if (manual && this._db && this._db.kind === 'motion') this._dbCool = Date.now() + 20000;
    if (this._dbEl && this._dbEl.parentNode) this._dbEl.parentNode.removeChild(this._dbEl);
    this._dbEl = null; this._db = null;
  }

  _doorCands(kind, q) {
    const BELL = /klingel|doorbell|bell|ring/i; const MOT = /motion|occupancy|person|bewegung|presence/i;
    const rx = kind === 'bell' ? BELL : MOT; const doms = kind === 'bell' ? ['event', 'binary_sensor', 'button', 'input_button', 'sensor'] : ['binary_sensor', 'event'];
    return Object.values(this._hass.states).filter((s) => doms.includes(dom(s.entity_id)))
      .map((s) => ({ id: s.entity_id, name: s.attributes.friendly_name || s.entity_id, ok: rx.test(`${s.entity_id} ${s.attributes.friendly_name || ''} ${s.attributes.device_class || ''}`) ? 1 : 0 }))
      .filter((x) => (q ? norm(`${x.id} ${x.name}`).includes(q) : x.ok))
      .sort((a, b) => b.ok - a.ok || a.name.localeCompare(b.name, 'de')).slice(0, 80);
  }

  /* Klickbare Flächen für Tastatur und Screenreader erreichbar machen */
  _a11y() {
    const sh = this.shadowRoot.querySelector('.sheet'); if (sh && !sh.getAttribute('role')) { sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); }
    this.shadowRoot.querySelectorAll('[data-act]').forEach((el) => {
      if (/^(BUTTON|INPUT|TEXTAREA|SELECT|A)$/.test(el.tagName) || el.getAttribute('role') || el.dataset.act === 'noop' || el.classList.contains('sbg')) return;
      el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0');
    });
  }

  _byDomain() {
    const D = {};
    for (const id in this._hass.states) { const st = this._hass.states[id]; const r = this._hass.entities && this._hass.entities[id]; if (isHid(r)) continue; (D[dom(id)] || (D[dom(id)] = [])).push(st); }
    return D;
  }

  /* ---------- Rendering ---------- */
  _render() {
    if (!this._hass || !this._loaded) return;
    this._pwMap = null;
    if (this.classList) this.classList.toggle('ed', !!this._edit);
    this._applyTab();
    const body = this._view === 'home' ? this._home() : this._view === 'rooms' ? this._rooms() : this._view === 'more' ? this._more() : this._cams();
    const nav = [['home', 'mdi:home-outline', 'Zuhause'], ['rooms', 'mdi:view-grid-outline', 'Räume'], ['cams', 'mdi:cctv', 'Kameras'], ['more', 'mdi:view-dashboard-outline', 'Mehr']]
      .map(([v, i, l]) => `<button class="${this._view === v ? 'sel' : ''}" data-act="nav" data-v="${v}"><ha-icon icon="${i}"></ha-icon>${l}</button>`).join('');
    const scroll = this.shadowRoot.querySelector('.body'); const top = scroll ? scroll.scrollTop : 0;
    const atBot = !!scroll && scroll.scrollHeight - scroll.clientHeight > 40 && top >= scroll.scrollHeight - scroll.clientHeight - 3; const t0 = Date.now();
    const fsh = (this._sheet === 'fp' || this._sheet === 'look' || this._sheet === 'lkblk' || this._sheet === 'lkcards') && !this._fpReset ? this.shadowRoot.querySelector('.sheet') : null; const ftop = fsh ? fsh.scrollTop : 0; this._fpReset = false;
    const keep = {}; const qa = this.shadowRoot.querySelectorAll;
    const pk = {}; let fk = null;
    if (qa) {
      this.shadowRoot.querySelectorAll('[data-pk]').forEach((i) => { if (i.value !== '') pk[i.dataset.pk] = i.value; });
      const ae = this.shadowRoot.activeElement; if (ae && ae.dataset && ae.dataset.pk) { fk = { k: ae.dataset.pk }; try { fk.s = ae.selectionStart; fk.e = ae.selectionEnd; } catch (_) { /* number-Felder */ } }
    }
    if (qa) this.shadowRoot.querySelectorAll('img[data-b]').forEach((i) => { (keep[i.dataset.b] || (keep[i.dataset.b] = [])).push(i); });
    this._lastZ = this._scale();
    const html = `<style>${CSS}</style><div class="app" style="position:relative${this._appStyle()}"><div class="body">${body}</div><div class="nav">${nav}</div>${this._budGhost()}${this._sheetHtml()}</div>`;
    /* Das Kamera-Popup bleibt beim Neuaufbau im DOM: Wird es entfernt und wieder eingehängt, startet ha-camera-stream den Livestream jedes Mal neu (zusätzliche RTSP-Verbindung, Bild bleibt schwarz oder alt) */
    const pop = this._dbEl && this._dbEl.parentNode === this.shadowRoot ? this._dbEl : null;
    if (this.shadowRoot.childNodes && qa) {
      /* Neuen Inhalt zuerst einfügen, laufende Live-Videos der Kacheln per moveBefore (zustandserhaltend) hinüberziehen, erst danach den alten Inhalt entfernen */
      const pre = Array.from(this.shadowRoot.childNodes).filter((c) => c !== pop);
      const tpl = document.createElement('template'); tpl.innerHTML = html;
      const boxes = Array.from(tpl.content.querySelectorAll('.cam .cs[data-cs]'));
      this.shadowRoot.insertBefore(tpl.content, pre[0] || pop || null);
      if (boxes.length) {
        const olds = []; pre.forEach((c) => { if (c.querySelectorAll) c.querySelectorAll('.cam .cs[data-cs] > ha-camera-stream').forEach((o) => olds.push(o)); });
        olds.forEach((o) => { const box = boxes.find((b) => b.dataset.cs === o.parentNode.dataset.cs && !b.firstChild); if (box && box.moveBefore) { try { box.moveBefore(o, null); } catch (_) { /* Browser ohne Unterstützung: Video startet neu */ } } });
      }
      pre.forEach((c) => { if (c.parentNode === this.shadowRoot) this.shadowRoot.removeChild(c); });
    } else if (pop) {
      Array.from(this.shadowRoot.childNodes).forEach((c) => { if (c !== pop) this.shadowRoot.removeChild(c); });
      const tpl = document.createElement('template'); tpl.innerHTML = html; this.shadowRoot.insertBefore(tpl.content, pop);
    } else this.shadowRoot.innerHTML = html;
    this._a11y(); this._advBind(); this._embMount(); this._slgMount(); this._csMount(); this._stillWatch();
    if (this._dbEl && this._dbEl.parentNode !== this.shadowRoot) this.shadowRoot.appendChild(this._dbEl);
    if (qa) this.shadowRoot.querySelectorAll('img[data-b]').forEach((n) => { const o = (keep[n.dataset.b] || []).shift(); if (o && o !== n) n.replaceWith(o); });
    const nb = this.shadowRoot.querySelector('.body'); if (nb) nb.scrollTop = atBot ? nb.scrollHeight : top;
    /* Spät wachsende Inhalte (eingebettete Karten, Bilder) würden die Position sonst nach oben klemmen: ganz unten bleibt unten, sonst die alte Position, solange nicht gescrollt wurde */
    if (nb) { const fix = () => { const b2 = this.shadowRoot.querySelector('.body'); if (!b2 || (this._scAt || 0) > t0 + 50) return; const want = atBot ? b2.scrollHeight : top; if (Math.abs(b2.scrollTop - want) > 1) b2.scrollTop = want; }; requestAnimationFrame(() => { fix(); setTimeout(fix, 250); }); }
    if (ftop) { const ns = this.shadowRoot.querySelector('.sheet'); if (ns) ns.scrollTop = ftop; }
    if (qa) {
      Object.keys(pk).forEach((k) => { const i = this.shadowRoot.querySelector(`[data-pk="${k}"]`); if (i && !i.disabled) i.value = pk[k]; });
      if (fk) { const i = this.shadowRoot.querySelector(`[data-pk="${fk.k}"]`); if (i) { i.focus(); try { if (fk.s != null) i.setSelectionRange(fk.s, fk.e); } catch (_) { /* number-Felder */ } } }
    }
    if (['add', 'srcpick', 'quick', 'dvmain', 'dvpick', 'dbpick', 'lkpick', 'vispick'].includes(this._sheet)) this._fillList();
    this._budPlace();
  }
  _num(id) { const st = this._hass.states[id]; const v = st ? parseFloat(st.state) : NaN; return isNaN(v) ? null : v; }
  _w(v) { return Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')} kW` : `${Math.round(v)} W`; }
  _avatar(p, big) {
    const pic = p && p.attributes.entity_picture; const nm = (p && p.attributes.friendly_name) || '?';
    return `<div class="av">${pic ? `<img src="${esc(pic)}" alt="">` : `<span>${esc(nm[0])}</span>`}${big ? '' : '<i></i>'}</div>`;
  }
  _home() {
    const h = this._hass; const D = this._byDomain(); const al = this._alerts();
    const persons = D.person || [];
    const home = persons.filter((p) => p.state === 'home').length;
    const alarm = (D.alarm_control_panel || [])[0];
    const AL = { disarmed: 'Aus', armed_home: 'Zuhause', armed_away: 'Scharf', armed_night: 'Nacht', armed_vacation: 'Urlaub', triggered: 'ALARM', pending: 'Wartet', arming: 'Schaltet scharf' };
    const cl = (D.climate || []).map((c) => c.attributes.current_temperature).filter((v) => typeof v === 'number');
    const temp = cl.length ? (cl.reduce((a, b) => a + b, 0) / cl.length).toFixed(1) : null;
    const hu = (D.sensor || []).filter((s) => s.attributes.device_class === 'humidity' && !OUTDOOR.includes(this._areaOf(s.entity_id)) && !isNaN(parseFloat(s.state))).map((s) => parseFloat(s.state));
    const hum = hu.length ? Math.round(hu.reduce((a, b) => a + b, 0) / hu.length) : null;
    const wx = this._wx();
    const lang = (h.locale && h.locale.language) || 'de';
    const date = new Date().toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' });
    const hr = new Date().getHours();
    const greet = hr < 5 ? 'Gute Nacht' : hr < 11 ? 'Guten Morgen' : hr < 17 ? 'Guten Tag' : hr < 22 ? 'Guten Abend' : 'Gute Nacht';
    const me = persons.find((p) => h.user && p.attributes.user_id === h.user.id);
    const nm = this._cfg.name || (me && me.attributes.friendly_name) || (h.user && h.user.name) || '';
    const lights = (D.light || []).filter((l) => l.state === 'on');
    const meta = [date, temp && `${temp}° innen`, hum !== null && `${hum}% Luftfeuchtigkeit`].filter(Boolean).join(' • ');
    const alN = this._noteAl(al); const ai = alN.length ? this._ai % alN.length : 0;
    const note = alN.length
      ? `<div class="note sv${alN[ai].sev}" data-act="alerts"><ha-icon icon="${alN[ai].icon}"></ha-icon><span class="note-t">${esc(alN[ai].text)}</span></div>`
      : `<div class="note" data-act="alerts"><ha-icon icon="mdi:check-circle-outline"></ha-icon><span class="note-t">Alles in Ordnung</span></div>`;
    const apill = alarm ? `<button class="pill ${alarm.state === 'triggered' ? 'bad' : ''}" data-act="info" data-id="${alarm.entity_id}"><ha-icon icon="mdi:shield-home"></ha-icon>${esc(AL[alarm.state] || alarm.state)}</button>` : '';
    const wpill = wx && typeof wx.attributes.temperature === 'number' ? `<button class="pill" data-act="info" data-id="${wx.entity_id}"><ha-icon icon="${WX[wx.state] || 'mdi:weather-cloudy'}"></ha-icon>${wx.attributes.temperature.toFixed(1)}° draußen</button>` : '';
    const Lk = this._set.look; const isTiles = Lk.layout === 'tiles'; const kLights = isTiles && Lk.kpis.some((x) => x.k === 'lights');
    const pills = [
      lights.length && !kLights && this._chipOn('lights') ? `<button class="pill" data-act="lights"><ha-icon icon="mdi:lamp"></ha-icon>${lights.length} an</button>` : '',
      this._chipOn('outdoor') && !(isTiles && Lk.showWeather) ? wpill : '',
      this._infoPills(al),
      this._pinChips(),
      al.length && this._chipOn('count') && !isTiles ? `<button class="pill ${al.some((a) => a.sev === 0) ? 'bad' : 'warn'}" data-act="alerts"><ha-icon icon="mdi:bell-ring-outline"></ha-icon>${al.length} Meldung${al.length > 1 ? 'en' : ''}</button>` : '',
    ].join('');
    const placed = new Set(isTiles ? Lk.blocks.filter((b) => b.id.startsWith('c:')).map((b) => b.id.slice(2)) : []);
    const regItems = this._regItems('home').filter((x) => !placed.has(x.id));
    const regCells = this._ord('homereg', regItems, (x) => x.id).map((x) => this._cell(x, 'homereg')).filter(Boolean).join('');
    const dsg = '<button class="pill" style="padding:5px 10px;font-size:12px" data-act="look"><ha-icon icon="mdi:palette-outline"></ha-icon>Design</button>';
    if (this._set.look.layout === 'tiles') return this._homeTiles({ D, al, alN, persons, home, wx, temp, hum, me, nm, greet, lights, apill, note, pills, regCells });
    return `<div class="top"><div class="logo"><ha-icon icon="mdi:home-variant"></ha-icon></div><div class="ttl">Lumora.</div>${apill}</div>
      <div class="meta">${esc(meta)}</div>${this._vent()}
      <div class="hello">${this._avatar(me, true)}<div><h1>${greet}${nm ? `, ${esc(nm)}` : ''}</h1><div class="sub">${persons.length ? `${home}/${persons.length} zu Hause` : ''}</div></div></div>
      ${alN.length || !al.length ? note : ''}<div class="pills">${pills}</div>${regCells || this._edit ? `<div class="grid reg">${regCells}${this._edit ? '<div class="card add" data-act="add"><ha-icon icon="mdi:plus"></ha-icon>Karte hinzufügen</div>' : ''}</div>` : ''}
      ${this._homeCams()}
      <h3><span></span><span style="display:flex;gap:6px">${dsg}<button class="pill" style="padding:5px 10px;font-size:12px" data-act="edit"><ha-icon icon="mdi:pencil"></ha-icon>${this._edit ? 'Fertig' : 'Bearbeiten'}</button></span></h3>
      ${this._hint()}`;
  }

  /* ---------- Kachel-Startseite: frei ordnbare Blöcke (Ziehen, Breite, Ein/Aus, Einstellungen je Block) ---------- */
  _homeTiles(f) {
    const L = this._set.look; const ed = this._edit;
    if (this._calm() && !L.calm) this._calmMigrate(); /* gespeichert wird mit der nächsten Änderung des Benutzers */
    const R = { head: () => this._bHead(f), chips: () => this._bChips(f), alerts: () => this._bAlerts(f), kpis: () => this._bKpis(f), rooms: () => this._bRooms(f), termine: () => this._bTermine(), status: () => this._bStatus(f), greeting: () => this._bGreeting(f), reg: () => (f.regCells ? `<div class="grid reg">${f.regCells}</div>` : ''), cams: () => this._homeCams() };
    const cat = this._cardCat(); const byId = {}; cat.forEach((x) => { byId[x.id] = x; }); const names = this._cardNames(cat);
    const tab = this._isTab() && !ed; const cols = [[], [], []];
    const push = (sd, h) => { const i = { l: 0, r: 1, u: 2 }[sd]; if (i !== undefined && h) cols[i].push(h); };
    const out = this._ord('lookb', L.blocks, (b) => b.id).map((b) => {
      const isC = b.id.startsWith('c:'); const it = isC ? byId[b.id.slice(2)] : null;
      if ((!isC && !R[b.id]) || (!b.on && !ed)) return '';
      if (isC && !ed && !this._visOk(b.id.slice(2))) return '';
      if (tab && b.id === 'reg') {
        const pl = new Set(L.blocks.filter((x) => x.id.startsWith('c:')).map((x) => x.id.slice(2)));
        this._ord('homereg', this._regItems('home').filter((x) => !pl.has(x.id)), (x) => x.id).forEach((x) => { const c = this._cell(x, 'homereg'); if (c) push(this._tabSide(`c:${x.id}`, this._tabNm(x, names)), `<div class="b w12"><div class="grid reg">${c}</div></div>`); });
        return '';
      }
      let html = ''; try { html = isC ? (it ? it.html : '') : R[b.id](); } catch (_) { html = ''; }
      if (tab) { if (html) push(this._tabSide(b.id, isC && it ? this._tabNm(it, names) : ''), `<div class="b w${b.w}${b.id === 'cams' || b.id === 'greeting' ? ' fx' : ''}">${html}</div>`); return ''; }
      if (!ed) return html ? `<div class="b w${b.w}">${html}</div>` : '';
      const nm = isC ? (it ? names[it.id] : 'Karte nicht verfügbar') : BLOCK_DEF.find((d) => d[0] === b.id)[1]; const wl = (BLOCK_W.find((x) => x[0] === b.w) || [0, 'Voll'])[1];
      const tools = `<span class="tools"><span class="mini t" data-act="blkw" data-id="${esc(b.id)}">${wl}</span><span class="mini" data-act="lkblk" data-id="${esc(b.id)}"><ha-icon icon="mdi:cog-outline"></ha-icon></span><span class="mini tabm ${this._tabSide(b.id, isC && it ? this._tabNm(it, names) : '') === 'x' ? 'off' : 'on'}" data-act="tabtog" data-k="${esc(b.id)}" title="Am Tablet anzeigen" aria-label="Am Tablet anzeigen"><ha-icon icon="mdi:tablet"></ha-icon></span>${isC ? this._visTools(b.id.slice(2)) : ''}<span class="mini" data-act="blkon" data-id="${esc(b.id)}"><ha-icon icon="${b.on ? 'mdi:eye-off' : 'mdi:eye'}"></ha-icon></span>${isC ? `<span class="mini" data-act="lkcdel" data-id="${esc(b.id)}"><ha-icon icon="mdi:close"></ha-icon></span>` : ''}</span>`;
      return `<div class="b w${b.w} ed ${b.on ? '' : 'hid'}"><span class="bn">${esc(nm)}</span>${tools}${html || '<div class="tl"><div class="ev none">Gerade nichts anzuzeigen</div></div>'}<i class="dg" data-s="lookb" data-id="${esc(b.id)}" style="display:none"></i></div>`;
    }).join('');
    const add = ed ? '<div class="b w12"><button class="pill" data-act="lkcards"><ha-icon icon="mdi:plus"></ha-icon>Karte hinzufügen</button></div>' : '';
    if (tab) return cols.some((c) => c.length) ? `<div class="bl tab" style="grid-template-rows:minmax(0,1fr)${cols[2].length ? ' auto' : ''}"><div class="tc">${cols[0].join('')}</div><div class="tc">${cols[1].join('')}</div>${cols[2].length ? `<div class="tc tu">${cols[2].join('')}</div>` : ''}</div>` : '<div class="bl"><div class="b"><div class="tl">Alle Blöcke sind ausgeblendet. Über „Design“ lassen sie sich wieder einschalten.</div></div></div>';
    return `${ed ? this._hint('Bearbeiten: Blöcke gedrückt halten und ziehen zum Verschieben. Am Block: Breite, Zahnrad für die Einstellungen, Auge zum Ein- oder Ausblenden, Kreuz entfernt eine Karte aus dem Layout. Unten lassen sich weitere Karten hinzufügen.') : ''}<div class="bl">${out || '<div class="b"><div class="tl">Alle Blöcke sind ausgeblendet. Über „Design“ lassen sie sich wieder einschalten.</div></div>'}${add}</div>`;
  }
  /* Karten-Katalog: alle Register-Karten plus Energie; jede lässt sich als eigener Block ins Layout setzen */
  _cardCat() {
    return this._allReg().filter((x) => !x.def.fixed);
  }
  _cardNames(cat) {
    const cnt = {}; cat.forEach((x) => { cnt[x.def.id] = (cnt[x.def.id] || 0) + 1; }); const seen = {}; const res = {};
    cat.forEach((x) => { seen[x.def.id] = (seen[x.def.id] || 0) + 1; res[x.id] = x.name || (cnt[x.def.id] > 1 ? `${x.def.label} ${seen[x.def.id]}` : x.def.label); });
    return res;
  }
  _lkAddCard(id) {
    const L = this._set.look; if (L.blocks.some((b) => b.id === `c:${id}`)) return;
    const it = this._cardCat().find((x) => x.id === id); const w = { s: 4, w: 6, f: 12 }[it ? it.size : 'w'] || 6;
    L.blocks.push({ id: `c:${id}`, w, on: true });
  }
  _cardsSheet() {
    const L = this._set.look; const have = new Set(L.blocks.filter((b) => b.id.startsWith('c:')).map((b) => b.id.slice(2)));
    const cat = this._cardCat(); const names = this._cardNames(cat);
    const rows = cat.map((x) => { const on = have.has(x.id); return `<div class="row"><ha-icon icon="${x.def.icon}"></ha-icon><div class="t"><b>${esc(names[x.id])}</b><span>${esc(x.def.label)}</span></div><button class="${on ? 'sel' : ''}" data-act="${on ? 'lkcdel' : 'lkcadd'}" data-id="${esc(on ? `c:${x.id}` : x.id)}">${on ? 'Im Layout' : 'Hinzufügen'}</button></div>`; }).join('');
    return `<div class="lkc" style="margin-bottom:6px"><button class="pill" data-act="look"><ha-icon icon="mdi:chevron-left"></ha-icon>Design</button></div><h2>Karte hinzufügen</h2>
      <h4>Neu anlegen</h4>
      <div class="row"><div class="t"><b>Gerätekarte</b><span>z. B. Heizung, Staubsauger, Pool</span></div><button data-act="adddv">Wählen</button></div>
      <div class="row"><div class="t"><b>Fremdkarte einbetten</b><span>Beliebige Karte (HACS, Mushroom, ApexCharts …) per YAML</span></div><button data-act="addemb">Einfügen</button></div>
      <div class="row"><div class="t"><b>Eigene Karte</b><span>Wert, Verlauf oder Schalter einer Entität</span></div><button data-act="addcustroom">Wählen</button></div>
      <h4>Vorhandene Karten</h4>${rows || '<div class="hint">Keine Karten verfügbar.</div>'}
      <div class="hint" style="margin-top:8px">Jede hinzugefügte Karte ist ein eigener Block. Sie lässt sich überall zwischen die anderen Blöcke ziehen und in der Breite ändern.</div>
      <div class="row" style="border:0"><span></span><button class="sel" data-act="close">Fertig</button></div>`;
  }
  _tabSide(key, nm) {
    const m = ((this._set.look && this._set.look.tab) || {})[key]; if (m === 'x') return 'x';
    let sd = TAB_SIDE[key];
    if (!sd) { const hit = TAB_NAME.find(([re]) => re.test(nm || '')); sd = hit ? hit[1] : 'r'; }
    if (this._calm()) { if (key === 'cams') sd = 'r'; else if (key === 'status') sd = 'l'; }
    return sd === 'x' && m ? 'r' : sd; /* ausdrücklich eingeschaltet: rechts einsortieren */
  }
  _calm() {
    const L = this._set && this._set.look; if (!L) return false;
    return L.layout === 'tiles' && (L.theme || (this._cfg && this._cfg.theme)) === 'studio';
  }
  /* Ruhige Startseite (Studio): einmalig neu ordnen. Danach gilt wieder, was der Benutzer selbst verschiebt */
  _calmMigrate() {
    const s = this._set; const L = s.look;
    const cur = this._ord('lookb', L.blocks, (b) => b.id);
    const waste = s.devices.filter((d) => d.type === 'waste').map((d) => `c:${d.id}`);
    const top = ['head', 'status', 'alerts', 'chips', 'cams', ...waste];
    const get = (id) => cur.find((b) => b.id === id) || { id, w: 12, on: true };
    L.blocks = [...top.map(get), ...cur.filter((b) => !top.includes(b.id))];
    L.blocks.forEach((b) => { if (b.id === 'status' || waste.includes(b.id)) b.w = 12; if (b.id === 'greeting') b.on = false; if (b.id === 'cams' && s.homeCams.length) b.on = true; });
    delete s.order.lookb;
    L.statusStyle = 'bar';
    L.tab = { ...L.tab, kpis: 'x', rooms: 'x', termine: 'x', greeting: 'x' };
    L.calm = 1;
  }
  _tabNm(x, names) { return `${names[x.id] || ''} ${x.def.label || ''} ${x.def.id || x.def.type || ''}`; }
  /* Liste für den Design-Dialog: alle Blöcke und Karten der Startseite mit ihrer Platzierung im Tablet */
  _tabRows() {
    const L = this._set.look; const cat = this._cardCat(); const names = this._cardNames(cat); const seen = new Set(); const ent = [];
    BLOCK_DEF.filter((d) => d[0] !== 'reg').forEach((d) => ent.push({ key: d[0], name: d[1], nm: '' }));
    L.blocks.filter((b) => b.id.startsWith('c:')).forEach((b) => { const it = cat.find((x) => x.id === b.id.slice(2)); if (it) { seen.add(it.id); ent.push({ key: b.id, name: names[it.id], nm: this._tabNm(it, names) }); } });
    this._regItems('home').forEach((x) => { if (!seen.has(x.id)) { seen.add(x.id); ent.push({ key: `c:${x.id}`, name: names[x.id] || x.def.label, nm: this._tabNm(x, names) }); } });
    return ent.map((e) => { const cur = this._tabSide(e.key, e.nm) === 'x' ? 'x' : 'an'; return `<div class="lkl">${esc(e.name)}</div><div class="lkc">${TAB_SIDES.map(([v, l]) => `<button class="pill ${cur === v ? 'sel' : ''}" data-act="tabset" data-k="${esc(e.key)}" data-v="${v}">${l}</button>`).join('')}</div>`; }).join('');
  }
  _bHead(f) {
    const L = this._set.look; const h = this._hass; const lang = (h.locale && h.locale.language) || 'de'; const now = new Date();
    const wx = f.wx && typeof f.wx.attributes.temperature === 'number' ? f.wx : null;
    const date = now.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' });
    const time = now.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
    const clk = (L.showClock || (L.showWeather && wx)) ? `<div class="clk">${L.showClock ? `<div class="dt"><small>${esc(date)}</small><b>${esc(time)}</b></div>` : ''}${L.showClock && L.showWeather && wx ? '<i class="sp"></i>' : ''}${L.showWeather && wx ? `<div class="wxx" data-act="info" data-id="${wx.entity_id}"><ha-icon icon="${WX[wx.state] || 'mdi:weather-cloudy'}"></ha-icon><div><b>${Math.round(wx.attributes.temperature)}°</b><small>${esc(WXL[wx.state] || '')}</small></div></div>` : ''}</div>` : '';
    return `<div class="hd2"><div class="lg"><ha-icon icon="mdi:home-variant-outline"></ha-icon></div><div class="tx"><h1>${esc(L.title)}</h1>${L.sub ? `<div class="sub">${esc(L.sub)}</div>` : ''}</div>${clk}
      <div class="tb">${f.apill}<button class="rb ${this._edit ? 'sel' : ''}" data-act="edit" aria-label="Bearbeiten"><ha-icon icon="mdi:pencil"></ha-icon></button><button class="rb" data-act="look" aria-label="Design"><ha-icon icon="mdi:palette-outline"></ha-icon></button></div></div>`;
  }
  /* Chips: frei setzbarer Block, leer ausgeblendet */
  _bChips(f) {
    const pills = String(f.pills).replace(/\s/g, '') ? `<div class="pills" style="margin:0">${f.pills}</div>` : '';
    return `${this._calm() ? this._modes() : ''}${pills}`;
  }
  _modes() {
    const h = this._hass;
    const list = this._set.pinned.filter((p) => ['input_boolean', 'switch'].includes(dom(p.entity))).map((p) => {
      const st = h.states[p.entity]; if (!st || this._ua(p.entity)) return '';
      if (p.only && INACTIVE.includes(st.state) && !this._edit) return '';
      return `<button class="md ${st.state === 'on' ? 'on' : ''}" data-act="info" data-id="${esc(p.entity)}"><b>${esc(st.attributes.friendly_name || p.entity)}</b><span>${esc(this._state(st))}</span></button>`;
    }).filter(Boolean);
    return list.length ? `<div class="mds ${list.length === 2 || list.length === 4 ? 'two' : ''}">${list.join('')}</div>` : '';
  }
  /* Hinweise (Lüften) und Meldungen: nur sichtbar, wenn es etwas zu melden gibt ("Alles in Ordnung" zeigt der Hausstatus) */
  _bAlerts(f) {
    /* Ist der Hausstatus eingeblendet, zeigt er Meldung und Lüftungsempfehlung selbst: hier nichts doppelt */
    const st = this._set.look.blocks.find((b) => b.id === 'status'); if (st && st.on) return '';
    return `${this._vent()}${f.alN.length ? f.note : ''}`;
  }
  _kpiName(x) {
    if (x.title) return x.title;
    if (x.k === 'entity') { const st = x.id && this._hass.states[x.id]; return st ? (st.attributes.friendly_name || x.id) : 'Eigene Kennzahl'; }
    return KPI_DEF[x.k][0];
  }
  _bKpis(f) {
    const L = this._set.look; const h = this._hass; const D = f.D;
    const d1 = (v) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const fmt = (v) => Number(v).toLocaleString('de-DE', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 });
    const lightsAll = (D.light || []).filter((l) => l.state !== 'unavailable');
    const climOn = (D.climate || []).filter((c) => !['off', 'unavailable', 'unknown'].includes(c.state) && typeof c.attributes.temperature === 'number');
    const mk = (x) => {
      const k = x.k; const own = x.id && h.states[x.id] ? h.states[x.id] : null; const ov = own ? parseFloat(own.state) : NaN;
      let ic = KPI_DEF[k][1]; let val = null; let sub = ''; let act = 'noop'; let id = '';
      const room = (e) => this._aname(this._areaOf(e)) || '';
      if (k === 'lights') { val = `${f.lights.length}<small> / ${lightsAll.length}</small>`; sub = 'Lichter an'; act = 'lights'; }
      else if (k === 'heat') {
        if (own && dom(x.id) === 'climate') { const tg = own.attributes.temperature; val = typeof tg === 'number' ? `${d1(tg)}°` : esc(this._state(own)); sub = room(x.id) || cleanName(own.attributes.friendly_name || ''); act = 'info'; id = x.id; }
        else if (climOn.length) { const avg = climOn.reduce((a, c) => a + c.attributes.temperature, 0) / climOn.length; const hn = climOn.filter((c) => c.attributes.hvac_action === 'heating').length; val = `${d1(avg)}°`; sub = `Ø Soll · ${hn} von ${climOn.length} heizen`; act = 'heatall'; }
        else if ((D.climate || []).length) { val = 'Aus'; sub = 'Keine Heizung aktiv'; act = 'heatall'; }
      } else if (k === 'temp') {
        let v = !isNaN(ov) ? ov : (f.temp !== null ? parseFloat(f.temp) : null); sub = !isNaN(ov) ? room(x.id) : 'Alle Räume';
        if (v === null) { const l = (D.sensor || []).filter((y) => y.attributes.device_class === 'temperature' && !OUTDOOR.includes(this._areaOf(y.entity_id)) && !isNaN(parseFloat(y.state))).map((y) => parseFloat(y.state)); if (l.length) v = l.reduce((a, b) => a + b, 0) / l.length; }
        if (v !== null) { val = `${d1(v)}°`; if (!isNaN(ov)) { act = 'info'; id = x.id; } }
      } else if (k === 'hum') {
        const v = !isNaN(ov) ? ov : f.hum;
        if (v !== null && v !== undefined) { val = `${Math.round(v)}<small> %</small>`; sub = !isNaN(ov) ? room(x.id) : 'Alle Räume'; if (!isNaN(ov)) { act = 'info'; id = x.id; } }
      } else if (k === 'power') {
        const e = own ? x.id : this._slot('e_consumption'); const v = e ? this._num(e) : null; if (v !== null) { val = this._w(v); sub = 'Aktuell'; act = 'info'; id = e; }
      } else if (k === 'open') {
        const n = Object.values(h.states).filter((y) => dom(y.entity_id) === 'binary_sensor' && ['door', 'window', 'opening', 'garage_door'].includes(y.attributes.device_class) && y.state === 'on' && !this._set.excludeEntities.includes(y.entity_id) && !this._set.excludeAreas.includes(this._areaOf(y.entity_id))).length;
        val = String(n); sub = n ? 'offen' : 'alles zu';
      } else if (k === 'persons') { if (f.persons.length) { val = `${f.home}<small> / ${f.persons.length}</small>`; sub = 'zu Hause'; } }
      else if (k === 'entity') {
        if (!own) return '';
        const u = own.attributes.unit_of_measurement || ''; ic = this._icon(own);
        val = !isNaN(ov) ? `${fmt(ov)}${u ? `<small> ${esc(u)}</small>` : ''}` : esc(this._state(own)); sub = room(x.id); act = 'info'; id = x.id;
      }
      if (val === null) return '';
      return `<div class="kp ${k}" data-act="${act}" data-id="${esc(id)}"><div class="ic"><ha-icon icon="${ic}"></ha-icon></div><div class="t"><b>${esc(this._kpiName(x))}</b><strong>${val}</strong><span>${esc(sub)}</span></div>${act !== 'noop' ? '<div class="go"><ha-icon icon="mdi:chevron-right"></ha-icon></div>' : ''}</div>`;
    };
    const html = L.kpis.map(mk).join('');
    return html ? `<div class="kps">${html}</div>` : '';
  }
  _areaTemp(aid, ents) {
    const st = this._hass.states; const rs = this._set.roomSensors[aid] || {};
    const num = (id) => { const x = id && st[id]; const v = x ? parseFloat(x.state) : NaN; return isNaN(v) ? null : v; };
    const own = num(rs.temp); if (own !== null) return own;
    const DER = /taupunkt|dew|frost|hitzeindex|heat.?index|humidex|simmer|soll|target|offset|setpoint|gef(ü|u)hlt|feels|comfort|absolut/i;
    const l = ents.filter((x) => dom(x.entity_id) === 'sensor' && x.attributes.device_class === 'temperature' && !isNaN(parseFloat(x.state)) && !DER.test(`${x.entity_id} ${x.attributes.friendly_name || ''}`));
    const x = l.find((y) => !/thermostat/i.test(y.attributes.friendly_name || y.entity_id)) || l[0]; if (x) return parseFloat(x.state);
    const c = ents.find((y) => dom(y.entity_id) === 'climate' && typeof y.attributes.current_temperature === 'number');
    return c ? c.attributes.current_temperature : null;
  }
  _bRooms(f) {
    const L = this._set.look; const h = this._hass; const all = [];
    this._roomData().forEach((fl) => fl.areas.forEach((a) => all.push({ ...a, floor: fl.id })));
    const list = L.rooms.length ? L.rooms.map((id) => all.find((a) => a.id === id)).filter(Boolean) : all.filter((a) => !['fahrzeug', 'system', 'allgemein'].includes(a.id)).slice(0, L.roomMax);
    if (!list.length) return '';
    const d1 = (v) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const wt = f.wx && typeof f.wx.attributes.temperature === 'number' ? f.wx.attributes.temperature : null;
    const tiles = list.map((a) => {
      const ar = (h.areas && h.areas[a.id]) || {}; const ents = a.ents;
      const lg = ents.filter((x) => dom(x.entity_id) === 'light' && x.state !== 'unavailable'); const lon = lg.filter((x) => x.state === 'on').length;
      const act = ents.some((x) => ['light', 'fan', 'media_player'].includes(dom(x.entity_id)) && !INACTIVE.includes(x.state));
      const out = OUTDOOR.includes(a.id) || /garten|aussen|terrasse|balkon/.test(norm(a.name));
      const t = out ? wt : this._areaTemp(a.id, ents);
      const pic = L.roomImg && ar.picture && /^(https?:\/\/|\/)[^\s'"()<>]+$/.test(ar.picture) ? ar.picture : '';
      const bt = `${t !== null ? `<span><ha-icon icon="${out ? 'mdi:weather-sunny' : 'mdi:thermometer'}"></ha-icon>${out ? `Außen ${Math.round(t)}°` : `${d1(t)}°`}</span>` : ''}${lg.length ? `<span><ha-icon icon="mdi:lightbulb-outline"></ha-icon>${lon} / ${lg.length}</span>` : ''}`;
      return `<div class="rm ${pic ? 'img' : ''}" ${pic ? `style="background-image:url('${esc(pic)}')"` : ''} data-act="gotoroom" data-id="${esc(a.id)}" data-f="${esc(a.floor)}"><div class="tp"><ha-icon icon="${esc(ar.icon || roomIcon(a.name))}"></ha-icon><span class="n">${esc(a.name)}</span><span class="st ${act ? '' : 'off'}">${act ? 'AN' : 'AUS'}</span></div><div class="bt">${bt}<span class="go"><ha-icon icon="mdi:chevron-right"></ha-icon></span></div></div>`;
    }).join('');
    return `<div class="rms">${tiles}</div>`;
  }
  /* Innentemperatur für die Kugel: Mittel der Thermostate, sonst der Raumsensoren (ohne Außenbereiche) */
  _orbTemp(f) {
    if (f.temp !== null && f.temp !== undefined) { const v = parseFloat(f.temp); if (!isNaN(v)) return v; }
    const l = ((f.D && f.D.sensor) || []).filter((y) => y.attributes.device_class === 'temperature' && !OUTDOOR.includes(this._areaOf(y.entity_id)) && !isNaN(parseFloat(y.state))).map((y) => parseFloat(y.state));
    return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
  }
  _orbWatts() {
    const e = this._slot('e_consumption'); if (!e) return null;
    const v = this._num(e); if (v === null) return null;
    const st = this._hass.states[e];
    return st && /^kw$/i.test(st.attributes.unit_of_measurement || '') ? v * 1000 : v;
  }
  _bStatus(f) {
    const L = this._set.look; const al = f.al; const worst = al.length ? Math.min(...al.map((a) => a.sev)) : 9;
    const cls = !al.length ? '' : worst === 0 ? 'bad' : 'warn';
    const t = al.length ? al[this._ai % al.length].text : (L.statusOk || 'Alles in Ordnung');
    const sub = al.length ? `${al.length} Meldung${al.length > 1 ? 'en' : ''}` : (L.statusSub || (f.persons.length ? `${f.home}/${f.persons.length} zu Hause` : ''));
    if (L.statusStyle === 'bar') {
      const vent = this._vent(); const note = f.alN.length ? f.note : '';
      return vent || note ? `<div class="calmst">${note}${vent}</div>` : (this._edit ? f.note : '');
    }
    if (L.statusStyle !== 'text') {
      const tone = orbTone(this._orbTemp(f), worst); const tempo = orbTempo(this._orbWatts());
      const rings = L.statusStyle !== 'orb'; const now = Date.now() / 1000;
      /* negative Verzögerung = Phase der Uhr: nach jedem Neuzeichnen läuft die Kugel an derselben Stelle weiter statt zu springen */
      const st = `--o1:${tone.hi};--o2:${tone.mid};--o3:${tone.lo};--ot:${tempo.toFixed(1)}s;--od:-${(now % tempo).toFixed(2)}s${rings ? `;--r1d:-${(now % 34).toFixed(1)}s;--r2d:-${(now % 48).toFixed(1)}s;--r3d:-${(now % 62).toFixed(1)}s` : ''}`;
      const rg = rings ? '<span class="orr"><span class="rw w1"><i class="rs"></i></span><span class="rw w2"><i class="rs"></i></span><span class="rw w3"><i class="rs"></i></span></span>' : '';
      return `<div class="tl hs orb ${rings ? 'rings ' : ''}${cls}" data-act="alerts" style="${st}"><div class="th"><ha-icon icon="mdi:home-variant-outline"></ha-icon>Hausstatus</div><div class="oz" aria-hidden="true">${rg}<i class="oh"></i><i class="oc"></i><i class="ob">${al.length ? '<ha-icon icon="mdi:bell-ring-outline"></ha-icon>' : ''}</i></div><div class="tx"><b>${esc(t)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}${this._vent(true)}</div></div>`;
    }
    return `<div class="tl hs" data-act="alerts"><div class="th"><ha-icon icon="mdi:home-variant-outline"></ha-icon>Hausstatus</div><div class="ck ${cls}"><ha-icon icon="${al.length ? 'mdi:bell-ring-outline' : 'mdi:check'}"></ha-icon></div><div class="tx"><b>${esc(t)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}${this._vent(true)}</div></div>`;
  }
  _bGreeting(f) {
    const L = this._set.look; const txt = String(L.greet || '').replace(/\{name\}/gi, f.nm || '').replace(/\{gruss\}/gi, f.greet).trim();
    if (!txt) return '';
    const img = /^(https?:\/\/|\/)[^\s'"()<>]+$/.test(L.greetImg || '') ? L.greetImg : '';
    return `<div class="gt ${img ? 'img' : ''}" ${img ? `style="background-image:url('${esc(img)}')"` : ''}><div class="s">${esc(txt)}<ha-icon icon="mdi:heart-outline"></ha-icon></div></div>`;
  }

  /* ---------- Termine aus Kalender-Entitäten (Kachel-Startseite) ---------- */
  _calIds() {
    const L = this._set.look; const h = this._hass;
    if (L.cals.length) return L.cals.filter((id) => h.states[id]);
    return (this._byDomain().calendar || []).filter((c) => !EV_CALX.test(norm(`${c.entity_id} ${c.attributes.friendly_name || ''}`))).map((c) => c.entity_id);
  }
  _evNorm(r, id) {
    const resp = r && !Array.isArray(r) && (r.response || r); const e = Array.isArray(r) ? r : resp && resp[id] && resp[id].events;
    if (!Array.isArray(e)) return null;
    const day = (v) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(v)); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(v); };
    const part = (v) => (v && typeof v === 'object' ? (v.dateTime || v.date) : v);
    return e.map((x) => {
      const s = part(x.start); if (!s) return null;
      const en = part(x.end); const all = /^\d{4}-\d\d-\d\d$/.test(String(s));
      const a = day(s); const b = en ? day(en) : a; if (isNaN(a.getTime())) return null;
      return { t: String(x.summary || x.title || ''), s: a.getTime(), e: isNaN(b.getTime()) ? a.getTime() : b.getTime(), all, cal: id };
    }).filter(Boolean);
  }
  _evFetch(id) {
    const cache = this._evc || (this._evc = {}); const dk = new Date().toDateString(); const h = this._hass;
    const n = cache[id] || (cache[id] = { at: 0, ev: null, busy: false, dk, h: '' });
    if (!h || typeof h.callWS !== 'function') return n;
    n.busy = true; n.dk = dk;
    const a = WC.day(new Date()); const b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 30);
    const tries = [
      () => h.callWS({ type: 'call_service', domain: 'calendar', service: 'get_events', service_data: { start_date_time: a.toISOString(), end_date_time: b.toISOString() }, target: { entity_id: id }, return_response: true }),
      () => h.callApi('GET', `calendars/${id}?start=${encodeURIComponent(a.toISOString())}&end=${encodeURIComponent(b.toISOString())}`),
    ];
    (async () => {
      let ev = null;
      for (const t of tries) { try { ev = this._evNorm(await t(), id); if (ev) break; } catch (_) { /* nächster Versuch */ } }
      const hh = JSON.stringify(ev || []); const changed = hh !== n.h; n.h = hh; n.busy = false;
      if (ev) { n.ev = ev; n.at = Date.now(); } else n.at = Date.now() - 540000; /* nach einer Minute erneut versuchen */
      if (changed) this._wcDone();
    })();
    return n;
  }
  _events() {
    const cache = this._evc || (this._evc = {}); const now = Date.now(); const dk = new Date().toDateString();
    let list = []; let busy = false; const ids = this._calIds();
    ids.forEach((id) => {
      let n = cache[id];
      if (!n || (!n.busy && (n.dk !== dk || now - n.at > 600000))) n = this._evFetch(id);
      if (n.busy && !n.ev) busy = true;
      if (n.ev) list = list.concat(n.ev);
    });
    list = list.filter((x) => x.e > now || x.s > now).sort((x, y) => x.s - y.s);
    return { list, busy, n: ids.length };
  }
  _evRow(x) {
    const now = new Date(); const d0 = new Date(x.s); const dd = Math.round((WC.day(d0) - WC.day(now)) / 86400000);
    const d = dd < 0 ? now : d0;
    const dl = dd <= 0 ? 'Heute' : dd === 1 ? 'Morgen' : d.toLocaleDateString('de-DE', { weekday: 'short' }).replace(/\.$/, '');
    const dn = d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
    const tm = x.all ? 'ganztägig' : `${d0.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`;
    return `<div class="ev ${dd <= 0 ? 'today' : ''}" data-act="info" data-id="${esc(x.cal)}"><i></i><div><b>${esc(dl)}, ${esc(dn)}</b><span><em>${tm}</em><span class="tt" style="display:inline">${esc(x.t)}</span></span></div></div>`;
  }
  _bTermine() {
    const L = this._set.look; const ev = this._events();
    const rows = ev.list.slice(0, L.evMax).map((x) => this._evRow(x)).join('');
    const none = !ev.n ? 'Keine Kalender gefunden' : ev.busy ? 'Termine werden geladen …' : 'Keine anstehenden Termine';
    return `<div class="tl"><div class="th"><ha-icon icon="mdi:calendar-month-outline"></ha-icon>Termine${ev.list.length ? '<span class="all" data-act="evall">Alle anzeigen<ha-icon icon="mdi:chevron-right"></ha-icon></span>' : ''}</div>${rows || `<div class="ev none">${none}</div>`}</div>`;
  }
  _card(st, sub, pinId, edit, cls, p) {
    const x = edit && pinId ? `<span class="x" data-act="unpin" data-id="${pinId}"><ha-icon icon="mdi:close"></ha-icon></span><span class="mini po" data-act="ponly" data-id="${pinId}"><ha-icon icon="${p && p.only ? 'mdi:flash' : 'mdi:flash-off'}"></ha-icon></span><span class="mini sz" data-act="size" data-id="${pinId}" data-d="${this._set.size[pinId] || 's'}"><ha-icon icon="${SIZE_ICON[this._set.size[pinId] || 's']}"></ha-icon></span>${this._tools('pinned', pinId, null)}` : '';
    if (dom(st.entity_id) === 'camera') return this._camHtml(st, 'pinned', x);
    const sp = this._special(st, x, cls || ''); if (sp) return sp;
    const lit = ['light', 'switch', 'fan', 'input_boolean', 'humidifier', 'media_player', 'cover', 'lock'].includes(dom(st.entity_id)) && !INACTIVE.includes(st.state) && st.state !== 'closed';
    return `<div class="card ${lit ? 'on' : ''} ${cls || ''}" data-act="info" data-id="${st.entity_id}">${x}<ha-icon icon="${this._icon(st)}"></ha-icon><div><b>${esc(st.attributes.friendly_name || st.entity_id)}</b><span>${esc(sub)}</span></div></div>`;
  }
  _special(st, extra, cls) {
    const d = dom(st.entity_id);
    if (d === 'climate') return this._climCard(st, extra, cls);
    if (d === 'vacuum') return this._vacCard(st, extra, cls);
    return null;
  }
  _climCard(st, extra, cls) {
    const a = st.attributes; const cur = a.current_temperature; const tgt = a.temperature;
    const min = a.min_temp ?? 5; const max = a.max_temp ?? 30; const step = a.target_temp_step || 0.5;
    const act = a.hvac_action;
    const label = st.state === 'unavailable' ? 'Offline' : st.state === 'off' ? 'Aus' : act === 'heating' ? 'Heizt' : act === 'cooling' ? 'Kühlt' : act === 'idle' ? 'Leerlauf' : st.state === 'heat' ? 'Heizen' : ({ cool: 'Kühlen', auto: 'Auto', dry: 'Entfeuchten', fan_only: 'Lüften', heat_cool: 'Auto' }[st.state] || st.state);
    const pct = typeof tgt === 'number' ? Math.min(1, Math.max(0, (tgt - min) / (max - min))) : 0;
    const slider = typeof tgt === 'number' ? `<div class="vs" data-id="${st.entity_id}" data-min="${min}" data-max="${max}" data-step="${step}"><div class="vf" style="height:calc(40px + (100% - 40px) * ${pct})"></div><div class="vt" style="bottom:calc(2px + (100% - 40px) * ${pct})"><i>${tgt.toFixed(1)}</i></div></div>` : '';
    return `<div class="cl ${act === 'heating' ? 'heat' : ''} ${cls || ''}">${extra}<div class="clm" data-act="info" data-id="${st.entity_id}"><div class="clt"><ha-icon icon="${(a.hvac_modes || []).includes('cool') ? 'mdi:air-conditioner' : 'mdi:radiator'}"></ha-icon><em>${label}</em></div><div class="cv">${typeof cur === 'number' ? cur.toFixed(1) : '–'}°</div><div class="cn">${esc(a.friendly_name || st.entity_id)}</div><div class="cs">${typeof tgt === 'number' ? `Soll ${tgt.toFixed(1)}°` : ''}</div></div>${slider}</div>`;
  }
  _vacCard(st, extra, cls) {
    const a = st.attributes; const run = st.state === 'cleaning';
    const bat = typeof a.battery_level === 'number' ? a.battery_level : (a.battery ? parseInt(a.battery, 10) : null);
    const txt = (VAC[st.state] || st.state) + (bat !== null && !isNaN(bat) ? ` · ${bat} %` : '');
    return `<div class="vc ${run ? 'run' : ''} ${cls || ''}">${extra}<div class="vm" data-act="info" data-id="${st.entity_id}"><ha-icon icon="mdi:robot-vacuum"></ha-icon><b>${esc(a.friendly_name || st.entity_id)}</b><span>${esc(txt)}</span></div>
      <div class="vb"><button class="sq" data-act="vstart" data-id="${st.entity_id}" aria-label="${run ? 'Pausieren' : 'Starten'}"><ha-icon icon="${run ? 'mdi:pause' : 'mdi:play'}"></ha-icon></button><button class="sq" data-act="vdock" data-id="${st.entity_id}" aria-label="Zur Station"><ha-icon icon="mdi:home-import-outline"></ha-icon></button></div></div>`;
  }

  /* ---------- Steckdosen ---------- */
  _plugPower(id) {
    if (!this._pwMap) {
      const h = this._hass; const m = {}; const byDev = {};
      for (const k in h.entities || {}) {
        const r = h.entities[k]; const st = h.states[k];
        if (r && r.device_id && st && dom(k) === 'sensor' && st.attributes.device_class === 'power' && st.attributes.unit_of_measurement === 'W' && !isHid(r)) (byDev[r.device_id] || (byDev[r.device_id] = [])).push(k);
      }
      for (const k in h.entities || {}) { const r = h.entities[k]; if (r && dom(k) === 'switch' && r.device_id && byDev[r.device_id]) m[k] = byDev[r.device_id][0]; }
      this._pwMap = m;
    }
    return this._pwMap[id] || null;
  }
  _peak(id) {
    const pk = this._pk || (this._pk = {}); const c = pk[id];
    if (c && (c.busy || Date.now() - c.at < 600000)) return c;
    pk[id] = { ...(c || {}), busy: true, at: c ? c.at : 0 };
    const start = new Date(); start.setHours(0, 0, 0, 0);
    this._hass.callWS({ type: 'history/history_during_period', start_time: start.toISOString(), end_time: new Date().toISOString(), entity_ids: [id], include_start_time_state: true, significant_changes_only: false, minimal_response: true, no_attributes: true })
      .then((r) => {
        let best = null;
        for (const x of (r && r[id]) || []) {
          const v = parseFloat(x.s !== undefined ? x.s : x.state); if (isNaN(v)) continue;
          if (!best || v > best.v) best = { v, t: x.lu !== undefined ? x.lu * 1000 : new Date(x.last_updated || x.last_changed).getTime() };
        }
        pk[id] = { at: Date.now(), v: best && best.v, t: best && best.t };
        if (!this._edit) { clearTimeout(this._rt); this._rt = setTimeout(() => this._render(), 100); }
      }).catch(() => { pk[id] = { at: Date.now() }; });
    return pk[id];
  }
  _plugCard(st, pw, extra, cls, area) {
    const on = st.state === 'on'; const ps = this._hass.states[pw]; const v = ps ? parseFloat(ps.state) : NaN;
    const pk = this._peak(pw);
    let n = st.attributes.friendly_name || st.entity_id;
    if (area && n.toLowerCase().startsWith(area.toLowerCase() + ' ') && n.length > area.length + 1) n = n.slice(area.length + 1);
    const peak = pk && typeof pk.v === 'number' ? `Spitze ${Math.round(pk.v)} W um ${new Date(pk.t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : '';
    return `<div class="pl ${on ? 'on' : ''} ${cls || ''}">${extra}<div class="plt" data-act="toggle" data-id="${st.entity_id}"><ha-icon icon="mdi:power-plug${on ? '' : '-off'}-outline"></ha-icon><em>${st.state === 'unavailable' ? 'Offline' : on ? 'Ein' : 'Aus'}</em></div>
      <div class="plv" data-act="info" data-id="${st.entity_id}">${isNaN(v) ? '–' : Math.round(v * 10) / 10}<small>W</small></div><div class="cn" data-act="info" data-id="${st.entity_id}">${esc(n)}</div>${peak ? `<div class="cs">${peak}</div>` : ''}</div>`;
  }

  /* ---------- Geräte, Pakete, Drucker ---------- */
  _fmtMin(m) { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; }
  _dur(st) {
    if (!st || ['unavailable', 'unknown', 'none', ''].includes(st.state)) return null;
    const x = st.state; const n = parseFloat(x);
    if (/^\d+:\d{2}(:\d{2})?$/.test(x)) { const p = x.split(':').map(Number); return p[0] * 60 + p[1] + (p[2] || 0) / 60; }
    if (/\d{4}-\d{2}-\d{2}T/.test(x)) return Math.max(0, (new Date(x).getTime() - Date.now()) / 60000);
    if (isNaN(n)) return null;
    const u = st.attributes.unit_of_measurement;
    return u === 's' ? n / 60 : u === 'h' ? n * 60 : n;
  }
  _appls() { return this._cfg.appliances || this._auto().appls; }
  _applInfo(a) {
    const z = this._hass.states[`${a.base}_zustand`]; if (!z) return null;
    const stt = z.state; const off = ['off', 'unavailable', 'unknown', 'none', ''].includes(stt);
    const done = ['finished', 'end'].includes(stt);
    const active = !off && !done && !['pause', 'paused', 'ready', 'idle'].includes(stt);
    let prog = this._num(`${a.base}_fortschritt`); if (prog !== null && prog <= 1 && prog > 0) prog *= 100;
    const left = this._dur(this._hass.states[`${a.base}_verbleibende_zeit`]);
    const pr = this._hass.states[`${a.base}_programm`];
    const prg = pr && !['unavailable', 'unknown', 'none', 'off', ''].includes(pr.state) ? pr.state : null;
    return { off, done, active, prog, left, program: prg ? human(prg) : null, label: done ? a.hint : (APL[stt] || human(stt)) };
  }
  _applCard(a) {
    const i = this._applInfo(a); if (!i) return '';
    const sub = [i.label, i.active && i.left !== null ? `noch ${this._fmtMin(i.left)}` : null, i.active ? i.program : null].filter(Boolean).join(' · ');
    return `<div class="ap ${i.active ? 'run' : ''}" data-act="info" data-id="${a.base}_zustand"><div class="h"><ha-icon icon="${a.icon}"></ha-icon><div><b>${esc(a.title)}</b><span>${esc(i.off ? 'Aus' : sub)}</span></div></div>${i.active && i.prog !== null ? `<div class="bar"><i style="width:${Math.round(i.prog)}%"></i></div>` : ''}</div>`;
  }
  _pkgs(st0, days) {
    const st = st0 || this._xs('packages'); if (!st) return null;
    const arr = (v) => (Array.isArray(v) ? v : []);
    const keep = (x) => this._pkgKeep(x, days);
    const dhl = arr(st.attributes.dhl).filter((x) => x && x.tracking_id && keep(x));
    const amz = arr(st.attributes.amazon).filter((x) => x && x.tracking_id && keep(x));
    return { st, n: dhl.length + amz.length, today: parseInt(st.attributes.today_count, 10) || 0, dhl, amz };
  }
  /* Offene Sendungen immer, zugestellte nur die letzten PKG_DAYS Tage (wie Zuhause 3.0); die Gerätekarte stellt die Tage ein */
  _pkgKeep(x, days = PKG_DAYS) {
    const txt = `${x.status || ''} ${x.short_status || ''}`.toLowerCase();
    const done = x.delivered === true || String(x.delivered).toLowerCase() === 'true' || String(x.group || '').toLowerCase() === 'delivered' || String(x.short_status || '').toUpperCase() === 'DELIVERED' || txt.includes('zugestellt');
    if (!done) return true;
    const cut = new Date(); cut.setHours(0, 0, 0, 0); cut.setDate(cut.getDate() - days);
    let d = null;
    const m = String(x.status || '').match(/(\d{1,2})\.\s*(Januar|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)/i);
    if (m) {
      const mo = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'].indexOf(m[2].toLowerCase().replace('maerz', 'märz'));
      const now = new Date(); d = new Date(now.getFullYear(), mo, Number(m[1]), 12);
      if (d.getTime() > now.getTime() + 7 * 864e5) d.setFullYear(now.getFullYear() - 1);
    } else {
      const t = new Date(x.event_time || x.last_changed || 0);
      if (!Number.isNaN(t.getTime())) d = t;
    }
    return !d || d.getTime() >= cut.getTime();
  }
  _pkgPanel(pk, max) {
    const all = [...pk.dhl.map((x) => ({ t: `DHL ${x.tracking_id || ''}`, s: x.short_status || x.status, p: typeof x.progress === 'number' ? x.progress / 5 : null })),
      ...pk.amz.map((x) => ({ t: x.custom_name || x.friendly_name || 'Amazon', s: x.status || x.short_status, p: null }))];
    const rows = max > 0 ? all.slice(0, max) : all; const more = all.length - rows.length;
    return this._panel('mdi:package-variant-closed', 'Pakete', pk.today > 0 ? `${pk.today} heute in Zustellung` : 'Sendungen', pk.n, (rows.map((r) => `<div class="pkr"><b>${esc(r.t)}</b><span>${esc(r.s || '')}</span>${r.p !== null ? `<div class="bar"><i style="width:${Math.round(r.p * 100)}%"></i></div>` : ''}</div>`).join('') || '<div class="empty">Keine Sendungen unterwegs.</div>') + (more > 0 ? `<div class="empty">+ ${more} weitere</div>` : ''), pk.st.entity_id);
  }
  _panel(icon, title, sub, big, body, id) {
    return `<div class="en" data-act="info" data-id="${id}"><div class="hd"><div class="ib"><ha-icon icon="${icon}"></ha-icon></div><div><b>${esc(title)}</b><span>${esc(sub)}</span></div><div class="big">${big}</div></div>${body || ''}</div>`;
  }
  _printerInfo() {
    const stt = this._xs('printer_status'); if (!stt) return null;
    const prog = this._num(this._xid('printer_progress'));
    const left = this._dur(this._hass.states[this._xid('printer_left')]);
    const active = /print|run/.test(stt.state) && !/idle|complete|finish/.test(stt.state);
    return { st: stt, prog, left, active, nozzle: this._num(this._xid('printer_nozzle')), bed: this._num(this._xid('printer_bed')) };
  }
  _xid(k) { return this._slot(k); }
  _xs(k) { const st = this._hass.states[this._xid(k)]; return st && !['unavailable', 'unknown'].includes(st.state) ? st : null; }
  _stat(icon, label, val, unit, id) {
    return `<div class="card" data-act="info" data-id="${id}"><ha-icon icon="${icon}"></ha-icon><div><b>${esc(val)}${unit ? ` ${esc(unit)}` : ''}</b><span>${esc(label)}</span></div></div>`;
  }
  _de(v, d = 0) { return Number(v).toLocaleString('de-DE', { maximumFractionDigits: d }); }

  /* ---------- Tab Mehr ---------- */
_more() {
    const items = this._ord('more', this._regItems('more'), (x) => x.id);
    const cells = items.map((x) => this._cell(x, 'more')).filter(Boolean);
    return `<div class="rh"><h2>Mehr</h2><div class="inf">${this._editBtn()}</div></div>${this._hint()}<div class="grid">${cells.join('') || '<div class="empty">Keine weiteren Daten gefunden.</div>'}${this._edit ? '<div class="card add" data-act="add"><ha-icon icon="mdi:plus"></ha-icon>Karte hinzufügen</div>' : ''}</div>`;
  }

  /* ---------- Sichtbarkeitsregeln ---------- */
  _visCfg(id) { const c = this._set.vis && this._set.vis[id]; return c && c.rules && c.rules.length ? c : null; }
  _visOk(id) {
    const c = this._visCfg(id); if (!c) return true;
    try { return visEval(c, { states: this._hass.states, now: new Date(), userId: this._hass.user && this._hass.user.id }); } catch (_) { return true; }
  }
  _visSig() {
    const v = this._set.vis; const ids = Object.keys(v || {}); if (!ids.length || !this._hass) return '';
    const h = this._hass; const out = [];
    ids.forEach((k) => (v[k].rules || []).forEach((r) => {
      if (r.t === 'state' || (r.t === 'person' && r.id)) out.push(r.id + (h.states[r.id] ? h.states[r.id].state : ''));
      else if (r.t === 'sun' && h.states['sun.sun']) out.push(h.states['sun.sun'].state);
      else if (r.t === 'person') Object.keys(h.states).forEach((e) => { if (e.startsWith('person.')) out.push(e + h.states[e].state); });
    }));
    return out.join();
  }
  _visTools(id) {
    if (!this._edit) return '';
    return `<span class="mini ${this._visCfg(id) ? 'vsa' : ''}" data-act="vis" data-id="${esc(id)}" aria-label="Sichtbarkeit"><ha-icon icon="${this._visCfg(id) ? 'mdi:eye-check' : 'mdi:eye-settings-outline'}"></ha-icon></span>`;
  }
  _visName(id) { const it = this._allReg().find((x) => x.id === id); const n = it ? this._cardNames(this._cardCat())[it.id] : ''; return n || (it && it.def && it.def.label) || id; }
  _visSheet() {
    const id = this._vid; const c = (this._set.vis && this._set.vis[id]) || { act: 'show', mode: 'all', rules: [] };
    const h = this._hass; const nm = (e) => (h.states[e] ? (h.states[e].attributes.friendly_name || e) : (e || ''));
    const pill = (a, k, v, l, sel, i) => `<button class="pill ${sel ? 'sel' : ''}" data-act="${a}" ${i !== undefined ? `data-i="${i}" ` : ''}data-k="${k}" data-v="${esc(v)}">${l}</button>`;
    const rows = c.rules.map((r, i) => {
      const ty = VIS_TYPES.find((x) => x[0] === r.t) || VIS_TYPES[0]; let body = '';
      if (r.t === 'state') {
        body = `<button class="pill" data-act="vispick" data-i="${i}"><ha-icon icon="mdi:magnify"></ha-icon>${esc(r.id ? nm(r.id) : 'Entität wählen')}</button>
          <div class="lkc" style="margin-top:6px">${pill('visf', 'op', 'eq', 'ist', r.op === 'eq', i)}${pill('visf', 'op', 'ne', 'ist nicht', r.op === 'ne', i)}</div>
          <div class="lkc" style="margin-top:6px">${VIS_VALS.map(([v, l]) => pill('visf', 'v', v, l, String(r.v).toLowerCase() === v, i)).join('')}</div>
          <input class="visin lkin" data-i="${i}" data-f="v" placeholder="oder eigener Wert" value="${esc(VIS_VALS.some(([v]) => v === String(r.v).toLowerCase()) ? '' : r.v)}" style="margin-top:6px">`;
      } else if (r.t === 'person') {
        body = `<button class="pill" data-act="vispick" data-i="${i}"><ha-icon icon="mdi:account-search-outline"></ha-icon>${esc(r.id ? nm(r.id) : 'Irgendeine Person')}</button>
          <div class="lkc" style="margin-top:6px">${pill('visf', 'v', 'home', 'ist zu Hause', r.v === 'home', i)}${pill('visf', 'v', 'away', 'ist nicht zu Hause', r.v === 'away', i)}</div>`;
      } else if (r.t === 'sun') {
        body = `<div class="lkc">${pill('visf', 'v', 'day', 'Tag', r.v === 'day', i)}${pill('visf', 'v', 'night', 'Nacht', r.v === 'night', i)}</div>`;
      } else if (r.t === 'time') {
        body = `<div class="lkc"><span>von</span><input type="time" class="visin lkin" data-i="${i}" data-f="from" value="${esc(r.from)}" style="width:auto"><span>bis</span><input type="time" class="visin lkin" data-i="${i}" data-f="to" value="${esc(r.to)}" style="width:auto"></div>`;
      } else if (r.t === 'wd') {
        body = `<div class="lkc">${VIS_WD.map((l, d) => `<button class="pill ${r.days.includes(d) ? 'sel' : ''}" data-act="visday" data-i="${i}" data-v="${d}">${l}</button>`).join('')}</div><div class="hint">Ohne Auswahl gilt die Regel an jedem Tag.</div>`;
      } else if (r.t === 'user') {
        const ps = Object.values(h.states).filter((e) => e.entity_id.startsWith('person.') && e.attributes.user_id);
        body = `<div class="lkc">${ps.map((p) => `<button class="pill ${r.ids.includes(p.entity_id) ? 'sel' : ''}" data-act="visusr" data-i="${i}" data-id="${esc(p.entity_id)}">${esc(p.attributes.friendly_name || p.entity_id)}</button>`).join('') || '<span class="hint">Keine Personen mit Benutzerkonto gefunden.</span>'}</div><div class="hint">Gilt für den Benutzer, der gerade angemeldet ist. Ohne Auswahl gilt die Regel für alle.</div>`;
      }
      return `<div class="row" style="display:block"><div class="lkc" style="justify-content:space-between;margin-bottom:6px"><b><ha-icon icon="${ty[2]}" style="--mdc-icon-size:18px;vertical-align:-4px"></ha-icon> ${ty[1]}</b><button data-act="visdel" data-i="${i}" aria-label="Regel entfernen"><ha-icon icon="mdi:close"></ha-icon></button></div>${body}</div>`;
    }).join('');
    const types = VIS_TYPES.map(([k, l, ic]) => `<button class="pill" data-act="visadd" data-k="${k}"><ha-icon icon="${ic}"></ha-icon>${l}</button>`).join('');
    return `<h2>Sichtbarkeit</h2><div class="hint">${esc(this._visName(id))}</div>
      <div class="lkl">Karte</div><div class="lkc">${pill('visg', 'act', 'show', 'zeigen, wenn …', c.act === 'show')}${pill('visg', 'act', 'hide', 'ausblenden, wenn …', c.act === 'hide')}</div>
      ${c.rules.length > 1 ? `<div class="lkl">Bedingungen</div><div class="lkc">${pill('visg', 'mode', 'all', 'alle zutreffen', c.mode === 'all')}${pill('visg', 'mode', 'any', 'eine zutrifft', c.mode === 'any')}</div>` : ''}
      <div style="margin-top:8px">${rows || '<div class="hint">Noch keine Regel. Ohne Regel ist die Karte immer sichtbar.</div>'}</div>
      <h4>Regel hinzufügen</h4><div class="lkc">${types}</div>
      <div class="hint" style="margin-top:8px">Im Bearbeiten-Modus bleibt die Karte immer sichtbar, damit du sie weiter anpassen kannst.</div>
      <div class="row" style="border:0;margin-top:10px"><button data-act="visclr">Alle Regeln löschen</button><button class="sel" data-act="close">Fertig</button></div>`;
  }
  _visSet(fn) { const id = this._vid; const v = this._set.vis; const c = v[id] || (v[id] = { act: 'show', mode: 'all', rules: [] }); fn(c); this._save(); }

  /* ---------- Karten-Register ---------- */
  _allReg() {
    const s = this._set; const out = [];
    for (const def of REG) {
      let its = [];
      try { its = def.items(this) || []; } catch { its = []; }
      for (const it of its) {
        if (!it || !it.html) continue;
        out.push({ ...it, def, pl: def.fixed ? 'more' : (s.place[it.id] || (def.home ? 'home' : 'more')), size: s.size[it.id] || it.size || def.size || 's' });
      }
    }
    return out;
  }
  _regItems(where) { return this._allReg().filter((x) => x.pl === where); }
  _cell(x, scope) {
    const hd = this._set.hidden.includes(x.id);
    if (hd && !this._edit) return '';
    if (!this._edit && !this._visOk(x.id)) return '';
    const opts = { size: x.size, place: x.def.fixed ? null : scope, cfg: x.cfg, vis: true };
    return `<div class="mw sz-${x.size} ${x.id === 'quick' ? 'qw' : ''} ${hd ? 'hid' : ''}">${this._tools(scope, x.id, 'hidden', opts)}${x.html}</div>`;
  }

  /* ---------- Verlauf (Sparklines) ---------- */
  _hist(id, hours) {
    const hc = this._hc || (this._hc = {}); const k = `${id}|${hours}`; const c = hc[k];
    if (c && (c.busy || Date.now() - c.at < 600000)) return c.pts;
    const e = hc[k] = { at: c ? c.at : 0, pts: c ? c.pts : null, busy: true };
    const end = Date.now(); const t0 = end - hours * 3600000;
    this._hass.callWS({ type: 'history/history_during_period', start_time: new Date(t0).toISOString(), end_time: new Date(end).toISOString(), entity_ids: [id], include_start_time_state: true, significant_changes_only: false, minimal_response: true, no_attributes: true })
      .then((r) => {
        const raw = [];
        for (const x of (r && r[id]) || []) {
          const v = parseFloat(x.s !== undefined ? x.s : x.state); if (isNaN(v)) continue;
          const t = x.lu !== undefined ? x.lu * 1000 : new Date(x.last_updated || x.last_changed).getTime();
          raw.push([Math.max(t, t0), v]);
        }
        raw.sort((a, b) => a[0] - b[0]);
        const N = 48; const dt = (end - t0) / N; const pts = []; let j = 0; let last = raw.length ? raw[0][1] : null;
        for (let b = 0; b < N && raw.length; b++) {
          const hi = t0 + (b + 1) * dt; let sum = 0; let n = 0;
          while (j < raw.length && raw[j][0] < hi) { sum += raw[j][1]; n++; last = raw[j][1]; j++; }
          pts.push([t0 + (b + 0.5) * dt, n ? sum / n : last]);
        }
        e.pts = pts; e.at = Date.now(); e.busy = false;
        if (!this._edit && !this._dg && !this._sheet) { clearTimeout(this._hr); this._hr = setTimeout(() => this._render(), 300); }
      }).catch(() => { e.busy = false; e.at = Date.now() - 540000; });
    return e.pts;
  }
  _spark(pts, h, cls) {
    h = h || 44;
    if (!pts || pts.length < 2) return `<div class="spk" style="height:${h}px"></div>`;
    const vs = pts.map((p) => p[1]); let mn = Math.min(...vs); let mx = Math.max(...vs); if (mx - mn < 1e-9) { mn -= 1; mx += 1; }
    const W = 200; const a = pts[0][0]; const span = Math.max(1, pts[pts.length - 1][0] - a);
    const line = pts.map((p) => `${((p[0] - a) / span * W).toFixed(1)},${(h - 3 - (p[1] - mn) / (mx - mn) * (h - 6)).toFixed(1)}`).join(' ');
    return `<svg class="spk ${cls || ''}" viewBox="0 0 ${W} ${h}" preserveAspectRatio="none" style="height:${h}px"><polygon points="0,${h} ${line} ${W},${h}" fill="currentColor" opacity=".13"/><polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }
  _hrs(h) { return h < 24 ? `${h} h` : h === 24 ? '24 h' : `${Math.round(h / 24)} Tage`; }

  /* ---------- Schnellaktionen ---------- */
  /* Hervorheben, wenn an: eigene Entität je Taste; Skripte leuchten ohne Auswahl, solange sie laufen */
  _qhlEnt(id) { const e = this._set.qhl[id]; if (e) return e; return dom(id) === 'script' ? id : ''; }
  _qOn(id) {
    const e = this._qhlEnt(id); const st = e && this._hass.states[e];
    return !!st && !INACTIVE.includes(st.state);
  }
  _qhlSig() {
    const h = this._hass; if (!h) return '';
    return this._set.quick.map((id) => { const e = this._qhlEnt(id); return e && h.states[e] ? e + h.states[e].state : ''; }).join();
  }
  _quickHtml(q) {
    const h = this._hass;
    const chips = q.map((id) => {
      const st = h.states[id];
      const ic = id === '__alloff' ? 'mdi:lightbulb-group-off' : this._icon(st);
      const nm = id === '__alloff' ? 'Alles Licht aus' : (st.attributes.friendly_name || id);
      const hl = this._qOn(id); const hs = this._set.qhl[id];
      const tl = this._edit ? `<span class="qx qhs ${hs ? 'set' : ''}" data-act="qhlset" data-id="${esc(id)}" aria-label="Hervorheben, wenn an"><ha-icon icon="mdi:lightbulb-on-outline"></ha-icon></span><span class="qx" data-act="qdel" data-id="${esc(id)}"><ha-icon icon="mdi:close"></ha-icon></span>` : '';
      return `<button class="qa ${hl ? 'hl' : ''}" data-act="qrun" data-id="${esc(id)}"${hl ? ' aria-pressed="true"' : ''}><ha-icon icon="${ic}"></ha-icon>${esc(nm)}${tl}</button>`;
    }).join('');
    return `<div class="qs"><div class="qh"><ha-icon icon="mdi:flash"></ha-icon>Schnellaktionen</div><div class="qc">${chips}${this._edit ? '<button class="qa add" data-act="quick"><ha-icon icon="mdi:plus"></ha-icon>Aktion</button>' : ''}</div></div>`;
  }

  /* ---------- Batterien und Offline ---------- */
  _devName(id) {
    const h = this._hass; const r = h.entities && h.entities[id]; const dv = r && r.device_id && h.devices && h.devices[r.device_id];
    const n = dv && (dv.name_by_user || dv.name); if (n) return n;
    return cleanName(String((h.states[id] && h.states[id].attributes.friendly_name) || id).replace(/\s*(batterie|battery|akku)\s*(level|stand)?\s*$/i, ''));
  }
  _batteries(all) {
    const h = this._hass; const lim = this._set.battLimit; const ig = this._set.ignore; const out = [];
    for (const id in h.states) {
      const d = dom(id); if (d !== 'sensor' && d !== 'binary_sensor') continue;
      const st = h.states[id]; const a = st.attributes || {}; if (a.device_class !== 'battery' || ig.includes(id)) continue;
      const r = h.entities && h.entities[id]; if (isHid(r)) continue;
      if (BATX.test(norm(`${id} ${a.friendly_name || ''}`))) continue;
      let v = null;
      if (d === 'sensor') {
        v = parseFloat(st.state); if (isNaN(v) || (!all && v > lim)) continue;
        if (a.unit_of_measurement && a.unit_of_measurement !== '%') continue;
      } else if (st.state !== 'on') continue;
      out.push({ id, v, name: this._devName(id) });
    }
    return out.sort((x, y) => (x.v === null ? -1 : x.v) - (y.v === null ? -1 : y.v));
  }
  _battHtml(l) {
    const lim = this._set.battLimit; const ig = this._set.ignore.length;
    const rows = l.slice(0, 8).map((x) => `<div class="br" data-act="info" data-id="${x.id}"><ha-icon icon="${x.v === null ? 'mdi:battery-alert' : x.v <= 10 ? 'mdi:battery-10' : 'mdi:battery-30'}"></ha-icon><div class="t"><b>${esc(x.name)}</b><span>${esc(this._aname(this._areaOf(x.id)))}</span></div><em>${x.v === null ? 'schwach' : `${Math.round(x.v)} %`}</em>${this._edit ? `<span class="mini" data-act="ign" data-id="${x.id}"><ha-icon icon="mdi:eye-off"></ha-icon></span>` : ''}</div>`).join('');
    const more = l.length > 8 ? `<div class="pkr"><span>+ ${l.length - 8} weitere</span></div>` : '';
    const ed = this._edit ? `<div class="pills" style="margin-top:10px"><button class="pill" data-act="bl">Grenze ${lim} %</button>${ig ? `<button class="pill" data-act="ignclear">${ig} ausgeblendet, zurücksetzen</button>` : ''}</div>` : '';
    return `<div class="en nopt"><div class="hd"><div class="ib"><ha-icon icon="mdi:battery-alert-variant-outline"></ha-icon></div><div><b>Batterien schwach</b><span>bis ${lim} %</span></div><div class="big">${l.length}</div></div>${rows || '<div class="empty">Alle Batterien in Ordnung.</div>'}${more}${ed}</div>`;
  }
  _battAllHtml(l) {
    const lim = this._set.battLimit; const ig = this._set.ignore.length;
    const low = l.filter((x) => x.v === null || x.v <= lim).length;
    const rows = l.slice(0, this._battMore ? l.length : 8).map((x) => {
      const cls = x.v === null || x.v <= 10 ? 'lo' : x.v <= lim ? 'wn' : '';
      const ic = x.v === null || x.v <= 5 ? 'mdi:battery-alert-variant-outline' : x.v >= 95 ? 'mdi:battery' : `mdi:battery-${Math.max(10, Math.round(x.v / 10) * 10)}`;
      const bar = x.v === null ? '' : `<div class="bb ${cls}"><u style="width:${Math.max(2, Math.min(100, x.v))}%"></u></div>`;
      return `<div class="br" data-act="info" data-id="${x.id}"><ha-icon class="${cls}" icon="${ic}"></ha-icon><div class="t"><b>${esc(x.name)}</b><span>${esc(this._aname(this._areaOf(x.id)))}</span>${bar}</div><em class="${cls}">${x.v === null ? 'schwach' : `${Math.round(x.v)} %`}</em>${this._edit ? `<span class="mini" data-act="ign" data-id="${x.id}"><ha-icon icon="mdi:eye-off"></ha-icon></span>` : ''}</div>`;
    }).join('');
    const more = l.length > 8 ? `<div class="pills" style="margin-top:8px"><button class="pill" data-act="battmore">${this._battMore ? 'Weniger anzeigen' : `Alle ${l.length} anzeigen`}</button></div>` : '';
    const ed = this._edit ? `<div class="pills" style="margin-top:10px"><button class="pill" data-act="bl">Warnschwelle ${lim} %</button>${ig ? `<button class="pill" data-act="ignclear">${ig} ausgeblendet, zurücksetzen</button>` : ''}</div>` : '';
    return `<div class="en nopt"><div class="hd"><div class="ib"><ha-icon icon="mdi:battery-heart-variant"></ha-icon></div><div><b>Batterien</b><span>${low ? `${low} schwach (bis ${lim} %)` : 'alle in Ordnung'}</span></div><div class="big">${l.length}</div></div>${rows}${more}${ed}</div>`;
  }
  /* ---------- Adventskalender (Skripte und Helfer: script.advent_oeffnen, input_text.advent_geoffnet) ---------- */
  _advOn() { return !!this._hass.states['input_text.advent_geoffnet']; }
  _advList(id) { const st = this._hass.states[id]; return st ? String(st.state).split(',').map((x) => parseInt(x, 10)).filter((x) => x >= 1 && x <= 24) : []; }
  _advToday() { const d = new Date(); return d.getMonth() === 11 ? d.getDate() : 0; }
  _advTest() { const st = this._hass.states['input_boolean.advent_testmodus']; return !!st && st.state === 'on'; }
  _advOk(n) { return this._advTest() || n <= this._advToday(); }
  _advBg(n) { return `linear-gradient(135deg,hsl(${(n * 37) % 360} 70% 62%),hsl(${(n * 37 + 55) % 360} 70% 52%))`; }
  _advIcon(n) { return ADV_ICONS[n % ADV_ICONS.length]; }
  _advHtml() {
    if (!this._advOn()) return '';
    const open = this._advList('input_text.advent_geoffnet'); const found = this._advList('input_text.advent_gefunden'); const today = this._advToday();
    const sub = today >= 1 && today <= 24 ? `Heute: Türchen ${today}` : (new Date().getMonth() === 11 ? 'Frohe Weihnachten' : 'Ab dem 1. Dezember');
    const doors = Array.from({ length: 24 }, (_, i) => i + 1).map((n) => {
      const cls = `${this._advOk(n) ? '' : 'lock'} ${open.includes(n) ? 'open' : ''} ${n === today ? 'today' : ''}`;
      const ic = found.includes(n) ? 'mdi:star' : open.includes(n) ? 'mdi:gift-open-outline' : this._advOk(n) ? '' : 'mdi:lock-outline';
      return `<button class="advd ${cls}" style="background:${this._advBg(n)}" data-act="adv" data-id="${n}" aria-label="Türchen ${n}">${n}${ic ? `<ha-icon icon="${ic}"></ha-icon>` : ''}</button>`;
    }).join('');
    return `<div class="adv"><div class="hd"><div class="ib"><ha-icon icon="mdi:gift-outline"></ha-icon></div><div><b>Adventskalender</b><span>${esc(sub)} · ${found.length} von 24 gefunden</span></div></div><div class="advg">${doors}</div></div>`;
  }
  _advSheet() {
    const n = this._advN || 1; const nn = String(n).padStart(2, '0'); const found = this._advList('input_text.advent_gefunden').includes(n);
    return `<h2>Türchen ${n}</h2><div class="advm" style="background:${this._advBg(n)}"><ha-icon icon="${this._advIcon(n)}"></ha-icon><img src="/local/advent/${nn}.jpg" alt=""><video src="/local/advent/${nn}.mp4" controls playsinline preload="metadata"></video></div>
      <div class="hint">Bild und Video liegen unter /config/www/advent/${nn}.jpg und ${nn}.mp4. Ohne Dateien zeigt das Türchen den bunten Platzhalter.</div>
      <div class="row" style="border:0"><button data-act="advagain">Nochmal vorlesen</button><button class="sel" data-act="advfound">${found ? 'Gefunden' : 'Gefunden!'}</button><button data-act="close">Fertig</button></div>`;
  }
  _advBind() {
    this.shadowRoot.querySelectorAll('.advm img,.advm video').forEach((el) => { if (el._ab) return; el._ab = 1; el.addEventListener('error', () => el.remove()); });
  }
  /* ---------- Proxmox (Integration proxmoxve): Node, LXC, VM ---------- */
  _pxDur(ms) { const m = Math.max(0, Math.floor(ms / 60000)); const d = Math.floor(m / 1440); const hh = Math.floor((m % 1440) / 60); return d ? `${d} d ${hh} h` : hh ? `${hh} h ${m % 60} min` : `${m} min`; }
  _pxAgo(iso) { const t = new Date(iso).getTime(); if (isNaN(t)) return ''; const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 60 ? `vor ${m} min` : m < 1440 ? `vor ${Math.floor(m / 60)} h` : `vor ${Math.floor(m / 1440)} d`; }
  _pxState(F) {
    const s = this._dvS(F.state); const rn = F.running && this._hass.states[F.running];
    if (s) return { key: s.state, on: s.state === 'running' || s.state === 'online', txt: PX_ST[s.state] || s.state };
    if (rn && rn.state === 'on') return { key: 'running', on: true, txt: PX_ST.running };
    if (rn && rn.state === 'off') return { key: 'stopped', on: false, txt: PX_ST.stopped };
    return { key: 'na', on: false, txt: 'Nicht verfügbar' };
  }
  _pxUse(F, k, kmax, kp) {
    const u = this._num(F[k]); const m = this._num(F[kmax]); let p = kp ? this._num(F[kp]) : null;
    if (p === null && u !== null && m) p = u / m * 100;
    const st = F[k] && this._hass.states[F[k]];
    return { u, m, p, unit: st ? st.attributes.unit_of_measurement || '' : '' };
  }
  _pxDevices() {
    const h = this._hass; const reg = h.entities || {}; const by = {};
    for (const id in reg) { const r = reg[id]; if (!r || r.platform !== 'proxmoxve' || !r.device_id || r.hidden || !h.states[id]) continue; (by[r.device_id] || (by[r.device_id] = [])).push(id); }
    const out = [];
    for (const did in by) {
      const ids = by[did]; const F = {};
      for (const k in PXF) F[k] = ids.find((i) => this._dvMatch(i, PXF[k])) || null;
      F.running = ids.find((i) => dom(i) === 'binary_sensor' && h.states[i].attributes.device_class === 'running') || null;
      const dv = h.devices && h.devices[did];
      out.push({ did, F, kind: pxKind(dv && dv.model, F), name: dv ? (dv.name_by_user || dv.name) : did, st: this._pxState(F), main: F.running || F.state || ids[0] });
    }
    const ord = { node: 0, lxc: 1, vm: 2 };
    return out.sort((a, b) => ord[a.kind] - ord[b.kind] || String(a.name).localeCompare(String(b.name), 'de'));
  }
  _pxHtml(l) {
    const run = l.filter((x) => x.st.on).length; const node = l.find((x) => x.kind === 'node');
    const lb = node && this._dvS(node.F.lastbackup); const bp = node && node.F.backup && this._hass.states[node.F.backup];
    const sub = `${run} von ${l.length} laufen${lb ? ` · Backup ${this._pxAgo(lb.state)}` : ''}${bp && bp.state === 'on' ? ' · Backup-Problem' : ''}`;
    const rows = l.map((x) => {
      const K = PX_KIND[x.kind]; const cls = x.st.on ? '' : x.st.key === 'na' ? 'na' : 'off';
      const c = this._num(x.F.cpu); const r = this._pxUse(x.F, 'ram', 'rammax', 'ramp').p;
      const vals = x.st.on ? `<span>${c !== null ? `CPU ${this._de(c, c < 10 ? 1 : 0)} %` : ''}</span><span>${r !== null ? `RAM ${this._de(r)} %` : ''}</span>` : `<span class="st">${esc(x.st.txt)}</span>`;
      return `<div class="px ${cls}" data-act="info" data-id="${x.main}"><ha-icon icon="${K.icon}"></ha-icon><div class="t"><b>${esc(x.name)}</b><span>${K.l}</span></div>${vals}</div>`;
    }).join('');
    return `<div class="en nopt"><div class="hd"><div class="ib"><ha-icon icon="mdi:server"></ha-icon></div><div><b>Proxmox</b><span>${esc(sub)}</span></div><div class="big">${run}/${l.length}</div></div>${rows}</div>`;
  }
  /* ---------- Packstation (Integration dhl_packstation_availability): freie Fächer ---------- */
  _psStations() {
    const h = this._hass; const by = {};
    for (const id in h.states) {
      const m = PS_RE.exec(id); if (!m) continue;
      (by[m[1]] || (by[m[1]] = {}))[m[2]] = id;
    }
    const out = [];
    for (const key in by) {
      const F = by[key]; const ids = Object.values(F); const live = ids.filter((i) => this._dvS(i));
      if (!live.length) continue;
      const first = h.states[live[0]]; const fn = String(first.attributes.friendly_name || '');
      const nm = /^(?:DHL\s+)?Packstation\s+(.+?)\s+Freie\s+F/i.exec(fn);
      const name = nm ? nm[1] : key.replace(/^dhl_packstation_/, '').replace(/_/g, ' ');
      const sizes = PS_SIZES.map(([k, l]) => ({ k, l, id: F[k] || null, n: this._num(F[k]) }));
      let total = this._num(F.gesamt);
      if (total === null && sizes.some((x) => x.n !== null)) total = sizes.reduce((a, x) => a + (x.n || 0), 0);
      const ts = live.map((i) => h.states[i].attributes.source_timestamp).filter(Boolean).sort().pop() || null;
      out.push({ key, name, address: first.attributes.address || '', ts, sizes, total, main: F.gesamt || live[0] });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }
  _psHtml(l) {
    const all = l.reduce((a, x) => a + (x.total || 0), 0);
    const sub = l.length === 1 ? l[0].name : `${l.length} Stationen`;
    const rows = l.map((x) => {
      const ago = x.ts ? this._pxAgo(x.ts) : '';
      const meta = [x.address, ago ? `Stand ${ago}` : ''].filter(Boolean).join(' · ');
      const tiles = x.sizes.filter((z) => z.id).map((z) => {
        const cls = z.n === null ? 'na' : z.n === 0 ? 'lo' : z.n <= 2 ? 'wn' : '';
        return `<div class="${cls}" data-act="info" data-id="${z.id}"><small>${z.l}</small><b>${z.n === null ? '–' : this._de(z.n)}</b></div>`;
      }).join('');
      return `<div class="ps"><div class="pt" data-act="info" data-id="${x.main}"><ha-icon icon="mdi:package-variant"></ha-icon><div class="t"><b>${esc(x.name)}</b><span>${esc(meta)}</span></div>${x.total !== null ? `<em>${this._de(x.total)} frei</em>` : ''}</div>${tiles ? `<div class="pz">${tiles}</div>` : ''}</div>`;
    }).join('');
    return `<div class="en nopt"><div class="hd"><div class="ib"><ha-icon icon="mdi:package-variant"></ha-icon></div><div><b>Packstation</b><span>${esc(`${sub} · freie Fächer`)}</span></div><div class="big">${this._de(all)}</div></div>${rows}</div>`;
  }
  /* ---------- Familienplaner (Integration familienplaner, Termine per WebSocket familienplaner/events) ----------
     Die Karte hält ihre Daten selbst im Speicher (stale-while-revalidate, 5 Minuten) und zeichnet nur bei echten Änderungen neu.
     Es wird kein Fremdelement eingebettet, deshalb gibt es kein Neuladen oder Flackern beim Neuzeichnen von Lumora. */
  _fpOn() {
    const h = this._hass; if (!h) return false;
    const c = this._fpOnC; if (c && Date.now() - c.t < 60000) return c.v;
    const ids = [];
    if (h.entities) for (const id in h.entities) if (h.entities[id].platform === 'familienplaner') ids.push(id);
    if (!ids.length) for (const id in h.states) if (id.startsWith('sensor.familienplaner_')) ids.push(id);
    this._fpIds = ids; this._fpOnC = { t: Date.now(), v: ids.length > 0 };
    return ids.length > 0;
  }
  _fpSensorSig() {
    const h = this._hass; return (this._fpIds || []).map((id) => { const s = h.states[id]; return s ? s.state + s.last_updated : ''; }).join(',');
  }
  _fpSig() {
    if (!this._fpOn() || !(['home', 'more', 'rooms'].includes(this._view) || this._sheet === 'fp')) return '';
    return `fp${Math.floor(Date.now() / 60000)}${this._fpSensorSig()}`;
  }
  /* Liefert den Cache-Eintrag für den Zeitraum und stößt bei Bedarf einen Abruf an. Alte Daten bleiben bis zur Antwort sichtbar. */
  _fpGet(a, b) {
    const fc = this._fpc || (this._fpc = {}); const k = `${a.getTime()}|${b.getTime()}`;
    let n = fc[k]; const sig = this._fpSensorSig(); const now = Date.now();
    if (n && n.busy) return n;
    if (n && now - n.at < 300000 && (n.sig === sig || now - n.at < 15000)) return n;
    if (!n) {
      const keys = Object.keys(fc);
      if (keys.length >= 10) { keys.sort((x, y) => fc[x].at - fc[y].at); delete fc[keys[0]]; }
      n = fc[k] = { at: 0, persons: null, events: [], err: '', sig, h: '', busy: false };
    }
    n.busy = true; n.sig = sig;
    Promise.resolve(this._hass.callWS({ type: 'familienplaner/events', start: a.toISOString(), end: b.toISOString() })).then((r) => {
      const persons = (r && r.persons) || []; const events = ((r && r.events) || []).map(FP.norm);
      const hh = JSON.stringify([persons, events.map((e) => [e.id, e.summary, e.location, e.start, e.end, e.persons])]);
      const changed = hh !== n.h || n.err;
      n.persons = persons; n.events = events; n.h = hh; n.err = ''; n.at = Date.now(); n.busy = false;
      if (changed) this._fpDone();
    }).catch((x) => {
      n.busy = false; n.at = Date.now() - 240000; /* nach rund einer Minute erneut versuchen */
      const m = (x && x.message) || 'Familienplaner nicht erreichbar';
      if (n.err !== m) { n.err = m; if (!n.persons) this._fpDone(); }
    });
    return n;
  }
  _fpDone() {
    clearTimeout(this._fpr);
    this._fpr = setTimeout(() => {
      if (this._edit || this._dg || this._drag || (this._sheet && this._sheet !== 'fp') || this._plFocus()) return;
      this._render();
    }, 250);
  }
  _fpInval() { Object.values(this._fpc || {}).forEach((n) => { n.at = 0; n.busy = false; }); this._render(); }
  _fpHome() { const t0 = FP.day(new Date()); return this._fpGet(t0, FP.add(t0, 3)); }
  _fpHtml() {
    const now = new Date(); const t0 = FP.day(now); const d = this._fpHome();
    const head = (sub, big) => `<div class="hd"><div class="ib"><ha-icon icon="mdi:calendar-account"></ha-icon></div><div><b>Familienplaner</b><span>${esc(sub)}</span></div>${big !== undefined ? `<div class="big">${big}</div>` : ''}</div>`;
    if (!d.persons) return this._edit || d.err ? `<div class="en nopt fp">${head(d.err || 'Lädt …')}</div>` : '';
    if (!d.persons.length) return `<div class="en fp" data-act="fp-open">${head('Noch keine Personen angelegt')}</div>`;
    const today = FP.on(d.events, t0).filter((e) => e.persons.length);
    const left = today.filter((e) => e.all_day || e.e > now);
    const nxt = left.filter((e) => !e.all_day && e.s > now).sort(FP.cmp)[0];
    const sub = nxt ? `Als Nächstes ${FP.hm(nxt.s)} · ${nxt.summary}` : today.length ? 'Heute ist alles erledigt' : 'Heute keine Termine';
    const tom = FP.on(d.events, FP.add(t0, 1)).filter((e) => e.persons.length).sort(FP.cmp);
    const blocks = d.persons.map((p) => {
      const mine = left.filter((e) => e.persons.includes(p.id)).sort(FP.cmp);
      const ln = mine.slice(0, 3).map((e) => {
        const run = !e.all_day && e.s <= now && e.e > now;
        return `<div class="fpe ${run ? 'now' : ''}"><i>${e.all_day ? 'ganztags' : FP.hm(e.s)}</i><span>${esc(e.summary)}</span></div>`;
      }).join('');
      const more = mine.length > 3 ? `<div class="fpn">+ ${mine.length - 3} weitere</div>` : '';
      let empty = '';
      if (!mine.length) {
        const nt = tom.find((e) => e.persons.includes(p.id));
        empty = `<div class="fpn">${today.some((e) => e.persons.includes(p.id)) ? 'Heute nichts mehr' : 'Heute keine Termine'}</div>${nt ? `<div class="fpe tm"><i>Morgen ${nt.all_day ? '' : FP.hm(nt.s)}</i><span>${esc(nt.summary)}</span></div>` : ''}`;
      }
      return `<div class="fpp" style="${FP.vars(p.color)}"><div class="fpa">${esc(p.initial || p.name[0] || '?')}</div><div class="fpl"><b>${esc(p.name)}</b>${ln}${more}${empty}</div></div>`;
    }).join('');
    const un = FP.unassigned(d.events, now);
    const unHtml = un.length ? `<div class="fpun"><ha-icon icon="mdi:calendar-question"></ha-icon>${un.length === 1 ? '1 Termin' : `${un.length} Termine`} nicht zugeordnet</div>` : '';
    return `<div class="en fp" data-act="fp-open">${head(sub, left.length)}<div class="fpg">${blocks}</div>${unHtml}</div>`;
  }
  _fpRange() {
    const d = FP.day(this._fpD || new Date());
    if (this._fpV === 'week') { const m = FP.monday(d); return [m, FP.add(m, 7)]; }
    return [d, FP.add(d, 2)];
  }
  _fpRow(e, day, now, dots) {
    const run = !e.all_day && e.s <= now && e.e > now; const past = !e.all_day && e.e <= now;
    const tm = e.all_day ? 'Ganztägig' : `${FP.hm(e.s)}–${FP.hm(e.e)}`;
    return `<div class="fpr ${run ? 'now' : ''} ${past ? 'past' : ''}"><time>${tm}</time><div><b>${esc(e.summary)}</b>${dots || e.location ? `<span>${dots ? esc(dots) : ''}${dots && e.location ? ' · ' : ''}${esc(e.location)}</span>` : ''}</div></div>`;
  }
  _fpSheet() {
    const now = new Date(); const week = this._fpV === 'week'; const day = FP.day(this._fpD || now);
    const [a, b] = this._fpRange(); const d = this._fpGet(a, b);
    const title = week ? `KW ${FP.isoWeek(a)} · ${a.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })} bis ${FP.add(a, 6).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })}`
      : day.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const nav = `<div class="fpnav"><button class="pill" data-act="fp-prev" aria-label="${week ? 'Vorherige Woche' : 'Vorheriger Tag'}"><ha-icon icon="mdi:chevron-left"></ha-icon></button><button class="pill" data-act="fp-today">Heute</button><button class="pill" data-act="fp-next" aria-label="${week ? 'Nächste Woche' : 'Nächster Tag'}"><ha-icon icon="mdi:chevron-right"></ha-icon></button><span class="fpsp"></span><button class="pill ${week ? '' : 'sel'}" data-act="fp-view" data-v="day">Tag</button><button class="pill ${week ? 'sel' : ''}" data-act="fp-view" data-v="week">Woche</button></div>`;
    const head = `<h2>Familienplaner</h2><div class="hint fpt">${esc(title)}</div>${nav}`;
    if (!d.persons) return `${head}<div class="hint">${esc(d.err || 'Lädt …')}</div>`;
    if (!d.persons.length) return `${head}<div class="hint">Noch keine Personen angelegt. Einstellungen, Geräte &amp; Dienste, Familienplaner, Konfigurieren, Personen.</div>`;
    const byId = {}; d.persons.forEach((p) => { byId[p.id] = p; });
    let body = '';
    if (!week) {
      const evs = FP.on(d.events, day);
      body = d.persons.map((p) => {
        const mine = evs.filter((e) => e.persons.includes(p.id)).sort(FP.cmp);
        return `<div class="fps" style="${FP.vars(p.color)}"><div class="fph"><div class="fpa">${esc(p.initial || p.name[0] || '?')}</div><b>${esc(p.name)}</b><span>${mine.length === 1 ? '1 Termin' : `${mine.length} Termine`}</span></div>${mine.map((e) => this._fpRow(e, day, now)).join('') || '<div class="fpn">Keine Termine</div>'}</div>`;
      }).join('');
    } else {
      body = Array.from({ length: 7 }, (_, i) => FP.add(a, i)).map((dd) => {
        const list = FP.on(d.events, dd).filter((e) => e.persons.length).sort(FP.cmp);
        const isT = FP.same(dd, now);
        const rows = list.map((e) => {
          const dots = e.persons.map((id) => `<i class="fpdot" style="background:${FP.color((byId[id] || {}).color)}"></i>`).join('');
          const names = e.persons.map((id) => (byId[id] || {}).name).filter(Boolean).join(', ');
          return `<div class="fpr ${!e.all_day && e.e <= now ? 'past' : ''}"><time>${e.all_day ? 'ganztags' : FP.hm(e.s)}</time><div><b><span class="fpdots">${dots}</span>${esc(e.summary)}</b><span>${esc(names)}${e.location ? ` · ${esc(e.location)}` : ''}</span></div></div>`;
        }).join('');
        return `<div class="fpd ${isT ? 'today' : ''}"><button class="fpdh" data-act="fp-goto" data-d="${FP.key(dd)}"><b>${dd.toLocaleDateString('de-DE', { weekday: 'short' })}</b><span>${dd.getDate()}.</span></button><div class="fpdl">${rows || '<div class="fpn">Keine Termine</div>'}</div></div>`;
      }).join('');
    }
    const un = FP.unassigned(d.events, now).slice(0, 6);
    const admin = !!(this._hass.user && this._hass.user.is_admin);
    const unHtml = un.length ? `<h4>Nicht zugeordnet</h4>${un.map((e) => {
      const when = `${e.s.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })} · ${e.all_day ? 'ganztägig' : FP.hm(e.s)}`;
      const btns = admin ? `<div class="fpbt">${d.persons.map((p) => `<button class="pill" style="${FP.vars(p.color)}" data-act="fp-assign" data-e="${esc(e.id)}" data-p="${esc(p.id)}"><i class="fpdot"></i>${esc(p.name)}</button>`).join('')}</div>` : '';
      return `<div class="fpu"><b>${esc(e.summary)}</b><span>${esc(when)}${e.location ? ` · ${esc(e.location)}` : ''}</span>${btns}</div>`;
    }).join('')}${admin ? '<div class="fpn">Zuordnen legt eine Regel für diesen Titel an.</div>' : ''}` : '';
    const msg = this._fpMsg ? `<div class="hint">${esc(this._fpMsg)}</div>` : '';
    return `${head}${msg}${body}${unHtml}`;
  }
  _fpClick(t, act) {
    const today = FP.day(new Date()); this._fpMsg = '';
    switch (act) {
      case 'fp-open': this._fpV = 'day'; this._fpD = today; this._fpReset = true; this._sheet = 'fp'; return true;
      case 'fp-prev': case 'fp-next': this._fpD = FP.add(FP.day(this._fpD || today), (this._fpV === 'week' ? 7 : 1) * (act === 'fp-next' ? 1 : -1)); this._fpReset = true; return true;
      case 'fp-today': this._fpD = today; this._fpReset = true; return true;
      case 'fp-view': this._fpV = t.dataset.v === 'week' ? 'week' : 'day'; this._fpReset = true; return true;
      case 'fp-goto': this._fpD = FP.dateOnly(t.dataset.d); this._fpV = 'day'; this._fpReset = true; return true;
      case 'fp-assign': this._fpAssign(t.dataset.e, t.dataset.p); return false;
      default: return false;
    }
  }
  _fpAssign(eid, pid) {
    const [a, b] = this._fpRange(); const d = this._fpGet(a, b); const ev = d.events.find((e) => e.id === eid);
    if (!ev || !pid || this._fpBusy) return;
    this._fpBusy = true;
    Promise.resolve(this._hass.callWS({ type: 'familienplaner/add_rule', field: 'summary', operator: 'equals', pattern: ev.summary, persons: [pid] })).then(() => {
      this._fpBusy = false;
      /* Die Integration lädt sich nach der neuen Regel neu, deshalb mehrfach nachladen */
      [1500, 4000, 9000].forEach((ms) => setTimeout(() => { if (this._hass) this._fpInval(); }, ms));
    }).catch((x) => { this._fpBusy = false; this._fpMsg = (x && x.message) || 'Zuordnung fehlgeschlagen'; this._render(); });
  }
  _offline() {
    const h = this._hass; const ig = this._set.ignore; const dev = {};
    for (const id in h.states) {
      const r = h.entities && h.entities[id]; if (!r || !r.device_id || isHid(r) || r.entity_category) continue;
      if (dom(id) === 'update') continue;
      const o = dev[r.device_id] || (dev[r.device_id] = { n: 0, off: 0, id });
      o.n++; if (h.states[id].state === 'unavailable') o.off++;
    }
    const out = []; const tot = Object.keys(dev).length;
    for (const did in dev) {
      const o = dev[did]; if (!o.n || o.off < o.n || ig.includes(did)) continue;
      const dv = h.devices && h.devices[did]; const name = dv ? (dv.name_by_user || dv.name) : null;
      if (BATX.test(norm(`${name || ''} ${o.id}`))) continue;
      out.push({ did, id: o.id, name: name || cleanName(h.states[o.id].attributes.friendly_name || o.id) });
    }
    if (out.length > Math.max(5, tot * 0.5)) return [];
    return out.sort((x, y) => x.name.localeCompare(y.name, 'de'));
  }
  _offHtml(l) {
    const rows = l.slice(0, 6).map((x) => `<div class="br" data-act="info" data-id="${x.id}"><ha-icon icon="mdi:lan-disconnect"></ha-icon><div class="t"><b>${esc(x.name)}</b><span>${esc(this._aname(this._areaOf(x.id)))}</span></div>${this._edit ? `<span class="mini" data-act="ign" data-id="${x.did}"><ha-icon icon="mdi:eye-off"></ha-icon></span>` : ''}</div>`).join('');
    const more = l.length > 6 ? `<div class="pkr"><span>+ ${l.length - 6} weitere</span></div>` : '';
    return `<div class="en nopt"><div class="hd"><div class="ib"><ha-icon icon="mdi:lan-disconnect"></ha-icon></div><div><b>Geräte offline</b><span>nicht erreichbar</span></div><div class="big">${l.length}</div></div>${rows}${more}</div>`;
  }

  /* ---------- Eigene Karten ---------- */
  _customHtml(cu, st) {
    const a = st.attributes; const name = cu.title || a.friendly_name || cu.entity;
    const num = parseFloat(st.state); const isNum = !isNaN(num); const unit = a.unit_of_measurement || '';
    const val = isNum ? `${this._de(num, Math.abs(num) >= 100 ? 0 : 1)}${unit ? ` ${esc(unit)}` : ''}` : esc(this._state(st));
    const ic = `<ha-icon icon="${this._icon(st)}"></ha-icon>`;
    if (cu.kind === 'toggle') {
      const on = !INACTIVE.includes(st.state);
      return `<div class="card cu ${on ? 'on' : ''}" data-act="toggle" data-id="${cu.entity}">${ic}<div><b>${esc(name)}</b><span>${esc(this._state(st))}</span></div></div>`;
    }
    if (cu.kind === 'spark' && isNum) {
      const hrs = cu.hours || 24; const pts = this._hist(cu.entity, hrs);
      const rng = pts && pts.length > 1 ? `${this._de(Math.min(...pts.map((p) => p[1])), 1)} bis ${this._de(Math.max(...pts.map((p) => p[1])), 1)}${unit ? ` ${esc(unit)}` : ''}` : '';
      return `<div class="card cu sp" data-act="info" data-id="${cu.entity}"><div class="spt">${ic}<div><b>${val}</b><span>${esc(name)}</span></div></div>${this._spark(pts, 46)}<span class="spl">${this._hrs(hrs)}${rng ? ` · ${rng}` : ''}</span></div>`;
    }
    return `<div class="card cu" data-act="info" data-id="${cu.entity}">${ic}<div><b>${val}</b><span>${esc(name)}</span></div></div>`;
  }
  /* ---------- Fremdkarten ----------
     Beliebige Karten (HACS, Mushroom, ApexCharts …) per YAML einbetten. Die Elemente werden gemerkt und nach jedem
     Neuzeichnen wieder eingesetzt, damit sie weder flackern noch ihren Zustand verlieren. */
  _embHass(h) {
    const c = this._emb; if (!c) return;
    for (const k of Object.keys(c)) { const e = c[k]; if (e.el && e.el.isConnected) { try { e.el.hass = h; } catch (_) { /* Karte meldet Fehler selbst */ } } }
  }
  _embHtml(em) {
    const r = embedConfig(em.yaml);
    if (r.empty) return this._edit ? `<div class="card cu"><ha-icon icon="mdi:puzzle-outline"></ha-icon><div><b>Fremdkarte</b><span>Zahnrad: YAML der Karte einfügen</span></div></div>` : '';
    if (r.err) return `<div class="card cu"><ha-icon icon="mdi:alert-circle-outline"></ha-icon><div><b>Fremdkarte: YAML fehlerhaft</b><span>${esc(r.err)}</span></div></div>`;
    return `<div class="emb" data-emb="${esc(em.id)}"></div>`;
  }
  async _embBuild(e, cfg) {
    const tag = cfg.type.indexOf('custom:') === 0 ? cfg.type.slice(7) : '';
    let el = null;
    try {
      const H = typeof window.loadCardHelpers === 'function' ? await window.loadCardHelpers() : null;
      if (H && H.createCardElement) el = H.createCardElement(cfg);
      else if (tag) {
        if (!customElements.get(tag)) throw new Error(`„${tag}“ ist nicht geladen (Ressource in HA eingetragen?)`);
        el = document.createElement(tag); if (el.setConfig) el.setConfig(cfg);
      } else {
        el = document.createElement(`hui-${cfg.type}-card`); if (el.setConfig) el.setConfig(cfg);
      }
    } catch (x) {
      el = document.createElement('div'); el.className = 'embe';
      el.textContent = `Fremdkarte konnte nicht erstellt werden: ${(x && x.message) || x}`;
      if (tag && window.customElements && customElements.whenDefined) customElements.whenDefined(tag).then(() => { if (this._emb && this._emb[e.id] === e) this._embBuild(e, cfg); });
    }
    if (!this._emb || this._emb[e.id] !== e) return;
    /* HA baut Karten neu, sobald deren Ressource nachgeladen ist */
    if (el.addEventListener) el.addEventListener('ll-rebuild', (ev) => { ev.stopPropagation(); if (this._emb && this._emb[e.id] === e) this._embBuild(e, cfg); });
    try { el.hass = this._hass; } catch (_) { /* ignore */ }
    const old = e.el; e.el = el;
    if (old && old.parentNode) old.parentNode.replaceChild(el, old); else this._embMount();
  }
  _embMount() {
    const root = this.shadowRoot; if (!root || !root.querySelectorAll) return;
    const cache = this._emb || (this._emb = {});
    const ids = this._set.embeds.map((x) => x.id);
    Object.keys(cache).forEach((k) => { if (!ids.includes(k)) delete cache[k]; });
    root.querySelectorAll('[data-emb]').forEach((ph) => {
      const em = this._set.embeds.find((x) => x.id === ph.dataset.emb); if (!em) return;
      let e = cache[em.id];
      if (!e || e.yaml !== em.yaml) {
        const r = embedConfig(em.yaml); if (!r.cfg) return;
        e = cache[em.id] = { id: em.id, yaml: em.yaml, el: null };
        this._embBuild(e, r.cfg);
      }
      if (e.el) { if (e.el.parentNode !== ph) ph.appendChild(e.el); try { e.el.hass = this._hass; } catch (_) { /* ignore */ } }
    });
  }
  /* ---------- Weihnachtsschlitten (Franky's Seasonal Fun Card) ----------
     Bettet die Original-Karte (HACS, Repo Franz1302/frankys-stuff-christmas-card) als Gerätekarte ein. Die Animation läuft über
     einen Zeitplan im Modul der Original-Karte und legt ihre Bühne über die ganze Seite, deshalb fliegt der Schlitten auf allen
     Lumora-Seiten. Das Element wird einmal angelegt (auch wenn die Gerätekarte gerade nicht sichtbar ist), gemerkt und nach jedem
     Neuzeichnen wieder in die Gerätekarte gesetzt. Es gibt nur eine Instanz, damit keine doppelten Zeitpläne entstehen. */
  _slgTag() { return ['frankys-seasonal-card', 'frankys-christmas-card'].find((t) => window.customElements && customElements.get(t)) || ''; }
  _slgHass(h) { const e = this._slg; if (e && e.el) { try { e.el.hass = h; } catch (_) { /* Karte meldet Fehler selbst */ } } }
  _slgCfg(iv) { return { type: 'custom:frankys-seasonal-card', display_mode: dvOpt(iv, 'compact') ? 'compact' : 'normal' }; }
  async _slgBuild(e, iv) {
    const cfg = this._slgCfg(iv); const tag = this._slgTag(); let el = null;
    try {
      if (!tag) throw new Error('nicht geladen');
      const H = typeof window.loadCardHelpers === 'function' ? await window.loadCardHelpers() : null;
      if (H && H.createCardElement) el = H.createCardElement(cfg);
      else { el = document.createElement(tag); if (el.setConfig) el.setConfig(cfg); }
    } catch (x) { el = null; }
    if (this._slg !== e) return;
    if (!el) { e.wait = true; if (window.customElements && customElements.whenDefined) customElements.whenDefined('frankys-seasonal-card').then(() => { if (this._slg === e) { e.wait = false; e.el = null; this._slgMount(); } }); e.mode = cfg.display_mode; return; }
    if (el.addEventListener) el.addEventListener('ll-rebuild', (ev) => { ev.stopPropagation(); if (this._slg === e) { e.el = null; this._slgMount(); } });
    try { el.hass = this._hass; } catch (_) { /* ignore */ }
    e.el = el; e.mode = cfg.display_mode; e.wait = false; this._slgMount();
  }
  _slgMount() {
    const root = this.shadowRoot; if (!root || !root.querySelector) return;
    const iv = this._dvAll().find((x) => x.type === 'sleigh');
    if (!iv) { this._slg = null; return; }
    const mode = this._slgCfg(iv).display_mode; let e = this._slg;
    if (!e) e = this._slg = { el: null, mode: '', wait: false, busy: false };
    if (!e.el && !e.wait && !e.busy) { e.busy = true; this._slgBuild(e, iv).then(() => { e.busy = false; }, () => { e.busy = false; }); }
    else if (e.el && e.mode !== mode) { e.mode = mode; e.h = 0; try { e.el.setConfig(this._slgCfg(iv)); } catch (_) { /* ignore */ } }
    const ph = root.querySelector('[data-slg]'); if (!ph) return;
    if (e.h) ph.style.minHeight = e.h + 'px';
    if (e.el) { if (e.el.parentNode !== ph) ph.appendChild(e.el); const hh = e.el.offsetHeight; if (hh > 20) e.h = hh; } else if (!ph.firstChild) ph.innerHTML = '<div class="embe">Karte „Franky’s Seasonal Fun Card“ ist in Home Assistant nicht geladen (HACS: Dashboard-Repository Franz1302/frankys-stuff-christmas-card installieren).</div>';
  }
  _embSheet() {
    const em = this._set.embeds.find((x) => x.id === this._embId); if (!em) return '';
    const r = embedConfig(em.yaml); const sz = this._set.size[em.id] || 'w';
    const SZ = [['s', 'Klein'], ['w', 'Breit'], ['f', 'Volle Breite']];
    return `<h2>Fremdkarte</h2><div class="hint">Konfiguration einer beliebigen Karte als YAML einfügen, z. B. <code>type: custom:mushroom-chips-card</code>. Die Karte muss in Home Assistant als Ressource geladen sein.</div>
      <textarea class="embyaml" spellcheck="false" autocapitalize="off" autocomplete="off" rows="10" placeholder="type: custom:…">${esc(em.yaml)}</textarea>
      <div class="hint embst">${r.err ? esc(r.err) : r.cfg ? `Karte: ${esc(r.cfg.type)}` : ''}</div>
      <h4>Breite</h4><div class="tabs">${SZ.map(([k, l]) => `<button class="pill ${sz === k ? 'sel' : ''}" data-act="embsize" data-k="${k}">${l}</button>`).join('')}</div>
      <div class="row" style="border:0"><button data-act="embdel">Karte löschen</button><button class="sel" data-act="close">Fertig</button></div>`;
  }
  _customMissing(cu) {
    return `<div class="card cu"><ha-icon icon="mdi:alert-circle-outline"></ha-icon><div><b>Entität fehlt</b><span>${esc(cu.entity)}</span></div></div>`;
  }
  _dgItem(el) {
    while (el && el !== this.shadowRoot) {
      if (el.querySelector) { const m = el.querySelector(':scope > i.dg'); if (m) return { el, scope: m.dataset.s, id: m.dataset.id }; }
      el = el.parentNode || el.host;
    }
    return null;
  }
  _dgStart(e) {
    const t = e.target; if (!t.closest || t.closest('.mini') || t.closest('.x') || t.closest('[data-act="edit"]')) return;
    const it = this._dgItem(t); if (!it) return;
    this._dg = { ...it, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, on: false, pid: e.pointerId, touch: e.pointerType !== 'mouse', over: null };
    if (this._dg.touch) this._dg.timer = setTimeout(() => this._dgBegin(), 280);
  }
  _dgBegin() {
    const d = this._dg; if (!d || d.on) return; d.on = true;
    const body = this.shadowRoot.querySelector('.body'); d.s0 = body ? body.scrollTop : 0;
    d.el.classList.add('dgo');
    try { d.el.setPointerCapture(d.pid); } catch (_) { /* ignore */ }
    try { if (navigator.vibrate) navigator.vibrate(15); } catch (_) { /* ignore */ }
    this._dgLoop();
  }
  _dgMove(e) {
    const d = this._dg; if (!d) return; d.cx = e.clientX; d.cy = e.clientY;
    if (!d.on) {
      if (Math.hypot(d.cx - d.x, d.cy - d.y) > (d.touch ? 10 : 5)) { if (d.touch) { clearTimeout(d.timer); this._dg = null; } else this._dgBegin(); }
      return;
    }
    this._dgPlace();
  }
  _dgPlace() {
    const d = this._dg; if (!d || !d.on) return;
    const body = this.shadowRoot.querySelector('.body'); const sc = body ? body.scrollTop : 0;
    d.el.style.transform = `translate(${d.cx - d.x}px,${d.cy - d.y + (sc - d.s0)}px)`;
    let over = null;
    this.shadowRoot.querySelectorAll('i.dg').forEach((m) => {
      if (m.dataset.s !== d.scope || m.dataset.id === d.id) return;
      const el = m.parentNode; el.classList.remove('dgt');
      const r = el.getBoundingClientRect();
      if (d.cx >= r.left && d.cx <= r.right && d.cy >= r.top && d.cy <= r.bottom) over = { el, id: m.dataset.id };
    });
    if (over) over.el.classList.add('dgt');
    d.over = over;
  }
  _dgLoop() {
    const d = this._dg; if (!d || !d.on) return;
    const body = this.shadowRoot.querySelector('.body');
    if (body) { const r = body.getBoundingClientRect(); let v = 0; if (d.cy < r.top + 90) v = -Math.ceil((r.top + 90 - d.cy) / 6); else if (d.cy > r.bottom - 130) v = Math.ceil((d.cy - (r.bottom - 130)) / 6); if (v) { body.scrollTop += v; this._dgPlace(); } }
    requestAnimationFrame(() => this._dgLoop());
  }
  _dgEnd() {
    const d = this._dg; this._dg = null; if (!d) return;
    clearTimeout(d.timer);
    if (!d.on) return;
    this._dgAt = Date.now();
    const s = this._set;
    if (d.over) {
      if (d.scope === 'pinned') {
        const i = s.pinned.findIndex((q) => q.entity === d.id); const j = s.pinned.findIndex((q) => q.entity === d.over.id);
        if (i >= 0 && j >= 0) { const [m] = s.pinned.splice(i, 1); s.pinned.splice(j, 0, m); }
      } else {
        const ids = [...((this._ids && this._ids[d.scope]) || [])]; const i = ids.indexOf(d.id); const j = ids.indexOf(d.over.id);
        if (i >= 0 && j >= 0) { ids.splice(i, 1); ids.splice(j, 0, d.id); s.order[d.scope] = ids; }
      }
      this._save();
    }
    this._sig = ''; this._render();
  }
  _dragTo(e) {
    const d = this._drag; const r = d.el.getBoundingClientRect(); const inner = Math.max(1, r.height - 40);
    const p = Math.min(1, Math.max(0, (r.bottom - 20 - e.clientY) / inner));
    let v = d.min + p * (d.max - d.min); v = Math.min(d.max, Math.max(d.min, Math.round(v / d.step) * d.step)); d.val = v;
    const q = (v - d.min) / (d.max - d.min);
    d.el.querySelector('.vf').style.height = `calc(40px + (100% - 40px) * ${q})`;
    const t = d.el.querySelector('.vt'); t.style.bottom = `calc(2px + (100% - 40px) * ${q})`; t.querySelector('i').textContent = v.toFixed(1);
  }
  _roomData() {
    const h = this._hass; const areas = {};
    for (const id in h.states) {
      const d = dom(id); if (!ROOM_DOMAINS.includes(d)) continue;
      const r = h.entities && h.entities[id]; if (!r || isHid(r) || r.entity_category) continue;
      const a = this._areaOf(id); if (!a) continue;
      if (this._set.hidden.includes(id) && !this._edit) continue;
      const st = h.states[id]; const dc = st.attributes.device_class;
      if (d === 'binary_sensor' && !BS_CLASSES.includes(dc)) continue;
      if (d === 'sensor' && !['temperature', 'humidity', ...SENSOR_CLASSES].includes(dc)) continue;
      (areas[a] || (areas[a] = [])).push(st);
    }
    /* Räume ohne eigene Entitäten bleiben sichtbar, sobald eine Karte (z. B. Proxmox) dorthin verschoben wurde */
    new Set(Object.values(this._set.place).filter((p) => typeof p === 'string' && p.startsWith('area:')).map((p) => p.slice(5))).forEach((aid) => {
      if (areas[aid] || !(h.areas && h.areas[aid])) return;
      if (this._regItems(`area:${aid}`).some((x) => this._edit || (!this._set.hidden.includes(x.id) && this._visOk(x.id)))) areas[aid] = [];
    });
    const floors = {};
    const fl = h.floors || {};
    Object.keys(areas).forEach((aid) => {
      if (this._set.hiddenAreas.includes(aid) && !this._edit) return;
      const fid = (h.areas && h.areas[aid] && h.areas[aid].floor_id) || '_';
      (floors[fid] || (floors[fid] = { id: fid, name: fid === '_' ? 'Sonstige' : (fl[fid] && fl[fid].name) || fid, level: fid === '_' ? 99 : (fl[fid] && fl[fid].level) ?? 50, areas: [] })).areas.push({ id: aid, name: this._aname(aid) || aid, ents: areas[aid] });
    });
    const list = Object.values(floors).sort((a, b) => a.level - b.level);
    list.forEach((f) => { f.areas.sort((a, b) => a.name.localeCompare(b.name, 'de')); f.areas = this._ord('areas:' + f.id, f.areas, (x) => x.id); });
    return this._ord('floors', list, (f) => f.id);
  }
  _areaEnts(aid) {
    for (const f of this._roomData()) { const a = f.areas.find((x) => x.id === aid); if (a) return a.ents; }
    return [];
  }
  /* Banner oben auf der Raumseite: Foto des Bereichs (sonst eine kleine Fensteransicht), dunkel bei Nacht, warmes Licht bei eingeschalteten Lampen, im Dezember ein Weihnachtsbaum im Wohnbereich. Sonne, Mond, Sterne und Hügel richten sich nach der Breite in Prozent, nur der Baum nach der Höhe, damit nichts auf breiten Bildschirmen verzerrt */
  _hero(a, ents, qa) {
    const L = this._set.look; if (L.roomHero === false) return '';
    const h = this._hass; const ar = (h.areas && h.areas[a.id]) || {}; const now = new Date(); const sun = h.states['sun.sun'];
    const m = heroMood({ sun: sun && sun.state, hour: now.getHours(), month: now.getMonth(), day: now.getDate(), name: a.name });
    const pic = ar.picture && /^(https?:\/\/|\/)[^\s'"()<>]+$/.test(ar.picture) ? ar.picture : '';
    const lg = ents.filter((x) => dom(x.entity_id) === 'light' && x.state !== 'unavailable'); const lon = lg.filter((x) => x.state === 'on').length;
    const lt = !lg.length ? '' : lg.length === 1 ? (lon ? 'Licht an' : 'Licht aus') : lon ? `${lon} von ${lg.length} Lichtern an` : 'Alle Lichter aus';
    const col = m.night ? ['#16224a', '#34457a'] : m.part === 'Morgen' ? ['#f6d9b0', '#cfe3f2'] : m.part === 'Tag' ? ['#bcdcf2', '#eaf4fb'] : ['#e9a77c', '#f7dcae'];
    const sp = m.part === 'Morgen' ? [10, 44] : m.part === 'Tag' ? [62, 14] : [36, 52];
    const stars = [[6, 20], [14, 58], [22, 14], [31, 40], [40, 18], [48, 50], [56, 24], [64, 46], [72, 16], [79, 52], [86, 30], [93, 18]];
    const scene = pic ? '' : (m.night ? `<i class="hmo" style="left:${sp[0] + 14}%;top:18%"></i>${stars.map((x) => `<i class="hsr" style="left:${x[0]}%;top:${x[1]}%"></i>`).join('')}` : `<i class="hsu" style="left:${sp[0]}%;top:${sp[1]}%"></i>`)
      + `<svg class="hhl" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40V22l40-14 36 12 44-18 46 16 52-14 50 12 56-16 76 14v26z" fill="${m.night ? '#0f1730' : '#b9c9a8'}" opacity=".9"/></svg>`;
    const tree = m.tree ? '<svg class="htr" viewBox="0 0 60 92" preserveAspectRatio="xMaxYMax meet" aria-hidden="true"><g transform="translate(8 10)"><polygon points="20,0 38,26 2,26" fill="#2f6b3f"/><polygon points="20,14 42,46 -2,46" fill="#2f6b3f"/><polygon points="20,30 46,68 -6,68" fill="#285c36"/><rect x="16" y="68" width="8" height="8" fill="#6b4a2f"/><circle cx="20" cy="2" r="3.5" fill="#f6c453"/><circle cx="14" cy="28" r="2.2" fill="#e55"/><circle cx="28" cy="44" r="2.2" fill="#f6c453"/><circle cx="10" cy="56" r="2.2" fill="#fff"/><circle cx="32" cy="60" r="2.2" fill="#e55"/></g></svg>' : '';
    const fa = heroFacts(ents);
    const bg = pic ? `background-image:url('${esc(pic)}')` : `background-image:linear-gradient(180deg,${col[0]},${col[1]})`;
    return `<div class="hero ${m.night ? 'nt' : 'dy'}${pic ? ' pic' : ''}" style="${bg}">
      ${scene}${pic && m.night ? '<div class="hnt"></div>' : ''}${tree}${lon ? `<div class="hgl" style="opacity:${m.night ? 1 : 0.5}"></div>` : ''}
      <div class="hst"><ha-icon icon="${m.icon}"></ha-icon><span>${m.part}${lt ? ` · ${lt}` : ''}</span></div>
      ${fa.length ? `<div class="hfa">${fa.map((x) => `<span><ha-icon icon="${x.i}"></ha-icon>${x.t}</span>`).join('')}</div>` : ''}
      ${qa ? `<div class="tabs">${qa}</div>` : ''}</div>`;
  }
  _rooms() {
    const floors = this._roomData();
    if (!floors.length) return `<div class="empty">Keine Räume gefunden. Weise Entitäten in Home Assistant Bereichen zu.</div>`;
    let f = floors.find((x) => x.id === this._floor) || floors.find((x) => /eg|erd/i.test(x.id + x.name)) || floors[0];
    this._floor = f.id;
    let a = f.areas.find((x) => x.id === this._area) || f.areas[0]; this._area = a.id;
    const ftabs = floors.map((x) => `<button class="pill ${x.id === f.id ? 'sel' : ''}" data-act="floor" data-id="${x.id}">${esc(x.name)}${this._tools('floors', x.id, null)}</button>`).join('');
    const atabs = f.areas.map((x) => { const hd = this._set.hiddenAreas.includes(x.id); return `<button class="pill ${x.id === a.id ? 'sel' : ''} ${hd ? 'hid' : ''}" data-act="area" data-id="${x.id}">${esc(x.name)}${this._tools('areas:' + f.id, x.id, 'hiddenAreas')}</button>`; }).join('');
    const ents = a.ents; const info = [];
    const rs = this._set.roomSensors[a.id] || {};
    const pick = (id) => { const x = id && this._hass.states[id]; return x && !isNaN(parseFloat(x.state)) ? x : null; };
    const DER = /taupunkt|dew|frost|hitzeindex|heat.?index|humidex|simmer|soll|target|offset|setpoint|gef(ü|u)hlt|feels|comfort|absolut/i;
    const auto = (dc) => {
      const l = ents.filter((x) => dom(x.entity_id) === 'sensor' && x.attributes.device_class === dc && !isNaN(parseFloat(x.state)) && !DER.test(`${x.entity_id} ${x.attributes.friendly_name || ''}`));
      return l.find((x) => !/thermostat/i.test(x.attributes.friendly_name || x.entity_id)) || l[0];
    };
    const t = pick(rs.temp) || auto('temperature');
    const c = ents.find((x) => dom(x.entity_id) === 'climate' && typeof x.attributes.current_temperature === 'number');
    const hu = pick(rs.hum) || auto('humidity');
    if (t) info.push(`${parseFloat(t.state).toFixed(1)}°`); else if (c) info.push(`${c.attributes.current_temperature.toFixed(1)}°`);
    if (hu) info.push(`${Math.round(parseFloat(hu.state))}%`);
    const cams = this._ord('rcams:' + a.id, ents.filter((s) => dom(s.entity_id) === 'camera' && s.state !== 'unavailable'), (s) => s.entity_id);
    const used = new Set(ents.filter((s) => dom(s.entity_id) === 'switch').map((s) => this._plugPower(s.entity_id)).filter(Boolean));
    this._dvAll().filter((x) => x.type === 'smartdome' && this._set.place[x.id] === `area:${a.id}`).forEach((x) => { try { const cid = sdClimate(this, x); if (cid && this._hass.states[x.main]) used.add(cid); } catch (_) { /* ignore */ } });
    const tileEnts = this._ord('tiles:' + a.id, ents.filter((s) => dom(s.entity_id) !== 'camera' && !used.has(s.entity_id) && !this._ua(s.entity_id) && !['temperature', 'humidity'].includes(s.attributes.device_class))
      .sort((x, y) => ROOM_DOMAINS.indexOf(dom(x.entity_id)) - ROOM_DOMAINS.indexOf(dom(y.entity_id))), (s) => s.entity_id);
    const isAct = (x) => { const d = dom(x.entity_id); return d !== 'sensor' && (d === 'binary_sensor' ? x.state === 'on' : !INACTIVE.includes(x.state)); };
    const nAct = tileEnts.filter(isAct).length; const onlyAct = this._roomAct && !this._edit;
    const shown = onlyAct ? tileEnts.filter(isAct) : tileEnts;
    const grp = this._set.look.roomBlocks !== false;
    const tiles = grp ? '' : shown.map((s) => this._tile(s, a.name, 'tiles:' + a.id)).join('');
    let blocks = '';
    if (grp) {
      const mk = [];
      if (cams.length) mk.push({ k: 'cams', l: 'Kameras', i: 'mdi:cctv', n: cams.length, h: `<div class="cams">${cams.map((s) => this._camHtml(s, 'rcams:' + a.id)).join('')}</div>` });
      ROOM_BLOCKS.forEach(([k, l, i, ds]) => { const li = shown.filter((s) => ds.includes(dom(s.entity_id))); if (li.length) mk.push({ k, l, i, n: li.length, h: `<div class="grid">${li.map((s) => this._tile(s, a.name, 'tiles:' + a.id)).join('')}</div>` }); });
      blocks = this._ord('rblocks:' + a.id, mk, (b) => b.k).map((b) => `<div class="rblk">${this._tools('rblocks:' + a.id, b.k, null)}<h3><span><ha-icon icon="${b.i}"></ha-icon>${b.l}</span><span class="cnt">${b.n}</span></h3>${b.h}</div>`).join('');
    }
    const lg = ents.filter((x) => dom(x.entity_id) === 'light'); const cv = ents.filter((x) => dom(x.entity_id) === 'cover');
    const qa = [
      (nAct || this._roomAct) && `<button class="pill ${this._roomAct ? 'sel' : ''}" data-act="roomact"><ha-icon icon="mdi:flash-outline"></ha-icon>Aktiv (${nAct})</button>`,
      lg.length && `<button class="pill" data-act="rmlight" data-id="${esc(a.id)}"><ha-icon icon="${lg.some((x) => x.state === 'on') ? 'mdi:lightbulb-off-outline' : 'mdi:lightbulb-on-outline'}"></ha-icon>${lg.some((x) => x.state === 'on') ? 'Licht aus' : 'Licht an'}</button>`,
      cv.length && `<button class="pill" data-act="rmcover" data-id="${esc(a.id)}"><ha-icon icon="mdi:blinds"></ha-icon>${cv.some((x) => x.state !== 'closed') ? 'Rollläden zu' : 'Rollläden auf'}</button>`,
    ].filter(Boolean).join('');
    const rsc = `areareg:${a.id}`; const rcells = this._ord(rsc, this._regItems(`area:${a.id}`), (x) => x.id).map((x) => this._cell(x, rsc)).filter(Boolean).join('');
    return `<div class="tabs">${ftabs}</div><div class="tabs">${atabs}</div>
      <div class="rh"><h2>${esc(a.name)}</h2><div class="inf"><span>${info.join(' · ')}</span>${t ? `<span class="spi">${this._spark(this._hist(t.entity_id, 24), 24)}</span>` : ''}${this._edit ? `<button class="pill" data-act="regpick"><ha-icon icon="mdi:card-plus-outline"></ha-icon>Karte</button><button class="pill" data-act="rsens" data-id="${a.id}"><ha-icon icon="mdi:thermometer"></ha-icon>Sensoren</button>` : ''}${this._editBtn()}</div></div>${this._hint()}
      ${!grp && cams.length ? `<div class="cams" style="margin-bottom:10px">${cams.map((s) => this._camHtml(s, 'rcams:' + a.id)).join('')}</div>` : ''}
      ${this._hero(a, ents, qa) || (qa ? `<div class="tabs" style="margin-bottom:10px">${qa}</div>` : '')}
      ${grp ? `${rcells ? `<div class="grid">${rcells}</div>` : ''}${blocks || (rcells ? '' : `<div class="empty">${onlyAct ? 'Nichts aktiv in diesem Raum.' : 'Keine Geräte in diesem Raum.'}</div>`)}` : `<div class="grid">${rcells}${tiles || (rcells ? '' : `<div class="empty">${onlyAct ? 'Nichts aktiv in diesem Raum.' : 'Keine Geräte in diesem Raum.'}</div>`)}</div>`}`;
  }
  _editBtn() { return `<button class="pill" data-act="edit"><ha-icon icon="mdi:pencil"></ha-icon>${this._edit ? 'Fertig' : 'Bearbeiten'}</button>`; }
  _tools(scope, id, hideKey, o) {
    if (!this._edit) return '';
    const list = hideKey === 'hiddenAreas' ? this._set.hiddenAreas : this._set.hidden;
    const eye = hideKey ? `<span class="mini" data-act="${hideKey === 'hiddenAreas' ? 'hidearea' : 'hidee'}" data-id="${esc(id)}"><ha-icon icon="${list.includes(id) ? 'mdi:eye' : 'mdi:eye-off'}"></ha-icon></span>` : '';
    const e = esc(id);
    const cf = o && o.cfg ? `<span class="mini" data-act="cc" data-id="${e}"><ha-icon icon="mdi:cog-outline"></ha-icon></span>` : '';
    const sz = o && o.size ? `<span class="mini" data-act="size" data-id="${e}" data-d="${o.size}"><ha-icon icon="${SIZE_ICON[o.size]}"></ha-icon></span>` : '';
    const pl = o && o.place ? `<span class="mini" data-act="placeopen" data-id="${e}"><ha-icon icon="mdi:folder-move-outline"></ha-icon></span>` : '';
    const vs = o && o.vis ? this._visTools(id) : '';
    return `<span class="tools">${cf}${sz}${pl}${vs}${eye}</span><i class="dg" data-s="${esc(scope)}" data-id="${esc(id)}" style="display:none"></i>`;
  }
  _ord(scope, items, idf) {
    const o = this._set.order[scope];
    const res = !o || !o.length ? items : items.map((x, i) => [x, i]).sort((a, b) => { const ia = o.indexOf(idf(a[0])); const ib = o.indexOf(idf(b[0])); return (ia < 0 ? 1e6 : ia) - (ib < 0 ? 1e6 : ib) || a[1] - b[1]; }).map((x) => x[0]);
    (this._ids || (this._ids = {}))[scope] = res.map(idf);
    return res;
  }
  _hint(txt) {
    if (!this._edit) return '';
    const admin = this._hass.user && this._hass.user.is_admin;
    return `<div class="hint">${this._msg ? esc(this._msg) : txt || 'Bearbeiten: Element gedrückt halten und ziehen zum Verschieben. Das Auge blendet aus oder ein, das Größen-Symbol ändert die Breite, das Haus-Symbol verschiebt eine Karte zwischen Zuhause und Mehr.'}${admin && this._cfg.shared !== false ? ' <button class="pill" data-act="publish" style="margin-top:8px"><ha-icon icon="mdi:account-group"></ha-icon>Layout für alle speichern</button>' : ''}${this._hasBase ? ' <button class="pill" data-act="resetmine" style="margin-top:8px"><ha-icon icon="mdi:backup-restore"></ha-icon>Auf Gruppenlayout zurücksetzen</button>' : ''}</div>`;
  }
  async _publish() {
    const h = this._hass; const seg = (location.pathname.split('/')[1] || ''); const url = !seg || seg === 'lovelace' ? null : seg;
    this._msg = 'Speichere …'; this._render();
    try {
      this._set._pub = Date.now(); this._set._base = this._set._pub;
      const cfg = await h.callWS({ type: 'lovelace/config', url_path: url, force: true });
      let hit = false;
      const walk = (o) => { if (!o || typeof o !== 'object' || hit) return; if (o.type === 'custom:lumora-card') { o.layout = JSON.parse(JSON.stringify(this._set)); hit = true; return; } Object.values(o).forEach(walk); };
      walk(cfg);
      if (!hit) throw new Error('Karte nicht im Dashboard gefunden');
      await h.callWS({ type: 'lovelace/config/save', url_path: url, config: cfg });
      this._hasBase = true; this._save();
      this._msg = 'Layout gespeichert. Andere Benutzer sehen es nach dem Neuladen.';
    } catch (e) { this._msg = `Speichern nicht möglich (${(e && (e.message || e.code)) || e}). Das Dashboard muss im Bearbeitungsmodus der Oberfläche liegen und du Administrator sein.`; }
    this._render(); clearTimeout(this._mt); this._mt = setTimeout(() => { this._msg = null; if (!this._dg) this._render(); }, 6000);
  }
  _tile(st, area, scope) {
    const d = dom(st.entity_id); const on = !INACTIVE.includes(st.state);
    const sz = this._set.size[st.entity_id] || 's'; const szc = sz === 's' ? '' : `sz-${sz}`;
    const tl = this._tools(scope, st.entity_id, 'hidden', { size: sz });
    const hc = `${this._set.hidden.includes(st.entity_id) ? 'hid' : ''} ${szc}`;
    if (d === 'switch') { const pw = this._plugPower(st.entity_id); if (pw) return this._plugCard(st, pw, tl, hc, area); }
    if (d === 'climate' || d === 'vacuum') return this._special(st, tl, hc);
    let n = st.attributes.friendly_name || st.entity_id;
    if (n.toLowerCase().startsWith(area.toLowerCase() + ' ') && n.length > area.length + 1) n = n.slice(area.length + 1);
    const sens = d === 'sensor' ? 'sens' : '';
    const bad = d === 'binary_sensor' && st.state === 'on' && ['door', 'window', 'opening', 'smoke', 'moisture', 'gas'].includes(st.attributes.device_class);
    return `<div class="tile ${bad ? 'bad' : on ? 'on' : ''} ${sens} ${hc}">${tl}<div class="ic${iconAnim(st) ? ` ia-${iconAnim(st)}` : ''}" data-act="toggle" data-id="${st.entity_id}"><ha-icon icon="${this._icon(st)}"></ha-icon></div>
      <div class="tx" data-act="info" data-id="${st.entity_id}"><b>${esc(n)}</b><span>${esc(this._state(st))}</span></div></div>`;
  }
  _camHtml(st, scope, extra) {
    const src0 = st.attributes.entity_picture || '';
    /* Standbild (alle 10 s aktualisiert) ist der Normalfall; "Live" schaltet genau eine Kamera auf den MJPEG-Strom (schont ältere Geräte) */
    /* Live: bei Stream-Kameras per ha-camera-stream (WebRTC/HLS über go2rtc, teilt sich EINE Verbindung zur Kamera); der MJPEG-Strom öffnet dagegen pro Betrachter eine eigene RTSP-Sitzung und scheitert bei Kameras mit Sitzungslimit */
    const canStream = !!((Number(st.attributes.supported_features) & 2) && customElements.get('ha-camera-stream'));
    const canLive = canStream || /\/api\/camera_proxy\//.test(src0); const live = canLive && (this._live === st.entity_id || (canStream && this._autoLive(st.entity_id)));
    const src = live && !canStream ? src0.replace('/api/camera_proxy/', '/api/camera_proxy_stream/') : src0;
    const lv = canLive && !this._edit ? `<span class="lv ${live ? 'on' : ''}" role="button" tabindex="0" data-act="camlive" data-id="${st.entity_id}" aria-label="${live ? 'Live beenden' : 'Live ansehen'}"><ha-icon icon="${live ? 'mdi:stop' : 'mdi:play'}"></ha-icon>${live ? 'Live' : ''}</span>` : '';
    const tools = extra !== undefined ? extra : this._tools(scope, st.entity_id, 'hidden');
    const w = scope === 'homecams' ? this._camW(st.entity_id) : 0;
    return `<div class="cam ${this._set.hidden.includes(st.entity_id) ? 'hid' : ''}" ${w ? `data-w="${w}" ` : ''}data-act="info" data-id="${st.entity_id}">${src && !(live && canStream) ? `<img data-b="${esc(src)}" data-c="${esc(st.entity_id)}" ${live && !canStream ? 'data-live="1" ' : ''}src="${esc(src)}" alt="">` : ''}${live && canStream ? `<div class="cs" data-cs="${esc(st.entity_id)}"></div>` : ''}${lv}${tools}<span class="n">${esc(cleanName(st.attributes.friendly_name).replace(/\s*(minor|main|sub)[ _-]?stream$/i, ''))}</span></div>`;
  }
  _homeCams() {
    let sts = this._set.homeCams.map((id) => this._hass.states[id]).filter((x) => x && x.state !== 'unavailable'); if (!sts.length) return '';
    if (this._calm() && !this._edit) {
      const live = sts.filter((x) => !/thumbnail|snapshot|ereignis|erkennung|last_event|detection/i.test(`${x.entity_id} ${x.attributes.friendly_name || ''}`));
      if (live.length) sts = live;
    }
    const ord = this._ord('homecams', sts, (x) => x.entity_id);
    const cz = sts.some((x) => this._camW(x.entity_id));
    return `<h3>Kameras</h3><div class="cams hc ${cz ? 'cz' : ''}">${ord.map((x) => this._camHtml(x, 'homecams', this._edit ? `<span class="x" data-act="hcam" data-id="${x.entity_id}"><ha-icon icon="mdi:close"></ha-icon></span><span class="tools" style="right:40px"><span class="mini t" data-act="camw" data-id="${x.entity_id}">${this._camWL(x.entity_id)}</span></span>${this._tools('homecams', x.entity_id, null)}` : '')).join('')}</div>`;
  }
  /* Breite einer Kamera auf der Startseite (¼ ⅓ ½ ⅔ Voll); 0 = automatisch (zwei pro Zeile, eine einzelne letzte Kamera volle Breite) */
  _camW(id) { const w = (this._set.camW || {})[id]; return BLOCK_W.some((x) => x[0] === w) ? w : 0; }
  _camWL(id) { const w = this._camW(id); return w ? BLOCK_W.find((x) => x[0] === w)[1] : 'Auto'; }
  /* Bilder einer Kamera: zuerst das eigene Standbild, danach Bilder anderer Kameras im selben Bereich (z. B. Viseron-Snapshot) */
  _camPics(cam) {
    const h = this._hass; const own = h.states[cam]; const out = [];
    if (own && own.attributes.entity_picture) out.push(own.attributes.entity_picture);
    this._doorAlts(cam).forEach((id) => out.push(h.states[id].attributes.entity_picture));
    return out;
  }
  /* Standbild einer Kachel fehlgeschlagen (z. B. RTSP-Sitzungslimit der Kamera): nächstes Ersatzbild nehmen statt „?“ zu zeigen */
  /* Kamera, deren Standbild nicht lieferbar ist (z. B. RTSP-Sitzungslimit), läuft automatisch als Live-Video: das teilt sich die bestehende go2rtc-Verbindung und braucht keine eigene Sitzung. Nach 10 Minuten wird das Standbild wieder versucht. */
  /* Antwortet die Kamera auf das Standbild nicht binnen 6 s (hängender Abruf bei RTSP-Sitzungslimit), gilt das wie ein Fehler */
  _stillWatch() {
    if (!this.shadowRoot.querySelectorAll || !this._hass) return;
    this.shadowRoot.querySelectorAll('.cam img[data-c]:not([data-live])').forEach((img) => {
      if (img.dataset.w || img.complete) return; img.dataset.w = '1';
      setTimeout(() => { if (img.isConnected && !img.complete) this._camErr(img); }, 6000);
    });
  }
  _autoLive(id) { const t = this._camAuto && this._camAuto.get(id); return !!t && t > 0 && Date.now() - t < 600000; }
  _camErr(img) {
    if (!img.dataset.c || img.dataset.live || !this._hass) return;
    const cst = this._hass.states[img.dataset.c];
    if (cst && (Number(cst.attributes.supported_features) & 2) && customElements.get('ha-camera-stream')) {
      if (!this._camAuto) this._camAuto = new Map();
      const t = this._camAuto.get(img.dataset.c);
      if (t !== -1 && !this._autoLive(img.dataset.c)) { this._camAuto.set(img.dataset.c, Date.now()); this._sig = ''; this._render(); return; }
    }
    const box = img.closest('.cam'); const pics = this._camPics(img.dataset.c);
    const i = Number(img.dataset.i || 0) + 1;
    if (i < pics.length) {
      img.dataset.i = String(i); img.dataset.b = pics[i]; img.dataset.pt = String(Date.now());
      if (box) box.classList.add('old'); img.src = `${pics[i]}${pics[i].includes('?') ? '&' : '?'}_t=${Date.now()}`;
    } else { img.classList.add('bad'); if (box) { box.classList.remove('old'); box.classList.add('nb'); } }
  }
  /* Live-Video in Kamera-Kacheln einhängen (ha-camera-stream braucht hass und stateObj als Eigenschaften) */
  _csMount() {
    if (!this.shadowRoot.querySelectorAll || !this._hass) return;
    this.shadowRoot.querySelectorAll('.cam .cs[data-cs]').forEach((box) => {
      const st = this._hass.states[box.dataset.cs]; if (box.firstChild || !st || !customElements.get('ha-camera-stream')) return;
      const s = document.createElement('ha-camera-stream'); s.muted = true; s.controls = false; s.setAttribute('muted', ''); s.setAttribute('playsinline', '');
      s.hass = this._hass; s.stateObj = st; box.appendChild(s);
    });
  }
  _refreshCams() {
    if (this._edit || this._dg || (typeof document !== 'undefined' && document.hidden)) return;
    const q = this.shadowRoot.querySelectorAll; if (!q) return;
    const probe = (img, b, i) => {
      const u = `${b}${b.includes('?') ? '&' : '?'}_t=${Date.now()}`; const n = new Image();
      n.onload = () => {
        img.src = u; img.classList.remove('bad'); const box = img.closest('.cam');
        if (box) { box.classList.remove('nb'); box.classList.toggle('old', i > 0); }
        if (i !== undefined) { img.dataset.i = String(i); img.dataset.b = b; }
      };
      n.src = u;
    };
    this.shadowRoot.querySelectorAll('img[data-b]:not([data-live])').forEach((img) => {
      /* Standbilder von Stream-Kameras sind teuer (jeder Abruf öffnet eine RTSP-Sitzung): nur alle 30 s auffrischen */
      const cs = img.dataset.c && this._hass.states[img.dataset.c];
      if (cs && (Number(cs.attributes.supported_features) & 2)) { if (Date.now() - Number(img.dataset.pr || 0) < 30000) return; img.dataset.pr = String(Date.now()); }
      const i = Number(img.dataset.i || 0);
      /* läuft ein Ersatzbild, die eigene Kamera nur einmal pro Minute neu versuchen (jeder Abruf öffnet eine RTSP-Sitzung zur Kamera) */
      if (img.dataset.c && (i > 0 || img.classList.contains('bad'))) {
        const pics = this._camPics(img.dataset.c);
        if (Date.now() - Number(img.dataset.pt || 0) > 60000 && pics[0]) { img.dataset.pt = String(Date.now()); probe(img, pics[0], 0); return; }
        if (pics[i]) probe(img, pics[i], i); return;
      }
      probe(img, img.dataset.b);
    });
  }
  /* PTZ: nur ONVIF-Kameras (Plattform onvif) und nur, wenn der Dienst onvif.ptz existiert */
  _ptzCams() {
    const h = this._hass; if (!h || !h.services || !h.services.onvif || !h.services.onvif.ptz) return [];
    return Object.values(h.states).filter((x) => dom(x.entity_id) === 'camera' && x.state !== 'unavailable' && h.entities && h.entities[x.entity_id] && h.entities[x.entity_id].platform === 'onvif');
  }
  _ptzCam() {
    const l = this._ptzCams(); if (!l.length) return '';
    const c = this._set.ptz.cam; return (l.find((x) => x.entity_id === c) || l[0]).entity_id;
  }
  _ptzHtml() {
    const l = this._ptzCams(); if (!l.length) return '';
    const cur = this._ptzCam(); const b = (d, i) => `<button class="pb ${d}" data-act="ptz" data-d="${d}" aria-label="${d}"><ha-icon icon="mdi:chevron-${i}"></ha-icon></button>`;
    return `<div class="ptz"><div class="ptzh"><ha-icon icon="mdi:axis-arrow"></ha-icon><b>PTZ-Steuerung</b></div>${l.length > 1 ? `<div class="pills">${l.map((x) => `<button class="pill ${x.entity_id === cur ? 'sel' : ''}" data-act="ptzcam" data-id="${x.entity_id}">${esc(cleanName(x.attributes.friendly_name))}</button>`).join('')}</div>` : `<span class="ptzn">${esc(cleanName(l[0].attributes.friendly_name))}</span>`}<div class="pad">${b('UP', 'up')}${b('LEFT', 'left')}${b('RIGHT', 'right')}${b('DOWN', 'down')}</div></div>`;
  }
  _ptzMove(dir) {
    const cam = this._ptzCam(); if (!cam) return;
    const d = { move_mode: 'ContinuousMove', distance: 0.3 };
    if (dir === 'UP' || dir === 'DOWN') d.tilt = dir; else d.pan = dir;
    Promise.resolve(this._hass.callService('onvif', 'ptz', d, { entity_id: cam })).catch(() => {});
  }
  _cams() {
    const cams = this._ord('cams', (this._byDomain().camera || []).filter((s) => s.state !== 'unavailable' && (this._edit || !this._set.hidden.includes(s.entity_id))), (s) => s.entity_id);
    return `<div class="rh"><h2>Kameras</h2><div class="inf"><span>${cams.length}</span>${this._editBtn()}</div></div>${this._hint()}${this._ptzHtml()}<div class="cams">${cams.map((s) => this._camHtml(s, 'cams')).join('') || '<div class="empty">Keine Kameras verfügbar.</div>'}</div>`;
  }

  /* ---------- Sheets ---------- */
  _sheetHtml() {
    if (!this._sheet) return '';
    let c = '';
    if (this._sheet === 'alerts') {
      const al = this._alerts(); const s = this._set;
      const CAT = [['door', 'Türen'], ['window', 'Fenster'], ['motion', 'Bewegung'], ['smoke', 'Rauch / Wasser / Gas'], ['alarm', 'Alarmanlage'], ['lock', 'Schloss entsperrt'], ['weather', 'DWD, NINA & Eiswarnung'], ['climate', 'Schimmel, Lüften & Raumklima']];
      c = `<h2>Meldungen</h2><div class="row"><ha-icon icon="mdi:history"></ha-icon><div class="t"><b>Verlauf</b><span>Türen, Fenster, Bewegung, Schlösser und Alarm der letzten 24 Stunden</span></div><button data-act="seclog">Öffnen</button></div>${al.map((a) => `<div class="row"><ha-icon icon="${a.icon}"></ha-icon><div class="t"><b><i class="sev s${a.sev}"></i>${esc(a.text)}</b><span>${SEV[a.sev] || ''} · ${ago(a.since)}</span></div><button data-act="snooze" data-id="${a.id}">1 h Ruhe</button><button data-act="hide" data-id="${a.id}">Ausblenden</button></div>`).join('') || '<div class="empty">Keine aktiven Meldungen.</div>'}
        ${this._snoozed().length ? `<h4>Schlummernd</h4>${this._snoozed().map((x) => `<div class="row"><div class="t"><b>${esc(x.name)}</b><span>bis ${new Date(x.until).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span></div><button data-act="unsnooze" data-id="${x.id}">Aufheben</button></div>`).join('')}` : ''}
        <h4>Benachrichtigen bei neuen Meldungen</h4>${this._ntfRows()}
        <h4>Was gemeldet wird</h4>${CAT.map(([k, l]) => `<div class="row"><div class="t"><b>${l}</b></div><button class="${s.alerts[k] ? 'sel' : ''}" data-act="cat" data-k="${k}">${s.alerts[k] ? 'An' : 'Aus'}</button></div>`).join('')}
        <h4>Räume von Meldungen ausnehmen</h4>${Object.keys(this._hass.areas || {}).sort((x, y) => this._aname(x).localeCompare(this._aname(y), 'de')).map((id) => `<div class="row"><div class="t"><b>${esc(this._aname(id))}</b></div><button class="${s.excludeAreas.includes(id) ? '' : 'sel'}" data-act="exarea" data-id="${id}">${s.excludeAreas.includes(id) ? 'Aus' : 'Gemeldet'}</button></div>`).join('')}
        ${s.excludeEntities.length ? `<h4>Ausgeblendet</h4>${s.excludeEntities.map((id) => `<div class="row"><div class="t"><b>${esc((this._hass.states[id] && this._hass.states[id].attributes.friendly_name) || id)}</b></div><button data-act="unhide" data-id="${id}">Einblenden</button></div>`).join('')}` : ''}`;
    } else if (this._sheet === 'seclog') {
      c = this._slHtml();
    } else if (this._sheet === 'lst') {
      const k = this._lstK; const h = this._hass;
      const T = { unav: ['Nicht erreichbare Geräte', 'mdi:lan-disconnect'], upd: ['Verfügbare Updates', 'mdi:update'], media: ['Laufende Medien', 'mdi:play-circle-outline'] }[k] || ['Liste', 'mdi:format-list-bulleted'];
      const rows = k === 'unav' ? this._unavail().map((x) => ({ id: x.id, t: x.name, s: `${x.n} ${x.n === 1 ? 'Entität' : 'Entitäten'} nicht erreichbar`, ic: 'mdi:lan-disconnect' }))
        : (k === 'upd' ? this._updates() : this._playing()).map((x) => ({ id: x.entity_id, t: cleanName(x.attributes.friendly_name || x.entity_id), s: k === 'upd' ? `${x.attributes.installed_version || ''}${x.attributes.latest_version ? ` → ${x.attributes.latest_version}` : ''}` : `${x.attributes.media_title || ''}${x.attributes.media_artist ? ` · ${x.attributes.media_artist}` : ''}`, ic: this._icon(x) }));
      c = `<h2>${T[0]}</h2>${rows.map((r) => `<div class="row" data-act="info" data-id="${esc(r.id)}"><ha-icon icon="${r.ic}"></ha-icon><div class="t"><b>${esc(r.t)}</b>${r.s ? `<span>${esc(r.s)}</span>` : ''}</div></div>`).join('') || '<div class="empty">Nichts zu zeigen.</div>'}${k === 'unav' ? '<div class="hint">Mit dem Label <b>no-dboard</b> in Home Assistant verschwindet eine Entität aus Lumora, auch aus dieser Liste. Geräte lassen sich unter Batterien und offline auch einzeln ausblenden.</div>' : ''}`;
    } else if (this._sheet === 'rs') {
      const aid = this._rsArea; const rs = this._set.roomSensors[aid] || {};
      const mk = (dc, key, title) => {
        const l = Object.values(this._hass.states).filter((x) => dom(x.entity_id) === 'sensor' && x.attributes.device_class === dc && this._areaOf(x.entity_id) === aid && !isNaN(parseFloat(x.state)));
        return `<h4>${title}</h4><div class="row"><div class="t"><b>Automatisch</b><span>Ohne Taupunkt, Hitzeindex und Ähnliches</span></div><button class="${!rs[key] ? 'sel' : ''}" data-act="rspick" data-k="${key}" data-id="">Auto</button></div>`
          + l.map((x) => `<div class="row"><div class="t"><b>${esc(x.attributes.friendly_name || x.entity_id)}</b><span>${esc(this._state(x))}</span></div><button class="${rs[key] === x.entity_id ? 'sel' : ''}" data-act="rspick" data-k="${key}" data-id="${x.entity_id}">Wählen</button></div>`).join('')
          + (l.length ? '' : '<div class="empty">Keine Sensoren in diesem Bereich. Weise sie in Home Assistant dem Bereich zu.</div>');
      };
      c = `<h2>Sensoren · ${esc(this._aname(aid))}</h2>${mk('temperature', 'temp', 'Temperatur')}${mk('humidity', 'hum', 'Luftfeuchtigkeit')}`;
    } else if (this._sheet === 'hc') {
      const cams = (this._byDomain().camera || []).filter((x) => x.state !== 'unavailable'); const on = this._set.homeCams;
      c = `<h2>Kameras auf der Startseite</h2>${cams.map((x) => `<div class="row"><ha-icon icon="mdi:cctv"></ha-icon><div class="t"><b>${esc(cleanName(x.attributes.friendly_name))}</b></div>${on.includes(x.entity_id) ? `<button data-act="camw" data-id="${x.entity_id}" aria-label="Breite">Breite: ${this._camWL(x.entity_id)}</button>` : ''}<button class="${on.includes(x.entity_id) ? 'sel' : ''}" data-act="hcam" data-id="${x.entity_id}">${on.includes(x.entity_id) ? 'An' : 'Aus'}</button></div>`).join('') || '<div class="empty">Keine Kameras gefunden.</div>'}`;
    } else if (this._sheet === 'src') {
      const h = this._hass; const gs = {}; Object.keys(SLOTS).forEach((k) => { (gs[SLOTS[k].g] || (gs[SLOTS[k].g] = [])).push(k); });
      c = `<h2>Sensoren und Quellen</h2><div class="hint">Was Lumora findet, ist schon eingetragen. Passt etwas nicht oder fehlt es, wähle es hier aus. Nicht Gefundenes bleibt einfach unsichtbar.</div>${Object.entries(gs).map(([g, ks]) => `<h4>${g}</h4>${ks.map((k) => {
        const id = this._slot(k); const st = id && h.states[id]; const ch = this._set.sources[k];
        const sub = ch === '-' ? 'Nicht verwendet' : st ? `${st.attributes.friendly_name || id}${ch ? '' : ' · automatisch'}` : id ? `${id} (nicht verfügbar)` : 'Nicht gefunden';
        return `<div class="row"><div class="t"><b>${SLOTS[k].l}</b><span>${esc(sub)}</span></div><button data-act="srcpick" data-k="${k}">Ändern</button></div>`;
      }).join('')}`).join('')}`;
    } else if (this._sheet === 'srcpick') {
      const k = this._sk;
      c = `<h2>${esc(SLOTS[k].l)}</h2><input class="srch" placeholder="Entität suchen" value="${esc(this._q)}"><div class="row" data-act="srcset" data-k="${k}" data-id=""><div class="t"><b>Automatisch erkennen</b></div></div><div class="row" data-act="srcset" data-k="${k}" data-id="-"><div class="t"><b>Nicht verwenden</b></div></div><div class="list"></div>`;
    } else if (this._sheet === 'chips') {
      const CH = [['lights', 'Lampen an'], ['outdoor', 'Außentemperatur'], ['motion', 'Bewegung'], ['count', 'Zähler der Meldungen'], ['warn', 'Wetter- und NINA-Warnungen'], ['ice', 'Eiswarnung'], ['dwd', 'DWD-Zusatzwerte (Regen, Nebel, Böen, Brandgefahr)'], ['bike', 'Fahrrad'], ['pollen', 'Pollen'], ['trav', 'Fahrzeiten'], ['power', 'Stromverbrauch'], ['unav', 'Nicht erreichbare Geräte'], ['media', 'Laufende Medien'], ['sun', 'Sonne (Auf- und Untergang)'], ['upd', 'Verfügbare Updates']];
      c = `<h2>Chips</h2><div class="hint">Warnungen stehen schon in der Meldungszeile, deshalb sind sie hier standardmäßig aus.</div>${CH.map(([k, l]) => `<div class="row"><div class="t"><b>${l}</b></div><button class="${this._chipOn(k) ? 'sel' : ''}" data-act="chip" data-k="${k}">${this._chipOn(k) ? 'An' : 'Aus'}</button></div>`).join('')}
        <h4>Eigene Chips</h4><div class="hint">Beliebige Entität als Chip. „Nur bei aktiv“ blendet ihn aus, solange die Entität aus, zu oder inaktiv ist.</div>
        ${this._set.pinned.map((p) => { const st = this._hass.states[p.entity]; return `<div class="row"><ha-icon icon="${st ? this._icon(st) : 'mdi:help-circle-outline'}"></ha-icon><div class="t"><b>${esc((st && st.attributes.friendly_name) || p.entity)}</b><span>${esc(p.entity)}</span></div><button class="${p.only ? 'sel' : ''}" data-act="ponly" data-id="${esc(p.entity)}">Nur bei aktiv</button><button data-act="unpin" data-id="${esc(p.entity)}">Entfernen</button></div>`; }).join('')}
        <div class="row"><div class="t"><b>Chip hinzufügen</b><span>Entität wählen, optional nur bei aktiv</span></div><button data-act="chipadd">Wählen</button></div>`;
    } else if (this._sheet === 'warns') {
      const inf = this._inf(); const h = this._hass; const ice = this._ice(); const bk = h.states[inf.bike]; const pl = h.states[inf.pollen];
      const row = (ic, t, sub) => `<div class="row"><ha-icon icon="${ic}"></ha-icon><div class="t"><b>${esc(t)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div></div>`;
      const rows = this._warns().map((w) => row(w.icon, `${w.kind === 'nina' ? 'NINA' : 'DWD'}: ${w.title}`, [w.sub, w.desc].filter(Boolean).join(' · ')));
      if (ice) rows.push(row('mdi:snowflake-alert', ice.warn ? 'Eisgefahr' : ice.possible ? 'Glätte möglich' : 'Kein Eis', ''));
      if (this._ok(bk)) rows.push(row('mdi:bike', 'Fahrrad', bk.state));
      if (this._ok(pl)) rows.push(row('mdi:flower-pollen', 'Pollen', pl.attributes.named_state || pl.state));
      c = `<h2>Warnungen und Hinweise</h2>${rows.join('') || '<div class="empty">Keine Warnungen.</div>'}`;
    } else if (this._sheet === 'trav') {
      const inf = this._inf(); const h = this._hass;
      const car = inf.travel.map(([l, id]) => [l, h.states[id]]).filter(([, x]) => this._ok(x) && !isNaN(parseFloat(x.state))).map(([l, x]) => `<div class="row"><ha-icon icon="mdi:car-clock"></ha-icon><div class="t"><b>${esc(l)}: ${Math.round(parseFloat(x.state))} min</b><span>${x.attributes.distance !== undefined ? `${Number(x.attributes.distance).toFixed(1).replace('.', ',')} km` : ''}${x.attributes.route ? ` · ${esc(x.attributes.route)}` : ''}</span></div></div>`);
      const tn = inf.trains.map(([l, id]) => [l, h.states[id]]).filter(([, x]) => this._ok(x) && Array.isArray(x.attributes.trips)).map(([l, x]) => `<div class="row"><ha-icon icon="mdi:train"></ha-icon><div class="t"><b>${esc(l)}</b>${x.attributes.trips.slice(0, 3).map((t) => `<span>${esc(t.departure)}${t.departure_delay > 0 ? ` +${t.departure_delay}` : ''} → ${esc(t.arrival)} · ${esc((t.transports || []).filter(Boolean).join(', '))} · ${t.duration} min</span>`).join('')}</div></div>`);
      c = `<h2>Fahrzeiten</h2>${car.join('')}${tn.join('') || ''}${car.length + tn.length ? '' : '<div class="empty">Keine Daten.</div>'}`;
    } else if (this._sheet === 'lights') {
      const l = (this._byDomain().light || []).filter((x) => x.state === 'on');
      c = `<h2>Lichter an</h2>${l.map((x) => `<div class="row"><ha-icon icon="mdi:lightbulb"></ha-icon><div class="t"><b>${esc(x.attributes.friendly_name)}</b><span>${esc(this._aname(this._areaOf(x.entity_id)))}</span></div><button data-act="toggle" data-id="${x.entity_id}">Aus</button></div>`).join('') || '<div class="empty">Alle Lichter sind aus.</div>'}
        ${l.length ? '<div class="row" style="border:0"><button class="sel" data-act="lightsoff">Alle ausschalten</button></div>' : ''}`;
    } else if (this._sheet === 'add') {
      const cm = this._chipMode;
      c = `<h2>${cm ? 'Chip hinzufügen' : 'Karte hinzufügen'}</h2><input class="srch" placeholder="Entität suchen" value="${esc(this._q)}">
        <div class="tabs">${Object.keys(FLT).map((k) => `<button class="pill ${this._flt === k ? 'sel' : ''}" data-act="flt" data-k="${k}">${FLT_LABEL[k]}</button>`).join('')}</div>
        ${cm ? `<div class="row"><div class="t"><b>Nur anzeigen, wenn aktiv</b><span>Chip erscheint nur bei Zustand an, offen oder läuft</span></div><button class="${this._only ? 'sel' : ''}" data-act="onlyact">${this._only ? 'An' : 'Aus'}</button></div>` : `<div class="hint">Eine gewählte Entität wird eine eigene Karte. Für Chips: Design, Chips.</div>
        <div class="row"><div class="t"><b>Gerätekarte</b><span>Staubsauger, PV-Übersicht und mehr: Entitäten werden automatisch gefunden</span></div><button data-act="adddv">Wählen</button></div>
        <div class="row"><div class="t"><b>Fremdkarte einbetten</b><span>Beliebige Karte (HACS, Mushroom, ApexCharts …) per YAML anzeigen</span></div><button data-act="addemb">Einfügen</button></div>
        `}
        <div class="list"></div>`;
    } else if (this._sheet === 'place') {
      const cur = this._allReg().find((x) => x.id === this._plId); const at = cur ? cur.pl : '';
      const b = (p, l, ic) => `<div class="row"><ha-icon icon="${ic}"></ha-icon><div class="t"><b>${esc(l)}</b></div><button class="${at === p ? 'sel' : ''}" data-act="placeset" data-p="${esc(p)}">${at === p ? 'Hier' : 'Hierhin'}</button></div>`;
      c = `<h2>Karte platzieren</h2>${b('home', 'Zuhause (Startseite)', 'mdi:home-outline')}${b('more', 'Mehr', 'mdi:view-dashboard-outline')}${this._roomData().map((f) => `<h4>${esc(f.name)}</h4>${f.areas.map((ar) => b(`area:${ar.id}`, ar.name, 'mdi:door')).join('')}`).join('')}`;
    } else if (this._sheet === 'regpick') {
      const here = `area:${this._area}`;
      c = `<h2>Neue Karte in diesem Raum</h2>
        <div class="row"><div class="t"><b>Gerätekarte</b><span>z. B. Heizung, Staubsauger, Pool</span></div><button data-act="adddv">Wählen</button></div>
        <div class="row"><div class="t"><b>Fremdkarte einbetten</b><span>Beliebige Karte (HACS, Mushroom, ApexCharts …) per YAML</span></div><button data-act="addemb">Einfügen</button></div>
        <div class="row"><div class="t"><b>Eigene Karte</b><span>Wert, Verlauf oder Schalter einer Entität</span></div><button data-act="addcustroom">Wählen</button></div>
        <h2>Vorhandene Karte hierher holen</h2>${this._allReg().filter((x) => !x.def.fixed).map((x) => `<div class="row"><ha-icon icon="${x.def.icon}"></ha-icon><div class="t"><b>${esc(x.name || x.def.label)}</b></div><button class="${x.pl === here ? 'sel' : ''}" data-act="regset" data-id="${esc(x.id)}">${x.pl === here ? 'Hier' : 'Holen'}</button></div>`).join('') || '<div class="empty">Keine Karten verfügbar.</div>'}`;
    } else if (this._sheet === 'dvadd') {
      c = `<h2>Gerätekarte hinzufügen</h2><div class="hint">Wähle den Gerätetyp. Passende Entitäten werden automatisch gefunden und lassen sich danach einzeln ändern.</div>${Object.values(DEVTPL).map((tp) => `<div class="row gal" data-act="dvtype" data-k="${tp.type}"><ha-icon icon="${tp.icon}"></ha-icon><div class="t"><b>${esc(tp.label)}</b><span>${esc(tp.desc || '')}</span></div>${this._dvPreview(tp)}</div>`).join('')}`;
    } else if (this._sheet === 'dvmain') {
      const tp = DEVTPL[this._dvT];
      c = `<h2>${esc(tp ? tp.label : '')}: Gerät wählen</h2><input class="srch" placeholder="Entität suchen" value="${esc(this._q)}"><div class="list"></div>`;
    } else if (this._sheet === 'dv') {
      const iv = this._set.devices.find((x) => x.id === this._dvId); const tp = iv && DEVTPL[iv.type];
      if (iv && tp) {
        const F = this._dvMap(iv); const ms = this._hass.states[iv.main];
        c = `<h2>${esc(tp.label)}</h2>${tp.solo ? '' : `<div class="hint">${esc(iv.main)}</div>`}<h4>Titel</h4><input class="dvin" placeholder="${esc(tp.solo ? tp.label : (ms && ms.attributes.friendly_name) || iv.main)}" value="${esc(iv.title)}">
          ${Object.keys(tp.fields).length ? '<h4>Entitäten</h4><div class="hint">Gefundenes ist schon eingetragen. Passt etwas nicht, wähle es selbst aus.</div>' : ''}${Object.keys(tp.fields).map((k) => {
          const ch = iv.map[k]; const st = F[k] && this._hass.states[F[k]];
          const sub = ch === '-' ? 'Nicht verwendet' : st ? `${st.attributes.friendly_name || F[k]}${ch ? ' · manuell' : ' · automatisch'}` : F[k] ? `${F[k]} (nicht verfügbar)` : 'Nicht gefunden';
          return `<div class="row"><div class="t"><b>${esc(tp.fields[k].l)}</b><span>${esc(sub)}</span></div><button data-act="dvpick" data-k="${k}">Ändern</button></div>`;
        }).join('')}
          ${tp.opts ? `<h4>Einstellungen</h4>${tp.opts.map((o) => { const v = dvOpt(iv, o.k); return `<div class="row"><div class="t"><b>${esc(o.l)}</b><span>${o.bool ? (v ? 'An' : 'Aus') : v}</span></div>${o.bool ? `<button class="${v ? 'sel' : ''}" data-act="dvopt" data-k="${o.k}">${v ? 'An' : 'Aus'}</button>` : `<button data-act="dvopt" data-k="${o.k}" data-d="${-o.step}" aria-label="Weniger">−</button><button data-act="dvopt" data-k="${o.k}" data-d="${o.step}" aria-label="Mehr">+</button>`}</div>`; }).join('')}` : ''}
          <div class="row" style="border:0"><button data-act="dvdel">Karte löschen</button><button class="sel" data-act="close">Fertig</button></div>`;
      }
    } else if (this._sheet === 'dvpick') {
      const iv = this._set.devices.find((x) => x.id === this._dvId); const tp = iv && DEVTPL[iv.type]; const k = this._dvK;
      if (tp && tp.fields[k]) c = `<h2>${esc(tp.fields[k].l)}</h2><input class="srch" placeholder="Entität suchen" value="${esc(this._q)}"><div class="row" data-act="dvset" data-k="${k}" data-id=""><div class="t"><b>Automatisch erkennen</b></div></div><div class="row" data-act="dvset" data-k="${k}" data-id="-"><div class="t"><b>Nicht verwenden</b></div></div><div class="list"></div>`;
    } else if (this._sheet === 'fx') {
      const f = this._set.fx; const lv = FX_LEVELS.find((l) => l[1] === f.level) || FX_LEVELS[1];
      const tg = (k, v) => `<button class="${v ? 'sel' : ''}" data-act="fxg" data-k="${k}">${v ? 'An' : 'Aus'}</button>`;
      c = `<h2>Effekte</h2><div class="hint">Stimmungs-Effekte über dem ganzen Dashboard. Pro Effekt: Auto (nach Wetter, Sonnenstand oder Datum), Immer an oder Aus, dazu die Dauer. Nach Ablauf der Dauer wird der Effekt ausgeblendet; sie startet neu, wenn du das Dashboard wieder öffnest.</div>
        <div class="row"><div class="t"><b>Effekte anzeigen</b></div>${tg('on', f.on)}</div>
        <div class="row"><div class="t"><b>Intensität</b><span>Anzahl der Partikel</span></div><button data-act="fxg" data-k="level">${lv[0]}</button></div>
        <div class="row"><div class="t"><b>Bewegung reduzieren beachten</b><span>Gerät meldet „weniger Animationen“: keine Effekte</span></div>${tg('respect', f.respect)}</div>
        <h4>Effekte</h4>${FX_KEYS.map((k) => { const e = f.e[k]; const ml = k === 'weather' ? FX_WMODE_L[e.m] : FX_MODE_L[e.m]; return `<div class="row"><div class="t"><b>${FX_LABEL[k][0]}</b><span>${FX_LABEL[k][1]}</span></div><button class="${e.m === 'off' ? '' : 'sel'}" data-act="fxm" data-k="${k}">${ml}</button><button data-act="fxd" data-k="${k}">${durL(e.d)}</button></div>`; }).join('')}
        <div class="hint">Beim Wetter lassen sich Regen, Schnee, Gewitter und Nebel zum Ausprobieren fest einstellen.</div>`;
    } else if (this._sheet === 'door') {
      const d = this._set.door; const cn = d.cam && this._hass.states[d.cam];
      const lst = (k) => d[k].map((id) => `<div class="row"><ha-icon icon="${k === 'bell' ? 'mdi:bell-ring' : 'mdi:motion-sensor'}"></ha-icon><div class="t"><b>${esc((this._hass.states[id] && this._hass.states[id].attributes.friendly_name) || id)}</b><span>${esc(id)}</span></div><button data-act="dbdel" data-k="${k}" data-id="${esc(id)}">Entfernen</button></div>`).join('');
      c = `<h2>Türklingel &amp; Bewegung</h2><div class="hint">Bei Auslösung öffnet sich die Kamera als Popup und schließt von selbst. Wirkt nur, solange Lumora geöffnet ist (z. B. am Wandtablet). Bewegung nutzt bevorzugt die Kamera im selben Raum.</div>
        <h4>Standard-Kamera</h4><div class="row" data-act="dbcam"><ha-icon icon="mdi:cctv"></ha-icon><div class="t"><b>${esc(cn ? cn.attributes.friendly_name : 'Nicht gewählt')}</b><span>Für die Türklingel und wenn im Raum keine Kamera liegt</span></div></div>
        <h4>Anzeigedauer</h4><div class="row"><div class="t"><b>${d.secs} Sekunden</b></div><button data-act="dbsecs">Ändern</button></div>
        <h4>Türklingel</h4>${lst('bell')}<div class="row" data-act="dbadd" data-k="bell"><ha-icon icon="mdi:plus"></ha-icon><div class="t"><b>Auslöser hinzufügen</b></div></div>
        <h4>Bewegung</h4>${lst('motion')}<div class="row" data-act="dbadd" data-k="motion"><ha-icon icon="mdi:plus"></ha-icon><div class="t"><b>Bewegungsmelder hinzufügen</b></div></div>
        <div class="row" style="border:0"><button data-act="dbtest">Popup testen</button><button class="sel" data-act="close">Fertig</button></div>`;
    } else if (this._sheet === 'dbcam') {
      const cams = (this._byDomain().camera || []).filter((x) => x.state !== 'unavailable'); const cur = this._set.door.cam;
      c = `<h2>Standard-Kamera</h2>${cams.map((x) => `<div class="row" data-act="dbsetcam" data-id="${esc(x.entity_id)}"><ha-icon icon="mdi:cctv"></ha-icon><div class="t"><b>${esc(cleanName(x.attributes.friendly_name))}</b><span>${esc(x.entity_id)}</span></div><ha-icon icon="${cur === x.entity_id ? 'mdi:check-circle' : 'mdi:circle-outline'}"></ha-icon></div>`).join('') || '<div class="empty">Keine Kameras gefunden.</div>'}`;
    } else if (this._sheet === 'dbpick') {
      c = `<h2>${this._dbk === 'bell' ? 'Türklingel-Auslöser' : 'Bewegungsmelder'}</h2><div class="hint">Binärsensor, Ereignis- oder Tasten-Entität. Ohne Suche erscheinen passende Vorschläge.</div><input class="srch" placeholder="Suchen" value="${esc(this._q)}"><div class="list"></div><div class="row" style="border:0"><button class="sel" data-act="dbback">Fertig</button></div>`;
    } else if (this._sheet === 'advent') {
      c = this._advSheet();
    } else if (this._sheet === 'quick') {
      c = `<h2>Schnellaktionen</h2><div class="hint">Szenen, Skripte und Tasten mit einem Tipp auslösen. Mehrfachauswahl möglich.</div><input class="srch" placeholder="Suchen" value="${esc(this._q)}"><div class="list"></div>`;
    } else if (this._sheet === 'fp') {
      c = this._fpSheet();
    } else if (this._sheet === 'emb') {
      c = this._embSheet();
    } else if (this._sheet === 'look') {
      c = this._lookSheet();
    } else if (this._sheet === 'lkblk') {
      c = this._blkSheet();
    } else if (this._sheet === 'lkcards') {
      c = this._cardsSheet();
    } else if (this._sheet === 'vis') {
      c = this._visSheet();
    } else if (this._sheet === 'vispick') {
      c = `<h2>Entität wählen</h2><input class="srch" placeholder="Suchen …" value="${esc(this._q)}"><div class="list"></div>`;
    } else if (this._sheet === 'lkpick') {
      c = `<h2>Quelle wählen</h2><input class="srch" placeholder="Suchen …" value="${esc(this._q)}"><div class="list"></div>`;
    } else if (this._sheet === 'heat') {
      c = `<h2>Heizung</h2>${(this._byDomain().climate || []).map((x) => { const a = x.attributes; const st = a.hvac_action === 'heating' ? 'Heizt' : a.hvac_action === 'cooling' ? 'Kühlt' : x.state === 'off' ? 'Aus' : 'Bereit'; return `<div class="row" data-act="info" data-id="${esc(x.entity_id)}"><ha-icon icon="mdi:radiator"></ha-icon><div class="t"><b>${esc(this._aname(this._areaOf(x.entity_id)) || a.friendly_name || x.entity_id)}</b><span>${st}${typeof a.current_temperature === 'number' ? ` · ist ${a.current_temperature}°` : ''}${typeof a.temperature === 'number' ? ` · Soll ${a.temperature}°` : ''}</span></div></div>`; }).join('')}`;
    } else if (this._sheet === 'events') {
      const ev = this._events();
      c = `<h2>Termine</h2>${ev.list.slice(0, 40).map((x) => this._evRow(x)).join('') || '<div class="hint">Keine anstehenden Termine.</div>'}`;
    } else if (this._sheet === 'cc') {
      const cu = this._set.custom.find((x) => x.id === this._ccId);
      if (cu) {
        const st = this._hass.states[cu.entity];
        const K = [['value', 'Wert'], ['spark', 'Verlauf'], ['toggle', 'Schalter']]; const HR = [6, 24, 72, 168];
        c = `<h2>Eigene Karte</h2><div class="hint">${esc(cu.entity)}</div><h4>Titel</h4><input class="ccin" placeholder="${esc((st && st.attributes.friendly_name) || cu.entity)}" value="${esc(cu.title)}">
          <h4>Darstellung</h4><div class="tabs">${K.map(([k, l]) => `<button class="pill ${cu.kind === k ? 'sel' : ''}" data-act="cckind" data-k="${k}">${l}</button>`).join('')}</div>
          ${cu.kind === 'spark' ? `<h4>Zeitraum</h4><div class="tabs">${HR.map((v) => `<button class="pill ${(cu.hours || 24) === v ? 'sel' : ''}" data-act="cchrs" data-k="${v}">${this._hrs(v)}</button>`).join('')}</div>` : ''}
          <div class="row" style="border:0"><button data-act="ccdel">Karte löschen</button><button class="sel" data-act="close">Fertig</button></div>`;
      }
    }
    return `<div class="sbg" data-act="close"><div class="sheet" data-act="noop"><div class="sxw"><button class="sx" data-act="close" aria-label="Schließen"><ha-icon icon="mdi:close"></ha-icon></button></div>${c}</div></div>`;
  }
  /* kleine Bausteine der Design-Dialoge */
  _lkSeg(k, opts, cur) { return `<div class="lkc">${opts.map(([v, l]) => `<button class="pill ${cur === v ? 'sel' : ''}" data-act="lk" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`; }
  _devSeg(k, opts, def) { const cur = this._dev(k, def); return `<div class="lkc">${opts.map(([v, l]) => `<button class="pill ${cur === v ? 'sel' : ''}" data-act="dev" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`; }
  _lkTg(k) { const L = this._set.look; return `<button class="${L[k] ? 'sel' : ''}" data-act="lkt" data-k="${k}">${L[k] ? 'An' : 'Aus'}</button>`; }
  _lkInp(k, lbl, ph) { return `<div class="lkl">${lbl}</div><input class="lkin" data-k="${k}" placeholder="${esc(ph)}" value="${esc(this._set.look[k])}">`; }
  _lkStep(k, lbl, sub) { return `<div class="row"><div class="t"><b>${lbl}</b><span>${sub}</span></div><div class="lkb"><button data-act="lkn" data-k="${k}" data-d="-1" aria-label="Weniger"><ha-icon icon="mdi:minus"></ha-icon></button><b>${this._set.look[k]}</b><button data-act="lkn" data-k="${k}" data-d="1" aria-label="Mehr"><ha-icon icon="mdi:plus"></ha-icon></button></div></div>`; }
  _lookSheet() {
    const L = this._set.look;
    const col = (k, def, lbl) => `<div class="row"><div class="t"><b>${lbl}</b></div><div class="lkc"><input type="color" class="lkin" data-k="${k}" value="${/^#[0-9a-f]{6}$/i.test(L[k]) ? L[k] : def}"><button data-act="lkclr" data-k="${k}">Standard</button></div></div>`;
    const cat = this._cardCat(); const cnames = this._cardNames(cat);
    const blocks = this._ord('lookb', L.blocks, (b) => b.id).map((b, i, a) => { const isC = b.id.startsWith('c:'); const d = [b.id, isC ? (cnames[b.id.slice(2)] || 'Karte nicht verfügbar') : (BLOCK_DEF.find((x) => x[0] === b.id) || [0, b.id])[1]]; const wl = (BLOCK_W.find((x) => x[0] === b.w) || [0, 'Voll'])[1];
      return `<div class="row"><div class="t"><b>${d[1]}</b></div><div class="lkb"><button data-act="mv" data-s="lookb" data-id="${esc(b.id)}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Nach oben"><ha-icon icon="mdi:arrow-up"></ha-icon></button><button data-act="mv" data-s="lookb" data-id="${esc(b.id)}" data-d="1" ${i === a.length - 1 ? 'disabled' : ''} aria-label="Nach unten"><ha-icon icon="mdi:arrow-down"></ha-icon></button><button data-act="blkw" data-id="${esc(b.id)}" aria-label="Breite">${wl}</button><button data-act="lkblk" data-id="${esc(b.id)}" aria-label="Einstellungen"><ha-icon icon="mdi:cog-outline"></ha-icon></button><button class="${b.on ? 'sel' : ''}" data-act="blkon" data-id="${esc(b.id)}">${b.on ? 'An' : 'Aus'}</button>${isC ? `<button data-act="lkcdel" data-id="${esc(b.id)}" aria-label="Entfernen"><ha-icon icon="mdi:close"></ha-icon></button>` : ''}</div></div>`; }).join('');
    return `<h2>Design</h2>
      <h4>Vorlagen</h4><div class="lkc">${[['sand', 'Sand'], ['sage', 'Salbei (Kacheln)'], ['night', 'Mitternacht (Glas)'], ['perle', 'Perle hell (weich)'], ['perled', 'Perle dunkel (weich)'], ['studio', 'Studio (dunkel, Kacheln)']].map(([k, l]) => `<button class="pill" data-act="lkpre" data-k="${k}">${l}</button>`).join('')}</div>
      <div class="hint" style="margin-top:8px">Eine Vorlage setzt Startseite, Farbthema, Rundung, Kartenstil und Schrift auf einmal. Danach lässt sich alles einzeln anpassen.</div>
      <h4>Startseite</h4>${this._lkSeg('layout', [['classic', 'Klassisch'], ['tiles', 'Kacheln']], L.layout)}
      <h4>Farben</h4>${this._lkSeg('theme', LOOK_THEMES, L.theme)}
      ${col('accent', '#6b8f4e', 'Akzentfarbe')}${col('bg1', '#f8f0e4', 'Hintergrund oben')}${col('bg2', '#ebdcc4', 'Hintergrund unten')}
      <h4>Form</h4><div class="lkl">Rundung</div>${this._lkSeg('radius', [['', 'Standard'], ['sm', 'Eckig'], ['md', 'Rund'], ['lg', 'Extra rund']], L.radius)}
      <div class="lkl">Kartenstil</div>${this._lkSeg('cards', [['', 'Passend zum Thema'], ['flat', 'Flach'], ['soft', 'Weich'], ['glass', 'Glas'], ['float', 'Schwebend'], ['glow', 'Leuchtend']], L.cards)}
      <div class="lkl">Icon-Animation</div>${this._lkSeg('anim', [['', 'An'], ['off', 'Aus (Bewegung reduzieren)']], L.anim)}
      <div class="lkl">Abstand</div>${this._lkSeg('gap', [['', 'Standard'], ['s', 'Eng'], ['m', 'Normal'], ['l', 'Weit']], L.gap)}
      <div class="lkl">Schrift</div>${this._lkSeg('font', [['', 'Standard'], ['round', 'Rund'], ['serif', 'Serif']], L.font)}
      <h4>Dieses Gerät</h4><div class="hint">Gilt nur auf diesem Gerät und wird im Browser gespeichert, damit Handy und Wandtablet verschieden sein können. Beim Bearbeiten ist die Größe immer 100 %.</div>
      <div class="lkl">Größe der ganzen Karte</div>${this._devSeg('scale', [['auto', 'Automatisch'], ['80', '80 %'], ['90', '90 %'], ['100', '100 %'], ['110', '110 %'], ['120', '120 %']], '100')}
      <div class="hint">Automatisch verkleinert niedrige Querformat-Bildschirme (unter 700 px Höhe) auf 90 % oder 80 %.</div>
      <div class="lkl">Ansicht</div>${this._devSeg('layout', [['auto', 'Automatisch'], ['std', 'Standard'], ['tab', 'Tablet (Wandtablet)']], 'auto')}
      <div class="hint">Tablet: zwei Spalten ohne Scrollen, kompakte Kopfzeile, Menü seitlich, ausgeschaltete Modus-Chips ausgeblendet. Automatisch erkennt Touch-Geräte im Querformat mit 480 bis 720 px Höhe (z. B. Fire HD 8). Beim Bearbeiten gilt immer Standard.</div>
      <div class="lkl">Menü</div>${this._devSeg('nav', [['bottom', 'Unten'], ['side', 'Seitlich (ab 700 px Breite)']], this._isTab() ? 'side' : 'bottom')}
      <div class="lkl">Ruhemodus für Animationen</div>${this._devSeg('idle', [['0', 'Aus'], ['120', 'Nach 2 Min'], ['600', 'Nach 10 Min']], '0')}
      <div class="hint">Ohne Berührung stehen Kugel und Symbol-Animationen still, bis jemand das Display antippt. Die Effekte steuerst du unter „Effekte“.</div>
      <h4>Weitere Einstellungen</h4><div class="lkc"><button class="pill" data-act="fx"><ha-icon icon="mdi:weather-night"></ha-icon>Effekte</button><button class="pill" data-act="door"><ha-icon icon="mdi:bell-ring"></ha-icon>Klingel</button><button class="pill" data-act="chips"><ha-icon icon="mdi:tune"></ha-icon>Chips</button><button class="pill" data-act="src"><ha-icon icon="mdi:link-variant"></ha-icon>Quellen</button><button class="pill" data-act="hc"><ha-icon icon="mdi:cctv"></ha-icon>Kameras</button><button class="pill" data-act="alerts"><ha-icon icon="mdi:bell-ring-outline"></ha-icon>Meldungen</button></div>
      <h4>Anzeige</h4><div class="row"><div class="t"><b>Nicht erreichbare Karten ausblenden</b><span>Kacheln, Chips und eigene Karten von Geräten, die gerade offline sind, verschwinden (im Bearbeiten-Modus bleiben sie sichtbar)</span></div>${this._lkTg('hideUnavail')}</div><div class="row"><div class="t"><b>Räume nach Art gruppieren</b><span>Lichter, Rollläden, Klima, Schlösser, Medien, Szenen, Schalter und Sensoren als Blöcke; die Reihenfolge ist je Raum frei (Bearbeiten, Überschrift ziehen)</span></div>${this._lkTg('roomBlocks')}</div>
      <h4>Blöcke der Kachel-Startseite</h4>${blocks}<div class="lkc" style="margin-top:8px"><button class="pill" data-act="lkcards"><ha-icon icon="mdi:plus"></ha-icon>Karte hinzufügen</button></div><div class="hint" style="margin-top:8px">Pfeile verschieben, die Breite wird in zwölf Spalten gerechnet (¼, ⅓, ½, ⅔, voll), das Zahnrad öffnet die Einstellungen des Blocks. Direkt auf der Startseite geht es auch im Bearbeiten-Modus: Blöcke ziehen, Breite, Zahnrad und Auge.</div>
      <h4>Am Tablet anzeigen</h4><div class="hint">Gilt nur in der Tablet-Ansicht, Handy und Desktop bleiben unverändert. Die Spalten verteilt Lumora selbst.</div>${this._tabRows()}
      <div class="row" style="border:0;margin-top:10px"><button data-act="lkreset">Zurücksetzen</button><button class="sel" data-act="close">Fertig</button></div>`;
  }
  _blkSheet() {
    const id = this._lkb; const L = this._set.look; const s = this._set;
    if (String(id).startsWith('c:')) {
      const cat = this._cardCat(); const it = cat.find((x) => x.id === id.slice(2)); const nm = it ? this._cardNames(cat)[it.id] : 'Karte nicht verfügbar';
      return `<div class="lkc" style="margin-bottom:6px"><button class="pill" data-act="look"><ha-icon icon="mdi:chevron-left"></ha-icon>Design</button></div><h2>${esc(nm)}</h2>
        ${it ? '' : '<div class="hint">Diese Karte gibt es gerade nicht (gelöscht oder keine passenden Daten). Sie lässt sich aus dem Layout entfernen.</div>'}
        <div class="lkc">${it && it.cfg ? `<button class="pill" data-act="cc" data-id="${esc(it.id)}"><ha-icon icon="mdi:cog-outline"></ha-icon>Karte konfigurieren</button>` : ''}${it ? `<button class="pill" data-act="placeopen" data-id="${esc(it.id)}"><ha-icon icon="mdi:folder-move-outline"></ha-icon>Ort ändern</button>` : ''}<button class="pill" data-act="vis" data-id="${esc(id.slice(2))}"><ha-icon icon="mdi:eye-settings-outline"></ha-icon>Sichtbarkeit</button><button class="pill" data-act="lkcdel" data-id="${esc(id)}"><ha-icon icon="mdi:close"></ha-icon>Aus dem Layout entfernen</button></div>
        <div class="hint" style="margin-top:8px">Breite und Ein/Aus stehen im Design-Dialog oder direkt am Block im Bearbeiten-Modus. Die Karte bleibt erhalten, wenn du sie nur aus dem Layout entfernst.</div>
        <div class="row" style="border:0;margin-top:10px"><span></span><button class="sel" data-act="close">Fertig</button></div>`;
    }
    const d = BLOCK_DEF.find((x) => x[0] === id); if (!d) return '';
    let c = '';
    if (id === 'head') c = `${this._lkInp('title', 'Titel', 'Zuhause')}${this._lkInp('sub', 'Untertitel', 'Willkommen daheim ♡')}<div class="row"><div class="t"><b>Datum und Uhrzeit</b></div>${this._lkTg('showClock')}</div><div class="row"><div class="t"><b>Wetter</b></div>${this._lkTg('showWeather')}</div>`;
    else if (id === 'chips') c = `<div class="hint">Kleine Schnellinfos (Außentemperatur, Fahrzeiten, Pollen …). Der Block lässt sich frei platzieren und verschwindet, wenn keine Chips da sind. Chips für Lichter und Außentemperatur entfallen, wenn Kennzahl oder Kopfzeile sie schon zeigen.</div><div class="lkc"><button class="pill" data-act="chips"><ha-icon icon="mdi:tune"></ha-icon>Chips wählen</button><button class="pill" data-act="src"><ha-icon icon="mdi:link-variant"></ha-icon>Quellen</button></div>`;
    else if (id === 'alerts') c = `<div class="hint">Zeigt Lüftungshinweise und die aktuelle Meldung, nur wenn es etwas zu melden gibt. „Alles in Ordnung“ zeigt der Hausstatus.</div><div class="lkc"><button class="pill" data-act="alerts"><ha-icon icon="mdi:bell-ring-outline"></ha-icon>Meldungen</button></div>`;
    else if (id === 'kpis') {
      const rows = L.kpis.map((x, i) => { const src = ['heat', 'temp', 'hum', 'power', 'entity'].includes(x.k); const st = x.id && this._hass.states[x.id]; const sub = src ? (st ? (st.attributes.friendly_name || x.id) : (x.k === 'entity' ? 'Entität wählen' : 'Automatisch')) : '';
        return `<div class="row"><div class="t"><b>${esc(KPI_DEF[x.k][0])}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div><div class="lkb"><button data-act="kpimv" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Nach oben"><ha-icon icon="mdi:arrow-up"></ha-icon></button><button data-act="kpimv" data-i="${i}" data-d="1" ${i === L.kpis.length - 1 ? 'disabled' : ''} aria-label="Nach unten"><ha-icon icon="mdi:arrow-down"></ha-icon></button>${src ? `<button data-act="kpisrc" data-i="${i}">Quelle</button>` : ''}<button data-act="kpidel" data-i="${i}" aria-label="Entfernen"><ha-icon icon="mdi:close"></ha-icon></button></div></div><input class="lkin" data-i="${i}" placeholder="Eigener Name (optional)" value="${esc(x.title)}">`; }).join('');
      c = `${rows || '<div class="hint">Keine Kennzahlen. Unten lassen sich welche hinzufügen.</div>'}<h4>Hinzufügen</h4><div class="lkc">${Object.keys(KPI_DEF).map((k) => `<button class="pill" data-act="kpiadd" data-k="${k}">+ ${KPI_DEF[k][0]}</button>`).join('')}</div><div class="hint" style="margin-top:8px">Bei der Heizung zeigt „Automatisch“ den Durchschnitt der Soll-Temperaturen aller aktiven Thermostate. Mit „Quelle“ lässt sich stattdessen ein bestimmter Thermostat oder Sensor wählen. Mit „Eigene Kennzahl“ geht jede Entität.</div>`;
    } else if (id === 'rooms') {
      const areas = []; this._roomData().forEach((fl) => fl.areas.forEach((a) => areas.push(a)));
      c = `${this._lkStep('roomMax', 'Anzahl bei Automatik', 'Die ersten Räume nach Etage')}<div class="row"><div class="t"><b>Raumfoto</b><span>Bild aus dem Bereich in Home Assistant</span></div>${this._lkTg('roomImg')}</div><div class="row"><div class="t"><b>Banner auf der Raumseite</b><span>Wechselt mit Tageszeit, Licht im Raum und Saison</span></div>${this._lkTg('roomHero')}</div><div class="lkl">Eigene Auswahl und Reihenfolge</div><div class="lkc"><button class="pill ${L.rooms.length ? '' : 'sel'}" data-act="lkrooms0">Automatisch</button>${areas.map((a) => { const i = L.rooms.indexOf(a.id); return `<button class="pill ${i >= 0 ? 'sel' : ''}" data-act="lkroom" data-id="${esc(a.id)}">${i >= 0 ? `${i + 1} · ` : ''}${esc(a.name)}</button>`; }).join('')}</div>`;
    } else if (id === 'termine') {
      const cals = (this._byDomain().calendar || []);
      c = `${this._lkStep('evMax', 'Anzahl Termine', 'In der Kachel')}<div class="lkl">Kalender</div><div class="lkc"><button class="pill ${L.cals.length ? '' : 'sel'}" data-act="lkcals0">Automatisch</button>${cals.map((x) => `<button class="pill ${L.cals.includes(x.entity_id) ? 'sel' : ''}" data-act="lkcal" data-id="${esc(x.entity_id)}">${esc(x.attributes.friendly_name || x.entity_id)}</button>`).join('')}</div>`;
    } else if (id === 'status') c = `<div class="lkl">Darstellung</div>${this._lkSeg('statusStyle', [['bar', 'Eine Zeile'], ['rings', 'Kugel mit Bahnen'], ['orb', 'Kugel schlicht'], ['text', 'Text']], L.statusStyle)}<div class="hint">Die Kugel färbt sich nach der Innentemperatur (blau kühl, warm, rot heiß) und pulsiert schneller bei hohem Stromverbrauch. Bei Meldungen wird sie gelb, bei kritischen rot. Antippen öffnet die Meldungen.</div>${this._lkInp('statusOk', 'Text, wenn alles passt', 'Alles in Ordnung')}${this._lkInp('statusSub', 'Zusatzzeile', 'leer = Anwesenheit')}`;
    else if (id === 'greeting') c = `${this._lkInp('greet', 'Text (mit {name} und {gruss})', 'Schön, dass du da bist!')}${this._lkInp('greetImg', 'Hintergrundbild (Adresse, z. B. /local/bild.jpg)', 'https://…')}`;
    else if (id === 'reg') {
      const all = this._allReg().filter((x) => !x.def.fixed); const cnt = {}; all.forEach((x) => { cnt[x.def.id] = (cnt[x.def.id] || 0) + 1; }); const seen = {};
      const row = (name, sub, idc, size, hd, moveable) => `<div class="row"><div class="t"><b>${esc(name)}</b><span>${esc(sub)}${hd ? ' · ausgeblendet' : ''}</span></div><div class="lkb">${moveable ? `<button data-act="placeopen" data-id="${esc(idc)}">Ort</button>` : ''}<button data-act="size" data-id="${esc(idc)}" data-d="${size}" aria-label="Größe"><ha-icon icon="${SIZE_ICON[size]}"></ha-icon></button><button class="${hd ? '' : 'sel'}" data-act="hidee" data-id="${esc(idc)}">${hd ? 'Aus' : 'An'}</button></div></div>`;
      const rows = all.map((x) => { seen[x.def.id] = (seen[x.def.id] || 0) + 1; const nm = cnt[x.def.id] > 1 ? `${x.def.label} ${seen[x.def.id]}` : x.def.label; const pl = x.pl === 'home' ? 'Zuhause' : x.pl === 'more' ? 'Mehr' : String(x.pl).startsWith('area:') ? this._aname(String(x.pl).slice(5)) : x.pl; return row(nm, pl, x.id, x.size, s.hidden.includes(x.id), true); }).join('');
      c = `<div class="hint">Alle Karten mit ihrem Ort. „Ort“ legt eine Karte auf Zuhause, Mehr oder in einen Raum. Hier erscheinen nur Karten, die auf Zuhause liegen. Größe und Ein/Aus gelten für jede Karte einzeln, die Reihenfolge ändert sich im Bearbeiten-Modus per Ziehen.</div>${rows}`;
    } else if (id === 'cams') c = `<div class="hint">Kameras auf der Startseite. Welche, legst du hier fest.</div><div class="lkc"><button class="pill" data-act="hc"><ha-icon icon="mdi:cctv"></ha-icon>Kameras wählen</button></div>`;
    return `<div class="lkc" style="margin-bottom:6px"><button class="pill" data-act="look"><ha-icon icon="mdi:chevron-left"></ha-icon>Design</button></div><h2>${esc(d[1])}</h2>${c}<div class="row" style="border:0;margin-top:10px"><span></span><button class="sel" data-act="close">Fertig</button></div>`;
  }
  _fillList() {
    this._fillList0(); this._a11y();
  }

  _fillList0() {
    const el = this.shadowRoot.querySelector('.list'); if (!el) return;
    if (this._sheet === 'vispick') {
      const q = norm(this._q); const k = this._vk || {}; const person = k.kind === 'rule' && ((this._visCfg(this._vid) || {}).rules || [])[k.i] && ((this._visCfg(this._vid) || {}).rules[k.i].t === 'person');
      const res = Object.values(this._hass.states).filter((st) => (!person || dom(st.entity_id) === 'person') && (!q || norm(`${st.entity_id} ${st.attributes.friendly_name || ''}`).includes(q))).sort((a, b) => String(a.attributes.friendly_name || a.entity_id).localeCompare(String(b.attributes.friendly_name || b.entity_id), 'de')).slice(0, 60);
      const none = k.kind === 'qhl' ? '<div class="row" data-act="vispset" data-id=""><ha-icon icon="mdi:close-circle-outline"></ha-icon><div class="t"><b>Keine Hervorhebung</b><span>Zurück zum Standard</span></div></div>' : (person ? '<div class="row" data-act="vispset" data-id=""><ha-icon icon="mdi:account-multiple-outline"></ha-icon><div class="t"><b>Irgendeine Person</b><span>Alle Personen</span></div></div>' : '');
      el.innerHTML = none + res.map((st) => `<div class="row" data-act="vispset" data-id="${esc(st.entity_id)}"><ha-icon icon="${this._icon(st)}"></ha-icon><div class="t"><b>${esc(st.attributes.friendly_name || st.entity_id)}</b><span>${esc(st.entity_id)} · ${esc(this._state(st))}</span></div></div>`).join('');
      return;
    }
    if (this._sheet === 'lkpick') {
      const x = this._set.look.kpis[this._lkp && this._lkp.i]; if (!x) { el.innerHTML = ''; return; }
      const q = norm(this._q); const h = this._hass; const k = x.k;
      const ok = (st) => { const d = dom(st.entity_id); const dc = st.attributes.device_class;
        if (k === 'heat') return d === 'climate'; if (k === 'temp') return d === 'sensor' && dc === 'temperature'; if (k === 'hum') return d === 'sensor' && dc === 'humidity'; if (k === 'power') return d === 'sensor' && (dc === 'power' || dc === 'energy');
        return ['sensor', 'binary_sensor', 'climate', 'light', 'switch', 'weather', 'person', 'input_number', 'number', 'cover', 'lock', 'alarm_control_panel', 'input_boolean'].includes(d); };
      const res = Object.values(h.states).filter((st) => ok(st) && (!q || norm(`${st.entity_id} ${st.attributes.friendly_name || ''}`).includes(q))).sort((a, b) => String(a.attributes.friendly_name || a.entity_id).localeCompare(String(b.attributes.friendly_name || b.entity_id), 'de')).slice(0, 60);
      const auto = k === 'entity' ? '' : `<div class="row" data-act="lkset" data-id=""><ha-icon icon="mdi:auto-fix"></ha-icon><div class="t"><b>Automatisch</b><span>Werte aller passenden Geräte</span></div></div>`;
      el.innerHTML = auto + res.map((st) => `<div class="row" data-act="lkset" data-id="${esc(st.entity_id)}"><ha-icon icon="${this._icon(st)}"></ha-icon><div class="t"><b>${esc(st.attributes.friendly_name || st.entity_id)}</b><span>${esc(st.entity_id)} · ${esc(this._state(st))}</span></div></div>`).join('');
      return;
    }
    if (this._sheet === 'srcpick') {
      const q = norm(this._q); const k = this._sk;
      el.innerHTML = this._cands(k, true).filter((x) => !q || norm(`${x.id} ${x.name}`).includes(q)).slice(0, 60).map((x) => `<div class="row" data-act="srcset" data-k="${k}" data-id="${x.id}"><ha-icon icon="mdi:link-variant"></ha-icon><div class="t"><b>${esc(x.name)}</b><span>${esc(x.id)}${x.ok ? ' · passt' : ''}</span></div></div>`).join('') || '<div class="empty">Nichts gefunden.</div>';
      return;
    }
    if (this._sheet === 'dvmain') {
      const tp = DEVTPL[this._dvT]; const q = norm(this._q); if (!tp) return;
      el.innerHTML = this._dvMains(tp).filter((x) => !q || norm(`${x.id} ${x.name}`).includes(q)).slice(0, 60).map((x) => `<div class="row" data-act="dvnew" data-id="${esc(x.id)}"><ha-icon icon="${tp.icon}"></ha-icon><div class="t"><b>${esc(x.name)}</b><span>${esc(x.id)}</span></div></div>`).join('') || '<div class="empty">Keine passende Entität gefunden.</div>';
      return;
    }
    if (this._sheet === 'dvpick') {
      const iv = this._set.devices.find((x) => x.id === this._dvId); const tp = iv && DEVTPL[iv.type]; const k = this._dvK; if (!tp || !tp.fields[k]) return;
      const q = norm(this._q); const sp = tp.fields[k]; const P = this._dvPool(iv); const near = new Set(P.A.concat(P.B));
      const l = Object.values(this._hass.states).filter((x) => [].concat(sp.dom).includes(dom(x.entity_id)) && (!q || norm(`${x.entity_id} ${x.attributes.friendly_name || ''}`).includes(q)));
      l.sort((a, b) => (near.has(b.entity_id) ? 1 : 0) - (near.has(a.entity_id) ? 1 : 0));
      el.innerHTML = l.slice(0, 60).map((x) => `<div class="row" data-act="dvset" data-k="${k}" data-id="${esc(x.entity_id)}"><ha-icon icon="mdi:link-variant"></ha-icon><div class="t"><b>${esc(x.attributes.friendly_name || x.entity_id)}</b><span>${esc(x.entity_id)}${near.has(x.entity_id) ? ' · am selben Gerät' : ''}</span></div></div>`).join('') || '<div class="empty">Nichts gefunden.</div>';
      return;
    }
    if (this._sheet === 'dbpick') {
      const sel = this._set.door[this._dbk] || [];
      el.innerHTML = this._doorCands(this._dbk, norm(this._q)).map((x) => `<div class="row" data-act="dbtog" data-id="${esc(x.id)}"><ha-icon icon="${this._dbk === 'bell' ? 'mdi:bell-ring' : 'mdi:motion-sensor'}"></ha-icon><div class="t"><b>${esc(x.name)}</b><span>${esc(x.id)}</span></div><ha-icon icon="${sel.includes(x.id) ? 'mdi:check-circle' : 'mdi:circle-outline'}"></ha-icon></div>`).join('') || '<div class="empty">Nichts gefunden. Suche nach einem Namen.</div>';
      return;
    }
    if (this._sheet === 'quick') {
      const q = norm(this._q); const sel = this._set.quick;
      const all = [{ id: '__alloff', name: 'Alle Lichter ausschalten', ic: 'mdi:lightbulb-group-off', sub: 'Eingebaute Aktion' }]
        .concat(Object.values(this._hass.states).filter((s) => ['scene', 'script', 'button', 'input_button'].includes(dom(s.entity_id))).map((s) => ({ id: s.entity_id, name: s.attributes.friendly_name || s.entity_id, ic: this._icon(s), sub: s.entity_id })))
        .filter((x) => !q || norm(`${x.id} ${x.name}`).includes(q)).slice(0, 80);
      el.innerHTML = all.map((x) => `<div class="row" data-act="qtog" data-id="${esc(x.id)}"><ha-icon icon="${x.ic}"></ha-icon><div class="t"><b>${esc(x.name)}</b><span>${esc(x.sub)}</span></div><ha-icon icon="${sel.includes(x.id) ? 'mdi:check-circle' : 'mdi:circle-outline'}"></ha-icon></div>`).join('') || '<div class="empty">Nichts gefunden.</div>';
      return;
    }
    const q = this._q.toLowerCase(); const f = FLT[this._flt];
    const pinned = this._set.pinned.map((p) => p.entity);
    const res = Object.values(this._hass.states).filter((s) => {
      const d = dom(s.entity_id); if (f ? !f.includes(d) : !ROOM_DOMAINS.concat(['script', 'input_boolean']).includes(d)) return false;
      const r = this._hass.entities && this._hass.entities[s.entity_id]; if (r && (isHid(r) || r.entity_category)) return false;
      return !q || s.entity_id.toLowerCase().includes(q) || (s.attributes.friendly_name || '').toLowerCase().includes(q);
    }).slice(0, 40);
    el.innerHTML = res.map((s) => `<div class="row" data-act="pick" data-id="${s.entity_id}"><ha-icon icon="${this._icon(s)}"></ha-icon><div class="t"><b>${esc(s.attributes.friendly_name || s.entity_id)}</b><span>${esc(s.entity_id)}${pinned.includes(s.entity_id) ? ' · angepinnt' : ''}</span></div></div>`).join('') || '<div class="empty">Nichts gefunden.</div>';
  }

  /* ---------- Gerätekarten: Vorlagen mit automatischer Zuordnung ---------- */
  _placeNew(id) { if (this._view === 'home' && this._set.look.layout === 'tiles') this._lkAddCard(id); else if (this._view === 'more') this._set.place[id] = 'more'; else if (this._view === 'rooms' && this._area) this._set.place[id] = `area:${this._area}`; }
  _dvAll() { return this._set.devices.filter((x) => DEVTPL[x.type]); }
  /* Vorschau für die Karten-Galerie: rendert die Karte mit der ersten passenden Entität (nur Ansicht, nicht bedienbar) */
  _dvPreview(tp) {
    try {
      const main = tp.solo && this._hass.states[tp.solo] ? tp.solo : (this._dvMains(tp)[0] || {}).id;
      const st = main && this._hass.states[main]; if (!st) return '<div class="gpv none">Keine passende Entität gefunden</div>';
      const iv = { id: `pv_${tp.type}`, type: tp.type, main, map: {}, title: '' };
      const html = tp.render(this, iv, this._dvMap(iv), st);
      return html ? `<div class="gpv" aria-hidden="true"><div class="gps">${html}</div></div>` : '';
    } catch (_) { return ''; }
  }
  _dvMains(tp) {
    const sp = tp.main; const reg0 = this._hass.entities || {}; const pls = [].concat(sp.platform || []);
    const usePl = pls.length && Object.values(reg0).some((r) => r && pls.includes(r.platform));
    const out = Object.values(this._hass.states).filter((x) => {
      const id = x.entity_id; const a = x.attributes;
      if (![].concat(sp.dom).includes(dom(id))) return false;
      if (usePl && !(reg0[id] && pls.includes(reg0[id].platform))) return false;
      if (sp.dc && a.device_class !== sp.dc) return false;
      if (sp.attr && a[sp.attr] === undefined) return false;
      if (sp.unit && !sp.unit.includes(a.unit_of_measurement)) return false;
      if (sp.re && !usePl && !sp.re.test(id)) return false;
      const r = this._hass.entities && this._hass.entities[id]; return !isHid(r);
    }).map((x) => ({ id: x.entity_id, name: x.attributes.friendly_name || x.entity_id, hit: sp.prefer ? sp.prefer.test(norm(`${x.entity_id} ${x.attributes.friendly_name || ''}`)) : false }));
    out.sort((a, b) => (b.hit ? 1 : 0) - (a.hit ? 1 : 0));
    /* Wird die Karte in einem Raum angelegt, stehen die Entitäten dieses Raums oben (stabile Sortierung) */
    const ar = this._view === 'rooms' && this._area;
    if (ar) out.sort((a, b) => (this._areaOf(b.id) === ar ? 1 : 0) - (this._areaOf(a.id) === ar ? 1 : 0));
    return out;
  }
  _dvPool(iv) {
    const h = this._hass; const reg = h.entities || {}; const ids = Object.keys(h.states);
    const k = `${iv.main}|${ids.length}`; const cache = this._dvP || (this._dvP = {});
    if (cache[iv.id] && cache[iv.id].k === k) return cache[iv.id];
    const r = reg[iv.main]; const dv = r && r.device_id; const stem = iv.main.split('.')[1];
    const P = { k, A: [], B: [], C: [] };
    for (const id of ids) {
      if (id === iv.main) continue;
      const e = reg[id]; if (isHid(e)) continue;
      if (dv && e && e.device_id === dv) P.A.push(id);
      else if (id.split('.')[1].startsWith(`${stem}_`)) P.B.push(id);
      else P.C.push(id);
    }
    return (cache[iv.id] = P);
  }
  _dvMatch(id, sp) {
    const st = this._hass.states[id]; if (!st) return false;
    if (sp.dom && ![].concat(sp.dom).includes(dom(id))) return false;
    const a = st.attributes;
    if (sp.dc && a.device_class !== sp.dc) return false;
    if (sp.unit && !sp.unit.includes(a.unit_of_measurement)) return false;
    const t = norm(`${id} ${a.friendly_name || ''}`);
    if (sp.re && !sp.re.test(t)) return false;
    if (sp.not && sp.not.test(t)) return false;
    return true;
  }
  _dvFind(iv, sp) {
    const P = this._dvPool(iv); let first = null;
    for (const g of ['A', 'B', 'C']) {
      for (const id of P[g]) {
        if (g === 'C' && !(sp.wide && sp.wide.test(norm(id)))) continue;
        if (!this._dvMatch(id, sp)) continue;
        if (!['unavailable', 'unknown'].includes(this._hass.states[id].state)) return id;
        if (!first) first = id;
      }
      if (first) return first;
    }
    return null;
  }
  _dvMap(iv) {
    const tp = DEVTPL[iv.type]; const P = this._dvPool(iv); const ck = `${P.k}|${JSON.stringify(iv.map)}|${JSON.stringify((this._set || {}).sources)}`;
    const cache = this._dvR || (this._dvR = {});
    if (cache[iv.id] && cache[iv.id].k === ck) return cache[iv.id].v;
    const v = {};
    for (const k in tp.fields) { const m = iv.map[k]; const fs = tp.fields[k]; v[k] = m === '-' ? null : m || (fs.slot ? this._slot(fs.slot) : fs.sib ? this._dvSib(iv, fs) : this._dvFind(iv, fs)); }
    cache[iv.id] = { k: ck, v };
    return v;
  }
  /* Feld über die Haupt-Entität ableiten (fs.sib liefert die ID oder null), z. B. bei Integrationen ohne gemeinsames Gerät pro Raum */
  _dvSib(iv, fs) { let id = null; try { id = fs.sib(iv.main, this._hass.states[iv.main], this._hass.states, this); } catch (_) { /* ignore */ } return id && this._hass.states[id] ? id : null; }
  _dvS(id) { const st = id && this._hass.states[id]; return st && !['unavailable', 'unknown', ''].includes(st.state) ? st : null; }
  _dvVal(st, d) {
    const v = parseFloat(st.state); const u = st.attributes.unit_of_measurement || '';
    return isNaN(v) ? esc(this._state(st)) : `${this._de(v, d === undefined ? (Math.abs(v) < 10 ? 1 : 0) : d)}${u ? ` ${esc(u)}` : ''}`;
  }
  _dvPow(st) { const v = parseFloat(st && st.state); if (isNaN(v)) return null; return st.attributes.unit_of_measurement === 'kW' ? v * 1000 : v; }
  /* ---------- Abfallkalender: Termine aus einer calendar-Entität (z. B. Waste Collection Schedule), 30 Minuten im Speicher ---------- */
  _wcGet(id) {
    const cache = this._wcc || (this._wcc = {}); const now = Date.now(); const dk = new Date().toDateString();
    let n = cache[id];
    if (n && (n.busy || (n.dk === dk && now - n.at < 1800000))) return n;
    if (!n) n = cache[id] = { at: 0, ev: null, busy: false, dk, h: '' };
    const h = this._hass; if (!h || typeof h.callWS !== 'function') return n;
    n.busy = true; n.dk = dk;
    const a = WC.day(new Date()); const b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 75);
    const tries = [
      () => h.callWS({ type: 'call_service', domain: 'calendar', service: 'get_events', service_data: { start_date_time: a.toISOString(), end_date_time: b.toISOString() }, target: { entity_id: id }, return_response: true }),
      () => h.callApi('GET', `calendars/${id}?start=${encodeURIComponent(a.toISOString())}&end=${encodeURIComponent(b.toISOString())}`),
    ];
    (async () => {
      let ev = null;
      for (const t of tries) { try { ev = WC.norm(await t(), id); if (ev) break; } catch (_) { /* nächster Versuch */ } }
      const hh = JSON.stringify(ev || []);
      const changed = hh !== n.h; n.h = hh; n.busy = false;
      if (ev) { n.ev = ev; n.at = Date.now(); } else n.at = Date.now() - 1740000; /* nach einer Minute erneut versuchen */
      if (changed) this._wcDone();
    })();
    return n;
  }
  _wcDone() {
    clearTimeout(this._wcr);
    this._wcr = setTimeout(() => {
      if (this._edit || this._dg || this._drag || this._sheet || this._plFocus() || typeof this._render !== 'function') return;
      this._sig = ''; this._render();
    }, 250);
  }

  /* ---------- Pool: Smart Pool Assistant + LayzSpa ---------- */
  _P() { return this._pl || (this._pl = { open: {}, wx: {}, wxBusy: {}, eta: {}, etaBusy: {}, fetching: false, fetchErr: null, opt: {}, optAt: 0 }); }
  _plCfg() { return (this._cfg && this._cfg.pool) || {}; }
  /* Mealie Grocy Bridge: Klicks der drei Gerätekarten. true = neu zeichnen */
  _mgClick(t, act) {
    const S = mgS(this); const iv = this._set.devices.find((x) => x.id === t.dataset.id); if (!iv) return false;
    const rid = t.dataset.r || ''; const key = `${iv.id}|${rid || `i${t.dataset.n}`}`;
    const say = (m) => { S.msg[iv.id] = { k: key, ...m }; clearTimeout(this._mgm); this._mgm = setTimeout(() => { if (S.msg[iv.id] && S.msg[iv.id].k === key) { delete S.msg[iv.id]; if (!this._edit) { this._sig = ''; this._render(); } } }, 6000); this._sig = ''; this._render(); };
    switch (act) {
      case 'mg-type': S.sched[key] = { ...(S.sched[key] || {}), type: t.dataset.t }; return true;
      case 'mg-page': S.page[iv.id] = Math.max(0, (S.page[iv.id] || 0) + Number(t.dataset.d)); return true;
      case 'mg-loc': { const k = `${iv.id}|${t.dataset.k}`; S.open[k] = !S.open[k]; return true; }
      case 'mg-cat': { const k = `${iv.id}|c:${t.dataset.k}`; S.open[k] = !S.open[k]; return true; }
      case 'mg-plan': case 'mg-cart': {
        const pk = `mgd|${key}`; let date = ''; this.shadowRoot.querySelectorAll('[data-pk]').forEach((i) => { if (i.dataset.pk === pk) date = i.value; });
        const plan = act === 'mg-plan'; const data = rid ? { recipe_id: rid } : { recipe_index: Number(t.dataset.n) };
        if (plan) { if (date) data.selected_date = date; data.entry_type = (S.sched[key] && S.sched[key].type) || 'dinner'; }
        Promise.resolve(this._hass.callService('mealie_grocy_bridge', plan ? 'set_to_next_free_day' : 'add_missing_ingredients', data))
          .then(() => say({ t: plan ? 'Zum Speiseplan hinzugefügt' : 'Auf die Einkaufsliste gesetzt' }), () => say({ t: 'Das hat nicht geklappt, Details im HA-Protokoll', bad: true }));
        return false;
      }
      default: return false;
    }
  }
  _plFocus() { const r = this.shadowRoot; const a = r && r.activeElement; return !!(a && a.dataset && a.dataset.pk); }
  _plRefresh() {
    if (this._edit || this._dg || this._sheet || this._plFocus()) return;
    clearTimeout(this._plr); this._plr = setTimeout(() => { this._sig = ''; this._render(); }, 250);
  }
  _plSig() {
    const h = this._hass;
    return ['pool_rec', 'pool_winter', 'pool_fetch', 'pool_pump', 'pool_heat', 'pool_temp', 'lz_conn', 'lz_ip', 'lz_rssi', 'lz_bubbles', 'lz_temp', 'lz_target', 'lz_ctl', 'lz_error']
      .map((k) => { const id = this._slot(k); const s = id && h.states[id]; return s ? `${id}${s.state}${s.last_updated || ''}` : ''; }).join(',');
  }
  _plOpt(k, v) { const P = this._P(); return P.opt[k] !== undefined && Date.now() - P.optAt < 8000 ? P.opt[k] : v; }
  _plNum(v) { return v === null || v === undefined || v === '' || typeof v === 'boolean' ? NaN : Number(v); }
  _plKnown(v) { return v !== undefined && v !== null && v !== '' && v !== 'unknown' && v !== 'unavailable'; }
  _plN(v, d = 2, sign) {
    const n = this._plNum(v); if (!Number.isFinite(n)) return '--';
    return n.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d, signDisplay: sign ? 'exceptZero' : 'auto' });
  }
  _plDose(v, unit) {
    const n = this._plNum(v); if (!Number.isFinite(n)) return `-- ${unit}`;
    return `${n.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 1 })} ${unit}`;
  }
  _plTime(raw) {
    if (!raw) return '--'; const d = new Date(raw); if (Number.isNaN(d.getTime())) return '--';
    return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  }
  _plSpoons(value, unit) {
    let rest = Math.round(this._plNum(value) * 2); if (!Number.isFinite(rest) || rest <= 0) return '';
    const parts = [];
    for (const sp of [15, 7.5, 5, 2.5, 1]) { const st = Math.round(sp * 2); while (rest >= st) { parts.push(this._plDose(sp, unit)); rest -= st; } }
    return rest !== 0 || !parts.length ? '' : parts.join(' + ');
  }
  _plRange(a, lo, hi, leg) {
    let l = this._plNum(a[lo]); let u = this._plNum(a[hi]); const g = this._plNum(a[leg]);
    if (!Number.isFinite(l)) l = g; if (!Number.isFinite(u)) u = g;
    if (!Number.isFinite(l) || !Number.isFinite(u)) return null;
    return l <= u ? { low: l, high: u } : { low: u, high: l };
  }
  _plRangeTxt(r, suf = '') {
    if (!r) return '--'; const f = (v) => v.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    return r.low === r.high ? `${f(r.low)}${suf}` : `${f(r.low)}-${f(r.high)}${suf}`;
  }
  _plCls(value, r, tol) {
    const n = this._plNum(value); if (!Number.isFinite(n) || !r) return '';
    if (n >= r.low && n <= r.high) return 'ok';
    return (n < r.low ? r.low - n : n - r.high) <= tol ? 'wn' : 'bd';
  }
  _plCya(value, type) {
    const n = this._plNum(value); const inorg = type === 'inorganic'; const T = '30-50 ppm';
    if (!Number.isFinite(n)) return { label: '--', target: T, cls: '', action: inorg ? 'Noch kein CYA-Messwert vorhanden. Bei anorganischem Chlor nur separat relevant.' : 'Noch kein CYA-Messwert vorhanden.' };
    if (n < 20) return { label: 'Zu niedrig', target: T, cls: 'wn', action: inorg ? 'Bei Bedarf separat Stabilisator dosieren, sonst bleibt Chlor unstabilisiert.' : 'Chlor wird zu schnell abgebaut, Cyanursäure erhöhen.' };
    if (n < 30) return { label: 'Leicht niedrig', target: T, cls: 'wn', action: 'Noch leicht erhöhen, damit der Zielbereich stabil erreicht wird.' };
    if (n <= 50) return { label: 'Optimal', target: T, cls: 'ok', action: inorg ? 'Guter Stabilisatorbereich. Mit anorganischem Chlor nicht unnötig weiter erhöhen.' : 'Perfekter Bereich, regelmäßig kontrollieren.' };
    if (n <= 80) return { label: 'Erhöht', target: T, cls: 'wn', action: inorg ? 'Erhöht. Kein zusätzlicher Stabilisator nötig, Wasserwechsel einplanen.' : 'Noch akzeptabel, organisches Chlor sparsam nutzen und Wasserwechsel einplanen.' };
    if (n <= 100) return { label: 'Zu hoch', target: T, cls: 'bd', action: inorg ? 'Teilwasserwechsel durchführen.' : 'Teilwasserwechsel durchführen und organisches Chlor vermeiden.' };
    return { label: 'Kritisch', target: T, cls: 'bd', action: inorg ? 'Sehr hoher Wert. Großer Wasserwechsel erforderlich.' : 'Sehr hoher Wert. Wasserwechsel erforderlich und organisches Chlor sofort stoppen.' };
  }
  _plBath(a) {
    const issues = []; const warns = []; const n = (v) => this._plNum(v);
    const chlor = n(a.chlor_ist); const ph = n(a.ph_ist); const temp = n(a.temp_ist); const uv = n(a.weather_uv_today);
    const rp = n(a.weather_rain_probability_today); const ra = n(a.weather_rain_amount_today); const wind = n(a.weather_wind_speed_today); const cond = a.weather_condition_today;
    const cr = this._plRange(a, 'chlor_min', 'chlor_max', 'chlor_target'); const pr = this._plRange(a, 'ph_min', 'ph_max', 'ph_target');
    if (a.awaiting_retest || a.awaiting_retest_chlor || a.awaiting_retest_ph) issues.push('Nachmessung abwarten');
    if (a.data_source === 'Speicher' || !Number.isFinite(chlor) || !Number.isFinite(ph)) issues.push('aktuelle Chlor-/pH-Messung fehlt');
    if (Number.isFinite(chlor) && cr) {
      const lo = cr.low - chlor; const hi = chlor - cr.high;
      if (chlor <= 0.3) issues.push('Chlor sehr niedrig');
      else if (a.is_shock === true) issues.push('Chlor im Schockchlorungsbereich');
      else if (chlor > 5 || hi > 0.9) issues.push('Chlor zu hoch');
      else if (lo > 0.3) warns.push('Chlor niedrig');
      else if (hi > 0.3) warns.push('Chlor erhöht');
    }
    if (Number.isFinite(ph) && pr) {
      const d = ph < pr.low ? pr.low - ph : ph > pr.high ? ph - pr.high : 0;
      if (ph < 6.8 || ph > 7.8 || d > 0.4) issues.push('pH deutlich außerhalb'); else if (d > 0.15) warns.push('pH nicht ideal');
    }
    if (Number.isFinite(temp)) { if (temp >= 41) issues.push('Temperatur sehr hoch'); else if (temp > 36) warns.push('warmes Wasser'); }
    if (['lightning', 'lightning-rainy', 'lightning_rainy', 'exceptional'].includes(cond)) issues.push('Wetter unsicher'); else if (['pouring', 'rainy'].includes(cond)) warns.push('Regen erwartet');
    if (Number.isFinite(wind)) { if (wind >= 50) issues.push('starker Wind'); else if (wind >= 30) warns.push('windig'); }
    if (Number.isFinite(rp) && rp >= 60) warns.push('Regenrisiko');
    if (Number.isFinite(ra) && ra >= 5) warns.push('Regenmenge');
    if (Number.isFinite(uv) && uv >= 8 && !this._plOpt('covered', a.pool_covered)) warns.push('hohe UV-Belastung');
    if (issues.length) return { cls: 'bd', title: 'Nicht empfohlen', detail: issues.slice(0, 2).join(', ') };
    if (warns.length) return { cls: 'wn', title: 'Baden möglich', detail: warns.slice(0, 2).join(', ') };
    return { cls: 'ok', title: 'Viel Spaß beim Baden', detail: 'Werte im grünen Bereich' };
  }
  _plStatus(rec) {
    let t = rec.state || '✅ Alle Werte im Zielbereich'; let cls = 'ok';
    if (t === 'unavailable' || t === 'unknown') t = '⚠️ Warte auf Daten...';
    if (t.includes('⏳')) cls = 'bl';
    else if (t.includes('⚠️') || t.includes('hoch') || t.includes('niedrig')) cls = t.includes('hoch') || t.includes('Schock') ? 'bd' : 'wn';
    return { t, cls };
  }
  _plRetest(a) {
    if (!a || a.awaiting_retest !== true) return '';
    const l = [];
    if (a.awaiting_retest_chlor === true) { const s = this._plTime(a.chlor_retest_window_start); const e = this._plTime(a.chlor_retest_window_end); if (s !== '--' && e !== '--') l.push(`Chlor: ${s} - ${e} Uhr`); }
    if (a.awaiting_retest_ph === true && a.awaiting_retest_since) { const f = this._plTime(a.awaiting_retest_since); if (f !== '--') l.push(`pH: ab ${f} Uhr`); }
    return l.join(' | ');
  }
  _plPlan(a) {
    const P = this._P(); const opt = P.opt.bath !== undefined && Date.now() - P.optAt < 8000;
    const hrs = this._plNum(opt ? P.opt.bath : a.bath_plan_hours); const on = Number.isFinite(hrs) && hrs > 0 && (opt || a.bath_plan_active === true);
    return { on, hrs };
  }
  _plHrs(v, d = 1) { return Number(v).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: d }); }
  _plDur(hv) {
    if (!Number.isFinite(hv) || hv < 0) return 'Nicht genügend Daten'; if (hv <= 0.2) return 'jetzt';
    return hmMin(Math.max(1, Math.round(hv * 60)));
  }
  _plStars(v) {
    if (!this._plKnown(v)) return 'Noch keine Bewertung';
    if (typeof v === 'string' && /^[*-]{5}$/.test(v)) return v.replaceAll('*', '★').replaceAll('-', '☆');
    const q = this._plNum(v); if (!Number.isFinite(q) || q <= 0) return 'Noch keine Bewertung';
    const r = Math.max(0, Math.min(5, Math.round(q))); return '★'.repeat(r) + '☆'.repeat(5 - r);
  }
  _plLN(v, suf = '', d = 2, sign) { return this._plKnown(v) && Number.isFinite(this._plNum(v)) ? `${this._plN(v, d, sign)}${suf}` : 'Nicht genügend Daten'; }
  _plLStatus(s) { return { learning: 'Lernphase', stable: 'Stabil', variable: 'Schwankend', unstable: 'Instabil' }[s] || 'Nicht genügend Daten'; }
  _plSamples(v) { const n = this._plNum(v); return Number.isFinite(n) && n > 0 ? n : 0; }
  _plSum(kind, d) { const n = this._plSamples(d.samples); return n < 3 ? `${kind}: Lernphase ${n}/3` : `${kind}: ${this._plLStatus(d.status)} ${this._plStars(d.quality)}`; }

  /* --- Bereiche --- */
  _plSec(k, icon, title, sum, body, badge) {
    const o = !!this._P().open[k];
    return `<div class="pool-sec"><div class="pool-sh" data-act="pl-open" data-k="${k}"><ha-icon icon="${icon}"></ha-icon><b>${esc(title)}</b><span class="pool-ss">${sum || ''}</span>${badge || ''}<ha-icon class="pool-ch" icon="${o ? 'mdi:chevron-up' : 'mdi:chevron-down'}"></ha-icon></div>${o ? `<div class="pool-sb">${typeof body === 'function' ? body() : body}</div>` : ''}</div>`;
  }
  _plStab(a) {
    const ca = a.chlor_stability_attributes || {}; const da = a.chlor_dose_factor_attributes || {}; const fa = a.chlor_forecast_attributes || {}; const pa = a.ph_stability_attributes || {};
    const cs = this._plSamples(ca.samples); const ds = this._plSamples(da.samples); const ps = this._plSamples(pa.samples);
    const cq = ca.context_prediction_quality ?? ca.prediction_quality ?? a.chlor_prediction_quality; const pq = pa.prediction_quality ?? a.ph_prediction_quality;
    const cst = a.chlor_stability || 'learning'; const pst = a.ph_stability || 'learning'; const trend = pa.trend || a.ph_trend;
    const conf = { high: 'hoch', medium: 'mittel', low: 'niedrig', learning: 'Lernphase', unknown: 'unbekannt' };
    const basis = { similar_intervals: 'ähnliche Intervalle', '14d_average': '14-Tage-Mittel', learning: 'Lernphase', no_measurement: 'keine Messung', insufficient: 'zu wenig Daten' };
    const trendL = { learning: 'Lernphase', stable: 'stabil', rising: 'steigt', falling: 'fällt' }[trend] || 'Nicht genügend Daten';
    const kv = (l, v) => `<div class="pool-kv"><span>${l}</span><b>${esc(v)}</b></div>`;
    const sum = `${this._plSum('Chlor', { samples: cs, status: cst, quality: cq })} · ${this._plSum('pH', { samples: ps, status: pst, quality: pq })}`;
    return this._plSec('stab', 'mdi:chart-bell-curve', 'Stabilität', esc(sum), () => `<div class="pool-2c">
      <div class="pool-card2"><h5><span>Chlor</span><span>${this._plStars(cq)}</span></h5><div class="pool-sp">${cs < 3 ? `Lernphase: ${cs} von 3 Intervallen` : this._plLStatus(cst)}</div>
        ${kv('Ø 14 Tage', this._plLN(ca.average_daily_loss ?? a.chlor_consumption_14d, ' mg/l/d'))}${kv('24h', this._plLN(a.chlor_consumption_24h, ' mg/l/d'))}${kv('7 Tage', this._plLN(a.chlor_consumption_7d, ' mg/l/d'))}
        ${kv('Min / Max', `${this._plLN(ca.min_daily_loss, ' mg/l/d')} / ${this._plLN(ca.max_daily_loss, ' mg/l/d')}`)}${kv('Persönlicher Faktor', this._plLN(ca.personal_chlor_factor ?? a.personal_chlor_factor))}
        ${kv('Dosierfaktor', this._plLN(a.personal_chlor_dose_factor))}${kv('Effektiver Wirkstoff', this._plLN(a.effective_chlor_content, '', 3))}${kv('Dosierqualität', `${this._plStars(a.chlor_dose_prediction_quality)} · ${ds} Samples`)}
        ${kv('Prognose', a.chlor_forecast_message || 'Keine Prognose verfügbar')}${kv('Bis Minimum', this._plDur(this._plNum(a.chlor_hours_to_min)))}${kv('Bis 0,6 mg/l', this._plDur(this._plNum(a.chlor_hours_to_critical_low)))}
        ${kv('Konfidenz', conf[a.chlor_forecast_confidence] || 'unbekannt')}${kv('Basis', basis[a.chlor_forecast_basis] || fa.basis || 'unbekannt')}</div>
      <div class="pool-card2"><h5><span>pH</span><span>${this._plStars(pq)}</span></h5><div class="pool-sp">${ps < 3 ? `Lernphase: ${ps} von 3 Intervallen` : this._plLStatus(pst)}</div>
        ${kv('Ø 14 Tage', this._plLN(pa.average_daily_drift ?? a.ph_drift_14d, ' pH/d', 3, true))}${kv('24h', this._plLN(a.ph_drift_24h, ' pH/d', 3, true))}${kv('7 Tage', this._plLN(a.ph_drift_7d, ' pH/d', 3, true))}
        ${kv('Min / Max', `${this._plLN(pa.min_daily_drift, ' pH/d', 3, true)} / ${this._plLN(pa.max_daily_drift, ' pH/d', 3, true)}`)}${kv('Trend', trendL)}</div></div>`);
  }

  /* --- Wetter --- */
  _plWxId(a) {
    const h = this._hass; const c = this._plCfg().weather_entity;
    if (c && h.states[c]) return c; if (a.weather_entity && h.states[a.weather_entity]) return a.weather_entity; return null;
  }
  _plWxLabel(c) { return { clear: 'Klar', 'clear-night': 'Klar', clear_night: 'Klar', cloudy: 'Bewölkt', exceptional: 'Extrem', fog: 'Nebel', hail: 'Hagel', lightning: 'Gewitter', 'lightning-rainy': 'Gewitterregen', lightning_rainy: 'Gewitterregen', partlycloudy: 'Sonne/Wolken', pouring: 'Starkregen', rainy: 'Regen', snowy: 'Schnee', 'snowy-rainy': 'Schneeregen', snowy_rainy: 'Schneeregen', sunny: 'Sonnig', windy: 'Windig', 'windy-variant': 'Windig', windy_variant: 'Windig' }[c] || c || '--'; }
  _plWxIcon(c) { const k = String(c || '').replace(/_/g, '-'); return WX[k] || { clear: 'mdi:weather-sunny', exceptional: 'mdi:weather-hurricane', 'snowy-rainy': 'mdi:weather-snowy-rainy', 'windy-variant': 'mdi:weather-windy-variant' }[k] || 'mdi:weather-partly-cloudy'; }
  _plWV(v, suf = '') { const n = this._plNum(v); return v === undefined || v === null || v === '' ? '--' : Number.isFinite(n) ? `${n.toFixed(0)}${suf}` : `${v}${suf}`; }
  _plWind(v, unit) {
    const n = this._plNum(v); if (v === undefined || v === null || v === '') return '--'; if (!Number.isFinite(n)) return `${v}`;
    const u = `${unit || ''}`.trim().toLowerCase();
    if (u.includes('km')) return `${n.toFixed(0)} km/h`; if (u.includes('m/s')) return `${n.toFixed(1)} m/s`;
    return n >= 20 ? `${n.toFixed(0)} km/h` : `${n.toFixed(1)} m/s`;
  }
  _plUv(v) { const n = this._plNum(v); return !Number.isFinite(n) ? '' : n >= 8 ? 's-bd' : n >= 6 ? 's-wn' : 's-ok'; }
  _plFcNorm(r, id) {
    if (!r) return []; if (Array.isArray(r)) return r;
    if (Array.isArray(r.forecast)) return r.forecast;
    if (r.response) return this._plFcNorm(r.response, id);
    if (Array.isArray(r.result && r.result.forecast)) return r.result.forecast;
    const e = id ? r[id] : null; return Array.isArray(e && e.forecast) ? e.forecast : [];
  }
  _plFcLoad(id) {
    const P = this._P(); if (!id || P.wxBusy[id]) return;
    const c = P.wx[id]; if (c && !c.fc.length && Date.now() - c.at < 300000) return; if (c && c.fc.length && Date.now() - c.at < 1800000) return;
    P.wxBusy[id] = true;
    const h = this._hass;
    const tries = [
      () => h.callWS({ type: 'call_service', domain: 'weather', service: 'get_forecasts', service_data: { type: 'daily' }, target: { entity_id: id }, return_response: true }),
      () => h.callWS({ type: 'weather/forecast', entity_id: id, forecast_type: 'daily' }),
    ];
    (async () => {
      let fc = [];
      for (const t of tries) { try { fc = this._plFcNorm(await t(), id); if (fc.length) break; } catch (_) { /* nächster Versuch */ } }
      P.wx[id] = { fc, at: Date.now() }; P.wxBusy[id] = false; this._plRefresh();
    })();
  }
  _plWxDays(a, ws, extra) {
    const coord = Array.isArray(a.weather_forecast_days) && a.weather_forecast_days.length ? a.weather_forecast_days : null;
    const fc = coord || (ws && Array.isArray(ws.attributes.forecast) && ws.attributes.forecast.length ? ws.attributes.forecast : extra);
    if (!Array.isArray(fc) || !fc.length) return [];
    return fc.slice(0, 2).map((e, i) => {
      const d = e.datetime ? new Date(e.datetime) : null;
      const lab = d ? d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }) : (i === 0 ? 'Heute' : 'Morgen');
      const pp = e.precipitation_probability; const am = e.precipitation_amount ?? e.precipitation ?? e.native_precipitation;
      const pr = pp !== null && pp !== undefined ? { v: pp, u: '%' } : am !== null && am !== undefined ? { v: am, u: ' mm' } : { v: null, u: '' };
      return { label: `${i === 0 ? 'Heute' : 'Morgen'} · ${lab}`, cond: e.condition, pr: pr.v, pu: pr.u,
        uv: i === 0 ? (a.weather_uv_today ?? e.uv_index ?? e.uv ?? null) : (e.uv_index ?? e.uv ?? null), wind: e.wind_speed ?? e.native_wind_speed ?? null,
        wu: e.wind_speed_unit ?? a.weather_wind_speed_unit ?? (ws && ws.attributes.wind_speed_unit) ?? null, t: e.temperature ?? e.native_temperature ?? null, tl: e.templow ?? e.native_templow ?? e.low_temperature ?? null };
    });
  }
  _plWx(a) {
    const id = this._plWxId(a); const ws = id ? this._hass.states[id] : null; const P = this._P();
    const cf = (id && P.wx[id] && P.wx[id].fc) || [];
    if (id && !(Array.isArray(a.weather_forecast_days) && a.weather_forecast_days.length) && !(ws && Array.isArray(ws.attributes.forecast) && ws.attributes.forecast.length) && !cf.length) this._plFcLoad(id);
    let days = this._plWxDays(a, ws, cf);
    if (!days.length) {
      const cond = a.weather_condition_today || (ws && !['unknown', 'unavailable'].includes(ws.state) ? ws.state : null);
      const t = a.weather_temperature_today ?? (ws && ws.attributes.temperature) ?? null; const w = a.weather_wind_speed_today ?? (ws && ws.attributes.wind_speed) ?? null;
      const rp = a.weather_rain_probability_today; const ra = a.weather_rain_amount_today; const pr = rp ?? ra ?? null; const uv = a.weather_uv_today ?? null;
      if (cond !== null || t !== null || w !== null || pr !== null || uv !== null) days = [{ label: 'Heute', cond, pr, pu: rp !== null && rp !== undefined ? '%' : (ra !== null && ra !== undefined ? ' mm' : ''), uv, wind: w, wu: a.weather_wind_speed_unit ?? (ws && ws.attributes.wind_speed_unit) ?? null, t, tl: null }];
    }
    if (!days.length) {
      if (!id) return '';
      return this._plSec('wx', 'mdi:weather-partly-cloudy', 'Wetter', '', `<div class="empty">${P.wxBusy[id] ? 'Lade Tagesvorhersage...' : 'Keine Tagesvorhersage gefunden.'}</div>`);
    }
    const d0 = days[0]; const sp = [];
    if (d0.cond) sp.push(this._plWxLabel(d0.cond)); if (d0.t !== null && d0.t !== undefined) sp.push(this._plWV(d0.t, '°'));
    if (d0.uv !== null && d0.uv !== undefined) sp.push(`UV ${this._plWV(d0.uv)}`); if (d0.pr !== null && d0.pr !== undefined) sp.push(`Regen ${this._plWV(d0.pr, d0.pu || '')}`);
    if (d0.wind !== null && d0.wind !== undefined) sp.push(`Wind ${this._plWind(d0.wind, d0.wu)}`);
    return this._plSec('wx', 'mdi:weather-partly-cloudy', 'Wetter', esc(sp.join(', ') || 'Heute'), () => `<div class="pool-wx">${days.map((d) => `<div class="pool-wc"><div class="d">${esc(d.label)}</div>
      <div class="t"><b>${this._plWV(d.t, '°')} / ${this._plWV(d.tl, '°')}</b><ha-icon icon="${this._plWxIcon(d.cond)}"></ha-icon></div><div class="pool-sp">${esc(this._plWxLabel(d.cond))}</div>
      <div class="m"><span>Sonne/UV</span><b class="${this._plUv(d.uv)}">${this._plWV(d.uv)}</b></div><div class="m"><span>Regen</span><b>${this._plWV(d.pr, d.pu || '')}</b></div><div class="m"><span>Wind</span><b>${this._plWind(d.wind, d.wu)}</b></div></div>`).join('')}</div>
      ${a.weather_note ? `<div class="pool-note">${esc(a.weather_note)}</div>` : ''}`);
  }

  /* --- LayzSpa --- */
  _plLz() {
    const h = this._hass; const g = (k) => { const id = this._xid(k); return id && h.states[id] ? id : null; };
    const L = { conn: g('lz_conn'), ip: g('lz_ip'), rssi: g('lz_rssi'), pump: g('pool_pump'), heat: g('pool_heat'), bub: g('lz_bubbles'), cur: g('lz_temp'), tgt: g('lz_target'), ctl: g('lz_ctl'), err: g('lz_error') };
    L.any = !!(L.conn || L.cur || L.pump || L.heat || L.bub);
    return L;
  }
  _plCtl(L) {
    const h = this._hass; const ok = (id) => id && h.states[id] && ['number', 'climate'].includes(dom(id));
    const id = ok(L.ctl) ? L.ctl : ok(L.tgt) ? L.tgt : null; if (!id) return null;
    const s = h.states[id]; const d = dom(id); const at = s.attributes || {};
    const cur = parseFloat(d === 'climate' ? at.temperature : s.state); if (!Number.isFinite(cur)) return null;
    const step = parseFloat(d === 'climate' ? (at.target_temp_step ?? 1) : (at.step ?? 1));
    return { id, d, cur, step: Number.isFinite(step) && step > 0 ? step : 1, min: parseFloat(d === 'climate' ? at.min_temp : at.min), max: parseFloat(d === 'climate' ? at.max_temp : at.max) };
  }
  _plAdjust(dir) {
    const L = this._plLz(); const i = this._plCtl(L); if (!i) return;
    const p = String(i.step).includes('.') ? String(i.step).split('.')[1].length : 0;
    let v = i.cur + dir * i.step; if (Number.isFinite(i.min)) v = Math.max(i.min, v); if (Number.isFinite(i.max)) v = Math.min(i.max, v);
    v = Number(v.toFixed(p));
    if (i.d === 'climate') this._hass.callService('climate', 'set_temperature', { entity_id: i.id, temperature: v });
    else this._hass.callService('number', 'set_value', { entity_id: i.id, value: v });
  }
  _plRssi(v) {
    const n = parseInt(v, 10); if (Number.isNaN(n)) return { l: '?', c: 's-bd' };
    return { l: `${n} dBm`, c: n >= -65 ? 's-ok' : n >= -75 ? 's-wn' : 's-bd' };
  }
  _plLzErr(v) {
    const c = Number(v); if (!Number.isInteger(c) || c === 0) return null;
    if (c === 2) return { t: 'Fehlercode E02 – Wasserdurchfluss gestört', m: 'Die Pumpe erkennt zu wenig Wasserdurchfluss.', s: 'Filter reinigen oder tauschen. Ein- und Auslässe im Whirlpool auf Verstopfungen durch Schmutz oder Blätter prüfen und diese entfernen.' };
    if (c === 4 || c === 8) return { t: `Fehlercode ${c === 4 ? 'E04' : 'E08'} – Temperatur zu hoch`, m: 'Das Wasser ist über 50 °C heiß oder die Pumpe stand zu lange in der prallen Sonne (Außentemperatur über 40 °C).', s: 'Wasser abkühlen lassen, Pumpe in den Schatten stellen und das System über die Reset-Taste neu starten.' };
    return { t: `Unbekannter LayzSpa-Fehlercode (${c})`, m: 'Für diesen Fehlercode ist keine Anleitung hinterlegt.', s: 'Fehlercode in der LayzSpa-Anleitung nachschlagen.' };
  }
  _plEtaCfg() {
    const c = this._plCfg().heat_eta || (this._plCfg().layzspa && this._plCfg().layzspa.heat_eta) || {}; const cl = (v, lo, hi, d) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
    return { on: c.enabled !== false, hours: cl(parseFloat(c.history_hours), 6, 168, 48), fb: cl(parseFloat(c.fallback_rate_c_per_hour), 0.1, 10, 3) };
  }
  _plLzDur(hv) {
    if (!Number.isFinite(hv) || hv < 0) return '--'; return hmMin(Math.max(1, Math.ceil(hv * 60)));
  }
  _plEta(L, cur, tgt, heatOn) {
    const c = this._plEtaCfg(); if (!c.on || !L.cur || !L.heat) return null;
    if (!Number.isFinite(cur) || !Number.isFinite(tgt)) return { v: '--', d: 'Temperaturdaten fehlen', c: '' };
    const dl = tgt - cur; if (dl <= 0) return { v: 'Erreicht', d: 'Zieltemperatur erreicht', c: 's-ok' };
    const key = `${L.cur}|${L.heat}|${c.hours}`; const ch = this._P().eta[key]; const rate = ch && ch.rate; const learned = Number.isFinite(rate) && rate > 0;
    const eff = learned ? rate : c.fb; const dur = this._plLzDur(dl / eff);
    const src = learned ? `${rate.toFixed(1).replace('.', ',')} °C/h aus ${ch.hours}h Verlauf` : `${c.fb.toFixed(1).replace('.', ',')} °C/h Fallback`;
    this._plEtaLoad(L, c, key);
    return { v: `ca. ${dur}`, d: heatOn ? src : `Heizung aus · ${src}`, c: heatOn ? (learned ? 's-ok' : 's-wn') : '' };
  }
  _plEtaLoad(L, c, key) {
    const P = this._P(); if (P.etaBusy[key]) return; const ch = P.eta[key]; if (ch && Date.now() - ch.at < 600000) return;
    P.etaBusy[key] = true; const end = new Date(); const start = new Date(end.getTime() - c.hours * 3600000);
    this._hass.callWS({ type: 'history/history_during_period', start_time: start.toISOString(), end_time: end.toISOString(), entity_ids: [L.cur, L.heat], minimal_response: false, no_attributes: true })
      .then((hist) => { P.eta[key] = { ...this._plRate(hist, L.cur, L.heat), hours: c.hours, at: Date.now() }; })
      .catch(() => { P.eta[key] = { rate: null, hours: c.hours, at: Date.now() }; })
      .finally(() => { delete P.etaBusy[key]; this._plRefresh(); });
  }
  _plRate(hist, tid, hid) {
    const ser = Array.isArray(hist) ? hist : []; const ts = ser.find((x) => x && x[0] && x[0].entity_id === tid) || []; const hs = ser.find((x) => x && x[0] && x[0].entity_id === hid) || [];
    const tp = ts.map((e) => ({ ts: Date.parse(e.last_changed || e.last_updated), v: parseFloat(e.state) })).filter((e) => Number.isFinite(e.ts) && Number.isFinite(e.v)).sort((x, y) => x.ts - y.ts);
    const hp = hs.map((e) => ({ ts: Date.parse(e.last_changed || e.last_updated), s: e.state })).filter((e) => Number.isFinite(e.ts)).sort((x, y) => x.ts - y.ts);
    if (tp.length < 2 || hp.length < 1) return { rate: null };
    let hi = 0; let gain = 0; let hrs = 0;
    const at = (t) => { if (!hp[hi] || hp[hi].ts > t) return null; while (hi + 1 < hp.length && hp[hi + 1].ts <= t) hi++; return hp[hi].s; };
    for (let i = 1; i < tp.length; i++) {
      const p = tp[i - 1]; const c = tp[i]; const dh = (c.ts - p.ts) / 3600000; const dt = c.v - p.v;
      if (dh < 0.03 || dh > 4 || dt <= 0.02 || dt / dh > 8) continue;
      if (at(p.ts) !== 'on' && at(c.ts) !== 'on') continue;
      gain += dt; hrs += dh;
    }
    return hrs < 0.33 || gain < 0.2 ? { rate: null } : { rate: gain / hrs };
  }
  _plLzSec(L) {
    const h = this._hass; const st = (id) => (id ? h.states[id] : null); const ok = L.conn ? st(L.conn).state === 'on' : true;
    const cur = parseFloat(st(L.cur) && st(L.cur).state); const ctl = this._plCtl(L); const tgt = ctl ? ctl.cur : parseFloat(st(L.tgt) && st(L.tgt).state);
    const eta = this._plEta(L, cur, tgt, st(L.heat) && st(L.heat).state === 'on'); const rs = this._plRssi(st(L.rssi) && st(L.rssi).state);
    const tf = (v) => (Number.isFinite(v) ? `${v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} °C` : '--');
    const btn = (id, k, ic, lab) => (id ? `<button class="pool-cb ${st(id).state === 'on' ? 'on' : ''}" data-act="pl-sw" data-id="${id}" ${ok ? '' : 'disabled'}><ha-icon icon="${ic}"></ha-icon>${lab}</button>` : '');
    const title = L.conn || L.cur ? 'LayzSpa' : 'Pumpe & Heizung';
    const badge = L.conn ? `<span class="pool-lz ${ok ? 'on' : ''}"><i></i>${ok ? 'Verbunden' : 'Getrennt'}</span>` : '';
    const sum = Number.isFinite(cur) ? `${tf(cur)}${Number.isFinite(tgt) ? ` → ${tf(tgt)}` : ''}` : '';
    return this._plSec('lz', 'mdi:hot-tub', title, esc(sum), () => `${L.ip || L.rssi ? `<div class="pool-chips">${L.ip ? `<div class="pool-chip"><small>IP-Adresse</small><b>${esc(st(L.ip).state)}</b></div>` : ''}${L.rssi ? `<div class="pool-chip"><small>WLAN-Signal</small><b class="${rs.c}">${rs.l}</b></div>` : ''}</div>` : ''}
      <div class="pool-ctrl">${btn(L.pump, 'pump', 'mdi:pump', 'Pumpe')}${btn(L.heat, 'heat', 'mdi:fire', 'Heizung')}${btn(L.bub, 'bub', 'mdi:chart-bubble', 'Blubber')}</div>
      ${Number.isFinite(cur) || Number.isFinite(tgt) ? `<div class="pool-tmp"><div><small>Aktuell</small><b>${tf(cur)}</b></div><ha-icon icon="mdi:arrow-right-thin"></ha-icon><div><small>Ziel</small><b class="s-bl">${tf(tgt)}</b></div></div>` : ''}
      ${eta ? `<div class="pool-eta"><small>Auf Wunschtemperatur</small><b class="${eta.c}">${eta.v}</b><i>${esc(eta.d)}</i></div>` : ''}
      ${ctl ? `<div class="pool-adj"><button data-act="pl-adj" data-d="-1" ${ok ? '' : 'disabled'}>−</button><span>Zieltemperatur anpassen</span><button data-act="pl-adj" data-d="1" ${ok ? '' : 'disabled'}>+</button></div>` : ''}`, badge);
  }

  /* --- Hauptkarte --- */
  _plFetchUi(a) {
    const P = this._P(); const id = this._xid('pool_fetch'); const btn = id && this._hass.states[id] ? id : null;
    const next = a.next_poollab_fetch_allowed_at ? Date.parse(a.next_poollab_fetch_allowed_at) : NaN; const left = Number.isFinite(next) ? Math.max(0, Math.ceil((next - Date.now()) / 1000)) : 0;
    const last = a.last_poollab_fetch_completed_at ? new Date(a.last_poollab_fetch_completed_at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : null;
    if (!btn) return null;
    if (P.fetching || a.poollab_fetch_result === 'running') return { dis: true, lab: 'Abruf läuft...', st: 'PoolLab wird gerade abgefragt.', meta: 'läuft', cls: 'bl' };
    if (P.fetchErr) return { dis: false, lab: 'Erneut abrufen', st: P.fetchErr, meta: 'Fehler', cls: 'bd' };
    if (left > 0) { clearTimeout(this._pft); this._pft = setTimeout(() => this._plRefresh(), left * 1000 + 500); return { dis: true, lab: 'Warten', st: `Nächster Abruf ab ${new Date(next).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr möglich.`, meta: 'wartet', cls: 'bl' }; }
    if (a.poollab_fetch_result === 'error' && a.poollab_fetch_error) return { dis: false, lab: 'Erneut abrufen', st: a.poollab_fetch_error, meta: 'Fehler', cls: 'bd' };
    return { dis: false, lab: 'Messwerte abrufen', st: last ? `Zuletzt erfolgreich um ${last} Uhr.` : 'Bereit für einen manuellen PoolLab-Abruf.', meta: 'bereit', cls: 'ok' };
  }
  async _plFetch() {
    const P = this._P(); const id = this._xid('pool_fetch'); if (!id || P.fetching) return;
    P.fetchErr = null; P.fetching = true; this._sig = ''; this._render();
    try { await this._hass.callService('button', 'press', { entity_id: id }); } catch (e) { P.fetchErr = `Abruf fehlgeschlagen: ${(e && e.message) || e}`; }
    P.fetching = false; this._sig = ''; this._render();
  }
  _plLog(type, amount, extra) {
    const id = this._xid('pool_rec'); if (!id) return; const P = this._P();
    const d = { entity_id: id, type, amount };
    if (extra) Object.entries(extra).forEach(([k, v]) => { if (v !== null && v !== undefined && v !== '') d[k] = v; });
    if (type === 'set_covered') P.opt.covered = amount > 0;
    if (type === 'set_usage') P.opt.usage = ({ 0: 'none', 1: 'normal', 2: 'party' })[amount] || 'none';
    if (type === 'set_bath_plan') P.opt.bath = amount;
    if (['set_covered', 'set_usage', 'set_bath_plan'].includes(type)) P.optAt = Date.now();
    this._hass.callService('smart_pool_assistant', 'log_maintenance', d);
  }
  _plGo(k) {
    const f = (n) => { const i = this.shadowRoot.querySelector(`[data-pk="${n}"]`); return i ? parseFloat(String(i.value).replace(',', '.')) : NaN; };
    const clr = (...ns) => ns.forEach((n) => { const i = this.shadowRoot.querySelector(`[data-pk="${n}"]`); if (i) i.value = ''; });
    if (k === 'chlor') { const v = f('chlor'); if (!(v >= 0)) return false; this._plLog('chlor', v); clr('chlor'); return false; }
    if (k === 'ph') {
      const p = f('ph_plus'); const m = f('ph_minus');
      if (p > 0) this._plLog('ph_plus', p); else if (m > 0) this._plLog('ph_minus', m); else return false;
      clr('ph_plus', 'ph_minus'); return false;
    }
    if (k === 'wex') {
      const l = f('wex_l'); const p = f('wex_p'); if (!Number.isFinite(l) && !Number.isFinite(p)) return false;
      this._plLog('water_exchange', Number.isFinite(l) ? l : 0, { water_exchange_percent: Number.isFinite(p) ? p : null }); clr('wex_l', 'wex_p'); return false;
    }
    if (k === 'bath') { const v = f('bath'); if (!(v >= 0)) return false; this._plLog('set_bath_plan', v); clr('bath'); return true; }
    return false;
  }
  _poolClick(t, act) {
    const k = t.dataset.k; const P = this._P(); const h = this._hass;
    switch (act) {
      case 'pl-open': P.open[k] = !P.open[k]; return true;
      case 'pl-go': return this._plGo(k);
      case 'pl-fetch': this._plFetch(); return false;
      case 'pl-sw': { const id = t.dataset.id; if (id && h.states[id]) h.callService(dom(id), h.states[id].state === 'on' ? 'turn_off' : 'turn_on', { entity_id: id }); return false; }
      case 'pl-adj': this._plAdjust(Number(t.dataset.d)); return false;
      case 'pl-cover': { const a = this._plAttr(); this._plLog('set_covered', this._plOpt('covered', a.pool_covered) ? 0 : 1); return true; }
      case 'pl-usage': this._plLog('set_usage', Number(k)); return true;
      case 'pl-bathclear': this._plLog('set_bath_plan', 0); return true;
      case 'pl-filter': this._plLog(k === 'clean' ? 'filter_clean' : 'filter_replace', 0); return false;
      case 'pl-full': this._set.size[this._plKey || 'pool'] = 'f'; this._save(); return true;
      case 'pl-info': this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: t.dataset.id }, bubbles: true, composed: true })); return false;
      default: return false;
    }
  }
  _plAttr() { const id = this._xid('pool_rec'); const s = id && this._hass.states[id]; return (s && s.attributes) || {}; }
  _plRows(a) {
    const fromStore = a.data_source === 'Speicher'; const awC = a.awaiting_retest_chlor === true; const awP = a.awaiting_retest_ph === true;
    const n = (v) => this._plNum(v); const dose = n(a.chlor_dose); const pre = n(a.chlor_pre);
    const hasChlor = this._plKnown(a.chlor_ist) && !fromStore; const cr = this._plRange(a, 'chlor_min', 'chlor_max', 'chlor_target');
    const hi = hasChlor && cr ? n(a.chlor_ist) - cr.high : 0; const lo = hasChlor && cr ? cr.low - n(a.chlor_ist) : 0;
    const { on: plan, hrs: bh } = this._plPlan(a);
    const bTime = this._plTime(a.bath_plan_until); const sp = (v, u) => { const s = this._plSpoons(v, u); return s ? ` <span class="pool-sp">(Messlöffel: ${s})</span>` : ''; };
    let ct;
    if (awC) ct = '<i>Warten auf erneute Messung nach Chlor-Zugabe.</i>';
    else if (!hasChlor) ct = fromStore ? '<i>Warte auf neue Messung (Werte aus Speicher)</i>' : 'Warte auf Messwerte...';
    else if (a.chlor_product_type === 'inorganic' && (dose > 0 || pre > 0)) {
      const preT = `<b>${this._plDose(pre, 'g')}</b>`; const doseT = `<b>${this._plDose(dose, 'g')}</b>`;
      const preM = plan ? `Jetzt ${preT} zugeben${sp(pre, 'g')}. So passt der Mindestwert voraussichtlich in ca. <b>${this._plHrs(bh)}h</b> um <b>${bTime} Uhr</b> noch.` : `Vor dem Baden bei Bedarf nur ${preT} bis in den sicheren Bereich korrigieren${sp(pre, 'g')}.`;
      const doseM = `Nach der Nutzung ${doseT} anorganisches Chlor zur aktiven Desinfektion zugeben${sp(dose, 'g')}.`;
      ct = pre > 0 && dose > 0 ? `${preM} ${doseM}` : pre > 0 ? preM : doseM;
    } else if (dose > 0) ct = `Bitte <b>${this._plDose(dose, 'g')}</b> Chlor für den Zielbereich hinzufügen${sp(dose, 'g')} (Vor Baden: ca. ${this._plDose(pre, 'g')}).`;
    else ct = hi > 0.2 ? `<span class="s-bd">Chlorwert ist zu hoch! (+${this._plN(hi)} mg/l)</span>` : lo > 0.2 ? 'Chlorwert zu niedrig.' : 'Chlorwert ist im Zielbereich.';
    const la = a.last_chlor_action || {}; const lpp = a.last_ph_plus_action || {}; const lpm = a.last_ph_minus_action || {}; const lw = a.last_water_exchange_action || {};
    const chist = la.time ? `Zuletzt: ${this._plN(la.amount)} g (${esc(la.time)})` : '';
    const fm = a.chlor_forecast_message; const conf = { high: 'hoch', medium: 'mittel', low: 'niedrig', learning: 'Lernphase', unknown: 'unbekannt' }[a.chlor_forecast_confidence] || 'unbekannt';
    const fc = fm ? `<div class="pool-note">${esc(fm)} Konfidenz: ${conf}.</div>` : '';
    let bk = '';
    if (dose > 0 && !awC && a.awaiting_retest !== true) {
      const b = (v) => n(v) || 0; const sg = (v) => `${v > 0 ? '+' : ''}${this._plN(v)} g`; const rw = (l, v) => (v !== 0 ? `<div><span>${l}</span><span>${sg(v)}</span></div>` : '');
      const sum = b(a.chlor_breakdown_sum_raw); const md = b(a.chlor_breakdown_min_dose_applied); const vol = n(a.volume_m3); const lit = n(a.volume_liters); const df = n(a.personal_chlor_dose_factor); const ec = n(a.effective_chlor_content); const sm = n((a.chlor_dose_factor_attributes || {}).samples);
      const body = `<div><span>Basis (Ziel-Ist)</span><span>${this._plN(b(a.chlor_breakdown_base))} g</span></div>${rw('Schockchlorungsziel', b(a.chlor_breakdown_shock_adj))}${rw('Temperatur-Zuschlag', b(a.chlor_breakdown_temp_adj))}${rw('Offenes Becken', b(a.chlor_breakdown_env_adj))}${rw('UV-Zuschlag', b(a.chlor_breakdown_uv_adj))}${rw('Nutzung', b(a.chlor_breakdown_bather_adj))}
        <div class="sum"><span>Summe (vor Min/Max)</span><span>${this._plN(sum)} g</span></div>${md > 0 ? `<div><span>Mindestdosis angewendet</span><span>+${this._plN(md - sum)} g</span></div>` : (dose !== sum ? `<div><span>Schockchlorungsgrenze angewendet</span><span>${this._plN(dose - sum)} g</span></div>` : '')}
        <div class="sum"><span>Empfohlene Menge</span><span>${this._plN(dose)} g</span></div>${Number.isFinite(vol) && vol > 0 ? `<div><span>Berechnetes Volumen</span><span>${this._plHrs(vol, 3)} m³${Number.isFinite(lit) && lit > 0 ? ` (${this._plHrs(lit, 0)} l)` : ''}</span></div>` : ''}
        ${Number.isFinite(df) && df > 0 ? `<div><span>Gelernter Dosierfaktor</span><span>${this._plN(df)}${Number.isFinite(sm) && sm > 0 ? ` (${sm} Samples)` : ''}</span></div>` : ''}${Number.isFinite(ec) && ec > 0 ? `<div><span>Effektiver Wirkstoff</span><span>${this._plN(ec, 3)}</span></div>` : ''}`;
      bk = `<div class="pool-lnk" data-act="pl-open" data-k="bk">Berechnungsdetails ${this._P().open.bk ? '▴' : '▾'}</div>${this._P().open.bk ? `<div class="pool-bk">${body}</div>` : ''}`;
    }
    const input = (key, ph, dis, step = '0.1', go = key) => `<input type="number" inputmode="decimal" min="0" step="${step}" data-pk="${key}" data-go="${go}" placeholder="${dis ? 'Neue Messung abwarten' : ph}" ${dis ? 'disabled' : ''}>`;
    const lab = (l, inp) => `<label>${l}${inp}</label>`;
    let pt = fromStore ? '<i>Warte auf neue Messung...</i>' : 'Warte auf Messwerte...';
    if (awP) pt = '<i>Warten auf erneute Messung nach pH-Zugabe.</i>';
    else if (this._plKnown(a.ph_ist) && !fromStore) {
      pt = 'pH-Wert ist im Zielbereich.';
      if (n(a.ph_senker_total) > 0) pt = `📉 pH-Minus: ca. <b>${this._plDose(a.ph_senker_total, 'ml')}</b> hinzufügen.${sp(a.ph_senker_total, 'ml')}`;
      else if (n(a.ph_erhoeher_total) > 0) pt = `📈 pH-Plus: ca. <b>${this._plDose(a.ph_erhoeher_total, 'g')}</b> hinzufügen.${sp(a.ph_erhoeher_total, 'g')}`;
    }
    const phist = [lpp.time ? `Zuletzt pH+: ${this._plN(lpp.amount)} g (${esc(lpp.time)})` : '', lpm.time ? `Zuletzt pH−: ${this._plN(lpm.amount)} ml (${esc(lpm.time)})` : ''].filter(Boolean).join(' | ');
    const whist = lw.time ? `Zuletzt Wasserwechsel: ${this._plN(lw.liters, 0)} l / ${this._plN(lw.percent, 1)} % (${esc(lw.time)})` : '';
    const row = (ic, main, hist, extra, inputs) => `<div class="pool-rr"><ha-icon icon="${ic}"></ha-icon><div class="pool-rc"><div>${main}</div>${hist ? `<div class="pool-hist">${hist}</div>` : ''}${extra || ''}<div class="pool-in">${inputs}</div></div></div>`;
    return row('mdi:pill', ct, chist, fc + bk, `${input('chlor', 'Menge g', awC)}<button class="pool-ok" data-act="pl-go" data-k="chlor" ${awC ? 'disabled' : ''}>OK</button>`)
      + row('mdi:test-tube', pt, phist, '', `${input('ph_plus', 'Plus g', awP)}${input('ph_minus', 'Minus ml', awP, '0.1', 'ph')}<button class="pool-ok" data-act="pl-go" data-k="ph" ${awP ? 'disabled' : ''}>OK</button>`)
      + row('mdi:water-sync', a.cya_forecast_message || 'Keine CYA-Prognose verfügbar.', whist, '', `${lab('Wasserwechsel l', input('wex_l', 'l', false, '1', 'wex'))}${lab('Wasserwechsel %', input('wex_p', '%', false, '0.1', 'wex'))}<button class="pool-ok" data-act="pl-go" data-k="wex">OK</button>`);
  }
  _plTable(a) {
    const cr = this._plRange(a, 'chlor_min', 'chlor_max', 'chlor_target'); const pr = this._plRange(a, 'ph_min', 'ph_max', 'ph_target'); const cya = this._plCya(a.cyanuric_acid, a.chlor_product_type);
    const src = (s, m) => `<b>${esc(s || '--')}</b>${m ? `<small>${esc(m)}</small>` : ''}`; const bt = this._P().fetching || a.bluetooth_connected === true;
    const r = (l, v, tg, so) => `<div class="pool-tr"><b>${l}</b><div>${v}</div><div>${tg}</div><div class="r">${so}</div></div>`;
    return `<div class="pool-tb"><div class="pool-tr th"><div>Messwert</div><div>Ist</div><div>Ziel</div><div class="r">Quelle</div></div>
      ${r('Chlor', `<b class="s-${this._plCls(a.chlor_ist, cr, 0.7)}">${this._plN(a.chlor_ist)} mg/l</b>`, this._plRangeTxt(cr, ' mg/l'), src(a.chlor_source, a.chlor_measurement))}
      ${r('pH-Wert', `<b class="s-${this._plCls(a.ph_ist, pr, 0.3)}">${this._plN(a.ph_ist)}</b>`, this._plRangeTxt(pr), src(a.ph_source, a.ph_measurement))}
      ${r('Temperatur', `<b>${this._plN(a.temp_ist)} °C</b>`, '--', src(a.temp_source, a.temp_measurement))}
      ${r('Cyanursäure', `<b class="s-${cya.cls}">${this._plN(a.cyanuric_acid)} ppm</b>`, `${cya.target}<small class="s-${cya.cls}">${cya.label}</small>`, `${src(a.cyanuric_acid_source, a.cyanuric_acid_measurement)}<small>${cya.action}</small>`)}
      ${r('BT Verbindung', `<b class="s-${bt ? 'ok' : 'bd'}">Bluetooth: ${bt ? 'Ja' : 'Nein'}</b>`, esc(a.ble_measurement || '--'), bt ? 'aktiv' : 'inaktiv')}</div>`;
  }
  _plActs(a) {
    const l = Array.isArray(a.last_activities) ? a.last_activities : []; if (!l.length) return '';
    const txt = (e) => {
      if (e && e.text) return e.text; const ty = e && e.type; const am = e && e.amount; const f0 = (v) => this._plN(v, 0);
      if (ty === 'chlor') return am != null ? `${f0(am)} g Chlor hinzugefügt` : 'Chlor hinzugefügt';
      if (ty === 'ph_plus') return am != null ? `${f0(am)} g pH-Plus hinzugefügt` : 'pH-Plus hinzugefügt';
      if (ty === 'ph_minus') return am != null ? `${f0(am)} ml pH-Minus hinzugefügt` : 'pH-Minus hinzugefügt';
      if (ty === 'water_exchange') return `${f0(e.liters || am || 0)} l Wasser gewechselt (${this._plN(e.percent || 0, 1)} %)`;
      if (ty === 'filter_clean') return 'Filter gereinigt'; if (ty === 'filter_replace') return 'Filter getauscht';
      if (ty === 'set_covered') return `Abdeckung: ${am > 0 ? 'Abgedeckt' : 'Offen'}`;
      if (ty === 'set_usage') return `Nutzungsmodus: ${{ 0: 'Keine', 1: 'Normal', 2: 'Party', none: 'Keine', normal: 'Normal', party: 'Party' }[am] || 'Keine'}`;
      return '--';
    };
    return this._plSec('act', 'mdi:history', 'Letzte Aktivitäten', `${l.length} Einträge`, () => `<div class="pool-tb">${l.map((e) => `<div class="pool-tr hs"><b>${e && e.type === 'set_covered' ? 'Abdeckung' : e && e.type === 'set_usage' ? 'Modus' : 'Aktivität'}</b><div>✅ ${esc(txt(e))}</div><div class="r">${esc((e && e.time) || '--')}</div><div></div></div>`).join('')}</div>`);
  }
  _plHist(a) {
    const l = Array.isArray(a.last_measurements_display) && a.last_measurements_display.length ? a.last_measurements_display : (Array.isArray(a.last_api_measurements) ? a.last_api_measurements.map((m) => ({ ...m, source: 'API' })) : []);
    if (!l.length) return '';
    return this._plSec('mh', 'mdi:cloud-download-outline', 'Letzte Chemie-Messwerte', `${Math.min(5, l.length)} Einträge`, () => `<div class="pool-tb"><div class="pool-tr th hs"><div>Quelle</div><div>Parameter</div><div>Wert</div><div class="r">Zeit</div></div>${l.slice(0, 5).map((m) => {
      const t = m.timestamp ? new Date(m.timestamp).toLocaleString('de-DE', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '--';
      const v = !isNaN(parseFloat(m.value)) ? this._plN(m.value) : m.value;
      return `<div class="pool-tr hs"><b>${esc(m.source || 'API')}</b><div>${esc(m.parameter ? String(m.parameter).replace('PL ', '') : 'Unbekannt')}</div><div><b>${esc(v)}</b></div><div class="r">${t}</div></div>`;
    }).join('')}</div>`);
  }
  _plFilter(a) {
    const c = (v, s) => `<b class="${s === 'ok' ? 's-ok' : s === 'warning' ? 's-wn' : s === 'critical' ? 's-bd' : ''}">${v !== null && v !== undefined ? v : '--'}</b>`;
    const hc = a.hours_since_filter_clean; const dr = a.days_since_filter_replace;
    return this._plSec('flt', 'mdi:air-filter', 'Filter Wartung', `Reinigung ${hc != null ? `${hc}h` : '--'}, Wechsel ${dr != null ? `${dr}d` : '--'}`, () => `<div class="pool-kv"><span>Reinigung: ${c(hc, a.filter_clean_status)} Stunden her <small>(Empf. alle ${a.filter_clean_interval ?? '--'} Stunden)</small></span><button class="pool-btn alt" data-act="pl-filter" data-k="clean">Gereinigt</button></div>
      <div class="pool-kv"><span>Wechsel: ${c(dr, a.filter_replace_status)} Tage her <small>(Empf. alle ${a.filter_replace_interval ?? '--'} Tage)</small></span><button class="pool-btn alt" data-act="pl-filter" data-k="replace">Gewechselt</button></div>`);
  }
  _plUsage(a) {
    const cov = !!this._plOpt('covered', a.pool_covered); const um = this._plOpt('usage', a.usage_mode); const L = { none: 'Keine', normal: 'Normal', party: 'Party' };
    const { on: plan, hrs: ph } = this._plPlan(a);
    const sum = `${cov ? 'Abgedeckt' : 'Offen'}, Nutzung ${L[um] || 'Keine'}${plan && Number.isFinite(ph) ? `, Baden in ${this._plHrs(ph)}h` : ''}`;
    return this._plSec('use', 'mdi:pool', 'Status & Nutzung', esc(sum), () => `<div class="pool-modes"><button class="pool-btn ${cov ? 'sel' : 'alt'}" data-act="pl-cover"><ha-icon icon="${cov ? 'mdi:pool' : 'mdi:sun-side'}" style="--mdc-icon-size:16px"></ha-icon> ${cov ? 'Abgedeckt' : 'Offen'}</button>
      <button class="pool-btn ${um === 'none' || !um ? 'sel' : 'alt'}" data-act="pl-usage" data-k="0">Keine</button><button class="pool-btn ${um === 'party' ? 'sel' : 'alt'}" data-act="pl-usage" data-k="2">Party</button></div>
      <div class="pool-in">${`<label>Baden in (Stunden)<input type="number" inputmode="decimal" min="0.5" max="24" step="0.5" data-pk="bath" data-go="bath" placeholder="Stunden"></label>`}<button class="pool-ok" data-act="pl-go" data-k="bath">Setzen</button><button class="pool-btn alt" data-act="pl-bathclear">Zurücksetzen</button></div>
      <div class="pool-sp" style="margin-top:8px">${plan && Number.isFinite(ph) ? `Badeplan aktiv: in ${this._plHrs(ph)}h${a.bath_plan_until ? `, geplant für ${this._plTime(a.bath_plan_until)} Uhr` : ''}.` : 'Kein Badezeitpunkt geplant. Ohne Zeitangabe bleibt die Hauptdosierung für nach der Nutzung.'}</div>`);
  }
  _poolHtml(key = 'pool') {
    this._plKey = key;
    const h = this._hass; const recId = this._xid('pool_rec'); const rec = recId && h.states[recId]; const L = this._plLz();
    const wi = this._xs('pool_winter');
    if (wi && wi.state === 'on') return this._edit ? '<div class="en nopt"><div class="hd"><div class="ib"><ha-icon icon="mdi:snowflake"></ha-icon></div><div><b>Pool</b><span>Winterschlaf aktiv · Karte ist ausgeblendet</span></div></div></div>' : '';
    const pt = this._xs('pool_temp');
    if (!rec && !L.any && !pt) return '';
    const a = rec ? rec.attributes : {}; const size = this._set.size[key] || 'f';
    const tempV = rec && this._plKnown(a.temp_ist) ? this._plNum(a.temp_ist) : parseFloat((this._xs('lz_temp') || pt || {}).state);
    const tempId = (rec && this._plKnown(a.temp_ist) ? recId : (this._xs('lz_temp') ? this._xid('lz_temp') : pt && pt.entity_id)) || recId;
    const big = Number.isFinite(tempV) ? `<div class="big" data-act="pl-info" data-id="${tempId}">${this._plN(tempV, 1)}°</div>` : '';
    const lerr = L.err ? this._plLzErr(h.states[L.err].state) : null;
    const errHtml = lerr ? `<div class="pool-err"><ha-icon icon="mdi:alert-circle"></ha-icon><div><b>${esc(lerr.t)}</b><br><b>Bedeutung:</b> ${esc(lerr.m)}<br><b>Lösung:</b> ${esc(lerr.s)}</div></div>` : '';
    const head = (sub) => `<div class="pool-hd"><div class="ib"><ha-icon icon="mdi:pool"></ha-icon></div><div class="tt"><b>Pool</b><span>${esc(sub)}</span></div>${big}</div>`;
    if (!rec) return `<div class="pool">${head(L.any ? 'LayzSpa' : 'Wassertemperatur')}${errHtml}${L.any ? this._plLzSec(L) : ''}</div>`;
    const stx = this._plStatus(rec); const bath = this._plBath(a); const rt = this._plRetest(a);
    const hasChlor = this._plKnown(a.chlor_ist) && a.data_source !== 'Speicher';
    const cr = this._plRange(a, 'chlor_min', 'chlor_max', 'chlor_target'); const pr = this._plRange(a, 'ph_min', 'ph_max', 'ph_target'); const cya = this._plCya(a.cyanuric_acid, a.chlor_product_type);
    const val = (l, v, u, cls, sub, id) => `<div class="pool-v" data-act="pl-info" data-id="${id}"><small>${l}</small><b class="${cls ? `s-${cls}` : ''}">${v}${u}</b><em>${sub}</em></div>`;
    const vals = `${val('Chlor', this._plN(a.chlor_ist), ' mg/l', this._plCls(a.chlor_ist, cr, 0.7), `Ziel ${this._plRangeTxt(cr)}`, recId)}${val('pH', this._plN(a.ph_ist), '', this._plCls(a.ph_ist, pr, 0.3), `Ziel ${this._plRangeTxt(pr)}`, recId)}${val('Temperatur', this._plN(a.temp_ist, 1), ' °C', '', esc(a.temp_source || '--'), recId)}${val('Cyanursäure', this._plN(a.cyanuric_acid, 0), ' ppm', cya.cls, cya.label, recId)}`;
    if (size !== 'f') {
      return `<div class="pool">${head(hasChlor ? `Messung: ${a.last_measurement || '--'}` : 'Warte auf Messwerte')}${errHtml}
        <div class="pool-strip" style="grid-template-columns:1fr"><div class="pool-seg ${stx.cls}"><small>Status</small><b>${esc(stx.t)}</b>${rt ? `<i>Nachmessfenster: ${esc(rt)}</i>` : ''}</div><div class="pool-seg ${bath.cls}"><small>Baden</small><b>${esc(bath.title)}</b><i>${esc(bath.detail)}</i></div></div>
        <div class="pool-vals" style="grid-template-columns:repeat(2,minmax(0,1fr))">${vals}</div><div class="pool-in"><button class="pool-btn" data-act="pl-full">Alle Funktionen</button></div></div>`;
    }
    const fe = this._plFetchUi(a);
    const fetchSeg = fe ? `<div class="pool-seg ${fe.cls}"><small>PoolLab</small><b>${esc(fe.st)}</b><i>Manueller Abruf direkt aus der Karte.</i><div class="pool-ab"><span class="pool-tag s-${fe.cls}">${fe.meta}</span><button class="pool-btn" data-act="pl-fetch" ${fe.dis ? 'disabled' : ''}>${fe.lab}</button></div></div>` : '';
    const msum = `Chlor ${this._plN(a.chlor_ist)} mg/l, pH ${this._plN(a.ph_ist)}, ${this._plN(a.temp_ist, 1)} °C, CYA ${this._plN(a.cyanuric_acid, 0)} ppm`;
    const lastCalc = a.last_calculation_raw || rec.last_updated;
    return `<div class="pool">${head(`${a.data_source ? `Datenquelle: ${a.data_source}` : 'Smart Pool Assistant'}`)}${errHtml}
      <div class="pool-strip" style="${fe ? '' : 'grid-template-columns:1fr 1fr'}"><div class="pool-seg ${stx.cls}"><small>Status</small><b>${esc(stx.t)}</b>${rt ? `<i>Nachmessfenster: ${esc(rt)}</i>` : ''}</div>
        <div class="pool-seg ${bath.cls}"><small>Baden</small><b>${esc(bath.title)}</b><i>${esc(bath.detail)}</i></div>${fetchSeg}</div>
      <div class="pool-vals">${vals}</div>
      ${this._plRows(a)}
      ${this._plWx(a)}${this._plStab(a)}
      ${this._plSec('meas', 'mdi:gauge', 'Aktuelle Messwerte', esc(msum), () => this._plTable(a))}
      ${L.any ? this._plLzSec(L) : ''}
      ${this._plActs(a)}${this._plHist(a)}${this._plFilter(a)}${this._plUsage(a)}
      <div class="pool-ft">Berechnet: ${esc(a.last_calculation || '--')} | Messung: ${esc(a.last_measurement || '--')}${a.last_measurement_source ? ` (${esc(a.last_measurement_source)})` : ''}<br>Daten-Aktualität: ${lastCalc ? ago(lastCalc) : '--'}</div></div>`;
  }

  /* ---------- 3D-Drucker ---------- */
  _R() { return this._prs || (this._prs = { cf: '', cfAt: 0, opt: {}, optAt: 0, axes: false }); }
  _prSig() {
    const h = this._hass; const A = this._acx(); const R = this._R();
    const ids = new Set(['printer_status', 'printer_progress', 'printer_left', 'printer_nozzle', 'printer_bed', 'printer_plug', 'printer_plugw', 'printer_boxt', 'printer_boxh', 'printer_time', 'printer_bedt', 'printer_nozt', 'printer_tune', 'printer_layer', 'printer_layers', 'printer_mat', 'printer_prev', 'printer_cam'].map((k) => this._xid(k)));
    if (A) Object.keys(A).forEach((k) => { if (k !== 'eta') ids.add(A[k]); });
    const keyOf = {}; if (A) Object.keys(A).forEach((k) => { keyOf[A[k]] = k; });
    let sig = '';
    ids.forEach((id) => { const x = id && h.states[id]; if (x) sig += `${id}${x.state}${/^ace\d$/.test(keyOf[id] || '') ? x.attributes.color_hex || '' : ''},`; });
    return sig + R.cf + (R.axes ? 'ax' : '');
  }
  _prX() {
    const h = this._hass; const g = (k) => { const id = this._xid(k); return id && h.states[id] ? id : null; };
    const A = this._acx() || {}; const a = (k) => (A[k] && h.states[A[k]] ? A[k] : null);
    const o = {}; ['status', 'cam', 'pause', 'resume', 'stop', 'bedt', 'nozt', 'tune', 'layer', 'layers', 'mat', 'prev', 'plug', 'plugw', 'boxt', 'boxh', 'time'].forEach((n) => { o[n] = g(`printer_${n}`); });
    ['online', 'failed', 'short', 'job', 'elapsed', 'eta', 'chamber', 'fan', 'aux', 'boxfan', 'speed', 'light', 'aceload', 'acet', 'aceh', 'dry', 'dryrem', 'drytgt', 'drytmp', 'drydur', 'drystart', 'drystop', 'retract', 'refill', 'ai', 'fw', 'acefw',
      'home_all', 'home_xy', 'home_z', 'motors', 'jx_m', 'jx_p', 'jy_m', 'jy_p', 'jz_m', 'jz_p', 'step', 'cost', 'costt', 'wear', 'count', 'tott', 'matt', 'stock', 'err', 'errc',
      'ace1', 'ace2', 'ace3', 'ace4', 'acep1', 'acep2', 'acep3', 'acep4'].forEach((n) => { o[n] = a(n); });
    o.ac = !!A.status;
    o.st = this._xs('printer_status'); o.progId = this._xid('printer_progress');
    o.prog = this._num(o.progId); o.left = this._dur(h.states[this._xid('printer_left')]);
    o.nozzle = this._num(this._xid('printer_nozzle')); o.bed = this._num(this._xid('printer_bed'));
    return o;
  }
  _prPhase(s) {
    if (!s) return 'idle'; const x = norm(s.state);
    if (/pause/.test(x)) return 'paused';
    if (/error|fail|fehler|stop|cancel|abort/.test(x)) return 'error';
    if (/complete|finish|done|fertig/.test(x)) return 'done';
    if (/print|run|druck|heat|level|download|check|slic|calibrat|prepar|start/.test(x) && !/idle/.test(x)) return 'printing';
    return 'idle';
  }
  _prVal(id) { const R = this._R(); const x = this._hass.states[id]; const v = x ? parseFloat(x.state) : NaN; return R.opt[id] !== undefined && Date.now() - R.optAt < 8000 ? R.opt[id] : v; }
  _prStep(id, dir, st) {
    const h = this._hass; const x = h.states[id]; if (!x) return; const at = x.attributes || {}; const R = this._R();
    const base = this._prVal(id); if (!Number.isFinite(base)) return;
    const stp = st > 0 ? st : Math.max(5, parseFloat(at.step) || 1); let v = base + dir * stp;
    const mn = parseFloat(at.min); const mx = parseFloat(at.max); if (Number.isFinite(mn)) v = Math.max(mn, v); if (Number.isFinite(mx)) v = Math.min(mx, v);
    if (v === base) return;
    if (Date.now() - R.optAt >= 8000) R.opt = {};
    R.opt[id] = v; R.optAt = Date.now();
    h.callService('number', 'set_value', { entity_id: id, value: v });
  }
  _printClick(t, act) {
    const R = this._R(); const h = this._hass; const k = t.dataset.k;
    switch (act) {
      case 'pr-btn': {
        const X = this._prX(); const ph = this._prPhase(X.st); const run = ph === 'printing' || ph === 'paused';
        const sure = (key) => {
          if (R.cf === key && Date.now() - R.cfAt < 4000) { R.cf = ''; return true; }
          R.cf = key; R.cfAt = Date.now();
          setTimeout(() => { if (R.cf === key && Date.now() - R.cfAt >= 3900) { R.cf = ''; this._sig = ''; this._render(); } }, 4000);
          return false;
        };
        if (k === 'power') {
          if (!X.plug) return false; const on = h.states[X.plug].state === 'on';
          if (on && run && !sure('power')) return true;
          R.cf = ''; h.callService('switch', on ? 'turn_off' : 'turn_on', { entity_id: X.plug }); return true;
        }
        if (k === 'light') { if (X.light) h.callService('light', 'toggle', { entity_id: X.light }); return true; }
        if (['stop', 'motors', 'retract'].includes(k) && !sure(k)) return true;
        /* Bewegen und Heizen nur im Stillstand: ein Druck läuft sonst in die Achsen */
        if (/^(j[xyz]_[mp]|home_|motors)/.test(k) && run) return true;
        if (['drystart', 'retract'].includes(k) && run) return true;
        const id = X[k]; R.cf = ''; if (id) h.callService('button', 'press', { entity_id: id }); return true;
      }
      case 'pr-adj': this._prStep(t.dataset.id, Number(t.dataset.d), Number(t.dataset.st)); return true;
      case 'pr-sel': { const id = t.dataset.id; if (id && t.dataset.v) h.callService('select', 'select_option', { entity_id: id, option: t.dataset.v }); return true; }
      case 'pr-sw': { const id = t.dataset.id; if (id) h.callService('switch', 'toggle', { entity_id: id }); return true; }
      case 'pr-axes': R.axes = !R.axes; return true;
      case 'pr-full': this._set.size.printer = 'f'; this._save(); return true;
      case 'pr-info': this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: t.dataset.id }, bubbles: true, composed: true })); return false;
      default: return false;
    }
  }
  _printerHtml() {
    const h = this._hass; const X = this._prX(); const R = this._R();
    if (!X.st && !X.plug) return '';
    const size = this._set.size.printer || 'f'; const full = size === 'f';
    const plugOn = X.plug ? h.states[X.plug].state === 'on' : true;
    const offline = !!(X.online && h.states[X.online].state === 'off');
    const ph = !plugOn ? 'off' : offline ? 'offline' : this._prPhase(X.st);
    const M = { printing: ['Druckt', 'mdi:printer-3d-nozzle', 's-bl'], paused: ['Pausiert', 'mdi:pause-circle', 's-wn'], error: ['Fehler oder abgebrochen', 'mdi:alert-circle', 's-bd'], done: ['Druck fertig', 'mdi:check-circle', 's-ok'], idle: ['Bereit', 'mdi:printer-3d', 's-ok'], offline: ['Offline', 'mdi:lan-disconnect', 's-wn'], off: ['Ausgeschaltet', 'mdi:power-plug-off', ''] }[ph];
    const run = ph === 'printing' || ph === 'paused';
    const ok = (id) => !!id && this._ok(h.states[id]);
    const prog = X.prog !== null ? Math.max(0, Math.min(100, X.prog)) : null;
    const big = run && prog !== null ? `<div class="big" data-act="pr-info" data-id="${X.progId}">${Math.round(prog)} %</div>` : '';
    const sub = [];
    if (run) {
      const ly = X.layer && X.layers ? `${Math.round(this._num(X.layer) ?? 0)} / ${Math.round(this._num(X.layers) ?? 0)}` : '';
      if (ly) sub.push(`Layer ${ly}`);
      if (X.left !== null) {
        sub.push(`noch ${this._fmtMin(X.left)}`);
        const ed = ok(X.eta) ? new Date(h.states[X.eta].state) : null; const end = ed && !isNaN(ed) ? ed : new Date(Date.now() + X.left * 60000);
        sub.push(`fertig ca. ${end.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`);
      }
      const el = ok(X.elapsed) ? this._dur(h.states[X.elapsed]) : null; if (el !== null && el > 0) sub.push(`seit ${this._fmtMin(el)}`);
    }
    const head = `<div class="pool-hd"><div class="ib"><ha-icon icon="${M[1]}"></ha-icon></div><div class="tt"><b>3D-Drucker</b><span class="${M[2]}">${M[0]}</span></div>${big}</div>`;
    const job = run && ok(X.job) ? `<div class="prn-job" data-act="pr-info" data-id="${X.job}">${esc(h.states[X.job].state)}</div>` : '';
    const bar = run && prog !== null ? `<div class="bar prn-bar"><i style="width:${Math.round(prog)}%"></i></div>` : '';
    const info = sub.length ? `<div class="prn-t">${sub.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : '';
    const wn = (ic, txt, id) => `<div class="dverr" style="margin-top:12px"${id ? ` data-act="pr-info" data-id="${id}"` : ''}><ha-icon icon="${ic}"></ha-icon><div>${esc(txt)}</div></div>`;
    let banners = '';
    if (plugOn && !offline) {
      if (ph === 'error' || (X.failed && h.states[X.failed].state === 'on')) banners += wn('mdi:alert-circle', `Druck fehlgeschlagen oder abgebrochen${ok(X.err) ? `: ${h.states[X.err].state}` : ''}`, X.err || X.failed);
      if (X.short && h.states[X.short].state === 'on') banners += wn('mdi:spool', 'Filament reicht nicht für den Auftrag', X.short);
    }
    const temp = (ic, l, cur, tgt, id, col) => cur === null && tgt === null ? '' : `<div class="pool-chip" data-act="pr-info" data-id="${id}"><small>${l}</small><b><ha-icon icon="${ic}" style="color:${col}"></ha-icon> ${cur !== null ? `${this._de(cur, 0)}°` : '--'}${tgt !== null && tgt > 0 ? ` <i>/ ${this._de(tgt, 0)}°</i>` : ''}</b></div>`;
    const tn = this._prVal(X.nozt), tb = this._prVal(X.bedt);
    const chv = ok(X.chamber) ? parseFloat(h.states[X.chamber].state) : NaN;
    const chm = Number.isFinite(chv) && chv > 0 ? `<div class="pool-chip" data-act="pr-info" data-id="${X.chamber}"><small>Kammer</small><b><ha-icon icon="mdi:thermometer" style="color:#31bfca"></ha-icon> ${this._de(chv, 0)}°</b></div>` : '';
    const temps = plugOn ? `<div class="pool-chips prn-ch">${temp('mdi:printer-3d-nozzle-heat', 'Düse', X.nozzle, Number.isFinite(tn) ? tn : null, this._xid('printer_nozzle') || X.nozt, '#ef6569')}${temp('mdi:radiator', 'Bett', X.bed, Number.isFinite(tb) ? tb : null, this._xid('printer_bed') || X.bedt, '#ffad45')}${chm}</div>` : '';
    const CF = { stop: 'Wirklich stoppen?', power: 'Wirklich ausschalten?', motors: 'Wirklich freigeben?', retract: 'Wirklich zurückziehen?' };
    const btn = (key, ic, txt, cls) => { const cf = R.cf === key; return `<button class="pool-btn ${cls}${cf ? ' cf' : ''}" data-act="pr-btn" data-k="${key}"><ha-icon icon="${cf ? 'mdi:help-circle' : ic}"></ha-icon>${cf ? CF[key] || 'Sicher?' : txt}</button>`; };
    const acts = [];
    if (plugOn && ph === 'printing' && X.pause) acts.push(btn('pause', 'mdi:pause', 'Pause', 'prn-pa'));
    if (plugOn && ph === 'paused' && X.resume) acts.push(btn('resume', 'mdi:play', 'Fortsetzen', 'prn-re'));
    if (plugOn && run && X.stop) acts.push(btn('stop', 'mdi:stop', 'Stopp', 'prn-st'));
    if (plugOn && !offline && ok(X.light)) { const lo = h.states[X.light].state === 'on'; acts.push(btn('light', lo ? 'mdi:lightbulb-on' : 'mdi:lightbulb-outline', lo ? 'Licht aus' : 'Licht an', lo ? 'sel' : 'alt')); }
    if (X.plug) acts.push(btn('power', 'mdi:power', plugOn ? 'Ausschalten' : 'Einschalten', plugOn ? 'alt' : 'sel'));
    const actHtml = acts.length ? `<div class="prn-act">${acts.join('')}</div>` : '';
    /* Druckgeschwindigkeit: Leise, Standard, Sport; die Integration bietet die Auswahl nur während eines Auftrags an */
    const spd = plugOn && ok(X.speed) && (h.states[X.speed].attributes.options || []).length ? (() => {
      const sp = h.states[X.speed]; const L = { silent: 'Leise', quiet: 'Leise', standard: 'Standard', sport: 'Sport' };
      return `<div class="prn-sp"><small>Geschwindigkeit</small><div>${sp.attributes.options.map((o) => `<button class="pool-btn ${sp.state === o ? 'sel' : 'alt'}" data-act="pr-sel" data-id="${X.speed}" data-v="${esc(o)}">${esc(L[norm(o)] || o)}</button>`).join('')}</div></div>`;
    })() : '';
    const camSt = X.cam && h.states[X.cam]; const camPic = camSt && camSt.state !== 'unavailable' && camSt.attributes.entity_picture;
    const cam = camPic && plugOn && (full || run) ? `<div class="prn-cam" data-act="pr-info" data-id="${X.cam}"><img data-b="${esc(camPic)}" src="${esc(camPic)}" alt=""></div>` : '';
    if (!full) return `<div class="pool prn">${head}${job}${bar}${info}${banners}${temps}${cam}${spd}${actHtml}<div class="pool-in"><button class="pool-btn" data-act="pr-full">Alle Funktionen</button></div></div>`;
    const wv = X.plugw ? parseFloat(h.states[X.plugw].state) : NaN;
    const wTxt = !Number.isFinite(wv) ? '--' : Math.abs(wv) >= 1000 ? `${this._de(wv / 1000, 2)}<i>kW</i>` : `${this._de(wv, 0)}<i>W</i>`;
    const box = (ic, col, l, v, id) => `<div class="prn-box"${id ? ` data-act="pr-info" data-id="${id}"` : ''}><div class="i"><ha-icon icon="${ic}" style="color:${col}"></ha-icon></div><div><small>${l}</small><b>${v}</b></div></div>`;
    const stat = (X.plug || X.plugw) ? `<div class="prn-2">${X.plug ? box(plugOn ? 'mdi:power-plug' : 'mdi:power-plug-off', plugOn ? '#63d17a' : '#9a9a9a', 'Strom', plugOn ? 'EIN' : 'AUS', X.plug) : ''}${X.plugw ? box('mdi:lightning-bolt', '#f6cc59', 'Verbrauch', wTxt, X.plugw) : ''}</div>` : '';
    const ctl = (ic, col, l, id, fmt, adj, st) => {
      if (!id) return ''; const v = adj ? this._prVal(id) : parseFloat(h.states[id].state); const okv = Number.isFinite(v);
      const sp = adj && plugOn ? `<div class="sp"><button data-act="pr-adj" data-id="${id}" data-d="-1" data-st="${st || 0}" aria-label="weniger">−</button><button data-act="pr-adj" data-id="${id}" data-d="1" data-st="${st || 0}" aria-label="mehr">+</button></div>` : '';
      return `<div class="prn-c"><ha-icon icon="${ic}" style="color:${col}"></ha-icon><b data-act="pr-info" data-id="${id}">${okv ? fmt(v) : '--'}</b><small>${l}</small>${sp}</div>`;
    };
    const mat = (v) => (v >= 1000 ? `${this._de(v / 1000, 2)}<i>m</i>` : `${this._de(v, 0)}<i>${esc((X.mat && h.states[X.mat].attributes.unit_of_measurement) || 'mm')}</i>`);
    const pct = (v) => `${Math.round(v)}<i>%</i>`;
    const live = (id) => (ok(id) ? id : null);
    const ctls = [ctl('mdi:radiator', '#ffad45', 'Bett soll', X.bedt, (v) => `${Math.round(v)}<i>°C</i>`, true), ctl('mdi:printer-3d-nozzle-heat', '#ef6569', 'Düse soll', X.nozt, (v) => `${Math.round(v)}<i>°C</i>`, true), ctl('mdi:speedometer', '#31bfca', 'Speed', X.tune, (v) => `${Math.round(v)}<i>%</i>`, true),
      ctl('mdi:fan', '#31bfca', 'Lüfter', live(X.fan), pct, true), ctl('mdi:fan-plus', '#6fa8ff', 'Zusatzlüfter', live(X.aux), pct, true), ctl('mdi:fan-speed-1', '#8bd3a8', 'Kammerlüfter', live(X.boxfan), (v) => `${Math.round(v)}`, true, 1),
      ctl('mdi:spool', '#ba8ce0', 'Material', X.mat, mat, false)].join('');
    const ctlHtml = ctls ? `<div class="prn-4">${ctls}</div>` : '';
    /* ACE: Fächer mit Farbe, Material und geschätzter Restmenge, geladenes Fach hervorgehoben */
    const loaded = ok(X.aceload) ? parseInt(h.states[X.aceload].state, 10) : null;
    const slots = [1, 2, 3, 4].map((n) => {
      const sl = X[`ace${n}`] && h.states[X[`ace${n}`]]; if (!sl) return '';
      const live2 = this._ok(sl); const a = sl.attributes || {}; let bg = '';
      if (live2 && Array.isArray(a.colors_hex) && a.colors_hex.length > 1) bg = `background:linear-gradient(135deg,${a.colors_hex.map((c) => esc(c)).join(',')})`;
      else if (live2) { const c = kxColor(sl); if (c) bg = `background:${c}`; }
      const pp = X[`acep${n}`] && this._ok(h.states[X[`acep${n}`]]) ? parseFloat(h.states[X[`acep${n}`]].state) : NaN;
      return `<div class="${loaded === n ? 'on' : ''}" data-act="pr-info" data-id="${sl.entity_id}"><i style="${bg}"></i><small>${live2 ? esc(sl.state) : '–'}${Number.isFinite(pp) ? ` · ~${Math.round(pp)} %` : ''}</small></div>`;
    }).join('');
    const aceChips = [];
    if (ok(X.acet) && parseFloat(h.states[X.acet].state) > 0) aceChips.push(`<div class="pool-chip" data-act="pr-info" data-id="${X.acet}"><small>ACE Temperatur</small><b>${this._de(parseFloat(h.states[X.acet].state), 0)} °C</b></div>`);
    if (ok(X.aceh)) aceChips.push(`<div class="pool-chip" data-act="pr-info" data-id="${X.aceh}"><small>ACE Feuchte</small><b>${this._de(parseFloat(h.states[X.aceh].state), 0)} %</b></div>`);
    /* Trocknen: läuft die Trocknung, gibt es Restzeit und Stopp; sonst Temperatur, Dauer und Start (nicht während eines Drucks) */
    const drying = !!X.dry && h.states[X.dry].state === 'on';
    const dryOn = plugOn && !offline && (X.drystart || X.drystop || X.dry);
    let dry = '';
    if (dryOn && drying) {
      const dr = ok(X.dryrem) ? this._dur(h.states[X.dryrem]) : null; const dt = ok(X.drytgt) ? parseFloat(h.states[X.drytgt].state) : NaN;
      dry = `<div class="prn-dry"><ha-icon icon="mdi:air-filter"></ha-icon><div><b>Trocknet</b><span>${[dr !== null ? `noch ${this._fmtMin(dr)}` : '', Number.isFinite(dt) && dt > 0 ? `Ziel ${this._de(dt, 0)} °C` : ''].filter(Boolean).join(' · ')}</span></div></div>${X.drystop ? `<div class="prn-act">${btn('drystop', 'mdi:stop', 'Trocknen stoppen', 'alt')}</div>` : ''}`;
    } else if (dryOn && !run && X.drystart) {
      dry = `<div class="prn-4 prn-d2">${ctl('mdi:thermometer', '#ffad45', 'Trocknen °C', X.drytmp, (v) => `${Math.round(v)}<i>°C</i>`, true, 5)}${ctl('mdi:timer-outline', '#31bfca', 'Dauer', X.drydur, (v) => hmMin(Math.round(v)), true, 30)}</div><div class="prn-act">${btn('drystart', 'mdi:air-filter', 'Trocknung starten', 'sel')}</div>`;
    }
    const sw = (id, l, ic) => (ok(id) ? `<button class="pool-btn ${h.states[id].state === 'on' ? 'sel' : 'alt'}" data-act="pr-sw" data-id="${id}"><ha-icon icon="${ic}"></ha-icon>${l}</button>` : '');
    const aceActs = [plugOn && !run && !offline && X.retract ? btn('retract', 'mdi:arrow-collapse-up', 'Filament zurückziehen', 'alt') : '', sw(X.refill, 'Nachfüllen bei leerer Spule', 'mdi:autorenew'), sw(X.ai, 'KI-Fehlererkennung', 'mdi:robot-outline')].filter(Boolean).join('');
    const ace = slots || dry || aceChips.length ? `<div class="prn-sec"><small>Filament (ACE)</small>${slots ? `<div class="kxs">${slots}</div>` : ''}${aceChips.length ? `<div class="pool-chips prn-ch">${aceChips.join('')}</div>` : ''}${dry}</div>` : '';
    const swHtml = aceActs ? `<div class="prn-act prn-sw">${aceActs}</div>` : '';
    /* Achsen: nur im Stillstand und hinter einem Schalter, damit nichts versehentlich fährt */
    let axes = '';
    if (plugOn && !offline && !run && X.home_all) {
      const jb = (key, l) => (X[key] ? `<button class="pool-btn alt" data-act="pr-btn" data-k="${key}">${l}</button>` : '');
      const st = ok(X.step) ? h.states[X.step] : null;
      const steps = st ? `<div class="prn-sp"><small>Schrittweite</small><div>${(st.attributes.options || []).map((o) => `<button class="pool-btn ${st.state === o ? 'sel' : 'alt'}" data-act="pr-sel" data-id="${X.step}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>` : '';
      const body = R.axes ? `<div class="prn-sec"><div class="dverr"><ha-icon icon="mdi:alert-outline"></ha-icon><div>Erst referenzieren, dann bewegen. Druckkopf dabei im Auge behalten.</div></div>
        <div class="prn-act">${jb('home_all', 'Alle referenzieren')}${jb('home_xy', 'X und Y')}${jb('home_z', 'Z')}${X.motors ? btn('motors', 'mdi:engine-off', 'Motoren frei', 'alt') : ''}</div>${steps}
        <div class="prn-jog">${jb('jx_m', 'X −')}${jb('jx_p', 'X +')}${jb('jy_m', 'Y −')}${jb('jy_p', 'Y +')}${jb('jz_m', 'Z −')}${jb('jz_p', 'Z +')}</div></div>` : '';
      axes = `<div class="prn-act"><button class="pool-btn alt" data-act="pr-axes"><ha-icon icon="mdi:axis-arrow"></ha-icon>${R.axes ? 'Achsen ausblenden' : 'Achsen und Referenzfahrt'}</button></div>${body}`;
    }
    const chip = (l, v, id) => `<div class="pool-chip" data-act="pr-info" data-id="${id}"><small>${l}</small><b>${v}</b></div>`;
    const stx = (id) => h.states[id];
    const chips = [];
    if (X.boxt && this._ok(stx(X.boxt))) chips.push(chip('Gehäuse', `${this._de(parseFloat(stx(X.boxt).state), 1)} °C`, X.boxt));
    if (X.boxh && this._ok(stx(X.boxh))) chips.push(chip('Luftfeuchte', `${this._de(parseFloat(stx(X.boxh).state), 0)} %`, X.boxh));
    if (X.time && !X.tott && this._ok(stx(X.time))) { const d = this._dur(stx(X.time)); chips.push(chip('Druckzeit', d !== null ? this._fmtMin(d) : esc(`${stx(X.time).state} ${stx(X.time).attributes.unit_of_measurement || ''}`.trim()), X.time)); }
    const gen = (l, id, d) => { if (ok(id)) chips.push(chip(l, this._dvVal(stx(id), d), id)); };
    gen('Letzter Auftrag', X.cost, 2); gen('Filamentkosten', X.costt, 2); gen('Düsenverschleiß', X.wear, 0); gen('Drucke gesamt', X.count, 0); gen('Druckzeit gesamt', X.tott, 0); gen('Material gesamt', X.matt, 1); gen('Filamentbestand', X.stock, 0);
    if (X.fw && stx(X.fw).state === 'on') chips.push(chip('Drucker-Firmware', 'Update verfügbar', X.fw));
    if (X.acefw && stx(X.acefw).state === 'on') chips.push(chip('ACE-Firmware', 'Update verfügbar', X.acefw));
    const pv = X.prev && this._ok(stx(X.prev)) && stx(X.prev).attributes.entity_picture;
    const prev = pv ? `<div class="prn-pv" data-act="pr-info" data-id="${X.prev}"><img src="${esc(pv)}" alt=""></div>` : '';
    return `<div class="pool prn">${head}${job}${bar}${info}${banners}${cam}${temps}${spd}${actHtml}${stat}${ctlHtml}${ace}${swHtml}${axes}${chips.length ? `<div class="pool-chips prn-ch">${chips.join('')}</div>` : ''}${prev}</div>`;
  }

  /* ---------- Aktionen ---------- */
  _click(e) {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const act = t.dataset.act; const id = t.dataset.id; const h = this._hass; const s = this._set;
    if (act === 'noop') return;
    e.stopPropagation();
    if (Date.now() - (this._dgAt || 0) < 450) return;
    if (this._edit && ['info', 'toggle', 'vstart', 'vdock', 'vlocate', 'vfan', 'qrun', 'knum', 'drp', 'dro', 'drm', 'drc', 'apl', 'apv', 'gotoroom', 'evall', 'heatall', 'lights'].includes(act)) return;
    if (act.startsWith('pr-')) { if (this._edit) return; if (this._printClick(t, act)) { this._sig = ''; this._render(); } return; }
    if (act.startsWith('pl-')) { if (this._edit) return; if (this._poolClick(t, act)) { this._sig = ''; this._render(); } return; }
    if (act.startsWith('fp-')) { if (this._edit) return; if (this._fpClick(t, act)) { this._sig = ''; this._render(); } return; }
    if (act.startsWith('mg-')) { if (this._edit) return; if (this._mgClick(t, act)) { this._sig = ''; this._render(); } return; }
    switch (act) {
      case 'nav': this._view = t.dataset.v; this._sheet = null; this._edit = false; this._live = null; break;
      case 'camlive': if (this._autoLive(id)) { this._camAuto.set(id, -1); this._live = null; break; } this._live = this._live === id ? null : id; clearTimeout(this._lvt); if (this._live) this._lvt = setTimeout(() => { this._live = null; this._sig = ''; this._render(); }, 120000); break;
      case 'floor': this._floor = id; this._area = null; break;
      case 'area': this._area = id; break;
      case 'ptz': if (!this._edit) this._ptzMove(t.dataset.d); return;
      case 'ptzcam': s.ptz.cam = id; this._save(); break;
      case 'info': this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: id }, bubbles: true, composed: true })); return;
      case 'toggle': {
        const d = dom(id);
        if (['light', 'switch', 'fan', 'input_boolean', 'humidifier'].includes(d)) h.callService('homeassistant', 'toggle', { entity_id: id });
        else if (d === 'cover') h.callService('cover', 'toggle', { entity_id: id });
        else if (d === 'scene' || d === 'script') h.callService(d, 'turn_on', { entity_id: id });
        else this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: id }, bubbles: true, composed: true }));
        return;
      }
      case 'vlocate': h.callService('vacuum', 'locate', { entity_id: id }); return;
      case 'vfan': h.callService('vacuum', 'set_fan_speed', { entity_id: id, fan_speed: t.dataset.v }); return;
      case 'adddv': this._sheet = 'dvadd'; break;
      case 'addcustroom': this._sheet = 'add'; this._q = ''; this._flt = 'all'; this._cust = true; break;
      case 'dvtype': {
        this._dvT = t.dataset.k; const tp0 = DEVTPL[this._dvT];
        /* Karten ohne eigene Entität (z. B. Wichtel) werden sofort angelegt, als Platzhalter dient eine immer vorhandene Entität */
        if (tp0 && tp0.solo && this._hass.states[tp0.solo]) {
          const iv0 = { id: `dv${Date.now().toString(36)}`, type: this._dvT, main: tp0.solo, map: {}, title: '' };
          s.devices.push(iv0); this._placeNew(iv0.id); this._dvId = iv0.id; this._sheet = 'dv'; this._save(); break;
        }
        this._sheet = 'dvmain'; this._q = ''; break;
      }
      case 'elfstory': if (this._edit) return; this._elfOpen = !this._elfOpen; this._sig = ''; break;
      case 'buddytap': if (this._edit) return; this._budTap(); return;
      case 'buddyghost': if (this._edit) return; this._devSet('buddy', this._dev('buddy', 'on') === 'off' ? '' : 'off'); this._sig = ''; break;
      case 'bfsrefresh': if (this._edit) return; bfsLoad(this, true); return;
      case 'elfnext': if (this._edit) return; this._elfOff = (this._elfOff || 0) + 1; this._sig = ''; break;
      case 'dvnew': {
        const iv = { id: `dv${Date.now().toString(36)}`, type: this._dvT, main: id, map: {}, title: '' };
        s.devices.push(iv); this._placeNew(iv.id);
        this._dvId = iv.id; this._sheet = 'dv'; this._save(); break;
      }
      case 'dvpick': this._sheet = 'dvpick'; this._dvK = t.dataset.k; this._q = ''; break;
      case 'dvopt': {
        const iv = s.devices.find((x) => x.id === this._dvId); const tp = iv && DEVTPL[iv.type]; const o = tp && (tp.opts || []).find((x) => x.k === t.dataset.k);
        if (o) { const cur = dvOpt(iv, o.k); iv.opts = { ...(iv.opts || {}), [o.k]: o.bool ? (cur ? 0 : 1) : Math.max(o.min, Math.min(o.max, cur + Number(t.dataset.d))) }; this._save(); }
        break;
      }
      case 'dvset': {
        const iv = s.devices.find((x) => x.id === this._dvId);
        if (iv) { if (id) iv.map[t.dataset.k] = id; else delete iv.map[t.dataset.k]; this._save(); }
        this._sheet = 'dv'; break;
      }
      case 'dvdel': {
        const did = this._dvId; s.devices = s.devices.filter((x) => x.id !== did);
        delete s.size[did]; delete s.place[did]; s.hidden = s.hidden.filter((x) => x !== did);
        this._save(); this._sheet = null; break;
      }
      case 'vstart': h.callService('vacuum', h.states[id] && h.states[id].state === 'cleaning' ? 'pause' : 'start', { entity_id: id }); return;
      case 'knum': {
        const n = h.states[id]; if (!n) return;
        const cur = parseFloat(n.state); const mn = Number(n.attributes.min); const mx = Number(n.attributes.max);
        let v = t.dataset.v !== undefined ? Number(t.dataset.v) : (isNaN(cur) || cur <= 0 ? Number(t.dataset.s) || 0 : cur) + Number(t.dataset.d);
        if (t.dataset.v === undefined && Number(t.dataset.d) < 0 && v < 0) v = 0;
        v = Math.max(Number.isFinite(mn) ? mn : 0, Math.min(Number.isFinite(mx) ? mx : 300, v));
        h.callService('number', 'set_value', { entity_id: id, value: v }); return;
      }
      case 'sdt': {
        const n = h.states[id]; if (!n) return; const a = n.attributes;
        const mn = Number.isFinite(Number(a.min_temp)) ? Number(a.min_temp) : 5; const mx = Number.isFinite(Number(a.max_temp)) ? Number(a.max_temp) : 30;
        const cur = Number(a.temperature); const base = Number.isFinite(cur) ? cur : Number(a.current_temperature);
        if (!Number.isFinite(base)) return;
        const v = Math.round(Math.max(mn, Math.min(mx, base + Number(t.dataset.d))) * 10) / 10;
        h.callService('climate', 'set_temperature', { entity_id: id, temperature: v }); return;
      }
      case 'dvfold': { const iv = s.devices.find((x) => x.id === id); if (!iv) return; const o = this._dvOpen || (this._dvOpen = {}); o[id] = !dvFoldOpen(this, iv); this._sig = ''; this._render(); return; }
      case 'drp': { /* Dreo Ventilator: Stufe ± (unter 1 % = aus) */
        const n = h.states[id]; if (!n) return; const cur = Number(n.attributes.percentage) || 0;
        const v = Math.max(0, Math.min(100, cur + Number(t.dataset.d)));
        if (v <= 0) h.callService('fan', 'turn_off', { entity_id: id }); else h.callService('fan', 'set_percentage', { entity_id: id, percentage: v }); return;
      }
      case 'dro': { const n = h.states[id]; if (!n) return; h.callService('fan', 'oscillate', { entity_id: id, oscillating: !n.attributes.oscillating }); return; }
      case 'drm': { /* Modus: Befeuchter = mode, Ventilator und Klima = Preset */
        const d = dom(id); if (d === 'humidifier') h.callService('humidifier', 'set_mode', { entity_id: id, mode: t.dataset.v });
        else if (d === 'fan' || d === 'climate') h.callService(d, 'set_preset_mode', { entity_id: id, preset_mode: t.dataset.v }); return;
      }
      case 'apl': { const n = h.states[id]; if (n) h.callService('media_player', n.state === 'playing' ? 'media_pause' : 'media_play', { entity_id: id }); return; }
      case 'apv': { const n = h.states[id]; if (!n) return; const cur = Number(n.attributes.volume_level); const v = Math.round(Math.max(0, Math.min(1, (Number.isFinite(cur) ? cur : 0) + Number(t.dataset.d))) * 100) / 100; h.callService('media_player', 'volume_set', { entity_id: id, volume_level: v }); return; }
      case 'drc': h.callService('climate', 'set_hvac_mode', { entity_id: id, hvac_mode: t.dataset.v }); return;
      case 'sdm': { const n = h.states[id]; if (!n) return; h.callService('climate', 'set_hvac_mode', { entity_id: id, hvac_mode: n.state === 'off' ? 'heat' : 'off' }); return; }
      case 'vdock': h.callService('vacuum', 'return_to_base', { entity_id: id }); return;
      case 'rsens': this._sheet = 'rs'; this._rsArea = id; break;
      case 'rspick': { const r = s.roomSensors[this._rsArea] || (s.roomSensors[this._rsArea] = {}); if (id) r[t.dataset.k] = id; else delete r[t.dataset.k]; this._save(); break; }
      case 'alerts': this._sheet = 'alerts'; break;
      case 'warns': this._sheet = 'warns'; break;
      case 'chips': this._sheet = 'chips'; break;
      case 'fx': this._sheet = 'fx'; break;
      case 'fxg': { const f = s.fx; const k = t.dataset.k; if (k === 'level') f.level = FX_LEVELS[(FX_LEVELS.findIndex((l) => l[1] === f.level) + 1) % FX_LEVELS.length][1]; else f[k] = !f[k]; this._save(); break; }
      case 'fxm': { const e = s.fx.e[t.dataset.k]; const L = t.dataset.k === 'weather' ? FX_WMODES : FX_MODES; e.m = L[(L.indexOf(e.m) + 1) % L.length]; this._save(); break; }
      case 'fxd': { const e = s.fx.e[t.dataset.k]; e.d = FX_DURS[(FX_DURS.indexOf(e.d) + 1) % FX_DURS.length]; this._save(); break; }
      case 'door': this._sheet = 'door'; break;
      case 'dbcam': this._sheet = 'dbcam'; break;
      case 'dbsetcam': s.door.cam = id; this._save(); this._sheet = 'door'; break;
      case 'dbsecs': { const L = [15, 30, 60, 120]; s.door.secs = L[(L.indexOf(s.door.secs) + 1) % L.length]; this._save(); break; }
      case 'dbadd': this._dbk = t.dataset.k; this._q = ''; this._sheet = 'dbpick'; break;
      case 'dbtog': { const l = s.door[this._dbk]; s.door[this._dbk] = l.includes(id) ? l.filter((x) => x !== id) : [...l, id]; this._save(); this._fillList(); return; }
      case 'dbdel': s.door[t.dataset.k] = s.door[t.dataset.k].filter((x) => x !== id); this._save(); break;
      case 'dbback': this._sheet = 'door'; break;
      case 'dbtest': this._sheet = null; this._doorShow('', 'bell'); break;
      case 'dbclose': this._doorHide(true); return;
      case 'dbopen': this._doorHide(); this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: id }, bubbles: true, composed: true })); return;
      case 'hc': this._sheet = 'hc'; break;
      case 'camw': { const o = [0, ...BLOCK_W.map((x) => x[0])]; const nx = o[(o.indexOf(this._camW(id)) + 1) % o.length]; s.camW = s.camW || {}; if (nx) s.camW[id] = nx; else delete s.camW[id]; this._save(); break; }
      case 'hcam': s.homeCams = s.homeCams.includes(id) ? s.homeCams.filter((x) => x !== id) : [...s.homeCams, id]; this._save(); break;
      case 'src': this._sheet = 'src'; this._ac = null; break;
      case 'srcpick': this._sheet = 'srcpick'; this._sk = t.dataset.k; this._q = ''; break;
      case 'srcset': { const k = t.dataset.k; if (id) s.sources[k] = id; else delete s.sources[k]; this._save(); this._ac = null; this._sheet = 'src'; break; }
      case 'chip': s.chips[t.dataset.k] = !this._chipOn(t.dataset.k); this._save(); break;
      case 'trav': this._sheet = 'trav'; break;
      case 'lights': this._sheet = 'lights'; break;
      case 'lightsoff': h.callService('light', 'turn_off', { entity_id: (this._byDomain().light || []).filter((x) => x.state === 'on').map((x) => x.entity_id) }); this._sheet = null; break;
      case 'adv': {
        const n = Number(id); if (!(n >= 1 && n <= 24)) return;
        h.callService('script', 'advent_oeffnen', { tag: n });
        if (this._advOk(n)) { this._advN = n; this._sheet = 'advent'; } else { t.classList.add('lock'); return; }
        break;
      }
      case 'advagain': h.callService('script', 'advent_oeffnen', { tag: this._advN }); return;
      case 'advfound': h.callService('script', 'advent_gefunden', { tag: this._advN }); break;
      case 'close': this._sheet = null; break;
      case 'seclog': this._sheet = 'seclog'; this._slLoad(false); break;
      case 'slreload': this._slLoad(true); break;
      case 'lst': this._lstK = t.dataset.k; this._sheet = 'lst'; break;
      case 'cat': s.alerts[t.dataset.k] = !s.alerts[t.dataset.k]; this._save(); break;
      case 'hide': if (!s.excludeEntities.includes(id)) s.excludeEntities.push(id); this._save(); break;
      case 'snooze': s.snooze[id] = Date.now() + 3600000; this._save(); break;
      case 'unsnooze': delete s.snooze[id]; this._save(); break;
      case 'ntf': { const k = t.dataset.k; const o = this._ntfOpts(k); const cur = k === 'min' ? s.notify.min : s.notify[k]; s.notify[k] = o[(Math.max(0, o.indexOf(cur)) + 1) % o.length]; this._ntAt = 0; this._save(); break; }
      case 'unhide': s.excludeEntities = s.excludeEntities.filter((x) => x !== id); this._save(); break;
      case 'add': this._sheet = 'add'; this._q = ''; this._flt = 'all'; this._cust = false; this._chipMode = false; break;
      case 'chipadd': this._sheet = 'add'; this._q = ''; this._flt = 'all'; this._only = false; this._chipMode = true; break;
      case 'resetmine': this._resetMine(); break;
      case 'roomact': this._roomAct = !this._roomAct; break;
      case 'rmlight': { const l = this._areaEnts(id).filter((x) => dom(x.entity_id) === 'light'); h.callService('light', l.some((x) => x.state === 'on') ? 'turn_off' : 'turn_on', { entity_id: l.map((x) => x.entity_id) }); break; }
      case 'rmcover': { const c = this._areaEnts(id).filter((x) => dom(x.entity_id) === 'cover'); h.callService('cover', c.some((x) => x.state !== 'closed') ? 'close_cover' : 'open_cover', { entity_id: c.map((x) => x.entity_id) }); break; }
      case 'ascust': this._cust = !this._cust; break;
      case 'size': { const cur = t.dataset.d || 's'; s.size[id] = SIZES[(SIZES.indexOf(cur) + 1) % SIZES.length]; this._save(); break; }
      case 'placeopen': this._sheet = 'place'; this._plId = id; break;
      case 'placeset': s.place[this._plId] = t.dataset.p; this._save(); this._sheet = null; break;
      case 'regpick': this._sheet = 'regpick'; break;
      case 'regset': s.place[id] = `area:${this._area}`; this._save(); this._sheet = null; break;
      case 'quick': this._sheet = 'quick'; this._q = ''; break;
      case 'qtog': s.quick = s.quick.includes(id) ? s.quick.filter((x) => x !== id) : [...s.quick, id]; this._save(); this._fillList(); return;
      case 'qdel': s.quick = s.quick.filter((x) => x !== id); delete s.qhl[id]; this._save(); break;
      case 'qhlset': this._vk = { kind: 'qhl', id }; this._sheet = 'vispick'; this._q = ''; break;
      case 'qrun': {
        if (id === '__alloff') h.callService('light', 'turn_off', { entity_id: 'all' });
        else { const d = dom(id); if (d === 'button' || d === 'input_button') h.callService(d, 'press', { entity_id: id }); else h.callService(d, 'turn_on', { entity_id: id }); }
        t.classList.add('ok'); setTimeout(() => t.classList.remove('ok'), 1200); return;
      }
      case 'ign': if (!s.ignore.includes(id)) s.ignore.push(id); this._bd = null; this._save(); break;
      case 'ignclear': s.ignore = []; this._bd = null; this._save(); break;
      case 'battmore': this._battMore = !this._battMore; break;
      case 'bl': { const Lm = [10, 15, 20, 30]; s.battLimit = Lm[(Lm.indexOf(s.battLimit) + 1) % Lm.length]; this._bd = null; this._save(); break; }
      case 'cc': if (s.embeds.some((x) => x.id === id)) { this._sheet = 'emb'; this._embId = id; } else if (s.devices.some((x) => x.id === id)) { this._sheet = 'dv'; this._dvId = id; } else { this._sheet = 'cc'; this._ccId = id; } break;
      case 'addemb': {
        const eid = `em${Date.now().toString(36)}`;
        s.embeds.push({ id: eid, yaml: '' });
        this._placeNew(eid);
        this._sheet = 'emb'; this._embId = eid; this._save(); break;
      }
      case 'embsize': s.size[this._embId] = t.dataset.k; this._save(); break;
      case 'embdel': { const eid = this._embId; s.embeds = s.embeds.filter((x) => x.id !== eid); delete s.size[eid]; delete s.place[eid]; s.hidden = s.hidden.filter((x) => x !== eid); this._save(); this._sheet = null; break; }
      case 'cckind': { const cu = s.custom.find((x) => x.id === this._ccId); if (cu) { cu.kind = t.dataset.k; this._save(); } break; }
      case 'cchrs': { const cu = s.custom.find((x) => x.id === this._ccId); if (cu) { cu.hours = Number(t.dataset.k); this._save(); } break; }
      case 'ccdel': { const cid = this._ccId; s.custom = s.custom.filter((x) => x.id !== cid); delete s.size[cid]; delete s.place[cid]; s.hidden = s.hidden.filter((x) => x !== cid); this._save(); this._sheet = null; break; }
      case 'flt': this._flt = t.dataset.k; this._render(); return;
      case 'onlyact': this._only = !this._only; this._render(); return;
      case 'pick': {
        if (this._chipMode) {
          if (!s.pinned.some((p) => p.entity === id)) s.pinned.push({ entity: id, only: this._only });
          this._chipMode = false; this._only = false; this._sheet = 'chips'; this._save(); break;
        }
        {
          const st = h.states[id]; const d = dom(id); const num = st && !isNaN(parseFloat(st.state));
          const cid = `cu${Date.now().toString(36)}`;
          s.custom.push({ id: cid, entity: id, kind: ['light', 'switch', 'fan', 'input_boolean', 'humidifier', 'cover'].includes(d) ? 'toggle' : num ? 'spark' : 'value', hours: 24, title: '' });
          this._placeNew(cid);
          this._sheet = 'cc'; this._ccId = cid; this._cust = false; this._save(); break;
        }
      }
      case 'ponly': { const q = s.pinned.find((x) => x.entity === id); if (q) q.only = !q.only; this._save(); break; }
      case 'unpin': s.pinned = s.pinned.filter((p) => p.entity !== id); this._save(); break;
      case 'edit': this._edit = !this._edit; break;
      case 'look': this._sheet = 'look'; break;
      case 'evall': this._sheet = 'events'; break;
      case 'gotoroom': this._view = 'rooms'; this._floor = t.dataset.f; this._area = id; this._sheet = null; this._edit = false; break;
      case 'xmore': { this._exp = this._exp || new Set(); if (this._exp.has(id)) this._exp.delete(id); else this._exp.add(id); break; }
      case 'tabtog': { const k = t.dataset.k; if (k && k.length <= 130) { s.look.tab[k] = s.look.tab[k] === 'x' ? 'an' : 'x'; this._save(); } break; }
      case 'tabset': { const k = t.dataset.k; const v = t.dataset.v; if (k && k.length <= 130 && TAB_SIDES.some((x) => x[0] === v)) { s.look.tab[k] = v; this._save(); } break; }
      case 'lkpre': { const pr = LOOK_PRESETS[t.dataset.k]; if (pr) { Object.assign(s.look, pr); if (pr.theme === 'studio') { studioLayout(s.look); s.look.calm = 0; } } this._save(); break; }
      case 'lk': { const k = t.dataset.k; if (['layout', 'theme', 'radius', 'cards', 'gap', 'font', 'anim'].includes(k)) { s.look[k] = t.dataset.v; this._save(); } else if (k === 'statusStyle' && ['bar', 'rings', 'orb', 'text'].includes(t.dataset.v)) { s.look[k] = t.dataset.v; this._save(); } break; }
      case 'dev': { const k = t.dataset.k; const v = t.dataset.v; const ok = { scale: ['auto', '80', '90', '100', '110', '120'], nav: ['bottom', 'side'], idle: ['0', '120', '600'], layout: ['auto', 'std', 'tab'] }; if (ok[k] && ok[k].includes(v)) { this._devSet(k, v); this._applyDev(); if (k === 'layout' || k === 'scale') { this._sig = ''; this._render(); } } break; }
      case 'lkt': { const k = t.dataset.k; if (['showClock', 'showWeather', 'roomImg', 'roomHero', 'hideUnavail', 'roomBlocks'].includes(k)) { s.look[k] = !s.look[k]; this._save(); } break; }
      case 'lkclr': { const k = t.dataset.k; if (['accent', 'bg1', 'bg2'].includes(k)) { s.look[k] = ''; this._save(); } break; }
      case 'lkn': { const k = t.dataset.k; const mx = k === 'roomMax' ? 12 : k === 'evMax' ? 8 : 0; if (mx) { s.look[k] = Math.max(1, Math.min(mx, s.look[k] + Number(t.dataset.d))); this._save(); } break; }
      case 'lkblk': this._sheet = 'lkblk'; this._lkb = id; break;
      case 'lkcards': this._sheet = 'lkcards'; break;
      case 'lkcadd': this._lkAddCard(id); this._save(); break;
      case 'lkcdel': s.look.blocks = s.look.blocks.filter((b) => b.id !== id); if (s.order.lookb) s.order.lookb = s.order.lookb.filter((x) => x !== id); this._save(); if (this._sheet === 'lkblk') this._sheet = 'look'; break;
      case 'heatall': this._sheet = 'heat'; break;
      case 'kpiadd': { const k = t.dataset.k; if (KPI_DEF[k] && s.look.kpis.length < 8) { s.look.kpis.push({ k, id: '', title: '' }); this._save(); if (k === 'entity') { this._lkp = { i: s.look.kpis.length - 1 }; this._sheet = 'lkpick'; this._q = ''; } } break; }
      case 'kpidel': s.look.kpis.splice(Number(t.dataset.i), 1); this._save(); break;
      case 'kpimv': { const i = Number(t.dataset.i); const j = i + Number(t.dataset.d); const a = s.look.kpis; if (i >= 0 && j >= 0 && j < a.length) { [a[i], a[j]] = [a[j], a[i]]; this._save(); } break; }
      case 'kpisrc': this._lkp = { i: Number(t.dataset.i) }; this._sheet = 'lkpick'; this._q = ''; break;
      case 'lkset': { const x = s.look.kpis[this._lkp && this._lkp.i]; if (x) { x.id = id || ''; this._save(); } this._sheet = 'lkblk'; this._lkb = 'kpis'; break; }
      case 'blkw': { const b = s.look.blocks.find((x) => x.id === id); if (b) { const i = BLOCK_W.findIndex((x) => x[0] === b.w); b.w = BLOCK_W[(i + 1) % BLOCK_W.length][0]; this._save(); } break; }
      case 'blkon': { const b = s.look.blocks.find((x) => x.id === id); if (b) { b.on = !b.on; this._save(); } break; }
      case 'lkroom': s.look.rooms = s.look.rooms.includes(id) ? s.look.rooms.filter((x) => x !== id) : [...s.look.rooms, id]; this._save(); break;
      case 'lkrooms0': s.look.rooms = []; this._save(); break;
      case 'lkcal': s.look.cals = s.look.cals.includes(id) ? s.look.cals.filter((x) => x !== id) : [...s.look.cals, id]; this._evc = {}; this._save(); break;
      case 'lkcals0': s.look.cals = []; this._evc = {}; this._save(); break;
      case 'lkreset': s.look = mergeLook({}); delete s.order.lookb; this._save(); break;
      case 'publish': this._publish(); return;
      case 'mv': {
        const sc = t.dataset.s; const dd = Number(t.dataset.d);
        if (sc === 'pinned') {
          const i = s.pinned.findIndex((q) => q.entity === id); const j = i + dd;
          if (i >= 0 && j >= 0 && j < s.pinned.length) [s.pinned[i], s.pinned[j]] = [s.pinned[j], s.pinned[i]];
        } else {
          const ids = [...((this._ids && this._ids[sc]) || [])]; const i = ids.indexOf(id); const j = i + dd;
          if (i >= 0 && j >= 0 && j < ids.length) { [ids[i], ids[j]] = [ids[j], ids[i]]; s.order[sc] = ids; }
        }
        this._save(); break;
      }
      case 'vis': this._vid = id; this._sheet = 'vis'; break;
      case 'visg': this._visSet((c) => { c[t.dataset.k] = t.dataset.v; }); break;
      case 'visadd': this._visSet((c) => { const b = { state: { t: 'state', id: '', op: 'eq', v: 'on' }, person: { t: 'person', id: '', v: 'home' }, sun: { t: 'sun', v: 'night' }, time: { t: 'time', from: '18:00', to: '23:00' }, wd: { t: 'wd', days: [] }, user: { t: 'user', ids: [] } }[t.dataset.k]; if (b && c.rules.length < 10) c.rules.push(b); }); break;
      case 'visdel': this._visSet((c) => { c.rules.splice(Number(t.dataset.i), 1); }); break;
      case 'visclr': delete s.vis[this._vid]; this._save(); break;
      case 'visf': this._visSet((c) => { const r = c.rules[Number(t.dataset.i)]; if (r) r[t.dataset.k] = t.dataset.v; }); break;
      case 'visday': this._visSet((c) => { const r = c.rules[Number(t.dataset.i)]; const d = Number(t.dataset.v); if (r) r.days = r.days.includes(d) ? r.days.filter((x) => x !== d) : [...r.days, d]; }); break;
      case 'visusr': this._visSet((c) => { const r = c.rules[Number(t.dataset.i)]; if (r) r.ids = r.ids.includes(id) ? r.ids.filter((x) => x !== id) : [...r.ids, id]; }); break;
      case 'vispick': this._vk = { kind: 'rule', i: Number(t.dataset.i) }; this._sheet = 'vispick'; this._q = ''; break;
      case 'vispset': {
        const k = this._vk || {};
        if (k.kind === 'qhl') { if (id) s.qhl[k.id] = id; else delete s.qhl[k.id]; this._save(); this._sheet = null; this._vk = null; break; }
        this._visSet((c) => { const r = c.rules[k.i]; if (r) r.id = id || ''; }); this._sheet = 'vis'; break;
      }
      case 'hidee': s.hidden = s.hidden.includes(id) ? s.hidden.filter((x) => x !== id) : [...s.hidden, id]; this._save(); break;
      case 'hidearea': s.hiddenAreas = s.hiddenAreas.includes(id) ? s.hiddenAreas.filter((x) => x !== id) : [...s.hiddenAreas, id]; this._save(); break;
      case 'exarea': s.excludeAreas = s.excludeAreas.includes(id) ? s.excludeAreas.filter((x) => x !== id) : [...s.excludeAreas, id]; this._save(); break;
      default: return;
    }
    this._sig = ''; this._render();
  }
}

registerCard({ id: 'appliances', label: 'Haushaltsgeräte', icon: 'mdi:washing-machine', items: (c) => {
  const { items, add } = newItems();
    c._appls().forEach((a) => add(`appl:${a.base}`, c._applCard(a)));
  return items;
} });
registerCard({ id: 'pkg', label: 'Pakete', icon: 'mdi:package-variant-closed', items: (c) => {
  const { items, add } = newItems();
    if (c._dvAll().some((x) => x.type === 'pkg')) return items;
    const pk = c._pkgs(); if (pk) add('pkg', c._pkgPanel(pk), true);
  return items;
} });
registerCard({ id: 'meter', label: 'Netzbezug', icon: 'mdi:meter-electric', items: (c) => {
  const { items, add } = newItems();
    const m = c._xs('meter'); if (m) add('stat:meter', c._stat('mdi:meter-electric', 'Netzbezug aktuell', c._de(parseFloat(m.state)), 'W', m.entity_id));
  return items;
} });
registerCard({ id: 'gas', label: 'Gaszähler', icon: 'mdi:meter-gas', items: (c) => {
  const { items, add } = newItems();
    const gas = c._xs('gas'); if (gas) add('stat:gas', c._stat('mdi:meter-gas', 'Gaszähler', c._de(parseFloat(gas.state), 1), 'm³', gas.entity_id));
  return items;
} });
registerCard({ id: 'water', label: 'Wasserzähler', icon: 'mdi:water', items: (c) => {
  const { items, add } = newItems();
    const wat = c._xs('water'); if (wat) add('stat:water', c._stat('mdi:water', 'Wasserzähler', c._de(parseFloat(wat.state), 1), 'm³', wat.entity_id));
  return items;
} });
registerCard({ id: 'saving', label: 'PV-Ersparnis', icon: 'mdi:piggy-bank-outline', items: (c) => {
  const { items, add } = newItems();
    const sv = c._xs('saving_total'); if (sv) add('stat:sav', c._stat('mdi:piggy-bank-outline', 'PV-Ersparnis gesamt', c._de(parseFloat(sv.state), 0), '€', sv.entity_id));
  return items;
} });
registerCard({ id: 'saving_year', label: 'Ersparnis pro Jahr', icon: 'mdi:cash-refund', items: (c) => {
  const { items, add } = newItems();
    const sy = c._xs('saving_year'); if (sy) add('stat:savy', c._stat('mdi:cash-refund', 'Ersparnis pro Jahr', c._de(parseFloat(sy.state), 0), '€', sy.entity_id));
  return items;
} });
registerCard({ id: 'printer', label: '3D-Drucker', icon: 'mdi:printer-3d-nozzle', items: (c) => {
  const html = c._printerHtml();
  return html ? [{ id: 'printer', html, size: 'f' }] : [];
} });
registerCard({ id: 'pool', label: 'Pool', icon: 'mdi:pool', items: (c) => {
  if (c._dvAll().some((x) => x.type === 'pool')) return [];
  c._pdv = null;
  const html = c._poolHtml();
  return html ? [{ id: 'pool', html, size: 'f' }] : [];
} });
registerCard({ id: 'wx', label: 'Wetter', icon: 'mdi:weather-partly-cloudy', items: (c) => {
  const { items, add } = newItems();
    const wx = c._wx();
    if (wx) {
      const a = wx.attributes;
      add('wx', c._stat(WX[wx.state] || 'mdi:weather-cloudy', `${WXL[wx.state] || wx.state}${typeof a.humidity === 'number' ? ` · ${Math.round(a.humidity)} % Feuchte` : ''}${typeof a.wind_speed === 'number' ? ` · ${Math.round(a.wind_speed)} km/h` : ''}`, typeof a.temperature === 'number' ? c._de(a.temperature, 1) : '–', '°C', wx.entity_id));
    }
  add('wxd', c._dwdCard(), true);
  return items;
} });
registerCard({ id: 'tank', label: 'Tankzeit', icon: 'mdi:gas-station', items: (c) => {
  const { items, add } = newItems();
    const tk = c._xs('tank'); if (tk) add('tank', c._stat('mdi:gas-station', `Tankzeit${tk.attributes.stunde ? ` · ${tk.attributes.stunde} Uhr` : ''}`, c._de(parseFloat(tk.state), 3), '', tk.entity_id));
  return items;
} });
registerCard({ id: 'health', label: 'HA-Health', icon: 'mdi:heart-pulse', items: (c) => {
  const { items, add } = newItems();
    const hs = c._xs('health');
    if (hs) {
      const v = parseFloat(hs.state); const at = hs.attributes;
      add('health', c._panel('mdi:heart-pulse', 'HA-Health', `Hardware ${at.hardware_score ?? '–'} · Anwendungen ${at.application_score ?? '–'}${at.zombie_count ? ` · ${at.zombie_count} Zombie-Entitäten` : ''}`, `${Math.round(v)}`, `<div class="bar ${v >= 80 ? 'b' : ''}"><i style="width:${Math.min(100, v)}%"></i></div>`, hs.entity_id));
    }
  return items;
} });
registerCard({ id: 'pihole', label: 'Pi-hole', icon: 'mdi:shield-check-outline', items: (c) => {
  const h = c._hass; const { items, add } = newItems();
    const ph = c._xs('pihole_ratio');
    if (ph) {
      const sw = h.states[c._xid('pihole_switch')]; const q = c._num(c._xid('pihole_queries')); const cl = c._num(c._xid('pihole_clients'));
      add('pihole', c._panel('mdi:shield-check-outline', 'Pi-hole', `${q !== null ? `${c._de(q)} Abfragen` : ''}${cl !== null ? ` · ${c._de(cl)} Clients` : ''}`, `${c._de(parseFloat(ph.state), 1)} %`,
        sw ? `<div class="pills"><button class="pill ${sw.state === 'on' ? 'sel' : ''}" data-act="toggle" data-id="${sw.entity_id}">Filter ${sw.state === 'on' ? 'an' : 'aus'}</button></div>` : '', ph.entity_id));
    }
  return items;
} });
registerCard({ id: 'lage', label: 'Lage Deutschland', icon: 'mdi:alert-circle-outline', items: (c) => {
  const { items, add } = newItems();
    const lg = c._xs('lage');
    if (lg) {
      const an = lg.attributes.analysis_summary; const hl = an && typeof an === 'object' ? an.headline : '';
      add('lage', c._panel('mdi:alert-circle-outline', 'Lage Deutschland', hl || 'Lagebild', `${Math.round(parseFloat(lg.state))}`, '', lg.entity_id));
    }
  return items;
} });
registerCard({ id: 'quick', label: 'Schnellaktionen', icon: 'mdi:flash', home: true, size: 'f', items: (c) => {
  const q = c._set.quick.filter((id) => id === '__alloff' || c._hass.states[id]);
  if (!q.length && !c._edit) return [];
  return [{ id: 'quick', html: c._quickHtml(q), size: 'f' }];
} });
registerCard({ id: 'batt', label: 'Batterien', icon: 'mdi:battery-alert-variant-outline', home: true, size: 'w', items: (c) => {
  const l = c._batteries();
  if (!l.length && !(c._edit && c._set.ignore.length)) return [];
  return [{ id: 'batt', html: c._battHtml(l), size: 'w' }];
} });
registerCard({ id: 'offline', label: 'Geräte offline', icon: 'mdi:lan-disconnect', home: true, size: 'w', items: (c) => {
  const l = c._offline();
  return l.length ? [{ id: 'offline', html: c._offHtml(l), size: 'w' }] : [];
} });
registerCard({ id: 'custom', label: 'Eigene Karten', icon: 'mdi:card-text-outline', home: true, size: 's', items: (c) => c._set.custom.map((cu) => {
  const st = c._hass.states[cu.entity];
  if (st && c._ua(cu.entity)) return null;
  if (!st) return c._edit ? { id: cu.id, html: c._customMissing(cu), cfg: true } : null;
  return { id: cu.id, html: c._customHtml(cu, st), size: cu.kind === 'spark' ? 'w' : 's', cfg: true };
}).filter(Boolean) });

registerCard({ id: 'embed', label: 'Fremdkarten', icon: 'mdi:puzzle-outline', home: true, size: 'w', items: (c) => c._set.embeds.map((em) => {
  const html = c._embHtml(em); return html ? { id: em.id, html, size: c._set.size[em.id] || 'w', cfg: true } : null;
}).filter(Boolean) });

/* ---------- Gerätekarten-Vorlagen ----------
   Eine Vorlage beschreibt Felder (dom, dc, unit, re, not) und wie die Karte gezeichnet wird. Gesucht wird erst am selben
   Gerät der Haupt-Entität, dann bei Entitäten mit gleichem Namensanfang, nur mit `wide` auch im ganzen System.
   Manuelle Wahl (Zahnrad) überschreibt jedes Feld. Auch von außen erweiterbar: window.LumoraDevices.register({...}). */
const DEVTPL = {};
const registerDevice = (t) => { DEVTPL[t.type] = t; };
const NOENERGY = /grid|netz|export|import|feed|einsp|bezug|load|verbrauch|consum|batter/;
registerDevice({
  type: 'vacuum', label: 'Staubsauger', icon: 'mdi:robot-vacuum', desc: 'Start, Station, Saugstufe, Wartung und Fehler', size: 'w',
  main: { dom: 'vacuum' },
  fields: {
    battery: { l: 'Akku', dom: 'sensor', dc: 'battery' },
    error: { l: 'Fehler', dom: 'sensor', re: /error|fehler|stoerung/ },
    area: { l: 'Gereinigte Fläche', dom: 'sensor', unit: ['m²', 'm2'], re: /clean|reinig|area|flache/ },
    time: { l: 'Reinigungsdauer', dom: 'sensor', dc: 'duration', re: /clean|reinig|dauer|duration/, not: /filter|brush|burste|left|remaining|verbleib|rest/ },
    filter: { l: 'Filter', dom: 'sensor', re: /filter/, not: /reset|dirty|schmutz/ },
    mainbrush: { l: 'Hauptbürste', dom: 'sensor', re: /main.?brush|haupt.?burste/, not: /reset/ },
    sidebrush: { l: 'Seitenbürste', dom: 'sensor', re: /side.?brush|seiten.?burste/, not: /reset/ },
    map: { l: 'Karte', dom: ['image', 'camera'], re: /map|karte/ },
  },
  render: (c, iv, F, st) => {
    const a = st.attributes; const run = st.state === 'cleaning'; const id = iv.main;
    const bs = c._dvS(F.battery); const bat = bs ? parseFloat(bs.state) : typeof a.battery_level === 'number' ? a.battery_level : null;
    const txt = (VAC[st.state] || st.state) + (bat !== null && !isNaN(bat) ? ` · ${Math.round(bat)} %` : '');
    const es = c._dvS(F.error); const bad = es && !/^(none|no_?error|ok|0|-|kein.*|no .*)$/.test(norm(es.state).trim());
    const err = bad || st.state === 'error' ? `<div class="dverr"><ha-icon icon="mdi:alert-circle"></ha-icon><div>${esc(bad ? c._state(es) : 'Fehler')}</div></div>` : '';
    const fans = Array.isArray(a.fan_speed_list) ? a.fan_speed_list : [];
    const fan = fans.length ? `<div class="dvf">${fans.map((f) => `<button class="pill ${a.fan_speed === f ? 'sel' : ''}" data-act="vfan" data-id="${id}" data-v="${esc(f)}">${esc(f)}</button>`).join('')}</div>` : '';
    const stat = (l, s2, d) => dvStat(c, l, s2, d);
    const ar = c._dvS(F.area); const tm = c._dvS(F.time); const mp = F.map && c._hass.states[F.map];
    const stats = [stat('Fläche', ar, 1), stat('Dauer', tm, 0), mp ? `<div data-act="info" data-id="${mp.entity_id}"><small>Karte</small><b>Öffnen</b></div>` : ''].join('');
    const mt = [['Filter', 'filter'], ['Hauptbürste', 'mainbrush'], ['Seitenbürste', 'sidebrush']].map(([l, k]) => {
      const s2 = c._dvS(F[k]); if (!s2) return '';
      const v = parseFloat(s2.state); const pc = s2.attributes.unit_of_measurement === '%' && !isNaN(v);
      return `<div data-act="info" data-id="${s2.entity_id}"><b>${l}</b><span>${c._dvVal(s2, 0)}</span>${pc ? `<i class="${v < 15 ? 'lo' : ''}"><u style="width:${Math.max(0, Math.min(100, v))}%"></u></i>` : ''}</div>`;
    }).join('');
    return `<div class="dvc ${run ? 'run' : ''}"><div class="dvh" data-act="info" data-id="${id}"><div class="ib"><ha-icon icon="mdi:robot-vacuum"></ha-icon></div><div class="tt"><b>${esc(iv.title || a.friendly_name || id)}</b><span>${esc(txt)}</span></div></div>${err}
      <div class="dvb"><button class="sq" data-act="vstart" data-id="${id}" aria-label="${run ? 'Pausieren' : 'Starten'}"><ha-icon icon="${run ? 'mdi:pause' : 'mdi:play'}"></ha-icon></button><button class="sq" data-act="vdock" data-id="${id}" aria-label="Zur Station"><ha-icon icon="mdi:home-import-outline"></ha-icon></button><button class="sq" data-act="vlocate" data-id="${id}" aria-label="Finden"><ha-icon icon="mdi:map-marker-radius-outline"></ha-icon></button></div>
      ${fan}${stats ? `<div class="dvs">${stats}</div>` : ''}${mt ? `<div class="dvm">${mt}</div>` : ''}</div>`;
  },
});
registerDevice({
  type: 'pv', label: 'PV-Anlage', icon: 'mdi:solar-power-variant', desc: 'Leistung, Ertrag heute und gesamt, Strings, Prognose', size: 'w',
  main: { dom: 'sensor', dc: 'power', unit: ['W', 'kW'], prefer: new RegExp(`${PV}|inverter|wechselrichter|pv`) },
  fields: {
    today: { l: 'Ertrag heute', dom: 'sensor', dc: 'energy', re: /today|heute|daily|tages|day/, not: NOENERGY, wide: new RegExp(PV) },
    total: { l: 'Ertrag gesamt', dom: 'sensor', dc: 'energy', re: /total|gesamt|lifetime|cumul|insgesamt/, not: NOENERGY, wide: new RegExp(PV) },
    string1: { l: 'String 1', dom: 'sensor', dc: 'power', re: /(string|mppt|pv)_?1(?![0-9])/ },
    string2: { l: 'String 2', dom: 'sensor', dc: 'power', re: /(string|mppt|pv)_?2(?![0-9])/ },
    temp: { l: 'Temperatur Wechselrichter', dom: 'sensor', dc: 'temperature', re: /inverter|wechselrichter|temp|internal/ },
    status: { l: 'Status', dom: 'sensor', re: /status|state|betriebs|operating|work_?mode|zustand/, not: /battery|batter|charge|laden/ },
    forecast: { l: 'Prognose heute', dom: 'sensor', dc: 'energy', re: /(forecast|prognose|production|erzeugung).*(today|heute)|(today|heute).*(forecast|prognose)/, wide: /forecast|prognose|solar|energy_production_(today|heute)/ },
    /* Hausverbrauch und Energiefluss: dieselbe automatische Erkennung (und dieselben Quellen-Einstellungen) wie die früheren Karten Stromverbrauch und Energie-Verlauf */
    cons: { l: 'Hausverbrauch', dom: 'sensor', slot: 'e_consumption' },
    gridin: { l: 'Netzbezug', dom: 'sensor', slot: 'e_grid_in' },
    gridout: { l: 'Einspeisung', dom: 'sensor', slot: 'e_grid_out' },
    batin: { l: 'Batterie lädt', dom: 'sensor', slot: 'e_battery_in' },
    batout: { l: 'Batterie entlädt', dom: 'sensor', slot: 'e_battery_out' },
    soc: { l: 'Batterie-Ladestand', dom: 'sensor', slot: 'e_soc' },
    peak: { l: 'Prognose Leistung heute', dom: 'sensor', slot: 'e_forecast' },
  },
  render: (c, iv, F, st) => {
    const w = c._dvPow(st); const id = iv.main;
    const stt = c._dvS(F.status); const sub = stt ? c._state(stt) : (w !== null && w > 5 ? 'Erzeugt Strom' : 'Keine Erzeugung');
    const stat = (l, s2, d) => dvStat(c, l, s2, d);
    const stats = [stat('Heute', c._dvS(F.today), 1), stat('Gesamt', c._dvS(F.total), 0), stat('Prognose', c._dvS(F.forecast), 1), stat('Wechselrichter', c._dvS(F.temp), 0)].join('');
    const strs = ['string1', 'string2'].map((k) => { const s2 = c._dvS(F[k]); const p = s2 ? c._dvPow(s2) : null; return p === null ? '' : `<div data-act="info" data-id="${s2.entity_id}"><b>${esc(DEVTPL.pv.fields[k].l)}</b><span>${c._w(p)}</span></div>`; }).join('');
    const pw = (k) => { const s2 = c._dvS(F[k]); const v = s2 ? c._dvPow(s2) : null; return v === null ? null : v; };
    const cons = pw('cons'); const gin = pw('gridin'); const gout = pw('gridout'); const bin = pw('batin'); const bout = pw('batout'); const soc = pw('soc'); const peak = pw('peak');
    /* Stromverbrauch: Verbrauch, PV, Netz und Batterie als Balken */
    let flow = '';
    if ([cons, gin, gout, bin, bout, soc].some((v) => v !== null)) {
      const max = Math.max(cons || 0, w || 0, gin || 0, gout || 0, bin || 0, bout || 0, 1);
      const row = (ic, label, v, cls, eid) => `<div class="rw" data-act="info" data-id="${eid}"><div class="rl"><span><ha-icon icon="${ic}"></ha-icon>${esc(label)}</span><span>${esc(c._w(v))}</span></div><div class="bar ${cls}"><i style="width:${Math.max(2, Math.round((v / max) * 100))}%"></i></div></div>`;
      const grid = (gout || 0) > (gin || 0) ? ['Netz · Einspeisung', gout || 0, F.gridout] : ['Netz · Bezug', gin || 0, F.gridin];
      const bat = (bin || 0) > (bout || 0) ? ['Batterie · lädt', bin || 0, F.batin] : ['Batterie · entlädt', bout || 0, F.batout];
      const hasGrid = gin !== null || gout !== null; const hasBat = bin !== null || bout !== null || soc !== null;
      flow = `<div class="dve"><div class="dh"${cons !== null ? ` data-act="info" data-id="${F.cons}"` : ''}><div><b>Stromverbrauch</b><span>${peak !== null ? `Prognose heute bis ${esc(c._w(peak))}` : 'Aktuelle Leistung'}</span></div>${cons !== null ? `<div class="big">${esc(c._w(cons))}</div>` : ''}</div>
        ${row('mdi:solar-power', 'PV-Erzeugung', w || 0, '', id)}${hasGrid ? row('mdi:transmission-tower', grid[0], grid[1], 'g', grid[2] || F.gridin || F.gridout) : ''}${hasBat ? row('mdi:home-battery', `${bat[0]}${soc !== null ? ` · ${Math.round(soc)} %` : ''}`, bat[1], 'b', bat[2] || F.batin || F.batout || F.soc) : ''}</div>`;
    }
    /* Energie-Verlauf: Hausverbrauch der letzten 24 Stunden (die PV-Kurve ist oben schon die Hauptkurve) */
    const consS = cons !== null ? c._dvS(F.cons) : null;
    const hist = consS ? `<div class="dve"><div class="dh"><div><b>Energie-Verlauf</b><span>letzte 24 Stunden</span></div></div><div class="rw" data-act="info" data-id="${consS.entity_id}"><div class="rl"><span>Hausverbrauch</span><span>${esc(c._w(cons))}</span></div>${c._spark(c._hist(consS.entity_id, 24), 56, '')}</div></div>` : '';
    return `<div class="dvc"><div class="dvh" data-act="info" data-id="${id}"><div class="ib"><ha-icon icon="mdi:solar-power-variant"></ha-icon></div><div class="tt"><b>${esc(iv.title || st.attributes.friendly_name || id)}</b><span>${esc(sub)}</span></div><div class="big">${w === null ? '–' : esc(c._w(w))}</div></div>
      ${c._calm && c._calm() && !c._edit && !(c._exp && c._exp.has(iv.id))
        ? `${stats ? `<div class="dvs">${stats}</div>` : ''}${moreBtn(iv.id, false)}`
        : `${c._spark(c._hist(id, 24), 56, 'a')}${stats ? `<div class="dvs">${stats}</div>` : ''}${strs ? `<div class="dvm">${strs}</div>` : ''}${flow}${hist}${c._calm && c._calm() && !c._edit ? moreBtn(iv.id, true) : ''}`}</div>`;
  },
});
/* Pool: Smart Pool Assistant (Empfehlung, Chlor, pH, Baden, Verlauf) und LayzSpa (Pumpe, Heizung, Blubber, Zieltemperatur).
   Die Felder tragen die Namen der Pool-Slots, die Karte nutzt dieselbe Darstellung wie die feste Pool-Karte im Tab "Mehr". Es wird nur eine Pool-Gerätekarte gezeichnet. */
const PLN = /pool|spa(?:[^a-z]|$)|spa_|layz/;
const PLW = /pool|spa|layz/;
registerDevice({
  type: 'pool', label: 'Pool (Smart Pool Assistant)', icon: 'mdi:pool', desc: 'Chlor, pH, Badeempfehlung, PoolLab-Abruf, LayzSpa mit Pumpe, Heizung und Zieltemperatur', size: 'f',
  main: { dom: 'sensor', platform: 'smart_pool_assistant', prefer: /pool.?empfehl|pool.?recommend|smart.?pool|pool_assistant/ },
  fields: {
    pool_winter: { l: 'Winterschlaf (blendet Karte aus)', dom: ['input_boolean', 'switch'], re: /winter/, wide: /pool.*winter|winter.*pool|whirlpool.*winter/ },
    pool_fetch: { l: 'PoolLab-Abruf (Button)', dom: 'button', re: /poollab.*(?:abruf|fetch)|messwerte.?abrufen/, wide: /poollab|pool_lab|messwerte/ },
    pool_temp: { l: 'Pooltemperatur', dom: 'sensor', unit: ['°C', '°F'], re: PLN, not: /garten|aussen|outdoor|luft|air|weather|max|ziel|target|soll/, wide: PLW },
    pool_pump: { l: 'Pumpe', dom: 'switch', re: /(?:pool|spa|layz).*pump|pump.*(?:pool|spa|layz)/, wide: PLW },
    pool_heat: { l: 'Heizung', dom: 'switch', re: /(?:pool|spa|layz).*(?:heat|heiz)|(?:heat|heiz).*(?:pool|spa|layz)/, wide: PLW },
    lz_conn: { l: 'LayzSpa Verbindung', dom: 'binary_sensor', re: /layz.*(?:connect|verbind)|(?:connect|verbind).*layz/, wide: /layz/ },
    lz_ip: { l: 'LayzSpa IP-Adresse', dom: 'sensor', re: /layz.*(?:^|[^a-z])ip(?:[^a-z]|$)/, wide: /layz/ },
    lz_rssi: { l: 'LayzSpa WLAN-Signal', dom: 'sensor', re: /layz.*(?:rssi|wlan|wifi|signal)/, wide: /layz/ },
    lz_bubbles: { l: 'LayzSpa Blubber', dom: 'switch', re: /layz.*(?:bubble|blubb|air)/, wide: /layz/ },
    lz_temp: { l: 'LayzSpa Ist-Temperatur', dom: 'sensor', unit: ['°C', '°F'], re: /layz|(?:^|[^a-z])spa(?:[^a-z]|$)/, not: /target|ziel|soll|setpoint/, wide: /layz|spa/ },
    lz_target: { l: 'LayzSpa Ziel-Temperatur (Anzeige)', dom: 'sensor', unit: ['°C', '°F'], re: /layz.*(?:target|ziel|soll)|(?:target|ziel|soll).*layz/, wide: /layz/ },
    lz_ctl: { l: 'LayzSpa Zieltemperatur steuern', dom: ['climate', 'number'], re: /layz/, wide: /layz/ },
    lz_error: { l: 'LayzSpa Fehlercode', dom: 'sensor', re: /layz.*(?:error|fehler)/, wide: /layz/ },
  },
  render: (c, iv, F) => {
    const first = c._dvAll().find((x) => x.type === 'pool');
    if (first && first.id !== iv.id) return c._edit ? '<div class="dvc"><div class="dvh"><div class="ib"><ha-icon icon="mdi:pool"></ha-icon></div><div class="tt"><b>Pool</b><span>Es wird nur eine Pool-Karte gezeichnet. Diese hier bitte löschen.</span></div></div></div>' : '';
    c._pdv = { ...F, pool_rec: iv.main };
    return c._poolHtml(iv.id);
  },
});
/* Abfall: Termine aus dem Abfallkalender (calendar-Entität, z. B. Waste Collection Schedule). Die Art der Abholung wird am Terminnamen erkannt.
   Optional pro Tonne eine Erkennungs-Entität (Zustand present/missing o. ä.): zeigt "Am Platz" oder "Draußen" und erinnert ans Rausstellen und Reinholen. */
const WC_TYPES = [
  { k: 'bulky', re: /sperr/, l: 'Sperrmüll', t: 'Sperrmüll', icon: 'mdi:sofa-outline', col: '#a78f7c' },
  { k: 'garden', re: /gruenschnitt|grunschnitt|garten|laub/, l: 'Grünschnitt', t: 'Grünschnitt', icon: 'mdi:leaf', col: '#7aa86a' },
  { k: 'bio', re: /bio|organi|kompost/, l: 'Bioabfall', t: 'Biotonne', icon: 'mdi:flower', col: '#c9a07a', bin: /braun|bio/ },
  { k: 'paper', re: /papier|pappe|karton|blau/, l: 'Altpapier', t: 'Altpapier', icon: 'mdi:trash-can', col: '#7fc47a', bin: /grun|gruen|papier|blau/ },
  { k: 'yellow', re: /gelb|wertstoff|leichtverpack|plastik|verpackung/, l: 'Gelber Sack', t: 'Gelber Sack', icon: 'mdi:recycle', col: '#e3c64e', bin: /gelb|wertstoff/ },
  { k: 'rest', re: /rest|hausmull|haus.?abfall|schwarz|grau/, l: 'Restmüll', t: 'Restmüll', icon: 'mdi:trash-can', col: '#b9bcc2', bin: /schwarz|rest|grau/ },
];
const WC = {
  types: WC_TYPES,
  day: (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()),
  /* "2026-11-18" als lokalen Tag lesen, Zeitpunkte auf ihren lokalen Tag kürzen */
  date: (v) => {
    if (!v) return null; const x = typeof v === 'object' ? (v.date || v.dateTime) : v; if (!x) return null;
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(x)); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    const d = new Date(x); return isNaN(d.getTime()) ? null : WC.day(d);
  },
  norm: (r, id) => {
    const resp = r && !Array.isArray(r) && (r.response || r); const e = Array.isArray(r) ? r : resp && resp[id] && resp[id].events;
    if (!Array.isArray(e)) return null;
    return e.map((x) => ({ s: String((x && x.summary) || '').trim(), d: x && WC.date(x.start) })).filter((x) => x.s && x.d).map((x) => ({ s: x.s, d: x.d.getTime() }));
  },
  fromState: (st) => {
    const a = (st && st.attributes) || {}; const d = WC.date(String(a.start_time || '').slice(0, 10)); const s = String(a.message || '').trim();
    return d && s ? [{ s, d: d.getTime() }] : [];
  },
  kind: (summary) => {
    const t = norm(summary); const hit = WC_TYPES.find((x) => x.re.test(t));
    return hit || { k: `x_${t}`, l: String(summary).trim(), t: String(summary).trim(), icon: 'mdi:trash-can-outline', col: '#9aa0a6' };
  },
  /* je Art der nächste Termin ab heute, nach Datum sortiert */
  next: (events, t0) => {
    const by = {};
    (events || []).forEach((e) => { if (e.d < t0.getTime()) return; const k = WC.kind(e.s); if (!by[k.k] || e.d < by[k.k].d) by[k.k] = { ...k, d: e.d }; });
    const ord = (x) => { const i = WC_TYPES.findIndex((y) => y.k === x.k); return i < 0 ? 99 : i; };
    return Object.values(by).sort((a, b) => a.d - b.d || ord(a) - ord(b));
  },
  /* Rausstellen: am Abholtag bis mittags, am Vorabend ab 16 Uhr */
  due: (n, hour) => (n === 0 && hour < 12) || (n === 1 && hour >= 16),
  diff: (d, t0) => Math.round((d - t0.getTime()) / 864e5),
  rel: (n) => (n <= 0 ? 'Heute' : n === 1 ? 'Morgen' : n === 2 ? 'Übermorgen' : `In ${n} Tagen`),
  when: (d) => { const x = new Date(d); return `${x.toLocaleDateString('de-DE', { weekday: 'short' }).replace(/\.$/, '')}. ${x.getDate()}.${x.getMonth() + 1}.`; },
  /* 'in' = Tonne am Platz, 'out' = draußen, null = unbekannt */
  bin: (state) => {
    const t = norm(state).trim().replace(/[\s-]+/g, '_');
    if (/^(present|home|on|true|am_platz|at_place|vorhanden|da|detected|occupied)$/.test(t)) return 'in';
    if (/^(missing|away|off|false|outside|draussen|weg|not_home|abwesend|absent|clear)$/.test(t)) return 'out';
    return null;
  },
};
const WC_BINNOT = /nachst|next|aktualis|update|szene|scene|schedule|waste|kalender|calendar|timestamp|erinnerung|reminder/;
const WC_BINWIDE = /tonne|muell|abfall|waste|bin(?:[^a-z]|$)/;
const wcBin = (k, l) => ({ l: `${l}: Tonnenerkennung (optional)`, dom: ['sensor', 'binary_sensor'], re: WC_TYPES.find((x) => x.k === k).bin, not: WC_BINNOT, wide: WC_BINWIDE });
registerDevice({
  type: 'waste', label: 'Abfall', icon: 'mdi:trash-can-outline', desc: 'Nächste Abholung aus dem Abfallkalender, optional mit Tonnenerkennung (Am Platz, Draußen)', size: 'w',
  main: { dom: 'calendar', platform: 'waste_collection_schedule', prefer: /abfall|muell|waste|tonne|entsorg|garbage|trash/ },
  fields: { bin_bio: wcBin('bio', 'Biotonne'), bin_paper: wcBin('paper', 'Altpapier'), bin_rest: wcBin('rest', 'Restmüll'), bin_yellow: wcBin('yellow', 'Gelber Sack') },
  render: (c, iv, F, st) => {
    const id = iv.main; const now = new Date(); const t0 = WC.day(now); const hour = now.getHours(); const d = c._wcGet(id);
    const ev = d.ev && d.ev.length ? d.ev : WC.fromState(st);
    const list = WC.next(ev, t0);
    const label = iv.title || 'Nächste Abholung';
    const head = (ic, col, name, sub, pill, cls) => `<div class="wch" style="--wc:${col}" data-act="info" data-id="${id}"><div class="wci"><ha-icon icon="${ic}"></ha-icon></div><div class="tt"><small>${esc(label)}</small><b>${esc(name)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>${pill ? `<div class="wcp ${cls || ''}">${esc(pill)}</div>` : ''}</div>`;
    let h;
    if (!list.length) h = head('mdi:trash-can-outline', '#9aa0a6', d.busy || !d.ev ? 'Lädt …' : 'Keine Abholung gefunden', d.busy || !d.ev ? '' : 'Im Abfallkalender stehen keine kommenden Termine', '', '');
    else {
      const f = list[0]; const same = list.filter((x) => x.d === f.d); const n = WC.diff(f.d, t0);
      h = head(f.icon, f.col, same.map((x) => x.l).join(' + '), WC.when(f.d), WC.rel(n), n <= 0 ? 't0' : n === 1 ? 't1' : '');
    }
    const tiles = list.map((x) => ({ ...x, bin: WC_TYPES.find((y) => y.k === x.k) && c._dvS(F[`bin_${x.k}`]) }));
    WC_TYPES.filter((x) => x.bin && !list.some((y) => y.k === x.k)).forEach((x) => { const b = c._dvS(F[`bin_${x.k}`]); if (b) tiles.push({ ...x, d: null, bin: b }); });
    /* Tablet-Ansicht: kompakt, nur die nächste Abholung und Tonnen, die gerade Aufmerksamkeit brauchen (draußen oder rauszustellen) */
    const tabOnly = typeof c._isTab === 'function' && c._isTab();
    const needs = (x) => { const n = x.d === null ? null : WC.diff(x.d, t0); const bs = x.bin ? WC.bin(x.bin.state) : null; return bs === 'out' || (bs === 'in' && n !== null && WC.due(n, hour)); };
    const slim = !!(c._calm && c._calm()) && !c._edit && !tabOnly && list.length > 0;
    const shown = tabOnly ? tiles.filter(needs) : slim ? [...tiles].sort((a, b) => Number(needs(b)) - Number(needs(a))) : tiles;
    const tile = (x) => {
      const n = x.d === null ? null : WC.diff(x.d, t0); const bs = x.bin ? WC.bin(x.bin.state) : null;
      const stat = !x.bin ? '' : bs === 'in' ? (n !== null && WC.due(n, hour) ? ['todo', 'Rausstellen'] : ['in', 'Am Platz']) : bs === 'out' ? (n === null || n > 1 ? ['todo', 'Reinholen'] : ['out', 'Draußen']) : ['', c._state(x.bin)];
      const date = n === null ? '' : `${WC.when(x.d)} · ${WC.rel(n).replace(/^./, (m) => m.toLowerCase())}`;
      return `<div class="wct" style="--wc:${x.col}" data-act="info" data-id="${x.bin ? x.bin.entity_id : id}"><div class="wci"><ha-icon icon="${x.bin ? 'mdi:trash-can' : x.icon}"></ha-icon></div><b>${esc(x.t)}</b>${stat ? `<div class="wcs ${stat[0]}">${esc(stat[1])}</div>` : ''}${date ? `<small>${esc(date)}</small>` : ''}</div>`;
    };
    return `<div class="dvc wc">${slim ? `<div class="wct0">${esc(iv.title || 'Abfall')}</div>` : h}${shown.length ? `<div class="wcg">${shown.map(tile).join('')}</div>` : ''}</div>`;
  },
});
/* Proxmox: Entitäten der Integration proxmoxve (deutsche und englische Namen). Pro Gerät (Node, LXC, VM) werden sie am selben Gerät gesucht. */
const MAXS = 'maximal|maximum|max_|_max(?:[^a-z]|$)';
const MEMS = '(?:^|[^a-z])ram(?:[^a-z]|$)|arbeitsspeicher|memory';
const DSKS = 'massenspeicher|disk|storage';
const pxMax = (w) => new RegExp(`(?=.*(?:${w}))(?=.*(?:${MAXS}))`);
const PXF = {
  state: { l: 'Status', dom: 'sensor', dc: 'enum', re: /status|state|zustand/, not: /backup/ },
  cpu: { l: 'CPU-Auslastung', dom: 'sensor', unit: ['%'], re: /cpu/, not: new RegExp(MAXS) },
  cpumax: { l: 'CPU-Kerne', dom: 'sensor', re: pxMax('cpu') },
  ram: { l: 'RAM belegt', dom: 'sensor', dc: 'data_size', re: new RegExp(MEMS), not: new RegExp(MAXS) },
  ramp: { l: 'RAM in Prozent', dom: 'sensor', unit: ['%'], re: new RegExp(MEMS) },
  rammax: { l: 'RAM gesamt', dom: 'sensor', dc: 'data_size', re: pxMax(MEMS) },
  disk: { l: 'Speicher belegt', dom: 'sensor', dc: 'data_size', re: new RegExp(DSKS), not: new RegExp(`${MAXS}|${MEMS}`) },
  diskmax: { l: 'Speicher gesamt', dom: 'sensor', dc: 'data_size', re: pxMax(DSKS) },
  uptime: { l: 'Betriebszeit', dom: 'sensor', re: /betriebszeit|uptime/ },
  netin: { l: 'Netzwerk ein', dom: 'sensor', dc: 'data_size', re: /netzwerk.?eingang|network.?in(?:[^a-z]|$)|net.?in(?:[^a-z]|$)/ },
  netout: { l: 'Netzwerk aus', dom: 'sensor', dc: 'data_size', re: /netzwerk.?ausgang|network.?out|net.?out/ },
  backup: { l: 'Backup-Problem (Node)', dom: 'binary_sensor', re: /backup/ },
  lastbackup: { l: 'Letztes Backup (Node)', dom: 'sensor', re: /letztes.?backup|last.?backup/ },
  backupdur: { l: 'Backup-Dauer (Node)', dom: 'sensor', re: /backup.?dauer|backup.?duration/ },
};
const PS_RE = /^sensor\.(dhl_packstation_.+?)_freie_facher_(gesamt|s|m|l|xl)$/;
/* Familienplaner: reine Hilfsfunktionen. Termine kommen als { id, summary, location, all_day, start, end, persons[] },
   ganztägige mit Datum (Ende inklusive), alle anderen als ISO-Zeitstempel. */
const FP = {
  pad: (n) => String(n).padStart(2, '0'),
  day: (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()),
  add: (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n),
  same: (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(),
  dateOnly: (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); },
  key: (d) => `${d.getFullYear()}-${FP.pad(d.getMonth() + 1)}-${FP.pad(d.getDate())}`,
  hm: (d) => `${FP.pad(d.getHours())}:${FP.pad(d.getMinutes())}`,
  monday: (d) => FP.add(FP.day(d), -((d.getDay() + 6) % 7)),
  isoWeek: (d) => {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
    return Math.ceil(((t - new Date(Date.UTC(t.getUTCFullYear(), 0, 1))) / 86400000 + 1) / 7);
  },
  color: (c) => (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(c || '') ? c : '#6B7280'),
  rgba: (c, a) => {
    let h = FP.color(c).slice(1); if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    const n = parseInt(h, 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  },
  vars: (c) => `--c:${FP.color(c)};--cb:${FP.rgba(c, 0.2)}`,
  norm: (e) => {
    if (e.all_day) return { ...e, s: FP.dateOnly(e.start), e: FP.add(FP.dateOnly(e.end), 1) };
    const s = new Date(e.start); let en = new Date(e.end);
    const midnight = !s.getHours() && !s.getMinutes();
    if (midnight && (!(en > s) || en - s >= 86340000)) return { ...e, all_day: true, s: FP.day(s), e: en > s ? en : FP.add(FP.day(s), 1) };
    if (!(en > s)) en = new Date(s.getTime() + 30 * 60000);
    return { ...e, s, e: en };
  },
  on: (events, day) => { const a = FP.day(day); const b = FP.add(a, 1); return events.filter((e) => e.s < b && e.e > a); },
  cmp: (x, y) => (x.all_day === y.all_day ? (x.s - y.s) || String(x.summary).localeCompare(String(y.summary), 'de') : x.all_day ? -1 : 1),
  unassigned: (events, now) => events.filter((e) => !e.persons.length && e.e > now).sort((x, y) => x.s - y.s),
};
const PS_SIZES = [['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']];
const PX_KIND = { node: { l: 'Node', icon: 'mdi:server' }, lxc: { l: 'LXC', icon: 'mdi:cube-outline' }, vm: { l: 'VM', icon: 'mdi:monitor' } };
const PX_ST = { running: 'Läuft', stopped: 'Gestoppt', suspended: 'Pausiert', online: 'Online', offline: 'Offline', unknown: 'Unbekannt' };
const pxKind = (model, F) => (F.backup || F.lastbackup || /node|host/i.test(model || '') ? 'node' : /container|lxc/i.test(model || '') ? 'lxc' : 'vm');
registerDevice({
  type: 'proxmox', label: 'Proxmox (Node, LXC, VM)', icon: 'mdi:server', desc: 'Status, CPU, RAM, Speicher, Laufzeit, Netzwerk und Backup', size: 'w',
  main: { dom: 'binary_sensor', dc: 'running', platform: 'proxmoxve', prefer: /proxmox|pve|lxc/ },
  fields: PXF,
  render: (c, iv, F, st) => {
    const id = iv.main; const r0 = c._hass.entities && c._hass.entities[id]; const dd = r0 && r0.device_id && c._hass.devices && c._hass.devices[r0.device_id];
    const kind = pxKind(dd && dd.model, F); const K = PX_KIND[kind]; const S = c._pxState({ ...F, running: id });
    const name = iv.title || (dd && (dd.name_by_user || dd.name)) || st.attributes.friendly_name || id;
    const up = c._dvS(F.uptime); const upMs = up ? Date.now() - new Date(up.state).getTime() : NaN;
    const sub = [K.l, S.txt, S.on && !isNaN(upMs) ? `seit ${c._pxDur(upMs)}` : ''].filter(Boolean).join(' · ');
    const cpu = c._num(F.cpu); const cores = c._num(F.cpumax);
    const bar = (l, p, txt, eid) => (p === null ? '' : `<div data-act="info" data-id="${eid}"><b>${l}</b><span>${txt}</span><i class="${p >= 90 ? 'lo' : ''}"><u style="width:${Math.max(1, Math.min(100, p))}%"></u></i></div>`);
    const use = (k, kmax, kp, eid, l) => {
      const o = c._pxUse(F, k, kmax, kp); if (o.p === null) return '';
      const txt = o.u !== null && o.m ? `${c._de(o.u, 1)} von ${c._de(o.m, 1)} ${esc(o.unit)} · ${c._de(o.p)} %` : `${c._de(o.p)} %`;
      return bar(l, o.p, txt, eid);
    };
    const bars = S.on ? [
      cpu === null ? '' : bar('CPU', cpu, `${c._de(cpu, cpu < 10 ? 1 : 0)} %${cores ? ` · ${c._de(cores)} Kerne` : ''}`, F.cpu),
      use('ram', 'rammax', 'ramp', F.ram || F.ramp, 'Arbeitsspeicher'),
      use('disk', 'diskmax', null, F.disk, 'Speicher'),
    ].join('') : '';
    const stat = (l, s2, d) => dvStat(c, l, s2, d);
    const lb = c._dvS(F.lastbackup); const bd = c._dvS(F.backupdur);
    const stats = [
      S.on ? stat('Netzwerk ein', c._dvS(F.netin), 1) : '', S.on ? stat('Netzwerk aus', c._dvS(F.netout), 1) : '',
      lb ? `<div data-act="info" data-id="${lb.entity_id}"><small>Letztes Backup</small><b>${esc(c._pxAgo(lb.state))}</b></div>` : '',
      bd ? `<div data-act="info" data-id="${bd.entity_id}"><small>Backup-Dauer</small><b>${esc(c._state(bd))}</b></div>` : '',
    ].join('');
    const bp = F.backup && c._hass.states[F.backup];
    const err = bp && bp.state === 'on' ? '<div class="dverr"><ha-icon icon="mdi:alert-circle"></ha-icon><div>Backup-Problem</div></div>' : '';
    return `<div class="dvc ${S.on ? 'run' : 'pxoff'}"><div class="dvh" data-act="info" data-id="${id}"><div class="ib"><ha-icon icon="${K.icon}"></ha-icon></div><div class="tt"><b>${esc(name)}</b><span>${esc(sub)}</span></div>${S.on && cpu !== null ? `<div class="big">${c._de(cpu, cpu < 10 ? 1 : 0)} %</div>` : ''}</div>${err}
      ${S.on && F.cpu ? c._spark(c._hist(F.cpu, 24), 40, 'a') : ''}${bars ? `<div class="dvm">${bars}</div>` : ''}${stats ? `<div class="dvs">${stats}</div>` : ''}</div>`;
  },
});
/* Anycubic Kobra X (Integration grunna/ha-anycubic-kobra-x-lan, auch Kobra S1): Status, Fortschritt, Temperaturen mit Zielwert-Tasten,
   Lüfter, Filament-Slots der Multi-Color-Box und Kamera-Licht. Die Integration startet keine Drucke, daher gibt es hier auch keine Start-/Stop-Tasten. */
const KX_ST = { printing: 'Druckt', finished: 'Fertig', complete: 'Fertig', completed: 'Fertig', stopped: 'Abgebrochen', canceled: 'Abgebrochen', cancelled: 'Abgebrochen', leveling: 'Auto-Leveling', failed: 'Fehlgeschlagen', downloading: 'Lädt Datei', checking: 'Prüft', preheating: 'Heizt vor', slicing: 'Slicing', auto_leveling: 'Auto-Leveling', vibrating: 'Vibrationskalibrierung', flow_calibrating: 'Fluss-Kalibrierung', drying: 'Trocknet', paused: 'Pausiert', pausing: 'Pausiert', free: 'Bereit', idle: 'Bereit', ready: 'Bereit', busy: 'Beschäftigt', offline: 'Offline' };
const KX_RUN = ['leveling', 'printing', 'downloading', 'checking', 'preheating', 'slicing', 'auto_leveling', 'vibrating', 'flow_calibrating', 'drying', 'paused', 'pausing'];
const KX_SLOTS = {};
[1, 2].forEach((b) => [1, 2, 3, 4].forEach((n) => { KX_SLOTS[`b${b}s${n}`] = { l: `Box ${b} Slot ${n}`, dom: 'sensor', wide: /anycubic|kobra|ace/, re: new RegExp(`box[ _]?${b}[ _]?slot[ _]?${n}(?![0-9])${b === 1 ? `|(?:ace.?fach|ace.?slot)[ _]?${n}(?![0-9])` : ''}`), not: /remain|verbleib|feed(?!er)|preis|price|gewicht|weight|%/ }; }));
const kxColor = (st) => {
  const a = st.attributes; const h2 = a.color_hex;
  if (typeof h2 === 'string' && /^#?[0-9a-f]{6}$/i.test(h2)) return h2[0] === '#' ? h2 : `#${h2}`;
  if (Array.isArray(a.color) && a.color.length >= 3 && a.color.slice(0, 3).every((v) => Number.isFinite(Number(v)))) return `rgb(${a.color.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(Number(v))))).join(',')})`;
  return '';
};
registerDevice({
  type: 'kobrax', label: '3D-Drucker Anycubic Kobra X', icon: 'mdi:printer-3d-nozzle', desc: 'Status, Fortschritt, Temperaturen mit Zielwert, Lüfter, Filament-Slots und Kamera-Licht (Integration Anycubic Kobra X LAN oder Anycubic Cloud & LAN)', size: 'w',
  main: { dom: 'sensor', platform: ['anycubic_kobra_x_lan', 'anycubic_cloud'], prefer: /print.?status|druckstatus|printer.?state/ },
  fields: {
    status: { l: 'Druckstatus', dom: 'sensor', re: /print.?status|druckstatus/ },
    state: { l: 'Druckerstatus', dom: 'sensor', re: /printer.?state|aktueller.?status/ },
    task: { l: 'Druckauftrag', dom: 'sensor', re: /print.?task|druckauftrag/ },
    progress: { l: 'Fortschritt', dom: 'sensor', re: /print.?progress|druckfortschritt/ },
    layer: { l: 'Aktuelle Schicht', dom: 'sensor', re: /current.?layer|aktuelle.?schicht/ },
    layers: { l: 'Schichten gesamt', dom: 'sensor', re: /total.?layers|schichten.?gesamt/ },
    left: { l: 'Restzeit', dom: 'sensor', re: /remaining.?print.?time|restzeit/ },
    ptime: { l: 'Druckzeit', dom: 'sensor', re: /print.?time|verstrichene.?zeit/, not: /remain|rest|total|gesamt/ },
    filament: { l: 'Filament verbraucht', dom: 'sensor', re: /filament.?used|verbrauchtes.?filament/ },
    nozzle: { l: 'Düse', dom: 'sensor', re: /nozzle|dusentemperatur/, not: /target|soll|einstellen/ },
    bed: { l: 'Bett', dom: 'sensor', re: /bed|betttemperatur/, not: /target|soll|einstellen/ },
    nozt: { l: 'Düse Zieltemperatur', dom: 'number', re: /nozzle|dusentemperatur/ },
    bedt: { l: 'Bett Zieltemperatur', dom: 'number', re: /bed|betttemperatur/ },
    fan: { l: 'Lüfter Modell', dom: 'sensor', re: /fan.?speed|lufter.?geschwindigkeit/, not: /aux|box|hilfs|zusatz|kammer|einstellen/ },
    aux: { l: 'Lüfter Aux', dom: 'sensor', re: /aux.?fan|zusatzlufter/ },
    boxfan: { l: 'Lüfter Gehäuse', dom: 'number', re: /box.?fan|kammerlufterstufe/ },
    light: { l: 'Kamera-Licht', dom: 'light', re: /camera|light|licht|beleuchtung/ },
    loaded: { l: 'Aktiver Slot', dom: 'sensor', wide: /anycubic|kobra|ace/, re: /loaded.?slot|geladenes.?ace/ },
    ...KX_SLOTS,
  },
  render: (c, iv, F0, st) => {
    /* Die Haupt-Entität wird bei der Suche übersprungen, kann aber selbst ein Feld sein (z. B. der Druckstatus) */
    const F = { ...F0 }; const FD = DEVTPL.kobrax.fields;
    Object.keys(FD).forEach((k) => { if (!F[k] && !(iv.map && iv.map[k] === '-') && c._dvMatch(iv.main, FD[k])) F[k] = iv.main; });
    const S = (k) => c._dvS(F[k]);
    const key = (s2) => (s2 ? norm(s2.state).trim().replace(/[\s-]+/g, '_') : '');
    const pk = key(S('status')) || key(S('state'));
    const run = KX_RUN.includes(pk); const paused = pk === 'paused' || pk === 'pausing';
    const r0 = c._hass.entities && c._hass.entities[iv.main]; const dd = r0 && r0.device_id && c._hass.devices && c._hass.devices[r0.device_id];
    const name = iv.title || (dd && (dd.name_by_user || dd.name)) || 'Kobra X';
    const prog = c._num(F.progress); const left = c._num(F.left);
    const sub = [KX_ST[pk] || (pk ? pk.replace(/_/g, ' ') : 'Unbekannt'), pk === 'printing' && left !== null && left > 0 ? `noch ${hmMin(Math.round(left))}` : ''].filter(Boolean).join(' · ');
    const big = run && prog !== null ? `<div class="big">${c._de(prog, 0)} %</div>` : '';
    const task = S('task'); const ly = c._num(F.layer); const lys = c._num(F.layers);
    const bar = run && prog !== null ? `<div class="dvm"><div data-act="info" data-id="${F.progress}"><b>${task ? esc(c._state(task)) : 'Druck'}</b><span>${ly !== null ? `Schicht ${c._de(ly, 0)}${lys !== null ? ` von ${c._de(lys, 0)}` : ''}` : ''}</span><i><u style="width:${Math.max(1, Math.min(100, prog))}%"></u></i></div></div>` : '';
    const err = pk === 'failed' ? '<div class="dverr"><ha-icon icon="mdi:alert-circle"></ha-icon><div>Druck fehlgeschlagen oder abgebrochen</div></div>' : '';
    const temp = (l, cur, tgt) => {
      if (!cur) return '';
      const v = parseFloat(cur.state); if (isNaN(v)) return '';
      return `<div data-act="info" data-id="${cur.entity_id}"><small>${l}</small><b>${c._de(v, 0)}${tgt !== null && tgt > 0 ? ` / ${c._de(tgt, 0)}` : ''} °C</b></div>`;
    };
    const dur = (l, s2) => { const v = s2 ? parseFloat(s2.state) : NaN; return isNaN(v) ? '' : `<div data-act="info" data-id="${s2.entity_id}"><small>${l}</small><b>${hmMin(Math.round(v))}</b></div>`; };
    const stat = (l, s2, d) => dvStat(c, l, s2, d);
    const stats = [temp('Düse', S('nozzle'), c._num(F.nozt)), temp('Bett', S('bed'), c._num(F.bedt)), run ? dur('Druckzeit', S('ptime')) : '', run ? stat('Filament', S('filament'), 1) : '', stat('Lüfter', S('fan'), 0), stat('Aux-Lüfter', S('aux'), 0), stat('Gehäuse-Lüfter', S('boxfan'), 0)].join('');
    const ctl = (l, id, step, start) => {
      const n = id && c._dvS(id); if (!n) return '';
      const v = parseFloat(n.state);
      return `<div class="kxr"><span>${l}</span><div><button class="pill" data-act="knum" data-id="${id}" data-d="${-step}" data-s="${start}">−${step}</button><b>${isNaN(v) ? '–' : `${c._de(v, 0)} °C`}</b><button class="pill" data-act="knum" data-id="${id}" data-d="${step}" data-s="${start}">+${step}</button><button class="pill" data-act="knum" data-id="${id}" data-v="0">Aus</button></div></div>`;
    };
    const ctls = [ctl('Düse soll', F.nozt, 5, 200), ctl('Bett soll', F.bedt, 5, 60)].join('');
    const ld = c._num(F.loaded);
    const slots = Object.keys(KX_SLOTS).map((k) => {
      const sl = S(k); if (!sl) return '';
      const col = kxColor(sl); const no = Number(k[3]);
      return `<div class="${k[1] === '1' && ld === no ? 'on' : ''}" data-act="info" data-id="${sl.entity_id}"><i style="${col ? `background:${col}` : ''}"></i><small>${esc(c._state(sl))}</small></div>`;
    }).join('');
    const lg = S('light');
    const pills = lg ? `<div class="dvf"><button class="pill ${lg.state === 'on' ? 'sel' : ''}" data-act="toggle" data-id="${lg.entity_id}"><ha-icon icon="mdi:lightbulb-outline"></ha-icon>Kamera-Licht</button></div>` : '';
    return `<div class="dvc kx ${run && !paused ? 'run' : ''}"><div class="dvh" data-act="info" data-id="${iv.main}"><div class="ib"><ha-icon icon="mdi:printer-3d-nozzle"></ha-icon></div><div class="tt"><b>${esc(name)}</b><span>${esc(sub)}</span></div>${big}</div>
      ${err}${bar}${stats ? `<div class="dvs">${stats}</div>` : ''}${ctls ? `<div class="dvm kxc">${ctls}</div>` : ''}${slots ? `<div class="kxs">${slots}</div>` : ''}${pills}</div>`;
  },
});
/* Heizung (Room Climate, Heizungssteuerung; früher Smartdome Heat Control): Raumstatus, Fensterpause und Gas-Ersparnis. Alle Werte stammen aus den
   Attributen des Status-Sensors, es ist keine weitere Zuordnung nötig. Die Entitäten gehören zur Integration room_climate; Installationen,
   die noch die frühere Integration smartdome_heat_control nutzen, werden weiter erkannt. Der Gerätetyp heißt intern weiter „smartdome“,
   damit bestehende Konfigurationen unverändert bleiben. */
const HEAT_PLATFORMS = ['room_climate', 'smartdome_heat_control'];
/* Zugehöriges Thermostat: Status-Sensor und climate der Integration haben kein gemeinsames Gerät, aber denselben Raumnamen vor „ – “ */
const sdClimate = (c, iv) => {
  const m = iv.map && iv.map.climate; if (m === '-') return null; if (m && c._hass.states[m]) return m;
  const base = (st) => String((st && st.attributes && st.attributes.friendly_name) || '').split(/\s+[–-]\s+/)[0].trim().toLowerCase();
  const room = base(c._hass.states[iv.main]); const stem = iv.main.split('.')[1].replace(/_status$/, '');
  let hit = null;
  for (const id in c._hass.states) {
    if (dom(id) !== 'climate') continue; const r = c._hass.entities && c._hass.entities[id];
    if (!r || !HEAT_PLATFORMS.includes(r.platform)) continue;
    if (id.split('.')[1].startsWith(`${stem}_`) || (room && base(c._hass.states[id]) === room)) { hit = id; break; }
  }
  return hit;
};
const SD_REASON = { heating: 'Heizt', normal_idle: 'Bereit', window_pause: 'Pausiert, Fenster offen', disabled: 'Aus', sensor_fault: 'Sensorfehler', comfort_override: 'Komfort-Anforderung', outdoor_cutoff: 'Außentemperatur-Abschaltung', minimum_temperature_heating: 'Mindesttemperatur' };
registerDevice({
  type: 'smartdome', label: 'Heizung', icon: 'mdi:radiator', desc: 'Raumstatus, Fensterpause, Pausenzeit und gesparte Gas-Menge (Room Climate Heizungssteuerung)', size: 'w',
  main: { dom: 'sensor', dc: 'enum', platform: HEAT_PLATFORMS, prefer: /status/ },
  fields: { climate: { l: 'Thermostat (Steuerung)', dom: 'climate', platform: HEAT_PLATFORMS } },
  opts: [{ k: 'open', l: 'Details (Pause, Gas, Verlauf) standardmäßig aufgeklappt', def: 0, bool: true }],
  render: (c, iv, F, st) => {
    const a = st.attributes; const id = iv.main;
    const name = iv.title || String(a.friendly_name || id).replace(/\s*[–-]\s*Status$/i, '');
    const reason = a.control_reason || 'normal_idle'; const pause = reason === 'window_pause' || a.window_pause_active === true;
    const run = st.state === 'heating';
    const sub = SD_REASON[reason] || String(reason).replace(/_/g, ' ');
    const cur = typeof a.current_temperature === 'number' ? a.current_temperature : parseFloat(a.current_temperature);
    const tgt = typeof a.target_temperature === 'number' ? a.target_temperature : parseFloat(a.target_temperature);
    const big = Number.isFinite(cur) ? `<div class="big">${c._de(cur, 1)} °</div>` : '';
    const warn = a.window_open === true ? `<div class="dverr"><ha-icon icon="mdi:window-open-variant"></ha-icon><div>${pause ? 'Fenster offen, Heizung pausiert' : 'Fenster offen'}</div></div>` : '';
    const CID = sdClimate(c, iv); const cl = CID && c._hass.states[CID]; const clOk = cl && cl.state !== 'unavailable';
    const ctl = clOk ? (() => {
      const ca = cl.attributes; const ctgt = Number(ca.temperature); const off = cl.state === 'off';
      const stp = Number(ca.target_temp_step) > 0 ? Number(ca.target_temp_step) : 0.5;
      return `<div class="kxr sdc"><div><button class="pill" data-act="sdt" data-id="${CID}" data-d="${-stp}" aria-label="Kälter">−</button><b>${Number.isFinite(ctgt) && !off ? `${c._de(ctgt, 1)} °C` : 'Aus'}</b><button class="pill" data-act="sdt" data-id="${CID}" data-d="${stp}" aria-label="Wärmer">+</button></div><button class="pill ${off ? '' : 'sel'}" data-act="sdm" data-id="${CID}"><ha-icon icon="mdi:power"></ha-icon>${off ? 'Einschalten' : 'Ausschalten'}</button></div>`;
    })() : '';
    const tile = (l, v) => `<div data-act="info" data-id="${id}"><small>${l}</small><b>${v}</b></div>`;
    const min = (k) => { const v = Number(a[k]); return Number.isFinite(v) ? hmMin(Math.round(v)) : null; };
    const gas = (k) => { const v = Number(a[k]); return Number.isFinite(v) ? `${c._de(v, v < 10 ? 2 : 1)} m³` : null; };
    const has = a.window_pause_today_min !== undefined;
    const soll = Number.isFinite(tgt) && !ctl ? tile('Soll', `${c._de(tgt, 1)} °C`) : '';
    const tiles = has ? [tile('Pause heute', min('window_pause_today_min')), tile('Gas heute', gas('gas_saved_today_m3')), tile('Gas Monat', gas('gas_saved_month_m3')), tile('Gas Jahr', gas('gas_saved_year_m3')), tile('Gas gesamt', gas('gas_saved_total_m3'))].join('') : '';
    const hist = Array.isArray(a.window_pause_history) ? a.window_pause_history.map(Number).filter(Number.isFinite) : [];
    const mx = Math.max(1, ...hist);
    const bars = hist.length && hist.some((v) => v > 0)
      ? `<div class="sdm"><small>Pause pro Tag, letzte ${hist.length} Tage</small><div class="sdh">${hist.map((v) => `<i title="${hmMin(Math.round(v))}" style="height:${Math.max(4, Math.round((v / mx) * 100))}%"></i>`).join('')}</div></div>` : '';
    const open = dvFoldOpen(c, iv); const det = tiles || bars;
    return `<div class="dvc ${run ? 'run' : ''}"><div class="dvh" data-act="info" data-id="${id}"><div class="ib"><ha-icon icon="${pause ? 'mdi:window-open-variant' : run ? 'mdi:radiator' : 'mdi:radiator-off'}"></ha-icon></div><div class="tt"><b>${esc(name)}</b><span>${esc(sub)}</span></div>${big}</div>
      ${warn}${ctl}${soll ? `<div class="dvs">${soll}</div>` : ''}${det && open ? `${tiles ? `<div class="dvs">${tiles}</div>` : ''}${bars}` : ''}${det ? dvFoldBtn(iv, open, 'Details') : ''}</div>`;
  },
});
registerCard({ id: 'proxmox', label: 'Proxmox', icon: 'mdi:server', size: 'w', items: (c) => {
  const l = c._pxDevices();
  return l.length ? [{ id: 'proxmox', html: c._pxHtml(l), size: 'w' }] : [];
} });
/* Packstation: Sensoren der Integration dhl_packstation_availability, z. B. sensor.dhl_packstation_<station>_freie_facher_<gesamt|s|m|l|xl>. Mehrere Stationen werden in einer Karte untereinander gezeigt. */
registerCard({ id: 'packstation', label: 'Packstation', icon: 'mdi:package-variant', size: 'w', items: (c) => {
  if (c._dvAll().some((x) => x.type === 'packstation')) return [];
  const l = c._psStations();
  return l.length ? [{ id: 'packstation', html: c._psHtml(l), size: 'w' }] : [];
} });
/* Familienplaner: Integration familienplaner (SniperWCW/Familienkalender). Erscheint nur, wenn die Integration vorhanden ist. */
registerCard({ id: 'family', label: 'Familienplaner', icon: 'mdi:calendar-account', home: true, size: 'w', items: (c) => {
  if (!c._fpOn() || c._dvAll().some((x) => x.type === 'family')) return [];
  const h = c._fpHtml();
  return h ? [{ id: 'family', html: h, size: 'w' }] : [];
} });
registerCard({ id: 'batt_all', label: 'Batterien Übersicht', icon: 'mdi:battery-heart-variant', size: 'w', items: (c) => {
  const l = c._batteries(true);
  return l.length ? [{ id: 'batt_all', html: c._battAllHtml(l), size: 'w' }] : [];
} });
/* Packstation: eine Gerätekarte pro Station (Sensoren der Integration dhl_packstation_availability). Wird mindestens eine angelegt, entfällt die automatische Sammelkarte. */
registerDevice({
  type: 'packstation', label: 'Packstation', icon: 'mdi:package-variant', desc: 'Freie Fächer je Größe einer DHL-Packstation', size: 'w',
  main: { dom: 'sensor', platform: 'dhl_packstation_availability', re: /^sensor\.dhl_packstation_.+_freie_facher_gesamt$/, prefer: /packstation/ },
  fields: {},
  render: (c, iv) => {
    const m = PS_RE.exec(iv.main); const l = c._psStations().filter((x) => !m || x.key === m[1]);
    if (l.length) return c._psHtml(l);
    return c._edit ? '<div class="dvc"><div class="dvh"><div class="ib"><ha-icon icon="mdi:package-variant"></ha-icon></div><div class="tt"><b>Packstation</b><span>Keine Daten für diese Station</span></div></div></div>' : '';
  },
});
/* Familienplaner: Integration familienplaner. Es wird nur eine Familienplaner-Karte gezeichnet; mit einer Gerätekarte entfällt die automatische Karte. */
registerDevice({
  type: 'family', label: 'Familienplaner', icon: 'mdi:calendar-account', desc: 'Termine heute und morgen je Person, nicht zugeordnete Termine, Tagesübersicht', size: 'w',
  main: { dom: 'sensor', platform: 'familienplaner', re: /^sensor\.familienplaner_/, prefer: /familienplaner/ },
  fields: {},
  render: (c, iv) => {
    const first = c._dvAll().find((x) => x.type === 'family');
    if (first && first.id !== iv.id) return c._edit ? '<div class="dvc"><div class="dvh"><div class="ib"><ha-icon icon="mdi:calendar-account"></ha-icon></div><div class="tt"><b>Familienplaner</b><span>Es wird nur eine Familienplaner-Karte gezeichnet. Diese hier bitte löschen.</span></div></div></div>' : '';
    return c._fpHtml();
  },
});
/* Pakete: Sensor mit den Attributen dhl und amazon (z. B. Paketverfolgung). Mehrere Karten möglich, jede für ihren Sensor. Mit einer Gerätekarte entfällt die automatische Paket-Karte. */
registerDevice({
  type: 'pkg', label: 'Pakete', icon: 'mdi:package-variant-closed', desc: 'Offene und zuletzt zugestellte Sendungen (DHL, Amazon) mit Status und Fortschritt', size: 'w',
  main: { dom: 'sensor', re: /paket|package|parcel/, prefer: /paket|package|parcel/ },
  fields: {},
  opts: [{ k: 'count', l: 'Sendungen anzeigen (Anzahl)', def: 10, min: 1, max: 50, step: 1 }, { k: 'days', l: 'Zugestellte anzeigen (Tage)', def: PKG_DAYS, min: 0, max: 30, step: 1 }],
  render: (c, iv, F, st) => {
    const pk = c._pkgs(st, dvOpt(iv, 'days'));
    if (pk && c._calm && c._calm() && !c._edit) {
      const open = !!(c._exp && c._exp.has(iv.id));
      const gone = (x) => /storniert|r(ü|ue)cksend|cancel|return/i.test(`${x.status || ''} ${x.short_status || ''}`);
      const act = { ...pk, dhl: pk.dhl.filter((x) => !gone(x)), amz: pk.amz.filter((x) => !gone(x)) };
      const hidden = open || pk.dhl.length + pk.amz.length > Math.min(2, act.dhl.length + act.amz.length);
      const panel = c._pkgPanel(open ? pk : act, open ? dvOpt(iv, 'count') : 2);
      return hidden ? panel.replace(/<\/div>$/, () => `${moreBtn(iv.id, open)}</div>`) : panel;
    }
    return pk ? c._pkgPanel(pk, dvOpt(iv, 'count')) : (c._edit ? '<div class="dvc"><div class="dvh"><div class="ib"><ha-icon icon="mdi:package-variant-closed"></ha-icon></div><div class="tt"><b>Pakete</b><span>Keine Sendungsdaten an diesem Sensor</span></div></div></div>' : '');
  },
});
/* Mealie Grocy Bridge, Vorrat: Richtwerte und Zuordnungstabellen (Quelle: BLE) */
const VR_CHILD = 0.7;
const VR_KCAL = 2200; // BLE/DGE-Richtwert für den Notvorrat, Kinder wie bei den Mengen mit 70 %
const VR_CHILD_DRINK = 1;
const VR_OIL = 0.92;

// Reihenfolge = Priorität: passt ein Produkt auf mehrere Gruppen, zählt es nur in der ersten.
// Suchbegriffe sind normalisiert (klein, ohne Umlaute, ß = ss). Bis 2 Zeichen zählt nur das
// ganze Wort, 3 Zeichen der Wortanfang, ab 4 Zeichen auch ein Wortteil ('Glasnudeln' → 'nudel').
const VR_CATS = [
  {
    id: 'grain',
    title: 'Getreide, Brot, Kartoffeln',
    icon: 'mdi:bread-slice-outline',
    measurement: 'grams',
    adultDailyTarget: 330,
    alternatives: ['Vollkornbrot', 'Knäckebrot', 'Zwieback', 'Reis', 'Nudeln', 'Haferflocken', 'Kartoffeln'],
    keywords: [
      'brot', 'zwieback', 'reis', 'nudel', 'noodle', 'ramen', 'ramyun', 'udon', 'chapaghetti',
      'spaghetti', 'fusilli', 'farfalle', 'penne', 'tortiglioni', 'lasagne', 'spatzle', 'spaetzle',
      'gnocchi', 'hafer', 'getreide', 'muesli', 'musli', 'griess', 'semola', 'mehl', 'couscous',
      'bulgur', 'quinoa', 'polenta', 'graupen', 'kartoffel',
    ],
  },
  {
    id: 'vegetables',
    title: 'Gemüse und Hülsenfrüchte',
    icon: 'mdi:carrot',
    measurement: 'grams',
    adultDailyTarget: 400,
    alternatives: ['Tomaten', 'Erbsen', 'Mais', 'Karotten', 'Sauerkraut', 'Linsen', 'Bohnen'],
    keywords: [
      'gemuse', 'gemuese', 'tomat', 'passata', 'erbs', 'mais', 'bohn', 'linse', 'karott', 'mohre',
      'paprika', 'gurk', 'zucchini', 'sauerkraut', 'rotkohl', 'rotkraut', 'pilz', 'champignon',
      'kichererb', 'spinat', 'mangold', 'brokkoli', 'blumenkohl', 'kohlrabi', 'eintopf',
    ],
  },
  {
    id: 'fruit',
    title: 'Obst, Nüsse',
    icon: 'mdi:fruit-cherries',
    measurement: 'grams',
    adultDailyTarget: 250,
    alternatives: ['Apfelmus', 'Trockenobst', 'Birnen', 'Pfirsiche', 'Rosinen', 'Nüsse'],
    keywords: [
      'obst', 'apfel', 'birn', 'pfirs', 'aprik', 'mandarin', 'orange', 'ananas', 'beere', 'rosin',
      'pflaum', 'mango', 'banan', 'kirsch', 'nuss', 'nusse', 'mandel', 'cashew', 'pistazie',
    ],
  },
  {
    id: 'milk',
    title: 'Milch und Milchprodukte',
    icon: 'mdi:cow',
    measurement: 'grams',
    adultDailyTarget: 260,
    alternatives: ['H-Milch', 'Joghurt', 'Hartkäse', 'Kondensmilch', 'Pflanzendrinks'],
    keywords: [
      'milch', 'joghurt', 'kase', 'quark', 'skyr', 'kefir', 'sahne', 'mozzarella', 'mozarella',
      'feta', 'pflanzendrink', 'haferdrink', 'sojadrink',
    ],
  },
  {
    id: 'protein',
    title: 'Fleisch, Fisch, Eier, Ersatz',
    icon: 'mdi:food-drumstick-outline',
    measurement: 'grams',
    adultDailyTarget: 120,
    alternatives: ['Fischkonserven', 'Wurst', 'Eier', 'Tofu', 'Lupinen', 'Veggie-Ersatz'],
    keywords: [
      'fleisch', 'fisch', 'ei', 'eier', 'wurst', 'wiener', 'schinken', 'thunfisch', 'makrele',
      'sardine', 'huhn', 'hahnchen', 'chicken', 'nugget', 'pute', 'rind', 'schwein', 'beef',
      'corned', 'gulasch', 'hack', 'salami', 'frikadell', 'schnitzel', 'terrine', 'garnele',
      'prawn', 'muschel', 'tofu', 'tempeh', 'lupine', 'seitan', 'protein',
    ],
  },
  {
    id: 'fats',
    title: 'Fette und Öle',
    icon: 'mdi:bottle-tonic-plus-outline',
    measurement: 'grams',
    adultDailyTarget: 35,
    alternatives: ['Olivenöl', 'Sonnenblumenöl', 'Rapsöl', 'Butter', 'Margarine', 'Nussmus'],
    keywords: [
      'ol', 'oel', 'olivenol', 'rapsol', 'sonnenblumenol', 'speiseol', 'kokosol', 'butter',
      'margarine', 'schmalz', 'ghee', 'nussmus',
    ],
  },
  {
    id: 'drinks',
    title: 'Getränke',
    icon: 'mdi:cup-water',
    measurement: 'liters',
    adultDailyTarget: 2,
    childDailyTarget: VR_CHILD_DRINK,
    alternatives: ['Mineralwasser', 'Saft', 'Tee', 'Kaffee', 'Haltbare Schorlen'],
    keywords: ['wasser', 'saft', 'nektar', 'cola', 'limonade', 'schorle', 'getrank', 'sirup'],
  },
];

const VR_CAT_IDS = VR_CATS.map((category) => category.id);
const VR_IGNORE = ['none', 'ignore', 'keine', 'ignorieren'];

// Feste Regeln vor der Suchbegriff-Zuordnung, erste Regel gewinnt. category: null = zählt nie.
// Geprüft wird der normalisierte Produktname.
const VR_RULES = [
  // Haushalt und Drogerie
  { pattern: /(reinig|spray|seife|tabs|spuler|spulmittel|pfleger|putzmittel|schimmel|backpapier|natron|zitronensaure|lebensmittelfarbe)/, category: null },
  // Gemüseprodukte, die sonst an 'sosse' oder 'essig' hängen bleiben
  { pattern: /(tomatensosse|tomatensauce|passierte tomaten|tomaten gehackt|gehackte tomaten|tomatenmark|paprikamark|essiggurk|gewurzgurk)/, category: 'vegetables' },
  // Fisch im eigenen Saft ist kein Getränk
  { pattern: /(thunfisch|makrele|sardine|fischfilet)/, category: 'protein' },
  // Mehrdeutige Namen, die sonst in der falschen Gruppe landen
  { pattern: /(haferdrink|hafermilch|sojadrink|mandeldrink|pflanzendrink)/, category: 'milk' },
  { pattern: /(nussmus|erdnussbutter)/, category: 'fats' },
  { pattern: /preiselbeer/, category: 'fruit' },
  { pattern: /(saft|nektar|schorle)\b/, category: 'drinks' },
  // Würzmittel, Saucen, Backzutaten, Süßes, Snacks, Kaffee – laut BLE kein Teil der Grundgruppen
  { pattern: /(sauce|sosse|senf|pesto|ketchup|mayo|dressing|gewurz|\brub\b|maggi|bruhe|fond|bouillon|paste|sriracha|chilli|chili|essig|salz\b|pfeffer|zucker\b|backpulver|starke\b|schoko|tropfchen|creme|chips|snack|croki|\bpico\b|picco|apero|truffel|kaffee|kokosmilch|\btee\b|pancake)/, category: null },
  // Oliven sind kein Speiseöl
  { pattern: /\boliven?\b(?! ?ol)/, category: null },
];

// Produktgruppen aus Grocy, die ohne Konfiguration erkannt werden (normalisierter Gruppenname).
const VR_GROUPS = [
  { pattern: /(reinig|haushalt|drogerie|hygiene|kosmetik|tierbedarf)/, category: null },
  { pattern: /(gewurz|sossen|saucen|snack|sussigkeit|susswaren|backzutat|kaffee)/, category: null },
  { pattern: /(nudel|teigwar|getreide|reis|mehl|brot|backwar|kartoffel)/, category: 'grain' },
  { pattern: /(gemuse|hulsenfrucht)/, category: 'vegetables' },
  { pattern: /(obst|nuss|nusse|trockenfrucht)/, category: 'fruit' },
  { pattern: /(milch|molkerei|kase)/, category: 'milk' },
  { pattern: /(fleisch|fisch|wurst|eier|meeresfrucht)/, category: 'protein' },
  { pattern: /\b(ol|ole|oel|oele|fett|fette)\b/, category: 'fats' },
  { pattern: /(getrank|wasser|saft)/, category: 'drinks' },
];

// Typische Packungsgrößen für Artikel in 'Stück' oder ohne Einheit. Erste passende Zeile gewinnt.
const VR_UNITLESS = {
  grain: [
    { pattern: /paniermehl/, grams: 400 },
    { pattern: /mehl/, grams: 1000 },
    { pattern: /(express reis|reis mediterran|djuvec)/, grams: 250 },
    { pattern: /(ramen|ramyun|yumyum|yum yum|chapaghetti|neoguri|jjajang|asia nudeln|instant)/, grams: 75 },
    { pattern: /udon/, grams: 200 },
    { pattern: /wan tan/, grams: 250 },
    { pattern: /kartoffelpuree|kartoffelbrei/, grams: 250 },
    { pattern: /kartoffel/, grams: 1000 },
    { pattern: /(reis|graupen|griess|hafer|getreide|muesli|musli|semola|couscous|bulgur|quinoa|polenta)/, grams: 500 },
    { pattern: /(nudel|noodle|spaghetti|fusilli|farfalle|penne|tortiglioni|lasagne|spatzle|spaetzle|gnocchi)/, grams: 500 },
    { pattern: /(brot|zwieback)/, grams: 250 },
  ],
  vegetables: [
    { pattern: /(tomatenmark|paprikamark)/, grams: 200 },
    { pattern: /(passierte tomaten|tomaten gehackt|gehackte tomaten|tomatensosse|tomatensauce|passata)/, grams: 400 },
    { pattern: /linse/, grams: 500 },
    { pattern: /gurk/, grams: 300 },
  ],
  fruit: [
    { pattern: /apfelmus/, grams: 360 },
    { pattern: /(mandarin|orange|pfirs|aprik|ananas|kirsch)/, grams: 300 },
    { pattern: /(nuss|mandel|cashew|pistazie)/, grams: 200 },
  ],
  milk: [
    { pattern: /kondensmilch/, grams: 170 },
    { pattern: /milch/, grams: 1000 },
    { pattern: /sahne/, grams: 200 },
    { pattern: /kase/, grams: 200 },
  ],
  protein: [
    { pattern: /\beier?\b/, grams: 53 },
    { pattern: /(thunfisch|makrele|sardine|fischfilet|corned beef|terrine)/, grams: 180 },
    { pattern: /(tofu|tempeh|protein)/, grams: 200 },
  ],
  fats: [
    { pattern: /(butter|margarine|schmalz)/, grams: 250 },
    { pattern: /(ol|oel)\b/, grams: 500 },
  ],
  drinks: [
    { pattern: /wasser/, liters: 1.5 },
    { pattern: /(saft|nektar|cola|limonade|schorle|getrank)/, liters: 1 },
  ],
};

// Rückfall, wenn keine Zeile oben passt (Liter-Gruppen schätzen nie).
const VR_FALLBACK = {
  grain: 500,
  vegetables: 400,
  fruit: 250,
  milk: 250,
  protein: 250,
  fats: 500,
};

function vrNorm(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function vrKw(tokens, keyword) {
  if (keyword.length <= 2) return tokens.some((token) => token === keyword);
  if (keyword.length === 3) return tokens.some((token) => token.startsWith(keyword));
  return tokens.some((token) => token.includes(keyword));
}

/* ---------- Vorrat: Berechnung (aus der Karte der Integration übernommen, damit die Zahlen gleich bleiben) ---------- */
const vrUnit = (v) => {
  const raw = vrNorm(v);
  return ({ g: 'g', gram: 'g', gramm: 'g', gr: 'g', kg: 'kg', mg: 'mg', ml: 'ml', l: 'l', liter: 'l', cl: 'cl', dl: 'dl', st: 'piece', stk: 'piece', stck: 'piece', stueck: 'piece', stuck: 'piece', piece: 'piece', pcs: 'piece', portion: 'piece' })[raw] || raw;
};
/* Liefert die eine Gruppe, in der ein Artikel zählt, oder null: Grocy-Produktgruppe, feste Regeln, Suchbegriffe */
const vrCat = (item) => {
  const group = vrNorm(item && item.product_group);
  if (group) { const gr = VR_GROUPS.find((r) => r.pattern.test(group)); if (gr) return gr.category; }
  const name = vrNorm(item && item.name); if (!name) return null;
  const rule = VR_RULES.find((r) => r.pattern.test(name)); if (rule) return rule.category;
  const tokens = name.split(' ');
  const cat = VR_CATS.find((x) => x.keywords.some((k) => vrKw(tokens, k)));
  return cat ? cat.id : null;
};
const vrEst = (item, cat) => {
  const amount = Number(item.amount) || 0; if (amount <= 0) return 0;
  const name = vrNorm(item.name); const est = (VR_UNITLESS[cat.id] || []).find((e) => e.pattern.test(name));
  if (cat.measurement === 'liters') return est && est.liters ? amount * est.liters : 0;
  if (est && est.grams) return amount * est.grams;
  return amount * (VR_FALLBACK[cat.id] || 0);
};
const vrConv = (item, cat) => {
  const amount = Number(item.amount) || 0; const unit = vrUnit(item.unit); if (amount <= 0) return 0;
  if (cat.measurement === 'liters') {
    if (unit === 'l') return amount; if (unit === 'ml') return amount / 1000; if (unit === 'cl') return amount / 100; if (unit === 'dl') return amount / 10;
    return vrEst(item, cat);
  }
  const dens = cat.id === 'fats' ? VR_OIL : 1;
  if (unit === 'kg') return amount * 1000; if (unit === 'g') return amount; if (unit === 'mg') return amount / 1000;
  if (unit === 'ml') return amount * dens; if (unit === 'cl') return amount * 10 * dens; if (unit === 'dl') return amount * 100 * dens; if (unit === 'l') return amount * 1000 * dens;
  return vrEst(item, cat); /* Stück, Packungen, unbekannte Einheiten: typische Packungsgröße */
};
const vrTarget = (cat, adults, children, days) => cat.adultDailyTarget * adults * days + (cat.childDailyTarget !== undefined ? cat.childDailyTarget : cat.adultDailyTarget * VR_CHILD) * children * days;
const vrAmt = (v, m) => (m === 'liters' ? `${v.toFixed(v >= 10 ? 0 : 1).replace('.', ',')} l` : v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1).replace('.', ',')} kg` : `${Math.round(v)} g`);
const vrDays = (v) => (!Number.isFinite(v) || v <= 0 ? '0' : v >= 10 ? `${Math.floor(v)}` : v.toFixed(1).replace('.', ','));
const vrReach = (v) => (!Number.isFinite(v) || v <= 0 ? 'Nicht abgedeckt' : v < 1 ? '< 1 Tag' : v >= 10 ? `${Math.floor(v)} Tage` : `${v.toFixed(1).replace('.', ',')} Tage`);
/* Kalorien-Reichweite: Menge mal kcal je Lagereinheit (Grocy-Feld „Kalorien“) über alle Artikel, die in einer Gruppe zählen */
const vrKcal = (usable, adults, children, kcalPer) => {
  const need = kcalPer * adults + kcalPer * VR_CHILD * children; let total = 0; let counted = 0; const missing = [];
  usable.forEach((it) => {
    if (!vrCat(it)) return;
    const cal = Number(it.calories); const am = Number(it.amount);
    if (Number.isFinite(cal) && cal > 0 && Number.isFinite(am) && am > 0) { total += cal * am; counted += 1; } else missing.push(it.name || '?');
  });
  const days = need > 0 ? total / need : 0; const fmt = (n) => Math.round(n).toLocaleString('de-DE');
  return {
    total, days, need, counted, missing: missing.length,
    label: counted === 0 ? 'Keine Daten' : vrReach(days),
    detail: counted === 0 ? 'In Grocy sind für diese Artikel keine Kalorien gepflegt' : `${fmt(total)} kcal · Bedarf ${fmt(need)} kcal/Tag`,
    warning: missing.length > 0 && counted > 0 ? `${missing.length} Artikel ohne Kalorien in Grocy, nicht mitgezählt: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ' …' : ''}` : '',
  };
};
const vrBuild = (stock, o) => {
  const usable = stock.filter((it) => it && it.status !== 'expired');
  const by = new Map(VR_CAT_IDS.map((id) => [id, []]));
  usable.forEach((it) => { const id = vrCat(it); if (id) by.get(id).push(it); });
  const cats = VR_CATS.map((cat) => {
    const target = vrTarget(cat, o.adults, o.children, o.days); const daily = vrTarget(cat, o.adults, o.children, 1);
    const hit = by.get(cat.id).map((item) => ({ item, v: vrConv(item, cat) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
    const ext = cat.id === 'drinks' ? o.water : 0;
    const actual = hit.reduce((s, x) => s + x.v, 0) + ext;
    const score = Math.max(0, Math.min(100, target > 0 ? (actual / target) * 100 : 0));
    const names = hit.map((x) => x.item.name); if (ext > 0) names.unshift(`Wasser extern (${vrAmt(ext, 'liters')})`);
    return { ...cat, actual, target, reach: daily > 0 ? actual / daily : 0, score, tone: score >= 100 ? '' : score >= 50 ? 'mid' : 'lo', names, est: hit.some((x) => !['kg', 'g', 'mg', 'l', 'ml', 'cl', 'dl'].includes(vrUnit(x.item.unit)) && vrEst(x.item, cat) > 0) };
  });
  const low = cats.reduce((l, c) => (!l || c.reach < l.reach ? c : l), null);
  return {
    cats, low, expired: stock.length - usable.length,
    atTarget: cats.filter((c) => c.actual >= c.target).length,
    avg: cats.length ? cats.reduce((s, c) => s + c.score, 0) / cats.length : 0,
    zero: cats.filter((c) => c.score === 0),
    kcal: vrKcal(usable, o.adults, o.children, o.kcal),
  };
};

/* ---------- Mealie Grocy Bridge: Gerätekarten ----------
   Die drei Sensoren der Integration (SniperWCW/Grocy-Mealie_Bridge) werden je eine Gerätekarte: Rezepte und Essensplanung
   (Einplanen und Einkaufsliste per Dienst), Bestand nach Lagerort mit Suche und Vorrat (Krisenvorsorge nach BLE-Richtwerten).
   Alle Daten stehen in den Attributen der Sensoren, eine Zuordnung weiterer Entitäten ist nicht nötig. Einstellungen je Karte
   (`opts` der Vorlage) erscheinen im Zahnrad unter „Einstellungen“. */
const MG_PLAN = [['breakfast', 'Frühstück', 'mdi:coffee'], ['lunch', 'Mittag', 'mdi:white-balance-sunny'], ['dinner', 'Abend', 'mdi:weather-night']];
const MG_ENTRY = { breakfast: 'Frühstück', lunch: 'Mittagessen', dinner: 'Abendessen', side: 'Beilage', snack: 'Snack', dessert: 'Dessert', meal: 'Mahlzeit' };
const MG_STATUS = { expired: 'abgelaufen', expiring: 'läuft bald ab' };
const mgS = (c) => c._mg || (c._mg = { page: {}, sched: {}, q: {}, open: {}, msg: {} });
const dvOpt = (iv, k) => {
  const o = (DEVTPL[iv.type].opts || []).find((x) => x.k === k); if (!o) return undefined;
  const v = iv.opts && iv.opts[k]; return v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.max(o.min ?? -Infinity, Math.min(o.max ?? Infinity, Number(v))) : o.def;
};
/* Einklappbare Details einer Gerätekarte: Zustand pro Karte im Speicher, Vorgabe über die Option „open“ */
const dvFoldOpen = (c, iv) => { const o = c._dvOpen || {}; return iv.id in o ? !!o[iv.id] : !!dvOpt(iv, 'open'); };
const dvFoldBtn = (iv, open, label) => `<div class="dvf"><button class="pill dvt" data-act="dvfold" data-id="${iv.id}" aria-expanded="${open}"><ha-icon icon="mdi:chevron-${open ? 'up' : 'down'}"></ha-icon>${open ? 'Weniger' : label}</button></div>`;
const mgCap = (s) => { const t = String(s || '').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const mgDate = (s) => { const p = String(s || '').slice(0, 10).split('-'); return p.length === 3 ? `${p[2]}.${p[1]}.${p[0]}` : String(s || ''); };
const mgDay = (s) => { const d = new Date(`${String(s).slice(0, 10)}T12:00:00`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }); };
const mgHead = (id, ic, name, sub, big) => `<div class="dvh" data-act="info" data-id="${id}"><div class="ib"><ha-icon icon="${ic}"></ha-icon></div><div class="tt"><b>${esc(name)}</b><span>${esc(sub)}</span></div>${big || ''}</div>`;
const mgWait = (iv, st, ic, label) => `<div class="dvc"><div class="dvh" data-act="info" data-id="${iv.main}"><div class="ib"><ha-icon icon="${ic}"></ha-icon></div><div class="tt"><b>${esc(iv.title || label)}</b><span>${esc(st && ['unavailable', 'unknown'].includes(st.state) ? 'Sensor nicht verfügbar' : 'Warte auf Daten')}</span></div></div></div>`;
const MG_MAIN = (attr, prefer) => ({ dom: 'sensor', platform: 'mealie_grocy_bridge', attr, prefer });

registerDevice({
  type: 'mgrecipe', label: 'Rezepte & Essensplanung', icon: 'mdi:chef-hat', desc: 'Kochvorschläge aus Mealie passend zum Grocy-Bestand mit Einplanen, Einkaufsliste und Speiseplan (Integration Mealie Grocy Bridge)', size: 'w', attrSig: true,
  main: MG_MAIN('recipes', /kochvorschl/),
  fields: {},
  opts: [{ k: 'count', l: 'Rezepte pro Seite', def: 3, min: 1, max: 10, step: 1 }, { k: 'plan', l: 'Speiseplan anzeigen', def: 1, bool: true }],
  render: (c, iv, F, st) => {
    const a = st.attributes; if (!Array.isArray(a.recipes)) return mgWait(iv, st, 'mdi:chef-hat', 'Rezepte & Essensplanung');
    const S = mgS(c); const all = a.recipes; const per = dvOpt(iv, 'count'); const pages = Math.max(1, Math.ceil(all.length / per));
    const pg = Math.max(0, Math.min(S.page[iv.id] || 0, pages - 1)); const plan = Array.isArray(a.mealplan) ? a.mealplan : [];
    const best = all.reduce((m, r) => Math.max(m, Number(r.matchScore) || 0), 0);
    const sub = `${all.length} ${all.length === 1 ? 'Vorschlag' : 'Vorschläge'}${plan.length ? ` · ${plan.length} im Speiseplan` : ''}`;
    const rec = (r, n) => {
      const rid = r.recipeId ? String(r.recipeId) : ''; const key = `${iv.id}|${rid || `i${n}`}`; const sc = (S.sched[key] && S.sched[key].type) || 'dinner';
      const score = Number(r.matchScore) || 0; const have = Array.isArray(r.matchingIngredients) ? r.matchingIngredients : []; const miss = Array.isArray(r.missingIngredients) ? r.missingIngredients.filter((x) => String(x).trim()) : []; const basic = Array.isArray(r.basicIngredients) ? r.basicIngredients : [];
      const ds = `data-id="${esc(iv.id)}" data-r="${esc(rid)}" data-n="${n}"`; const m = S.msg[iv.id] && S.msg[iv.id].k === key ? S.msg[iv.id] : null;
      return `<div class="mgr"><div class="mgt"><b>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noreferrer">${esc(r.recipeName || 'Rezept')}</a>` : esc(r.recipeName || 'Rezept')}</b>${r.hasExpiring ? '<ha-icon class="mgf" icon="mdi:fire" title="Zutat läuft bald ab oder ist abgelaufen"></ha-icon>' : ''}<span class="mgs ${score >= 70 ? 'ok' : score >= 40 ? 'mid' : 'lo'}">${Math.round(score)} %</span></div>
        <div class="mgl"><small>Vorhanden</small><span>${have.length ? have.map((x) => `<i class="mgc ${x.status === 'expired' ? 'ex' : x.status === 'expiring' ? 'wn' : ''}">${esc(mgCap(x.name || 'Unbekannt'))}</i>`).join('') : 'Keine'}</span></div>
        <div class="mgl"><small>Einkaufen</small><span>${miss.length ? miss.map((x) => `<i class="mgc mi">${esc(mgCap(x))}</i>`).join('') : 'Nichts'}</span></div>
        ${basic.length ? `<div class="mgl"><small>Basics</small><span class="mgb">${esc(basic.map(mgCap).join(', '))}</span></div>` : ''}
        <div class="mga"><input type="date" class="mgd" data-pk="${esc(`mgd|${key}`)}" aria-label="Datum wählen">${MG_PLAN.map(([v, l, ic]) => `<button class="pill ${sc === v ? 'sel' : ''}" data-act="mg-type" data-t="${v}" ${ds}><ha-icon icon="${ic}"></ha-icon>${l}</button>`).join('')}</div>
        <div class="mga"><button class="pill" data-act="mg-plan" ${ds}><ha-icon icon="mdi:calendar-plus"></ha-icon>Einplanen</button><button class="pill ${miss.length ? '' : 'hid'}" data-act="mg-cart" ${ds}><ha-icon icon="mdi:cart-plus"></ha-icon>Einkaufsliste</button></div>
        ${m ? `<div class="mgk ${m.bad ? 'bad' : ''}"><ha-icon icon="${m.bad ? 'mdi:alert-circle' : 'mdi:check-circle'}"></ha-icon>${esc(m.t)}</div>` : ''}</div>`;
    };
    const nav = pages > 1 ? `<div class="mgn"><button class="pill" data-act="mg-page" data-id="${esc(iv.id)}" data-d="-1" ${pg === 0 ? 'disabled' : ''}>Zurück</button><span>Seite ${pg + 1} von ${pages}</span><button class="pill" data-act="mg-page" data-id="${esc(iv.id)}" data-d="1" ${pg >= pages - 1 ? 'disabled' : ''}>Weiter</button></div>` : '';
    const rg = a.mealplan_range || {}; const rng = rg.start && rg.end ? `${rg.label ? `${rg.label}: ` : ''}${mgDate(rg.start)} bis ${mgDate(rg.end)}` : '';
    const pl = dvOpt(iv, 'plan') ? `<div class="mgp"><small>Speiseplan${rng ? ` · ${esc(rng)}` : ''}</small>${plan.length ? plan.map((e) => `<div><span>${esc(e.date ? mgDay(e.date) : e.dateLabel || 'Ohne Datum')}<em>${esc(MG_ENTRY[e.entryType] || e.entryType || 'Eintrag')}</em></span><b>${esc(e.recipeName || '')}</b>${e.totalTime ? `<i>${esc(e.totalTime)}</i>` : ''}</div>`).join('') : '<div class="mge">Für den Zeitraum sind keine Einträge vorhanden.</div>'}</div>` : '';
    return `<div class="dvc mg">${mgHead(iv.main, 'mdi:chef-hat', iv.title || 'Kochvorschläge', sub, all.length ? `<div class="big">${Math.round(best)}<span class="mgu"> %</span></div>` : '')}
      ${all.length ? all.slice(pg * per, pg * per + per).map((r, i) => rec(r, pg * per + i)).join('') : '<div class="mge">Aktuell gibt es keine Kochvorschläge.</div>'}${nav}${pl}</div>`;
  },
});

registerDevice({
  type: 'mgstock', label: 'Bestand (Grocy)', icon: 'mdi:warehouse', desc: 'Grocy-Bestand nach Lagerort mit Suche, Menge und Mindesthaltbarkeit (Integration Mealie Grocy Bridge)', size: 'w', attrSig: true,
  main: MG_MAIN('items', /bestand/),
  fields: {},
  opts: [{ k: 'empty', l: 'Nicht zugeordnete Artikel zeigen', def: 1, bool: true }],
  render: (c, iv, F, st) => {
    const a = st.attributes; if (!Array.isArray(a.items)) return mgWait(iv, st, 'mdi:warehouse', 'Bestand');
    const S = mgS(c); const raw = S.q[iv.id] || ''; const q = norm(raw).trim();
    const items = a.items.filter((x) => dvOpt(iv, 'empty') || x.location !== 'Nicht zugeordnet');
    const txt = (x) => norm([x.name, x.location, x.product_group, x.unit, x.status, MG_STATUS[x.status], x.best_before_date, x.best_before_date ? mgDate(x.best_before_date) : '', x.amount].filter((v) => v !== undefined && v !== null).join(' '));
    const hit = q ? items.filter((x) => txt(x).includes(q)) : items; const groups = new Map();
    hit.forEach((x) => { const l = String(x.location || 'Nicht zugeordnet').trim() || 'Nicht zugeordnet'; (groups.get(l) || groups.set(l, []).get(l)).push(x); });
    const list = [...groups.entries()].sort((x, y) => x[0].localeCompare(y[0], 'de'));
    const am = (v) => { const n = Number(v); return Number.isFinite(n) ? n.toLocaleString('de-DE', { maximumFractionDigits: 2 }) : '0'; };
    let shown = 0;
    const loc = ([name, l]) => {
      const open = q ? true : !!S.open[`${iv.id}|${name}`]; l.sort((x, y) => String(x.name || '').localeCompare(String(y.name || ''), 'de'));
      const rows = open ? l.map((x) => (shown++ >= 150 ? '' : `<div class="mgi"><div><b>${esc(x.name || 'Unbekannter Artikel')}</b>${MG_STATUS[x.status] ? `<em class="${x.status === 'expired' ? 'ex' : 'wn'}">${MG_STATUS[x.status]}</em>` : ''}${x.best_before_date && !String(x.best_before_date).startsWith('2999') ? `<small>MHD ${esc(mgDate(x.best_before_date))}</small>` : ''}</div><span>${esc(am(x.amount))} ${esc(x.unit || '')}</span></div>`)).join('') : '';
      return `<div class="mgg"><div class="mgh" data-act="mg-loc" data-id="${esc(iv.id)}" data-k="${esc(name)}" role="button" aria-expanded="${open}"><ha-icon icon="${open ? 'mdi:chevron-down' : 'mdi:chevron-right'}"></ha-icon><b>${esc(name)}</b><span>${l.length}</span></div>${rows}</div>`;
    };
    const body = list.map(loc).join('');
    const more = shown > 150 ? `<div class="mge">${shown - 150} weitere Treffer, bitte die Suche eingrenzen.</div>` : '';
    const tiles = [['Produkte', a.product_count, ''], ['Lagerorte', a.location_count, ''], ['Läuft bald ab', a.expiring_count, 'wn'], ['Abgelaufen', a.expired_count, 'ex']].filter((x) => x[1] !== undefined).map(([l, v, k]) => `<div data-act="info" data-id="${iv.main}"><small>${l}</small><b class="${Number(v) > 0 ? k : ''}">${esc(v)}</b></div>`).join('');
    return `<div class="dvc mg">${mgHead(iv.main, 'mdi:warehouse', iv.title || 'Bestand nach Lagerort', `${items.length} Positionen`, `<div class="big">${q ? hit.length : items.length}</div>`)}
      ${tiles ? `<div class="dvs">${tiles}</div>` : ''}
      <div class="mgq"><ha-icon icon="mdi:magnify"></ha-icon><input type="search" class="mgsrch" data-pk="${esc(`mgq|${iv.id}`)}" data-id="${esc(iv.id)}" placeholder="Artikel, Lagerort oder Status suchen" aria-label="Bestand durchsuchen" value="${esc(raw)}"></div>
      ${body || `<div class="mge">${q ? `Keine Artikel für „${esc(raw.trim())}“ gefunden.` : 'Aktuell ist kein Bestand verfügbar.'}</div>`}${more}</div>`;
  },
});

registerDevice({
  type: 'mgreserve', label: 'Vorrat (Krisenvorsorge)', icon: 'mdi:shield-check-outline', desc: 'Notvorrat aus dem Grocy-Bestand nach BLE-Richtwerten: Reichweite in Tagen, Kalorien und Gruppen (Integration Mealie Grocy Bridge)', size: 'w', attrSig: true,
  main: MG_MAIN('stock_items', /vorrat/),
  fields: {},
  opts: [{ k: 'adults', l: 'Erwachsene', def: 2, min: 1, max: 12, step: 1 }, { k: 'children', l: 'Kinder', def: 0, min: 0, max: 12, step: 1 }, { k: 'days', l: 'Tage', def: 10, min: 1, max: 60, step: 1 }, { k: 'water', l: 'Wasser extern (nicht in Grocy), Liter', def: 0, min: 0, max: 500, step: 5 }, { k: 'kcal', l: 'Kalorien je Erwachsener und Tag', def: VR_KCAL, min: 1000, max: 4000, step: 100 }],
  render: (c, iv, F, st) => {
    const a = st.attributes; if (!Array.isArray(a.stock_items)) return mgWait(iv, st, 'mdi:shield-check-outline', 'Notvorrat');
    const S = mgS(c); const o = { adults: dvOpt(iv, 'adults'), children: dvOpt(iv, 'children'), days: dvOpt(iv, 'days'), water: dvOpt(iv, 'water'), kcal: dvOpt(iv, 'kcal') };
    const r = vrBuild(a.stock_items, o); const reach = r.low ? r.low.reach : 0; const ok = reach >= o.days;
    const sub = `${o.adults} ${o.adults === 1 ? 'Erwachsener' : 'Erwachsene'}${o.children ? `, ${o.children} ${o.children === 1 ? 'Kind' : 'Kinder'}` : ''}, ${o.days} Tage`;
    const lim = !r.low ? '' : reach > 0 ? `begrenzt durch ${r.low.title} · ${ok ? 'Ziel erreicht' : `Ziel ${o.days} Tage`} · Ø Abdeckung ${Math.round(r.avg)} %` : `${r.low.title} fehlt · Ø Abdeckung ${Math.round(r.avg)} %`;
    const row = (cat) => {
      const open = !!S.open[`${iv.id}|c:${cat.id}`];
      return `<div data-act="mg-cat" data-id="${esc(iv.id)}" data-k="${cat.id}" role="button" aria-expanded="${open}"><b><ha-icon icon="${cat.icon}"></ha-icon>${esc(cat.title)}</b><span>${Math.round(cat.score)} % · ${vrDays(cat.reach)} Tage</span><i class="${cat.tone}"><u style="width:${cat.score <= 0 ? 0 : Math.max(4, Math.min(100, Math.round(cat.score)))}%"></u></i>${open ? `<div class="mgx"><span>Ist ${vrAmt(cat.actual, cat.measurement)} von ${vrAmt(cat.target, cat.measurement)}</span>${cat.names.length ? `<span>${esc(cat.names.slice(0, 6).join(', '))}${cat.names.length > 6 ? ` und ${cat.names.length - 6} weitere` : ''}</span>` : '<span>Kein passendes Produkt in Grocy erkannt</span>'}${cat.est ? '<span>Artikel in Stück oder ohne Gewichtseinheit sind mit typischen Packungsgrößen geschätzt.</span>' : ''}</div>` : ''}</div>`;
    };
    const warn = (ic, t) => `<div class="dverr"><ha-icon icon="${ic}"></ha-icon><div>${esc(t)}</div></div>`;
    return `<div class="dvc mg ${ok ? 'run' : ''}">${mgHead(iv.main, 'mdi:shield-check-outline', iv.title || 'Notvorrat', sub, `<div class="big">${vrDays(reach)}<span class="mgu"> Tage</span></div>`)}
      ${lim ? `<div class="mgz">${esc(lim)}</div>` : ''}
      <div class="dvs"><div data-act="info" data-id="${iv.main}"><small>Kalorien reichen für</small><b>${esc(r.kcal.label)}</b></div><div data-act="info" data-id="${iv.main}"><small>Gruppen im Ziel</small><b>${r.atTarget}/${r.cats.length}</b></div></div>
      ${r.kcal.counted ? `<div class="mgz">${esc(r.kcal.detail)}</div>` : ''}
      ${r.zero.length ? warn('mdi:alert-circle', `Kein Vorrat erkannt bei: ${r.zero.map((x) => x.title).join(', ')}`) : ''}${r.expired > 0 ? warn('mdi:calendar-alert', `${r.expired} abgelaufene Artikel werden nicht mitgezählt, bitte in Grocy prüfen.`) : ''}
      <div class="dvm mgv">${r.cats.map(row).join('')}</div>${r.kcal.warning ? `<div class="mgz">${esc(r.kcal.warning)}</div>` : ''}
      <div class="mgz">Richtwerte: Bundeszentrum für Ernährung (BLE), Kinder mit 70 %, Getränke 1 Liter je Kind und Tag.</div></div>`;
  },
});
const ELVES = [
  ['Zimtstern', 'Ich habe heimlich alle Socken gezählt. Es fehlen immer noch welche.', 'Findet zusammen einen einzelnen Socken und gebt ihm eine Mütze aus Papier.', 'Zimtstern sammelt Socken, die allein unterwegs sind. In seiner Höhle wohnen schon sieben, und jeder hat einen Namen. Nur einen Partner hat noch keiner gefunden.'],
  ['Lebkuchen', 'Heute bin ich im Backofen Probe gesessen. Der war mir zu warm.', 'Backt oder verziert heute einen Keks, der genau so aussieht wie ihr.', 'Lebkuchen wollte wissen, wie es im Backofen ist, und kletterte hinein. Er schwitzte so sehr, dass sein Zuckerguss schmolz. Seitdem hat er eine ganz glänzende Nase.'],
  ['Glöckchen', 'Klingeling! Wer dreimal leise lacht, bekommt Wichtelstaub.', 'Lacht dreimal ganz leise und flüstert dabei einen Wunsch.', 'Glöckchen hat ein winziges Glöckchen am Hut, das nur klingelt, wenn jemand etwas Liebes denkt. Heute hat es den ganzen Tag geklingelt. Er weiß noch nicht, wer so nett an ihn gedacht hat.'],
  ['Flöckchen', 'Ich bin heute auf einer Schneeflocke gerutscht. Sehr empfehlenswert.', 'Schneidet gemeinsam eine Schneeflocke aus Papier und hängt sie ans Fenster.', 'Flöckchen fiel als allerkleinste Schneeflocke vom Himmel und landete auf einer Wichtelnase. Seitdem gehören die beiden zusammen. Wenn es kalt wird, kribbelt die Nase und Flöckchen freut sich.'],
  ['Bommel', 'Meine Mütze hat so viele Bommel, dass ich nicht mehr durch die Tür passe.', 'Messt, wer die größte Mütze im Haus hat. Wer gewinnt?', 'Bommel hat auf seiner Mütze einen Bommel, der so groß ist, dass er darauf schlafen kann. Eines Nachts rollte der Bommel durch die Küche, mit Bommel obendrauf. Am Morgen lagen beide unter dem Tisch und lachten.'],
  ['Tannenzapf', 'Ich habe der Tanne einen Schluck Wasser gebracht. Sie hat Danke gesagt.', 'Gebt dem Weihnachtsbaum oder einer Zimmerpflanze etwas Wasser und bedankt euch bei ihr.', 'Tannenzapf wohnt im Weihnachtsbaum und kennt jede Nadel mit Namen. Wenn der Baum Durst hat, räuspert er sich ganz leise. Nur Wichtel können das hören.'],
  ['Pfefferkuchen', 'Pssst, ich esse nur Krümel. Die zählen nicht.', 'Räumt gemeinsam fünf Dinge auf, die auf dem Boden liegen.', 'Pfefferkuchen ist der heimlichste Wichtel der Welt. Er nascht nur Krümel, und die zählen nicht, sagt er. Dafür räumt er nachts heimlich ein Spielzeug auf, damit es niemand merkt.'],
  ['Mütze', 'Ich habe mich im Mützenfach verlaufen und erst nach drei Tagen wieder rausgefunden.', 'Spielt Verstecken: Ein Kuscheltier versteckt sich, der Rest sucht.', 'Mütze hat sich im Mützenfach verlaufen und musste drei Tage lang nach dem Ausgang suchen. Er fand ihn erst, als er auf einen warmen Schal stieß, der nach Zuhause roch. Seitdem hat er immer einen Wollfaden dabei.'],
  ['Schneeball', 'Ich bin heute so schnell gerannt, dass ich meinen eigenen Schatten verloren habe.', 'Macht ein Schattenspiel an der Wand mit der Taschenlampe.', 'Schneeball rannte so schnell, dass sein Schatten nicht mehr mitkam. Der Schatten wartete geduldig an der Wand, bis es dunkel wurde. Dann tanzten die beiden zusammen im Lampenlicht.'],
  ['Nikolaus-Nuss', 'Es gibt Nüsse, die nie geknackt werden. Das ist meine Lieblingssorte.', 'Knackt eine Nuss und teilt sie mit jemandem aus der Familie.', 'Nikolaus-Nuss ist eine Nuss, die nie geknackt wird, weil sie so schlau ist. Sie versteckt sich immer zwischen den Mandarinen. Nur wer ganz lieb fragt, bekommt sie geschenkt.'],
  ['Zuckerstange', 'Ich bin süß, aber nur außen. Innen bin ich Pfefferminz.', 'Malt eine große Zuckerstange und hängt sie an den Kühlschrank.', 'Zuckerstange glaubte lange, sie sei ein Spazierstock für Riesen. Dann merkte sie, dass sie nach Pfefferminz duftet und alle sie lieb haben. Jetzt steht sie stolz am Fenster und freut sich über den Schnee.'],
  ['Kerzenlicht', 'Ich passe heute auf, dass kein Licht allein ist.', 'Macht das Wohnzimmer dunkel und schaltet nur die Lichterkette an. Singt ein leises Lied.', 'Kerzenlicht hat ein Flämmchen auf dem Kopf und passt auf, dass kein Licht allein bleibt. Abends geht er von Zimmer zu Zimmer und sagt leise Gute Nacht. Jedes Licht antwortet mit einem Flackern.'],
  ['Strickmütz', 'Meine Oma hat mir 17 Paar Handschuhe gestrickt. Ich habe aber nur zwei Hände.', 'Sucht ein Paar Handschuhe, das sich nicht mehr kennt, und führt es wieder zusammen.', 'Strickmütz bekam von seiner Oma siebzehn Paar Handschuhe gestrickt. Er hat aber nur zwei Hände, also verschenkt er die anderen. So haben schon viele kalte Wichtelhände wieder warm.'],
  ['Honigduft', 'Ich habe heute den Duft von Orangen gesammelt. Er liegt in meiner Tasche.', 'Steckt Nelken in eine Orange und stellt sie auf den Tisch.', 'Honigduft sammelt Düfte in einem kleinen Beutel. Orange, Zimt und Tannenholz hat er schon. Heute roch es nach Plätzchen, und der Beutel ging fast über.'],
  ['Rentierhuf', 'Ich habe geübt, rückwärts zu laufen. Der Schlitten ist nämlich oft im Rückwärtsgang.', 'Lauft eine Runde rückwärts durch die Wohnung. Vorsicht vor Türen!', 'Rentierhuf übt täglich rückwärts laufen, weil der Schlitten im Schnee oft rückwärts rutscht. Einmal lief er rückwärts durch die Küche und stieß an den Besen. Der Besen sagte nichts, aber er lächelte.'],
  ['Sternschnupp', 'Ich habe einen Stern gefunden, der keinen Platz am Himmel hatte.', 'Faltet oder malt einen Stern und klebt ihn an die Zimmerdecke.', 'Sternschnupp fand einen kleinen Stern, der keinen Platz am Himmel mehr hatte. Er nahm ihn mit nach Hause und hängte ihn ans Fenster. Jetzt leuchtet er jeden Abend für alle, die hinausschauen.'],
  ['Wunschzettel', 'Alle Wünsche, die ich gelesen habe, riechen nach Schokolade.', 'Malt einen Wunsch, der nichts kostet, und schenkt ihn jemandem.', 'Wunschzettel liest den ganzen Tag die Wünsche der Kinder. Die meisten riechen nach Schokolade, manche nach Keksen. Die schönsten Wünsche sind die, die gar nichts kosten.'],
  ['Mandelkern', 'Ich bin heute im Mandelkern eingeschlafen. Es war sehr gemütlich.', 'Baut aus Kissen und Decken ein gemütliches Nest und lest darin eine Geschichte.', 'Mandelkern ist mitten in einer Mandelschale eingeschlafen und hat bis zum Morgen geträumt. Er träumte von einem Schlitten aus Marzipan. Beim Aufwachen hatte er Hunger auf Kekse.'],
  ['Schlittenglocke', 'Wenn es dunkel wird, höre ich die Glocken schon ganz leise.', 'Hört nach dem Abendessen fünf Minuten lang ein Weihnachtslied.', 'Schlittenglocke hört abends die Glocken des Weihnachtsmanns schon von weit weg. Sie klingen leise und silbern. Wenn man ganz still ist, hört man sie vielleicht auch.'],
  ['Marzipan', 'Ich habe die Schokoladentafel nur geprüft. Alles in Ordnung.', 'Probiert etwas Neues zum Naschen, aber jeder bekommt nur ein Stück.', 'Marzipan ist rund, rosa und ein bisschen frech. Er behauptet, er prüfe nur, ob die Schokolade noch gut ist. Dabei hat er schon ein Stück zu viel geprüft.'],
  ['Lichterkettchen', 'Ich bin heute allen Lichtern nachgegangen. Eine Steckdose war traurig.', 'Zählt alle Lichter in der Wohnung. Wer findet die meisten?', 'Lichterkettchen blinkt in allen Farben und will jedes Licht im Haus besuchen. Eine Steckdose war traurig, weil niemand mit ihr gesprochen hat. Da leuchtete Lichterkettchen ihr zu, und sie freute sich.'],
  ['Plätzchenkrümel', 'Ich habe eine Spur aus Krümeln gelegt. Folgt ihr!', 'Legt eine Spur aus Wollfäden zu einem kleinen Geschenk im Haus.', 'Plätzchenkrümel legt eine Spur aus Krümeln durchs ganze Haus. Wer ihr folgt, entdeckt am Ende eine kleine Überraschung. Der Krümel selbst versteckt sich dabei hinter dem Sofa und kichert.'],
  ['Eiszapfen', 'Ich bin heute ganz leise gewesen, damit der Schnee nicht aufwacht.', 'Spielt fünf Minuten das Flüsterspiel: Alles darf nur geflüstert werden.', 'Eiszapfen ist ganz still, damit der Schnee nicht aufwacht. Er hängt am Dach und träumt von der Sonne. Wenn sie scheint, tropft er vor Freude.'],
  ['Wichtelpost', 'Ich habe einen Brief für euch. Er ist nur unsichtbar.', 'Malt dem Wichtel ein Bild und legt es abends hin. Vielleicht antwortet er.', 'Wichtelpost trägt Briefe zwischen Wichteln und Kindern hin und her. Seine Briefe sind unsichtbar, aber sie kommen immer an. Heute hat er einen ganz besonderen dabei: einen Dank an euch.'],
];
const elfDays = () => { const n = new Date(); return Math.floor(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 86400000); };
/* Wichtel des Tages: ohne eigene Entität. 24 Wichtel, im Dezember passend zum Datum (1. bis 24.), sonst täglich wechselnd. Mit Spruch, kleiner Geschichte, Mini-Aufgabe für die Familie und Countdown bis Heiligabend. Antippen zeigt den nächsten Wichtel (nur zum Ansehen, ohne zu speichern). */
registerDevice({
  type: 'elf', label: 'Wichtel (Weihnachten)', icon: 'mdi:tree-outline', desc: 'Wichtel des Tages mit Spruch, kleiner Geschichte, Aufgabe und Countdown bis Heiligabend', size: 'w', solo: 'sun.sun',
  main: { dom: 'sun' },
  fields: {},
  opts: [{ k: 'count', l: 'Countdown bis Heiligabend anzeigen', def: 1, bool: true }, { k: 'task', l: 'Tages-Aufgabe anzeigen', def: 1, bool: true }, { k: 'story', l: 'Geschichte anzeigen', def: 1, bool: true }],
  render: (c, iv) => {
    const L = ELVES.length; const now = new Date();
    const e = ELVES[(((now.getMonth() === 11 && now.getDate() <= 24 ? now.getDate() - 1 : elfDays()) + (c._elfOff || 0)) % L + L) % L]; const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()); const diff = Math.round((new Date(now.getFullYear(), 11, 24) - t0) / 86400000);
    let sub = ''; let big = '';
    if (dvOpt(iv, 'count')) {
      if (diff > 1 && diff <= 60) { sub = `Noch ${diff} Tage bis Heiligabend`; big = `<div class="big">${diff}<small>Tage</small></div>`; }
      else if (diff === 1) sub = 'Morgen ist Heiligabend';
      else if (diff === 0) sub = 'Heute ist Heiligabend!';
      else if (diff < 0 && now.getMonth() === 11) sub = 'Frohe Weihnachten';
    }
    const task = dvOpt(iv, 'task') ? `<div class="elt"><ha-icon icon="mdi:star-four-points"></ha-icon><div><b>Wichtel-Aufgabe</b>${esc(e[2])}</div></div>` : '';
    const story = dvOpt(iv, 'story') ? `<div class="els ${c._elfOpen ? 'open' : ''}" data-act="elfstory"><b><ha-icon icon="mdi:book-open-variant-outline"></ha-icon>${c._elfOpen ? 'Geschichte' : 'Geschichte lesen'}</b>${c._elfOpen ? `<p>${esc(e[3])}</p>` : ''}</div>` : '';
    return `<div class="dvc elf"><div class="dvh" data-act="elfnext" title="Nächster Wichtel"><div class="ib"><span class="elfe">\u{1F9DD}</span></div><div class="tt"><small>${esc(iv.title || 'Wichtel des Tages')}</small><b>${esc(e[0])}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>${big}</div><div class="elq">\u201E${esc(e[1])}\u201C</div>${story}${task}</div>`;
  },
});
/* Weihnachtsschlitten: bettet Franky's Seasonal Fun Card (Original per HACS) ein; der Schlitten fliegt auf allen Lumora-Seiten.
   Die Einstellungen (Ein/Aus, Ton, Zeitfenster, Testauftritt) liegen in der Original-Karte und gelten pro Browser. */
registerDevice({
  type: 'sleigh', label: 'Weihnachtsschlitten', icon: 'mdi:sleigh', desc: 'Animierter Weihnachtsmann-Schlitten mit Ton, der zufällig über alle Seiten fliegt (benötigt die HACS-Karte „Franky’s Seasonal Fun Card“)', size: 'w', solo: 'sun.sun',
  main: { dom: 'sun' },
  fields: {},
  opts: [{ k: 'compact', l: 'Kompakte Darstellung (Status und Optionen)', def: 1, bool: true }],
  render: () => '<div class="dvc slg"><div class="emb" data-slg></div></div>',
});
/* ---------- Strahlung (BfS): Gerätekarte ----------
   Gamma-Ortsdosisleistung der Messstationen des Bundesamts für Strahlenschutz (ODL-Messnetz). Ohne Integration und ohne Sensor:
   der Browser liest die offenen Daten direkt von imis.bfs.de (WFS/GeoJSON), gefiltert wird lokal nach Umkreis, es gehen keine
   Koordinaten an das BfS. Mittelpunkt ist die Zone Zuhause (oder der Standort aus der HA-Konfiguration). Cache 15 Minuten.
   Die Stufen sind eine inoffizielle Einordnung, kein Warnsystem. Inspiration: teddybaerd/ha-bfs-strahlung-card (30-Tage-Verlauf dort nur mit der Integration BfS ODL). */
const BFS_URLS = ['https://www.imis.bfs.de/ogc/opendata/ows', 'https://www.imis.bfs.de/geoserver-public/opendata/wfs'];
const BFS_QS = 'service=WFS&version=1.1.0&request=GetFeature&typeName=opendata:odlinfo_odl_1h_latest&outputFormat=application/json';
const BFS_LEVELS = [[0.2, 'Normal', 0], [0.6, 'Erhöht', 1], [60, 'Deutlich erhöht', 2], [600, 'Drinnen bleiben', 3], [1e6, 'Evakuierungsbereich', 3], [Infinity, 'Akute Lebensgefahr', 3]];
const BFS = { t: 0, rows: [], err: '', busy: false };
const bfsLevel = (v) => BFS_LEVELS.find((l) => v <= l[0]) || BFS_LEVELS[BFS_LEVELS.length - 1];
const bfsKm = (a, b, c2, d) => { const r = Math.PI / 180; const x = Math.sin(((c2 - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c2 * r) * Math.sin(((d - b) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const bfsNum = (v) => v.toLocaleString('de-DE', { minimumFractionDigits: v < 10 ? 2 : 0, maximumFractionDigits: v < 10 ? 3 : 1 });
const bfsParse = (j) => (j && Array.isArray(j.features) ? j.features : []).map((f) => {
  const p = f.properties || {}; const g = f.geometry && f.geometry.coordinates; const v = Number(p.value);
  if (!g || g.length < 2 || p.site_status !== 1 || p.value === null || p.value === undefined || !Number.isFinite(v)) return null;
  return { name: String(p.name || 'Station'), v, lon: Number(g[0]), lat: Number(g[1]), end: p.end_measure || '' };
}).filter(Boolean);
/* Sensoren der Integration „BfS ODL“ (Q14siX/bfs_odl): Gesamtwert je Station (…_gamma_odl_1h, ohne kosmisch/terrestrisch). Sind welche da, braucht die Karte keine eigene Abfrage. */
const bfsSensors = (h) => {
  const rows = [];
  for (const id in h.states) {
    if (!/^sensor\..*_gamma_odl_1h$/.test(id)) continue;
    const e = h.states[id]; const a = e.attributes || {}; const v = Number(e.state);
    if (e.state === '' || !Number.isFinite(v) || a.latitude === undefined || a.longitude === undefined) continue;
    rows.push({ name: String(a.station_name || a.friendly_name || id), v, lat: Number(a.latitude), lon: Number(a.longitude), end: a.measurement_end_utc || a.measurement_end || '', id });
  }
  return rows;
};
const bfsLoad = (c, force) => {
  const now = Date.now(); if (BFS.busy || (!force && BFS.t && now - BFS.t < (BFS.err ? 300000 : 900000))) return;
  BFS.busy = true; let i = 0;
  const done = (rows, err) => { BFS.busy = false; BFS.t = Date.now(); if (rows) { BFS.rows = rows; BFS.err = ''; } else BFS.err = err || 'BfS nicht erreichbar'; c._sig = ''; c._render(); };
  const next = (last) => {
    if (i >= BFS_URLS.length) { done(null, last); return; }
    const url = `${BFS_URLS[i++]}?${BFS_QS}`; let over = false;
    const to = setTimeout(() => { over = true; next('Zeitüberschreitung beim BfS'); }, 20000);
    fetch(url, { referrerPolicy: 'no-referrer' }).then((r) => { if (!r.ok) throw new Error(`BfS antwortet mit ${r.status}`); return r.json(); }).then((j) => { if (over) return; clearTimeout(to); const rows = bfsParse(j); if (rows.length) done(rows); else next('Keine Messwerte vom BfS'); }).catch((x) => { if (over) return; clearTimeout(to); next((x && x.message) || 'BfS nicht erreichbar'); });
  };
  next('');
};
registerDevice({
  type: 'bfs', label: 'Strahlung (BfS)', icon: 'mdi:radioactive', desc: 'Gamma-Ortsdosisleistung der BfS-Messstationen im Umkreis (nutzt die Integration BfS ODL, sonst Daten direkt vom Bundesamt für Strahlenschutz)', size: 'w', solo: 'zone.home', cache: BFS,
  main: { dom: 'zone' },
  fields: {},
  opts: [{ k: 'radius', l: 'Umkreis (km)', def: 25, min: 5, max: 200, step: 5 }, { k: 'count', l: 'Stationen in der Liste', def: 5, min: 0, max: 15, step: 1 }],
  render: (c, iv, F, st) => {
    const h = c._hass; const za = (st && st.attributes) || {}; const cf = h.config || {};
    const lat = Number(za.latitude ?? cf.latitude); const lon = Number(za.longitude ?? cf.longitude);
    const title = esc(iv.title || 'Strahlung');
    const head = (sub, big, cls) => `<div class="dvh" data-act="bfsrefresh" title="Aktualisieren"><div class="ib"><ha-icon icon="mdi:radioactive"></ha-icon></div><div class="tt"><small>${title}</small><b>${esc(cls || 'Strahlung')}</b><span>${esc(sub)}</span></div>${big || ''}</div>`;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return `<div class="dvc bfs">${head('Kein Standort in Home Assistant gefunden', '', 'Ohne Standort')}</div>`;
    const sens = bfsSensors(h); const src = sens.length ? sens : BFS.rows;
    if (!sens.length) bfsLoad(c);
    if (!src.length) return `<div class="dvc bfs">${head(BFS.err || 'Lade Messwerte vom BfS …', '', BFS.err ? 'Keine Daten' : 'Lade …')}</div>`;
    const R = dvOpt(iv, 'radius'); const N = dvOpt(iv, 'count');
    const near = src.map((r) => ({ ...r, km: bfsKm(lat, lon, r.lat, r.lon) })).sort((a, b) => a.km - b.km);
    const inR = near.filter((r) => r.km <= R);
    if (!inR.length) return `<div class="dvc bfs">${head(`Keine Messstation im Umkreis von ${R} km, die nächste ist ${near[0].name} (${Math.round(near[0].km)} km)`, '', 'Keine Station')}</div>`;
    const mx = inR.reduce((m, r) => (r.v > m.v ? r : m), inR[0]); const lv = bfsLevel(mx.v); const n0 = inR[0];
    const when = (e) => { const d = new Date(e); if (Number.isNaN(d.getTime())) return ''; const t = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? `${t} Uhr` : `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}, ${t} Uhr`; };
    const km = (k) => `${k < 10 ? k.toFixed(1).replace('.', ',') : Math.round(k)} km`;
    const rows = N > 0 ? `<div class="bfl">${inR.slice(0, N).map((r) => `<div class="bfr"${r.id ? ` data-act="info" data-id="${r.id}"` : ''}><i class="bfd t${bfsLevel(r.v)[2]}"></i><span class="bfn">${esc(r.name)}</span><small>${km(r.km)}</small><b>${bfsNum(r.v)}</b></div>`).join('')}</div>` : '';
    const foot = `<div class="bff">${!sens.length && BFS.err ? `${esc(BFS.err)}, zeige letzten Stand · ` : ''}Stand ${esc(when(n0.end) || '–')} · ${inR.length} ${inR.length === 1 ? 'Station' : 'Stationen'} im Umkreis von ${R} km · Quelle BfS${sens.length ? ' (Integration BfS ODL)' : ''}, inoffizielle Einordnung, kein Warnsystem</div>`;
    const big = `<div class="big">${bfsNum(mx.v)}<small>µSv/h</small></div>`;
    return `<div class="dvc bfs t${lv[2]}">${head(`Nächste Station: ${n0.name}, ${bfsNum(n0.v)} µSv/h (${km(n0.km)})`, big, lv[1])}${rows}${foot}</div>`;
  },
});
/* ---------- DeskBuddy: Gerätekarte und „Geist“ ----------
   Der Begleiter vom Schreibtisch (Repo deskbuddy) in Lumora: als Karte mit Wiese und Wetterhimmel und als Figur, die über alle
   Seiten läuft. Liest die HA-Entitäten selbst (kein MQTT), das Gerät bleibt unberührt. Die Bewegung ist reines CSS; der negative
   animation-delay aus der Uhrzeit sorgt dafür, dass der Lauf nach jedem Neuzeichnen an derselben Stelle weitergeht. */
const BUD_IMG = {
  steht: 'data:image/png;base64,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',
  lauf: 'data:image/png;base64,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',
  winkt: 'data:image/png;base64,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',
  ueberrascht: 'data:image/png;base64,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',
  jubelt: 'data:image/png;base64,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',
  muetze: 'data:image/png;base64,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',
  schirm: 'data:image/png;base64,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',
  schlaeft: 'data:image/png;base64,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',
};
const BUD_LOOP = 40; /* Sekunden je Runde: hin, winken, Pause, zurück, winken, Pause */
const budPose = ({ ev, sleep, weather, temp }) => {
  if (ev && ev.kind === 'bell') return 'ueberrascht';
  if (ev && ev.kind === 'done') return 'jubelt';
  if (ev && ev.kind === 'person') return 'steht';
  if (sleep) return 'schlaeft';
  if (/rainy|pouring|hail/.test(weather || '')) return 'schirm';
  if (/snowy/.test(weather || '') || (Number.isFinite(temp) && temp < 5)) return 'muetze';
  return '';
};
const budImg = (k, cls = '') => `<img class="${cls}" src="${BUD_IMG[k]}" alt="" draggable="false">`;
/* Figur: ohne Pose läuft sie (vier überlagerte Bilder, CSS blendet um); mit Schirm oder Mütze hüpft sie wie am Gerät mit Blick
   nach vorn hin und her; bei allen anderen Posen steht sie in der Mitte */
const budFigure = (pose, tap) => {
  const d = `--bd:-${((Date.now() / 1000) % BUD_LOOP).toFixed(2)}s`;
  const out = pose === 'schirm' || pose === 'muetze';
  const imgs = pose ? budImg(pose, 'p') : `${budImg('lauf', 'r')}${budImg('lauf', 'l')}${budImg('winkt', 'w')}${budImg('steht', 's')}`;
  return `<div class="bdt ${out ? `walk out ${pose}` : pose ? `fix ${pose}` : 'walk'}" style="${d}"><div class="bdf"${tap ? ' data-act="buddytap" role="button" aria-label="DeskBuddy"' : ''}>${imgs}</div></div>`;
};
/* Lage aus den zugeordneten Entitäten: Schlaf, Wetter, Temperatur */
const budState = (c, F) => {
  const h = c._hass; const wx = c._wx(); const on = (id) => !!(id && h.states[id] && h.states[id].state === 'on');
  const ts = c._dvS(F.temp); const temp = ts ? parseFloat(ts.state) : wx && typeof wx.attributes.temperature === 'number' ? wx.attributes.temperature : NaN;
  const sun = h.states['sun.sun'];
  return { sleep: on(F.sleep), weather: wx ? wx.state : '', temp, night: !!sun && sun.state === 'below_horizon' };
};
registerDevice({
  type: 'buddy', label: 'DeskBuddy', icon: 'mdi:robot-happy-outline', desc: 'Dein Begleiter: Karte mit Wiese und Wetter, auf Wunsch läuft er als Geist über alle Seiten. Reagiert auf Klingel, fertige Geräte, Wetter und Schlafenszeit', size: 'w', solo: 'sun.sun',
  main: { dom: 'sun' },
  fields: {
    bell: { l: 'Türklingel', dom: ['event', 'binary_sensor'], re: /klingel|doorbell/, wide: /klingel|doorbell/, not: /chime|ton|volume|laut/ },
    person: { l: 'Person an der Tür', dom: 'binary_sensor', re: /(haust|eingang|door).*person|person.*(haust|eingang|door)/, wide: /(haust|eingang|door).*person|person.*(haust|eingang|door)/ },
    done1: { l: 'Fertig: Waschmaschine', dom: ['input_datetime', 'binary_sensor', 'event'], re: /wasch.*fertig|washer.*(done|finish)/, wide: /wasch.*fertig|washer.*(done|finish)/ },
    done2: { l: 'Fertig: Trockner', dom: ['input_datetime', 'binary_sensor', 'event'], re: /trockner.*fertig|dryer.*(done|finish)/, wide: /trockner.*fertig|dryer.*(done|finish)/ },
    done3: { l: 'Fertig: Spülmaschine', dom: ['input_datetime', 'binary_sensor', 'event'], re: /sp(u|ue)l.*fertig|dishwasher.*(done|finish)/, wide: /sp(u|ue)l.*fertig|dishwasher.*(done|finish)/ },
    sleep: { l: 'Schläft (An = schlafen)', dom: ['input_boolean', 'binary_sensor'], re: /schlaft|schlaeft|sleeping/, wide: /schlaft|schlaeft|sleeping/ },
    temp: { l: 'Außentemperatur', dom: 'sensor', dc: 'temperature', re: /aussentemp|außentemp|outdoor_temp|outside_temp/, wide: /aussentemp|außentemp|outdoor_temp|outside_temp/ },
  },
  opts: [{ k: 'ghost', l: 'Als Geist über alle Seiten laufen', def: 1, bool: true }, { k: 'scene', l: 'Karte mit Wiese und Himmel', def: 1, bool: true }],
  render: (c, iv, F) => {
    const L = budState(c, F); const ev = c._budEvent(); const pose = budPose({ ev, ...L });
    const txt = ev ? ev.text : L.sleep ? 'Pssst, ich schlafe' : Number.isFinite(L.temp) ? `Draußen ${c._de(L.temp, 1)} °C` : 'Alles ruhig';
    const off = c._dev('buddy', 'on') === 'off';
    const btn = dvOpt(iv, 'ghost') ? `<button class="sq" data-act="buddyghost" aria-pressed="${!off}" aria-label="Geist auf diesem Gerät ${off ? 'einschalten' : 'ausschalten'}" title="Geist auf diesem Gerät"><ha-icon icon="mdi:ghost${off ? '-off' : ''}-outline"></ha-icon></button>` : '';
    const sky = L.night || L.sleep ? 'night' : /rainy|pouring|lightning|hail/.test(L.weather) ? 'rain' : /cloudy|fog|snowy/.test(L.weather) ? 'grey' : 'sun';
    const fall = /rainy|pouring/.test(L.weather) ? '<i class="bdr"></i>' : /snowy/.test(L.weather) ? '<i class="bdn"></i>' : '';
    const scene = dvOpt(iv, 'scene') ? `<div class="bds ${sky}">${fall}<i class="bdg"></i>${budFigure(pose, true)}</div>` : '';
    return `<div class="dvc bud"><div class="dvh"><div class="ib"><ha-icon icon="mdi:robot-happy-outline"></ha-icon></div><div class="tt"><b>${esc(iv.title || 'DeskBuddy')}</b><span>${esc(txt)}</span></div>${btn}</div>${scene}</div>`;
  },
});
registerCard({ id: 'dev', label: 'Gerätekarten', icon: 'mdi:view-grid-plus-outline', home: true, size: 'w', items: (c) => c._dvAll().map((iv) => {
  const tp = DEVTPL[iv.type]; const st = c._hass.states[iv.main];
  if (!st) return c._edit ? { id: iv.id, html: `<div class="dvc"><div class="dvh"><div class="ib"><ha-icon icon="${tp.icon}"></ha-icon></div><div class="tt"><b>${esc(iv.title || tp.label)}</b><span>${esc(iv.main)} nicht gefunden</span></div></div></div>`, size: tp.size, cfg: true } : null;
  const r0 = c._hass.entities && c._hass.entities[iv.main]; const dd = r0 && r0.device_id && c._hass.devices && c._hass.devices[r0.device_id];
  const nm = iv.title || (dd && (dd.name_by_user || dd.name)) || String(st.attributes.friendly_name || iv.main).replace(/\s*[–-]\s*Status$/i, '');
  return { id: iv.id, html: tp.render(c, iv, c._dvMap(iv), st), size: tp.size, cfg: true, name: tp.solo ? (iv.title || tp.label) : `${tp.label}: ${nm}` };
}).filter(Boolean) });

registerCard({ id: 'advent', label: 'Adventskalender', icon: 'mdi:gift-outline', size: 'w', items: (c) => {
  const h = c._advHtml();
  return h ? [{ id: 'advent', html: h, size: 'w' }] : [];
} });

/* ---------- Angebote (Preisdienst): Gerätekarte ----------
   Liest die Attribute eines Sensors, z. B. per MQTT Discovery aus dem Preisdienst: `offers` = Liste mit name, store, price,
   optional regular_price (Normalpreis), hint (z. B. „günstiger als sonst“), valid_until, on_list (steht auf Einkaufsliste oder im Bestand). */
const ofNum = (v) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const ofEur = (n) => `${n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
registerDevice({
  type: 'offers', label: 'Angebote (Preisdienst)', icon: 'mdi:tag-multiple-outline', desc: 'Aktuelle Angebotsartikel je Markt (z. B. Lidl, Selgros) mit Preis, Ersparnis und Hinweis auf Artikel der Einkaufsliste', size: 'w', attrSig: true,
  main: { dom: 'sensor', attr: 'offers', prefer: /angebot|preisdienst|offers/ },
  fields: {},
  opts: [{ k: 'count', l: 'Angebote pro Markt', def: 8, min: 3, max: 30, step: 1 }],
  render: (c, iv, F, st) => {
    const a = st.attributes; if (!Array.isArray(a.offers)) return mgWait(iv, st, 'mdi:tag-multiple-outline', 'Angebote');
    const slim = !!(c._calm && c._calm()) && !c._edit; const open = !!(c._exp && c._exp.has(iv.id));
    const per = slim && !open ? 1 : dvOpt(iv, 'count'); const all = a.offers.filter((x) => x && (x.name || x.title)).map((x) => {
      const price = ofNum(x.price ?? x.preis); const reg = ofNum(x.regular_price ?? x.normal_price ?? x.old_price);
      const pct = price !== null && reg !== null && reg > price ? Math.round((1 - price / reg) * 100) : null;
      return { name: String(x.name || x.title), store: String(x.store || x.shop || x.market || 'Sonstige'), price, reg, pct, hint: String(x.hint || ''), until: x.valid_until || x.until || '', note: String(x.note || x.unit || ''), lst: !!(x.on_list ?? x.match) };
    });
    const groups = new Map(); all.forEach((x) => { (groups.get(x.store) || groups.set(x.store, []).get(x.store)).push(x); });
    const rank = (x) => (x.lst ? 0 : 1);
    const list = [...groups.entries()].sort((x, y) => x[0].localeCompare(y[0], 'de'));
    const hits = all.filter((x) => x.lst).length; const until = all.map((x) => String(x.until || '')).filter(Boolean).sort()[0];
    const sub = `${all.length} ${all.length === 1 ? 'Angebot' : 'Angebote'}${hits ? ` · ${hits} von deiner Liste` : ''}${until ? ` · bis ${mgDate(until)}` : ''}`;
    const row = (x) => `<div class="ofi ${x.lst ? 'lst' : ''}"><div><b>${esc(mgCap(x.name))}</b>${x.hint ? `<em>${esc(x.hint)}</em>` : x.pct ? `<em>−${x.pct} %</em>` : ''}${x.note ? `<small>${esc(x.note)}</small>` : ''}</div><span>${x.price !== null ? esc(ofEur(x.price)) : ''}${x.reg !== null && x.reg > (x.price ?? 0) ? `<s>${esc(ofEur(x.reg))}</s>` : ''}</span></div>`;
    const body = list.map(([store, l]) => { l.sort((x, y) => rank(x) - rank(y) || (y.pct || 0) - (x.pct || 0)); return `<div class="ofc"><div class="ofs"><ha-icon icon="mdi:storefront-outline"></ha-icon>${esc(store)}<span>${l.length}</span></div>${l.slice(0, per).map(row).join('')}${l.length > per && !(slim && !open) ? `<div class="mge">${l.length - per} weitere in der Preisdienst-App</div>` : ''}</div>`; }).join('');
    return `<div class="dvc mg">${mgHead(iv.main, 'mdi:tag-multiple-outline', iv.title || 'Angebote', sub, all.length ? `<div class="big">${all.length}</div>` : '')}
      <div class="ofr">${body || '<div class="mge">Aktuell gibt es keine Angebote.</div>'}</div>${slim && all.length ? moreBtn(iv.id, open) : ''}</div>`;
  },
});

/* ---------- Dreo (hass-dreo): Gerätekarte ----------
   Integration JeffSteinbok/hass-dreo (Domain dreo): Luftbefeuchter, Ventilatoren, Heizungen, Klimageräte, Luftreiniger.
   Haupt-Entität ist humidifier, fan oder climate des Geräts. Gibt es am selben Gerät weitere dieser Arten (z. B. Turmventilator mit Heizung),
   werden sie ebenfalls gesteuert. Sensoren und Schalter (Kindersicherung, Display, Ton, Schwenken, Licht, Nebelstufe, Wassertank)
   werden am selben Gerät gesucht und lassen sich im Zahnrad ändern. */
const DR_MODE = { auto: 'Auto', manual: 'Manuell', sleep: 'Schlaf', normal: 'Normal', low: 'Niedrig', medium: 'Mittel', high: 'Hoch', turbo: 'Turbo', natural: 'Natürlich', baby: 'Baby', eco: 'Eco', comfort: 'Komfort', boost: 'Boost', none: 'Keine', hotair: 'Heißluft', coolair: 'Kaltluft', fan: 'Lüften', dry: 'Entfeuchten' };
const DR_HVAC = { off: 'Aus', heat: 'Heizen', cool: 'Kühlen', auto: 'Auto', heat_cool: 'Auto', dry: 'Entfeuchten', fan_only: 'Lüften' };
/* Raumklima-Sensor (Integration room_climate) zum Gerät: gleicher Bereich, sonst steht der Raumname im Geräte- oder Bereichsnamen */
const drRoom = (id, st, states, c) => {
  const ids = Object.keys(states).filter((k) => k.startsWith('sensor.room_climate_') && states[k].attributes.humidex_felt !== undefined);
  if (!ids.length) return null;
  const ar = c._areaOf(id); if (ar) { const hit = ids.find((k) => c._areaOf(k) === ar); if (hit) return hit; }
  const txt = norm(`${id} ${(st && st.attributes.friendly_name) || ''} ${ar ? c._aname(ar) : ''}`);
  return ids.find((k) => { const rn = norm(states[k].attributes.room_name || ''); return rn.length > 2 && txt.includes(rn); }) || null;
};
const drLabel = (m) => { const k = String(m).toLowerCase(); return DR_MODE[k] || (k.charAt(0).toUpperCase() + k.slice(1)).replace(/_/g, ' '); };
registerDevice({
  type: 'dreo', label: 'Dreo (Befeuchter, Ventilator, Heizung, Klima)', icon: 'mdi:air-humidifier', desc: 'Dreo-Geräte (Integration hass-dreo): Ein/Aus, Zielwert, Modi, Luftfeuchte, Temperatur, Wassertank, Kindersicherung und mehr', size: 'w',
  main: { dom: ['humidifier', 'fan', 'climate'], platform: 'dreo' },
  opts: [{ k: 'open', l: 'Details (Nebelstufe, Filter, Schalter) beim Befeuchter aufgeklappt', def: 0, bool: true }],
  fields: {
    room: { l: 'Raumklima (Luftfeuchte im Raum)', dom: 'sensor', sib: drRoom },
    humid: { l: 'Befeuchter (Steuerung)', dom: 'humidifier' },
    fanent: { l: 'Ventilator (Steuerung)', dom: 'fan' },
    climate: { l: 'Heizung / Klima (Steuerung)', dom: 'climate' },
    hum: { l: 'Luftfeuchte', dom: 'sensor', dc: 'humidity' },
    temp: { l: 'Temperatur', dom: 'sensor', dc: 'temperature' },
    pm: { l: 'Luftqualität (PM2.5)', dom: 'sensor', re: /pm_?2|pm25|air.?quality|luftqual/ },
    filter: { l: 'Filter', dom: 'sensor', re: /filter/, not: /aktiv|active/ },
    clean: { l: 'Nutzung seit Reinigung', dom: 'sensor', dc: 'duration', re: /reinig|clean/ },
    reached: { l: 'Zielfeuchte erreicht', dom: 'sensor', re: /erreicht|reached/ },
    water: { l: 'Wassertank', dom: ['binary_sensor', 'sensor'], re: /water|wasser|tank|reservoir/ },
    fog: { l: 'Nebelstufe', dom: 'number', re: /fog|mist|nebel/ },
    sleeptgt: { l: 'Zielfeuchte Schlafmodus', dom: 'number', re: /schlaf|sleep/, not: /licht|light|schwelle/ },
    lock: { l: 'Kindersicherung', dom: 'switch', re: /child|kinder|lock|sperre/ },
    display: { l: 'Display', dom: 'switch', re: /display|screen|anzeige|led/, not: /light|licht/ },
    mute: { l: 'Bedienton', dom: 'switch', re: /mute|sound|beep|buzzer|stumm|(?:^|[^a-z])ton(?:[^a-z]|$)/ },
    sched: { l: 'Zeitplan', dom: 'switch', re: /zeitplan|schedule|timer/ },
    osc: { l: 'Schwenken', dom: 'switch', re: /oscill|schwenk|swing/ },
    light: { l: 'Licht', dom: 'light' },
  },
  render: (c, iv, F, st) => {
    const id = iv.main; const a = st.attributes; const d0 = dom(id); const S = (k) => c._dvS(F[k]);
    const gone = ['unavailable', 'unknown'].includes(st.state);
    const hv = d0 === 'climate' ? a.hvac_action : null;
    const on = !gone && st.state !== 'off';
    const run = on && (d0 !== 'climate' || ['heating', 'cooling', 'drying', 'fan'].includes(hv) || !hv);
    const ents = [id, F.humid, F.fanent, F.climate].filter((x, i, l) => x && c._hass.states[x] && l.indexOf(x) === i);
    const hs = S('hum'); const ts = S('temp'); const num = (v) => { const n = Number(v); return v !== null && v !== '' && Number.isFinite(n) ? n : null; };
    const rm = S('room'); const roomHum = rm ? num(rm.attributes.humidity) : null; /* Befeuchter: Luftfeuchte des Raums, nicht die des Geräts */
    const curHum = roomHum !== null ? roomHum : hs ? num(hs.state) : num(a.current_humidity);
    const curTemp = ts ? num(ts.state) : num(a.current_temperature);
    let big = '';
    if (d0 === 'humidifier' && curHum !== null) big = `${c._de(curHum, 0)} %`;
    else if (d0 === 'climate' && curTemp !== null) big = `${c._de(curTemp, 1)} °`;
    else if (d0 === 'fan' && on && num(a.percentage) !== null) big = `${c._de(num(a.percentage), 0)} %`;
    const mode = d0 === 'humidifier' ? a.mode : a.preset_mode;
    const rs = S('reached'); const reached = rs && ['yes', 'on', 'true'].includes(String(rs.state).toLowerCase());
    const sub = gone ? 'Nicht verfügbar' : [d0 === 'climate' ? (DR_HVAC[st.state] || st.state) : on ? 'An' : 'Aus', on && mode ? drLabel(mode) : '', on && reached ? 'Zielfeuchte erreicht' : ''].filter(Boolean).join(' · ');
    const icon = d0 === 'humidifier' ? 'mdi:air-humidifier' : d0 === 'climate' ? (hv === 'cooling' ? 'mdi:snowflake' : 'mdi:heat-wave') : on ? 'mdi:fan' : 'mdi:fan-off';
    const ws = S('water'); const wLow = ws && dom(ws.entity_id) === 'binary_sensor' && ws.state === 'on';
    const warn = wLow ? '<div class="dverr"><ha-icon icon="mdi:water-alert-outline"></ha-icon><div>Wassertank leer oder fehlt</div></div>' : '';
    const btns = (eid, list, cur, act, lab) => (Array.isArray(list) && list.length ? list.map((m) => `<button class="pill ${String(m) === String(cur) ? 'sel' : ''}" data-act="${act}" data-id="${eid}" data-v="${esc(m)}">${esc(lab(m))}</button>`).join('') : '');
    const pills = (eid, list, cur, act, lab) => { const b = btns(eid, list, cur, act, lab); return b ? `<div class="dvf">${b}</div>` : ''; };
    const row = (l, eid, act, step, val) => `<div class="kxr"><span>${l}</span><div><button class="pill" data-act="${act}" data-id="${eid}" data-d="${-step}" aria-label="Weniger">−</button><b>${val}</b><button class="pill" data-act="${act}" data-id="${eid}" data-d="${step}" aria-label="Mehr">+</button></div></div>`;
    const ctl = (eid) => {
      const e = c._hass.states[eid]; const ea = e.attributes; const d = dom(eid); const off = e.state === 'off'; let h = '';
      const pw = d === 'climate' ? '' : `<button class="pill ${off ? '' : 'sel'}" data-act="toggle" data-id="${eid}"><ha-icon icon="mdi:power"></ha-icon>${off ? 'Einschalten' : 'Ausschalten'}</button>`;
      if (d === 'humidifier') return `<div class="dvf">${pw}${btns(eid, ea.available_modes, ea.mode, 'drm', drLabel)}</div>`; /* kompakt: Ein/Aus und Modi in einer Zeile, keine Zielfeuchte */
      if (d === 'fan') {
        const p = num(ea.percentage); const stp = num(ea.percentage_step) > 0 ? Math.max(1, Math.round(num(ea.percentage_step))) : 10;
        if (ea.percentage !== undefined) h += row('Stufe', eid, 'drp', stp, p !== null && !off ? `${c._de(p, 0)} %` : 'Aus');
        h += pills(eid, ea.preset_modes, ea.preset_mode, 'drm', drLabel);
        if (ea.oscillating !== undefined && !F.osc) h += `<div class="dvf"><button class="pill ${ea.oscillating ? 'sel' : ''}" data-act="dro" data-id="${eid}"><ha-icon icon="mdi:rotate-3d-variant"></ha-icon>Schwenken</button></div>`;
      } else if (d === 'climate') {
        const t = num(ea.temperature); const stp = num(ea.target_temp_step) > 0 ? num(ea.target_temp_step) : (ea.temperature_unit === '°F' ? 1 : 0.5);
        if (t !== null && !off) h += row('Soll', eid, 'sdt', stp, `${c._de(t, 1)} °C`);
        h += pills(eid, ea.hvac_modes, e.state, 'drc', (m) => DR_HVAC[m] || drLabel(m));
        h += pills(eid, ea.preset_modes, ea.preset_mode, 'drm', drLabel);
      }
      return `${pw ? `<div class="dvf">${pw}</div>` : ''}${h}`;
    };
    const stat = (l, s2, d) => dvStat(c, l, s2, d);
    const tiles = [d0 !== 'humidifier' ? stat('Luftfeuchte', hs, 0) : '', d0 !== 'climate' ? stat('Temperatur', ts, 1) : '', stat('Luftqualität', S('pm'), 0), stat('Filter', S('filter'), 0), stat('Seit Reinigung', S('clean'), 0), ws && !wLow && dom(ws.entity_id) === 'sensor' ? stat('Wassertank', ws, 0) : ''].join('');
    const fg = S('fog'); const sl = d0 === 'humidifier' && a.mode === 'sleep' ? S('sleeptgt') : null;
    const fogRow = (fg ? row('Nebelstufe', fg.entity_id, 'knum', 1, c._dvVal(fg, 0)).replace(/data-d=/g, 'data-s="1" data-d=') : '') + (sl ? row('Ziel Schlafmodus', sl.entity_id, 'knum', 5, c._dvVal(sl, 0)).replace(/data-d=/g, 'data-s="50" data-d=') : '');
    const sw = [['lock', 'mdi:lock-outline', 'Kindersicherung'], ['display', 'mdi:monitor-shimmer', 'Display'], ['mute', 'mdi:volume-high', 'Bedienton'], ['sched', 'mdi:calendar-clock', 'Zeitplan'], ['osc', 'mdi:rotate-3d-variant', 'Schwenken'], ['light', 'mdi:lightbulb-outline', 'Licht']].map(([k, ic, l]) => {
      const s2 = S(k); return s2 ? `<button class="pill ${s2.state === 'on' ? 'sel' : ''}" data-act="toggle" data-id="${s2.entity_id}"><ha-icon icon="${ic}"></ha-icon>${l}</button>` : '';
    }).join('');
    const det = `${fogRow ? `<div class="dvm kxc">${fogRow}</div>` : ''}${tiles ? `<div class="dvs">${tiles}</div>` : ''}${sw ? `<div class="dvf">${sw}</div>` : ''}`;
    const fold = d0 === 'humidifier' && !gone && det; const open = fold && dvFoldOpen(c, iv);
    return `<div class="dvc ${run ? 'run' : ''}"><div class="dvh" data-act="info" data-id="${id}"><div class="ib"><ha-icon icon="${icon}"></ha-icon></div><div class="tt"><b>${esc(iv.title || a.friendly_name || id)}</b><span>${esc(sub)}</span></div>${big ? `<div class="big">${esc(big)}</div>` : ''}</div>
      ${warn}${gone ? '' : ents.map(ctl).join('')}${fold ? `${open ? det : ''}${dvFoldBtn(iv, open, 'Mehr')}` : det}</div>`;
  },
});

/* ---------- Raumklima (Integration room_climate): Gerätekarte pro Raum ----------
   Haupt-Entität ist der Score-Sensor eines Raums (sensor.room_climate_<raum>_score). Daraus kommen Bewertung („Angenehm“),
   Beschreibung, Temperatur, Luftfeuchte, Außentemperatur, Wandfeuchte und die Hinweise (Lüften, Fenster, Rollladen, Heizung, Schimmel).
   Der Empfehlungs-Sensor des Raums wird aus dem Namen abgeleitet und lässt sich im Zahnrad ändern. Die Karte zeigt nur an, das
   Thermostat wird hier nicht gesteuert (dafür gibt es die Heizungs-Gerätekarte). Pro Raum eine Karte anlegen; im Raum steht dessen Score-Sensor oben in der Auswahl. */
const RC_LEVEL = { excellent: ['Ideal', 'mdi:emoticon-excited-outline'], good: ['Angenehm', 'mdi:emoticon-happy-outline'], medium: ['Mittel', 'mdi:emoticon-neutral-outline'], warning: ['Auffällig', 'mdi:alert-outline'], bad: ['Schlecht', 'mdi:alert-circle-outline'], critical: ['Kritisch', 'mdi:alert-octagon-outline'] };
registerDevice({
  type: 'roomclimate', label: 'Raumklima', icon: 'mdi:home-thermometer-outline', desc: 'Bewertung, Temperatur, Luftfeuchte, Lüften-, Fenster- und Schimmelhinweise (Integration room_climate)', size: 'w',
  main: { dom: 'sensor', attr: 'humidex_felt', re: /score|room.?climate/ },
  fields: {
    reco: { l: 'Empfehlung', dom: 'sensor', re: /recommendation|empfehlung/, sib: (id) => id.replace(/_score$/, '_recommendation') },
  },
  opts: [{ k: 'stats', l: 'Messwerte anzeigen', def: 1, bool: true }, { k: 'hints', l: 'Hinweise anzeigen (Lüften, Fenster, Schimmel)', def: 1, bool: true }, { k: 'reco', l: 'Empfehlungstexte anzeigen', def: 0, bool: true }],
  render: (c, iv, F, st) => {
    const id = iv.main; const a = st.attributes; const num = (v) => { const n = Number(v); return v !== null && v !== undefined && v !== '' && Number.isFinite(n) ? n : null; };
    const rs = c._dvS(F.reco); const lvKey = (rs && rs.state) || (a.level_class === 'good' && 'good') || '';
    const lv = RC_LEVEL[lvKey] || (a.level ? [a.level, 'mdi:home-thermometer-outline'] : ['Keine Daten', 'mdi:home-thermometer-outline']);
    const level = a.level || lv[0]; const sc = num(st.state);
    const bad = ['warning', 'bad', 'critical'].includes(lvKey); const ok = ['excellent', 'good'].includes(lvKey);
    const room = iv.title || a.room_name || cleanName(a.friendly_name) || id;
    const mold = String(a.mold_risk || ''); const moldTxt = { medium: 'mittel', high: 'hoch' }[mold];
    const warn = [];
    if (a.close_window) warn.push(['mdi:window-closed', `Fenster schließen${a.close_window_reason ? `: ${a.close_window_reason}` : ''}`]);
    if (mold === 'high') warn.push(['mdi:mushroom-outline', `Schimmelrisiko hoch${a.mold_risk_reason ? `: ${a.mold_risk_reason}` : ''}`]);
    const warnHtml = dvOpt(iv, 'hints') ? warn.map(([ic, t]) => `<div class="dverr"><ha-icon icon="${ic}"></ha-icon><div>${esc(t)}</div></div>`).join('') : '';
    const chips = [];
    if (a.ventilate_now) chips.push(['mdi:window-open-variant', 'Jetzt lüften']);
    if (a.close_cover) chips.push(['mdi:blinds', 'Rollladen schließen']);
    if (a.reduce_heating) chips.push(['mdi:radiator-off', 'Heizung herunterregeln']);
    if (moldTxt && mold !== 'high') chips.push(['mdi:mushroom-outline', `Schimmelrisiko ${moldTxt}`]);
    if (a.window_open) chips.push(['mdi:window-open', 'Fenster offen']);
    const chipHtml = dvOpt(iv, 'hints') && chips.length ? `<div class="dvf">${chips.map(([ic, t]) => `<button class="pill" data-act="info" data-id="${id}"><ha-icon icon="${ic}"></ha-icon>${esc(t)}</button>`).join('')}</div>` : '';
    const tile = (l, v, u, d) => { const n = num(v); return n === null ? '' : `<div data-act="info" data-id="${id}"><small>${l}</small><b>${c._de(n, d)} ${u}</b></div>`; };
    const stats = dvOpt(iv, 'stats') ? [tile('Temperatur', a.temperature, '°C', 1), tile('Luftfeuchte', a.humidity, '%', 0), tile('Außen', a.outside_temperature, '°C', 1), tile('Wandfeuchte', a.wall_surface_humidity, '%', 0), tile('CO₂', a.co2, 'ppm', 0)].join('') : '';
    let reco = '';
    if (dvOpt(iv, 'reco')) {
      const txt = (rs && rs.attributes.recommendation) || a.recommendation || '';
      const lines = String(txt).split(/\s*\|\s*/).filter(Boolean).map((l) => { const m = /^([^:]{2,24}):\s*(.+)$/.exec(l); return m ? `<div><b>${esc(m[1])}</b> ${esc(m[2])}</div>` : `<div>${esc(l)}</div>`; });
      reco = lines.length ? `<div class="rcr">${lines.join('')}</div>` : '';
    }
    const sub = a.description ? String(a.description) : level;
    return `<div class="dvc ${ok ? 'run' : ''}"><div class="dvh" data-act="info" data-id="${id}"><div class="ib"><ha-icon icon="${bad ? 'mdi:alert-circle-outline' : lv[1]}"></ha-icon></div><div class="tt"><b>${esc(room)} · ${esc(level)}</b><span>${esc(sub)}</span></div>${sc !== null ? `<div class="big">${c._de(sc, 0)}<small style="font-size:13px"> %</small></div>` : ''}</div>
      ${warnHtml}${chipHtml}${stats ? `<div class="dvs">${stats}</div>` : ''}${reco}</div>`;
  },
});

/* ---------- BayWa Tankstellen (Diesel): Gerätekarte ----------
   Zeigt die zwei nächsten Tankstellen im BayWa-Netz. Haupt-Entität ist der Sensor „BayWa Tankstelle 1 Diesel“ (State = Dieselpreis),
   die zweite Station kommt vom Sensor „BayWa Tankstelle 2 Diesel“ (im Zahnrad änderbar). Name, Adresse, Entfernung und Öffnungsstatus
   stehen in den Attributen name, address, distance_km und is_open. Die günstigere Station ist hervorgehoben. */
const bfPrice = (n) => `${n.toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} €`;
registerDevice({
  type: 'baywafuel', label: 'BayWa Tankstellen (Diesel)', icon: 'mdi:gas-station', desc: 'Die zwei nächsten Tankstellen im BayWa-Netz mit Dieselpreis, Entfernung und Öffnungsstatus', size: 'w', attrSig: true,
  main: { dom: 'sensor', attr: 'distance_km', prefer: /baywa.?tankstelle.?1/ },
  fields: { second: { l: 'Tankstelle 2', dom: 'sensor', re: /baywa.?tankstelle.?2/, wide: /baywa.?tankstelle.?2/ } },
  render: (c, iv, F, st) => {
    const list = [st, c._dvS(F.second)].filter(Boolean).map((s2) => {
      const a = s2.attributes; const p = ofNum(s2.state); const o = a.is_open;
      return { id: s2.entity_id, name: String(a.name || '').trim(), addr: String(a.address || '').trim(), p, d: ofNum(a.distance_km), closed: o === false || String(o).toLowerCase() === 'false' };
    }).filter((x) => x.p !== null && x.name);
    if (!list.length) return mgWait(iv, st, 'mdi:gas-station', 'BayWa Diesel');
    const best = Math.min(...list.map((x) => x.p));
    const row = (x) => `<div class="ofi ${x.p === best && list.length > 1 ? 'lst' : ''}" data-act="info" data-id="${x.id}"><div><b>${esc(x.name)}</b>${x.closed ? '<em>geschlossen</em>' : ''}<small>${esc([x.addr, x.d !== null ? `${c._de(x.d, 1)} km` : ''].filter(Boolean).join(' · '))}</small></div><span>${esc(bfPrice(x.p))}</span></div>`;
    const sub = list.length > 1 ? `Differenz ${bfPrice(Math.abs(list[0].p - list[1].p))}` : 'Nächste Station im BayWa-Netz';
    return `<div class="dvc mg">${mgHead(iv.main, 'mdi:gas-station', iv.title || 'BayWa Diesel', sub, `<div class="big">${esc(bfPrice(best))}</div>`)}<div class="ofr"><div class="ofc">${list.map(row).join('')}</div></div></div>`;
  },
});

/* ---------- Alexa (Integration Alexa Media Player): Gerätekarte pro Raum ----------
   Haupt-Entität ist ein Alexa-Media-Player (Echo, Gruppe, Fire TV). Die Karte zeigt Titel und Interpret, Wiedergabe/Pause und Lautstärke ±.
   Läuft am selben Gerät ein „Nächster Timer“-Sensor mit aktivem Timer, erscheint darunter der Countdown (Anzeige tickt jede Sekunde).
   Pro Raum eine Karte anlegen; im Raum stehen dessen Player oben in der Auswahl. */
const AX_TIMER = /timer/; const AX_NOT = /alarm|wecker|remind|erinner/;
const axFmt = (ms) => { const t = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(t / 3600); const m = Math.floor((t % 3600) / 60); const x = t % 60; const p = (n) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`; };
/* Timer aus dem Sensor: Ende (ms), Name, Anzahl aktiver Timer, pausiert (Restzeit in ms) */
const axTimer = (s2) => {
  if (!s2) return null; const a = s2.attributes || {};
  const first = Array.isArray(a.sorted_active) && a.sorted_active[0] ? (Array.isArray(a.sorted_active[0]) ? a.sorted_active[0][1] : a.sorted_active[0]) : (a.timer || null);
  const lab = first && typeof first === 'object' ? String(first.timerLabel || first.label || '').trim() : '';
  const n = Number(a.total_active) || 1; const stat = String((first && first.status) || a.status || '').toUpperCase();
  if (stat === 'PAUSED' && first && Number(first.remainingTime) > 0) return { paused: true, left: Number(first.remainingTime), lab, n };
  const end = Date.parse(s2.state); if (isNaN(end)) return null;
  return end > Date.now() - 1000 ? { end, lab, n } : null;
};
registerDevice({
  type: 'alexa', label: 'Alexa (Musik, Lautstärke, Timer)', icon: 'mdi:amazon-alexa', desc: 'Alexa-Media-Player: Wiedergabe/Pause, Lautstärke und Timer-Anzeige, falls einer läuft (Integration Alexa Media Player)', size: 'w', attrSig: true,
  main: { dom: 'media_player', platform: 'alexa_media', prefer: /echo|alexa/ },
  fields: { timer: { l: 'Nächster Timer', dom: 'sensor', re: AX_TIMER, not: AX_NOT } },
  render: (c, iv, F, st) => {
    const id = iv.main; const a = st.attributes; const gone = ['unavailable', 'unknown'].includes(st.state);
    const play = st.state === 'playing'; const vol = Number(a.volume_level); const hasVol = a.volume_level !== undefined && a.volume_level !== null && Number.isFinite(vol);
    const media = [a.media_title, a.media_artist].filter(Boolean).join(' – ');
    const sub = gone ? 'Nicht verfügbar' : play ? (media || 'Wiedergabe') : st.state === 'paused' ? (media ? `Pausiert · ${media}` : 'Pausiert') : st.state === 'off' ? 'Aus' : 'Bereit';
    const tm = gone ? null : axTimer(c._dvS(F.timer));
    const timer = tm ? `<div class="dvf axt" data-act="info" data-id="${F.timer}"><ha-icon icon="mdi:timer-sand"></ha-icon><b class="axc" ${tm.paused ? '' : `data-end="${tm.end}"`}>${axFmt(tm.paused ? tm.left : tm.end - Date.now())}</b><span>${esc([tm.lab, tm.paused ? 'pausiert' : '', tm.n > 1 ? `${tm.n} Timer` : ''].filter(Boolean).join(' · '))}</span></div>` : '';
    const ctl = gone ? '' : `<div class="dvf"><button class="pill ${play ? 'sel' : ''}" data-act="apl" data-id="${id}" aria-label="${play ? 'Pause' : 'Wiedergabe'}"><ha-icon icon="${play ? 'mdi:pause' : 'mdi:play'}"></ha-icon>${play ? 'Pause' : 'Start'}</button></div>`
      + (hasVol ? `<div class="kxr"><span>Lautstärke</span><div><button class="pill" data-act="apv" data-id="${id}" data-d="-0.1" aria-label="Leiser">−</button><b>${Math.round(vol * 100)} %</b><button class="pill" data-act="apv" data-id="${id}" data-d="0.1" aria-label="Lauter">+</button></div></div>` : '');
    return `<div class="dvc ${play ? 'run' : ''}"><div class="dvh" data-act="info" data-id="${id}"><div class="ib"><ha-icon icon="mdi:amazon-alexa"></ha-icon></div><div class="tt"><b>${esc(iv.title || a.friendly_name || id)}</b><span>${esc(sub)}</span></div></div>${ctl}${timer}</div>`;
  },
});

window.LumoraCards = { register: registerCard, list: () => REG.map((x) => ({ id: x.id, label: x.label })) };
window.LumoraDevices = { register: registerDevice, list: () => Object.values(DEVTPL).map((x) => ({ type: x.type, label: x.label })) };

if (!customElements.get('lumora-card')) customElements.define('lumora-card', LumoraCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'lumora-card', name: 'Lumora', description: `Startseite, Räume und Kameras (v${VERSION})` });
