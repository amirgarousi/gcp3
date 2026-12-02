'use strict';
const $ = s => document.querySelector(s);
const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
const fmt = (n, d = 0) => fa(Number(n).toLocaleString('en', {maximumFractionDigits: d}));

// ---------- map ----------
const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
const BingLayer = L.TileLayer.extend({
  getTileUrl(c) {
    let q = ''; for (let i = c.z; i > 0; i--) { let d = 0; const m = 1 << (i - 1); if (c.x & m) d += 1; if (c.y & m) d += 2; q += d; }
    return `https://ecn.t${(c.x + c.y) % 4}.tiles.virtualearth.net/tiles/a${q}.jpeg?g=1`;
  }
});
const goog = l => L.tileLayer(`https://mt{s}.google.com/vt/lyrs=${l}&x={x}&y={y}&z={z}`, {subdomains: '0123', maxZoom: 21, maxNativeZoom: 20, attribution: 'Google'});
const bases = {
  gsat: [goog('s')],
  ghyb: [goog('y')],
  bing: [new BingLayer('', {maxZoom: 21, maxNativeZoom: 19, attribution: 'Bing'})],
  sat: [L.tileLayer(esri + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom: 21, maxNativeZoom: 19, attribution: 'Esri World Imagery'})],
  osm: [L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 21, maxNativeZoom: 19, attribution: '© OpenStreetMap'})],
  topo: [L.tileLayer('https://tile.opentopomap.org/{z}/{x}/{y}.png', {maxZoom: 21, maxNativeZoom: 17, attribution: 'OpenTopoMap'})]
};
const saved = JSON.parse(localStorage.getItem('view') || 'null');
const map = L.map('map', {zoomControl: false, center: saved ? saved.c : [35.7, 51.4], zoom: saved ? saved.z : 6, maxZoom: 21});
L.control.scale({imperial: false, position: 'bottomleft'}).addTo(map);
let curBase = [];
function setBase(k) { curBase.forEach(l => map.removeLayer(l)); curBase = bases[k]; curBase.forEach(l => l.addTo(map)); localStorage.setItem('base', k); }
if (!bases[localStorage.getItem('base')]) localStorage.setItem('base', 'gsat');
$('#basemap').value = localStorage.getItem('base');
setBase($('#basemap').value);
$('#basemap').onchange = e => setBase(e.target.value);
map.on('moveend', () => localStorage.setItem('view', JSON.stringify({c: map.getCenter(), z: map.getZoom()})));

function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2500); }


function toUTM(lat, lon) {
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const zone = Math.floor((lon + 180) / 6) + 1, lon0 = ((zone - 1) * 6 - 180 + 3) * Math.PI / 180;
  const p = lat * Math.PI / 180, l = lon * Math.PI / 180;
  const N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = ep2 * Math.cos(p) ** 2, A = Math.cos(p) * (l - lon0);
  const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - (35 * e2 ** 3 / 3072) * Math.sin(6 * p));
  const E = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T ** 2 + 72 * C - 58 * ep2) * A ** 5 / 120) + 500000;
  let Nn = k0 * (M + N * Math.tan(p) * (A ** 2 / 2 + (5 - T + 9 * C + 4 * C ** 2) * A ** 4 / 24 + (61 - 58 * T + T ** 2 + 600 * C - 330 * ep2) * A ** 6 / 720));
  if (lat < 0) Nn += 10000000;
  const bands = 'CDEFGHJKLMNPQRSTUVWX', band = lat >= -80 && lat <= 84 ? bands[Math.floor((lat + 80) / 8)] : '';
  return {zone, band, e: E, n: Nn};
}
const utmStr = (lat, lon) => { const u = toUTM(lat, lon); return `Zone ${u.zone}${u.band}  E ${u.e.toFixed(1)}  N ${u.n.toFixed(1)}`; };

// ---------- location ----------
let pos = null, me = null, acc = null, follow = true, firstFix = true;
function onPos(p) {
  const c = p.coords; pos = {lat: c.latitude, lon: c.longitude, acc: c.accuracy, alt: c.altitude, t: p.timestamp};
  const ll = [pos.lat, pos.lon];
  if (!me) {
    me = L.marker(ll, {icon: L.divIcon({className: '', html: '<div class="me"></div>', iconSize: [18, 18], iconAnchor: [9, 9]}), zIndexOffset: 1000}).addTo(map);
    acc = L.circle(ll, {radius: pos.acc, weight: 1, color: '#2f8cff', fillOpacity: .12}).addTo(map);
  } else { me.setLatLng(ll); acc.setLatLng(ll).setRadius(pos.acc); }
  if (firstFix) { map.setView(ll, Math.max(map.getZoom(), 18)); firstFix = false; }
  else if (follow) map.panTo(ll, {animate: true});
  $('#status').innerHTML = `<b>${utmStr(pos.lat, pos.lon)}</b>`;
}
function onErr(e) {
  $('#status').textContent = e.code === 1 ? 'دسترسی به موقعیت مکانی داده نشد. مجوز مکان را در تنظیمات مرورگر فعال کنید.' : 'موقعیت دریافت نشد. GPS را روشن کنید و در فضای باز امتحان کنید.';
}
if ('geolocation' in navigator) navigator.geolocation.watchPosition(onPos, onErr, {enableHighAccuracy: true, maximumAge: 1000, timeout: 20000});
else $('#status').textContent = 'این مرورگر از موقعیت‌یابی پشتیبانی نمی‌کند.';
map.on('dragstart', () => { follow = false; $('#btnFollow').classList.remove('on'); });
$('#btnFollow').onclick = () => { follow = true; $('#btnFollow').classList.add('on'); if (pos) map.setView([pos.lat, pos.lon], Math.max(map.getZoom(), 18)); else toast('هنوز موقعیتی دریافت نشده'); };
$('#btnFollow').classList.add('on');

// ---------- marks ----------
let marks = JSON.parse(localStorage.getItem('marks') || '[]');
const mlayer = L.layerGroup().addTo(map);
let hullLayer = null, showHull = localStorage.getItem('hull') === '1';
const save = () => localStorage.setItem('marks', JSON.stringify(marks));

function render() {
  mlayer.clearLayers();
  marks.forEach(m => {
    const mk = L.marker([m.lat, m.lon], {icon: L.divIcon({className: '', html: `<div class="gcp">${fa(m.n)}</div>`, iconSize: [26, 26], iconAnchor: [13, 13]})});
    mk.bindPopup(`<div dir="ltr"><b>${m.name}</b><br>${utmStr(m.lat, m.lon)}<br>${m.lat.toFixed(7)}, ${m.lon.toFixed(7)}</div>`);
    mk.addTo(mlayer);
  });
  $('#cnt').textContent = fa(marks.length);
  drawHull(); renderList(); renderStats();
}
function addMark() {
  if (!pos) return toast('هنوز موقعیت GPS دریافت نشده است');
  const n = marks.length ? Math.max(...marks.map(m => m.n)) + 1 : 1;
  marks.push({n, name: 'GCP-' + String(n).padStart(2, '0'), lat: pos.lat, lon: pos.lon, alt: pos.alt, acc: pos.acc, t: pos.t});
  save(); render(); if (navigator.vibrate) navigator.vibrate(60);
  toast(`نقطه GCP-${String(n).padStart(2, '0')} ثبت شد (دقت ${fmt(pos.acc, 1)} م)`);
}
$('#btnMark').onclick = addMark;

// geometry helpers (local metric projection)
function proj(pts) { const lat0 = pts.reduce((s, p) => s + p.lat, 0) / pts.length * Math.PI / 180;
  return pts.map(p => ({x: p.lon * 111320 * Math.cos(lat0), y: p.lat * 110574, p})); }
function hull(P) {
  P = P.slice().sort((a, b) => a.x - b.x || a.y - b.y); if (P.length < 3) return P;
  const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
  for (const p of P.slice().reverse()) { while (up.length >= 2 && cr(up.at(-2), up.at(-1), p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function drawHull() {
  if (hullLayer) { map.removeLayer(hullLayer); hullLayer = null; }
  $('#btnHull').classList.toggle('on', showHull);
  if (!showHull || marks.length < 3) return;
  const h = hull(proj(marks));
  hullLayer = L.polygon(h.map(q => [q.p.lat, q.p.lon]), {color: '#f3c969', weight: 2, dashArray: '6 6', fillOpacity: .08}).addTo(map);
}
$('#btnHull').onclick = () => { showHull = !showHull; localStorage.setItem('hull', showHull ? '1' : '0'); drawHull(); $('#btnHull').classList.toggle('on', showHull); if (showHull && marks.length < 3) toast('برای محدوده حداقل ۳ نقطه لازم است'); };

function renderStats() {
  const el = $('#stats');
  if (marks.length < 2) { el.innerHTML = '<div>برای تحلیل پراکندگی حداقل ۲ نقطه ثبت کنید</div>'; return; }
  const P = proj(marks);
  let maxD = 0, nn = [];
  P.forEach((a, i) => { let m = Infinity; P.forEach((b, j) => { if (i !== j) { const d = Math.hypot(a.x - b.x, a.y - b.y); m = Math.min(m, d); if (d > maxD) maxD = d; } }); nn.push(m); });
  const meanNN = nn.reduce((s, v) => s + v, 0) / nn.length;
  const cell = (l, v) => `<div>${l}<b>${v}</b></div>`;
  el.innerHTML = cell('تعداد نقاط', fmt(marks.length)) +
    cell('بیشترین فاصله', maxD >= 1000 ? fmt(maxD / 1000, 2) + ' کم' : fmt(maxD) + ' م') +
    cell('میانگین فاصله از نزدیک‌ترین', meanNN >= 1000 ? fmt(meanNN / 1000, 2) + ' کم' : fmt(meanNN) + ' م');
}
function renderList() {
  const ul = $('#list'); ul.innerHTML = '';
  if (!marks.length) { ul.innerHTML = '<li>هنوز نقطه‌ای ثبت نشده. روی «ثبت نقطه» بزنید.</li>'; return; }
  marks.forEach((m, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="nm"><b>${m.name}</b><small>${utmStr(m.lat, m.lon)}</small></span><button data-i="${i}">حذف</button>`;
    li.querySelector('.nm').onclick = () => { map.setView([m.lat, m.lon], 20); closeAll(); };
    li.querySelector('button').onclick = () => { marks.splice(i, 1); save(); render(); };
    ul.appendChild(li);
  });
}
$('#clear').onclick = () => { if (marks.length && confirm('همه نقاط ثبت‌شده حذف شود؟ (قبلش خروجی بگیرید)')) { marks = []; save(); render(); } };

// ---------- export ----------
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
const esc = s => String(s).replace(/[<>&]/g, c => ({'<': '&lt;', '>': '&gt;', '&': '&amp;'}[c]));
$('#exKml').onclick = () => {
  if (!marks.length) return toast('نقطه‌ای برای خروجی وجود ندارد');
  const pm = marks.map(m => `<Placemark><name>${esc(m.name)}</name><description>acc=${m.acc.toFixed(1)}m time=${new Date(m.t).toISOString()}</description><Point><coordinates>${m.lon},${m.lat},${m.alt ?? 0}</coordinates></Point></Placemark>`).join('');
  download('gcp_points.kml', `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>GCP</name>${pm}</Document></kml>`, 'application/vnd.google-earth.kml+xml');
};
$('#exCsv').onclick = () => {
  if (!marks.length) return toast('نقطه‌ای برای خروجی وجود ندارد');
  const rows = ['name,zone,easting,northing,lat,lon,alt,accuracy_m,time_utc', ...marks.map(m => [m.name, (u=>u.zone+u.band)(toUTM(m.lat, m.lon)), toUTM(m.lat, m.lon).e.toFixed(2), toUTM(m.lat, m.lon).n.toFixed(2), m.lat, m.lon, m.alt ?? '', m.acc.toFixed(1), new Date(m.t).toISOString()].join(','))];
  download('gcp_points.csv', '\ufeff' + rows.join('\n'), 'text/csv');
};

// ---------- KML / KMZ import ----------
const layers = [];
async function loadFile(f) {
  try {
    let text;
    if (/\.kmz$/i.test(f.name)) {
      const z = await JSZip.loadAsync(await f.arrayBuffer());
      const entry = z.file('doc.kml') || Object.values(z.files).find(e => /\.kml$/i.test(e.name));
      if (!entry) throw new Error('no kml');
      text = await entry.async('string');
    } else text = await f.text();
    const gj = toGeoJSON.kml(new DOMParser().parseFromString(text, 'text/xml'));
    if (!gj.features.length) throw new Error('empty');
    const color = ['#00e5ff', '#ff4fd8', '#7CFF6b', '#ff8a3d'][layers.length % 4];
    const lyr = L.geoJSON(gj, {
      style: ft => ({color: ft.properties.stroke || color, weight: ft.properties['stroke-width'] || 3, fillOpacity: .15}),
      pointToLayer: (ft, ll) => L.circleMarker(ll, {radius: 7, color: '#101827', weight: 2, fillColor: color, fillOpacity: 1}),
      onEachFeature: (ft, l) => { if (ft.properties.name) l.bindPopup(esc(ft.properties.name)); }
    }).addTo(map);
    layers.push({name: f.name, lyr, n: gj.features.length});
    map.fitBounds(lyr.getBounds(), {maxZoom: 19, padding: [30, 30]}); follow = false; $('#btnFollow').classList.remove('on');
    renderLayers(); toast(`${f.name}: ${fmt(gj.features.length)} عارضه بارگذاری شد`);
  } catch (e) { toast('فایل خوانده نشد. مطمئن شوید KML یا KMZ معتبر است.'); }
}
function renderLayers() {
  const ul = $('#layers'); ul.innerHTML = '';
  layers.forEach((l, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="nm" style="flex:1">${esc(l.name)} (${fmt(l.n)})</span><button>زوم</button><button>حذف</button>`;
    const [z, d] = li.querySelectorAll('button');
    z.onclick = () => { map.fitBounds(l.lyr.getBounds(), {maxZoom: 19}); closeAll(); };
    d.onclick = () => { map.removeLayer(l.lyr); layers.splice(i, 1); renderLayers(); };
    ul.appendChild(li);
  });
}
$('#file').onchange = async e => { for (const f of e.target.files) await loadFile(f); e.target.value = ''; closeAll(); };
$('.file').onclick = () => $('#file').click();

// ---------- ui ----------
function closeAll() { $('#panel').hidden = true; $('#menu').hidden = true; }
$('#btnPanel').onclick = () => { const o = !$('#panel').hidden; closeAll(); $('#panel').hidden = o; };
$('#btnMenu').onclick = () => { const o = !$('#menu').hidden; closeAll(); $('#menu').hidden = o; };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = closeAll);
$('#btnFit').onclick = () => {
  const pts = marks.map(m => [m.lat, m.lon]); layers.forEach(l => { const b = l.lyr.getBounds(); if (b.isValid()) pts.push(b.getSouthWest(), b.getNorthEast()); });
  if (pts.length) map.fitBounds(L.latLngBounds(pts), {padding: [40, 40], maxZoom: 19}); else toast('چیزی برای نمایش نیست');
  follow = false; $('#btnFollow').classList.remove('on');
};
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
