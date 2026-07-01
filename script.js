(function(){

  /* ---------- live clock ---------- */
  const clockEl = document.getElementById('clock');
  function tick(){
    const now = new Date();
    const h = String(now.getHours()).padStart(2,'0');
    const m = String(now.getMinutes()).padStart(2,'0');
    clockEl.textContent = h + ':' + m;
  }
  tick();
  setInterval(tick, 1000);

  /* ---------- session id ---------- */
  const sessionId = 'HSK-' + Math.random().toString(36).slice(2,8).toUpperCase();
  document.getElementById('sessionId').textContent = 'SESSION ID: ' + sessionId;

  /* ---------- form elements ---------- */
  const form = document.getElementById('bmiForm');
  const nameInput = document.getElementById('name');
  const ageInput = document.getElementById('age');
  const weightInput = document.getElementById('weight');
  const heightInput = document.getElementById('height');
  const weightLabel = document.getElementById('weightLabel');
  const heightLabel = document.getElementById('heightLabel');
  const weightUnitBtn = document.getElementById('weightUnitBtn');
  const heightUnitBtn = document.getElementById('heightUnitBtn');
  const ftinRow = document.getElementById('ftinRow');
  const heightFt = document.getElementById('heightFt');
  const heightIn = document.getElementById('heightIn');

  const resultEmpty = document.getElementById('resultEmpty');
  const resultBody = document.getElementById('resultBody');
  const resultName = document.getElementById('resultName');
  const resultValue = document.getElementById('resultValue');
  const resultBadge = document.getElementById('resultBadge');
  const resultMessage = document.getElementById('resultMessage');
  const gaugeMarker = document.getElementById('gaugeMarker');
  const saveLed = document.getElementById('saveLed');
  const saveText = document.getElementById('saveText');
  const footerStatus = document.getElementById('footerStatus');
  const historyList = document.getElementById('historyList');
  const historyCount = document.getElementById('historyCount');
  const downloadBtn = document.getElementById('downloadBtn');
  const printBtn = document.getElementById('printBtn');
  const csvBtn = document.getElementById('csvBtn');
  const idealWeightValue = document.getElementById('idealWeightValue');
  const bmrValue = document.getElementById('bmrValue');
  const themeToggle = document.getElementById('themeToggle');
  const themeIconSun = document.getElementById('themeIconSun');
  const themeIconMoon = document.getElementById('themeIconMoon');

  const root = document.documentElement;
  const history = []; // holds past submissions this session
  let latestRecord = null;
  let weightUnit = 'kg'; // 'kg' | 'lb'
  let heightUnit = 'cm'; // 'cm' | 'ftin'

  /* ---------- dark mode toggle (persisted) ---------- */
  function applyTheme(theme){
    root.setAttribute('data-theme', theme);
    themeIconSun.classList.toggle('hidden', theme === 'dark');
    themeIconMoon.classList.toggle('hidden', theme !== 'dark');
    try { localStorage.setItem('hsk-theme', theme); } catch(err) {}
  }
  let savedTheme = 'light';
  try { savedTheme = localStorage.getItem('hsk-theme') || 'light'; } catch(err) {}
  applyTheme(savedTheme);
  themeToggle.addEventListener('click', function(){
    const isDark = root.getAttribute('data-theme') === 'dark';
    applyTheme(isDark ? 'light' : 'dark');
  });

  /* ---------- unit toggles ---------- */
  function kgToLb(kg){ return kg * 2.20462; }
  function lbToKg(lb){ return lb / 2.20462; }
  function ftInToCm(ft, inch){ return (ft * 12 + inch) * 2.54; }
  function cmToFtIn(cm){
    const totalIn = cm / 2.54;
    const ft = Math.floor(totalIn / 12);
    const inch = +(totalIn - ft * 12).toFixed(1);
    return { ft, inch };
  }

  weightUnitBtn.addEventListener('click', function(){
    const current = parseFloat(weightInput.value);
    if (weightUnit === 'kg') {
      weightUnit = 'lb';
      weightLabel.textContent = 'Weight (lb)';
      weightUnitBtn.textContent = 'kg?';
      weightInput.placeholder = '128';
      if (!isNaN(current)) weightInput.value = kgToLb(current).toFixed(1);
    } else {
      weightUnit = 'kg';
      weightLabel.textContent = 'Weight (kg)';
      weightUnitBtn.textContent = 'lb?';
      weightInput.placeholder = '58';
      if (!isNaN(current)) weightInput.value = lbToKg(current).toFixed(1);
    }
  });

  heightUnitBtn.addEventListener('click', function(){
    if (heightUnit === 'cm') {
      const cm = parseFloat(heightInput.value);
      heightUnit = 'ftin';
      heightLabel.textContent = 'Height (ft/in)';
      heightUnitBtn.textContent = 'cm?';
      heightInput.classList.add('hidden');
      ftinRow.classList.remove('hidden');
      if (!isNaN(cm)) {
        const conv = cmToFtIn(cm);
        heightFt.value = conv.ft;
        heightIn.value = conv.inch;
      }
    } else {
      const ft = parseFloat(heightFt.value) || 0;
      const inch = parseFloat(heightIn.value) || 0;
      heightUnit = 'cm';
      heightLabel.textContent = 'Height (cm)';
      heightUnitBtn.textContent = 'ft/in?';
      heightInput.classList.remove('hidden');
      ftinRow.classList.add('hidden');
      if (ft || inch) heightInput.value = ftInToCm(ft, inch).toFixed(1);
    }
  });

  /* ---------- LOOP #1: validate every required field in one pass ---------- */
  function validateFields(){
    const sexChecked = document.querySelector('input[name="sex"]:checked');

    let heightValid;
    if (heightUnit === 'cm') {
      heightValid = !isNaN(parseFloat(heightInput.value)) && parseFloat(heightInput.value) > 0;
    } else {
      const ft = parseFloat(heightFt.value);
      const inch = parseFloat(heightIn.value);
      const totalIn = (isNaN(ft) ? 0 : ft) * 12 + (isNaN(inch) ? 0 : inch);
      heightValid = totalIn > 0;
    }

    const checks = [
      { id:'field-name',   valid: nameInput.value.trim().length > 0 },
      { id:'field-age',    valid: !isNaN(parseInt(ageInput.value,10)) && ageInput.value >= 1 && ageInput.value <= 120 },
      { id:'field-sex',    valid: !!sexChecked },
      { id:'field-weight', valid: !isNaN(parseFloat(weightInput.value)) && parseFloat(weightInput.value) > 0 },
      { id:'field-height', valid: heightValid }
    ];

    let allValid = true;
    checks.forEach(function(check){
      const el = document.getElementById(check.id);
      if (!check.valid) {
        el.classList.add('invalid');
        allValid = false;
      } else {
        el.classList.remove('invalid');
      }
    });

    return allValid;
  }

  /* ---------- category classification (switch-case) ---------- */
  function classifyBMI(bmi){
    let category, message, colorVar;

    switch (true) {
      case bmi < 18.5:
        category = 'Underweight';
        colorVar = '--c-under';
        message = 'Your BMI is below the healthy range. Consider a balanced, calorie-sufficient diet rich in protein and whole grains, and check in with the clinic if this persists.';
        break;
      case bmi < 25:
        category = 'Normal';
        colorVar = '--c-normal';
        message = 'Great! Your BMI is within the healthy range. Keep up your current habits with regular activity and balanced meals.';
        break;
      case bmi < 30:
        category = 'Overweight';
        colorVar = '--c-over';
        message = 'Your BMI is slightly above the healthy range. Consider more physical activity and mindful portion sizes.';
        break;
      default:
        category = 'Obese';
        colorVar = '--c-obese';
        message = 'Your BMI is above the healthy range. We recommend consulting a healthcare provider for personalized guidance.';
    }

    return { category, message, colorVar };
  }

  /* ---------- ideal weight range + BMR (Mifflin-St Jeor) ---------- */
  function computeExtras(weightKg, heightCm, age, sex){
    const heightM = heightCm / 100;
    const idealMin = +(18.5 * heightM * heightM).toFixed(1);
    const idealMax = +(24.9 * heightM * heightM).toFixed(1);

    let bmr;
    if (sex === 'Male') {
      bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
    } else {
      bmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
    }
    bmr = Math.round(bmr);
    const maintenance = Math.round(bmr * 1.2); // sedentary-activity estimate

    return { idealMin, idealMax, bmr, maintenance };
  }

  function gaugePercent(bmi){
    const clamped = Math.min(Math.max(bmi, 15), 35);
    return ((clamped - 15) / (35 - 15)) * 100;
  }

  function animateNumber(el, to, duration){
    const start = 0;
    const startTime = performance.now();
    function frame(now){
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = (start + (to - start) * eased).toFixed(1);
      el.textContent = current;
      if (progress < 1) requestAnimationFrame(frame);
      else el.textContent = to.toFixed(1);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- LOOP #2: render the session history list ---------- */
  function renderHistory(){
    historyList.innerHTML = '';

    if (history.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'history-empty';
      empty.textContent = 'No check-ins yet this session — your submissions will appear here.';
      historyList.appendChild(empty);
    } else {
      history.slice().reverse().forEach(function(record){
        const item = document.createElement('li');
        item.className = 'history-item';
        item.innerHTML =
          '<span class="h-time">' + record.time + '</span>' +
          '<span>' + record.name + '</span>' +
          '<span class="h-bmi">' + record.bmi.toFixed(1) + '</span>' +
          '<span class="chip" style="background:' + record.color + '">' + record.category + '</span>';

        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'h-download';
        dlBtn.setAttribute('aria-label', 'Download report for ' + record.name);
        dlBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v10m0 0l-3.5-3.5M12 13l3.5-3.5M4 19h16"/></svg>';
        dlBtn.addEventListener('click', function(){ generateReportImage(record); });
        item.appendChild(dlBtn);

        historyList.appendChild(item);
      });
    }

    historyCount.textContent = history.length + (history.length === 1 ? ' check-in' : ' check-ins');
  }

  /* ---------- QR code: build a plain-text summary + draw it ---------- */
  function buildSummaryText(record){
    return [
      'DLSU-D HEALTH SELF-CHECK KIOSK',
      'Name: ' + record.name,
      'Age: ' + record.age + '  Sex: ' + record.sex,
      'Weight: ' + record.weight + 'kg  Height: ' + record.heightCm + 'cm',
      'BMI: ' + record.bmi.toFixed(1) + ' (' + record.category + ')',
      'Ideal Weight: ' + record.idealMin + '-' + record.idealMax + 'kg',
      'BMR: ' + record.bmr + 'kcal  Maintenance: ~' + record.maintenance + 'kcal/day',
      'Recommendation: ' + record.message,
      'Recorded: ' + record.time + '  Session: ' + record.sessionId
    ].join('\n');
  }

  function paintQR(ctx, text, size, fg, bg){
    const qr = qrcode(0, 'M'); // typeNumber 0 = auto-size, 'M' = medium error correction
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    const cellSize = size / count;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = fg;
    for (let row = 0; row < count; row++){
      for (let col = 0; col < count; col++){
        if (qr.isDark(row, col)){
          ctx.fillRect(col * cellSize, row * cellSize, Math.ceil(cellSize), Math.ceil(cellSize));
        }
      }
    }
  }

  const qrCanvas = document.getElementById('qrCanvas');
  function renderLiveQR(record){
    const ctx = qrCanvas.getContext('2d');
    paintQR(ctx, buildSummaryText(record), qrCanvas.width, '#0e211c', '#ffffff');
  }

  /* ---------- downloadable report card (Canvas -> PNG) ---------- */
  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight){
    const words = text.split(' ');
    let line = '';
    let cursorY = y;
    words.forEach(function(word){
      const testLine = line + word + ' ';
      if (ctx.measureText(testLine).width > maxWidth && line !== '') {
        ctx.fillText(line.trim(), x, cursorY);
        line = word + ' ';
        cursorY += lineHeight;
      } else {
        line = testLine;
      }
    });
    ctx.fillText(line.trim(), x, cursorY);
    return cursorY + lineHeight;
  }

  function drawZigzag(ctx, y, width, direction){
    const teeth = Math.round(width / 16);
    const toothWidth = width / teeth;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let i = 0; i < teeth; i++){
      const midX = i * toothWidth + toothWidth / 2;
      const nextX = (i + 1) * toothWidth;
      ctx.lineTo(midX, y + (direction * 7));
      ctx.lineTo(nextX, y);
    }
    ctx.lineTo(width, y);
    ctx.lineTo(0, y);
    ctx.closePath();
    ctx.fill();
  }

  function generateReportImage(record){
    const W = 640, H = 1020;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    // outer mist background
    ctx.fillStyle = '#dfe9e6';
    ctx.fillRect(0, 0, W, H);

    // receipt card with torn top/bottom edges
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 18, W, H - 36);
    ctx.fillStyle = '#dfe9e6';
    drawZigzag(ctx, 18, W, 1);
    ctx.save();
    ctx.translate(0, H);
    ctx.scale(1, -1);
    drawZigzag(ctx, 18, W, 1);
    ctx.restore();

    let y = 68;
    const cx = W / 2;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0e211c';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText('DLSU-D · CICS HEALTH SELF-CHECK KIOSK', cx, y);
    y += 22;
    ctx.font = '400 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#3c5850';
    ctx.fillText('OFFICIAL SELF-CHECK RECORD', cx, y);
    y += 26;

    // dashed divider
    ctx.strokeStyle = '#c9d6d2';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(W - 40, y); ctx.stroke();
    ctx.setLineDash([]);
    y += 38;

    ctx.textAlign = 'left';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#3c5850';
    const rows = [
      ['NAME', record.name],
      ['AGE', String(record.age)],
      ['SEX', record.sex],
      ['WEIGHT', record.weight + ' kg'],
      ['HEIGHT', record.heightCm + ' cm'],
      ['DATE / TIME', record.time]
    ];
    rows.forEach(function(row){
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#3c5850';
      ctx.fillText(row[0], 60, y);
      ctx.font = '600 13px "Manrope", sans-serif';
      ctx.fillStyle = '#0e211c';
      ctx.textAlign = 'right';
      ctx.fillText(row[1], W - 60, y);
      ctx.textAlign = 'left';
      y += 24;
    });

    y += 14;
    ctx.strokeStyle = '#c9d6d2';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(W - 40, y); ctx.stroke();
    ctx.setLineDash([]);
    y += 50;

    // big BMI readout
    ctx.textAlign = 'center';
    ctx.font = '700 64px "JetBrains Mono", monospace';
    ctx.fillStyle = record.color;
    ctx.fillText(record.bmi.toFixed(1), cx, y);
    y += 20;
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillStyle = '#3c5850';
    ctx.fillText('BODY MASS INDEX (kg/m²)', cx, y);
    y += 34;

    // category badge
    ctx.font = '700 13px "JetBrains Mono", monospace';
    const badgeText = record.category.toUpperCase();
    const badgeWidth = ctx.measureText(badgeText).width + 36;
    ctx.fillStyle = record.color;
    ctx.beginPath();
    ctx.roundRect(cx - badgeWidth / 2, y - 18, badgeWidth, 28, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(badgeText, cx, y);
    y += 50;

    // gauge bar
    const gx = 60, gw = W - 120, gh = 10;
    const segs = [
      ['#4a8fd9', 0, 0.22], ['#2fa36b', 0.22, 0.45], ['#e8a23d', 0.45, 0.68], ['#e2604f', 0.68, 1]
    ];
    segs.forEach(function(s){
      ctx.fillStyle = s[0];
      ctx.beginPath();
      ctx.roundRect(gx + gw * s[1], y, gw * (s[2] - s[1]), gh, 5);
      ctx.fill();
    });
    const clamped = Math.min(Math.max(record.bmi, 15), 35);
    const pct = (clamped - 15) / 20;
    const markerX = gx + gw * pct;
    ctx.beginPath();
    ctx.arc(markerX, y + gh / 2, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0e211c';
    ctx.stroke();
    y += 46;

    // recommendation box
    ctx.textAlign = 'left';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#3c5850';
    ctx.fillText('RECOMMENDATION', 60, y);
    y += 20;
    ctx.font = '400 13.5px "Manrope", sans-serif';
    ctx.fillStyle = '#0e211c';
    y = wrapCanvasText(ctx, record.message, 60, y, W - 120, 19);

    // ideal weight + BMR mini stats
    let statY = 700;
    ctx.textAlign = 'left';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#3c5850';
    ctx.fillText('IDEAL WEIGHT RANGE', 60, statY);
    ctx.textAlign = 'right';
    ctx.fillText('EST. BMR', W - 60, statY);
    statY += 22;
    ctx.textAlign = 'left';
    ctx.font = '600 15px "Manrope", sans-serif';
    ctx.fillStyle = '#0e211c';
    ctx.fillText(record.idealMin + '\u2013' + record.idealMax + ' kg', 60, statY);
    ctx.textAlign = 'right';
    ctx.fillText(record.bmr + ' kcal/day', W - 60, statY);
    ctx.textAlign = 'left';

    // footer
    y = H - 216;
    ctx.strokeStyle = '#c9d6d2';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(W - 40, y); ctx.stroke();
    ctx.setLineDash([]);
    y += 22;

    ctx.textAlign = 'center';
    ctx.font = '400 10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = '#3c5850';
    ctx.fillText('SESSION ' + record.sessionId + '   ·   KEEP THIS RECORD FOR YOUR REFERENCE', cx, y);
    y += 14;

    // scannable QR of the same summary
    const qrSize = 96;
    const qrCanvasOffscreen = document.createElement('canvas');
    qrCanvasOffscreen.width = qrSize;
    qrCanvasOffscreen.height = qrSize;
    paintQR(qrCanvasOffscreen.getContext('2d'), buildSummaryText(record), qrSize, '#0e211c', '#ffffff');
    ctx.drawImage(qrCanvasOffscreen, cx - qrSize / 2, y, qrSize, qrSize);
    ctx.font = '400 9.5px "JetBrains Mono", monospace';
    ctx.fillStyle = '#8a9a95';
    ctx.fillText('SCAN TO SEND TO PHONE', cx, y + qrSize + 16);

    canvas.toBlob(function(blob){
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = record.name.replace(/[^a-z0-9]+/gi, '-').replace(/(^-|-$)/g, '') || 'guest';
      a.href = url;
      a.download = 'BMI-Report-' + safeName + '-' + record.time.replace(/:/g, '') + '.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }, 'image/png');
  }

  downloadBtn.addEventListener('click', function(){
    if (latestRecord) generateReportImage(latestRecord);
  });

  /* ---------- print-friendly report ---------- */
  printBtn.addEventListener('click', function(){
    if (!latestRecord) return;
    const r = latestRecord;
    document.getElementById('pName').textContent = r.name;
    document.getElementById('pAgeSex').textContent = r.age + ' yrs · ' + r.sex;
    document.getElementById('pWH').textContent = r.weight + ' kg · ' + r.heightCm + ' cm';
    document.getElementById('pBmi').textContent = r.bmi.toFixed(1) + ' kg/m²';
    document.getElementById('pCategory').textContent = r.category;
    document.getElementById('pIdeal').textContent = r.idealMin + '–' + r.idealMax + ' kg';
    document.getElementById('pBmr').textContent = r.bmr + ' kcal (≈' + r.maintenance + ' kcal/day maintenance)';
    document.getElementById('pRecommendation').textContent = r.message;
    document.getElementById('pFootnote').textContent = 'Session ' + r.sessionId + ' · Recorded ' + r.time + ' · DLSU-D CICS Health Self-Check Kiosk';
    window.print();
  });

  /* ---------- LOOP #3: export the full session log as CSV ---------- */
  csvBtn.addEventListener('click', function(){
    if (history.length === 0) return;
    const headers = ['Time','Name','Age','Sex','Weight (kg)','Height (cm)','BMI','Category','Ideal Min (kg)','Ideal Max (kg)','BMR (kcal)','Maintenance (kcal)'];
    const rows = [headers.join(',')];

    history.forEach(function(record){
      const row = [
        record.time,
        '"' + record.name.replace(/"/g, '""') + '"',
        record.age,
        record.sex,
        record.weight,
        record.heightCm,
        record.bmi.toFixed(1),
        record.category,
        record.idealMin,
        record.idealMax,
        record.bmr,
        record.maintenance
      ];
      rows.push(row.join(','));
    });

    const csvContent = rows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'session-log-' + sessionId + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  /* ---------- Google Apps Script recording ---------- */
  // Replace SCRIPT_URL with your deployed Google Apps Script Web App URL.
  const SCRIPT_URL = 'https://script.google.com/macros/s/REPLACE_WITH_YOUR_DEPLOYMENT_ID/exec';

  function recordSubmission(record){
    saveLed.style.background = 'var(--amber)';
    saveText.textContent = 'Saving to clinic sheet…';

    fetch(SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record)
    }).then(function(){
      saveLed.style.background = 'var(--c-normal)';
      saveText.textContent = 'Record saved · ' + record.time;
      footerStatus.textContent = 'STATUS: LAST SAVE OK';
    }).catch(function(){
      saveLed.style.background = 'var(--c-obese)';
      saveText.textContent = 'Could not reach sheet — saved locally only.';
      footerStatus.textContent = 'STATUS: OFFLINE (LOCAL ONLY)';
    });
  }

  /* ---------- submit handler ---------- */
  form.addEventListener('submit', function(e){
    e.preventDefault();

    // if-else via validateFields()
    if (!validateFields()) {
      return;
    }

    const name = nameInput.value.trim();
    const age = parseInt(ageInput.value, 10);
    const sex = document.querySelector('input[name="sex"]:checked').value;

    // if-else: resolve weight to canonical kg regardless of displayed unit
    const weightRaw = parseFloat(weightInput.value);
    let weight;
    if (weightUnit === 'lb') {
      weight = +lbToKg(weightRaw).toFixed(1);
    } else {
      weight = +weightRaw.toFixed(1);
    }

    // if-else: resolve height to canonical cm regardless of displayed unit
    let heightCm;
    if (heightUnit === 'ftin') {
      const ft = parseFloat(heightFt.value) || 0;
      const inch = parseFloat(heightIn.value) || 0;
      heightCm = +ftInToCm(ft, inch).toFixed(1);
    } else {
      heightCm = parseFloat(heightInput.value);
    }

    const heightM = heightCm / 100;
    const bmi = +(weight / (heightM * heightM)).toFixed(1);

    const { category, message, colorVar } = classifyBMI(bmi);
    const colorValue = getComputedStyle(root).getPropertyValue(colorVar).trim();
    const extras = computeExtras(weight, heightCm, age, sex);

    // update accent + pulse line color
    root.style.setProperty('--accent', colorValue);

    // reveal result panel
    resultEmpty.classList.add('hidden');
    resultBody.classList.add('active');

    resultName.textContent = name + ' · Age ' + age + ' · ' + sex;
    resultBadge.textContent = category;
    resultBadge.style.background = colorValue;
    resultValue.style.color = colorValue;
    resultMessage.textContent = message;
    gaugeMarker.style.left = gaugePercent(bmi) + '%';
    idealWeightValue.textContent = extras.idealMin + '–' + extras.idealMax + ' kg';
    bmrValue.textContent = extras.bmr + ' kcal (≈' + extras.maintenance + '/day)';

    animateNumber(resultValue, bmi, 700);

    const now = new Date();
    const timeStr = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0') + ':' + String(now.getSeconds()).padStart(2,'0');

    const record = {
      name, age, sex, weight, heightCm, bmi, category, message,
      time: timeStr, color: colorValue, sessionId,
      idealMin: extras.idealMin, idealMax: extras.idealMax, bmr: extras.bmr, maintenance: extras.maintenance
    };
    latestRecord = record;
    history.push(record);
    renderHistory();
    renderLiveQR(record);
    recordSubmission(record);

    form.reset();
  });

})();