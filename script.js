/** Datos base **/
// Los equipos se configurarán desde el editor de equipos

/** Estado **/
let teamNames = [];
let fixtures = [];
let selectedFecha = 'todas';
let filterTable = false;
let standingsFilter = 'general';
let leagueName = '2do Campeonato Futsala Juventud de Todos los Tiempos, Macuelizo';
let leagueSubtitle = 'Temporada 2025 ';
const STORAGE_KEY = 'campeonato_futbol_estado_v1';

// Expose for exported HTML init
window.renderMatches = renderMatches;
window.updateStandings = updateStandings;
window.init = init;

/** Utilidades **/
function makeAllPairs(names) {
  const pairs = [];
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      pairs.push({ id: `${i}-${j}`, home: names[i], away: names[j], gh: "", ga: "" });
    }
  }
  return pairs;
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function toInt(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

function getTeamColorIndex(teamName) {
  return teamNames.indexOf(teamName) % 9;
}

/** Persistencia **/
function saveState() {
  try {
    const state = { teamNames, fixtures, selectedFecha, filterTable, standingsFilter, leagueName, leagueSubtitle };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) { /* ignore */ }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const s = JSON.parse(raw);
    if (!Array.isArray(s.teamNames) || !Array.isArray(s.fixtures)) return false;
    teamNames = s.teamNames;
    fixtures = s.fixtures;
    selectedFecha = s.selectedFecha ?? 'todas';
    filterTable = !!s.filterTable;
    standingsFilter = s.standingsFilter ?? 'general';
    // Solo actualizar si no existen en localStorage
    if (s.leagueName) leagueName = s.leagueName;
    if (s.leagueSubtitle) leagueSubtitle = s.leagueSubtitle;
    return true;
  } catch (_) {
    return false;
  }
}

/** Render de partidos **/
function buildTeamSelect(current) {
  const sel = document.createElement('select');
  teamNames.forEach(name => {
    const opt = document.createElement('option');
    opt.value = name; opt.textContent = name;
    if (name === current) opt.selected = true;
    sel.appendChild(opt);
  });
  return sel;
}

function renderMatches() {
  const container = document.getElementById('matches');
  container.innerHTML = '';
  console.log('Total fixtures:', fixtures.length, 'Selected fecha:', selectedFecha);
  fixtures
    .filter(m => {
      if (selectedFecha === 'todas') return true;
      return String(m.fecha) === String(selectedFecha);
    })
    .forEach((m) => {
    const row = document.createElement('div');
    row.className = 'match';

    const home = buildTeamSelect(m.home);
    home.className = 'team';
    home.addEventListener('change', () => { m.home = home.value; updateStandings(); saveState(); });

    const vs = document.createElement('div');
    vs.className = 'vs';
    vs.textContent = 'vs';

    const gh = document.createElement('input');
    gh.className = 'score';
    gh.type = 'number';
    gh.min = '0';
    gh.inputMode = 'numeric';
    gh.placeholder = '0';
    gh.value = m.gh;
    gh.addEventListener('input', () => { m.gh = gh.value; updateStandings(); saveState(); });

    const sep = document.createElement('div');
    sep.className = 'vs';
    sep.textContent = '-';

    const ga = document.createElement('input');
    ga.className = 'score';
    ga.type = 'number';
    ga.min = '0';
    ga.inputMode = 'numeric';
    ga.placeholder = '0';
    ga.value = m.ga;
    ga.addEventListener('input', () => { m.ga = ga.value; updateStandings(); saveState(); });

    const away = buildTeamSelect(m.away);
    away.className = 'team';
    away.addEventListener('change', () => { m.away = away.value; updateStandings(); saveState(); });

    const timeDisplay = document.createElement('div');
    timeDisplay.className = 'match-time';
    timeDisplay.textContent = m.hora || '19:00';

    const played = document.createElement('div');
    played.className = 'played';
    const isPlayed = toInt(m.gh) !== null && toInt(m.ga) !== null;
    played.textContent = isPlayed ? 'Jugado' : 'Pendiente';

    const syncPlayed = () => {
      const x = toInt(gh.value), y = toInt(ga.value);
      played.textContent = (x !== null && y !== null) ? 'Jugado' : 'Pendiente';
    };
    gh.addEventListener('input', syncPlayed);
    ga.addEventListener('input', syncPlayed);


    const delBtn = document.createElement('button');
    delBtn.textContent = 'Eliminar';
    delBtn.title = 'Eliminar partido';
    delBtn.className = 'btn-xs';
    delBtn.addEventListener('click', () => {
      fixtures = fixtures.filter(x => x !== m);
      renderMatches();
      updateStandings();
      saveState();
    });

    row.appendChild(home);
    row.appendChild(gh);
    row.appendChild(vs);
    row.appendChild(ga);
    row.appendChild(away);
    row.appendChild(timeDisplay);
    const actions = document.createElement('div'); actions.className = 'row-actions'; actions.appendChild(delBtn);
    row.appendChild(actions);
    row.appendChild(played);
    container.appendChild(row);
  });
}

/** Editor de equipos **/
function renderTeamEditor() {
  const grid = document.getElementById('teamGrid');
  grid.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const input = document.createElement('input');
    input.className = 'team-input';
    input.type = 'text';
    input.maxLength = 40;
    input.placeholder = `Equipo ${i+1}`;
    input.value = teamNames[i] || '';
    grid.appendChild(input);
  }
}

function applyTeamsFromEditor() {
  const inputs = Array.from(document.querySelectorAll('#teamGrid .team-input'));
  const names = inputs.map(el => el.value.trim()).filter(n => n.length > 0);
  if (names.length !== 9) {
    alert('Debe ingresar exactamente 9 nombres de equipo.');
    return;
  }
  teamNames = names;
  fixtures = [];
  renderMatches();
  updateStandings();
  document.getElementById('teamEditor').open = false;
  saveState();
}

/** Cálculo de tabla **/
function createEmptyStats(names) {
  const stats = new Map();
  names.forEach(n => {
    stats.set(n, { team: n, pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, dg: 0, pts: 0 });
  });
  return stats;
}

function updateStandings() {
  const stats = createEmptyStats(teamNames);
  const inScope = fixtures.filter(m => {
    if (standingsFilter === 'general') {
      return true; // Show all matches for general table
    } else {
      // Show cumulative matches up to selected date
      return m.fecha && Number(m.fecha) <= Number(standingsFilter);
    }
  });
  inScope.forEach(m => {
    const gh = toInt(m.gh);
    const ga = toInt(m.ga);
    if (gh === null || ga === null) return; // partido pendiente

    const h = stats.get(m.home);
    const a = stats.get(m.away);

    h.pj++; a.pj++;
    h.gf += gh; h.gc += ga;
    a.gf += ga; a.gc += gh;
    h.dg = h.gf - h.gc;
    a.dg = a.gf - a.gc;

    if (gh > ga) { h.pg++; a.pp++; h.pts += 3; }
    else if (ga > gh) { a.pg++; h.pp++; a.pts += 3; }
    else { // empate
      h.pe++; a.pe++;
      h.pts += 1; a.pts += 1;
    }

  });

  const list = Array.from(stats.values()).sort((x, y) => {
    if (y.pts !== x.pts) return y.pts - x.pts;          // Puntos
    if (y.dg !== x.dg) return y.dg - x.dg;              // Diferencia de goles
    if (y.gf !== x.gf) return y.gf - x.gf;              // Goles a favor
    return x.team.localeCompare(y.team, 'es');          // Nombre
  });

  renderStandings(list);
  return list; // devolver para usos como exportación
}

function renderStandings(rows) {
  const tbody = document.getElementById('standings');
  tbody.innerHTML = '';
  
  // Add a small note about the current filter
  if (standingsFilter !== 'general') {
    const noteRow = document.createElement('tr');
    noteRow.style.background = 'rgba(56,189,248,0.1)';
    noteRow.style.fontSize = '12px';
    noteRow.style.color = 'var(--accent-2)';
    noteRow.innerHTML = `
      <td colspan="10" style="text-align: center; padding: 8px; font-style: italic;">
        📊 Estadísticas acumuladas hasta Fecha ${standingsFilter}
      </td>
    `;
    tbody.appendChild(noteRow);
  }
  
  rows.forEach((r, idx) => {
    const tr = document.createElement('tr');
    const dgClass = r.dg > 0 ? 'dg-pos' : (r.dg < 0 ? 'dg-neg' : '');
    const colorIndex = getTeamColorIndex(r.team);
    tr.innerHTML = `
      <td class="rank team-color-${colorIndex} team-color-left">${idx + 1}</td>
      <td class="team-cell team-color-${colorIndex} team-color-right">${r.team}</td>
      <td><span class="badge">${r.pj}</span></td>
      <td>${r.pg}</td>
      <td>${r.pe}</td>
      <td>${r.pp}</td>
      <td>${r.gf}</td>
      <td>${r.gc}</td>
      <td class="${dgClass}">${r.dg}</td>
      <td class="pts">${r.pts}</td>
    `;
    tbody.appendChild(tr);
  });
}

/** Inicialización **/
function updateLeagueHeader() {
  const titleEl = document.querySelector('.league-title');
  const subtitleEl = document.querySelector('.league-subtitle');
  const tableTitleEl = document.getElementById('tableHeaderTitle');
  
  if (titleEl) {
    titleEl.textContent = leagueName;
    titleEl.title = 'Doble clic para editar';
  }
  if (subtitleEl) {
    subtitleEl.textContent = leagueSubtitle;
    subtitleEl.title = 'Doble clic para editar';
  }
  if (tableTitleEl) {
    tableTitleEl.textContent = leagueName;
  }
}

function forceUpdateHeader() {
  // Forzar actualización del encabezado con los valores por defecto actualizados
  leagueName = '2do Campeonato Futsala Juventud de Todos los Tiempos, Macuelizo';
  leagueSubtitle = 'Temporada 2025';
  updateLeagueHeader();
  saveState();
}

function makeEditable(element, updateCallback) {
  element.addEventListener('dblclick', () => {
    const currentValue = element.textContent;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = currentValue;
    input.style.background = 'transparent';
    input.style.border = '1px solid var(--accent)';
    input.style.color = 'inherit';
    input.style.fontSize = 'inherit';
    input.style.fontWeight = 'inherit';
    input.style.textAlign = 'inherit';
    input.style.padding = '4px';
    input.style.borderRadius = '4px';
    input.style.width = '100%';
    input.style.maxWidth = '400px';
    
    element.innerHTML = '';
    element.appendChild(input);
    input.focus();
    input.select();
    
    const finishEdit = () => {
      const newValue = input.value.trim();
      if (newValue) {
        updateCallback(newValue);
        updateLeagueHeader();
        saveState();
      } else {
        updateLeagueHeader();
      }
    };
    
    input.addEventListener('blur', finishEdit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        finishEdit();
      } else if (e.key === 'Escape') {
        updateLeagueHeader();
      }
    });
  });
}

function init(preset = 'custom') {
  // Los equipos se configurarán desde el editor de equipos
  if (!loadState()) {
    fixtures = [];
  }
  const homeSel = document.getElementById('addHome');
  const awaySel = document.getElementById('addAway');
  [homeSel, awaySel].forEach(sel => { sel.innerHTML = ''; teamNames.forEach(n => { const o=document.createElement('option'); o.value=n; o.textContent=n; sel.appendChild(o); }); });
  renderMatches();
  updateStandings();
  updateLeagueHeader();
  
  // Make league header editable
  const titleEl = document.querySelector('.league-title');
  const subtitleEl = document.querySelector('.league-subtitle');
  if (titleEl) makeEditable(titleEl, (value) => { leagueName = value; });
  if (subtitleEl) makeEditable(subtitleEl, (value) => { leagueSubtitle = value; });
  
  // aplicar UI de filtros restaurados
  const fechaFilter = document.getElementById('fechaFilter');
  if (fechaFilter) {
    fechaFilter.value = selectedFecha;
    console.log('Setting fecha filter to:', selectedFecha);
  }
  const chk = document.getElementById('chkFilterTable');
  if (chk) chk.checked = filterTable;
  const standingsFilterEl = document.getElementById('standingsFilter');
  if (standingsFilterEl) {
    standingsFilterEl.value = standingsFilter;
  }
}

// Export helpers
function downloadFile(filename, content, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function toCSVRow(fields) {
  return fields.map(v => {
    const s = String(v ?? '');
    if (/[",\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }).join(',');
}

function exportCSVTabla() {
  const rows = updateStandings() || [];
  const header = ['#','Equipo','PJ','PG','PP','GF','GC','DG','PTS'];
  const lines = [toCSVRow(header)];
  rows.forEach((r, i) => {
    lines.push(toCSVRow([i+1, r.team, r.pj, r.pg, r.pp, r.gf, r.gc, r.dg, r.pts]));
  });
  downloadFile('tabla_posiciones.csv', lines.join('\n'), 'text/csv;charset=utf-8');
}

function exportCSVPartidos() {
  const header = ['Fecha','Local','Visitante','GolesLocal','GolesVisitante','Estado'];
  const lines = [toCSVRow(header)];
  fixtures.forEach(m => {
    const gh = toInt(m.gh);
    const ga = toInt(m.ga);
    const estado = (gh !== null && ga !== null) ? 'Jugado' : 'Pendiente';
    lines.push(toCSVRow([m.fecha ?? '', m.home, m.away, gh ?? '', ga ?? '', estado]));
  });
  downloadFile('partidos.csv', lines.join('\n'), 'text/csv;charset=utf-8');
}

function exportHTMLAutonomo() {
  const escapeScriptClose = (s) => String(s).replace(/<\/script>/gi, '<\\/script>');
  const state = {
    teamNames,
    fixtures: fixtures.map(f => ({ id: f.id, home: f.home, away: f.away, gh: f.gh, ga: f.ga }))
  };
  const styles = Array.from(document.querySelectorAll('head style'))
    .map(s => s.outerHTML)
    .join('');
  const mainJs = escapeScriptClose(document.querySelector('script').textContent);
  const bootstrap = escapeScriptClose((function(){
    const saved = JSON.parse(document.getElementById('__STATE__').textContent);
    window.addEventListener('load', () => {
      const s = document.createElement('script'); s.type='text/javascript';
      s.textContent = document.querySelector('script[data-main]')?.textContent || '';
      document.body.appendChild(s);
          if (window.init) {
            window.teamNames = saved.teamNames.slice();
            window.fixtures = saved.fixtures.map(f=>({ ...f }));
            window.renderMatches && window.renderMatches();
            window.updateStandings && window.updateStandings();
          }
    });
  }).toString());

  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Campeonato (Exportado)</title>` +
    styles +
    '<style>body{font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,Ubuntu,Cantarell,Noto Sans,Arial}</style>' +
    `</head><body>` +
    document.querySelector('.container').outerHTML +
    `<script>(${bootstrap})()</scr` + `ipt>` +
    `<script id="__STATE__" type="application/json">${escapeScriptClose(JSON.stringify(state))}</scr` + `ipt>` +
    `<script data-main>${mainJs}</scr` + `ipt>` +
    `</body></html>`;
  downloadFile('campeonato_exportado.html', html, 'text/html;charset=utf-8');
}

function exportImageTabla() {
  const tablaCard = document.querySelector('.card:last-child');
  if (!tablaCard) return;
  
  html2canvas(tablaCard, {
    backgroundColor: '#0f172a',
    scale: 2,
    useCORS: true
  }).then(canvas => {
    const link = document.createElement('a');
    link.download = 'tabla_posiciones.png';
    link.href = canvas.toDataURL();
    link.click();
  }).catch(err => {
    alert('Error al generar imagen: ' + err.message);
  });
}

function exportImagePartidos() {
  const partidosCard = document.querySelector('.card:first-child');
  if (!partidosCard) return;
  
  html2canvas(partidosCard, {
    backgroundColor: '#0f172a',
    scale: 2,
    useCORS: true
  }).then(canvas => {
    const link = document.createElement('a');
    link.download = 'partidos_disputados.png';
    link.href = canvas.toDataURL();
    link.click();
  }).catch(err => {
    alert('Error al generar imagen: ' + err.message);
  });
}

// Controles
document.addEventListener('DOMContentLoaded', function() {
  document.getElementById('presetSelect').addEventListener('change', (e) => {
    init(e.target.value);
  });
  document.getElementById('fechaFilter').addEventListener('change', (e) => {
    selectedFecha = e.target.value;
    // Sincronizar con el creador de partidos
    if (selectedFecha !== 'todas') {
      document.getElementById('addFecha').value = selectedFecha;
    }
    renderMatches();
    updateStandings();
    saveState();
  });
  document.getElementById('chkFilterTable').addEventListener('change', (e) => {
    filterTable = e.target.checked;
    updateStandings();
    saveState();
  });
  document.getElementById('standingsFilter').addEventListener('change', (e) => {
    standingsFilter = e.target.value;
    updateStandings();
    saveState();
  });
  document.getElementById('shuffleBtn').addEventListener('click', () => {
    shuffleInPlace(fixtures);
    renderMatches();
  });
  document.getElementById('resetBtn').addEventListener('click', () => {
    fixtures.forEach(f => { f.gh = ''; f.ga = ''; });
    renderMatches();
    updateStandings();
    saveState();
  });
  document.getElementById('clearMatchesBtn').addEventListener('click', () => {
    if (!confirm('¿Eliminar todos los partidos? Esta acción no se puede deshacer.')) return;
    fixtures = [];
    renderMatches();
    updateStandings();
    saveState();
  });
  document.getElementById('exportCsvTablaBtn').addEventListener('click', exportCSVTabla);
  document.getElementById('exportCsvPartidosBtn').addEventListener('click', exportCSVPartidos);
  document.getElementById('exportHtmlBtn').addEventListener('click', exportHTMLAutonomo);
  document.getElementById('exportImgTablaBtn').addEventListener('click', exportImageTabla);
  document.getElementById('exportImgPartidosBtn').addEventListener('click', exportImagePartidos);
  document.getElementById('updateHeaderBtn').addEventListener('click', forceUpdateHeader);
  document.getElementById('applyTeamsBtn').addEventListener('click', (e) => { e.preventDefault(); applyTeamsFromEditor(); });
  document.getElementById('fillDemoBtn').addEventListener('click', (e) => {
    e.preventDefault();
    // Ejemplo de equipos para llenar automáticamente
    teamNames = [
      "Equipo 1", "Equipo 2", "Equipo 3", "Equipo 4", "Equipo 5",
      "Equipo 6", "Equipo 7", "Equipo 8", "Equipo 9"
    ];
    renderTeamEditor();
    saveState();
  });
  document.getElementById('addMatchBtn').addEventListener('click', (e) => {
    e.preventDefault();
    const fecha = Number(document.getElementById('addFecha').value);
    const home = document.getElementById('addHome').value;
    const away = document.getElementById('addAway').value;
    const hora = document.getElementById('addHora').value;
    if (!home || !away || home === away) { alert('Seleccione equipos distintos.'); return; }
    fixtures.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2,6)}`, home, away, gh: '', ga: '', fecha, hora });
    renderMatches();
    updateStandings();
    saveState();
    // limpiar creador (mantener fecha)
    document.getElementById('addHome').value = '';
    document.getElementById('addAway').value = '';
    document.getElementById('addHora').value = '19:00';
  });

  // Lanzar
  init();
  renderTeamEditor();
  const hs = document.getElementById('addHome'); const asel = document.getElementById('addAway');
  [hs, asel].forEach(sel => { sel.innerHTML=''; teamNames.forEach(n => { const o=document.createElement('option'); o.value=n; o.textContent=n; sel.appendChild(o); }); });
});
