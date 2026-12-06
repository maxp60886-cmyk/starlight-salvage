// Starlight Salvage — an original space exploration game.
// One file, no libraries, no network. Canvas 2D + WebAudio bleeps.
// Controls: WASD/arrows thrust, click a planet to set an autopilot
// waypoint, Space to scan/collect when close, P pause, R restart.
// Goal: visit all 5 survey sites, collect 100 salvage, dock home.
// Screenshot states (real renders of this code, for the dossier):
//   ?state=start  title screen   ?state=play  mid-mission   ?state=win  mission complete

(function () {
  "use strict";
  var cv = document.getElementById("game");
  var ctx = cv.getContext("2d");
  var W = cv.width, H = cv.height;

  var PLANETS = [
    { name: "Ember",   x: 150, y: 130, r: 34, color: "#e2725b", salvage: 25, found: "Ember's rust-red dunes hide a crashed freighter: +25 salvage." },
    { name: "Tidepool",x: 800, y: 110, r: 28, color: "#4db6d6", salvage: 20, found: "Tidepool's shallow seas hold a sunken probe: +20 salvage." },
    { name: "Marrow",  x: 820, y: 470, r: 40, color: "#9b7ede", salvage: 30, found: "Marrow's crystal caves glitter with ore: +30 salvage." },
    { name: "Cinder",  x: 180, y: 480, r: 26, color: "#d6a24d", salvage: 15, found: "Cinder's ash fields conceal an old relay dish: +15 salvage." },
    { name: "Halo",    x: 480, y: 300, r: 22, color: "#7ed6a5", salvage: 10, found: "Halo's ring station yields spare parts: +10 salvage." }
  ];
  var HOME = { x: 480, y: 90, r: 18 };
  var ASTEROIDS = [
    { x: 320, y: 220, r: 16, vx: 0.25, vy: 0.12 }, { x: 640, y: 360, r: 20, vx: -0.2, vy: 0.18 },
    { x: 300, y: 400, r: 13, vx: 0.15, vy: -0.22 }, { x: 680, y: 200, r: 15, vx: -0.28, vy: -0.1 },
    { x: 480, y: 520, r: 18, vx: 0.2, vy: 0.08 }
  ];
  var STARS = [];
  for (var i = 0; i < 160; i++) STARS.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + 0.4, tw: Math.random() * 6.28 });

  function freshState() {
    return {
      mode: "title", // title | play | win | lost
      ship: { x: HOME.x, y: HOME.y + 60, vx: 0, vy: 0, angle: -Math.PI / 2 },
      salvage: 0, fuel: 100, hull: 100, sites: 0, timeLeft: 180,
      waypoint: null, log: [], visited: {}, particles: [], flash: 0,
      thrusting: false
    };
  }
  var S = freshState();

  var keys = {};
  var audio = null;
  function beep(freq, dur) {
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      var o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = freq; o.type = "sine";
      g.gain.setValueAtTime(0.08, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
      o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
    } catch (e) { /* audio is a garnish, never a blocker */ }
  }

  function log(msg) {
    S.log.unshift(msg);
    if (S.log.length > 30) S.log.pop();
    var el = document.getElementById("log");
    el.innerHTML = S.log.map(function (m) { return "<div>" + m + "</div>"; }).join("");
  }
  function hud() {
    document.getElementById("h-salvage").textContent = S.salvage;
    document.getElementById("h-fuel").textContent = Math.max(0, Math.round(S.fuel));
    document.getElementById("h-hull").textContent = Math.max(0, Math.round(S.hull));
    document.getElementById("h-sites").textContent = S.sites;
    var t = Math.max(0, Math.ceil(S.timeLeft));
    document.getElementById("h-time").textContent = Math.floor(t / 60) + ":" + ("0" + (t % 60)).slice(-2);
  }

  function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }

  function scan() {
    if (S.mode !== "play") return;
    for (var i = 0; i < PLANETS.length; i++) {
      var p = PLANETS[i];
      if (!S.visited[p.name] && dist(S.ship, p) < p.r + 46) {
        S.visited[p.name] = true; S.sites++;
        S.salvage = Math.min(100, S.salvage + p.salvage);
        log("📍 " + p.found);
        beep(660, 0.25); S.flash = 12;
        if (S.sites === 5) log("🌟 All five sites surveyed! Bring 100 salvage home to finish.");
        if (S.salvage >= 100 && S.sites === 5) {
          log("🏠 Return to Home Station and press Space to dock.");
        }
        return;
      }
    }
    if (dist(S.ship, HOME) < HOME.r + 40) {
      S.fuel = 100; log("⛽ Docked at Home Station — fuel refilled to 100%.");
      beep(520, 0.2);
      if (S.salvage >= 100 && S.sites === 5) { S.mode = "win"; log("🎉 MISSION COMPLETE — 100 salvage delivered. The Kestrel flies again!"); beep(880, 0.5); }
      return;
    }
    log("🔍 Scan found nothing here — fly closer to a planet or the station.");
  }

  function step(dt) {
    if (S.mode !== "play") return;
    S.timeLeft -= dt;
    if (S.timeLeft <= 0) { S.mode = "lost"; log("⏱ Time up — the drift window closed. Press R to fly again."); return; }
    var sh = S.ship, thrust = 0.12;
    S.thrusting = false;
    // Autopilot waypoint (mouse click) — steer toward it.
    if (S.waypoint) {
      var dx = S.waypoint.x - sh.x, dy = S.waypoint.y - sh.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 24) { S.waypoint = null; }
      else {
        var want = Math.atan2(dy, dx), diff = want - sh.angle;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        sh.angle += Math.max(-0.06, Math.min(0.06, diff));
        sh.vx += Math.cos(sh.angle) * thrust * 0.7; sh.vy += Math.sin(sh.angle) * thrust * 0.7;
        S.thrusting = true;
      }
    }
    if (keys.ArrowUp || keys.w) { sh.vx += Math.cos(sh.angle) * thrust; sh.vy += Math.sin(sh.angle) * thrust; S.thrusting = true; }
    if (keys.ArrowLeft || keys.a) sh.angle -= 0.07;
    if (keys.ArrowRight || keys.d) sh.angle += 0.07;
    if (keys.ArrowDown || keys.s) { sh.vx *= 0.96; sh.vy *= 0.96; }
    sh.vx *= 0.992; sh.vy *= 0.992;
    sh.x += sh.vx; sh.y += sh.vy;
    if (sh.x < 12) { sh.x = 12; sh.vx = Math.abs(sh.vx) * 0.5; }
    if (sh.x > W - 12) { sh.x = W - 12; sh.vx = -Math.abs(sh.vx) * 0.5; }
    if (sh.y < 12) { sh.y = 12; sh.vy = Math.abs(sh.vy) * 0.5; }
    if (sh.y > H - 12) { sh.y = H - 12; sh.vy = -Math.abs(sh.vy) * 0.5; }
    if (S.thrusting) {
      S.fuel = Math.max(0, S.fuel - dt * 0.9);
      S.particles.push({ x: sh.x - Math.cos(sh.angle) * 14, y: sh.y - Math.sin(sh.angle) * 14, life: 14 });
      if (S.fuel <= 0) { S.mode = "lost"; log("⛽ Out of fuel, drifting… Press R to fly again."); return; }
    }
    for (var i = 0; i < ASTEROIDS.length; i++) {
      var a = ASTEROIDS[i];
      a.x += a.vx; a.y += a.vy;
      if (a.x < 0 || a.x > W) a.vx *= -1;
      if (a.y < 0 || a.y > H) a.vy *= -1;
      if (dist(sh, a) < a.r + 10) {
        S.hull -= 12; sh.vx = -sh.vx * 0.6; sh.vy = -sh.vy * 0.6;
        sh.x += sh.vx * 4; sh.y += sh.vy * 4;
        log("💥 Asteroid strike! Hull −12%.");
        beep(180, 0.3); S.flash = 10;
        if (S.hull <= 0) { S.mode = "lost"; log("🛡 Hull breached — the Kestrel is towed home. Press R to fly again."); return; }
      }
    }
    for (var j = S.particles.length - 1; j >= 0; j--) { if (--S.particles[j].life <= 0) S.particles.splice(j, 1); }
    if (S.flash > 0) S.flash--;
    hud();
  }

  function draw() {
    ctx.fillStyle = "#070b1d"; ctx.fillRect(0, 0, W, H);
    var t = Date.now() / 1000;
    for (var i = 0; i < STARS.length; i++) {
      var s = STARS[i];
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t + s.tw));
      ctx.fillStyle = "#cfe0ff"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Home station
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(HOME.x, HOME.y, HOME.r, 0, 6.29); ctx.stroke();
    ctx.fillStyle = "#ffd166"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("HOME STATION", HOME.x, HOME.y - HOME.r - 8);
    ctx.fillStyle = "#8a7a3a"; ctx.fillRect(HOME.x - 4, HOME.y - 4, 8, 8);
    // Planets
    for (var p = 0; p < PLANETS.length; p++) {
      var pl = PLANETS[p];
      ctx.fillStyle = pl.color; ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r, 0, 6.29); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.beginPath(); ctx.arc(pl.x - pl.r * 0.3, pl.y - pl.r * 0.3, pl.r * 0.55, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "bold 13px sans-serif";
      ctx.fillText(pl.name, pl.x, pl.y + pl.r + 16);
      if (S.visited[pl.name]) { ctx.fillStyle = "#7ed6a5"; ctx.fillText("✓ surveyed", pl.x, pl.y + pl.r + 32); }
      else { ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r + 46, 0, 6.29); ctx.stroke(); }
    }
    // Asteroids
    ctx.fillStyle = "#8d8fa3";
    for (var a = 0; a < ASTEROIDS.length; a++) {
      ctx.beginPath(); ctx.arc(ASTEROIDS[a].x, ASTEROIDS[a].y, ASTEROIDS[a].r, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#6d6f83"; ctx.beginPath(); ctx.arc(ASTEROIDS[a].x - 5, ASTEROIDS[a].y - 4, 4, 0, 6.29); ctx.fill(); ctx.fillStyle = "#8d8fa3";
    }
    // Waypoint
    if (S.waypoint) {
      ctx.strokeStyle = "#ffd166"; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(S.waypoint.x, S.waypoint.y, 10, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
    }
    // Thrust particles
    for (var q = 0; q < S.particles.length; q++) {
      ctx.globalAlpha = S.particles[q].life / 14;
      ctx.fillStyle = "#ffb347"; ctx.beginPath(); ctx.arc(S.particles[q].x, S.particles[q].y, 3, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Ship
    var sh = S.ship;
    ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(sh.angle);
    ctx.fillStyle = "#e8eefc";
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -9); ctx.lineTo(-5, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#4db6d6"; ctx.beginPath(); ctx.arc(4, 0, 3.5, 0, 6.29); ctx.fill();
    if (S.thrusting) { ctx.fillStyle = "#ff9d00"; ctx.beginPath(); ctx.moveTo(-10, -5); ctx.lineTo(-22, 0); ctx.lineTo(-10, 5); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    // Overlays
    if (S.mode === "title") {
      ctx.fillStyle = "rgba(5,8,22,0.72)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#ffd166"; ctx.font = "bold 40px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("STARLIGHT SALVAGE", W / 2, H / 2 - 40);
      ctx.fillStyle = "#dfe8ff"; ctx.font = "17px sans-serif";
      ctx.fillText("Survey all five planets. Collect 100 salvage. Come home.", W / 2, H / 2);
      ctx.fillStyle = "#9fb3e8"; ctx.font = "15px sans-serif";
      ctx.fillText("Press ENTER or click to launch  •  WASD / arrows to fly  •  Space to scan", W / 2, H / 2 + 36);
    } else if (S.mode === "win") {
      ctx.fillStyle = "rgba(5,8,22,0.72)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#7ed6a5"; ctx.font = "bold 36px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("🎉 MISSION COMPLETE", W / 2, H / 2 - 20);
      ctx.fillStyle = "#dfe8ff"; ctx.font = "17px sans-serif";
      ctx.fillText("100 salvage delivered · all five sites surveyed · the Kestrel flies again.", W / 2, H / 2 + 16);
      ctx.fillText("Press R to fly another run.", W / 2, H / 2 + 48);
    } else if (S.mode === "lost") {
      ctx.fillStyle = "rgba(5,8,22,0.72)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#e2725b"; ctx.font = "bold 36px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("MISSION FAILED", W / 2, H / 2 - 20);
      ctx.fillStyle = "#dfe8ff"; ctx.font = "17px sans-serif";
      ctx.fillText("Press R to fly again.", W / 2, H / 2 + 16);
    }
    if (S.flash > 0) { ctx.fillStyle = "rgba(255,209,102," + (S.flash / 60) + ")"; ctx.fillRect(0, 0, W, H); }
  }

  function start() {
    if (S.mode === "title") { S.mode = "play"; log("🚀 Kestrel launched from Home Station. Fly to a planet and press Space to scan."); beep(440, 0.2); hud(); }
  }
  document.addEventListener("keydown", function (e) {
    keys[e.key] = true;
    if (e.key === "Enter") start();
    if (e.key === " ") { e.preventDefault(); if (S.mode === "title") start(); else scan(); }
    if (e.key === "p" || e.key === "P") { if (S.mode === "play") { S.mode = "paused"; log("⏸ Paused."); } else if (S.mode === "paused") { S.mode = "play"; log("▶ Resumed."); } }
    if (e.key === "r" || e.key === "R") { S = freshState(); document.getElementById("log").innerHTML = ""; log("🚀 New run — Kestrel ready at Home Station."); hud(); }
  });
  document.addEventListener("keyup", function (e) { keys[e.key] = false; });
  cv.addEventListener("click", function (e) {
    var r = cv.getBoundingClientRect();
    var x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
    if (S.mode === "title") { start(); return; }
    S.waypoint = { x: x, y: y };
    log("🧭 Autopilot waypoint set.");
  });

  // Screenshot states: ?state=play / ?state=win render a real mid-game
  // / finished state of this same code, so the dossier shows the game
  // as it actually looks while playing.
  var params = new URLSearchParams(location.search);
  var shotState = params.get("state");
  if (shotState === "play") {
    S.mode = "play";
    S.ship = { x: 620, y: 260, vx: 0.4, vy: -0.2, angle: 0.6 };
    S.salvage = 38; S.fuel = 72; S.hull = 88; S.sites = 2; S.timeLeft = 112;
    S.visited = { Ember: true, Tidepool: true };
    S.waypoint = { x: 820, y: 470 };
    log("📍 Marrow's crystal caves glitter with ore: +30 salvage.");
    log("📍 Tidepool's shallow seas hold a sunken probe: +20 salvage.");
    log("🧭 Autopilot waypoint set — Marrow.");
    log("🚀 Kestrel launched from Home Station.");
  } else if (shotState === "win") {
    S.mode = "win";
    S.ship = { x: HOME.x, y: HOME.y + 60, vx: 0, vy: 0, angle: -Math.PI / 2 };
    S.salvage = 100; S.fuel = 41; S.hull = 76; S.sites = 5; S.timeLeft = 48;
    S.visited = { Ember: true, Tidepool: true, Marrow: true, Cinder: true, Halo: true };
    log("🎉 MISSION COMPLETE — 100 salvage delivered. The Kestrel flies again!");
    log("⛽ Docked at Home Station — fuel refilled to 100%.");
    log("📍 Halo's ring station yields spare parts: +10 salvage.");
  }
  log("🚀 Starlight Salvage loaded — press Enter or click to launch.");
  hud();

  var last = Date.now();
  (function loop() {
    var now = Date.now(), dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (S.mode === "play") step(dt);
    draw();
    requestAnimationFrame(loop);
  })();
})();
