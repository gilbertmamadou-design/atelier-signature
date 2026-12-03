/* COPIE GÉNÉRÉE par pc/build-pc.py depuis applis/www-majordome/mj-station-pc.js : ne pas modifier ici. */
/* =====================================================================
   Station sur PC (programme Suite MAG.exe) : la même page que sur la tablette, pour voir et commander
   les lumières Philips Hue et les volets Somfy TaHoma depuis l'ordinateur.
   Sur Android, la partie Java de Majordome fait le travail (stationCall / stationData) ; ici, ce fichier
   fait la même chose avec les accès du programme PC aux boîtiers de la maison (window.MAGEXE.maison :
   hueReq / somfyReq, réponses par window.majordomeEvent). Chargé AVANT mj-station.js.
   Pas de programmes à heure fixe, ni de réglage de l'écran, ni d'agenda, ni de prises Wi-Fi sur PC.
   ===================================================================== */
(function () {
  'use strict';
  var M = window.MAGEXE && window.MAGEXE.maison;
  if (!M || (window.MAGMajordome && window.MAGMajordome.stationCall)) return;

  var D = { hue: null, somfy: null }, pend = {}, seq = 0, stH = null;
  function infoHue() { try { return JSON.parse(M.hueInfo()) || {}; } catch (e) { return {}; } }
  function infoSomfy() { try { return JSON.parse(M.somfyInfo()) || {}; } catch (e) { return {}; } }

  // réponses du programme : celles de la Station sont gardées ici, le reste va à la page (jumelage, recherche…)
  function disp(type, json) {
    var o = {}; try { o = JSON.parse(json) || {}; } catch (e) { }
    if (o.op === 'res' && o.id && pend[o.id]) { var f = pend[o.id]; delete pend[o.id]; f(o); return; }
    if (stH) try { stH(type, json); } catch (e) { }
  }
  try { Object.defineProperty(window, 'majordomeEvent', { configurable: true, get: function () { return disp; }, set: function (f) { stH = f; } }); } catch (e) { }

  function req(kind, method, path, body) {
    return new Promise(function (ok) {
      var id = 'st' + (++seq) + '-' + Date.now().toString(36);
      pend[id] = ok;
      setTimeout(function () { if (pend[id]) { delete pend[id]; ok({ err: 'unreachable' }); } }, 20000);
      try { (kind === 'hue' ? M.hueReq : M.somfyReq)(id, method, path, body == null ? null : typeof body === 'string' ? body : JSON.stringify(body)); }
      catch (e) { delete pend[id]; ok({ err: 'unreachable' }); }
    });
  }
  function E(code) { var e = new Error(code); e.code = code; return e; }
  function J(r) {
    if (!r || r.err) throw E(r && r.err || 'unreachable');
    if (r.code === 401 || r.code === 403) throw E('unauthorized');
    if (r.code >= 400) throw E('http');
    try { return JSON.parse(r.body); } catch (e) { throw E('http'); }
  }
  function hue(method, path, body) { return req('hue', method, path, body).then(J); }
  function nm(x, d) { return (x && x.metadata && x.metadata.name) || d; }

  /* ---------------- lumières : même résumé que hueRooms (Java) ---------------- */
  function roomsV2() {
    return Promise.all([
      hue('GET', '/clip/v2/resource/grouped_light'),
      hue('GET', '/clip/v2/resource/scene').catch(function () { return { data: [] }; }),
      hue('GET', '/clip/v2/resource/light').catch(function () { return { data: [] }; }),
      hue('GET', '/clip/v2/resource/room')
    ]).then(function (a) {
      var on = {}, bri = {}, sc = {}, lamps = {}, rooms = [];
      (a[0].data || []).forEach(function (x) { on[x.id] = !!(x.on && x.on.on); if (x.dimming) bri[x.id] = Math.round(x.dimming.brightness || 0); });
      (a[1].data || []).forEach(function (x) { var g = x.group && x.group.rid; if (!g) return; var l = sc[g] = sc[g] || []; if (l.length < 8) l.push({ id: x.id, name: nm(x, 'Scène') }); });
      (a[2].data || []).forEach(function (x) {
        var ow = x.owner && x.owner.rid; if (!ow) return;
        var lo = { id: x.id, name: nm(x, 'Lampe'), on: !!(x.on && x.on.on), col: !!x.color, ct: !!x.color_temperature };
        if (x.dimming) lo.bri = Math.round(x.dimming.brightness || 0);
        (lamps[ow] = lamps[ow] || []).push(lo);
      });
      (a[3].data || []).forEach(function (x) {
        if (rooms.length >= 12) return;
        var gl = null; (x.services || []).forEach(function (s) { if (s.rtype === 'grouped_light') gl = s.rid; });
        if (!gl) return;
        var ro = { id: gl, name: nm(x, 'Pièce'), on: !!on[gl] }, ll = [], col = false, ct = false;
        if (bri[gl] != null) ro.bri = bri[gl];
        if (sc[x.id]) ro.scenes = sc[x.id];
        (x.children || []).forEach(function (c) { (lamps[c.rid] || []).forEach(function (lo) { if (ll.length < 16) { ll.push(lo); col = col || lo.col; ct = ct || lo.ct; } }); });
        ro.lamps = ll; ro.col = col; ro.ct = ct;
        rooms.push(ro);
      });
      return rooms;
    });
  }
  function roomsV1() {
    return Promise.all([
      hue('GET', 'v1:/groups'),
      hue('GET', 'v1:/lights').catch(function () { return {}; }),
      hue('GET', 'v1:/scenes').catch(function () { return {}; })
    ]).then(function (a) {
      var G = a[0] || {}, L = a[1] || {}, S = a[2] || {}, sc = {}, rooms = [];
      Object.keys(S).forEach(function (k) { var x = S[k]; if (!x || x.type !== 'GroupScene') return; var l = sc[x.group] = sc[x.group] || []; if (l.length < 8) l.push({ id: k, name: x.name }); });
      Object.keys(G).forEach(function (id) {
        var x = G[id]; if (!x || x.type !== 'Room' || rooms.length >= 12) return;
        var ro = { id: id, name: x.name, on: !!(x.state && x.state.any_on) }, ll = [], col = false, ct = false;
        if (x.action && x.action.bri != null) ro.bri = Math.round(x.action.bri / 2.54);
        if (sc[id]) ro.scenes = sc[id];
        (x.lights || []).forEach(function (lid) {
          var y = L[lid]; if (!y || ll.length >= 16) return; var st = y.state || {}, cc = st.xy != null, tt = st.ct != null;
          col = col || cc; ct = ct || tt;
          var lo = { id: lid, name: y.name, on: !!st.on, col: cc, ct: tt }; if (st.bri != null) lo.bri = Math.round(st.bri / 2.54); ll.push(lo);
        });
        ro.lamps = ll; ro.col = col; ro.ct = ct;
        rooms.push(ro);
      });
      return rooms;
    });
  }
  function hueRefresh() {
    var i = infoHue(); if (!i.paired) { D.hue = null; return Promise.resolve(); }
    return (i.api === 'v2' ? roomsV2() : roomsV1()).then(function (rooms) {
      D.hue = { paired: true, at: Date.now(), rooms: rooms, temps: [] };
    }).catch(function (e) {
      D.hue = { paired: true, at: Date.now(), rooms: D.hue && D.hue.rooms || [], temps: [], err: e.code || 'unreachable' };
    });
  }
  function roomOf(id) { return (D.hue && D.hue.rooms || []).filter(function (r) { return r.id === id; })[0]; }
  function hueDo(m, arg) {
    var v2 = infoHue().api === 'v2', p, body, id, v, k;
    if (m === 'hue_room') { var r = roomOf(arg), was = !!(r && r.on); p = v2 ? '/clip/v2/resource/grouped_light/' + arg : 'v1:/groups/' + arg + '/action'; body = v2 ? { on: { on: !was } } : { on: !was }; }
    else if (m === 'hue_off') { p = v2 ? '/clip/v2/resource/grouped_light/' + arg : 'v1:/groups/' + arg + '/action'; body = v2 ? { on: { on: false } } : { on: false }; }
    else if (m === 'hue_all_off') {
      if (!v2) { p = 'v1:/groups/0/action'; body = { on: false }; }
      else return hue('GET', '/clip/v2/resource/grouped_light').then(function (g) {
        var home = null; (g.data || []).forEach(function (x) { if (x.owner && x.owner.rtype === 'bridge_home') home = x.id; });
        if (home) return hue('PUT', '/clip/v2/resource/grouped_light/' + home, { on: { on: false } });
        return Promise.all((D.hue && D.hue.rooms || []).map(function (r) { return hue('PUT', '/clip/v2/resource/grouped_light/' + r.id, { on: { on: false } }); }));
      });
    }
    else if (m === 'hue_bri') { k = arg.split(':'); v = Math.max(1, Math.min(100, parseInt(k[1], 10) || 50)); p = v2 ? '/clip/v2/resource/grouped_light/' + k[0] : 'v1:/groups/' + k[0] + '/action'; body = v2 ? { on: { on: true }, dimming: { brightness: v } } : { on: true, bri: Math.max(1, Math.round(v * 2.54)) }; }
    else if (m === 'hue_scene') { k = arg.split(':'); p = v2 ? '/clip/v2/resource/scene/' + k[0] : 'v1:/groups/' + k[1] + '/action'; body = v2 ? { recall: { action: 'active' } } : { scene: k[0] }; }
    else {
      id = arg.slice(0, arg.indexOf(':')); v = arg.slice(arg.indexOf(':') + 1);
      if (m === 'hue_lamp') { var b = v === 'on'; p = v2 ? '/clip/v2/resource/light/' + id : 'v1:/lights/' + id + '/state'; body = v2 ? { on: { on: b } } : { on: b }; }
      else if (m === 'hue_lbri') { var pc = Math.max(1, Math.min(100, parseInt(v, 10) || 50)); p = v2 ? '/clip/v2/resource/light/' + id : 'v1:/lights/' + id + '/state'; body = v2 ? { on: { on: true }, dimming: { brightness: pc } } : { on: true, bri: Math.max(1, Math.round(pc * 2.54)) }; }
      else if (m === 'hue_ct') { var mk = Math.max(153, Math.min(500, parseInt(v, 10) || 300)); p = v2 ? '/clip/v2/resource/grouped_light/' + id : 'v1:/groups/' + id + '/action'; body = v2 ? { on: { on: true }, color_temperature: { mirek: mk } } : { on: true, ct: mk }; }
      else if (m === 'hue_xy') { var xy = v.split(','), x = Math.max(0, Math.min(1, +xy[0] || 0.33)), y = Math.max(0, Math.min(1, +xy[1] || 0.33)); p = v2 ? '/clip/v2/resource/grouped_light/' + id : 'v1:/groups/' + id + '/action'; body = v2 ? { on: { on: true }, color: { xy: { x: x, y: y } } } : { on: true, xy: [x, y] }; }
      else return Promise.resolve();
    }
    return hue('PUT', p, body);
  }

  /* ---------------- volets : même résumé et mêmes commandes que somfyDo (Java) ---------------- */
  var MOVERS = /^(RollerShutter|ExteriorScreen|Screen|Awning|Pergola|Shutter|Blind|ExteriorVenetianBlind|VenetianBlind|Curtain|Window|SwingingShutter)$/;
  function stateOf(d, n) { var v; (d.states || []).forEach(function (x) { if (x && x.name === n) v = x.value; }); return v; }
  function sansAccent(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function somfyRefresh() {
    if (!infoSomfy().set) { D.somfy = { set: false }; return Promise.resolve(); }
    return req('somfy', 'GET', '/setup/devices').then(J).then(function (l) {
      var devs = [];
      (Array.isArray(l) ? l : []).forEach(function (d) {
        if (!d || !d.definition || devs.length >= 20) return;
        var ui = d.definition.uiClass || '', cm = {};
        (d.definition.commands || []).forEach(function (c) { var n = c && c.commandName; if (/^(open|close|stop|my|up|down|deploy|undeploy|setClosure|setDeployment)$/.test(n)) cm[n] = true; });
        if (!(MOVERS.test(ui) || (cm.open && cm.close))) return;
        var u = d.deviceURL || ''; if (!/^[a-z0-9]+:\/\/[A-Za-z0-9_\-./#:]{1,180}$/.test(u)) return;
        var name = d.label || 'Volet', banne = /^(Awning|Pergola)$/.test(ui), n2 = sansAccent(name);
        var clo = stateOf(d, 'core:ClosureState'), dep = stateOf(d, 'core:DeploymentState'), oc = stateOf(d, 'core:OpenClosedState'), open = null;
        if (banne && typeof dep === 'number') open = dep; else if (typeof clo === 'number') open = 100 - clo;
        var kind = banne || /\b(banne|terrasse|pergola|toile)\b/.test(n2) ? 'banne' : ((/\b(volet|persienne)/.test(n2) || /^(RollerShutter|Shutter|SwingingShutter)$/.test(ui)) && n2.indexOf('store') < 0 ? 'volet' : 'store');
        var o = { u: u, n: name, ui: ui, k: kind, c: cm, ok: d.available !== false };
        if (open != null) o.pos = Math.max(0, Math.min(100, Math.round(open))); else if (typeof oc === 'string') o.oc = oc;
        devs.push(o);
      });
      D.somfy = { set: true, at: Date.now(), devs: devs, plugs: [] };
    }).catch(function (e) {
      D.somfy = { set: true, at: D.somfy && D.somfy.at || 0, devs: D.somfy && D.somfy.devs || [], plugs: [], err: e.code || 'unreachable', errAt: Date.now() };
    });
  }
  function somfyCmd(arg) {
    var a = {}; try { a = JSON.parse(arg) || {}; } catch (e) { return Promise.resolve(); }
    var act = a.a, pos = Math.max(0, Math.min(100, a.p == null ? 50 : +a.p)), all = a.u === 'all', want = Array.isArray(a.u) ? a.u : [], acts = [];
    (D.somfy && D.somfy.devs || []).forEach(function (d) {
      if (!all && want.indexOf(d.u) < 0) return;
      if (all && d.k !== 'volet') return;   // « tout ouvrir / fermer » : les volets, pas les stores bannes
      var cm = d.c || {}, banne = /^(Awning|Pergola)$/.test(d.ui || ''), cmd = null;
      if (act === 'open') cmd = banne && cm.deploy ? { name: 'deploy' } : cm.open ? { name: 'open' } : cm.up ? { name: 'up' } : null;
      else if (act === 'close') cmd = banne && cm.undeploy ? { name: 'undeploy' } : cm.close ? { name: 'close' } : cm.down ? { name: 'down' } : null;
      else if (act === 'stop') cmd = cm.stop ? { name: 'stop' } : cm.my ? { name: 'my' } : null;
      else if (act === 'my') cmd = cm.my ? { name: 'my' } : null;
      else if (act === 'pos') cmd = banne && cm.setDeployment ? { name: 'setDeployment', parameters: [pos] } : cm.setClosure ? { name: 'setClosure', parameters: [100 - pos] } : null;
      if (cmd) acts.push({ deviceURL: d.u, commands: [cmd] });
    });
    if (!acts.length) return Promise.resolve();
    return req('somfy', 'POST', '/exec/apply', { label: 'Station PC', actions: acts }).then(J)
      .then(function () { return new Promise(function (ok) { setTimeout(ok, 2500); }); });
  }

  /* ---------------- ce que mj-station.js attend ---------------- */
  var file = { hue: Promise.resolve(), somfy: Promise.resolve() };   // une commande à la fois par boîtier, dans l'ordre
  function enchaine(k, f) { file[k] = file[k].then(f).catch(function () { }); return file[k]; }
  var B = {
    stationData: function () { return JSON.stringify(D); },
    stationCall: function (m, arg) {
      arg = arg == null ? '' : String(arg);
      if (m === 'hue_refresh') { enchaine('hue', hueRefresh); return true; }
      if (/^hue_(room|off|all_off|bri|scene|lamp|lbri|ct|xy)$/.test(m)) {
        if (!infoHue().paired) return false;
        if (m !== 'hue_all_off' && !/^[A-Za-z0-9\-]{1,64}(:[0-9a-zA-Z.,\-]{1,64})?$/.test(arg)) return false;
        enchaine('hue', function () { return hueDo(m, arg).catch(function (e) { if (D.hue) D.hue.err = e.code || 'unreachable'; }).then(hueRefresh); });
        return true;
      }
      if (m === 'somfy_refresh') { enchaine('somfy', somfyRefresh); return true; }
      if (m === 'somfy_cmd') {
        if (!infoSomfy().set || arg.length > 4000) return false;
        enchaine('somfy', function () { return somfyCmd(arg).catch(function (e) { if (D.somfy) D.somfy.err = e.code || 'unreachable'; }).then(somfyRefresh); });
        return true;
      }
      return false;   // prises Wi-Fi, etc. : pas sur PC
    },
    stationEcran: function () { }
  };
  ['hueInfo', 'huePair', 'huePairCancel', 'hueForget', 'hueDiscover', 'somfyInfo', 'somfySet', 'somfyForget', 'somfyDiscover'].forEach(function (k) { if (M[k]) B[k] = M[k]; });
  window.MAGMajordome = B;
  window.MAGStationPC = true;
  // première lecture tout de suite (la page s'affiche pendant ce temps)
  enchaine('hue', hueRefresh); enchaine('somfy', somfyRefresh);
})();
