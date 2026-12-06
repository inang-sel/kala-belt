// KALA BELT — the DOM heads-up display: fuel gauge, crystal and anomaly
// counts, the objective line, the discovery log, the hint bar and the
// title / victory / stranded overlays.

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createUI(doc) {
  const $ = (id) => doc.getElementById(id);
  const ui = {
    fuelFill: $('fuel-fill'),
    fuelText: $('fuel-text'),
    crystalText: $('crystal-count'),
    anomalyText: $('anomaly-count'),
    objectiveText: $('objective'),
    logList: $('log-list'),
    hintText: $('hint'),
    speedText: $('speed-text'),
    coordText: $('coord-text'),
    navText: $('nav-text'),
    titleScreen: $('title-screen'),
    victoryScreen: $('victory-screen'),
    strandedScreen: $('stranded-screen'),
    victoryStats: $('victory-stats'),
    bannerEl: $('banner'),
    status: $('status'),
  };

  let bannerTimer = null;
  ui.banner = function banner(text) {
    ui.bannerEl.textContent = text;
    ui.bannerEl.classList.add('show');
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => ui.bannerEl.classList.remove('show'), 2600);
  };

  ui.setFuel = function setFuel(fuel, maxFuel) {
    const pct = Math.max(0, Math.round((fuel / maxFuel) * 100));
    ui.fuelFill.style.width = `${pct}%`;
    ui.fuelFill.classList.toggle('low', pct <= 20);
    ui.fuelText.textContent = `FUEL ${pct}%`;
  };
  ui.setCrystals = function setCrystals(n, total) {
    ui.crystalText.textContent = `◆ CRYSTALS ${n}/${total}`;
  };
  ui.setAnomalies = function setAnomalies(n, total) {
    ui.anomalyText.textContent = `◈ ANOMALIES ${n}/${total}`;
  };
  ui.setObjective = function setObjective(text) {
    ui.objectiveText.textContent = text;
  };
  ui.setFlight = function setFlight(speed, x, y, nav) {
    ui.speedText.textContent = `SPEED ${Math.round(speed)} u/s`;
    ui.coordText.textContent = `X ${Math.round(x)}  Y ${Math.round(y)}`;
    ui.navText.textContent = nav
      ? `NAV → ${Math.round(Math.hypot(nav.x - x, nav.y - y))} u`
      : 'NAV — click to set a marker';
  };
  ui.log = function log(kind, text, clockSeconds) {
    const li = doc.createElement('li');
    li.className = `log-${kind}`;
    li.textContent = `[${fmtClock(clockSeconds)}] ${text}`;
    ui.logList.prepend(li);
    while (ui.logList.children.length > 7) ui.logList.removeChild(ui.logList.lastChild);
    ui.status.textContent = text;
  };
  ui.setHint = function setHint(text) {
    ui.hintText.textContent = text;
  };
  ui.show = function show(which) {
    ui.titleScreen.classList.toggle('hidden', which !== 'title');
    ui.victoryScreen.classList.toggle('hidden', which !== 'victory');
    ui.strandedScreen.classList.toggle('hidden', which !== 'stranded');
  };
  ui.setVictoryStats = function setVictoryStats(stats) {
    ui.victoryStats.innerHTML = '';
    for (const [label, value] of stats) {
      const row = doc.createElement('div');
      row.className = 'stat-row';
      const a = doc.createElement('span');
      a.textContent = label;
      const b = doc.createElement('span');
      b.textContent = value;
      row.append(a, b);
      ui.victoryStats.append(row);
    }
  };
  return ui;
}
