document.addEventListener('DOMContentLoaded', function(){
 var sleepHours = null;
 var sleepQuality = "보통";
 var driverPerclos = 15;

 var faceLandmarker = null;
 var stream = null;
 var running = false;
 var lastVideoTime = -1;
 var closedStart = null;
 var lastBeep = 0;

 var microEvents = [];
 var earHistory = [];
 var inMicrosleep = false;

 function showPage(id){
  var pages = document.querySelectorAll('.page');
  for(var i = 0; i < pages.length; i++){
   pages[i].classList.remove('active');
  }
  var target = document.getElementById(id);
  if(target) target.classList.add('active');

  try{
   if(id === 'sleep'){
    drawBrainWave();
    drawHypnogram(sleepHours || 7, sleepQuality);
    drawCrossSpectrum(sleepHours || 7, sleepQuality);
   }else if(id === 'driver'){
    drawEarChart();
   }
  }catch(err){}
 }

 function bind(id, evt, fn){
  var el = document.getElementById(id);
  if(el) el.addEventListener(evt, fn);
 }

 var navButtons = document.querySelectorAll('[data-page]');
 for(var b = 0; b < navButtons.length; b++){
  (function(btn){
   btn.addEventListener('click', function(){
    showPage(btn.getAttribute('data-page'));
   });
  })(navButtons[b]);
 }

 function sleepAnalysis(){
  var h = Number(document.getElementById('hours').value);
  if(!Number.isFinite(h) || h < 1 || h > 24){
   alert('1~24시간 사이로 입력해 주세요.');
   return;
  }
  sleepHours = h;
  sleepQuality = document.getElementById('quality').value;
  var debt = Math.max(0, 8 - h).toFixed(1);

  document.getElementById('homeSleep').textContent = h + '시간';
  document.getElementById('sleepResult').innerHTML =
   '<strong>입력 수면 시간:</strong> ' + h + '시간 / <strong>만족도:</strong> ' + sleepQuality + '<br>' +
   '<strong>추정 수면 부채(8시간 기준):</strong> ' + debt + '시간<br>' +
   '아래 <strong>수면 단계 그래프</strong>와 <strong>뇌파 크로스 스펙트럼</strong>이 갱신되었습니다.';

  drawHypnogram(h, sleepQuality);
  drawCrossSpectrum(h, sleepQuality);
  drawBrainWave();
 }

 function drawHypnogram(hours, quality){
  var c = document.getElementById('hypnogram');
  if(!c) return;
  var ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  var stages = ['Awake', 'REM', 'Light', 'Deep'];
  var padL = 70, padR = 20, padT = 25, padB = 35;
  var w = c.width - padL - padR;
  var h = c.height - padT - padB;

  ctx.strokeStyle = '#203652';
  ctx.lineWidth = 1;
  ctx.font = '12px Arial';
  ctx.fillStyle = '#9bb3cc';
  for(var s = 0; s < stages.length; s++){
   var y = padT + (s / 3) * h;
   ctx.beginPath();
   ctx.moveTo(padL, y);
   ctx.lineTo(c.width - padR, y);
   ctx.stroke();
   ctx.fillText(stages[s], 15, y + 4);
  }

  var steps = Math.max(4, Math.round(hours * 2));
  for(var i = 0; i <= hours; i++){
   var x = padL + (i / hours) * w;
   ctx.fillText(i + 'h', x - 6, c.height - 10);
  }

  var pattern = [];
  var qualityOffset = quality === '좋음' ? 0 : (quality === '보통' ? 1 : 2);
  for(var j = 0; j < steps; j++){
   var cycle = j % 4;
   var stageIdx = 2;
   if(j === 0 || (quality === '낮음' && j % 5 === 0)) stageIdx = 0;
   else if(cycle === 1 && j < steps * 0.7) stageIdx = qualityOffset === 2 ? 2 : 3;
   else if(cycle === 3) stageIdx = 1;
   else stageIdx = 2;
   pattern.push(stageIdx);
  }

  ctx.strokeStyle = '#55d9ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for(var p = 0; p < pattern.length; p++){
   var x1 = padL + (p / steps) * w;
   var x2 = padL + ((p + 1) / steps) * w;
   var py = padT + (pattern[p] / 3) * h;
   if(p === 0) ctx.moveTo(x1, py);
   else ctx.lineTo(x1, py);
   ctx.lineTo(x2, py);
  }
  ctx.stroke();
 }

 function drawCrossSpectrum(hours, quality){
  var c = document.getElementById('crossSpectrum');
  if(!c) return;
  var ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  var padL = 55, padR = 25, padT = 30, padB = 45;
  var w = c.width - padL - padR;
  var h = c.height - padT - padB;

  ctx.strokeStyle = '#304f73';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, c.height - padB);
  ctx.lineTo(c.width - padR, c.height - padB);
  ctx.stroke();

  ctx.fillStyle = '#9bb3cc';
  ctx.font = '12px Arial';
  var bands = [
   {name: 'Delta (0.5-4Hz)', pos: 0.1},
   {name: 'Theta (4-8Hz)', pos: 0.3},
   {name: 'Alpha (8-12Hz)', pos: 0.52},
   {name: 'Beta (13-30Hz)', pos: 0.8}
  ];
  for(var bi = 0; bi < bands.length; bi++){
   ctx.fillText(bands[bi].name, padL + bands[bi].pos * w - 38, c.height - 15);
  }
  ctx.fillText('Power', 10, padT + 10);

  var deltaPeak = quality === '좋음' ? 0.92 : (quality === '보통' ? 0.68 : 0.42);
  var thetaPeak = quality === '좋음' ? 0.55 : 0.62;
  var alphaPeak = quality === '좋음' ? 0.35 : 0.48;
  var betaPeak  = quality === '낮음' ? 0.72 : (hours < 6 ? 0.58 : 0.25);

  var gradient = ctx.createLinearGradient(padL, padT, padL, c.height - padB);
  gradient.addColorStop(0, 'rgba(97, 215, 255, 0.55)');
  gradient.addColorStop(1, 'rgba(97, 215, 255, 0.05)');

  ctx.beginPath();
  ctx.moveTo(padL, c.height - padB);
  for(var i = 0; i <= 100; i++){
   var t = i / 100;
   var val =
    deltaPeak * Math.exp(-Math.pow((t - 0.10) / 0.09, 2)) +
    thetaPeak * Math.exp(-Math.pow((t - 0.30) / 0.10, 2)) +
    alphaPeak * Math.exp(-Math.pow((t - 0.52) / 0.09, 2)) +
    betaPeak  * Math.exp(-Math.pow((t - 0.80) / 0.12, 2));
   ctx.lineTo(padL + t * w, c.height - padB - Math.min(val, 1) * h);
  }
  ctx.lineTo(c.width - padR, c.height - padB);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  ctx.beginPath();
  for(var k = 0; k <= 100; k++){
   var t2 = k / 100;
   var val2 =
    deltaPeak * Math.exp(-Math.pow((t2 - 0.10) / 0.09, 2)) +
    thetaPeak * Math.exp(-Math.pow((t2 - 0.30) / 0.10, 2)) +
    alphaPeak * Math.exp(-Math.pow((t2 - 0.52) / 0.09, 2)) +
    betaPeak  * Math.exp(-Math.pow((t2 - 0.80) / 0.12, 2));
   var x2 = padL + t2 * w;
   var y2 = c.height - padB - Math.min(val2, 1) * h;
   if(k === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
  }
  ctx.strokeStyle = '#61d7ff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
 }

 function drawBrainWave(){
  var c = document.getElementById('brain');
  if(!c) return;
  var ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#55d9ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for(var x = 0; x < c.width; x++){
   var y = 80 + Math.sin(x * 0.06) * 24 + Math.sin(x * 0.17) * 11;
   if(x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
 }

 function drawEarChart(){
  var c = document.getElementById('earChart');
  if(!c) return;
  var ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  var padL = 45, padR = 15, padT = 20, padB = 25;
  var w = c.width - padL - padR;
  var h = c.height - padT - padB;
  var minE = 0.05, maxE = 0.45;

  var thrY = padT + (1 - (0.22 - minE) / (maxE - minE)) * h;
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = '#ff5e5e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padL, thrY);
  ctx.lineTo(c.width - padR, thrY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#ff9999';
  ctx.font = '12px Arial';
  ctx.fillText('0.22', 8, thrY + 4);
  ctx.fillStyle = '#9bb3cc';
  ctx.fillText('EAR', 8, padT + 8);

  if(earHistory.length < 2){
   ctx.fillStyle = '#6f88a3';
   ctx.fillText('카메라를 시작하면 실시간 EAR 파형이 여기에 표시됩니다.', padL + 20, c.height / 2);
   return;
  }

  ctx.strokeStyle = '#61d7ff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for(var i = 0; i < earHistory.length; i++){
   var x = padL + (i / Math.max(1, earHistory.length - 1)) * w;
   var clamped = Math.max(minE, Math.min(maxE, earHistory[i]));
   var y = padT + (1 - (clamped - minE) / (maxE - minE)) * h;
   if(i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
 }

 function updateMicroLog(){
  var ul = document.getElementById('microLog');
  document.getElementById('microCount').textContent = microEvents.length + '회';
  if(microEvents.length === 0){
   ul.innerHTML = '<li>아직 감지된 미세수면 기록이 없습니다.</li>';
   return;
  }
  var html = '';
  for(var i = microEvents.length - 1; i >= 0; i--){
   html += '<li><strong>[' + microEvents[i].time + ']</strong> 미세수면 감지 — 연속 눈 감김 <strong>' + microEvents[i].duration + '초</strong></li>';
  }
  ul.innerHTML = html;
 }

 function clearMicroLog(){
  microEvents = [];
  earHistory = [];
  updateMicroLog();
  drawEarChart();
 }

 function playBeep(){
  var now = Date.now();
  if(now - lastBeep < 1000) return;
  lastBeep = now;
  try{
   var AudioCtx = window.AudioContext || window.webkitAudioContext;
   var audioCtx = new AudioCtx();
   var osc = audioCtx.createOscillator();
   var gain = audioCtx.createGain();
   osc.type = 'sine';
   osc.frequency.value = 880;
   osc.connect(gain);
   gain.connect(audioCtx.destination);
   osc.start();
   setTimeout(function(){ osc.stop(); audioCtx.close(); }, 250);
  }catch(e){}
 }

 function dist(a, b){
  return Math.hypot(a.x - b.x, a.y - b.y);
 }

 function calcEAR(lm, idx){
  var v1 = dist(lm[idx[1]], lm[idx[5]]);
  var v2 = dist(lm[idx[2]], lm[idx[4]]);
  var h = dist(lm[idx[0]], lm[idx[3]]);
  return (v1 + v2) / (2 * h);
 }

 async function initFaceModel(){
  if(faceLandmarker) return;
  document.getElementById('cameraResult').textContent = 'AI 얼굴 인식 모델을 불러오는 중입니다... (최초 1회 몇 초 소요)';
  var mp = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14");
  var vision = await mp.FilesetResolver.forVisionTasks(
   "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
  );
  faceLandmarker = await mp.FaceLandmarker.createFromOptions(vision, {
   baseOptions: {
    modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
    delegate: "GPU"
   },
   runningMode: "VIDEO",
   numFaces: 1
  });
 }

 async function startCamera(){
  try{
   await initFaceModel();
   stream = await navigator.mediaDevices.getUserMedia({video: true, audio: false});
   var video = document.getElementById('camera');
   video.srcObject = stream;
   running = true;
   document.getElementById('cameraResult').textContent = '실시간 눈 감김 및 미세수면 감지 중... 정면을 바라보세요.';
   video.addEventListener('loadeddata', predictLoop);
  }catch(e){
   document.getElementById('cameraResult').textContent =
    '카메라 또는 AI 모델 로딩에 실패했습니다. 브라우저 권한과 인터넷 연결, 그리고 로컬 서버(Live Server 등) 실행 여부를 확인해 주세요.';
  }
 }

 function stopCamera(){
  running = false;
  if(inMicrosleep && closedStart !== null){
   var dur = ((performance.now() - closedStart) / 1000).toFixed(1);
   var tStr = new Date().toLocaleTimeString('ko-KR', {hour12:false});
   microEvents.push({time: tStr, duration: dur});
   updateMicroLog();
  }
  inMicrosleep = false;
  closedStart = null;
  if(stream) stream.getTracks().forEach(function(t){ t.stop(); });
  stream = null;
  document.getElementById('camera').srcObject = null;
  document.getElementById('driverCard').classList.remove('alert-danger');
  document.getElementById('cameraResult').textContent = '카메라 종료';
  document.getElementById('earVal').textContent = '-';
  document.getElementById('closedTime').textContent = '0.0초';
 }

 function predictLoop(){
  if(!running) return;
  var video = document.getElementById('camera');
  if(video.currentTime !== lastVideoTime && faceLandmarker){
   lastVideoTime = video.currentTime;
   var res = faceLandmarker.detectForVideo(video, performance.now());
   var card = document.getElementById('driverCard');

   if(res.faceLandmarks && res.faceLandmarks.length > 0){
    var lm = res.faceLandmarks[0];
    var leftEAR = calcEAR(lm, [33, 160, 158, 133, 153, 144]);
    var rightEAR = calcEAR(lm, [362, 385, 387, 263, 373, 380]);
    var ear = (leftEAR + rightEAR) / 2;
    document.getElementById('earVal').textContent = ear.toFixed(3);

    earHistory.push(ear);
    if(earHistory.length > 80) earHistory.shift();
    drawEarChart();

    if(ear < 0.22){
     if(closedStart === null) closedStart = performance.now();
     var sec = (performance.now() - closedStart) / 1000;
     document.getElementById('closedTime').textContent = sec.toFixed(1) + '초';

     if(sec >= 1.5){
      inMicrosleep = true;
      card.classList.add('alert-danger');
      document.getElementById('cameraResult').innerHTML =
       '<strong style="color:#ff7b7b">🚨 미세수면(졸음) 감지! 눈을 떠주세요!</strong>';
      document.getElementById('homeDriver').textContent = '위험';
      driverPerclos = 85;
      document.getElementById('perclos').value = 85;
      document.getElementById('perclosVal').textContent = '85%';
      playBeep();
     }else{
      document.getElementById('cameraResult').textContent = '눈 감김 감지 중...';
     }
    }else{
     if(inMicrosleep && closedStart !== null){
      var dur = ((performance.now() - closedStart) / 1000).toFixed(1);
      var tStr = new Date().toLocaleTimeString('ko-KR', {hour12:false});
      microEvents.push({time: tStr, duration: dur});
      updateMicroLog();
     }
     inMicrosleep = false;
     closedStart = null;
     card.classList.remove('alert-danger');
     document.getElementById('closedTime').textContent = '0.0초';
     document.getElementById('cameraResult').textContent = '정상 주시 중 (눈 뜸 양호)';
     document.getElementById('homeDriver').textContent = '양호';
     driverPerclos = 15;
     document.getElementById('perclos').value = 15;
     document.getElementById('perclosVal').textContent = '15%';
    }
   }else{
    document.getElementById('cameraResult').textContent = '얼굴을 찾지 못했습니다. 카메라 정면으로 이동해 주세요.';
   }
  }
  requestAnimationFrame(predictLoop);
 }

 function updateDriverSim(){
  driverPerclos = Number(document.getElementById('perclos').value);
  document.getElementById('perclosVal').textContent = driverPerclos + '%';
  var statusText = '정상 (전방 주시 양호)';
  var homeText = '양호';
  if(driverPerclos >= 60){
   statusText = '위험 (졸음 경고 필요)';
   homeText = '위험';
  }else if(driverPerclos >= 30){
   statusText = '주의 (피로 징후 감지)';
   homeText = '주의';
  }
  document.getElementById('driverSimResult').textContent = '현재 상태: ' + statusText;
  document.getElementById('homeDriver').textContent = homeText;
 }

 function makeReport(){
  if(sleepHours === null){
   document.getElementById('reportResult').textContent = '먼저 [수면 분석] 탭에서 수면 분석을 실행해 주세요.';
   document.getElementById('scoreBar').style.width = '0%';
   return;
  }
  var sleepTimeScore = Math.min(40, (sleepHours / 8) * 40);
  var qualityScore = sleepQuality === '좋음' ? 20 : (sleepQuality === '보통' ? 12 : 5);
  var microPenalty = Math.min(20, microEvents.length * 7);
  var driverScore = Math.max(0, 40 - (driverPerclos * 0.3) - microPenalty);
  var total = Math.round(sleepTimeScore + qualityScore + driverScore);

  var badge = '<span class="badge safe">안전</span>';
  var advice = '충분한 수면과 양호한 눈 감김 상태를 유지하고 있습니다.';
  var barColor = '#32d296';

  if(total < 55){
   badge = '<span class="badge danger">위험</span>';
   advice = '졸음 운전 위험이 높습니다. 운전을 피하고 충분한 휴식 또는 짧은 수면을 권장합니다.';
   barColor = '#ff5e5e';
  }else if(total < 80){
   badge = '<span class="badge warn">주의</span>';
   advice = '약간의 피로가 누적되어 있습니다. 장거리 운전 시 주기적인 환기와 휴식이 필요합니다.';
   barColor = '#ffd15c';
  }

  var bar = document.getElementById('scoreBar');
  bar.style.width = total + '%';
  bar.style.background = barColor;

  document.getElementById('reportResult').innerHTML =
   '<strong>종합 안전 점수:</strong> ' + total + ' / 100점 ' + badge + '<br>' +
   '<strong>수면 기록:</strong> ' + sleepHours + '시간 (만족도: ' + sleepQuality + ')<br>' +
   '<strong>눈 감김 비율:</strong> ' + driverPerclos + '% / <strong>누적 미세수면:</strong> ' + microEvents.length + '회<br>' +
   '<strong>권장 조치:</strong> ' + advice;

  var causeMsg = '';
  if(microEvents.length > 0){
   var totalSec = 0;
   for(var m = 0; m < microEvents.length; m++){ totalSec += Number(microEvents[m].duration); }
   var debt = Math.max(0, 8 - sleepHours).toFixed(1);
   causeMsg += '주행(테스트) 중 총 <strong>' + microEvents.length + '회(누적 ' + totalSec.toFixed(1) + '초)</strong>의 미세수면이 감지되었습니다.<br>';
   if(sleepHours < 6 || sleepQuality === '낮음'){
    causeMsg += '어젯밤 수면 시간이 <strong>' + sleepHours + '시간(수면 부채 ' + debt + '시간)</strong>이고 만족도가 <strong>' + sleepQuality + '</strong>으로 낮아, 깊은 수면(Delta파) 회복 부족이 미세수면 발생의 주요 원인으로 추정됩니다.';
   }else{
    causeMsg += '수면 기록은 비교적 양호했으나, 단조로운 환경·장시간 주시 또는 순간적인 피로 누적에 의해 미세수면이 발생했을 가능성이 있습니다. 잠시 환기하거나 휴식을 취하세요.';
   }
  }else{
   if(sleepHours < 6 || sleepQuality === '낮음'){
    causeMsg = '현재 미세수면은 감지되지 않았지만, 어젯밤 수면 부족(' + sleepHours + '시간) 및 낮은 만족도(' + sleepQuality + ')로 인해 <strong>주행 중 갑자기 미세수면으로 이어질 잠재 위험이 높습니다.</strong>';
   }else{
    causeMsg = '미세수면이 감지되지 않았으며, 수면 시간(' + sleepHours + '시간)과 만족도(' + sleepQuality + ')도 양호합니다.';
   }
  }
  document.getElementById('causeResult').innerHTML = causeMsg;
 }

 bind('btnSleep', 'click', sleepAnalysis);
 bind('btnStartCam', 'click', startCamera);
 bind('btnStopCam', 'click', stopCamera);
 bind('btnClearLog', 'click', clearMicroLog);
 bind('perclos', 'input', updateDriverSim);
 bind('btnReport', 'click', makeReport);

 try{
  drawBrainWave();
  drawHypnogram(7, '보통');
  drawCrossSpectrum(7, '보통');
  drawEarChart();
 }catch(e){}
});
