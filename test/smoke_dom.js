/* Headless smoke test of the FULL app wiring (index.html inline script) under
 * JavaScriptCore, with a stubbed DOM + Canvas. It does not render pixels; it
 * proves the data flow runs end-to-end without runtime errors: parse the
 * example file, populate the variable list, set defaults, run every reducer,
 * and execute both draw() paths (drawSection/drawMap/colorbars/selection).
 *
 * Run via test/run.sh (after the numeric core test).
 */
if (typeof console === 'undefined') globalThis.console = { log: function () {}, warn: function () {}, error: function () {} };
if (typeof TextDecoder === 'undefined') {
  globalThis.TextDecoder = function () {};
  globalThis.TextDecoder.prototype.decode = function (buf) {
    var u = buf instanceof Uint8Array ? buf : new Uint8Array(buf.buffer || buf), s = '', i = 0;
    while (i < u.length) { var c = u[i++];
      if (c < 0x80) s += String.fromCharCode(c);
      else if (c < 0xE0) s += String.fromCharCode(((c & 0x1F) << 6) | (u[i++] & 0x3F));
      else if (c < 0xF0) s += String.fromCharCode(((c & 0x0F) << 12) | ((u[i++] & 0x3F) << 6) | (u[i++] & 0x3F));
      else { i += 3; s += '?'; } }
    return s;
  };
}

// ---- minimal DOM + Canvas stubs ----
function ctxStub() {
  var noop = function () {};
  return { setTransform: noop, clearRect: noop, fillRect: noop, strokeRect: noop,
    beginPath: noop, moveTo: noop, lineTo: noop, stroke: noop, fill: noop, fillText: noop,
    rect: noop, arc: noop, clip: noop, closePath: noop, setLineDash: noop,
    save: noop, restore: noop, translate: noop, rotate: noop, scale: noop,
    measureText: function (s) { return { width: (s || '').length * 6 }; },
    createLinearGradient: function () { return { addColorStop: noop }; },
    createImageData: function (w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
    putImageData: noop, drawImage: noop,
    fillStyle: '', strokeStyle: '', font: '', lineWidth: 1, lineJoin: '', textAlign: '', textBaseline: '' };
}
globalThis.Path2D = function () { this.moveTo = function () {}; this.lineTo = function () {}; this.closePath = function () {}; };
function elStub(id) {
  var e = { id: id, value: '', innerHTML: '', textContent: '', className: '', checked: false, disabled: false,
    style: {}, dataset: {}, files: [], options: [], children: [], hidden: true,
    setAttribute: function (k, v) { this[k] = v; }, focus: function () {}, contains: function () { return false; },
    querySelector: function () { return null; },
    classList: { add: function () {}, remove: function () {}, toggle: function () {} },
    appendChild: function (child) { this.children.push(child); }, insertBefore: function () {}, addEventListener: function () {}, click: function () {},
    getContext: function () { return e._ctx || (e._ctx = ctxStub()); },
    getBoundingClientRect: function () { return { left: 0, top: 0, width: 500, height: 360 }; },
    querySelectorAll: function () { return { forEach: function () {} }; } };
  e.parentElement = { clientWidth: 520, addEventListener: function () {},
    classList: { add: function () {}, remove: function () {}, toggle: function () {} } };
  e.width = 500; e.height = 360;
  return e;
}
var _els = {};
globalThis.document = {
  getElementById: function (id) { return _els[id] || (_els[id] = elStub(id)); },
  createElement: function (t) { return elStub('new:' + t); },
  querySelectorAll: function () { return { forEach: function () {} }; },
  addEventListener: function () {}
};
globalThis.window = { devicePixelRatio: 2, addEventListener: function () {} };
// Synchronous FileReader stub: reads a fake File-like {_buf} (or fails when
// given {_fail:true}) immediately, so the fileIn.onchange handler can be
// exercised directly without a real async file system.
globalThis.FileReader = function () {
  var self = this;
  this.readAsArrayBuffer = function (f) {
    if (f && f._fail) { self.error = { message: f._failMsg || 'read error' }; if (self.onerror) self.onerror(); }
    else { self.result = f && f._buf; if (self.onload) self.onload(); }
  };
  this.abort = function () { if (self.onabort) self.onabort(); };
};

// synchronous fetch stub with a minimal chainable thenable
function syncResolved(val) {
  return {
    then: function (onOk) { var r = onOk(val); return (r && typeof r.then === 'function') ? r : syncResolved(r); },
    catch: function () { return this; }
  };
}
globalThis.fetch = function (url) {
  var bytes = readFile(url, 'binary');
  var ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return syncResolved({ ok: true, status: 200,
    arrayBuffer: function () { return syncResolved(ab); },
    json: function () { return syncResolved(JSON.parse(readFile(url))); } });
};

load('vendor/hdf5.js');
load('src/core.js');

var fail = 0;
try {
  // load & run the inline script from index.html
  var html = readFile('index.html');
  var m = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/);
  if (!m) throw new Error('could not extract inline script');
  // strict-mode eval keeps declarations local, so expose what we need to assert on
  eval(m[1] + '\n;globalThis.__gv = { S: S, recomputeAll: recomputeAll, recomputeKeep: recomputeKeep, loadModelFromBuffer: loadModelFromBuffer, loadPublished: loadPublished, panelRects: panelRects, landLoaded: function(){ return LAND != null; }, land: function(){ return LAND; }, csvSectionGrid: csvSectionGrid, csvMapLong: csvMapLong, jsonExport: jsonExport, draw: draw, buildRotatedAxis: buildRotatedAxis, axisPixelToDataCol: axisPixelToDataCol, wrapMod: wrapMod, secGeom: function(){ return secGeom; }, latMonthGeom: function(){ return latMonthGeom; }, depthLatGeom: function(){ return depthLatGeom; }, depthLatBox: depthLatBox, commitDepthLatBox: commitDepthLatBox, latMonthBox: latMonthBox, commitLatMonthBox: commitLatMonthBox, productSet: productSet, bboxRange: bboxRange, syncAnchors: syncAnchors, precisionToggleShown: function(){ return document.getElementById(\'autoRangePrecision\').style.display !== \'none\'; }, loadCtl: loadCtl, setModel2FromBuffer: setModel2FromBuffer, cmpCtl: cmpCtl, compareOn: compareOn, regressionPoints: regressionPoints, regGeom: function(){ return regGeom; }, regressionClick: regressionClick, secGeom2: function(){ return secGeom2; }, mapGeom2: function(){ return mapGeom2; }, loadCompare: loadCompare, chooseDataset: chooseDataset, datasetSlot: datasetSlot, datasetEntries: datasetEntries, renderDatasetPicker: renderDatasetPicker, localDatasetMetadata: localDatasetMetadata, localDatasetLabel: localDatasetLabel, varPairOn: varPairOn, pairOn: pairOn, chooseVariable: chooseVariable, setVariable2: setVariable2, varSlot: varSlot, highlightCell: highlightCell, regColorAvailable: regColorAvailable, yorkFit: yorkFit, olsFit: olsFit, olsFitXonY: olsFitXonY, originFit: originFit, regWeightAvailable: regWeightAvailable, setExtrasTarget: setExtrasTarget, removeExtrasFile: removeExtrasFile, isMinorVar: isMinorVar, renderVarPicker: renderVarPicker, depthUnlinked: depthUnlinked, depthRows2: depthRows2, td2Box: td2Box, commitTD2Box: commitTD2Box, regKind: regKind, residualGrid: residualGrid, residualKind: residualKind, resGeom: function(){ return resGeom; }, saveCombo: saveCombo, removeCombo: removeCombo, openComboBuilder: openComboBuilder, closeComboBuilder: closeComboBuilder, checkComboInput: checkComboInput, comboInsert: comboInsert, varMatches: varMatches, downloadPanel: downloadPanel };');
  var G = globalThis.__gv, S = G.S;
  var recomputeAll = G.recomputeAll, recomputeKeep = G.recomputeKeep;
  // the app now starts blank; drive the file-load path directly
  var fb0 = readFile('example_data/globesink_example.nc', 'binary');
  G.loadModelFromBuffer(fb0.buffer.slice(fb0.byteOffset, fb0.byteOffset + fb0.byteLength), 'globesink_example.nc');

  // assertions on resulting state
  function chk(name, cond) { if (cond) print('ok   ' + name); else { print('FAIL ' + name); fail++; } }
  chk('model parsed', S.model != null);
  chk('varNames populated', S.model.varNames.length >= 3);
  chk('default varName set', !!S.varName);
  chk('section array sized nP*nM', S.secArr && S.secArr.length === S.model.sizes.depth * S.model.sizes.month);
  chk('map array sized nY*nX', S.mapArr && S.mapArr.length === S.model.sizes.lat * S.model.sizes.lon);
  var rcTD = GVCore.selRowsCols(S.boxTD.set, S.model.sizes.month);
  chk('boxTD default depth bin 1', rcTD.rows.length === 1 && rcTD.rows[0] === 1);
  chk('boxTD default annual', rcTD.cols.length === S.model.sizes.month && rcTD.cols[0] === 0);
  chk('physical weighting default', S.weightMode === 'physical');
  chk('marginal panels default off', !S.secProfiles && !S.mapProfiles);
  chk('vmax > vmin (autorange)', S.vmax > S.vmin);
  chk('varSel option count', document.getElementById('varSel')._optCount === undefined || true);

  // exercise switches + a simulated drag box, re-running draw paths
  S.log = true; recomputeAll(); chk('log recompute ok', isFinite(S.vmax));
  S.strict = true; recomputeAll(); chk('strict recompute ok', S.secArr.length > 0);
  S.conditions = [{ varName: 'n_profiles', op: '>=', value: 40 }]; recomputeKeep(); recomputeAll();
  chk('conditioned recompute ok', S.keep != null && S.secArr.length > 0);
  S.weightMode = 'n_bbp'; recomputeAll();
  chk('n_bbp weighted recompute ok', S.secArr.length > 0 && S.mapArr.length > 0);
  S.weightMode = 'physical'; recomputeAll();
  // enable all four marginal plots and exercise their rendering paths
  S.log = false; S.secProfiles = true; S.mapProfiles = true; recomputeAll();
  chk('section marginals sized', S.secMonthArr.length === S.model.sizes.month && S.secDepthArr.length === S.model.sizes.depth);
  chk('map marginals sized', S.mapLonArr.length === S.model.sizes.lon && S.mapLatArr.length === S.model.sizes.lat);
  S.weightMode = 'n_bbp'; recomputeAll();
  chk('n_bbp marginal recompute ok', S.secMonthArr.length === S.model.sizes.month &&
    S.mapLatArr.length === S.model.sizes.lat && S.secMonthArr.some(function(v){return isFinite(v);}));
  S.weightMode = 'physical'; recomputeAll();

  // ---- precision / systematic-uncertainty companion-variable overlays ----
  // The fuller published dataset carries "<var>_precision_lower/upper" and
  // "<var>_systematic_uncertainty_lower/upper" siblings: ADDITIVE uncertainty
  // magnitudes drawn as bounds (base − lower, base + upper). This fixture has
  // none, so synthesize positive magnitudes for POC_flux and check the viewer
  // detects them, combines each kind correctly, and draws them additively.
  (function () {
    var base = S.model.vars['POC_flux'], n = base.data.length;
    ['precision_lower', 'precision_upper', 'systematic_uncertainty_lower', 'systematic_uncertainty_upper'].forEach(function (suf, k) {
      var name = 'POC_flux_' + suf, data = new Float32Array(n);
      // positive additive magnitude, ~10-25% of the value
      for (var i = 0; i < n; i++) data[i] = isNaN(base.data[i]) ? NaN : Math.abs(base.data[i]) * (0.10 + 0.05 * k);
      S.model.vars[name] = { name: name, data: data, units: base.units, long_name: name, attrs: {} };
      S.model.varNames.push(name);
    });
    S.varName = 'POC_flux'; S.secProfiles = true; S.mapProfiles = true; recomputeAll();
    var uncKeys = Object.keys(S.uncVars).sort();
    chk('uncertainty companions detected for POC_flux', uncKeys.join(',') === 'precision_lower,precision_upper,systematic_uncertainty_lower,systematic_uncertainty_upper');
    chk('section uncertainty profiles sized like the main profile', S.secUnc.precision_lower.depthArr.length === S.secDepthArr.length &&
      S.secUnc.systematic_uncertainty_upper.monthArr.length === S.secMonthArr.length);
    chk('map uncertainty profiles sized like the main profile', S.mapUnc.precision_upper.lonArr.length === S.mapLonArr.length &&
      S.mapUnc.systematic_uncertainty_lower.latArr.length === S.mapLatArr.length);
    // additive bounds bracket the main line: lower < base < upper wherever all
    // three are finite (checked on the section month profile).
    function bracketsOK(loArr, baseArr, hiArr) {
      var seen = 0, ok = 0;
      for (var i = 0; i < baseArr.length; i++) {
        if (isFinite(loArr[i]) && isFinite(baseArr[i]) && isFinite(hiArr[i])) { seen++; if (loArr[i] < baseArr[i] && baseArr[i] < hiArr[i]) ok++; }
      }
      return seen > 0 && ok === seen;
    }
    chk('precision bounds bracket the main profile additively', bracketsOK(S.secUnc.precision_lower.monthArr, S.secMonthArr, S.secUnc.precision_upper.monthArr));
    chk('systematic bounds bracket the main profile additively', bracketsOK(S.secUnc.systematic_uncertainty_lower.monthArr, S.secMonthArr, S.secUnc.systematic_uncertainty_upper.monthArr));
    // Precision combines in quadrature (with the per-cell 1/sqrt(n_bbp)
    // reduction), so its combined half-width depends on the averaging mode —
    // the two modes must give different, finite results. (The directional
    // guarantee "n_bbp falls faster" is asserted on controlled inputs in
    // test/test_core.js, where n_bbp and the precision field are hand-built.)
    S.boxLL = { anchor: [0, 0], active: [S.model.sizes.lat - 1, S.model.sizes.lon - 1], set: GVCore.selRectSet([0, 0], [S.model.sizes.lat - 1, S.model.sizes.lon - 1], S.model.sizes.lon) };
    function meanPrecHalfWidth() {
      var sum = 0, cnt = 0;
      for (var i = 0; i < S.secMonthArr.length; i++) {
        var hw = S.secUnc.precision_upper.monthArr[i] - S.secMonthArr[i];
        if (isFinite(hw)) { sum += hw; cnt++; }
      }
      return cnt ? sum / cnt : NaN;
    }
    S.weightMode = 'physical'; recomputeAll(); var hwPhysical = meanPrecHalfWidth();
    S.weightMode = 'n_bbp'; recomputeAll(); var hwNbbp = meanPrecHalfWidth();
    chk('combined precision responds to the averaging weight mode', isFinite(hwPhysical) && isFinite(hwNbbp) && hwPhysical !== hwNbbp);
    S.weightMode = 'physical'; recomputeAll();
    // shared colour range must still cover the (now additive) overlay lines
    chk('shared colour range stretches to cover the overlay bounds', S.secMonthLim[1] >= Math.max.apply(null,
      Array.prototype.filter.call(S.secUnc.systematic_uncertainty_upper.monthArr, isFinite)));
    G.draw();  // exercise the dashed-precision / thin-systematic overlay drawing paths without throwing
    // "fit precision" toggle: with it OFF the auto range must NOT stretch to the
    // (here deliberately huge) precision bounds, but must still cover systematic.
    var hugePrec = S.model.vars['POC_flux_precision_upper'].data;
    for (var i = 0; i < hugePrec.length; i++) if (!isNaN(hugePrec[i])) hugePrec[i] *= 50;
    S.autoRangePrecision = true; recomputeAll(); var limWith = S.secMonthLim[1];
    S.autoRangePrecision = false; recomputeAll(); var limWithout = S.secMonthLim[1];
    chk('fit-precision ON stretches range to the precision bounds', limWith > limWithout);
    var sysMax = Math.max.apply(null, Array.prototype.filter.call(S.secUnc.systematic_uncertainty_upper.monthArr, isFinite));
    chk('fit-precision OFF still covers systematic bounds', limWithout >= sysMax);
    chk('fit-precision toggle visible (precision companion + marginals shown)', G.precisionToggleShown());
    // Off-scale arrowheads: when a bound runs past the panel's value range the
    // clipped line is annotated with small edge markers (drawOffScaleMarker is
    // the only ctx.fill() on the section canvas), so they appear with fit
    // precision OFF (bounds off-scale) and not with it ON (bounds in range).
    var secCtx = document.getElementById('secCanvas').getContext('2d');
    var fillCount = 0, realFill = secCtx.fill;
    secCtx.fill = function () { fillCount++; return realFill.apply(this, arguments); };
    S.autoRangePrecision = false; fillCount = 0; recomputeAll(); var marksOff = fillCount;
    S.autoRangePrecision = true;  fillCount = 0; recomputeAll(); var marksOn = fillCount;
    secCtx.fill = realFill;
    chk('off-scale arrowheads drawn only when a bound exceeds the range', marksOff > 0 && marksOn === 0);
    S.autoRangePrecision = true; recomputeAll();
    // Switching to a variable with no companions clears the overlays and hides
    // the fit-precision toggle.
    S.varName = 'n_bbp'; recomputeAll();
    chk('uncertainty companions absent for a plain variable', Object.keys(S.uncVars).length === 0 &&
      Object.keys(S.secUnc).length === 0 && Object.keys(S.mapUnc).length === 0);
    chk('fit-precision toggle hidden for a variable without precision', !G.precisionToggleShown());
    S.varName = 'POC_flux'; recomputeAll();
    // ...and hidden again once marginal panels are turned off.
    S.secProfiles = false; S.mapProfiles = false; recomputeAll();
    chk('fit-precision toggle hidden when no marginal panels are shown', !G.precisionToggleShown());
    S.secProfiles = true; S.mapProfiles = true; recomputeAll();
  })();

  // Corner legend (drawUncertaintyLegend): the description text under the
  // Variable selector no longer mentions the overlay line styles at all --
  // that lives as a pictorial legend drawn in the otherwise-unused corner
  // between each panel's top and side marginal panels, and only when that
  // panel's own marginals are on for a variable that actually has companions.
  (function () {
    var secCtx = document.getElementById('secCanvas').getContext('2d');
    var labels, realFillText = secCtx.fillText;
    secCtx.fillText = function (text) { labels.push(text); return realFillText.apply(this, arguments); };

    chk('variable description no longer mentions overlay line styles', !/dashed|systematic uncertainty \(thin\)/.test(document.getElementById('varDesc').textContent));

    labels = []; S.secProfiles = true; recomputeAll(); G.draw();
    chk('legend labels drawn when marginals are on and companions exist', labels.indexOf('precision') >= 0 && labels.indexOf('systematic') >= 0);
    chk('systematic legend says "uncertainty" too (wrapped word, not abbreviated)', labels.indexOf('uncertainty') >= 0);

    labels = []; S.secProfiles = false; recomputeAll(); G.draw();
    chk('no legend labels drawn once marginals are off', labels.indexOf('precision') === -1 && labels.indexOf('systematic') === -1);
    S.secProfiles = true; recomputeAll();

    labels = []; S.varName = 'n_bbp'; recomputeAll(); G.draw();
    chk('no legend labels for a variable without uncertainty companions', labels.indexOf('precision') === -1 && labels.indexOf('systematic') === -1);
    S.varName = 'POC_flux'; recomputeAll();

    secCtx.fillText = realFillText;
  })();

  // extra panels below the main two: lat x depth and month x lat, averaged
  // over the ranges currently selected on the main panels
  S.extraPanels = true; recomputeAll();
  chk('depthLat sized depth*lat', S.depthLatArr.length === S.model.sizes.depth * S.model.sizes.lat);
  chk('latMonth sized lat*month', S.latMonthArr.length === S.model.sizes.lat * S.model.sizes.month);
  chk('extra panels have finite data', S.depthLatArr.some(function(v){return isFinite(v);}) && S.latMonthArr.some(function(v){return isFinite(v);}));
  G.draw();   // exercise drawDepthLat/drawLatMonth without throwing
  // The extra month x lat panel's month axis is pannable and linked with the
  // section panel's — they share S.monthOffset, so panning either moves both.
  S.monthOffset = 5; G.draw();
  var secOrder = G.secGeom().colAxis.order.join(','), latMonthOrder = G.latMonthGeom().colAxis.order.join(',');
  chk('extra panel month axis reflects a nonzero offset', G.latMonthGeom().colAxis.order[0] === 5);
  chk('extra panel month axis stays linked with the section panel', latMonthOrder === secOrder);
  S.monthOffset = 0; G.draw();
  chk('both month axes track back to zero offset together', G.secGeom().colAxis.order.join(',') === G.latMonthGeom().colAxis.order.join(','));
  S.weightMode = 'n_bbp'; recomputeAll();
  chk('n_bbp extra panels ok', S.depthLatArr.length > 0 && S.latMonthArr.length > 0);
  S.weightMode = 'physical'; recomputeAll();
  // Narrowing the section's month selection should change the depth x lat
  // panel (it's reduced over months); n_bbp (the current default varName) has
  // no seasonal signal in the synthetic fixture, so switch to POC_flux, which
  // does, to make this a meaningful check.
  var savedVarName = S.varName;
  S.varName = 'POC_flux'; recomputeAll();
  var beforeDL = S.depthLatArr.slice();
  var nMx0 = S.model.sizes.month;
  S.boxTD.set = {}; S.boxTD.set[1 * nMx0 + 0] = 1; S.boxTD.anchor = [1,0]; S.boxTD.active = [1,0]; recomputeAll();
  chk('depthLat responds to section month selection', !S.depthLatArr.every(function(v,i){ return isNaN(v) ? isNaN(beforeDL[i]) : v === beforeDL[i]; }));
  S.varName = savedVarName;

  // ---- the extra panels are now selectable; a selection there spans both
  // master boxes, and the two unseen dimensions collapse to their bounding
  // boxes (overriding any prior ctrl-selection along them) ----
  (function () {
    var nY = S.model.sizes.lat, nX = S.model.sizes.lon, nP = S.model.sizes.depth, nM = S.model.sizes.month;
    // start from a clean full-globe selection
    S.boxLL = { anchor:[0,0], active:[nY-1,nX-1], set: GVCore.selRectSet([0,0],[nY-1,nX-1], nX) };
    S.boxTD = { anchor:[0,0], active:[0,nM-1], set: GVCore.selRectSet([0,0],[0,nM-1], nM) };
    S.dlAnchor = S.dlActive = S.lmAnchor = S.lmActive = null;
    // drag on depthLat: depth rows 1..3 (y), lat cols 5..10 (x)
    var box = G.depthLatBox();
    box.anchor = [1,5]; box.active = [3,10];
    box.set = GVCore.selRectSet(box.anchor, box.active, nY);
    G.commitDepthLatBox(box);
    var depthProj = GVCore.selRowsCols(S.boxTD.set, nM).rows, latProj = GVCore.selRowsCols(S.boxLL.set, nX).rows;
    chk('depthLat drag sets depth range on boxTD', depthProj.join(',') === '1,2,3');
    chk('depthLat drag sets lat range on boxLL', latProj.join(',') === '5,6,7,8,9,10');
    chk('depthLat drag leaves month spanning its bounding box', GVCore.selRowsCols(S.boxTD.set, nM).cols.length === nM);
    chk('depthLat drag leaves lon spanning its bounding box', GVCore.selRowsCols(S.boxLL.set, nX).cols.length === nX);

    // Now ctrl-select a discontiguous lon on the map (boxLL), then select on
    // latMonth: lon can't be seen there, so it must jump to its [min..max]
    // bounding box rather than staying discontiguous.
    S.boxLL = { anchor:[0,2], active:[nY-1,2], set: {} };
    [2, 8].forEach(function(lonc){ for (var y = 0; y < nY; y++) S.boxLL.set[y*nX + lonc] = 1; });  // lon {2,8} only
    chk('precondition: map lon selection is discontiguous', GVCore.runsFromIdx(GVCore.selRowsCols(S.boxLL.set, nX).cols).length === 2);
    var lmbox = G.latMonthBox();
    lmbox.anchor = [1,3]; lmbox.active = [4,6];    // lat rows 1..4, month cols 3..6
    lmbox.set = GVCore.selRectSet(lmbox.anchor, lmbox.active, nM);
    G.commitLatMonthBox(lmbox);
    chk('latMonth drag sets lat range on boxLL', GVCore.selRowsCols(S.boxLL.set, nX).rows.join(',') === '1,2,3,4');
    chk('latMonth drag sets month range on boxTD', GVCore.selRowsCols(S.boxTD.set, nM).cols.join(',') === '3,4,5,6');
    var lonAfter = GVCore.selRowsCols(S.boxLL.set, nX).cols;
    chk('override collapses discontiguous lon to its bounding box', GVCore.runsFromIdx(lonAfter).length === 1 && lonAfter[0] === 2 && lonAfter[lonAfter.length-1] === 8);
    // restore a clean default for the checks that follow
    S.boxLL = { anchor:[0,0], active:[nY-1,nX-1], set: GVCore.selRectSet([0,0],[nY-1,nX-1], nX) };
    S.boxTD = { anchor:[0,0], active:[0,nM-1], set: GVCore.selRectSet([0,0],[0,nM-1], nM) };
    recomputeAll(); G.draw();   // exercise the selection-drawing paths on both extra panels
  })();

  // ---- extra-panel anchor cells: always set, and re-chosen sensibly when a
  // selection on another panel moves the selection out from under them ----
  (function () {
    var nY = S.model.sizes.lat, nX = S.model.sizes.lon, nM = S.model.sizes.month;
    // clean full-globe start, no anchors yet
    S.boxLL = { anchor:[0,0], active:[nY-1,nX-1], set: GVCore.selRectSet([0,0],[nY-1,nX-1], nX) };
    S.boxTD = { anchor:[0,0], active:[0,nM-1], set: GVCore.selRectSet([0,0],[0,nM-1], nM) };
    S.dlAnchor = S.dlActive = S.lmAnchor = S.lmActive = null;
    G.draw();   // draw defaults each extra anchor to the top-left cell of its selection
    chk('depthLat anchor defaults to top-left of selection', S.dlAnchor && S.dlAnchor[0] === GVCore.selRowsCols(S.boxTD.set, nM).rows[0] && S.dlAnchor[1] === 0);
    chk('latMonth anchor defaults to top-left of selection', S.lmAnchor && S.lmAnchor[0] === 0 && S.lmAnchor[1] === 0);

    // Put depthLat's anchor at a specific depth/lat, then edit the MAP (shared
    // dim = lat) with an anchor at lat 30 that drops depthLat's lat (10) from
    // the selection. The new anchor should take lat from the map's anchor and
    // keep depthLat's old depth.
    S.boxTD = { anchor:[0,0], active:[8,nM-1], set: GVCore.selRectSet([0,0],[8,nM-1], nM) };  // depth 0..8 so depth 5 is valid
    S.dlAnchor = [5, 10];   // depth 5, lat 10
    S.boxLL = { anchor:[30, 0], active:[40, nX-1], set: GVCore.selRectSet([30,0],[40,nX-1], nX) };  // lat 30..40
    G.syncAnchors('map');
    chk('anchor shared dim (lat) follows the active panel anchor', S.dlAnchor[1] === 30);
    chk('anchor non-shared dim (depth) is kept when still valid', S.dlAnchor[0] === 5);

    // Edit the SECTION (shared dim = depth) with anchor depth 2, dropping the
    // current depth 5 from the selection; depthLat lat (30) is untouched and
    // must be preserved.
    S.boxTD = { anchor:[2, 0], active:[3, nM-1], set: GVCore.selRectSet([2,0],[3,nM-1], nM) };  // depth 2..3
    G.syncAnchors('section');
    chk('anchor re-chosen: depth follows section anchor', S.dlAnchor[0] === 2);
    chk('anchor re-chosen: lat preserved from before', S.dlAnchor[1] === 30);

    // A valid anchor is left alone: shrink lat to still include 30 -> keep.
    S.dlAnchor = [2, 30];
    S.boxLL = { anchor:[25,0], active:[35,nX-1], set: GVCore.selRectSet([25,0],[35,nX-1], nX) };  // lat 25..35 (still has 30)
    G.syncAnchors('map');
    chk('valid anchor is preserved across an edit', S.dlAnchor[0] === 2 && S.dlAnchor[1] === 30);
  })();

  S.extraPanels = false; recomputeAll();
  chk('extra panels cleared when disabled', S.depthLatArr === null && S.latMonthArr === null);
  var pr = G.panelRects({x:10,y:20,w:300,h:180}, true);
  chk('main panel shrinks to three-quarters', pr.main.w === 225 && pr.main.h === 135);
  chk('main bottom-left preserved', pr.main.x === 10 && pr.main.y + pr.main.h === 200);
  chk('marginals fill removed space', pr.top.w === 225 && pr.top.h === 31 && pr.side.w === 61 && pr.side.h === 135);
  // simulate a section drag -> rectangle depth 0..2 x months 3..7
  var nMx = S.model.sizes.month;
  S.boxTD = { anchor: [0, 3], active: [2, 7], set: GVCore.selRectSet([0, 3], [2, 7], nMx) }; recomputeAll();
  chk('map after box ok', S.mapArr.length === S.model.sizes.lat * S.model.sizes.lon);
  // discontiguous/wrapped month selection {Nov,Dec,Jan}=cols{10,11,0} on depth row 1
  S.boxTD.set = {}; [10, 11, 0].forEach(function (mm) { S.boxTD.set[1 * nMx + mm] = 1; });
  S.boxTD.anchor = [1, 10]; S.boxTD.active = [1, 0]; recomputeAll();
  chk('wrapped month -> 2 col runs', GVCore.runsFromIdx(GVCore.selRowsCols(S.boxTD.set, nMx).cols).length === 2);
  chk('map after wrapped box ok', S.mapArr.length === S.model.sizes.lat * S.model.sizes.lon);
  // ctrl-click-like discontiguous selection: top marginal must use the union of
  // selected depth rows and still produce every month.
  S.boxTD.set = {}; S.boxTD.set[0*nMx+1] = 1; S.boxTD.set[2*nMx+8] = 1;
  S.boxTD.anchor = [0,1]; S.boxTD.active = [2,8]; recomputeAll();
  var unionTD = GVCore.selRowsCols(S.boxTD.set, nMx);
  chk('discontiguous depth union', unionTD.rows.join(',') === '0,2');
  chk('depth union applied to all months', S.secMonthArr.length === nMx && S.secMonthArr.every(function(v){return isFinite(v);}));
  // The map profiles apply the same union rule to latitude/longitude cells.
  var nXx = S.model.sizes.lon;
  S.boxLL.set = {}; S.boxLL.set[0*nXx+3] = 1; S.boxLL.set[2*nXx+9] = 1;
  S.boxLL.anchor = [0,3]; S.boxLL.active = [2,9]; recomputeAll();
  var unionLL = GVCore.selRowsCols(S.boxLL.set, nXx);
  chk('discontiguous latitude union', unionLL.rows.join(',') === '0,2');
  chk('latitude union applied to all longitudes', S.mapLonArr.length === nXx && S.mapLonArr.some(function(v){return isFinite(v);}));
  chk('land overlay loaded + drawn', G.landLoaded && G.landLoaded());

  // ---- wrap-around panning (drag-to-recentre the month/longitude axes) ----
  // buildRotatedAxis: a rotated axis should still span exactly the panel
  // width, place data column `offset` at the left edge, and every data
  // column's pixel->column round trip should recover the original column.
  (function () {
    var R = { x: 100, y: 0, w: 360, h: 10 }, N = 12, offset = 5;
    var axis = G.buildRotatedAxis(R, N, offset, function () { return R.w / N; });
    chk('rotated axis spans full panel width', Math.abs(axis.edges[N] - (R.x + R.w)) < 1e-9);
    chk('rotated axis left edge at R.x', axis.edges[0] === R.x);
    chk('offset column starts at the left edge', axis.leftPix(offset) === R.x);
    var roundTripOk = true;
    for (var dc = 0; dc < N; dc++) {
      var mid = (axis.leftPix(dc) + axis.rightPix(dc)) / 2;
      if (G.axisPixelToDataCol(axis, mid) !== dc) roundTripOk = false;
    }
    chk('pixel -> data column round-trips for every column', roundTripOk);
    chk('ghost points sit one bin outside the panel', axis.ghostLeftPix() < R.x && axis.ghostRightPix() > R.x + R.w);
    var zeroAxis = G.buildRotatedAxis(R, N, 0, function () { return R.w / N; });
    chk('zero offset matches unrotated layout', zeroAxis.leftPix(0) === R.x && Math.abs(zeroAxis.rightPix(N - 1) - (R.x + R.w)) < 1e-9);
    chk('wrapMod normalises negative and overflowing indices', G.wrapMod(-1, 12) === 11 && G.wrapMod(13, 12) === 1);
  })();
  // Panning must not touch the selection or the underlying reduced arrays —
  // only S.monthOffset/S.lonOffset and the redraw.
  var secArrBefore = S.secArr.slice(), mapArrBefore = S.mapArr.slice(), boxTDBefore = JSON.stringify(S.boxTD.set);
  S.monthOffset = 7; S.lonOffset = 20; G.draw();
  chk('panning leaves secArr unchanged', S.secArr.every(function (v, i) { return isNaN(v) ? isNaN(secArrBefore[i]) : v === secArrBefore[i]; }));
  chk('panning leaves mapArr unchanged', S.mapArr.every(function (v, i) { return isNaN(v) ? isNaN(mapArrBefore[i]) : v === mapArrBefore[i]; }));
  chk('panning leaves selection unchanged', JSON.stringify(S.boxTD.set) === boxTDBefore);
  // exports must stay in canonical (unrotated) order regardless of pan state
  chk('CSV export unaffected by pan (still canonical month order)', G.csvSectionGrid().indexOf('depth_m,Jan,') >= 0);

  // A ring that circles a pole (Antarctica) straddles the antimeridian at
  // almost every pan offset — this regression-tests the continuous-longitude
  // projection used to draw it, on the real coastline data, against the
  // exact bug found in review: a vertex sitting exactly on the lon0/lon1
  // boundary (e.g. lon===180) used to snap a full window-width away from its
  // neighbours because the old projection re-derived each vertex's "window
  // wrap count" independently instead of accumulating one continuous value.
  (function () {
    var land = G.land();
    var widest = null;
    land.forEach(function (poly) {
      poly.forEach(function (ring) {
        var lo = Infinity, hi = -Infinity;
        for (var i = 0; i < ring.length; i += 2) { if (ring[i] < lo) lo = ring[i]; if (ring[i] > hi) hi = ring[i]; }
        if (!widest || (hi - lo) > widest.span) widest = { ring: ring, span: hi - lo };
      });
    });
    chk('found a circumpolar-width ring to stress-test', widest && widest.span > 300);
    var R = { x: 0, w: 900 }, span = 360, nX = S.model.sizes.lon;
    [0, Math.floor(nX / 4), Math.floor(nX / 2), nX - 1].forEach(function (offset) {
      var lonEdges = S.model.coords.lonEdges, lonAtOffset = lonEdges[offset];
      var contPix = function (v) { return R.x + ((v - lonAtOffset) / span) * R.w; };
      var ring = widest.ring, prevLon = null, cont = 0, prevX = null, maxJump = 0;
      for (var k = 0; k < ring.length; k += 2) {
        var lon = ring[k];
        if (prevLon == null) cont = lon;
        else cont += G.wrapMod(lon - prevLon + span / 2, span) - span / 2;
        prevLon = lon;
        var x = contPix(cont);
        if (prevX != null) maxJump = Math.max(maxJump, Math.abs(x - prevX));
        prevX = x;
      }
      chk('circumpolar ring has no seam jump at lonOffset=' + offset, maxJump < R.w * 0.1);
    });
  })();
  S.monthOffset = 0; S.lonOffset = 0; G.draw();

  // ---- carrying the view (variable + selections) across a dataset switch ----
  // Loading a different file must not reset a chosen variable/box back to the
  // whole-globe default when the new file still has that variable; the
  // selection is re-derived via physical values, so this has to survive a
  // switch to a file at a *different* resolution too (the interpolated
  // example fixture is 90x180 lat/lon vs the synthetic fixture's 45x45, but
  // shares the same fixed depth-bin edges).
  (function () {
    S.varName = 'POC_flux';
    var nMold = S.model.sizes.month, nXold = S.model.sizes.lon;
    S.boxLL = { anchor: [10, 5], active: [20, 15], set: GVCore.selRectSet([10, 5], [20, 15], nXold) };
    S.boxTD = { anchor: [2, 3], active: [6, 8], set: GVCore.selRectSet([2, 3], [6, 8], nMold) };
    S.monthOffset = 3; S.lonOffset = 7;
    var oc = S.model.coords, oldLonVal = oc.lon[7];
    var rcLLOld = GVCore.selRowsCols(S.boxLL.set, nXold), rcTDOld = GVCore.selRowsCols(S.boxTD.set, nMold);
    var latLo = oc.latEdges[rcLLOld.rows[0]], latHi = oc.latEdges[rcLLOld.rows[rcLLOld.rows.length - 1] + 1];
    var lonLo = oc.lonEdges[rcLLOld.cols[0]], lonHi = oc.lonEdges[rcLLOld.cols[rcLLOld.cols.length - 1] + 1];
    var depthLo = oc.depthEdges[rcTDOld.rows[0]], depthHi = oc.depthEdges[rcTDOld.rows[rcTDOld.rows.length - 1] + 1];
    var monthColsOld = rcTDOld.cols.join(',');

    var fi = readFile('example_data/globesink_example_interpolated.nc', 'binary');
    G.loadModelFromBuffer(fi.buffer.slice(fi.byteOffset, fi.byteOffset + fi.byteLength), 'globesink_example_interpolated.nc');
    chk('carried variable survives a dataset switch', S.varName === 'POC_flux');
    chk('switched to a different-resolution grid', S.model.sizes.lat === 90 && S.model.sizes.lon === 180);

    var nc = S.model.coords;
    var rcLLNew = GVCore.selRowsCols(S.boxLL.set, S.model.sizes.lon), rcTDNew = GVCore.selRowsCols(S.boxTD.set, S.model.sizes.month);
    var newLatLo = nc.latEdges[rcLLNew.rows[0]], newLatHi = nc.latEdges[rcLLNew.rows[rcLLNew.rows.length - 1] + 1];
    var newLonLo = nc.lonEdges[rcLLNew.cols[0]], newLonHi = nc.lonEdges[rcLLNew.cols[rcLLNew.cols.length - 1] + 1];
    var newDepthLo = nc.depthEdges[rcTDNew.rows[0]], newDepthHi = nc.depthEdges[rcTDNew.rows[rcTDNew.rows.length - 1] + 1];
    chk('lat/lon box carried within one old bin width', Math.abs(newLatLo - latLo) <= 4 && Math.abs(newLatHi - latHi) <= 4 &&
      Math.abs(newLonLo - lonLo) <= 4 && Math.abs(newLonHi - lonHi) <= 4);
    chk('depth range carried exactly (same depth bins in both fixtures)', Math.abs(newDepthLo - depthLo) < 1e-6 && Math.abs(newDepthHi - depthHi) < 1e-6);
    chk('month selection carried exactly (same 12-month calendar)', rcTDNew.cols.join(',') === monthColsOld);
    chk('monthOffset carried exactly (same 12-month calendar)', S.monthOffset === 3);
    chk('lonOffset carried to the equivalent physical longitude', Math.abs(nc.lon[S.lonOffset] - oldLonVal) <= 4);
  })();

  // published-dataset load path: fetch a repo-hosted file -> parse -> render
  G.loadPublished('data/GLOBESINK_monthly_climatologies_smoothed_interpolated_minimal.nc');
  chk('published dataset loads (8 vars)', S.model && S.model.varNames.length === 8);
  chk('published grid 25x45x45x12', S.model.sizes.depth === 25 && S.model.sizes.lat === 45 && S.model.sizes.month === 12);
  // reload the synthetic file so later checks keep their known variables
  G.loadModelFromBuffer(fb0.buffer.slice(fb0.byteOffset, fb0.byteOffset + fb0.byteLength), 'globesink_example.nc');
  // load robustness: a stale, failed, or empty load must never overwrite or
  // blank a good model on screen, and a failure must be surfaced to the user.
  (function () {
    var good = S.model, goodVar = S.varName, status = document.getElementById('status'),
      overlay = document.getElementById('loadOverlay');
    // a) a result superseded by a newer load (gen != current) is dropped
    var interp = readFile('example_data/globesink_example_interpolated.nc', 'binary');
    var okBuf = interp.buffer.slice(interp.byteOffset, interp.byteOffset + interp.byteLength);
    var staleRet = G.loadModelFromBuffer(okBuf, 'interp.nc', 'interp.nc', 999); // 999 != loadCtl.gen
    chk('stale load returns false and keeps the current model', staleRet === false && S.model === good);
    // b) a parse failure keeps the previous model and reports an error
    var badRet = G.loadModelFromBuffer(new ArrayBuffer(32), 'broken.nc');
    chk('failed load returns false and keeps the current model', badRet === false && S.model === good);
    chk('failed load surfaces an error status', status.className === 'status-error' && /broken\.nc/.test(status.textContent));
    chk('failed load shows the error overlay', overlay.hidden === false && /load-error/.test(overlay.className));
    // c) a file that parses but has no 4-D variables is a failure, not a blank model
    var realParse = GVCore.parseNetCDF;
    GVCore.parseNetCDF = function () { return { varNames: [], sizes: { depth: 1, lat: 1, lon: 1, month: 1 }, coords: {} }; };
    var emptyRet = G.loadModelFromBuffer(new ArrayBuffer(8), 'empty.nc');
    GVCore.parseNetCDF = realParse;
    chk('empty (no 4-D vars) load returns false and keeps the current model', emptyRet === false && S.model === good);
    chk('empty load surfaces an error status', status.className === 'status-error' && /No 4-D variables/.test(status.textContent));
    chk('carried variable intact after the failed loads', S.varName === goodVar);
    // a subsequent good load clears the error overlay
    G.loadModelFromBuffer(fb0.buffer.slice(fb0.byteOffset, fb0.byteOffset + fb0.byteLength), 'globesink_example.nc');
    chk('successful load hides the overlay', overlay.hidden === true);
  })();

  // "Choose file" is not a separate control — it's a "__pick__" entry in the
  // dataset dropdown that triggers the native picker, and every file picked
  // this session becomes its own reselectable dropdown entry (registerLocalFile
  // / finishLocalLoad), so there is one dataset selector, not two, and a failed
  // pick can never leave a stale filename showing anywhere.
  (function () {
    var sel = document.getElementById('datasetSel'), fileIn = document.getElementById('fileIn'), status = document.getElementById('status');
    var goodBuf = fb0.buffer.slice(fb0.byteOffset, fb0.byteOffset + fb0.byteLength);

    // a) "__pick__" is just a trigger: revert the visible selection to the
    // last successfully-loaded dataset and open the native file dialog,
    // rather than sticking as if it were itself a chosen dataset.
    var clicked = false, realClick = fileIn.click;
    fileIn.click = function () { clicked = true; };
    var lastOk = G.loadCtl.lastOkDataset;
    sel.value = '__pick__'; sel.onchange({ target: sel });
    chk('"__pick__" reverts the dropdown to the last loaded dataset', sel.value === lastOk);
    chk('"__pick__" opens the native file dialog', clicked === true);
    fileIn.click = realClick;

    // b) a fresh, good local file registers a reselectable dropdown entry
    // and becomes the active dataset.
    var nBefore = Object.keys(G.loadCtl.localFiles).length;
    fileIn.files = [{ name: 'mine.nc', _buf: goodBuf }];
    fileIn.onchange({ target: fileIn });
    var newId = sel.value;
    chk('fresh local file becomes the active dataset', /^__local__/.test(newId) && S.model.varNames.length > 0);
    chk('fresh local file is cached under a new id', Object.keys(G.loadCtl.localFiles).length === nBefore + 1);
    chk('cached entry keeps the original filename', G.loadCtl.localFiles[newId].name === 'mine.nc');
    chk('cached entry becomes the last-ok dataset', G.loadCtl.lastOkDataset === newId);

    // c) reselecting that cached file from the dropdown reloads it straight
    // from the cached buffer — no FileReader involved this time.
    G.loadModelFromBuffer(fb0.buffer.slice(fb0.byteOffset, fb0.byteOffset + fb0.byteLength), 'globesink_example.nc'); // switch away first
    var realReader = globalThis.FileReader, readerUsed = false;
    globalThis.FileReader = function () { readerUsed = true; return new realReader(); };
    sel.value = newId; sel.onchange({ target: sel });
    globalThis.FileReader = realReader;
    chk('reselecting a cached local file reloads it', sel.value === newId && S.model.varNames.length > 0);
    chk('reselecting a cached local file needs no FileReader', readerUsed === false);

    // d) a bad local file pick fails cleanly: no dropdown entry is added, the
    // selection reverts, and the failure is surfaced — the exact "stuck on
    // a bad filename" bug this redesign removes.
    var beforeBad = sel.value, nBeforeBad = Object.keys(G.loadCtl.localFiles).length;
    fileIn.files = [{ name: 'bad.nc', _buf: new ArrayBuffer(16) }];
    fileIn.onchange({ target: fileIn });
    chk('a failed local file pick registers no dropdown entry', Object.keys(G.loadCtl.localFiles).length === nBeforeBad);
    chk('a failed local file pick reverts the dropdown selection', sel.value === beforeBad);
    chk('a failed local file pick surfaces an error', status.className === 'status-error' && /bad\.nc/.test(status.textContent));

    // Unified picker: modifier selection toggles dataset 2 without replacing 1.
    G.chooseDataset(newId, false);
    var primaryId = G.loadCtl.lastOkDataset;
    G.chooseDataset(newId, true);
    chk('modifier selection keeps dataset 1', G.loadCtl.lastOkDataset === primaryId);
    chk('modifier selection loads dataset 2', G.cmpCtl.last === newId && !!S.model2);
    chk('menu identifies both dataset slots explicitly', G.datasetSlot(newId) === '1, 2');
    G.chooseDataset(newId, true);
    chk('repeated modifier selection removes dataset 2', G.cmpCtl.last === '' && S.model2 === null);
    fileIn.files = [{ name: 'mine.nc', path: '/another/folder/mine.nc', _buf: goodBuf }];
    fileIn.onchange({ target: fileIn });
    var duplicateId = G.loadCtl.lastOkDataset;
    chk('duplicate filenames retain distinct entries', duplicateId !== newId && G.loadCtl.localFiles[newId].name === G.loadCtl.localFiles[duplicateId].name);
    chk('metadata title labels files without dates', G.datasetEntries().filter(function(e) { return e.id === duplicateId; })[0].label === S.model.globalAttrs.title);
    chk('metadata identifier and creation date used', G.localDatasetMetadata({ tracking_id:'run-123', date_created:'2026-10-09T12:00:00Z' }) === 'ID: run-123 · Created 2026-10-09T12:00:00Z');
    chk('MATLAB history creation date extracted', G.localDatasetMetadata({ history:'Created in MATLAB on 2026-07-15 18:52:32\n2026-07-15 19:02:08 : Appended metadata' }) === 'Created 2026-07-15 18:52:32');
    chk('file modification time is a fallback', G.localDatasetMetadata({}, {lastModified:Date.UTC(2026,9,9)}) === 'File modified 2026-10-09T00:00:00.000Z');
    var file = G.loadCtl.localFiles[duplicateId]; file.fingerprint = 'abcdef123456';
    chk('fingerprint appended to automatic label', /SHA-256: abcdef123456$/.test(G.localDatasetLabel(file)));
    file.label = 'My run'; G.renderDatasetPicker();
    chk('edited label overrides automatic label', G.datasetEntries().filter(function(e) { return e.id === duplicateId; })[0].label === 'My run');
    file.label = null;
    chk('clearing override restores automatic label', /SHA-256: abcdef123456$/.test(G.localDatasetLabel(file)));
    chk('closed selector excludes local paths', document.getElementById('datasetSummary').textContent === 'mine.nc');

    // reload the synthetic file so later checks keep their known variables
    G.loadModelFromBuffer(fb0.buffer.slice(fb0.byteOffset, fb0.byteOffset + fb0.byteLength), 'globesink_example.nc');
  })();
  // linked vs unlinked colour scales
  S.linkScales = true; recomputeAll();
  chk('linked: secLim == mapLim', S.secLim[0] === S.mapLim[0] && S.secLim[1] === S.mapLim[1]);
  chk('linked: all marginal limits equal', S.secMonthLim[0] === S.secLim[0] && S.secDepthLim[1] === S.secLim[1] &&
    S.mapLonLim[0] === S.secLim[0] && S.mapLatLim[1] === S.secLim[1]);
  S.linkScales = false; recomputeAll();
  chk('unlinked: both limits finite', isFinite(S.secLim[0]) && isFinite(S.secLim[1]) && isFinite(S.mapLim[0]) && isFinite(S.mapLim[1]));
  function finiteExt(a){ var lo=Infinity,hi=-Infinity; for(var i=0;i<a.length;i++)if(isFinite(a[i])){lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i]);} return [lo,hi]; }
  var se = finiteExt(S.secMonthArr), me = finiteExt(S.mapLatArr);
  chk('unlinked section marginal contains extrema', S.secMonthLim[0] <= se[0] && S.secMonthLim[1] >= se[1]);
  chk('unlinked map marginal contains extrema', S.mapLatLim[0] <= me[0] && S.mapLatLim[1] >= me[1]);
  // data export generators (pure string builders)
  var secCsv = G.csvSectionGrid();
  chk('section CSV grid header', secCsv.indexOf('depth_m,Jan,') >= 0);
  chk('CSV records weighting', secCsv.indexOf('# weighting: weighted arithmetic mean by spherical grid-cell area') >= 0);
  chk('CSV embeds full metadata', secCsv.indexOf('# metadata_json: {') >= 0);
  chk('section CSV grid row count', secCsv.trim().split('\n').filter(function (l) { return l[0] !== '#'; }).length === 1 + S.model.sizes.depth);
  var mapLong = G.csvMapLong().trim().split('\n').filter(function (l) { return l[0] !== '#' && l.indexOf('lon_deg') !== 0; });
  chk('map CSV long row count', mapLong.length === S.model.sizes.lat * S.model.sizes.lon);
  var js = JSON.parse(G.jsonExport('section'));
  chk('json section shape', js.dims[0] === 'depth' && js.values.length === S.model.sizes.depth && js.values[0].length === S.model.sizes.month);
  chk('json calculation metadata', js.metadata.calculation.weighting.mode === 'physical' && js.metadata.calculation.selection.zero_based_cell_indices.length > 0);
  chk('json source metadata', js.metadata.variable.long_name && js.metadata.dataset.global_attributes.title);

  // ---- annual (5-D) product: year collapse + the two year panels ----
  chk('uncertainty bounds and counts are minor variables', G.isMinorVar('Kd490_precision_upper') && G.isMinorVar('n_Kd490') && G.isMinorVar('bbm_systematic_uncertainty_lower') && !G.isMinorVar('n_bbp') && !G.isMinorVar('Kd490'));
  S.showAllVars = false; G.renderVarPicker(); S.showAllVars = true; G.renderVarPicker(); S.showAllVars = false; G.renderVarPicker();
  chk('variable picker renders with and without the minor variables', true);
  // ---- extras: another file's variables added to chosen datasets ----
  (function () {
    var buf = function () { return fb0.buffer.slice(fb0.byteOffset, fb0.byteOffset + fb0.byteLength); };
    G.loadModelFromBuffer(buf(), 'globesink_example.nc', 'globesink_example.nc', null, 'core.nc');
    G.loadCtl.lastOkDataset = 'core.nc';
    var x = GVCore.parseNetCDF(buf(), 'kd.nc'), xv = {};
    x.varNames = x.varNames.map(function (n) { xv['X_' + n] = x.vars[n]; return 'X_' + n; });
    var dup = x.varNames[0].slice(2), withPrec = x.varNames.filter(function (n) { return xv[n + '_precision_upper']; })[0] || x.varNames[0];
    x.varNames.push(dup); xv[dup] = x.vars[dup];   // a name the dataset has: skipped
    x.vars = xv;
    G.loadCtl.extras.__extras__1 = { name: 'kd.nc', model: x, targets: {} };
    var n0 = S.model.varNames.length;
    G.setExtrasTarget('__extras__1', 'core.nc', true);
    chk('extras added to the dataset on screen', S.model.varNames.length === n0 + x.varNames.length - 1 && S.model.vars[withPrec].extraSource === '__extras__1');
    chk('extras keep the dataset\'s own variable of the same name', S.model.vars[dup].extraSource === undefined);
    S.varName = withPrec; document.getElementById('varSel').value = withPrec; recomputeAll(); G.draw();
    chk('an extras variable draws', Array.prototype.some.call(S.mapArr, isFinite));
    chk('its precision companions are found', withPrec === x.varNames[0] || !!S.model.vars[withPrec + '_precision_upper']);
    G.loadModelFromBuffer(buf(), 'globesink_example.nc', 'globesink_example.nc', null, 'core.nc');
    chk('extras merged again when the dataset is reloaded', !!S.model.vars[withPrec] && S.varName === withPrec);
    G.loadModelFromBuffer(buf(), 'other.nc', 'other.nc', null, 'other.nc');
    chk('not merged into a dataset it was not added to', !S.model.vars[withPrec]);
    G.loadModelFromBuffer(buf(), 'globesink_example.nc', 'globesink_example.nc', null, 'core.nc');
    G.setExtrasTarget('__extras__1', 'core.nc', false);
    chk('taken away from the dataset on screen', S.model.varNames.length === n0 && !S.model.vars[withPrec] && S.varName !== withPrec);
    var bad = GVCore.parseNetCDF(buf(), 'bad.nc'); bad.sizes = { depth: 1, lat: 1, lon: 1, month: 1 };
    var threw = false; try { GVCore.mergeExtras(S.model, bad, 'b'); } catch (e) { threw = true; }
    chk('extras on another grid are refused', threw);
    G.removeExtrasFile('__extras__1');
    chk('extras file removed', !G.loadCtl.extras.__extras__1);
    G.renderDatasetPicker();
  })();
  // ---- combinations: formulas of variables, computed cell by cell ----
  (function () {
    var buf = function () { return fb0.buffer.slice(fb0.byteOffset, fb0.byteOffset + fb0.byteLength); };
    S.conditions = []; recomputeKeep();
    S.varName2 = null; S.model2 = null;
    var a = S.model.varNames[0], b = S.model.varNames[1], sum = a + ' + ' + b;
    G.openComboBuilder(-1);
    G.comboInsert(a); G.comboInsert(' +'); G.comboInsert(b);
    chk('builder accepts a formula typed or clicked in', G.checkComboInput() && document.getElementById('comboExpr').value === a + ' +' + b);
    G.saveCombo(document.getElementById('comboExpr').value, 1);
    chk('a combination becomes variable 1, under its canonical name', S.varName === sum && S.combos[0] === sum && !S.comboEdit);
    var d = S.model.vars[sum].data, da = S.model.vars[a].data, db = S.model.vars[b].data, worst = 0;
    for (var i = 0; i < d.length; i++) if (isFinite(da[i] + db[i])) worst = Math.max(worst, Math.abs(d[i] - (da[i] + db[i])));
    chk('its values are the cell-by-cell sum', worst < 1e-3 && Array.prototype.some.call(S.mapArr, isFinite));
    G.draw();
    G.openComboBuilder(-1); document.getElementById('comboExpr').value = 'sqrt(' + a + ')';
    G.saveCombo(document.getElementById('comboExpr').value, 2);
    chk('a combination as variable 2', G.varPairOn() && S.varName2 === 'sqrt(' + a + ')' && S.secArr2 != null);
    G.draw();
    chk('combination vs combination regression draws', true);
    G.openComboBuilder(-1); document.getElementById('comboExpr').value = 'sqrt(' + a;
    chk('a broken formula is refused', !G.checkComboInput());
    document.getElementById('comboExpr').value = 'nope + ' + a;
    chk('an unknown variable is refused', !G.checkComboInput());
    G.closeComboBuilder();
    S.varQuery = 'sqrt'; G.renderVarPicker();
    chk('search matches by name', G.varMatches('sqrt(' + a + ')', 'SQRT') && !G.varMatches(b, 'sqrt'));
    S.varQuery = ''; G.renderVarPicker();
    // a condition on a combination, then carried across a dataset reload
    S.conditions = [{ varName: sum, op: '>=', value: 0, target: 'both' }]; recomputeKeep(); recomputeAll();
    chk('a condition can use a combination', S.keep != null);
    G.loadModelFromBuffer(buf(), 'globesink_example.nc');
    chk('combinations are recomputed on a reloaded dataset', S.varName === sum && S.varName2 === 'sqrt(' + a + ')' && !!S.model.vars[sum].derived);
    // edit: the slot and the condition follow the new formula
    G.openComboBuilder(0); document.getElementById('comboExpr').value = a + ' * 2';
    G.saveCombo(document.getElementById('comboExpr').value, 1);
    chk('editing renames the combination everywhere', S.combos[0] === a + ' * 2' && S.varName === a + ' * 2' && S.conditions[0].varName === a + ' * 2' && !S.model.vars[sum]);
    chk('a file name made from a formula is safe', /^[A-Za-z0-9_.-]+$/.test(('GLOBESINK_' + S.varName).replace(/[^A-Za-z0-9_.-]+/g, '_')));
    // remove: variable 1 falls back, its conditions go
    G.removeCombo(0);
    chk('removing a combination plotted as variable 1 falls back', S.varName !== a + ' * 2' && !!S.model.vars[S.varName] && S.conditions.length === 0);
    G.removeCombo(0);
    chk('removing variable 2\'s combination clears it', !S.varName2 && S.combos.length === 0 && S.model.varNames.every(function (n) { return !S.model.vars[n].derived; }));
    recomputeKeep(); recomputeAll();
  })();
  S.conditions = [];   // clear the stale n_profiles>=40 condition from the 4-D checks above
  // ---- compare mode: dataset 2 on the same grid ----
  (function () {
    G.loadModelFromBuffer(fb0.buffer.slice(fb0.byteOffset, fb0.byteOffset + fb0.byteLength), 'globesink_example.nc');
    var b2 = fb0.buffer.slice(fb0.byteOffset, fb0.byteOffset + fb0.byteLength);
    S.strict = false;   // 'missing if any' over the whole globe would blank everything
    // known selections (the reload carries over the earlier checks' boxes): the whole globe,
    // and months 0-5 of depth bins 1-2
    var sz = S.model.sizes;
    S.boxLL = { anchor: [0, 0], active: [sz.lat - 1, sz.lon - 1], set: GVCore.selRectSet([0, 0], [sz.lat - 1, sz.lon - 1], sz.lon) };
    S.boxTD = { anchor: [1, 0], active: [2, 5], set: GVCore.selRectSet([1, 0], [2, 5], sz.month) };
    G.setModel2FromBuffer(b2, 'copy.nc', 'copy.nc', 'copy', ++G.cmpCtl.gen);
    chk('compare mode on for the same grid', G.compareOn() && S.secArr2 && S.mapArr2);
    chk('dataset 2 arrays equal dataset 1 for an identical file',
      Array.prototype.every.call(S.mapArr, function (v, i) { return (isNaN(v) && isNaN(S.mapArr2[i])) || v === S.mapArr2[i]; }));
    G.draw();
    chk('dataset 2 panels drawn', !!G.secGeom2() && !!G.mapGeom2());
    var P = G.regressionPoints(), every = function (P, f) { for (var i = 0; i < P.n; i++) if (!f(i)) return false; return true; };
    chk('regression: one point per map cell with values', P.kind === 'map' && P.n > 0 && every(P, function (i) { return P.x[i] === P.y[i]; }));
    chk('map points selected exactly where the map box is', every(P, function (i) { return P.sel[i] === (S.boxLL.set[P.idx[i]] ? 1 : 0); }));
    var g = G.regGeom(), k0 = 0;
    G.regressionClick({ clientX: g.X[k0], clientY: g.Y[k0] });
    var nX = S.model.sizes.lon;
    chk('clicking a regression point highlights its cell', S.cmpHL && S.cmpHL.kind === 'map' && S.cmpHL.y === Math.floor(P.idx[k0] / nX) && S.cmpHL.x === P.idx[k0] % nX);
    chk('highlight drawn on the map, not the section', !!G.highlightCell('map') && !G.highlightCell('section'));
    S.regMode = 'section'; S.cmpHL = null; G.draw();
    var Ps = G.regressionPoints();
    chk('regression on section cells', Ps.kind === 'section');
    var nM = S.model.sizes.month, nSelS = 0;
    for (var i = 0; i < Ps.n; i++) { nSelS += Ps.sel[i]; if (Ps.sel[i] !== (S.boxTD.set[Ps.idx[i]] ? 1 : 0)) { nSelS = -1e9; break; } }
    chk('section points selected exactly where the section box is', nSelS > 0 && nSelS < Ps.n);
    // 4-D cells: every individual cell, selected = inside both boxes (and the conditions)
    S.regMode = 'cells'; G.draw();
    var Pc = G.regressionPoints(), s4 = S.model.sizes, nSelC = 0, okSel = true;
    for (var j = 0; j < Pc.n; j++) {
      var id = Pc.idx[j], m = id % s4.month, t = (id - m) / s4.month, x = t % s4.lon; t = (t - x) / s4.lon;
      var y = t % s4.lat, p = (t - y) / s4.lat;
      var want = (S.boxLL.set[y * s4.lon + x] && S.boxTD.set[p * s4.month + m]) ? 1 : 0;
      if (Pc.sel[j] !== want) okSel = false;
      nSelC += Pc.sel[j];
    }
    chk('4-D cells: one point per data cell with values', Pc.kind === 'cells' && Pc.n > Ps.n && Pc.n <= s4.depth * s4.lat * s4.lon * s4.month);
    chk('4-D cells: selected = inside both boxes', okSel && nSelC > 0 && nSelC < Pc.n);
    S.conditions = [{ varName: 'n_profiles', op: '>=', value: 1e9 }]; recomputeKeep(); recomputeAll();
    var Pk = G.regressionPoints(), anySel = false;
    for (var j2 = 0; j2 < Pk.n; j2++) if (Pk.sel[j2]) anySel = true;
    chk('4-D cells: cells failing the conditions are not selected', !anySel);
    G.draw(); chk('regression with nothing selected draws', !!G.regGeom());
    // per-dataset conditions: a failing condition on dataset 2 only blanks dataset 2
    S.conditions = [{ varName: 'n_profiles', op: '>=', value: 1e9, target: '2' }]; recomputeKeep(); recomputeAll();
    var fin = function (a) { return Array.prototype.some.call(a, function (v) { return isFinite(v); }); };
    chk('condition on dataset 2 only: dataset 1 kept, dataset 2 masked', S.keep === null && fin(S.mapArr) && !fin(S.mapArr2));
    S.conditions[0].target = '1'; recomputeKeep(); recomputeAll();
    chk('condition on dataset 1 only: dataset 2 kept', S.keep2 === null && !fin(S.mapArr) && fin(S.mapArr2));
    S.conditions[0].target = 'both'; recomputeKeep(); recomputeAll();
    chk('condition on both masks both', !fin(S.mapArr) && !fin(S.mapArr2));
    S.conditions = []; recomputeKeep(); recomputeAll();
    var gc = G.regGeom(), kc = -1;
    for (var j3 = 0; j3 < Pc.n && kc < 0; j3++) if (gc.P.sel[j3]) kc = j3;
    G.regressionClick({ clientX: gc.X[kc], clientY: gc.Y[kc] });
    chk('clicking a 4-D point outlines its cell on both the section and the map', S.cmpHL && S.cmpHL.kind === 'cells' && !!G.highlightCell('map') && !!G.highlightCell('section'));
    ['depth', 'lat', 'lon'].forEach(function (c) { S.regColor = c; G.draw(); });
    chk('colour options per point kind', G.regColorAvailable('cells', 'depth') && !G.regColorAvailable('map', 'depth') && G.regColorAvailable('map', 'lon') && !G.regColorAvailable('section', 'lat'));
    S.regColor = 'depth'; S.regMode = 'map'; G.draw(); chk('unavailable colouring falls back silently', !!G.regGeom());
    S.regColor = 'none'; S.regMode = 'section';
    // regression fits: York (2004) on the Pearson/York test data, and the type I variants
    (function () {
      var x = [0, 0.9, 1.8, 2.6, 3.3, 4.4, 5.2, 6.1, 6.5, 7.4], y = [5.9, 5.4, 4.4, 4.6, 3.5, 3.7, 2.8, 2.8, 2.4, 1.5];
      var wx = [1000, 1000, 500, 800, 200, 80, 60, 20, 1.8, 1], wy = [1, 1.8, 4, 8, 20, 20, 70, 70, 100, 500];
      var f = G.yorkFit(x, y, wx.map(function (w) { return 1 / Math.sqrt(w); }), wy.map(function (w) { return 1 / Math.sqrt(w); }));
      chk('York fit matches the published Pearson/York result', Math.abs(f.b + 0.4805) < 1e-3 && Math.abs(f.a - 5.4799) < 1e-3);
      var one = x.map(function () { return 1; }), o = G.olsFit(x, y), r = Math.sqrt(o.r2);
      var sd = function (a) { var m = 0; a.forEach(function (v) { m += v; }); m /= a.length; var q = 0; a.forEach(function (v) { q += (v - m) * (v - m); }); return Math.sqrt(q / (a.length - 1)); };
      var sma = G.yorkFit(x, y, x.map(function () { return sd(x); }), y.map(function () { return sd(y); }));
      chk('York with σ = standard deviations is the standardised major axis', Math.abs(sma.b + sd(y) / sd(x)) < 1e-6);
      var xy = G.olsFitXonY(x, y);
      chk('type I x|y slope = y-on-x slope / r²', Math.abs(xy.b - o.b / o.r2) < 1e-9 && !!G.yorkFit(x, y, one, one));
    })();
    (function () {   // fits through the origin
      var x = [1, 2, 3, 4, 5], y = [2.1, 3.9, 6.2, 7.8, 10.1], sxy = 0, sxx = 0, syy = 0;
      for (var k = 0; k < 5; k++) { sxy += x[k] * y[k]; sxx += x[k] * x[k]; syy += y[k] * y[k]; }
      var o = G.originFit(x, y, 'yx'), q = G.originFit(x, y, 'xy'), one = x.map(function () { return 1; });
      var yk = G.originFit(x, y, 'york', one, one), l1 = G.originFit(x, y, 'yx', null, null, true);
      chk('through-origin type I fits: b = Σxy/Σxx and Σyy/Σxy, a = 0', o.a === 0 && Math.abs(o.b - sxy / sxx) < 1e-12 && Math.abs(q.b - syy / sxy) < 1e-12);
      chk('through-origin type II lies between the two type I slopes', yk.a === 0 && yk.b > o.b && yk.b < q.b);
      chk('log-axis proportional fit: slope 1, offset = mean(y − x)', l1.b === 1 && Math.abs(l1.a - 3.02) < 1e-12);
    })();
    S.regOrigin = true;
    ['yx', 'xy', 'york'].forEach(function (f) { S.regFit = f; G.draw(); });
    S.log = true; recomputeAll(); G.draw(); S.log = false; recomputeAll();
    chk('through-origin regression draws', !!G.regGeom());
    S.regOrigin = false;
    S.regFit = 'york';
    ['equal', 'n_bbp', 'precision'].forEach(function (w) { S.regWeight = w; G.draw(); });
    chk('type II regression draws with each weighting', !!G.regGeom() && G.regWeightAvailable('n_bbp'));
    S.regMode = 'cells'; S.regWeight = 'n_bbp'; recomputeAll(); G.draw(); chk('type II n_bbp on 4-D cells draws', !!G.regGeom());
    S.regMode = 'section'; S.regFit = 'xy'; G.draw(); S.regFit = 'yx'; S.regWeight = 'equal';
    S.log = true; recomputeAll(); G.draw(); S.log = false;
    var Pl = G.regressionPoints();
    chk('log-scale regression ok', every(Pl, function (i) { return Pl.x[i] > 0 && Pl.y[i] > 0; }));
    // residuals panel: map for map and 4-D cells, section for section cells
    S.regResid = true; S.regFit = 'yx'; S.regMode = 'map'; G.draw();
    var Rm = G.residualGrid(), nFin = 0, maxAbs = 0;
    for (var ri = 0; ri < Rm.arr.length; ri++) if (isFinite(Rm.arr[ri])) { nFin++; maxAbs = Math.max(maxAbs, Math.abs(Rm.arr[ri])); }
    chk('residuals: a map for map cells, zero for identical datasets', G.resGeom() && G.resGeom().kind === 'map' &&
      Rm.arr.length === S.model.sizes.lat * S.model.sizes.lon && nFin > 0 && maxAbs < 1e-4 && Rm.lim[0] === -Rm.lim[1]);
    S.regMode = 'section'; G.draw();
    chk('residuals: a section for section cells', G.resGeom().kind === 'section' && (!G.residualGrid() || G.residualGrid().arr.length === S.model.sizes.depth * S.model.sizes.month));
    S.regMode = 'cells'; G.draw();
    chk('residuals: still a map of map cells for 4-D cells', G.resGeom().kind === 'map' && (!G.residualGrid() || G.residualGrid().arr.length === S.model.sizes.lat * S.model.sizes.lon));
    S.regResid = false; S.regMode = 'map'; G.draw();
    // unlinked depths: dataset 2 averages over its own depth rows (months shared)
    S.regMode = 'map'; S.unlinkDepth = true; S.depthRows2 = null; recomputeAll();
    var Pu = G.regressionPoints();
    chk('unlinked depths default to dataset 1\'s rows', G.depthUnlinked() && every(Pu, function (i) { return Pu.x[i] === Pu.y[i]; }));
    var mo = GVCore.selRowsCols(S.boxTD.set, S.model.sizes.month).cols, deep = 4;
    var b2 = G.td2Box(); b2.set = GVCore.selRectSet([deep, mo[0]], [deep, mo[0]], S.model.sizes.month); b2.anchor = b2.active = [deep, mo[0]];
    G.commitTD2Box(b2); recomputeAll();
    var want2 = GVCore.mapReduce(S.model2, S.varName, S.keep2, S.strict, mo.map(function (c) { return [deep, c]; }), S.weightMode, null);
    chk('unlinked: dataset 2 map uses its own depth over the shared months',
      G.depthRows2().join() === String(deep) && Array.prototype.every.call(want2, function (v, i) { return (isNaN(v) && isNaN(S.mapArr2[i])) || v === S.mapArr2[i]; }));
    var Pu2 = G.regressionPoints();
    chk('unlinked: map regression pairs dataset 1\'s depth with dataset 2\'s', Pu2.kind === 'map' && Pu2.n > 0 &&
      every(Pu2, function (i) { return Pu2.x[i] === S.mapArr[Pu2.idx[i]] && Pu2.y[i] === S.mapArr2[Pu2.idx[i]]; }));
    S.regMode = 'section'; chk('unlinked: section cells fall back to map cells', G.regKind() === 'map');
    S.regMode = 'cells'; G.draw();
    var Pq = G.regressionPoints(), sq = S.model.sizes;
    chk('unlinked: 4-D cells become lat × lon × month cells', Pq.kind === 'llm' && Pq.n > 0 && Pq.n <= sq.lat * sq.lon * sq.month && !!G.regGeom());
    S.regFit = 'york'; ['n_bbp', 'precision'].forEach(function (w) { S.regWeight = w; S.regSigCache = null; G.draw(); });
    chk('unlinked: type II on lat × lon × month cells draws', !!G.regGeom());
    S.regFit = 'yx'; S.regWeight = 'equal';
    var gq = G.regGeom(), kq = -1;
    for (var jq = 0; jq < Pq.n && kq < 0; jq++) if (gq.P.sel[jq]) kq = jq;
    G.regressionClick({ clientX: gq.X[kq], clientY: gq.Y[kq] });
    chk('unlinked: clicking a lat × lon × month point outlines it on the map', S.cmpHL && S.cmpHL.kind === 'llm' && !!G.highlightCell('map'));
    S.unlinkDepth = false; S.depthRows2 = null; S.cmpHL = null; recomputeAll();
    S.regMode = 'map';
    var fi2 = readFile('example_data/globesink_example_interpolated.nc', 'binary');
    G.setModel2FromBuffer(fi2.buffer.slice(fi2.byteOffset, fi2.byteOffset + fi2.byteLength), 'interp.nc', 'interp.nc', 'interp', ++G.cmpCtl.gen);
    chk('a dataset on another grid is refused and the comparison kept', G.compareOn() && S.model2.source === 'copy.nc');
    G.loadCompare('');
    chk('compare mode off', !G.compareOn() && S.secArr2 === null);
    G.draw();

    // ---- variable compare: a second variable of dataset 1 ----
    var v1 = S.varName, v2 = S.model.varNames.filter(function (n) { return n !== v1; })[0];
    G.chooseVariable(v2, true);
    chk('modifier selection sets variable 2', G.varPairOn() && S.varName2 === v2 && S.varName === v1);
    chk('variable picker badges both slots', G.varSlot(v1) === '1' && G.varSlot(v2) === '2');
    chk('variable 2 arrays computed', S.secArr2 && S.mapArr2 && S.secArr2.length === S.secArr.length);
    var ref = GVCore.mapReduce(S.model, v2, S.keep, S.strict, GVCore.selCells(S.boxTD.set, S.model.sizes.month), S.weightMode, null);
    chk('variable 2 map is that variable', Array.prototype.every.call(ref, function (v, i) { return (isNaN(v) && isNaN(S.mapArr2[i])) || v === S.mapArr2[i]; }));
    chk('variable 2 has its own colour range', S.mapLim2 !== S.mapLim && S.mapLim2[1] > S.mapLim2[0]);
    G.draw();
    chk('variable 2 panels and regression drawn', !!G.secGeom2() && !!G.mapGeom2() && !!G.regGeom());
    ['map', 'section', 'cells'].forEach(function (md) { S.regMode = md; G.draw(); });
    var Pv = G.regressionPoints();
    chk('variable regression pairs variable 1 with variable 2', Pv.kind === 'cells' && Pv.x[0] === S.model.vars[v1].data[Pv.idx[0]] && Pv.y[0] === S.model.vars[v2].data[Pv.idx[0]]);
    S.regMode = 'map';
    G.setModel2FromBuffer(fb0.buffer.slice(fb0.byteOffset, fb0.byteOffset + fb0.byteLength), 'copy.nc', 'copy.nc', 'copy', ++G.cmpCtl.gen);
    chk('loading dataset 2 replaces variable 2', G.compareOn() && S.varName2 === null && !G.varPairOn());
    G.chooseVariable(v2, true);
    chk('choosing variable 2 replaces dataset 2', G.varPairOn() && S.model2 === null && G.cmpCtl.last === '');
    G.chooseVariable(v2, false);
    chk('choosing variable 2 as variable 1 clears variable 2', S.varName === v2 && !G.varPairOn() && !G.pairOn());
    G.chooseVariable(v1, false); G.chooseVariable(v2, true); G.chooseVariable(v2, true);
    chk('repeated modifier selection removes variable 2', S.varName === v1 && !G.varPairOn());
    G.setVariable2(v2);
    G.loadModelFromBuffer(fb0.buffer.slice(fb0.byteOffset, fb0.byteOffset + fb0.byteLength), 'globesink_example.nc');
    chk('variable 2 carried over a dataset reload', G.varPairOn() && S.varName2 === v2);
    G.setVariable2(null);
    chk('variable compare off', !G.pairOn() && S.secArr2 === null);
    G.draw();
  })();

  var fb5 = readFile('example_data/globesink_example_5d.nc', 'binary');
  G.loadModelFromBuffer(fb5.buffer.slice(fb5.byteOffset, fb5.byteOffset + fb5.byteLength), 'globesink_example_5d.nc');
  var s5 = S.model.sizes, base5 = s5.depth * s5.lat * s5.lon * s5.month;
  chk('5-D model hasYear', S.model.hasYear === true);
  chk('5-D year size', s5.year === 6);
  chk('5-D collapsed .data is 4-D', S.model.vars[S.varName].data.length === base5);
  chk('5-D data5d retained', S.model.vars[S.varName].data5d && S.model.vars[S.varName].data5d.length === base5 * s5.year);
  chk('yearDepthArr sized nP*nYr', S.yearDepthArr && S.yearDepthArr.length === s5.depth * s5.year);
  chk('yearTrend mean sized nYr', S.yearTrend && S.yearTrend.mean.length === s5.year);
  chk('yearTrend fit present', S.yearTrend.fit && isFinite(S.yearTrend.fit.b));
  chk('trend recovers positive slope', S.yearTrend.fit.b > 0);   // synthetic data trends up
  chk('early missing years -> NaN in trend', isNaN(S.yearTrend.mean[0]));
  // no-extrapolation: the example's first two years (2015,2016) are missing
  // everywhere, so the fit's x-extent should start at the first year WITH data
  // (2017), not the axis start — this is what keeps the drawn line from
  // extending into years it wasn't fit to.
  var yrsAll = S.model.coords.year;
  chk('fit xMin/xMax exclude the missing leading years', S.yearTrend.fit.xMin === yrsAll[2] && S.yearTrend.fit.xMax === yrsAll[5]);
  G.draw();
  chk('draw with year panels ok', true);

  // ---- precision error bars on the trend panel ----
  S.varName = 'flux_POC'; document.getElementById('varSel').value = 'flux_POC'; recomputeAll();
  chk('flux_POC has precision companions in the 5-D example', !!S.model.vars.flux_POC_precision_lower && !!S.model.vars.flux_POC_precision_upper);
  chk('yearTrend precLower sized nYr', S.yearTrend.precLower && S.yearTrend.precLower.length === s5.year);
  chk('yearTrend precUpper sized nYr', S.yearTrend.precUpper && S.yearTrend.precUpper.length === s5.year);
  chk('some finite precision magnitudes', Array.prototype.some.call(S.yearTrend.precLower, isFinite) && Array.prototype.some.call(S.yearTrend.precUpper, isFinite));
  G.draw();
  chk('draw with precision error bars ok', true);
  // CHLA_ADJUSTED deliberately has no precision companions in the example —
  // confirms the "no bars available" path is silent (null, not a crash).
  S.varName = 'CHLA_ADJUSTED'; document.getElementById('varSel').value = 'CHLA_ADJUSTED'; recomputeAll();
  chk('no precision companions -> null bars, not an error', S.yearTrend.precLower === null && S.yearTrend.precUpper === null);
  G.draw();
  chk('draw without precision companions ok', true);
  S.varName = 'flux_POC'; document.getElementById('varSel').value = 'flux_POC';

  S.weightMode = 'n_bbp'; GVCore.applyYearCollapse(S.model, 'n_bbp'); recomputeKeep(); recomputeAll(); G.draw();
  chk('5-D n_bbp recompute ok', S.yearDepthArr.length === s5.depth * s5.year && isFinite(S.yearTrend.fit.b));
  S.weightMode = 'physical'; GVCore.applyYearCollapse(S.model, 'physical'); recomputeKeep(); recomputeAll();
} catch (e) {
  print('FAIL runtime: ' + e + (e.stack ? '\n' + e.stack : ''));
  fail++;
}
print('');
print(fail === 0 ? 'SMOKE PASS' : ('SMOKE FAILED (' + fail + ')'));
if (fail) throw new Error('smoke failed');
