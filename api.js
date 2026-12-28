/* api.js – KKYKC-app (E, 30/11/2026: KKYKC.sub = home + subpagina's; D, 30/11/2026: link 'Mijn groepen' voor trainers + vergeetToestel; C0, 30/11/2026: vaste navigatiebalk + niet afdrukken; B0, 18/11/2026; B4 19/11: service worker + melding nieuwe versie; B3c 19/11: navigatiebalk, rollen, voorladen in één aanroep, tijden in de console). Aanmelden met Google (enkel naam/e-mail, geen Drive) + aanroepen naar de API.
   Aanmeldbewijs en rol(len) in sessionStorage (weg bij sluiten van het tabblad of bij afmelden).
   B9 (24/11/2026): keuze "Aangemeld blijven" onder de Google-knop → de API geeft een eigen sessiebewijs (30 dagen, schuift op bij gebruik, max. 180 dagen)
   dat ook in localStorage staat ('kkykc_sessie'), zodat de app na het sluiten aangemeld blijft. Afmelden wist het; 'Afmelden op al mijn toestellen' maakt
   alle bewijzen van het account ongeldig. Zonder vinkje: zoals vroeger (enkel dit tabblad).
   B3i (20/11/2026): wat de pagina toelaat (KKYKC.toestel) ook op het toestel (IndexedDB 'kkykc-toestel', per account, gewist bij Afmelden): meteen tonen,
   op de achtergrond controleren met de versie v (server antwoordt {zelfde} zonder gegevens), tot dan geen wijzigingen. Leesaanroepen: 2× opnieuw bij drukte. */
(function () {
  'use strict';
  var CFG = { clientId: '268969308679-66i1siv7po4t2cr0fni8eghbkf7piu6n.apps.googleusercontent.com', apiUrl: 'https://script.google.com/macros/s/AKfycbwCbEbEokU-xwv29crnbaAPL4foqplCrh7N86nHSSL-GC4uH6W9MxTo1sjv5IQluO2NaQ/exec' };
  var SLEUTEL = 'kkykc_token', ROL = 'kkykc_rollen', token = null, bijAanmelden = [], VOOR = {};
  function exp(t) { try { var p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(atob(p + '==='.slice((p.length + 3) % 4))).exp * 1000; } catch (e) { return 0; } }
  function geldig(t) { return !!t && exp(t) > Date.now() + 60000; }
  var SESSIE = 'kkykc_sessie', BLIJF = 'kkykc-blijf';
  function isSessie(t) { return !!t && t.indexOf('kkykc1.') === 0; }
  function blijfMag() { try { return localStorage.getItem(BLIJF) === 'ja'; } catch (e) { return false; } }
  try { var s = sessionStorage.getItem(SLEUTEL); if (geldig(s)) token = s; else sessionStorage.removeItem(SLEUTEL); } catch (e) {}
  if (!token) { try { var s2 = localStorage.getItem(SESSIE); if (geldig(s2)) { token = s2; sessionStorage.setItem(SLEUTEL, s2); } else localStorage.removeItem(SESSIE); } catch (e) {} }   /* B9 */
  function zetSessie(t) {   /* B9: sessiebewijs van de server (nieuw of vernieuwd) – zelfde account, dus geen gegevens wissen */
    if (!isSessie(t) || !geldig(t)) return;
    var rol = null; try { var c = JSON.parse(sessionStorage.getItem(ROL) || 'null'); if (c && token && c.t === token.slice(-24)) rol = c.r; } catch (e) {}
    token = t; clearTimeout(vernieuwT);
    try { sessionStorage.setItem(SLEUTEL, t); localStorage.setItem(SESSIE, t); if (rol) sessionStorage.setItem(ROL, JSON.stringify({ t: t.slice(-24), r: rol })); } catch (e) {}
  }

  function zetToken(t) { token = t; geheugenWis(); try { sessionStorage.setItem(SLEUTEL, t); } catch (e) {} planVernieuwen();
    var a = acct(); if (a) tWis(function (k) { return k.indexOf(a + '|') !== 0; });   /* B3i: gegevens van een ander account weg */
    bijAanmelden.forEach(function (f) { f(); }); }
  /* ---------- B3k: aangemeld blijven via Google (geen eigen langlopend aanmeldbewijs op het toestel) ----------
     Het aanmeldbewijs van Google is 1 uur geldig. Wie zich hier al eens aanmeldde, wordt automatisch opnieuw aangemeld (FedCM 'auto select'):
     bij het openen van een pagina en ±5 min voor het bewijs verloopt. Na 'Afmelden' niet meer automatisch tot je zelf weer op de knop drukt.
     Meerdere Google-accounts in de browser: Google toont dan een keuze (één klik). */
  var AUTO = 'kkykc-auto', gisInit = false, autoGedaan = false, vernieuwT = null;
  function autoMag() { try { return localStorage.getItem(AUTO) !== 'uit'; } catch (e) { return true; } }
  function gisKlaar() {
    if (!window.google || !google.accounts || !google.accounts.id) return false;
    if (!gisInit) { gisInit = true;
      google.accounts.id.initialize({ client_id: CFG.clientId, callback: function (r) { try { localStorage.removeItem(AUTO); } catch (e) {} zetToken(r.credential); },
        auto_select: autoMag(), cancel_on_tap_outside: true, use_fedcm_for_prompt: true, ux_mode: 'popup', itp_support: true }); }
    return true;
  }
  function autoAanmelden(opnieuw) {
    if (!autoMag() || (autoGedaan && !opnieuw) || (!opnieuw && geldig(token))) return;
    if (!gisKlaar()) { setTimeout(function () { autoAanmelden(opnieuw); }, 300); return; }
    autoGedaan = true; try { google.accounts.id.prompt(); } catch (e) {}
  }
  function planVernieuwen() {   /* ±5 min voor het bewijs verloopt: stil een nieuw bewijs vragen (lukt het niet, dan vraagt de pagina later om aan te melden) */
    clearTimeout(vernieuwT); if (!token || isSessie(token)) return;   /* B9: sessiebewijs vernieuwt de server zelf */
    var ms = exp(token) - Date.now() - 300000;
    vernieuwT = setTimeout(function () { if (token) autoAanmelden(true); }, Math.max(ms, 30000));
  }
  function uitloggen() {   /* aanmelding weg (verlopen of afmelden); de bewaarde gegevens op het toestel blijven enkel bij verlopen */
    token = null; VOOR = {}; geheugenWis(); try { sessionStorage.removeItem(SLEUTEL); sessionStorage.removeItem(ROL); localStorage.removeItem(SESSIE); } catch (e) {}
    var b = document.getElementById('kkykcBalk'), bl = document.getElementById('kkykcBalkL'); if (bl) bl.textContent = ''; if (b) b.removeAttribute('data-links');
  }
  /* ---------- B3i: bewaren op het toestel ---------- */
  var TDB = 'kkykc-toestel', TST = { beleid: null, open: [], wacht: 0, nieuw: false, fout: null, oudste: 0, gezien: {}, schrijf: 0, timer: 0 }, idbP = null;   /* B6b: gezien/schrijf/timer (A4) */
  function acct() { try { var p = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return String(JSON.parse(atob(p + '==='.slice((p.length + 3) % 4))).email || '').toLowerCase(); } catch (e) { return ''; } }
  function idb() {
    if (!idbP) idbP = new Promise(function (res) {
      try { var q = indexedDB.open(TDB, 1); q.onupgradeneeded = function () { q.result.createObjectStore('g'); }; q.onsuccess = function () { res(q.result); }; q.onerror = q.onblocked = function () { res(null); }; }
      catch (e) { res(null); } });
    return idbP;
  }
  function tDo(modus, f) { return idb().then(function (db) { if (!db) return null; return new Promise(function (res) {
    try { var tx = db.transaction('g', modus), q = f(tx.objectStore('g')); tx.oncomplete = function () { res(q && q.result !== undefined ? q.result : null); }; tx.onerror = tx.onabort = function () { res(null); }; }
    catch (e) { res(null); } }); }); }
  function tLees(k) { return tDo('readonly', function (s) { return s.get(k); }); }
  function tZet(k, v) { return tDo('readwrite', function (s) { s.put(v, k); }); }
  function tWis(filter) { return tDo('readwrite', function (s) { if (!filter) { s.clear(); return null; }
    var c = s.openCursor(); c.onsuccess = function () { var x = c.result; if (!x) return; if (filter(String(x.key))) x['delete'](); x['continue'](); }; return null; }); }
  function tMag(fn, a) { var b = TST.beleid; return !!(b && geldig(token) && b.fns.indexOf(fn) >= 0 && !(fn === 'getPlanning' && a[1] === true) && (!b.voorwaarde || b.voorwaarde())); }
  function tSleutel(fn, a) { return acct() + '|' + fn + JSON.stringify(a); }
  function tGeldig(x) { return !!(x && x.v && x.d !== undefined && TST.beleid && Date.now() - x.t < TST.beleid.dagen * 864e5); }
  function wanneer(t) { var d = new Date(t), nu = new Date(), u = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    var v = Math.round((new Date(nu.getFullYear(), nu.getMonth(), nu.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    return v === 0 ? 'vandaag ' + u : v === 1 ? 'gisteren ' + u : d.getDate() + '/' + (d.getMonth() + 1) + ' ' + u; }
  /* melding bovenaan: bewaarde gegevens → nagaan → up-to-date / nieuwe gegevens (Vernieuwen) / niet gelukt */
  function versheid() {
    if (!document.body) return;
    var el = document.getElementById('kkykcVers');
    if (!el) { el = document.createElement('div'); el.id = 'kkykcVers'; el.setAttribute('role', 'status');
      el.style.cssText = 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:6px 12px;font:13px Arial,Helvetica,sans-serif';
      /* B6b (A5): kleuren volgen het thema (licht/donker, ook de systeeminstelling) i.p.v. altijd licht oranje */
      if (!document.getElementById('kkykcVersStijl')) { var st = document.createElement('style'); st.id = 'kkykcVersStijl';
        st.textContent = '#kkykcVers{background:#fff4e5;color:#4a2a00;border-bottom:1px solid #f0c48a}' +
          ':root[data-theme=dark] #kkykcVers{background:#33240f;color:#ffe2bf;border-bottom-color:#6b4a1f}' +
          '@media (prefers-color-scheme: dark){:root:not([data-theme=light]) #kkykcVers{background:#33240f;color:#ffe2bf;border-bottom-color:#6b4a1f}}' +
          '#kkykcVers button{padding:4px 12px;border-radius:14px;border:0;background:#c25507;color:#fff;cursor:pointer;font:inherit}';
        document.head.appendChild(st); }
      var nav = document.getElementById('kkykcBalk'); if (nav && nav.parentNode) nav.parentNode.insertBefore(el, nav.nextSibling); else document.body.insertBefore(el, document.body.firstChild); }
    el.hidden = false; el.textContent = '';
    var tekst = document.createElement('span'), knop = function (t, f) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = f; el.appendChild(b); };
    el.appendChild(tekst);
    if (TST.wacht > 0) { tekst.textContent = 'Bewaarde gegevens van ' + wanneer(TST.oudste) + ' · nagaan of er nieuwe zijn…'; return; }
    if (TST.nieuw) { tekst.textContent = 'Nieuwe gegevens beschikbaar.'; knop('Vernieuwen', function () { location.reload(); }); return; }
    if (TST.fout) { tekst.textContent = 'Kon niet nagaan of er nieuwe gegevens zijn. Getoond: bewaarde gegevens van ' + wanneer(TST.oudste) + '.'; knop('Opnieuw', function () { location.reload(); }); return; }
    tekst.textContent = 'Je gegevens zijn up-to-date.'; setTimeout(function () { if (!TST.wacht && !TST.nieuw && !TST.fout) el.hidden = true; }, 2500);
  }
  /* B6b (A4, 21/11/2026): na een geslaagde wijziging de gegevens die deze pagina op het toestel bewaart meteen opnieuw ophalen en bewaren (op de achtergrond,
     2 s na de laatste wijziging, max. 6 leesaanroepen in één aanroep 'bundel'), zodat de volgende opening weer meteen van het toestel komt. Vroeger bleef het toestel leeg
     tot de volgende opening (= traag). Komt er intussen nog een wijziging, dan wordt het resultaat weggegooid (nooit verouderde gegevens bewaren). */
  function naWijziging() {
    if (!TST.beleid || !Object.keys(TST.gezien).length) return;
    clearTimeout(TST.timer);
    TST.timer = setTimeout(function () {
      var n = TST.schrijf, a = acct(), calls = Object.keys(TST.gezien).map(function (k) { return TST.gezien[k]; })
        .filter(function (c) { return c[0] !== 'getMedia' && tMag(c[0], c[1]); }).slice(-6);   /* de 6 laatst geopende (planner: weken) */
      if (!calls.length || !a || !geldig(token)) return;
      KKYKC.api('bundel', [calls]).then(function (r) {
        if (n !== TST.schrijf || acct() !== a) return;
        (r.data || []).forEach(function (x, i) { if (x && x.ok && x.v && x.data !== undefined) tZet(a + '|' + calls[i][0] + JSON.stringify(calls[i][1]), { t: Date.now(), v: x.v, d: x.data }); });
        try { console.info('[KKYKC] na de wijziging opnieuw bewaard op het toestel: ' + calls.map(function (c) { return c[0]; }).join(', ')); } catch (e) {}
      }, function () {});
    }, 2000);
  }
  /* antwoord uit de bundel (voorladen) of een aparte aanroep; v = versie die we al hebben → {zelfde:true} */
  function haal(fn, a, k, v) {
    var p = VOOR[k];
    if (p && Date.now() - p.t > 60000) p = null;   /* B3d: voorgeladen gegevens max. 1 min gebruiken */
    if (p) { delete VOOR[k];
      return p.p.then(function (x) {
        if (!x) return KKYKC.api(fn, a, v);
        if (!x.ok) throw Object.assign(new Error(x.tekst || 'Fout'), { code: x.code });
        if (x.zelfde && (!v || v !== x.v)) return KKYKC.api(fn, a, v);
        return { data: x.data, v: x.v, zelfde: !!x.zelfde }; }); }
    return KKYKC.api(fn, a, v);
  }
  /* B3f: tabgeheugen – leesantwoorden max. 5 min in sessionStorage van DIT tabblad (weg bij sluiten van het tabblad, afmelden, opnieuw aanmelden
     en na elke wijziging). Zo opent een pagina meteen als je ze net bezocht. Nooit localStorage of IndexedDB (privacy: logboeken van minderjarigen). */
  var GEH = 'kkykc_g|', GEH_MS = 300000;
  var GEH_FN = /^(mijnData|getJaren|getPlanning|getTrainerslog|getControle|getSeizoen|getLogboek|getTesten|getToegang|getOpslag|getBibliotheek|getOpmerkingen|getPlannerData|getJaarData|pilotLijst)$/;   /* B3h: pilotLijst (teller Toegangsbeheer) ook; elke wijziging wist het geheugen */
  function geheugenMag(fn, a) { return GEH_FN.test(fn) && !(fn === 'getPlanning' && a[1] === true); }   /* 'vers' (schema opnieuw inlezen) nooit uit het geheugen */
  function geheugenLees(k) { try { var x = JSON.parse(sessionStorage.getItem(GEH + k) || 'null'); return x && Date.now() - x.t < GEH_MS ? x : null; } catch (e) { return null; } }
  function geheugenZet(k, d) { try { sessionStorage.setItem(GEH + k, JSON.stringify({ t: Date.now(), d: d })); } catch (e) { try { sessionStorage.removeItem(GEH + k); } catch (x) {} } }   /* te groot → gewoon niet onthouden */
  function geheugenWis(fn) { try { Object.keys(sessionStorage).forEach(function (s) { if (s.indexOf(GEH) === 0 && (!fn || s.indexOf(GEH + fn + '[') === 0)) sessionStorage.removeItem(s); }); } catch (e) {} }

  var KKYKC = window.KKYKC = {
    ingesteld: function () { return CFG.clientId.indexOf('__') !== 0 && CFG.apiUrl.indexOf('__') !== 0; },
    aangemeld: function () { return geldig(token); },
    opAanmelden: function (f) { bijAanmelden.push(f); },
    /* Toont de Google-knop in el. De gebruiker kiest zelf het account → geen multi-account-fout.
       B3k: daarnaast automatisch aanmelden (Google, FedCM) voor wie zich hier al eens aanmeldde en niet zelf afmeldde – geen klik nodig. */
    knop: function (el) {
      if (!gisKlaar()) { setTimeout(function () { KKYKC.knop(el); }, 200); return; }
      google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'nl' });
      /* B9: keuze 'Aangemeld blijven' onder de knop (standaard uit; onthouden per toestel) */
      if (!document.getElementById('kkykcBlijf') && el.parentNode) {
        var l = document.createElement('label'); l.id = 'kkykcBlijfRij';
        l.style.cssText = 'display:flex;gap:8px;align-items:flex-start;margin:10px 0 4px;cursor:pointer;font-size:14px;max-width:420px';
        var cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'kkykcBlijf'; cb.style.marginTop = '3px'; cb.checked = blijfMag();
        cb.onchange = function () { try { if (cb.checked) localStorage.setItem(BLIJF, 'ja'); else localStorage.removeItem(BLIJF); } catch (e) {} };
        var sp = document.createElement('span'); sp.innerHTML = '<b>Aangemeld blijven</b> op dit toestel (30 dagen, verlengt bij gebruik).<br><span style="opacity:.75">Niet aanvinken op een gedeelde of geleende computer.</span>';
        l.appendChild(cb); l.appendChild(sp); el.parentNode.insertBefore(l, el.nextSibling);
      }
      autoAanmelden();
    },
    afmelden: function () {   /* Afmelden (knop): ook alles wat op dit toestel bewaard is, en niet meer automatisch aanmelden */
      uitloggen(); tWis(); clearTimeout(vernieuwT); try { localStorage.setItem(AUTO, 'uit'); } catch (e) {}
      try { google.accounts.id.disableAutoSelect(); } catch (e) {}
    },
    /* B9: alle 'aangemeld blijven'-bewijzen van dit account ongeldig maken (ook op andere toestellen), daarna hier afmelden */
    afmeldenOveral: function () { return KKYKC.api('sessieOveral').then(function () { KKYKC.afmelden(); }); },
    aangemeldBlijvend: function () { return isSessie(token); },
    /* B3i: wat deze pagina op het toestel mag bewaren: { fns: [...], dagen: n, voorwaarde: function () → true/false } */
    toestel: function (b) { TST.beleid = b; },
    /* D: bewaarde gegevens van deze functies (eigen account) wissen, bv. als de groepen van een trainer veranderden */
    vergeetToestel: function (fns) { var a = acct(); if (!a) return Promise.resolve(null); return tWis(function (k) { return k.indexOf(a + '|') === 0 && fns.some(function (f) { return k.indexOf('|' + f + '[') > 0; }); }); },
    /* B3i: dashboard enkel op een eigen toestel (keuze per toestel; uitzetten wist de bewaarde dashboardgegevens) */
    eigenToestel: function (aan) {
      if (aan === undefined) { try { return localStorage.getItem('kkykc-eigen-toestel') === 'ja'; } catch (e) { return false; } }
      try { if (aan) localStorage.setItem('kkykc-eigen-toestel', 'ja'); else localStorage.removeItem('kkykc-eigen-toestel'); } catch (e) {}
      if (!aan) tWis(function (k) { return /\|(getJaren|getPlanning|getTrainerslog|getControle|getSeizoen|getLogboek|getTesten|getOpslag|getGroep[A-Za-z]+)\[/.test(k); });   /* D: + getGroep* */
      return !!aan;
    },
    /* api('wieBenIk') → Promise met data; fout: Error met .code (token, verlopen, aud, test, rol, fn, net …) en .ms */
    api: function (fn, args, v) {
      var t0 = performance.now(), lezen = /^(get|bundel$|wieBenIk$|mijnData$|mijnToegang$|pilotLijst$)/.test(fn);
      if (!lezen) {
        VOOR = {}; geheugenWis();   /* B3d: na een wijziging geen voorgeladen (mogelijk verouderde) gegevens meer */
        /* B3i: eerst moeten de getoonde bewaarde gegevens bevestigd zijn – nooit wijzigen op basis van verouderde gegevens */
        if (TST.open.length) { var open = TST.open; TST.open = [];
          return Promise.all(open.map(function (c) { return c.then(function () { return 0; }, function () { return 1; }); })).then(function (f) {
            if (TST.nieuw) throw Object.assign(new Error('Er zijn nieuwe gegevens. Klik eerst bovenaan op Vernieuwen voor je iets wijzigt.'), { code: 'oud' });
            if (f.some(Boolean)) throw Object.assign(new Error('Kon niet nagaan of je gegevens nog kloppen. Herlaad de pagina voor je iets wijzigt.'), { code: 'oud' });
            return KKYKC.api(fn, args, v); }); }
        var a0 = acct(); if (TST.beleid && a0) { var fns = TST.beleid.fns; tWis(function (k) { return k.indexOf(a0 + '|') === 0 && fns.some(function (f) { return f !== 'getMedia' && k.indexOf('|' + f + '[') > 0; }); }); }   /* na een wijziging: volgende keer vers (B6b: afbeeldingen per id wijzigen nooit → blijven) */
        TST.schrijf++;
      }
      if (!geldig(token)) { var e0 = new Error('Je aanmelding is verlopen. Meld je opnieuw aan.'); e0.code = 'verlopen'; uitloggen(); return Promise.reject(e0); }
      var body = { fn: fn, args: args || [], token: token }; if (v) body.v = v;
      if (!isSessie(token) && blijfMag()) body.blijf = true;   /* B9: Google-bewijs + keuze → de server geeft een sessiebewijs terug */
      var poging = function (n) {
        /* text/plain = "eenvoudige" aanvraag → geen CORS-voorcontrole, die Apps Script niet beantwoordt */
        return fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify(body), redirect: 'follow' })
          .then(function (r) { if (!r.ok) throw Object.assign(new Error('De server antwoordt niet (' + r.status + ').'), { code: 'net', status: r.status }); return r.json(); },
                function () { throw Object.assign(new Error('Geen verbinding met de server.'), { code: 'net' }); })
          .then(null, function (e) {   /* B3i: drukte bij Google (te veel tegelijk) of een haperende verbinding → leesaanroep 2× opnieuw na 1,5 en 3 s */
            if (!lezen || n >= 2 || (e && e.code && e.code !== 'net') && !(e instanceof SyntaxError)) throw (e instanceof SyntaxError ? Object.assign(new Error('Onverwacht antwoord van de server.'), { code: 'net' }) : e);
            try { console.info('[KKYKC] ' + fn + ' opnieuw (' + (n + 1) + ')'); } catch (x) {}
            return new Promise(function (res) { setTimeout(res, 1500 * (n + 1)); }).then(function () { return poging(n + 1); });
          });
      };
      return poging(0).then(function (r) {
          var ms = Math.round(performance.now() - t0);
          if (r.ok && r.sessie) zetSessie(r.sessie);   /* B9 */
          if (!r.ok) { if (r.code === 'token' || r.code === 'verlopen' || r.code === 'aud') uitloggen();
            if (r.code === 'rol' || r.code === 'test') { var a1 = acct(); if (a1) tWis(function (k) { return k.indexOf(a1 + '|') === 0; }); }   /* B3i: geen toegang meer → bewaarde gegevens weg */
            throw Object.assign(new Error(r.tekst || 'Fout'), { code: r.code, ms: ms }); }
          try { console.info('[KKYKC] ' + fn + ' ' + ms + ' ms (server ' + r.ms + ' ms)' + (r.zelfde ? ' ongewijzigd' : '')); } catch (e) {}   /* enkel naam + tijd, geen gegevens */
          if (!lezen) naWijziging();   /* B6b (A4) */
          return { data: r.data, ms: ms, serverMs: r.ms, v: r.v, zelfde: !!r.zelfde };
        });
    },
    /* Voor de gebouwde pagina's (B1+): zelfde vorm als gs() in de huidige webapps */
    gs: function (fn) {
      var a = Array.prototype.slice.call(arguments, 1), k = fn + JSON.stringify(a), mag = geheugenMag(fn, a);
      if (mag) { var g = geheugenLees(k); if (g) { delete VOOR[k]; try { console.info('[KKYKC] ' + fn + ' uit het tabgeheugen'); } catch (e) {} return Promise.resolve(g.d); } }
      var bewaar = function (d) { if (mag) geheugenZet(k, d); return d; };
      if (tMag(fn, a)) {   /* B3i: bewaard op het toestel → meteen tonen + op de achtergrond controleren */
        var sl = tSleutel(fn, a); TST.gezien[fn + JSON.stringify(a)] = [fn, a];   /* B6b (A4): na een wijziging opnieuw ophalen */
        return tLees(sl).then(function (x) {
          if (tGeldig(x)) {
            TST.wacht++; if (!TST.oudste || x.t < TST.oudste) TST.oudste = x.t;
            var c = haal(fn, a, k, x.v).then(function (r) {
              if (r.zelfde) { tZet(sl, { t: Date.now(), v: x.v, d: x.d }); bewaar(x.d); }
              else { tZet(sl, { t: Date.now(), v: r.v, d: r.data }); bewaar(r.data); TST.nieuw = true; }
            }, function (e) { TST.fout = e; if (e && (e.code === 'test' || e.code === 'rol')) { if (!window.kkykcNaarAanvraag) { window.kkykcNaarAanvraag = true; location.replace('index.html?blijf=1'); } } throw e; });
            TST.open.push(c);
            c.then(function () { TST.wacht--; versheid(); }, function () { TST.wacht--; versheid(); });
            versheid();
            try { console.info('[KKYKC] ' + fn + ' van het toestel (' + wanneer(x.t) + ')'); } catch (e) {}
            return x.d;
          }
          return haal(fn, a, k, null).then(function (r) { if (r.v) tZet(sl, { t: Date.now(), v: r.v, d: r.data }); return bewaar(r.data); });
        });
      }
      return haal(fn, a, k, null).then(function (r) { return bewaar(r.data); });
    },
    /* B3c: leesaanroepen vooraf bundelen tot één API-aanroep ('bundel'). De pagina roept daarna gewoon gs() op; die krijgt het antwoord uit de bundel.
       Mislukt de bundel (bv. oudere server), dan gaat elke aanroep apart zoals vroeger. calls = [[fn, args], …] – args exact zoals de pagina ze doorgeeft. */
    voorladen: function (calls) {
      if (!geldig(token)) return;
      calls = calls.filter(function (c) { return !(geheugenMag(c[0], c[1]) && geheugenLees(c[0] + JSON.stringify(c[1]))); });   /* B3f: wat al in het tabgeheugen zit niet opnieuw */
      if (!calls.length) return;
      /* B3i: versies van wat al op het toestel staat meesturen → de server antwoordt per deelaanroep {zelfde} zonder gegevens */
      var vs = Promise.all(calls.map(function (c) { return tMag(c[0], c[1]) ? tLees(tSleutel(c[0], c[1])).then(function (x) { return tGeldig(x) ? x.v : ''; }) : Promise.resolve(''); }));
      var p = vs.then(function (l) { return KKYKC.api('bundel', l.some(Boolean) ? [calls, l] : [calls]); }).then(function (r) { return r.data; }, function () { return null; });
      var t = Date.now(); calls.forEach(function (c, i) { VOOR[c[0] + JSON.stringify(c[1])] = { t: t, p: p.then(function (d) { return d && d[i] ? d[i] : null; }) }; });
    },
    /* B3c: rollen van dit account (1× per tabblad opgevraagd, daarna uit sessionStorage) */
    rollen: function () {
      try { var c = JSON.parse(sessionStorage.getItem(ROL) || 'null'); if (c && token && c.t === token.slice(-24)) return Promise.resolve(c.r); } catch (e) {}
      return KKYKC.api('wieBenIk').then(function (r) { KKYKC.zetRollen(r.data.rollen); return r.data.rollen; });
    },
    /* B3f: 'Vernieuwen'-knoppen: deze functie(s) de volgende keer van de server, niet uit het tabgeheugen */
    vergeet: function () { var a = acct(); Array.prototype.slice.call(arguments).forEach(function (f) { geheugenWis(f); Object.keys(VOOR).forEach(function (k) { if (k.indexOf(f + '[') === 0) delete VOOR[k]; });
      if (a) tWis(function (k) { return k.indexOf(a + '|' + f + '[') === 0; }); }); },
    zetRollen: function (r) { try { if (token) sessionStorage.setItem(ROL, JSON.stringify({ t: token.slice(-24), r: r })); } catch (e) {} },
    /* E (30/11/2026): gedeeld navigatiepatroon HOME + subpagina's (alle pagina's werken hetzelfde).
       Een pagina roept KKYKC.sub.start({ home: 'Mijn trainingen', routes: { kalender: 'Kalender', … }, toon: function (route) {…}, open: function () { return dialoog open; } }).
       route '' = home; een subpagina = hash #route (deeplink en verversen werken). Terug naar home: knop in de kop (KKYKC.sub.kop), tik op de eigen pagina
       in de balk, terugknop van browser/gsm (hash in de geschiedenis), Escape, veeg van de linkerrand (enkel als app op iPhone: daar is geen terugknop of -gebaar).
       Bij het openen zonder hash: altijd de home. Onbekende hash → home. Enkel weergave: geen gegevens, geen opslag. */
    sub: (function () {
      var S = null, X = null, homeY = 0, veeg = null;   /* X: pagina met een eigen router (dashboard, E3) – enkel balk/Esc/kop/tegels van hier */
      function esc(s) { return String(s == null ? '' : s).replace(/[&<>'"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]; }); }
      function lees() { var h = ''; try { h = decodeURIComponent((location.hash || '').slice(1)); } catch (e) {} return S && Object.prototype.hasOwnProperty.call(S.routes, h) ? h : ''; }
      function wisHash() { if (location.hash && !lees()) { try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {} } }   /* onbekende of oude hash → home zonder hash */
      function teken(focus) {
        if (!S) return; var r = lees(), vorig = S.huidig; S.huidig = r;
        try { document.title = 'KKYKC – ' + S.home + (r ? ' · ' + S.routes[r] : ''); } catch (e) {}
        S.toon(r);
        if (!focus) return;
        if (r) { window.scrollTo(0, 0); var t = document.getElementById('kkykcSubTitel'); if (t) { try { t.focus({ preventScroll: true }); } catch (e) { t.focus(); } } }
        else if (vorig) window.scrollTo(0, homeY);
      }
      function stijl() {
        if (document.getElementById('kkykcSubStijl')) return; var s = document.createElement('style'); s.id = 'kkykcSubStijl';
        s.textContent = '.kkykc-sub-kop{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin:6px 0 4px}' +
          '.kkykc-sub-terug{min-height:44px;padding:8px 14px;border-radius:22px;border:1px solid var(--ln,#d0c4b6);background:var(--kaart,#fffbf6);color:inherit;font:inherit;font-weight:bold;cursor:pointer}' +
          '.kkykc-sub-kop h2{flex:1 1 100%;margin:6px 0 0}.kkykc-sub-kop h2:focus{outline:none}' +
          '.kkykc-tegels{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px;margin:12px 0}' +
          '.kkykc-tegel{display:flex;flex-direction:column;justify-content:center;min-height:64px;padding:10px 12px;border-radius:10px;border:1px solid var(--ln,#d0c4b6);border-left:4px solid var(--or,#c96008);background:var(--kaart,#fffbf6);color:inherit;text-decoration:none}' +
          '.kkykc-tegel b{font-size:15px}.kkykc-tegel span{font-size:13px;color:var(--mu,#6e6257);margin-top:2px}.kkykc-tegel:focus-visible,.kkykc-sub-terug:focus-visible{outline:3px solid var(--or,#c96008);outline-offset:2px}' +
          '.kkykc-tegel.met-ic{display:grid;grid-template-columns:auto 1fr;column-gap:10px;align-items:center;align-content:center}.kkykc-tegel.met-ic>i{grid-row:1/3;font-style:normal;font-size:24px;line-height:1}' +
          '.kkykc-tegel.met-ic>span{font-size:14px;font-weight:600;color:var(--fg,#2b2420)}' +
          '@media (max-width:480px){.kkykc-tegels{grid-template-columns:1fr 1fr}.kkykc-tegel.met-ic{grid-template-columns:1fr;row-gap:2px}.kkykc-tegel.met-ic>i{grid-row:auto;font-size:20px}}' +
          '@media print{.kkykc-sub-terug,.kkykc-tegels,.kkykc-home-actie{display:none!important}}';
        document.head.appendChild(s);
      }
      return {
        start: function (o) {
          var eerste = !S;
          S = { home: o.home, routes: o.routes || {}, toon: o.toon, open: o.open || function () { return false; }, iconen: o.iconen || null, huidig: '' };
          stijl(); if (!eerste) return teken(false);
          window.addEventListener('hashchange', function () { if (S.huidig === '' && lees()) { homeY = window.scrollY; S.stap = true; } else if (!lees()) { S.stap = false; wisHash(); } teken(true); });
          window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.huidig && !S.open()) KKYKC.sub.naar(''); }, true);   /* capture: vóór de pagina een dialoog sluit (Esc sluit dan enkel de dialoog) */
          if (window.navigator.standalone === true) {   /* iPhone-app (beginscherm): geen terugknop of -gebaar van de browser → zelf: veeg vanaf de linkerrand */
            document.addEventListener('touchstart', function (e) { var t = e.touches[0]; veeg = S.huidig && e.touches.length === 1 && t.clientX < 24 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
            document.addEventListener('touchend', function (e) { if (!veeg) return; var t = e.changedTouches[0], dx = t.clientX - veeg.x, dy = Math.abs(t.clientY - veeg.y); veeg = null; if (dx > 70 && dy < 50 && !S.open()) KKYKC.sub.naar(''); }, { passive: true });
          }
          wisHash();
          teken(false);
        },
        stijl: stijl,   /* E5: tegels ook op de startpagina */
        route: function () { return lees(); },
        actief: function () { return !!S || !!X; },
        /* E3: pagina met een eigen router: { home: 'Dashboard', naarHome: function, opSub: function → true op een subpagina, open: function → dialoog open } */
        extern: function (o) { var eerste = !X; X = o; stijl(); if (eerste) window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && X.opSub() && !X.open()) X.naarHome(); }, true); },
        kopVrij: function (titel) { return '<div class="kkykc-sub-kop"><button type="button" class="kkykc-sub-terug" onclick="KKYKC.sub.naar(\'\')">&larr; ' + esc((S || X || {}).home || 'Home') + '</button><h2 id="kkykcSubTitel" tabindex="-1">' + esc(titel || '') + '</h2></div>'; },
        tegelVrij: function (href, titel, kern) { return '<a class="kkykc-tegel" href="' + esc(href) + '" data-sub="' + esc(href.replace(/^#/, '')) + '"><b>' + esc(titel) + '</b>' + (kern ? '<span>' + esc(kern) + '</span>' : '') + '</a>'; },
        /* naar(''): home – via de geschiedenis als je van de home kwam (zodat terug van de browser niet opnieuw de subpagina toont), anders vervangen */
        naar: function (r) {
          if (!S) { if (X && !r) X.naarHome(); return; } r = Object.prototype.hasOwnProperty.call(S.routes, r) ? r : ''; var cur = lees();
          if (r === cur) { if (!r) window.scrollTo(0, 0); return; }
          if (!r) { if (S.stap) { history.back(); return; } try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} return teken(true); }
          location.hash = r;   /* nieuwe stap in de geschiedenis → hashchange tekent */
        },
        /* kop van een subpagina: knop terug naar de home + titel (h2, krijgt de focus) */
        kop: function (r) { return '<div class="kkykc-sub-kop"><button type="button" class="kkykc-sub-terug" onclick="KKYKC.sub.naar(\'\')">&larr; ' + esc(S.home) + '</button>' +
          '<h2 id="kkykcSubTitel" tabindex="-1">' + esc(S.routes[r] || '') + '</h2></div>'; },
        /* tegel op de home: titel + kerngetal of status (zonder te klikken al iets zien) */
        tegel: function (r, kern) { var ic = (S.iconen || {})[r];   /* V3 (23/12/2026): optioneel icoon per route (start({iconen})) */
          return '<a class="kkykc-tegel' + (ic ? ' met-ic' : '') + '" href="#' + esc(r) + '" data-sub="' + esc(r) + '">' + (ic ? '<i aria-hidden="true">' + esc(ic) + '</i>' : '') + '<b>' + esc(S.routes[r] || r) + '</b>' + (kern ? '<span>' + esc(kern) + '</span>' : '') + '</a>'; },
        tegels: function (lijst) { return '<nav class="kkykc-tegels" aria-label="Meer">' + lijst.map(function (x) { return KKYKC.sub.tegel(x[0], x[1]); }).join('') + '</nav>'; }
      };
    })(),
    /* B3c: startpagina per rol – Mijn trainingen (Koppeling) → anders hoofdtrainer: dashboard → trainer: trainersportaal */
    /* I: link naar de help voor de huidige pagina: <pagina>[-<subpagina>] (index/leeg = aanmelden en account) */
    helpLink: function () {
      var p = (location.pathname.split('/').pop() || 'index.html').toLowerCase().replace(/\.html$/, '') || 'index';
      if (p === 'help') return 'help.html';
      var sub = (location.hash || '').replace(/^#\/?/, '').split(/[\/?&]/)[0].toLowerCase().replace(/[^a-z0-9_-]/g, '');
      if (sub === 'home') sub = '';
      return 'help.html#' + p + (sub ? '-' + sub : '');
    },
    startpagina: function (r) { return r.indexOf('sporter') >= 0 ? 'mijn.html' : r.indexOf('hoofdtrainer') >= 0 ? 'dashboard.html' : r.indexOf('trainer') >= 0 ? 'trainers.html' : ''; },
    /* B3c/B3e: navigatiebalk bovenaan elke pagina. Altijd: de knop licht/donker (één instelling voor alle pagina's). Aangemeld met een rol: ook de
       pagina's die je rollen toelaten + Account (afmelden). opties.zonderLinks: enkel de themaknop (startpagina vóór wieBenIk). */
    balk: function (opties) {
      if (!document.body) return;
      var n = document.getElementById('kkykcBalk');
      if (!n) {
        n = document.createElement('nav'); n.id = 'kkykcBalk'; n.setAttribute('aria-label', 'KKYKC-app');
        n.style.cssText = 'display:flex;gap:6px;align-items:center;padding:6px 10px;padding-top:max(6px, env(safe-area-inset-top));background:#1f2328;font:13px Arial,Helvetica,sans-serif;position:sticky;top:0;z-index:8;min-height:30px';   /* C0 (punt 2): vaste balk bovenaan (sticky); z-index 8 = onder de dialogen van de pagina's (9 en hoger) */
        var L = document.createElement('span'); L.id = 'kkykcBalkL'; L.style.cssText = 'display:flex;gap:6px;align-items:center;flex:1;min-width:0;overflow-x:auto;scrollbar-width:thin';   /* B3h: enkel de links scrollen, de themaknop staat vast rechts */
        var k = document.createElement('button'); k.type = 'button'; k.id = 'kkykcThema';
        k.style.cssText = 'margin-left:auto;flex:none;width:32px;height:30px;border-radius:15px;border:1px solid #444c56;background:#30363d;color:#fff;font-size:16px;line-height:1;cursor:pointer';
        k.onclick = function () { zetThema(huidigThema() === 'dark' ? 'light' : 'dark'); };
        /* I (22/12/2026): knop ? = helppagina, open op het stuk van de pagina (en subpagina) waar je nu bent: mijn.html#testen → help.html#mijn-testen */
        var h = document.createElement('a'); h.id = 'kkykcHelp'; h.textContent = '?'; h.title = 'Help bij deze pagina'; h.setAttribute('aria-label', 'Help bij deze pagina');
        h.style.cssText = 'flex:none;width:32px;height:30px;border-radius:15px;border:1px solid #444c56;background:#30363d;color:#fff;font:bold 16px/28px Arial,Helvetica,sans-serif;text-align:center;text-decoration:none';
        h.href = 'help.html'; h.onclick = function () { h.href = KKYKC.helpLink(); };
        if (/^help\.html$/i.test(location.pathname.split('/').pop() || '')) { h.setAttribute('aria-current', 'page'); h.style.background = '#c96008'; h.style.borderColor = '#c96008'; }
        k.style.marginLeft = '0';
        n.appendChild(L); n.appendChild(h); n.appendChild(k);
        document.body.insertBefore(n, document.body.firstChild);
        themaKnopBalk();
        /* C0: hoogte van de balk als CSS-variabele (--kkykc-balk-h) voor wat op de pagina zelf vast staat; nooit afdrukken (punt 3) */
        if (!document.getElementById('kkykcBalkStijl')) { var bs = document.createElement('style'); bs.id = 'kkykcBalkStijl';
          bs.textContent = '@media print{#kkykcBalk,#kkykcNieuw,#kkykcVers{display:none!important}}'; document.head.appendChild(bs); }
        var hz = function () { try { document.documentElement.style.setProperty('--kkykc-balk-h', n.offsetHeight + 'px'); } catch (e) {} };
        hz(); if (window.ResizeObserver) { try { new ResizeObserver(hz).observe(n); } catch (e) {} } else window.addEventListener('resize', hz);
      }
      if ((opties && opties.zonderLinks) || !geldig(token) || n.getAttribute('data-links')) return;
      n.setAttribute('data-links', 'bezig');
      KKYKC.rollen().then(function (r) {
        var heeft = function (l) { return r.some(function (x) { return l.indexOf(x) >= 0; }); };
        var P = [['mijn.html', 'Mijn trainingen', ['sporter']], ['trainers.html', 'Trainersportaal', ['trainer', 'hoofdtrainer']], ['dashboard.html', 'Dashboard', ['hoofdtrainer']], ['dashboard.html', 'Mijn groepen', ['trainer']],   /* D: trainers – uittreksel eigen groepen */
          ['planner.html', 'Planner', ['hoofdtrainer']]].filter(function (x) { return heeft(x[2]); });
        var L = document.getElementById('kkykcBalkL'); if (!L) return;
        L.textContent = ''; n.setAttribute('data-links', '1');
        if (!P.length) return;   /* geen rol → enkel de themaknop */
        var hier = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
        P.forEach(function (x) {
          var a = document.createElement('a'); a.href = x[0]; a.textContent = x[1];
          var actief = hier === x[0]; if (actief) a.setAttribute('aria-current', 'page');
          if (actief) a.onclick = function (e) { if (!KKYKC.sub.actief()) return; e.preventDefault(); KKYKC.sub.naar('');   /* E: eigen pagina in de balk = home (zonder herladen) */ };
          a.style.cssText = 'white-space:nowrap;text-decoration:none;padding:5px 12px;border-radius:14px;color:#fff;' + (actief ? 'background:#c96008;font-weight:bold' : 'background:#30363d');
          L.appendChild(a);
        });
        var s = document.createElement('a'); s.href = 'index.html?blijf=1'; s.textContent = 'Account';
        var opAccount = /^(index\.html)?$/.test(hier); if (opAccount) s.setAttribute('aria-current', 'page');
        s.style.cssText = 'margin-left:auto;white-space:nowrap;text-decoration:none;padding:5px 10px;border-radius:14px;' + (opAccount ? 'background:#c96008;color:#fff;font-weight:bold' : 'color:#c9d1d9');
        L.appendChild(s);
      }, function () { n.removeAttribute('data-links'); });
    }
  };
  /* B3e: één thema voor alle pagina's. Bron = localStorage 'kkykc-thema'; de pagina's lezen bij het laden elk hun eigen sleutel
     (dashboard/portaal: kkykc-thema · planner: kkykc-pl-thema · Mijn trainingen: kkykc-mt-thema) → api.js houdt ze gelijk. */
  var THEMA_SL = ['kkykc-thema', 'kkykc-pl-thema', 'kkykc-mt-thema'];
  function huidigThema() { var t = document.documentElement.getAttribute('data-theme'); if (t === 'dark' || t === 'light') return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; }
  function themaKnopBalk() { var k = document.getElementById('kkykcThema'); if (!k) return; var d = huidigThema() === 'dark';
    k.textContent = d ? '☀' : '☾'; k.title = d ? 'Lichte modus' : 'Donkere modus'; k.setAttribute('aria-label', k.title); k.setAttribute('aria-pressed', d ? 'true' : 'false'); }
  function zetThema(v) {
    document.documentElement.setAttribute('data-theme', v);
    try { THEMA_SL.forEach(function (k) { localStorage.setItem(k, v); }); } catch (e) {}
    themaKnopBalk(); try { if (typeof window.themaKnop === 'function') window.themaKnop(); } catch (e) {}
  }
  (function () {   /* bij het laden: gekozen thema meteen toepassen en de sleutels van de pagina's gelijkzetten (vóór hun eigen code) */
    try { var v = localStorage.getItem('kkykc-thema'); if (v === 'dark' || v === 'light') { document.documentElement.setAttribute('data-theme', v); THEMA_SL.forEach(function (k) { localStorage.setItem(k, v); }); } } catch (e) {}
  })();
  if (token) planVernieuwen();   /* B3k */
  /* balk zodra de pagina geladen is en na elke aanmelding; op de startpagina eerst enkel de themaknop (de pagina vult de rest na wieBenIk) */
  var opIndex = /^(index\.html)?$/i.test(location.pathname.split('/').pop() || '');
  var auto = function () { KKYKC.balk(opIndex ? { zonderLinks: true } : null); };
  bijAanmelden.push(auto);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();

  /* B4: service worker (sw.js) bewaart enkel de app-bestanden, nooit gegevens. Nieuwe versie online → melding met knop Vernieuwen.
     Herladen enkel in het tabblad waar op Vernieuwen geklikt werd (geen verlies van werk in een ander tabblad, bv. de planner). */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    var gevraagd = false;
    var meld = function (w) {
      if (!w || !navigator.serviceWorker.controller || document.getElementById('kkykcNieuw')) return;
      var d = document.createElement('div'); d.id = 'kkykcNieuw'; d.setAttribute('role', 'status');
      d.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:10000;background:#1f2328;color:#fff;padding:10px 14px;border-radius:10px;font:14px Arial,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.3);max-width:92vw';
      d.textContent = 'Nieuwe versie van de app beschikbaar. ';
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Vernieuwen';
      b.style.cssText = 'margin-left:8px;padding:6px 12px;border-radius:14px;border:0;background:#e8630a;color:#fff;cursor:pointer';
      b.onclick = function () { gevraagd = true; b.disabled = true; w.postMessage('nu'); };
      d.appendChild(b); (document.body || document.documentElement).appendChild(d);
    };
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (gevraagd) location.reload(); });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        if (reg.waiting) meld(reg.waiting);
        reg.addEventListener('updatefound', function () { var w = reg.installing; if (w) w.addEventListener('statechange', function () { if (w.state === 'installed') meld(w); }); });
      }).catch(function () {});
    });
  }
})();

/* V11 (23/12/2026): laadkaarten (skeleton) – de bouw vervangt "Planning laden…" e.d. door .kkykc-skel. Licht en donker, zonder animatie bij 'minder beweging'. */
(function () {
  try {
    if (document.getElementById('kkykcSkelStijl')) return;
    var s = document.createElement('style'); s.id = 'kkykcSkelStijl';
    s.textContent = '.kkykc-skel{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin:14px 0;--sk-a:rgba(0,0,0,.06);--sk-b:rgba(0,0,0,.12)}' +
      ':root[data-theme="dark"] .kkykc-skel{--sk-a:rgba(255,255,255,.06);--sk-b:rgba(255,255,255,.13)}' +
      '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .kkykc-skel{--sk-a:rgba(255,255,255,.06);--sk-b:rgba(255,255,255,.13)}}' +
      '.kkykc-skel i{display:block;height:72px;border-radius:10px;background:linear-gradient(90deg,var(--sk-a) 25%,var(--sk-b) 37%,var(--sk-a) 63%);background-size:400% 100%;animation:kkykcSk 1.4s ease infinite}' +
      '.kkykc-skel .sk1{grid-column:1/-1;height:48px}.kkykc-skel .sk3{grid-column:1/-1;height:140px}' +
      '.kkykc-skel-t{grid-column:1/-1;text-align:center;font-size:13px;opacity:.7}' +
      '@keyframes kkykcSk{0%{background-position:100% 50%}100%{background-position:0 50%}}@media (prefers-reduced-motion:reduce){.kkykc-skel i{animation:none}}';
    (document.head || document.documentElement).appendChild(s);
  } catch (e) {}
})();


/* H5b (23/12/2026): YouTube ingebed zoals de helppagina (I2) – voor de uitleg bij krachtoefeningen (Mijn trainingen, trainersportaal).
   KKYKC.ytId(link) → id van 11 tekens of ''. KKYKC.ytHtml(id, titel) → knop ▶; pas een tik laadt youtube-nocookie.com (vóór de tik geen enkele
   verbinding met YouTube, ook geen miniatuur). Daaronder altijd "Open op YouTube" (terugval als de maker insluiten uitzette). */
(function () {
  if (!window.KKYKC) return;
  var ID = /^[A-Za-z0-9_-]{11}$/;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>'"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]; }); }
  KKYKC.ytId = function (s) {
    s = String(s == null ? '' : s).trim(); if (ID.test(s)) return s;
    var m = s.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtube-nocookie\.com\/embed\/|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#\/].*)?$/);
    return m ? m[1] : '';
  };
  KKYKC.ytHtml = function (id, titel) {
    if (!ID.test(String(id || ''))) return '';
    return '<div class="kkykc-yt"><button type="button" class="kkykc-yt-start" data-yt="' + id + '" data-titel="' + esc(titel) + '" aria-label="Video afspelen: ' + esc(titel) + '">' +
      '<span class="kkykc-yt-d" aria-hidden="true">▶</span><span class="kkykc-yt-k">Afspelen · via YouTube</span></button></div>' +
      '<a class="kkykc-yt-link" href="https://www.youtube.com/watch?v=' + id + '" target="_blank" rel="noopener">Open op YouTube</a>';
  };
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.kkykc-yt-start') : null; if (!b) return;
    var id = b.getAttribute('data-yt'); if (!ID.test(id || '')) return; e.preventDefault();
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1&modestbranding=1';
    f.title = b.getAttribute('data-titel') || 'Video'; f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen'); f.setAttribute('allowfullscreen', '');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    var sp = b.parentNode; sp.textContent = ''; sp.appendChild(f);
  });
  try {
    var s = document.createElement('style'); s.id = 'kkykcYtStijl';
    s.textContent = '.kkykc-yt{position:relative;width:100%;max-width:560px;aspect-ratio:16/9;background:#1f2328;border-radius:10px;overflow:hidden;margin:6px 0 2px}' +
      '.kkykc-yt iframe{position:absolute;inset:0;width:100%;height:100%;border:0}' +
      '.kkykc-yt-start{position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent;color:#fff;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font:14px Arial,sans-serif}' +
      '.kkykc-yt-d{display:flex;align-items:center;justify-content:center;width:56px;height:56px;border-radius:50%;background:#e8630a;font-size:22px;padding-left:4px;box-sizing:border-box}' +
      '.kkykc-yt-start:focus-visible{outline:3px solid #e8630a;outline-offset:-3px}.kkykc-yt-link{font-size:13px}' +
      '@media print{.kkykc-yt,.kkykc-yt-link{display:none!important}}';
    (document.head || document.documentElement).appendChild(s);
  } catch (e) {}
})();

/* M (27/12/2026): gevoel als meter van 5 blokjes (kleur + cijfer, ook leesbaar zonder kleur) en RPE als label vanaf 8.
   Zelfde schaal als gevoel_schaal in het dashboard (formulier: 😫 1 · 🙁 2 · 😐 3 · 🙂 4 · 😄 5; ook X/XX/XXX en woorden).
   Gebruik: KKYKC.gevoel.meter(ruw) → html (leeg als er niets is) · KKYKC.gevoel.score(ruw) → 1–5 of null · KKYKC.gevoel.rpe(ruw) → html. */
(function () {
  if (!window.KKYKC) return;
  var SCH = { 'X': 1, 'XX': 3, 'XXX': 5, '😫': 1, '🙁': 2, '😐': 3, '🙂': 4, '😄': 5, 'zeer zwak': 1, 'zwak': 2, 'normaal': 3, 'sterk': 4, 'zeer sterk': 5 };
  var WOORD = ['', 'zeer zwak', 'zwak', 'normaal', 'sterk', 'zeer sterk'];
  var EXTRA = { '😕': 2, '☹': 2, '😞': 1, '😩': 1, '😑': 3, '😊': 4, '😀': 5, '😁': 5, '😃': 5 };   /* veelvoorkomende varianten (oude invoer, andere toestellen) */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>'"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]; }); }
  function stijl() {
    if (document.getElementById('kkykcGvStijl')) return; var s = document.createElement('style'); s.id = 'kkykcGvStijl';
    s.textContent = '.kkykc-gv{display:inline-flex;align-items:center;gap:5px;white-space:nowrap;vertical-align:middle}.kkykc-gv b{font-weight:bold;font-size:12.5px}' +
      '.kkykc-gv>span{display:inline-flex;gap:2px}.kkykc-gv i{display:inline-block;width:8px;height:12px;border-radius:2px;background:rgba(128,128,128,.28)}' +
      '.kkykc-gv.s1 i.on,.kkykc-gv.s2 i.on{background:#D64535}.kkykc-gv.s3 i.on{background:#8C8C8C}.kkykc-gv.s4 i.on,.kkykc-gv.s5 i.on{background:#3E9B4F}' +
      '.kkykc-gv.s1 b,.kkykc-gv.s2 b{color:#D64535}.kkykc-gv.s4 b,.kkykc-gv.s5 b{color:#3E9B4F}' +
      '.kkykc-rpe{display:inline-block;padding:0 6px;border-radius:8px;font-weight:bold;white-space:nowrap}.kkykc-rpe.r8{background:rgba(232,140,0,.2);color:#B86A00}.kkykc-rpe.r9{background:rgba(214,69,53,.18);color:#C0392B}' +
      '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .kkykc-rpe.r8{color:#F0B050}:root:not([data-theme="light"]) .kkykc-rpe.r9{color:#F08A7E}}' +
      ':root[data-theme="dark"] .kkykc-rpe.r8{color:#F0B050}:root[data-theme="dark"] .kkykc-rpe.r9{color:#F08A7E}' +
      '@media print{.kkykc-gv i{border:1px solid #888}.kkykc-gv i.on{background:#444!important}}';
    (document.head || document.documentElement).appendChild(s);
  }
  function score(ruw) {
    var k = String(ruw == null ? '' : ruw).replace(/\uFE0F/g, '').trim(); if (!k) return null;
    var n = Number(k.replace(',', '.')); if (isFinite(n) && n >= 1 && n <= 5 && /^\d/.test(k)) return Math.round(n);
    if (SCH[k] != null) return SCH[k]; if (SCH[k.toUpperCase()] != null) return SCH[k.toUpperCase()];
    var l = k.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(); if (SCH[l] != null) return SCH[l];
    for (var e in SCH) if (!/^[\x00-\x7f]*$/.test(e) && k.indexOf(e) >= 0) return SCH[e];
    for (var x in EXTRA) if (k.indexOf(x) >= 0) return EXTRA[x];
    return null;
  }
  function meter(ruw) {
    var s = score(ruw); if (s == null) return ruw ? esc(ruw) : ''; stijl();
    var b = ''; for (var i = 1; i <= 5; i++) b += '<i' + (i <= s ? ' class="on"' : '') + '></i>';
    return '<span class="kkykc-gv s' + s + '" role="img" aria-label="gevoel ' + s + ' van 5 (' + WOORD[s] + ')" title="gevoel ' + s + '/5 · ' + WOORD[s] + (ruw ? ' · ' + esc(ruw) : '') + '"><span aria-hidden="true">' + b + '</span><b aria-hidden="true">' + s + '/5</b></span>';
  }
  function rpe(ruw) {
    var t = String(ruw == null ? '' : ruw).trim(); if (!t) return ''; var n = Number(t.replace(',', '.'));
    if (!isFinite(n) || n < 8) return 'RPE ' + esc(t); stijl();
    return '<span class="kkykc-rpe ' + (n >= 9 ? 'r9' : 'r8') + '" title="RPE ' + esc(t) + ': ' + (n >= 9 ? 'zeer zwaar' : 'zwaar') + '">RPE ' + esc(t) + '</span>';
  }
  KKYKC.gevoel = { score: score, meter: meter, rpe: rpe };
})();
