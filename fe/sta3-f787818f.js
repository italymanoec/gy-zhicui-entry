var GY_FE_SHA_='f787818f';

var TOKEN = null, ME = null, UNITS = [], OPTS = {}, PARKS = [];
/* 禁止靜默失敗：任何未攔截的 JS 例外一律顯示在畫面最上方。
   2026-08-15 事故——sumPark() 誤呼叫不存在的 checkSix()，整支腳本在載入時中斷，
   btnSubmit 的 onclick 從未綁上，按送出完全沒反應也沒訊息。 */
window.onerror = function (msg, src, line, col) {
  try {
    var box = document.getElementById('jsErr');
    if (box) box.innerHTML = '<div class="msg err">畫面程式發生錯誤，請截圖回報專案經理，先改用紙本：\n' +
      esc(String(msg)) + '（第 ' + esc(line) + ':' + esc(col) + ' 行）</div>';   /* 【令#1020_1653 資安】錯誤訊息可能夾使用者輸入，跳脫後再放 */
  } catch (e) {}
  try { bootLdEnd_(); } catch (e) {}   /* 【交接31-2】紅字已在畫面上：開頁「載入中…」不再掛著 */
  return false;
};
/* ── S-18 深修（2026-08-23 指令單1150）：送出「完全沒反應」的根治 ──
   8/15 事故一：sumPark() 誤呼叫不存在的 checkSix()，腳本載入時中斷，
   第 460 行的 $('btnSubmit').onclick 從未執行 → 按鈕永遠沒綁上 → 按下去毫無回饋。
   加 window.onerror 只治了「有紅字」，沒治「按鈕還是死的」，所以同型會再犯。
   三層改法：
   ① 綁定改事件委派，在腳本最前面就掛到 document 上，不依賴後面任何一行跑得到；
   ② 送出邏輯改成具名函式宣告 doSubmit()——函式宣告在腳本開始執行時就已提升，
      即使後面某行執行期爆掉，doSubmit 仍存在、仍叫得動；
   ③ 連 doSubmit 都沒有（解析期就壞）時，委派層直接把紅字打在畫面上，絕不靜默。
   另加 BOOT_OK 載入自檢：4 秒內沒跑到腳本最後一行就在畫面喊出來。 */
var BOOT_OK = false;
document.addEventListener('click', function (e) {
  var t = e.target;
  if (!t || t.id !== 'btnSubmit') return;
  e.preventDefault();
  if (typeof doSubmit === 'function') { doSubmit(); return; }
  try {
    var box = document.getElementById('jsErr');
    if (box) box.innerHTML = '<div class="msg err">送出功能尚未就緒（畫面程式載入中斷）。請重新整理；若仍如此請截圖回報專案經理，本單先改用紙本。</div>';
  } catch (err) {}
}, false);
setTimeout(function () {
  if (BOOT_OK) return;
  try {
    var box = document.getElementById('jsErr');
    if (box && !box.innerHTML) box.innerHTML = '<div class="msg err">畫面程式未完整載入，部分欄位可能沒反應。請重新整理；若仍如此請截圖回報專案經理，本單先改用紙本。</div>';
  } catch (err) {}
}, 4000);

var $ = function (id) { return document.getElementById(id); };
var FIELDS = ['docNo','orderDate','buyerName','buyerId','buyerPhone','buyerAddr','buyerEmail',
  'coName','coId','coPhone','coAddr','coEmail','familyPhone','unit','houseArea',
  'parkFloor','parkType','parkNo','parkPrice1',
  'parkFloor2','parkType2','parkNo2','parkPrice2',
  'parkFloor3','parkType3','parkNo3','parkPrice3',
  'parkCount','housePrice','parkPrice','totalPrice','depositAmount','depositMethod','chkBank','chkNo',
  'chkAcct','chkDate','topupDate','topupAmount','signDate','signAmount','sealNeed','renoNeed','renoAmount','payDetail','g_deposit',
  'g_sign','g_seal','g_tax','g_loan','g_total','collectDue','collectGot','recvAmount','recvDate','noteStd','noteCase',
  'giftItem','giftInstall','giftCond','proxyName','proxyReason','rawNote',
  'buyerBirth','coBirth'];   /* 【令#0928_2034】生日（滾輪選，yyyy-mm-dd） */

/* ── 小工具 ── */
function busy(on){ $('spin').className = on ? 'spin on' : 'spin'; }
function say(box, cls, txt){ $(box).innerHTML = txt ? '<div class="msg '+cls+'">'+esc(txt)+'</div>' : ''; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){
  return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }   /* 【令#1020_1653 資安】單引號也跳脫（放進 '…' 屬性時不會被截斷） */
function nz(v){ var n = Number(String(v==null?'':v).replace(/[,\s]/g,'')); return isNaN(n)?0:n; }
function has(v){ return String(v==null?'':v).trim() !== ''; }
function comma(n){ return Number(n).toLocaleString('en-US'); }
/** 西元 yyyy-mm-dd → 民國顯示（存檔一律西元）*/
function roc(s){ if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  var p = s.split('-'); return '民國 ' + (Number(p[0])-1911) + ' 年 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日'; }
/* 表單一律以「萬」輸入。提示顯示換算後的元，順便擋「把元填進來」的手誤。 */
function yuanHint(v){
  if (!has(v)) return '';
  var n = nz(v);
  // 修 v15 誤植：換算結果的單位是「元」（早前全域改萬時誤傷此處）
  var s = comma(n) + ' 萬 ＝ ' + (n*10000).toLocaleString('en-US') + ' 元';
  if (n >= 100000) s += '　⚠ 這個數字看起來像用「元」填的，本欄單位是「萬」';
  return s;
}
/* UX4：金額欄千分位即時顯示（值本身可含逗號，nz() 會剝掉） */
function fmtMoneyEl(el){
  /* 【令#0929_1854 G】單位是「萬」，要留得住小數（157.3 萬）；原本只留數字，會把 157.3 吃成 1,573 */
  var s = String(el.value).replace(/[^0-9.]/g, ''), i = s.indexOf('.');
  if (i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '');
  if (!s){ el.value = ''; return; }
  var ip = s.split('.')[0], dp = i >= 0 ? '.' + s.split('.')[1] : '';
  el.value = (ip ? Number(ip).toLocaleString('en-US') : '0') + dp;
}
/* 【C12】Google 服務並發／次數上限的原文（英文或「同時呼叫服務的次數過多：試算表」）→ 白話；不是這類就回空字串。
   只給「顯示給人看」的地方用；loadUnits 的自動重試仍比對原文，不經這裡。 */
function busyQuotaMsg_(m){
  return /同時呼叫服務的次數過多|短時間內呼叫服務的次數過多|too many simultaneous invocations|invoked too many times|Service invoked too many times/i.test(String(m || ''))
    ? '系統忙碌（多人同時操作，Google 暫時擋下這次呼叫），這次沒有處理。請等 10 秒再按一次。' : '';
}
/* UX4：手機 10 碼檢核（提示不擋送出） */
/* 【C14】P9 電話欄：先去掉 -、空白等非數字，再限 10 碼（原本 maxlength=10 先截，貼「0912-345-678」會剩「0912-345-6」）。
   值沒變就不回寫，避免游標亂跳。 */
function phoneClean_(el){
  var d = String(el.value == null ? '' : el.value).replace(/[^0-9]/g, '').slice(0, 10);
  if (el.value !== d) el.value = d;
  return d;
}
function phoneHint(el, hintId){
  var d = String(el.value).replace(/[^0-9]/g, '');
  $(hintId).textContent = !d ? '' :
    (d.length === 10 && d.indexOf('09') === 0 ? '' :
     '⚠ 手機應為 09 開頭共 10 碼（目前 ' + d.length + ' 碼）');
}

/* ── 【令#0928_2001】C 草稿：帳號＋戶別分鍵、每格即存（取代 UX2 單一鍵）──
 * 鍵＝bk3_draft_v2|<帳號>|<戶別>；還沒選戶別記在「_」，選定後併進該戶。
 * 重整／斷線／驗證失敗／逾時／登入逾期一律不清、不 reload；只有「清空」與送出成功才刪。
 * 回到填單＝最近一份自動還原並列出「未送出草稿」；同戶再選預設帶回。
 * 舊鍵 bk3_draft_v1（不分帳號）第一次進來時搬進目前帳號，之後刪掉。 */
var DRAFT_NS = 'bk3_draft_v2|', DRAFT_OLD = 'bk3_draft_v1', draftTimer = null, DRAFT_READY = false, DRAFT_UNIT = '';
var DRAFT_SKIP_ = ['orderDate','topupDate','signDate'];   // 系統自動帶的日期，不算「有填」
/* 【長單_20261117_1210_116 第 3 項】「選了戶別，系統自己跟著帶的那幾格」也不算「有填」。
   改前實況（總經理 12:00 M01 正式 @497）：只按了銷控板「填這一戶」、一個客戶資料都沒填，
   「未送出草稿」當場就多一筆「A1-15F（訂購人未填）」——因為 unit 一有值 draftHasAny_ 就成立。
   這三格都是選戶別之後由系統帶的：unit（填這一戶／下拉選的）、houseArea（onUnitChange 依銷控帶）、
   collectDue（選戶別自動帶 20 萬，見 onUnitChange）。
   ⇒ 只有這幾格有值時不存草稿；業務一打任何一個真正自己填的欄（姓名／電話／金額…）就照舊存。 */
var DRAFT_UNITAUTO_ = ['unit','houseArea','collectDue'];
function draftKey_(unit){ return DRAFT_NS + (ME ? ME.id : '') + '|' + (unit || '_'); }
function draftHasAny_(p){
  /* 【單116 第 3 項】DRAFT_UNITAUTO_（unit／houseArea／collectDue）跟 DRAFT_SKIP_ 一樣不算「有填」 */
  return FIELDS.some(function(k){ return DRAFT_SKIP_.indexOf(k) < 0 && DRAFT_UNITAUTO_.indexOf(k) < 0 && String(p[k] == null ? '' : p[k]).trim() !== ''; }) ||
         (p.cards && p.cards.length) || !!p.consent;
}
/* 【交接379 瘦身】原本 draftCollect_／payload 各抄一份（見 交接379/報告.md） */
function fieldsCollect_(){
  var p = {};
  FIELDS.forEach(function(k){ p[k] = $(k).value; });
  for (var i=1;i<=7;i++) p['sp'+i] = $('sp'+i).checked;
  p.idCopy2 = $('idCopy2').checked; p.sentScrivener = $('sentScrivener').checked;   // D3 雙證件勾稽
  var c = document.querySelector('input[name="consent"]:checked');
  p.consent = c ? c.value : '';
  return p;
}
function draftCollect_(){
  var p = fieldsCollect_();
  p.cards = cardsValue();
  p._who = ME ? ME.id : ''; p._unit = p.unit || '';
  p._t = new Date().toISOString();
  return p;
}
function draftPut_(unit, p){ localStorage.setItem(draftKey_(unit), JSON.stringify(p)); }
function saveDraft(){
  clearTimeout(draftTimer); draftTimer = null;
  if (!ME || !DRAFT_READY || draftOff_()) return;
  try {
    var p = draftCollect_();
    if (!draftHasAny_(p)) return;
    draftPut_(p.unit, p);
    if (p.unit) localStorage.removeItem(draftKey_(''));   // 未選戶那份已併進本戶
    DRAFT_UNIT = p.unit || '';
    drawDraftBox_(p);
  } catch(e) {}
}
function scheduleDraft(){ clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 300); }
function clearDraft(unit){
  clearTimeout(draftTimer); draftTimer = null;
  try {
    localStorage.removeItem(draftKey_(unit === undefined ? $('unit').value : unit));
    localStorage.removeItem(draftKey_(''));
  } catch(e) {}
  DRAFT_UNIT = '';
  drawDraftBox_(null);
}
function draftOff_(){ try { return isViewer_(); } catch(e) { return false; } }   // 檢視帳不存草稿
function listDrafts_(){
  var out = [];
  if (!ME) return out;
  var pre = DRAFT_NS + ME.id + '|';
  try {
    for (var i = 0; i < localStorage.length; i++){
      var k = localStorage.key(i);
      if (!k || k.indexOf(pre) !== 0) continue;
      var p; try { p = JSON.parse(localStorage.getItem(k)); } catch(e) { continue; }
      if (!p || !draftHasAny_(p)) continue;
      out.push({ key: k, unit: k.slice(pre.length) === '_' ? '' : k.slice(pre.length), p: p });
    }
  } catch(e) {}
  out.sort(function(a, b){ return String(b.p._t || '').localeCompare(String(a.p._t || '')); });
  return out;
}
/* 【長單_20261121_2235_194】這個鍵是不是「現在登入的這個帳號」名下的草稿。 */
function draftMine_(k){ return !!(ME && k && String(k).indexOf(DRAFT_NS + ME.id + '|') === 0); }
/* 【長單_20261121_2235_194 第 3 點】演練草稿一次收走。
 * 草稿只存在各人瀏覽器的本機儲存區（伺服器、試算表都沒有），所以 11/20 整場歸零（長單170）清不到，
 * 只能由頁面自己在各台裝置上收：進填單時把這台瀏覽器裡**所有帳號**名下、訂購人含「演練／測試／實按／本植」、
 * 而且是歸零線（2026-11-22 00:00 台北）之前存的草稿，原文搬到備份鍵 bk3_draftbak_20261121|<帳號>|<戶別>，
 * 備份回讀一致才清原鍵。不是演練的、歸零線之後存的（之後的演練照常能用草稿）、沒有暫存時刻的，一格不動。
 * 下次整場歸零要連草稿一起收：把 DRAFT_SWEEP_BEFORE_ 改成那一次的歸零時刻再上版。 */
var DRAFT_BAK_NS_ = 'bk3_draftbak_20261121|', DRAFT_SWEEP_BEFORE_ = '2026-11-21T16:00:00.000Z', DRAFT_SWEEP_RE_ = /演練|測試|實按|本植/;
function draftSweepDrill_(){
  var n = 0;
  try {
    var ks = [];
    for (var i = 0; i < localStorage.length; i++){ var k = localStorage.key(i); if (k && k.indexOf(DRAFT_NS) === 0) ks.push(k); }
    ks.forEach(function(k){
      var raw = localStorage.getItem(k), p = null;
      try { p = JSON.parse(raw); } catch(e) { return; }
      if (!p || !DRAFT_SWEEP_RE_.test(String(p.buyerName == null ? '' : p.buyerName))) return;
      if (!p._t || !(String(p._t) < DRAFT_SWEEP_BEFORE_)) return;
      var bk = DRAFT_BAK_NS_ + k.slice(DRAFT_NS.length);
      localStorage.setItem(bk, raw);
      if (localStorage.getItem(bk) === raw){ localStorage.removeItem(k); n++; }
    });
  } catch(e) {}
  return n;
}
function hhmm_(iso){
  var t = iso ? new Date(iso) : null; if (!t || isNaN(t)) return '';
  return (t.getMonth()+1) + '/' + t.getDate() + ' ' + t.getHours() + ':' + ('0'+t.getMinutes()).slice(-2) + ':' + ('0'+t.getSeconds()).slice(-2);
}
function drawDraftBox_(cur){
  var box = $('draftBox'); if (!box || !ME) return;
  var ds = listDrafts_(), curUnit = $('unit') ? $('unit').value : '';
  /* 【長單_20261117_1850_132】0 份不顯示（整塊不畫）；有草稿縮成一行「未送出草稿 N 份 ▸」，點開才列。
     列的內容、帶回／刪除兩顆鈕、key 一個字都沒改 —— 只是外面包一層 details。 */
  var last0 = cur || (ds.filter(function(d){ return (d.unit || '') === (curUnit || ''); })[0] || {}).p;
  /* 【單 139 第 3 條】原本那顆 ⓘ 印在 details 外面（見下面），沒有草稿時（0 份不畫 details）
     就變成頂端一顆「沒有對象的 ⓘ」——總經理 11/17 22:2X 在 @501 點名的雜物。
     改成：ⓘ 併進「未送出草稿 N 份 ▸」那一行裡，沒有草稿就整個不印。 */
  var dtxt0 = '草稿每格即存本機：帳號 ' + ME.id + '｜戶別 ' + (curUnit || '未選') +
              (last0 ? '｜' + hhmm_(last0._t) : '') + '。重整、斷線、逾時都不會清掉；按「清空」或送出成功才刪。';
  var h = '';
  if (ds.length){
    h += '<details id="draftFold"><summary class="dsum">未送出草稿 ' + ds.length + ' 份' +
         '<span class="ihelp" data-tipfor="1" title="' + esc(dtxt0) + '">i</span></summary>';
    ds.forEach(function(d){
      var on = (d.unit || '') === (curUnit || '');
      h += '<div class="drow"><b>' + esc(d.unit || '未選戶別') + '</b><span>' + esc(d.p.buyerName || '（訂購人未填）') +
           '</span><span class="mini">' + esc(hhmm_(d.p._t)) + ' 暫存</span>' +
           (on ? '<span class="pill">填單中</span>' : '<button class="btn sec" type="button" data-dload="' + esc(d.key) + '">帶回</button>') +
           '<button class="btn sec" type="button" data-ddel="' + esc(d.key) + '">刪除</button></div>';
    });
    h += '</details>';
  }
  var last = last0;
  /* 【單 132】這一行收進 (i)：字留原地（.tipped 只是不佔畫面一行）。
     【單 139】ⓘ 已經併進上面那一行草稿裡，這裡只留字（#draftStat 照舊在 DOM，給既有判準讀 textContent）。 */
  h += '<div class="dstat tipped" id="draftStat">草稿每格即存本機：帳號 <b>' + esc(ME.id) + '</b>｜戶別 <b>' + esc(curUnit || '未選') + '</b>' +
       (last ? '｜' + esc(hhmm_(last._t)) : '') + '。重整、斷線、逾時都不會清掉；按「清空」或送出成功才刪。</div>';
  box.innerHTML = h;
}
/** 把某份草稿灌回整張表（先存目前這份，免得互相蓋掉）。 */
function draftLoad_(p, why){
  saveDraft();
  DRAFT_READY = false;
  try {
    clearForm(true);
    fillFormFromPayload(p);
    DRAFT_UNIT = p.unit || '';
  } finally { DRAFT_READY = true; }
  /* 【長單_20261117_2224_139 第 4 條】原本是一整條黃底（「已還原未送出草稿：戶別 A1-15F（… 暫存）。
     不要了按該列『刪除』或最下面『清空』。」），每次進填單頁都出現——Jeffrey 11/17 22:2X 點名。
     改成一行小字「已還原 A1-15F」、3 秒自動消失；要刪要清空的鈕本來就在下面「未送出草稿」那一列，
     不必在上面再講一次。灌回表單的值一個字沒動（還是同一支 fillFormFromPayload）。 */
  say('fMsg', 'ok', (why === '已還原未送出草稿')
        ? ('已還原 ' + (p.unit || '未選戶別'))
        : (why + '：' + (p.unit || '未選戶別')));
  (function(box){
    if (!box) return;
    var 現文 = box.innerHTML;
    setTimeout(function(){ if (box.innerHTML === 現文) box.innerHTML = ''; }, 3000);
  })($('fMsg'));
  try { draftDateNote_(p); } catch(e) {}   /* 【長單_20261117_0750_111 第 1 件】隔日以上的草稿：日期欄旁提示幾天前，值不動 */
  drawDraftBox_(p);
}
/** 手動換戶：這戶有草稿就預設帶回（同戶再填）；沒有就沿用畫面上已填的內容記到新戶。 */
function draftUnitSwitch_(){
  if (!ME || !DRAFT_READY) return;
  var u = $('unit').value;
  if (!u || u === DRAFT_UNIT) return;
  var raw = null; try { raw = localStorage.getItem(draftKey_(u)); } catch(e) {}
  if (DRAFT_UNIT){   // 先把前一戶的最後狀態記回前一戶
    try { var old = draftCollect_(); old.unit = DRAFT_UNIT; old._unit = DRAFT_UNIT;
          if (draftHasAny_(old)) draftPut_(DRAFT_UNIT, old); } catch(e) {}
  }
  if (raw){
    var p = null; try { p = JSON.parse(raw); } catch(e) {}
    if (p && draftHasAny_(p)){ DRAFT_UNIT = ''; draftLoad_(p, '戶別 ' + u + ' 有未送出草稿，已帶回'); return; }
  }
  DRAFT_UNIT = u; saveDraft();
}
/* ══ 【長單_20261117_0750_111 第 1 件】填單頁還原舊草稿後日期對不上 ══════════════════
 * 實況（總經理 11/17 07:45 在 M01 正式站 @494 親眼看到）：還原 A3-2F／11/14 20:07:58 的草稿後，
 *   「日期」欄是 2026/09/30，正下方那行卻寫「民國 115 年 11 月 17 日」。
 * 真因：日期欄旁那行民國字（hOrderDate／hChkDate／hTopupDate／hSignDate）只掛在 change 事件上
 *   （hookHints，本檔）。草稿／補件是用程式灌 value，**不會觸發 change** ⇒ 提示不重畫；
 *   而 draftLoad_ 會先叫 clearForm(true)，clearForm 已經把 orderDate 設成今天、hOrderDate 寫成今天的民國日
 *   ⇒ 緊接著灌回草稿的 2026-09-30，提示就留在「今天」那一版。值沒錯，是提示沒跟上。
 * 修法兩件，**都不自動改任何一格的值**：
 *   ① dateHintsSync_()：灌值之後把四格提示照現值重畫（fillFormFromPayload 尾端叫）。
 *   ② draftDateNote_()：還原隔日以上的草稿時，在日期欄旁明白提示「這是 N 天前草稿的日期，請確認」。
 *      訂購日照本植紅單做法＝實際收訂那天、由人填，所以**不自動帶今天、不自動改值**（單裡明文裁了）。 */
function dateHintsSync_(){
  [['orderDate','hOrderDate'],['chkDate','hChkDate'],['topupDate','hTopupDate'],['signDate','hSignDate']]
    .forEach(function(pr){
      var el = $(pr[0]), h = $(pr[1]);
      if (el && h) h.textContent = roc(el.value);   /* roc() 對非 yyyy-mm-dd 回空字串，空欄就清掉提示 */
    });
}
function draftDateNote_(p){
  var h = $('hOrderDate'), el = $('orderDate'); if (!h || !el) return;
  var v = el.value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
  var t = new Date(v + 'T00:00:00'); if (isNaN(t)) return;
  var td = new Date(); td.setHours(0, 0, 0, 0);
  var n = Math.round((td.getTime() - t.getTime()) / 86400000);
  if (n < 1) return;   /* 今天（或未來日）＝沒有「隔日以上」這件事，不加提示 */
  h.innerHTML = esc(roc(v)) + ' <b style="color:#b00020">⚠ 這是 ' + n + ' 天前草稿的日期，請確認</b>';
}
/** 由 payload 物件回填整張表單（草稿回填與 A4 補件重送共用） */
function fillFormFromPayload(p){
  FIELDS.forEach(function(k){ if (p[k] !== undefined && p[k] !== '') $(k).value = p[k]; });
  if (p.unit) rebuildUnitSelects(p.unit);   // B1 兩層：帶回時棟別連動且保住原戶別
  for (var i=1;i<=7;i++) $('sp'+i).checked = (p['sp'+i] === true || p['sp'+i] === '是');
  try { spAllSync_(); } catch(e) {}   /* 【長單_20261117_0755_112 第 1 項】灌值不觸發 change ⇒ 全勾鈕的字自己同步 */
  $('idCopy2').checked = (p.idCopy2 === true || p.idCopy2 === '是');                 // D3
  $('sentScrivener').checked = (p.sentScrivener === true || p.sentScrivener === '是');
  if (p.consent === '願意') $('consentYes').checked = true;
  else if (p.consent === '不願意') $('consentNo').checked = true;
  try { if ($('cTerms').querySelector('input:checked')) $('cTerms').open = true; } catch(e) {}   /* 【交接257】回填的單有勾過才展開，沒勾維持收合 */
  if (p.cards && p.cards.length){ $('cards').innerHTML=''; p.cards.forEach(addCard); }
  rebuildParkSelects();
  ['','2','3'].forEach(function(sfx){
    var v = p['parkNo'+sfx]; if (!v) return;
    var sel = $('parkNo'+sfx); sel.value = v;
    if (sel.value !== v){   // 草稿裡的車位已非可售：補一個標示選項，不無聲丟值（同戶別那套）
      var ox = document.createElement('option'); ox.value = v; ox.textContent = v + '　⚠ 目前非可售，送出會被擋';
      sel.appendChild(ox); sel.value = v;
    }
  });
  try { sixMarkRestored_(p); } catch(e) {}   /* 【令#0929_1854 G】 */
  sumPark(); checkAll();
  /* 【長單_20261117_0750_111 第 1 件】灌值之後一律重畫四格「民國」提示（見 dateHintsSync_ 的註）。 */
  try { dateHintsSync_(); } catch(e) {}
  /* 《2120》：草稿／補件帶回來的是**整串地址**與可能已填的車位 2／3。
     不做這一步，地址會只留在唯讀那格、四格是空的（看起來像資料掉了），
     車位 2／3 有值卻收在收合列裡（看起來像車位不見了）。 */
  try {
    addrSplit_('buyer'); addrSplit_('co');
    if (has($('parkNo2').value)) $('pkBlk2').style.display = '';
    if (has($('parkNo3').value)){ $('pkBlk2').style.display = ''; $('pkBlk3').style.display = ''; }
    pkSync(); totalAuto(); milestoneAuto();
    if (PAY_VIZ_) PAY_VIZ_();   // 收法帶回來了，刷卡／票據塊跟著展開
    bdRender_();
  } catch(e) { /* 四步化尚未初始化（例如腳本前段就掛了）時照原樣運作 */ }
}
/** 進填單（登入後／換帳號）：舊鍵搬家 → 最近一份還原 → 列出其餘。戶別／車位清單到了才叫，否則車位選不回去。 */
function restoreDraft(){
  if (!ME) return;
  DRAFT_READY = false;
  /* 【長單_20261121_2235_194】上一趟問出來的黃框先收掉：黃框是照「當時登入的帳號」問的，
     同一個瀏覽器換帳號（登出再登入、或開頁先用上次記的帳號畫再被伺服器改正）之後它還掛著，
     下一個帳號就看到別人的草稿，按「接著填」還會把那份灌進自己的表單。要問就照現在這個帳號重問。 */
  try { draftAskClose_(); } catch(e) {}
  try { draftSweepDrill_(); } catch(e) {}
  try {
    var old = localStorage.getItem(DRAFT_OLD);
    if (old){
      var op = null; try { op = JSON.parse(old); } catch(e) {}
      if (op && draftHasAny_(op) && !localStorage.getItem(draftKey_(op.unit))){ op._who = ME.id; op._unit = op.unit || ''; draftPut_(op.unit, op); }
      localStorage.removeItem(DRAFT_OLD);
    }
  } catch(e) {}
  var ds = listDrafts_();
  DRAFT_READY = true;
  /* 【長單_20261117_1210_116 第 2 項】從銷控板「填這一戶」進來的這一趟：不問舊草稿、也不自動灌。
     改前實況（總經理 12:00 M01 正式 @497）：按「填這一戶」已帶入 A1-15F，上面卻還掛「有一份 2 天前的草稿，
     要接著填嗎？」，按「接著填」就把剛選的那一戶蓋掉（draftLoad_ 會把草稿的 unit 灌回 #unit）。
     舊草稿一個字都不刪，照舊列在下面「未送出草稿」那一塊（drawDraftBox_ 照畫），隨時可以按「帶回」。 */
  if (BD_FILL_WANT_ || BD_FILL_FROM_BOARD_){ drawDraftBox_(null); return; }
  /* 【長單_20261117_0755_112 第 4 項】超過一天的草稿不直接灌進表單，先問一句（當天的照舊自動還原）。
     草稿本身不刪，照舊留在「未送出草稿」那一塊。 */
  if (!ds.length){ drawDraftBox_(null); return; }
  if (draftAgeDays_(ds[0].p) >= 1){ draftAsk_(ds[0]); return; }
  draftLoad_(ds[0].p, '已還原未送出草稿');
}
/* ══ 【長單_20261117_0755_112 第 4 項】舊草稿不自動還原 ══════════════════════════
 * 實況：進填單頁就把最近一份草稿整張灌回表單（restoreDraft → draftLoad_），不管那份是幾天前存的。
 *   48 天前的草稿也會直接出現在欄位裡，業務容易把它當成新單繼續填（單 111 件① 處理的是「灌回來之後
 *   日期提示沒跟上」，本項處理的是「要不要灌」——兩件不同、不互相打架：問完按「接著填」走的還是
 *   同一支 draftLoad_，所以 111 的日期提示照舊會畫）。
 * 口徑：**「草稿存了幾天」**＝ `p._t`（暫存時刻）距今幾天，不是訂購日距今幾天
 *   （單寫「草稿超過一天」「有一份 N 天前的草稿」，講的是草稿本身的年紀；
 *    單 111 件① 的「N 天前草稿的日期」是那個日期的年紀，兩個是不同的量，各自照自己的單做）。
 * 問法：填單頁上方一條頁面內（不用原生 confirm）的詢問，兩顆鈕＝接著填／不用、開新單。
 *   「不用、開新單」只是不灌值（表單保持乾淨的新單狀態），**草稿不刪**。 */
function draftAgeDays_(p){
  if (!p || !p._t) return 0;
  var t = new Date(p._t); if (isNaN(t)) return 0;
  return Math.floor((Date.now() - t.getTime()) / 86400000);
}
var DRAFT_ASK_KEY_ = '';
function draftAsk_(d){
  DRAFT_ASK_KEY_ = d.key;
  var p = d.p, n = draftAgeDays_(p);
  var box = $('draftAsk');
  if (!box){   /* 容器不在（舊版 HTML）就退回原本的自動還原，不讓業務什麼都沒看到 */
    draftLoad_(p, '已還原未送出草稿'); return;
  }
  /* 樣式 inline：見 spsall 那一段的理由（CSS 在 index 有三份容器前綴展開） */
  box.innerHTML = '<div class="dask" style="border:2px solid #8a6d00;background:#fff8e1;border-radius:10px;padding:10px 12px;margin:8px 0">' +
    /* 【長單_20261117_1210_116 第 12 項】原本寫「有一份 N 天前的草稿」：11/14 20:07 存、11/17 12:00 問「2 天前」
       （實際 2 天 16 小時，draftAgeDays_ 是 Math.floor 往下取），跟同一句裡的暫存時刻對不上，看起來像系統算錯。
       「N 天前」整句拿掉，只寫暫存日期時間（本來就有 hhmm_(p._t)＝「11/14 20:07:33」，資訊沒變少）。
       n 仍留著給「超過一天才問」那道判斷用（restoreDraft 的 draftAgeDays_ >= 1），只是不印在字面上。 */
    '<div class="dasktx" style="font-weight:600;line-height:1.6">有一份 <b>' + esc(hhmm_(p._t)) + '</b> 暫存的草稿（' +
    esc(p.unit || '未選戶別') + '／' + esc(p.buyerName || '訂購人未填') +
    '），要接著填嗎？</div>' +
    '<div class="daskbtn" style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 4px">' +
    '<button class="btn" type="button" id="daskYes">接著填</button>' +
    '<button class="btn sec" type="button" id="daskNo">不用、開新單</button></div>' +
    '<div class="mini">按「不用、開新單」不會刪掉它，它照舊留在下面「未送出草稿」那一塊，隨時可以按「帶回」。</div></div>';
  box.style.display = '';
  $('daskYes').onclick = function(){
    /* 【長單194】黃框問的那一份不是現在這個帳號名下的 ⇒ 只收框、不灌 */
    if (!draftMine_(DRAFT_ASK_KEY_)){ draftAskClose_(); return; }
    var q = null; try { q = JSON.parse(localStorage.getItem(DRAFT_ASK_KEY_)); } catch(e) {}
    draftAskClose_();
    if (q) draftLoad_(q, '已帶回 ' + hhmm_(p._t) + ' 暫存的草稿');   /* 【單116 第 12 項】同上，不寫「N 天前」 */
  };
  $('daskNo').onclick = function(){
    draftAskClose_();
    say('fMsg','ok','這是一張新單。' + hhmm_(p._t) + ' 暫存那份草稿沒有刪，在下面「未送出草稿」那一塊。');
  };
  drawDraftBox_(null);   /* 草稿清單照舊列出來（含這一份） */
}
/* ══ 【長單_20261117_1210_116 第 9 項】頁內視窗，取代瀏覽器原生 confirm／prompt ══════════
 * 為什麼：原生框在手機上不好按、字無法排版，而且真滑鼠驗收（Playwright／CDP）那邊會自動取消 dialog，
 *   讓按鈕看起來「沒反應」（見《記憶：開頁預抓…Playwright 自動取消 confirm》）。
 * 怎麼用（非同步，回呼拿結果；取消一律 done(null)）：
 *   gyConfirm_('要不要…', function(ok){ if (!ok) return; … });
 *   gyPrompt_('理由（必填）', '', function(v){ if (v === null) return; … });
 *   gyAlert_('話說完了')                      ← 【單153】單鈕告知型，取代原生 alert()
 * 不改任何 API、不寫任何表；原生 confirm／prompt／alert 的語意一比一對應（確定／取消）。
 * 這一支自己建 DOM 掛在 document.body，樣式 inline（index 有三份容器前綴展開，CSS 進不去那三份）。 */
var GY_BOX_ = null;
function gyBoxClose_(){ if (GY_BOX_ && GY_BOX_.parentNode) GY_BOX_.parentNode.removeChild(GY_BOX_); GY_BOX_ = null; }
/* ══ 【長單_20261120_1537_160】頁內框兩個洞 ═══════════════════════════════════════════
 * 洞1「被蓋掉的框回呼不跑」：原本 gyBox_ 一開頭就裸呼叫 gyBoxClose_()，把還開著的舊框
 *   直接從 DOM 拿掉，**舊框的 done 永遠不會被叫**。真實情境：請款（mgrClaim_）在
 *   mgBusy_(bk,true) 之後才開確認框（前端_js mgrClaim_：5587 設旗標 → 5594 開框），
 *   而旗標只在那個回呼裡還原；此時後台另一支呼叫失敗跳 gyAlert_（call_／sCall_ 的預設
 *   失敗路徑 `fail ? fail(m) : gyAlert_(m)`）把確認框蓋掉 ⇒ mgBusy_ 永遠不還原，
 *   請款鈕卡在「處理中…」到重新整理為止。拆款／放行／送件同型（旗標在框之後設的那幾支不受害）。
 *   修法（單給的二選一，取「改動小、說得清楚」那個）：**被取代的框也以「取消」結束**
 *   ⇒ done(null)，語意與人按「取消」「點框外」「Esc」完全一樣，呼叫端不必改一個字。
 * 洞2「回呼出錯被吞」：原本 `try { done(v) } catch(e) {}` 把回呼的例外整個吃掉，
 *   畫面沒有任何提示、busy 也不還原（錯在還原之前丟出來的話）。改成一律 console.error
 *   ＋把錯誤印在**當下看得見那一頁**的訊息匣（`.msg err`）。
 *   註：不印到 #jsErr——它在 前端_index.html:2108，掛在 #vForm 裡面，切到放行／我的頁就看不見。
 * 一次只有一個框的前提沒變（本元件本來就是單例）；序號 GY_BOX_CUR_ 保證同一個框的
 *   done 最多被叫一次（人按確定與「被蓋掉」搶同一顆時不會雙叫）。 */
var GY_BOX_SEQ_ = 0;      /* 發號機：每開一個框 +1 */
var GY_BOX_CUR_ = 0;      /* 現在開著、還沒回呼的那個框的號；0＝沒有 */
var GY_BOX_DONE_ = null;  /* 那個框的 done，被蓋掉時要用它補一次 done(null) */
/* 回呼統一從這裡出去：錯誤不吞（洞2） */
function gyBoxFire_(done, v){
  if (!done) return;
  try { done(v); }
  catch (e){
    try { console.error('[gyBox_] 回呼出錯：', e); } catch (e2) {}
    try { gyBoxErr_(e); } catch (e3) {}
  }
}
/* 錯誤印到「當下看得見那一頁」的訊息匣：各分頁是 #vXxx 的 display 切換，
   display:none 的 offsetParent 是 null ⇒ 用它挑出現在這一頁，不必手抄分頁清單（抄了會跟 view() 不同步）。*/
function gyBoxErr_(e){
  var t = '畫面動作出錯，這個動作沒有完成：' + ((e && e.message) ? e.message : String(e))
        + '\n請重新整理再試一次；若一直這樣請截圖回報專案經理。';
  var host = null, vs = document.querySelectorAll('div[id]');
  for (var i = 0; i < vs.length; i++){
    if (/^v[A-Z]/.test(vs[i].id) && vs[i].offsetParent){ host = vs[i]; break; }
  }
  if (!host) host = document.getElementById('jsErr') || document.body;
  var old = document.getElementById('gyBoxErr'); if (old && old.parentNode) old.parentNode.removeChild(old);
  var m = document.createElement('div');
  m.id = 'gyBoxErr'; m.className = 'msg err';
  m.style.cssText = 'white-space:pre-wrap';
  m.textContent = t;
  host.insertBefore(m, host.firstChild);
  try { m.scrollIntoView({ block: 'center' }); } catch (e4) {}
}
/* 還開著的框被新框取代 ⇒ 以「取消」結束（洞1） */
function gyBoxDrop_(){
  var d = GY_BOX_DONE_;
  GY_BOX_CUR_ = 0; GY_BOX_DONE_ = null;
  gyBoxClose_();
  gyBoxFire_(d, null);
}
function gyBox_(o, done){
  o = o || {};
  var my = ++GY_BOX_SEQ_;
  var fin = function(v){
    if (GY_BOX_CUR_ !== my) return;   /* 這一框已經結束（被蓋掉或已回呼過）⇒ 不重複叫、也別關到別人的框 */
    GY_BOX_CUR_ = 0; GY_BOX_DONE_ = null;
    gyBoxClose_();
    gyBoxFire_(done, v);
  };
  /* 取代原本的裸 gyBoxClose_()。迴圈是為了「被丟掉那個框的 done(null) 自己又開了一個框」這種
     連鎖：每圈收掉一個，上限 8 圈，避免萬一互相開框時空轉。 */
  for (var g = 0; g < 8 && (GY_BOX_ || GY_BOX_CUR_); g++) gyBoxDrop_();
  var wrap = document.createElement('div');
  wrap.id = 'gyBox';
  wrap.setAttribute('role', 'dialog');
  wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box';
  var inner = '<div style="background:#fff;border-radius:12px;max-width:520px;width:100%;max-height:86vh;overflow:auto;padding:16px 16px 12px;box-shadow:0 8px 32px rgba(0,0,0,.3)">'
    + '<div style="font-weight:700;font-size:17px;line-height:1.5;margin-bottom:6px">' + esc(o.t || (o.kind === 'alert' ? '提醒' : '請確認')) + '</div>'
    + '<div id="gyBoxM" style="font-size:15px;line-height:1.7;white-space:pre-wrap">' + esc(o.m || '') + '</div>'
    + (o.kind === 'prompt' ? '<input id="gyBoxI" type="text" autocomplete="off" style="width:100%;box-sizing:border-box;margin-top:10px;min-height:44px;font:inherit;font-size:16px;padding:6px 10px;border:1px solid #c9ced6;border-radius:8px" placeholder="' + escAttr(o.ph || '') + '" value="' + escAttr(o.def || '') + '">' : '')
    + '<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px">'
    + (o.kind === 'alert' ? '' : '<button class="btn sec" type="button" id="gyBoxNo" style="min-height:44px">' + esc(o.no || '取消') + '</button>')   /* 【單153】告知型只有一顆鈕，跟原生 alert 一樣 */
    + '<button class="btn" type="button" id="gyBoxOk" style="min-height:44px">' + esc(o.ok || '確定') + '</button>'
    + '</div></div>';
  wrap.innerHTML = inner;
  document.body.appendChild(wrap);
  GY_BOX_ = wrap;
  GY_BOX_CUR_ = my; GY_BOX_DONE_ = done;   /* 【單160 洞1】登記成「開著的那一框」，被蓋掉時才補得出 done(null) */
  var inp = document.getElementById('gyBoxI');
  var okFn = function(){ fin(o.kind === 'prompt' ? String(inp ? inp.value : '') : true); };
  document.getElementById('gyBoxOk').onclick = okFn;
  var gyNo_ = document.getElementById('gyBoxNo');   /* 【單153】alert 型沒有取消鈕 ⇒ 這裡不能裸 .onclick（會丟 TypeError 整個框不回應） */
  if (gyNo_) gyNo_.onclick = function(){ fin(null); };
  wrap.onclick = function(e){ if (e.target === wrap) fin(null); };   /* 點外面＝取消，跟原生一樣 */
  wrap.onkeydown = function(e){
    if (e.key === 'Escape'){ fin(null); return; }
    if (e.key === 'Enter' && o.kind === 'prompt'){ e.preventDefault(); okFn(); }
  };
  try { (inp || document.getElementById('gyBoxOk')).focus(); } catch(e) {}
}
function gyConfirm_(msg, done, opt){ var o = opt || {}; o.kind = 'confirm'; o.m = msg; gyBox_(o, function(v){ done(v === true); }); }
function gyPrompt_(msg, def, done, opt){ var o = opt || {}; o.kind = 'prompt'; o.m = msg; o.def = def || ''; gyBox_(o, done); }
/* 【長單_20261120_1152_153 第 2 項】原生 alert() 也是同步阻塞框（整個 renderer 停住、驗收那邊會被自動取消），
 *   跟 confirm／prompt 同一種毛病 ⇒ 全站改走這一支。語意一比一：一顆「確定」，關掉就沒事，沒有回傳值。
 *   done 可省；要在人按掉之後接著做事才傳。 */
/* 【單160 洞2】這裡原本也是 `try{done()}catch{}` 把錯誤吞掉 ⇒ 改走 gyBoxFire_（console.error＋訊息匣）。
   告知型被蓋掉時 done 照叫（跟人按掉「確定」一樣，alert 本來就沒有取消語意）。 */
function gyAlert_(msg, done, opt){ var o = opt || {}; o.kind = 'alert'; o.m = msg; gyBox_(o, function(){ gyBoxFire_(done, undefined); }); }
function draftAskClose_(){
  var box = $('draftAsk'); if (!box) return;
  box.innerHTML = ''; box.style.display = 'none';
}
(function(){
  /* 離開頁面（重整、關分頁、切到背景）當下把最後幾個字存下來，不等 300ms 節流。 */
  var flush = function(){ try { if (draftTimer) saveDraft(); } catch(e) {} };
  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeunload', flush);
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'hidden') flush(); });
  document.addEventListener('click', function(e){
    var t = e.target; if (!t || !t.dataset) return;
    if (t.dataset.dload){
      if (!draftMine_(t.dataset.dload)){ drawDraftBox_(null); return; }   /* 【長單194】清單是上一個帳號畫的 ⇒ 不帶回，照現在的帳號重畫 */
      var p = null; try { p = JSON.parse(localStorage.getItem(t.dataset.dload)); } catch(err) {}
      if (p) draftLoad_(p, '已帶回草稿');
    } else if (t.dataset.ddel){
      /* 【長單_20261117_1210_116 第 9 項】原生 confirm → 頁內視窗（刪草稿是不可回復的，照舊要二次確認） */
      var _k = t.dataset.ddel;
      gyConfirm_('刪除這份未送出草稿？刪了就找不回來。', function(ok){
        if (!ok) return;
        try { localStorage.removeItem(_k); } catch(err) {}
        drawDraftBox_(null);
      }, { t: '刪除未送出草稿', ok: '刪除' });
    }
  }, false);
})();

/* 【令#1005_0900】載入加速②：「我的」頁的唯讀啟動資料先畫本機上次結果（同裝置同帳號、12 小時內），
   即時資料回來再覆蓋（內容一樣就不重畫）；等待中頁首右下角小字「更新中…」，即時讀取失敗改印「部分資料是上次的」，
   各卡原本的失敗訊息照出。只收白名單裡的讀取 API；寫入、填單戶別清單不走這裡。登出／換帳號整批清掉。 */
var SWR_FN_ = { api_myHub: 1, api_todayTodo: 1, api_shift: 1, api_pending: 1, api_mgrExtras: 1, api_clientTable: 1, api_claimList: 1, api_adminClaimList: 1, api_warLine: 1, api_pitch: 1 };   /* 【令#1019_1747】重點頁（活路表，全帳號同一份、純唯讀）也先畫上次、背景更新 */
var SWR_MAX_MS_ = 12 * 3600 * 1000, SWR_PEND_ = 0, SWR_FAIL_ = false;
/* 【交接353（行政部 11/27 12:17 ④）】鍵加版號：api_pitch 改成依身分剝欄位後，業務手機上這支存的是改版前的
   完整回傳（含開價／讓利等數字，最長留 12 小時）。版號一換，舊存檔讀不到，載入時也順手清掉。
   只有 api_pitch 掛版號（Grok zce 第 2 點）：全部鍵一起換版會把 api_myHub／api_todayTodo／api_warLine
   的本機存檔也清掉，「我的」頁第一次開就掉回骨架等伺服器，那是本單不該付的代價。 */
var SWR_VER_FN_ = { api_pitch: 'v353' };
function swrKey_(fn, args){ return 'gy_swr_' + (SWR_VER_FN_[fn] ? SWR_VER_FN_[fn] + '_' : '') + (ME ? ME.id : '') + '_' + fn + '_' + JSON.stringify((args || []).slice(1)); }
function swrDropOld_(){ try { for (var i = localStorage.length - 1; i >= 0; i--){ var k = localStorage.key(i); if (k && k.indexOf('gy_swr_') === 0 && k.indexOf('_api_pitch_') > 0 && k.indexOf('gy_swr_' + SWR_VER_FN_.api_pitch + '_') !== 0) localStorage.removeItem(k); } } catch(e){} }
swrDropOld_();
function swrGet_(fn, args){
  if (typeof GY_BOOT_ !== 'undefined' && GY_BOOT_.active) return null;
  if (!SWR_FN_[fn] || !ME || !ME.id) return null;
  try { var o = JSON.parse(localStorage.getItem(swrKey_(fn, args)) || 'null'); if (o && Date.now() - o.t < SWR_MAX_MS_) return o; } catch(e){}
  return null;
}
function swrPut_(fn, args, v){ if (!SWR_FN_[fn] || !ME || !ME.id) return; try { localStorage.setItem(swrKey_(fn, args), JSON.stringify({ t: Date.now(), v: v })); } catch(e){} }
function swrClear_(){ SWR_PEND_ = 0; SWR_FAIL_ = false; swrNote_(0); try { for (var i = localStorage.length - 1; i >= 0; i--){ var k = localStorage.key(i); if (k && k.indexOf('gy_swr_') === 0) localStorage.removeItem(k); } } catch(e){} }
/* 【長單_20261115_1310_44 第 1 條】原本「更新中…」釘在頁首左下角，壓在系統名稱下方、貼著紅色頂列邊緣，
   看起來像壞掉。Jeffrey 11/15 12:58 指的就是這一類。
   改成：頁首那顆用 CSS 收起（元素留著，舊碼照寫不報錯），字改放到戰情列「資料時間 17:03」旁邊——
   單上明寫可以放那裡（「頂列右側一個固定位置的小狀態（或戰情列資料時間旁）」），
   那一行本來就是講資料新不新的，放一起最合理，也不會再疊到任何字。 */
function swrChip_(){
  var wl = $('warline'); if (!wl || !wl.querySelector) return;
  var row = wl.querySelector('.wlts') ? wl.querySelector('.wlts').parentNode : null;
  if (!row) return;
  var t = SWR_PEND_ > 0 ? '更新中…' : (SWR_FAIL_ ? '部分資料是上次的' : '');
  var c = wl.querySelector('.wlswr');
  if (!t){ if (c && c.parentNode) c.parentNode.removeChild(c); return; }
  if (!c){ c = document.createElement('span'); c.className = 'wlswr'; }
  if (c.parentNode !== row) row.appendChild(c);
  c.textContent = t;
}
function swrNote_(d, failed){
  SWR_PEND_ = Math.max(0, SWR_PEND_ + d); if (failed) SWR_FAIL_ = true;
  var el = $('swrNote');
  if (el){
    el.textContent = SWR_PEND_ > 0 ? '更新中…' : (SWR_FAIL_ ? '部分資料是上次的' : '');
    el.style.display = el.textContent ? '' : 'none';   /* 元素與舊行為都留著，實際看不看得到由 CSS 決定 */
  }
  swrChip_();
}
/* 先畫快取；回傳包好的 ok／fail（即時資料到了才寫回快取、內容不同才重畫） */
function swrWrap_(fn, args, ok, fail){
  var c = swrGet_(fn, args);
  if (!c) return { hit: false, ok: function(v){ swrPut_(fn, args, v); ok && ok(v); }, fail: fail };
  var cs = JSON.stringify(c.v);
  try { ok && ok(c.v); } catch(e){}
  swrNote_(1);
  return { hit: true,
    ok: function(v){ swrNote_(-1); swrPut_(fn, args, v); if (JSON.stringify(v) !== cs) ok && ok(v); },
    fail: function(m){ swrNote_(-1, true); fail && fail(m); } };
}
/* 【交接376】讀表失敗只給一句短句，Google 原文進 console.warn（原文對人沒意義，也不該露在畫面上） */
function errShort_(m){
  m = (m == null ? '' : String(m));
  if (/Illegal spreadsheet|property openById|找不到試算表/.test(m)){
    try { console.warn('[讀表失敗]', m); } catch(e){}
    return '這一塊暫時讀不到';
  }
  return m;
}
var CALL_TIMEOUT_MS = 90000;
function call(fn, args, ok, fail){
  var sw = SWR_FN_[fn] ? swrWrap_(fn, args, ok, fail) : null;
  if (sw){ ok = sw.ok; fail = sw.fail; }
  if (!(sw && sw.hit)) busy(true);
  var settled = false;
  // UX6：逾時必有聲。12:04 事故＝放行在後端跑 199 秒，前端無任何回饋，使用者連按三次。
  var timer = setTimeout(function(){
    if (settled) return;
    settled = true;
    busy(false);
    var m = '連線逾時（' + (CALL_TIMEOUT_MS/1000) + ' 秒無回應）。\n' +
            '後端可能仍在處理：請先請專案經理確認這筆有沒有進去，再決定要不要重送。\n' +
            '若重送被擋「已鎖定／已銷控」，代表第一次其實已成功。';
    fail ? fail(m) : gyAlert_(m);   /* 【單153 第 2 項】原生 alert → 頁內視窗 */
  }, CALL_TIMEOUT_MS);
  var r = (typeof gyBootRun_ === 'function' ? gyBootRun_() : google.script.run)
    .withSuccessHandler(function(res){
      if (settled) return; settled = true; clearTimeout(timer);
      busy(false); bdAfterWrite_(fn); ok && ok(res);   /* 【長單_20261115_2057_53 二】寫入成功就把手上的銷控板丟掉 */
    })
    .withFailureHandler(function(err){
      if (settled) return; settled = true; clearTimeout(timer);
      busy(false);
      var m = (err && err.message) || String(err);
      if (m.indexOf('AUTH_REQUIRED') >= 0){ logout(true); return; }
      if (typeof errShort_ === 'function') m = errShort_(m);
      fail ? fail(m) : gyAlert_(m);   /* 【單153 第 2 項】原生 alert → 頁內視窗 */
    });
  r[fn].apply(r, args);
}

/* ── 登入 ── */
/* 【令#1005_0900】載入加速①：有 token 又有本機記住的帳號（gy_booking_me，只存 id／姓名／角色旗）就直接進畫面，
   api_session 改背景核對（原本要先等它 3 秒才出底欄）。核對不過＝照舊登出；角色不同＝用伺服器回的重進。
   每支 API 伺服器端仍各自驗 token，這裡只省等待，不放寬權限。 */
/* 【交接33】裝置碼：32 位 hex 亂數，存 localStorage（登出不清）。登入與開頁回報帶給伺服器當「來源」：
   這台成功登入過的帳號，別人灌錯不會把這台鎖住。不是密碼、不記任何個資；存不了就每次給新的（＝跟修前一樣）。 */
function devId_(){
  try {
    var d = localStorage.getItem('gy_booking_dev');
    if (/^[0-9a-f]{32}$/.test(d || '')) return d;
    var b = new Uint8Array(16); crypto.getRandomValues(b);
    d = ''; for (var i = 0; i < b.length; i++) d += (b[i] < 16 ? '0' : '') + b[i].toString(16);
    localStorage.setItem('gy_booking_dev', d);
    return d;
  } catch(e){ return ''; }
}
/* 【長單_20261114_2046_21】入口門票：doGet 當場塞進 HTML（前端_index 的 window.GY_TICKET_）。
   不讀 cookie、不讀 localStorage、不問 Google 身分 ⇒ 備援入口（iframe credentialless）照樣有票。
   拿不到就送空字串：伺服器端未開強制時照常放行，開了會回 ENTRY_TICKET_STALE 走下面的自救路。 */
function entryTicket_(){ try { return String(window.GY_TICKET_ || ''); } catch(e){ return ''; } }
/* 票過期／沒票時的自救路（單裡丁4：不要白畫面、不要刪 token）：整頁重開一次就有新票。
   同一個畫面只自動重開一次（sessionStorage 記旗標），避免無限迴圈；第二次起照常顯示訊息讓人自己決定。 */
function entryStale_(m){
  if (String(m || '').indexOf('ENTRY_TICKET_STALE') < 0) return false;
  try {
    if (!sessionStorage.getItem('gy_etk_rl')){
      sessionStorage.setItem('gy_etk_rl', '1');
      say('lgMsg','','畫面開太久了，正在重新載入…請稍候再按一次「登入」。');
      setTimeout(function(){ try { location.reload(); } catch(e){} }, 400);
      return true;
    }
  } catch(e){}
  say('lgMsg','err', String(m).replace(/^.*?｜/, ''));
  return true;
}
function meSave_(a){ try { localStorage.setItem('gy_booking_me', JSON.stringify({ id: a.id, name: a.name, isAdmin: !!a.isAdmin, isViewer: !!a.isViewer, pages: a.pages || null })); } catch(e){} }
/* 【交接249 Jeffrey 11/07「待辦數字也要 5 秒內，去做登入改造」方案A】待辦最小首包（伺服器 api_bootTodo／api_login 第 4 參數 opt.todo）。
   ・這支手機沒有上次完整的「我的」（新手機／清過資料）：開頁先打 api_bootTodo（只驗 session＋待辦件數，不帶清單），回來就畫待辦數字；
     合併請求（api_maskBoot）等它回來才發（上限 6 秒、失敗也放行），伺服器待辦已在快取，合併請求不重算。同一支手機（有上次）照原路，不多打。
   ・PIN 登入：同一登入回應附摘要，enter() 後直接畫。
   ・只畫「伺服器驗出的帳號＝目前帳號、token 沒換」的結果；完整待辦（meToday_）畫過就不再用摘要蓋回；舊值（伺服器長備份）標「hh:mm 的資料・更新中」。
   ・數字只用 esc 後的文字，不碰 URL；登出／換帳 token 一換，晚到的回應一律不畫。 */
var BT_ = null, ME_TODAY_FULL_ = null, TD_STALE_ = null;   /* TD_STALE_：合併請求交付的待辦是伺服器長備份（舊值）＝{tk, s 秒, at} */
function bootTodoText_(sum){
  if (sum.unsure || sum.n === null || sum.n === undefined) return '今天待辦數量尚無法確認，請稍後再查看';
  var t = sum.n > 0 ? '今天 ' + sum.n + ' 件待辦' : '今天沒有待辦';   /* 368乙1 不寫含演練 */
  /* 【長單_20261116_1655_88 總原則】「（16:48 的資料・更新中）」把系統內部狀態寫進待辦那句話裡。
     「更新中」本來就有頂列那顆小狀態在表示，這裡不重複；只留一個淡淡的時間，讓人知道是幾點的數字。 */
  if (sum.舊值){ var d = new Date(Date.now() - (Number(sum.舊值秒) || 0) * 1000); t += '（' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + '）'; }
  return t;
}
function bootTodoPaint_(sum, src){
  if (!sum || !sum.ok || !TOKEN || !ME || !ME.id || sum.帳號 !== ME.id || isViewer_()) return false;
  if (ME_TODAY_FULL_ && ME_TODAY_FULL_ === TOKEN) return false;
  var el = $('meToday'); if (!el) return false;
  var m = /<div class="lrow"><span class="nm">今天班表<\/span>[\s\S]*?<\/div>/.exec(el.innerHTML || '');
  el.innerHTML = '<div class="lrow"><span class="nm">待辦</span><span class="sub">' + esc(bootTodoText_(sum)) + '</span></div>'
    + (m ? m[0] : '<div class="lrow"><span class="nm">今天班表</span><span class="sub">載入中…</span></div>');
  el.dataset.todo = src + (sum.舊值 ? '-stale' : '');
  BT_ = BT_ || { tk: TOKEN, pending: false, res: null, waits: [] };
  BT_.txt = { tk: TOKEN, v: bootTodoText_(sum) };
  try { gyEvent_('bt-paint:' + src + (sum.舊值 ? '-stale' : '') + ':' + (sum.來源 || '')); } catch(e){}
  return true;
}
function bootTodoFlush_(){ if (!BT_) return; BT_.pending = false; clearTimeout(BT_.cap); var q = BT_.waits.splice(0); q.forEach(function(f){ try { f(); } catch(e){} }); }
function bootTodoGate_(send){ if (BT_ && BT_.pending && BT_.tk === TOKEN){ BT_.waits.push(send); return; } send(); }
function bootTodoFire_(tk){
  BT_ = { tk: tk, pending: true, res: null, waits: [], at: Date.now() };
  var me = BT_;
  try { gyEvent_('bt-start'); } catch(e){}
  me.cap = setTimeout(function(){ if (BT_ === me && me.pending){ try { gyEvent_('bt-cap'); } catch(e){} bootTodoFlush_(); } }, 15000);   /* 只擋「完整待辦一般呼叫」：冷快取現算可到 5–10 秒，太早放行＝兩支同時算同一份 */
  google.script.run.withSuccessHandler(function(r){
    if (BT_ !== me) return;
    me.res = r || null;
    try { gyEvent_('bt-response'); } catch(e){}
    if (TOKEN === tk && r && r.session && r.session.ok && r.todo) bootTodoPaint_(r.todo, 'boot');
    bootTodoFlush_();
  }).withFailureHandler(function(){ if (BT_ !== me) return; try { gyEvent_('bt-fail'); } catch(e){} bootTodoFlush_(); }).api_bootTodo(tk);
}
/* 同 gyEarly_ 的 full：本機有三格、戰情列、今天存的待辦 ⇒ 同一支手機原路（先畫上次），不打摘要 */
function bootLocalFull_(id){
  var g = function(fn){ try { var o = JSON.parse(localStorage.getItem('gy_swr_' + id + '_' + fn + '_' + JSON.stringify([])) || 'null'); return (o && Date.now() - o.t < SWR_MAX_MS_) ? o : null; } catch(e){ return null; } };
  var td = g('api_todayTodo');
  return !!(g('api_myHub') && td && g('api_warLine') && new Date(td.t).toDateString() === new Date().toDateString());
}
function boot(){
  if (typeof GY_BOOT_ !== "undefined") gyEvent_("boot");
  try { TOKEN = localStorage.getItem('gy_booking_token'); } catch(e){}
  if (!TOKEN){ if(typeof GY_BOOT_ !== 'undefined'){GY_BOOT_.session=true;GY_BOOT_.units=true;gyCheck_();} return showLogin();}
  var cm = null; try { cm = JSON.parse(localStorage.getItem('gy_booking_me') || 'null'); } catch(e){}
  if (!(cm && cm.id)) cm = null;
  if (!(cm && (cm.isViewer || bootLocalFull_(cm.id)))) bootTodoFire_(TOKEN);   /* 【交接249】新手機先打待辦最小首包 */
  if (cm){ ME = cm; enter(); } else busy(true);
  var tk = TOKEN;
  (typeof gyBootRun_ === 'function' ? gyBootRun_() : google.script.run).withSuccessHandler(function(res){
    if (!cm) busy(false);
    if (typeof GY_BOOT_ !== "undefined"){ GY_BOOT_.session=true;gyEvent_("session-fresh");gyCheck_(); }
    if (TOKEN !== tk) return;
    /* 【長單_20261114_2045_19 建議一】只有「真的驗證失敗」才登出。
     * 原因 'AUTH'（token 不在／過期／離職）⇒ 照舊 logout(true)：清 token ＋ 打 api_logout。
     * 原因 'ERR'（伺服器打嗝：鎖搶不到／試算表忙／額度）⇒ 走跟 withFailureHandler（網路失敗）
     *   一模一樣的路：**保留 token、不打 api_logout**、boot 遮罩顯示「資料尚未就緒，請重新載入。」，
     *   重整後仍是登入。改前這條路會把一張還有效的 14 天登入永久毀掉（見根因報告 §二 Q4）。
     * 舊伺服器沒有 `原因` 欄 ⇒ undefined 視同 'AUTH'，行為與改前相同（相容兩個方向）。 */
    if (!(res && res.ok)){
      if (res && res.原因 === 'ERR'){
        if (typeof gyFail_ === 'function') gyFail_();
        if (!cm){ busy(false); showLogin(); }
        return;
      }
      if (cm) logout(true); else showLogin(); return;
    }
    meSave_(res.agent);
    if (!cm || cm.id !== res.agent.id || !!cm.isAdmin !== !!res.agent.isAdmin || !!cm.isViewer !== !!res.agent.isViewer || JSON.stringify(cm.pages || null) !== JSON.stringify(res.agent.pages || null)){ ME = res.agent; enter(); }
    else if (cm.name !== res.agent.name){ ME = res.agent; $('who').textContent = ME.name + '（' + ME.id + '）'; }
  }).withFailureHandler(function(){ if(typeof gyFail_ === "function") gyFail_(); if (!cm){ busy(false); showLogin(); } }).api_session(tk);
}
function showLogin(){
  $('vLogin').style.display=''; $('nav').style.display='none'; $('bar').style.display='none';
  $('warline').style.display='none';
  ['vForm','vShift','vMine','vAdmin','vBoard','vLife','vMarket','vMore','vMe','vClients','vHold','vPitch','vCust','vMgrdoc'].forEach(function(v){ $(v).style.display='none'; });
  $('tabbar').style.display='none'; $('hdLogout').style.display='none'; SV = {}; HUB = null; CLI = null; PT = null;
  /* 【令#0928_1410】登出／換帳清掉銷控快取：否則下一個登入的帳號會沿用上一帳的板子資料與檢視角色。 */
  BD = null; PLANS = null; BD_TAB = 'house'; BD_HF = ''; BD_CAT = ''; BD_FL = ''; BD_PLAN_OPEN = false; BD_SRC = ''; BD_SIG = ''; BD_FULL_PENDING = false; BD_FIRST_MS = 0;
  try { $('bdHouse').innerHTML = ''; $('bdPlan').innerHTML = ''; $('bdPkStat').innerHTML = ''; $('bdPkList').innerHTML = '';
        $('bdTs').textContent = '—'; $('bdRole').textContent = ''; $('bdHcount').textContent = ''; $('bdHsum').textContent = ''; } catch(e){} SHIFT_D = null; SHIFT_LAST = 0;
  $('who').textContent='';
  typeof bootLdEnd_ === 'function' && bootLdEnd_();   /* 【交接31-2】登入頁不用等資料：開頁「載入中…」到此收（本體在 前端_index.html；單測只抽本檔函式，故先判在不在） */
}
function logout(silent){
  try { saveDraft(); } catch(e) {}   /* 【令#0928_2001】C：登入逾期／登出前先把畫面上的字存進本帳草稿 */
  try { draftAskClose_(); $('draftBox').innerHTML = ''; } catch(e) {}   /* 【長單194】這個帳號的黃框與草稿清單不留給下一個登入的人 */
  var t = TOKEN; TOKEN=null; ME=null; DRAFT_READY = false; DRAFT_UNIT = '';
  try { localStorage.removeItem('gy_booking_token'); localStorage.removeItem('gy_booking_me'); } catch(e){}
  try { gyTokenUp_('', true); } catch(e){}   /* 【長單_20261114_1112_6】登出／逾期：叫外層靜態開頁也丟掉 token 與上次的數字 */
  swrClear_();
  BT_ = null; ME_TODAY_FULL_ = null; TD_STALE_ = null; try { $('meToday').innerHTML = ''; $('meToday').dataset.todo = ''; } catch(e){}   /* 【交接249】登出清掉上一帳的待辦 */
  if (t) google.script.run.withFailureHandler(function(){}).api_logout(t);
  showLogin();
  if (silent) say('lgMsg','err','登入已逾期，請重新登入。');
}
$('lgBtn').onclick = function(){
  var btn = $('lgBtn');
  if (btn.disabled) return;   /* 【C12】防連點：登入回來前不重送（連按會發兩張 token） */
  say('lgMsg','','');
  btn.disabled = true; btn.textContent = '登入中…';
  var done = function(){ btn.disabled = false; btn.textContent = '登入'; };
  call('api_login', [$('lgPhone').value, $('lgPin').value, devId_(), { todo: 1, tk: entryTicket_() }], function(res){
    done();
    TOKEN = res.token; ME = res.agent;
    try { localStorage.setItem('gy_booking_token', TOKEN); } catch(e){}
    try { gyTokenUp_(TOKEN); } catch(e){}   /* 【長單_20261114_1112_6】剛登入就交給外層靜態開頁，下次開頁才有「上次的數字」 */
    meSave_(ME); swrClear_();
    BT_ = { tk: TOKEN, pending: false, res: res.todo ? { session: { ok: true }, 帳號: ME.id, todo: res.todo } : null, waits: [] }; ME_TODAY_FULL_ = null;   /* 【交接249】登入回應已帶待辦摘要：enter 後直接畫，合併請求不必等 */
    try { $('meToday').innerHTML = ''; } catch(e){}
    $('lgPin').value=''; enter();
  }, function(m){ done(); if (entryStale_(m)) return; say('lgMsg','err', busyQuotaMsg_(m) || m); });
};
$('lgPin').onkeydown = function(e){ if (e.key === 'Enter') $('lgBtn').click(); };

function enter(){
  $('vLogin').style.display='none';
  loadWarLine();
  $('who').textContent = ME.name + '（' + ME.id + '）';
  var V = isViewer_();   /* 令#0928_V01唯讀 */
  viewerLock_(V);
  buildTabbar_();
  if (V){ view('board'); return; }   /* 令#0928_1240：V01 只銷控板＋登出，落地銷控，不載填單 */
  /* 【令#0928_2001】C：先清掉畫面（上一個帳號留下的字不能帶進這一帳），戶別／車位清單到了再還原本帳草稿。 */
  DRAFT_READY = false; DRAFT_UNIT = '';
  try { clearForm(false); } catch(e) {}
  /* 【1010 第7件】開頁分批：填單必要的 api_units 先行，「我的」頁卡片與銷控快路等它回來（或 6 秒上限）才發（bootRelease_） */
  bootHold_();
  loadUnits(true, 0, function(m){ typeof bootLdEnd_ === 'function' && bootLdEnd_(m); bootRelease_(); });   /* 【交接31-2】首屏第一批回來（成或敗）＝收開頁「載入中…」 */
  /* 【令#0928_1240】不准全員落地填單：M01／業務都落「我的」。 */
  view('me');
}
/* 【2026-10-10《指令單_1050》第 7 件】冷快取開頁 13 支並發撞「同時呼叫服務的次數過多：試算表」⇒ 分兩批：
   第一批＝戰情列＋api_units；第二批＝「我的」頁卡片（loadMe），再隔 1.5 秒＝銷控快路預載（bdWarm_，原本 enter 後 300ms）。
   等待中「我的」頁只畫空殼（loadMe 開頭擋），放行後若人還在「我的」才補載。 */
var BOOT_ME_HOLD_ = false, BOOT_CAP_T_ = null, BOOT_WARM_HOLD_ = false;
function bootHold_(){ BOOT_ME_HOLD_ = true; BOOT_WARM_HOLD_ = true; clearTimeout(BOOT_CAP_T_); BOOT_CAP_T_ = setTimeout(bootRelease_, 6000); }
/* 【交接246 Jeffrey 11/06 登入開頁壓到 3–5 秒】戶別清單（api_units，閒置後現算約 4.5 秒）移出開頁第一批：
   「我的」頁卡片改在開頁合併請求一回來就放行（直接吃合併結果，不另打）；銷控預載／重點預抓仍等戶別清單回來（或 6 秒上限），並發數不增加。
   填單照舊：loadUnits 回來前填單鎖住（formBusy_），不拿舊清單開賣。 */
function bootMeRelease_(){
  if (!BOOT_ME_HOLD_) return;
  BOOT_ME_HOLD_ = false;
  if (!ME || !TOKEN) return;
  if ($('vMe') && $('vMe').style.display !== 'none') loadMe();
}
function bootRelease_(){
  bootMeRelease_();
  if (!BOOT_WARM_HOLD_) return;
  BOOT_WARM_HOLD_ = false; clearTimeout(BOOT_CAP_T_);
  if (!ME || !TOKEN) return;
  setTimeout(bdWarm_, 1500);   /* 【令#0928_2149】經理：銷控快路背景預載 */
  /* 【令#1019_1747】重點頁背景預抓一次（本機沒有上次才抓；靜默、失敗不出聲），點進去就直接有內容 */
  setTimeout(function ptPre_(){ if (typeof GY_BOOT_ !== 'undefined' && GY_BOOT_.active && !GY_BOOT_.failed) return void setTimeout(ptPre_, 1000); if (!PT && TOKEN && ME && !isViewer_() && $('vPitch').style.display === 'none' && !swrGet_('api_pitch', [TOKEN])) sCall_('api_pitch', [TOKEN], function(d){ if (!PT){ PT = d; PT_AT = Date.now(); } }); }, 3000);   /* 【交接131】開頁慢時（BOOT_CAP 先放行）預抓不算進遮罩等待，遮罩收了才抓；人已在重點頁（loadPitch 自己抓）就不重抓 */
}

/* ── 【令#0928_1240】五帳白名單＋底欄（圖＋二字）───────────────────────────
 * V01＝銷控｜登出（不能送；沒有我的／生活圈／市調／填單）。
 * M01＝銷控｜填單｜班表｜市調｜我的；快捷＝待放行、生活圈、全案客戶、保留戶、我的訂單。
 * 業務＝填單｜班表｜生活圈｜市調｜我的；無銷控、無放行、無全案客戶。
 * 白名單同時擋 view()：不在名單上的頁一律切回落地頁。 */
var ICON_ = {
  mine:'<path d="M9 4h6v3H9z"/><path d="M7 5H5v15h14V5h-2"/><path d="M8 11h8M8 15h6"/>',
  form:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  shift:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  me:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  admin:'<path d="M5 12l4 4 10-10"/>',
  board:'<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
  life:'<path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
  market:'<path d="M6 20V11M12 20V5M18 20v-7"/><path d="M3 20h18"/>',
  logout:'<path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
  pitch:'<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
  avail:'<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
  hold:'<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  sold:'<path d="M5 12l4 4 10-10"/><circle cx="12" cy="12" r="10"/>',
  pend:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>'
};
var LABEL_ = {pitch:'重點',mine:'訂單',form:'填單',shift:'班表',me:'我的',admin:'放行',board:'銷控',life:'附近',market:'市調',logout:'登出'};
function roleTabs_(){
  if (ME && ME.pages && ME.pages.bar) return ME.pages;   /* 【1026 模組化】伺服器權限表（設定.js PAGE_ACCESS_）說了算；以下是舊版快取沒帶 pages 時的備援，內容同表 */
  if (isViewer_()) return { bar:['board','pitch'], extra:[] };   /* 令#0928_1402：V01 底欄只留銷控，登出在頁首；【1026】加重點 */
  /* 【令#0928_1450】底欄收斂：經理＝銷控｜填單｜講案｜我的；業務＝填單｜班表｜講案｜我的。生活圈、市調不上底欄。 */
  /* 【令#0928_1751】業務／經理同一條底欄：銷控｜填單｜重點｜班表｜我的。我的頁不再掛保留戶／全案客戶／生活圈／我的訂單／班表入口；
     經理只保留「待放行」一個延伸頁（待放行 >0 才在快捷出現）。 */
  if (ME && ME.isAdmin) return { bar:['board','form','pitch','shift','me'], extra:['admin','cust','mgrdoc','paper'] };   /* 【令#0928_2121】客戶查詢掛在我的底下；【令#1001_續單據】paper＝拆款／請款單據可列印頁 */
  return { bar:['form','pitch','shift','me'], extra:['cust','mgrdoc'] };   /* 【令#0928_1827】三個業務不看銷控；【16:13 對保】mgrdoc 容器給業務版對保頁用（內容只有本單摘要＋對保段） */
}
function allowedViews_(){
  var t = roleTabs_();
  return t.bar.concat(t.extra).filter(function(k){ return k !== 'logout'; });
}
function buildTabbar_(){
  var t = roleTabs_();
  $('tabbar').innerHTML = t.bar.map(function(k){
    return '<button data-v="'+k+'" type="button"><svg viewBox="0 0 24 24" aria-hidden="true">'+ICON_[k]+'</svg><span>'+LABEL_[k]+'</span></button>';
  }).join('');
  $('tabbar').style.display = 'flex';
  $('hdLogout').style.display = '';
}
/* 【單153 第 2 項】原生 confirm → 頁內視窗（登出是不可回復的，照舊要二次確認） */
function tabGo_(v){ if (v === 'logout'){ gyConfirm_('確定登出？', function(ok){ if (ok) logout(); }, { t: '登出', ok: '登出' }); return; } view(v); }
$('tabbar').onclick = function(e){ var b = e.target.closest('button'); if (b) tabGo_(b.dataset.v); };

/* ── 【令#0928_1240】「我的」：蝦皮式四格＋紅點（0 不畫）＋快捷 ─────────────────
 * 四格＝可售／保留／成交／待放行，數字由 api_myHub 從《銷控資料》《預約單主檔》現算，前端不自己算。 */
var HUB = null;
function loadMe(){
  /* 【長單_20261117_1210_116 第 5 項】三個舊搜尋入口要在**這一頁**收起來。
     改前實況（總經理 12:00 M01 正式 @497，本單 13:5X 在正式站實測坐實）：#mfQ、#mgDocQ、#meCliQ 三個框
     computedStyle 全是可見的（mgDocForm／meCliForm display:flex、高 48px）⇒ 一頁三四個搜尋入口，比改前還多。
     真因：112 第 7 項把 meFindFold_() 掛在 **loadMine()**（view('mine')＝「我的訂單」頁，容器 #vMine），
     而那三個框實際上在 **#vMe**（view('me') → loadMe()）這一頁裡 ⇒ 人從底欄按「我的」進來時那支根本沒跑。
     修法：loadMe() 開頭也叫一次（loadMine() 那邊照舊留著，兩頁都收、不互相干擾）。
     只收框（display:none），卡片本身與卡內清單照舊；元素留著 ⇒ 舊碼與既有回歸判準讀 value 不會報錯。 */
  try { meFindFold_(); } catch(e) {}
  $('meWho').textContent = ME ? ME.name : '';
  if (BOOT_ME_HOLD_){   /* 【1010 第7件】開頁第一批（戶別清單）還沒回來：伺服器呼叫等 bootRelease_ 再補載 */
    /* 【令#1019_1747 讀取太慢】等待中先畫本機上次的三格與「今天」一行（同裝置同帳號 12 小時內；只畫不呼叫），不再空殼等 3–6 秒；
       剛登入沒有上次＝只提早抓 api_myHub 一支（第一批變三支，仍遠低於 1010 撞並發上限的 13 支），放行後不重抓。 */
    var hc = swrGet_('api_myHub', [TOKEN]);
    if (hc && !HUB) HUB = hc.v;
    if (!hc && !HUB_EARLY_){ HUB_EARLY_ = Date.now(); sCall_('api_myHub', [TOKEN], function(h){ HUB = h; drawMe_(); }, function(){ HUB_EARLY_ = 0; }); }
    drawMe_(); meToday_(true); return; }
  if (HUB_EARLY_ && Date.now() - HUB_EARLY_ < 20000){ HUB_EARLY_ = 0; var _hubEarly = true; }   /* 開頁已提早抓過三格：這一趟不重抓 */
  var adm = !!(ME && ME.isAdmin);   /* 【令#0928_2206】經理四塊：只 M01 */
  /* 【長單_20261117_1851_133 第三件】9 塊 → 5 塊：
       ・'mgDocs'（單據）從這張清單拿掉 ⇒ 永遠不顯示（卡裡只有一句「輸入戶別或姓名後按搜尋」，
         而搜尋結果本來就顯示在頁面上方那個搜尋框下面；元素與 id 留著，mfCanDoc_ 照舊查得到）。
       ・拆款單／請款／行政請款三張卡改由外面那一張 #mgPayCard 管（裡面三個分頁籤）。 */
  ['mgPend','mgPayCard'].forEach(function(id){ $(id).style.display = adm ? '' : 'none'; }); if (!adm) $('mgBonus').style.display = 'none';   /* 【交接266】獎金卡有金額才顯示（loadMgrExtras_） */
  if ($('mgForms')) $('mgForms').style.display = adm ? '' : 'none';   /* 【長單225】表單區（另外一行寫，上面那一行原樣不動） */   /* 【令#1001_1719】行政請款卡 */   /* 【令#0929_1854 B】加請款卡 */
  if (adm) { try { mgPayTab_(MG_PAYTAB_ || 'mgSplit'); } catch(e){} }
  try { meBoot368_(); } catch(e){}   /* 【交接368續三】下面這幾支的 sCall_ 合成一趟（伺服器只讀每帳號快照）；要在它們之前發 */
  if (adm) loadMgr_();
  try { mtShow_(); } catch(e){}   /* 【長單175】我的待辦：先把卡露出來（載入中…），伺服器那一支由 loadMyUnits_ 一起送 */
  loadMyUnits_();   /* 【長單_20261117_2312_141 第一件】我的客戶（一戶一列＋進度格）：放在「今天要處理」下面 */
  loadCliTbl_();   /* 【令#0928_2223】客戶總表：經理全案、業務自己的 */
  if (!_hubEarly) call('api_myHub', [TOKEN], function(h){ HUB = h; drawMe_(); },
    function(m){ $('meHub').innerHTML = '<div class="msg err">'+esc('載入失敗：' + m)+'</div>'; });
  drawMe_();
  meToday_();
  ME_TICK_LAST_ = Date.now();   /* 【長單180 第 2 件】剛整頁載過＝回抓計時從現在起算（第一次回抓落在 120 秒後，不影響開頁秒數） */
}
var HUB_EARLY_ = 0;
/* ══ 【長單_20261121_1520_180 第 2 件】換人看不用再按重新整理 ════════════════════════
 * 實況（長單172 回報「沒做完什麼」第 1 條逐字寫明）：寫入端其實是即時的（`_log_` → `pageCacheBump_`
 *   換資料版本、鍵即換），不是「快取沒清」；**可疑的是前端從來不回頭問**——「我的」頁的卡片只有
 *   `loadMe()` 進頁那一次會打，全站只有戰情列有「每 60 秒自動重抓」那一段（交接247 api_warLineNow）。
 *   ⇒ 經理放行一張，業務那邊不按重新整理就永遠看不到。
 * 修法：給「我的」頁加同一型的回抓，形狀比照既有的 wlAutoTick_（15 秒看一次條件、實際更久才打一支），
 *   不自己發明第二套輪詢機制。
 * 【怎麼不把開頁那一批呼叫數加回去】（單文明文要求，而且要過 172 的 G1 閘）
 *   ① 回抓計時從 loadMe() 真跑完那一刻起算 ⇒ **第一次回抓在開頁後 120 秒**，開頁計時窗內 0 支新呼叫，
 *      G1（開頁到卡片出齊秒數）量到的東西一支都沒變。
 *   ② 只回抓「別人做完、我這邊要看到」的那幾支，開頁那一批（api_maskBoot／api_units／api_entryLog／
 *      api_boardPlans／api_boardFast／api_pitch／api_clientTable／api_mgrExtras…）一支都不重打：
 *        ・api_myUnits　　　← 經理放行／拆款／請款／退戶，業務這一戶的列與進度格要變（本件驗收項）
 *        ・api_todayTodo　　← 別人送單／放行，待辦那一行要變
 *        ・api_pending（只經理）← 業務送出的新單，待放行那一塊要變
 *      業務回抓 2 支、經理 3 支，每 120 秒一次；一次開頁是 12–13 支，量級差一個數量級。
 *   ③ 120 秒＝PAGE_CACHE_FRESH_SEC_（開頁快取新鮮期）同一個口徑，不另訂一個數字；
 *      頁面在背景（document.hidden）或人不在「我的」頁一律不打——手機切出去不會偷打伺服器。
 *   ④ 回抓走的是既有的 loadMyUnits_／meToday_／loadPend_，不另寫一套渲染；重畫會把人攤開的卡
 *      與打到一半的字留著（本單第 1 件的 uiHTML_）——這兩件是一組的，少了第 1 件，回抓每 120 秒
 *      就會把人正在看的卡闔上一次。 */
var ME_TICK_SEC_ = 120;          /* ＝PAGE_CACHE_FRESH_SEC_ 同口徑 */
var ME_TICK_LAST_ = 0, ME_TICK_T_ = null, ME_TICK_N_ = 0;
function meTickDue_(){
  if (!TOKEN || !ME) return false;
  if (typeof isViewer_ === 'function' && isViewer_()) return false;   /* V01 沒有「我的」 */
  if (BOOT_ME_HOLD_) return false;                                    /* 開頁第一批還沒放行：loadMe 自己會接手 */
  if (document.hidden) return false;                                  /* 頁面在背景不打 */
  var v = $('vMe');
  if (!v || v.style.display === 'none') return false;                  /* 人不在「我的」頁不打 */
  if (!ME_TICK_LAST_) return false;                                   /* loadMe 還沒真跑過 */
  return (Date.now() - ME_TICK_LAST_) >= ME_TICK_SEC_ * 1000;
}
function meTickRefetch_(why){
  ME_TICK_LAST_ = Date.now(); ME_TICK_N_++;
  try { loadMyUnits_(); } catch(e){}            /* api_myUnits */
  try { meToday_(false, true); } catch(e){}     /* api_todayTodo（班表不重打） */
  if (ME && ME.isAdmin){ try { loadPend_(); } catch(e){} }   /* api_pending */
  try { if (window.console && console.debug) console.debug('[me回抓#' + ME_TICK_N_ + '] ' + (why || '')); } catch(e){}
}
function meAutoTick_(){ if (meTickDue_()) meTickRefetch_('tick'); }
setInterval(function(){ try { meAutoTick_(); } catch(e){} }, 15000);   /* 15 秒看一次條件，實際 120 秒才打一輪（形狀同 wlAutoTick_） */
/* 切回這個分頁時立刻看一次（手機切出去又切回來是最常見的「對方做完了沒」情境）；
   沒到 120 秒就什麼都不打，不會變成「每次切回來都重抓」。 */
document.addEventListener('visibilitychange', function(){
  try { if (!document.hidden && meTickDue_()) meTickRefetch_('visibilitychange'); } catch(e){}
}, false);
/* 【令#0928_1924】我的：一行「今天沒有待辦／今天 N 件待辦」＋今天班／休（班表今天那格）。 */
/* 【長單180 第 2 件】skipShift＝120 秒回抓那一路：班表一天內不會被別人改，不值得每 120 秒多打一支
   api_shift ⇒ 用上一次拿到的值（ME_SHIFT_）畫，不然 mdShift_(null) 回空字串、「今天班表」那一列會整列消失。 */
var ME_SHIFT_ = null;
function meToday_(cacheOnly, skipShift){
  var st = { n: null, s: null };
  /* 【令#1019_1747】cacheOnly＝開頁等待中：只拿本機上次結果畫，不呼叫伺服器（放行後 loadMe 會走正常路） */
  var cl = cacheOnly ? function(fn, args, ok){ var c = swrGet_(fn, args); if (c && new Date(c.t).toDateString() === new Date().toDateString()) { try { ok(c.v); } catch(e){} } } : call;   /* 「今天」只認今天存的，隔夜的不畫 */
  var paint = function(){
    if (st.n === null && st.s === null) return;
    /* 【單164 第 1 條】件數後面帶戶別（st.u，來自 api_todayTodo 的 items[].戶別） */
    var uu = (st.u && st.u.length) ? ('　' + st.u.slice(0, 3).join('、') + (st.u.length > 3 ? ' 等 ' + st.u.length + ' 戶' : '')) : '';
    var a = st.n === null ? (cacheOnly ? '' : ((BT_ && BT_.txt && BT_.txt.tk === TOKEN) ? BT_.txt.v : '載入中…')) : (st.n === '!' ? '目前無法取得今天的待辦，請稍後再查看' : (st.n === '?' ? '今天待辦數量尚無法確認，請稍後再查看' : (st.n > 0 ? '今天 ' + st.n + ' 件待辦' + uu : '今天沒有待辦')));   /* 368乙1 */   /* 【令#1001_2005】讀不到≠沒有待辦 */
    /* 【交接245】改成兩列放「今天要處理」最上：待辦／今天班表（原本擠成卡底一行） */
    var row = function(k, v){ return v ? '<div class="lrow"><span class="nm">' + esc(k) + '</span><span class="sub">' + esc(v) + '</span></div>' : ''; };
    if (!cacheOnly && st.n === null && a !== '載入中…' && !st.s) return;   /* 【交接249】班表先回、待辦還沒：不動摘要畫的那行；沒有摘要就印「載入中…」，不讓待辦列消失 */
    var stl = !cacheOnly && typeof st.n === 'number' && TD_STALE_ && TD_STALE_.tk === TOKEN;
    if (stl) a += bootTodoText_({ n: 0, 舊值: true, 舊值秒: (Number(TD_STALE_.s) || 0) + Math.round((Date.now() - TD_STALE_.at) / 1000) }).replace('今天沒有待辦', '');   /* 【交接249】舊值照標資料時間 */
    /* 【1655_88 第 1 條】班表那格原樣印出主表的代碼，畫面上就變成「今天班表　班」一個字的半句話。
       代碼照原值讀（不動資料），只在顯示時翻成人話；沒有班就整列寫「今天沒排班」不留半句。 */
    $('meToday').innerHTML = row('待辦', a) + row('今天班表', mdShift_(st.s));
    if (!cacheOnly && st.n !== null){ ME_TODAY_FULL_ = TOKEN; $('meToday').dataset.todo = stl ? 'full-stale' : 'full'; }   /* 【交接249】伺服器完整待辦畫過：摘要不再蓋回 */
  };
  cl('api_todayTodo', [TOKEN], function(r){
    st.n = (r && r.ok) ? (r.unsure ? '?' : (r.items || []).length) : '!';
    st.d = (r && r.ok && !r.unsure) ? (r.items || []).filter(function(x){ return x.drill; }).length : 0;   /* 【令#0930_1228】其中幾件是演練（待放行測驗單） */
    /* 【長單_20261120_1855_164 第 1 條】「今天 1 件待辦」只有件數，不寫哪一戶 ⇒ 現場看不出要去處理什麼。
       戶別直接取 api_todayTodo 已經給的 items[].戶別（沒有新 API、沒有多一趟呼叫）；
       超過 3 戶只印前 3 個再加「等 N 戶」，不讓那一行長到擠出畫面。 */
    st.u = (r && r.ok && !r.unsure) ? (r.items || []).map(function(x){ return String(x['戶別'] || x.unit || '').trim(); })
      .filter(function(u, i, arr){ return u && arr.indexOf(u) === i; }) : [];
    paint(); }, function(){ st.n = '!'; paint(); });
  if (skipShift){ st.s = ME_SHIFT_; paint(); return; }   /* 【長單180 第 2 件】回抓那一路不重打班表 */
  cl('api_shift', [TOKEN, ''], function(d){
    try {
      var T = d && d.表, i = T ? T.days.map(function(x){ return x.date; }).indexOf(d.日期) : -1, me = ME ? ME.name : '';
      T && T.rows.forEach(function(r){ if (r.name === me && i >= 0) st.s = r.shifts[i] || ''; });
      if (st.s === '—') st.s = '';
      ME_SHIFT_ = st.s;   /* 【長單180 第 2 件】留給回抓那一路用 */
    } catch(e) {}
    paint();
  }, function(){ paint(); });
}
function drawMe_(){
  var h = HUB || {};
  var cells = [['avail','可售',h.可售],['sold','成交',h.成交],['pend','待放行',h.待放行]];   /* 【令#0928_1808】三格：不放保留 */
  /* 【令#0928_1751】四格只報數；紅點只給待放行（>0 才畫）。可售／保留／成交不是入口。 */
  if ($('meHub').style.display === 'none') cells = [];   /* 【交接245】可售／成交跟頂欄重複、待放行改在「今天要處理」：三格不畫 */
  $('meHub').innerHTML = cells.map(function(c){
    var n = (c[2] === '' || c[2] == null) ? '' : String(c[2]);
    return '<button type="button" data-hub="'+c[0]+'"><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">'+ICON_[c[0]]+'</svg>'+(c[0]==='pend' && (Number(c[2])||0) > 0 ? '<b class="dot nd"></b>' : '')+'</span>'   /* 【令#0928_1808】紅點不帶數字，數字只印在下方 */
         + '<span class="lb">'+c[1]+(c[0]==='pend' && h.待放行演練 ? '<small>（演練 '+esc(h.待放行演練)+'）</small>' : '')+'</span><b class="cnt">'+esc(n)+'</b></button>';
  }).join('');
  /* 【令#0928_2133】列永遠攤開：客戶（經理＋業務）、待放行（只經理，0 也列）。快捷卡不再用。 */
  var pend = Number(h.待放行) || 0;
  $('meRows').innerHTML = (allowedViews_().indexOf('contract') >= 0 ? '<div class="lrow go" data-v="contract"><span class="nm">合約</span><span class="sub">選戶產約（暫定版）</span></div>' : '')
    + '<div class="lrow go" data-v="cust"><span class="nm">客戶</span><span class="sub">查姓名、電話、戶別</span></div>';   /* 【交接245】常用：合約在上、客戶在下 */   /* 【交接241】合約列（權限表有開才出）；【令#0928_2206】經理的待放行改成下方整塊（0 也在），不再重複一列 */
  $('meQuick').innerHTML = '';
  $('meQuick').parentNode.style.display = 'none';
  try { meMergeFav_(); } catch(e) {}   /* 【長單_20261117_1851_133 第三件第 2 項】「常用」併進「今天要處理」 */
  /* 【長單_20261117_1210_116 第 5 項】上面這一行重建了 #meRows ⇒ 「客戶」那一列是新元素，
     loadMe() 開頭收的那一次對它無效（舊元素已被丟掉）。這裡再收一次，三個入口才真的都收起來。 */
  try { meFindFold_(); } catch(e) {}
}
$('meHub').onclick = function(e){
  var b = e.target.closest('[data-hub]'); if (!b) return;
  var k = b.dataset.hub, adm = ME && ME.isAdmin;
  /* 【令#0928_1751】只有待放行（經理、且 >0）可點；其他三格只報數。 */
  if (k === 'pend' && adm) view('admin');   /* 【令#0928_2133】經理點待放行一律進（0 也進） */
};
$('meQuick').onclick = function(e){ var b = e.target.closest('[data-v]'); if (b) view(b.dataset.v); };
$('meRows').onclick = function(e){ var b = e.target.closest('[data-v]'); if (b) view(b.dataset.v); };
/* 【長單_20261117_1851_133 第三件第 3 項】請款那一塊的分頁籤 */
try { $('mgPayTabs').onclick = function(e){ var b = e.target.closest('[data-paytab]'); if (b) mgPayTab_(b.dataset.paytab); }; } catch(e) {}

/* ── 【令#0928_2121】客戶查詢：輸入姓名／電話／戶別 → 列出符合的人 → 點一人看該筆。
 * 不先列全案（沒關鍵字不查）；業務只看得到自己客戶的細節，別人的客戶只顯示由誰接待。 */
var CU = null;
function openCust_(){
  $('cuDetail').style.display = 'none';
  $('cuList').style.display = '';
  if (!CU) { $('cuMsg').innerHTML = '<div class="mini">輸入姓名 2 個字以上、電話 3 碼以上或戶別（例：A2-5F）。</div>'; $('cuList').innerHTML = ''; }
  setTimeout(function(){ try { $('cuQ').focus(); } catch(e){} }, 50);
}
function custSearch_(){
  var q = String($('cuQ').value || '').trim();
  if (q.replace(/\D/g, '').length < 3 && q.length < 2){ say('cuMsg','warn','請輸入姓名 2 個字以上、電話 3 碼以上或戶別。'); return; }
  $('cuMsg').innerHTML = '<div class="mini">查詢中…</div>'; $('cuDetail').style.display = 'none'; $('cuList').style.display = '';
  call('api_clientSearch', [TOKEN, q], function(d){ CU = d || {}; drawCust_(q); },
    function(m){ say('cuMsg','err','查詢失敗：' + m + '（已輸入的字還在，可再按一次）'); });
}
function cuPhone_(p){ var d = String(p || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0,4) + '-' + d.slice(4,7) + '-' + d.slice(7) : String(p || ''); }
function drawCust_(q){
  var rows = (CU && CU.rows) || [];
  $('cuMsg').innerHTML = rows.length ? '<div class="mini">「' + esc(q) + '」符合 ' + rows.length + ' 人' + (CU.more ? '（只列最近 20 人，請打完整一點）' : '') + '</div>'
                                     : '<div class="mini">' + esc((CU && CU.why) || ('找不到「' + q + '」。')) + '</div>';
  $('cuList').innerHTML = rows.map(function(r){
    var sub = r.lim ? ('由 ' + (r.業務 || '其他業務') + ' 接待' + (r.最近 ? '・' + r.最近 : ''))
                    : [cuPhone_(r.電話), (r.戶別 || []).join('／') || ((r.屬意 || []).length ? '屬意 ' + r.屬意.join('／') : ''), r.業務, r.無來訪,
                       (r.演練 ? '演練' : '')].filter(Boolean).join('・');   /* 【交接206】戶別只放訂購戶別；沒訂購才帶「屬意」；沒來訪標無來客紀錄。【單164 第 2 條】演練單的客戶照列、標「演練」 */
    return '<div class="lrow go" data-cu="' + r.id + '"><span class="nm">' + esc(r.姓名) + '</span><span class="sub">' + esc(sub) + '</span></div>';
  }).join('');
}
function drawCustOne_(r){
  var kv = function(k, v){ return v ? '<div class="kv"><b>' + esc(k) + '</b><span>' + esc(v) + '</span></div>' : ''; };
  var h = '<div class="cuhd"><button class="back" type="button" id="cuBack">‹ 回結果</button><h2>' + esc(r.姓名) + '</h2></div>';
  if (r.lim){
    h += '<div class="msg warn">這位是 ' + esc(r.業務 || '其他業務') + ' 的客戶（最近 ' + esc(r.最近 || '—') + '），細節請洽接待業務或專案經理。</div>';
  } else {
    h += kv('電話', cuPhone_(r.電話)) + kv('接待業務', r.業務) + kv('戶別', (r.戶別 || []).join('／')) + kv('屬意戶別', (r.屬意 || []).join('／')) + kv('最近', r.最近) + kv('來訪', r.無來訪);   /* 【交接206】屬意另列、不混進戶別；沒來訪印「無來客紀錄」 */
    h += '<div class="cufill"><button class="btn" type="button" data-cufill="1">填單（帶入姓名、電話）</button></div>';   /* 【令#0929_1854 D】 */
    if ((r.單 || []).length){
      h += '<h3>預約單</h3>' + r.單.map(function(o){ return kv(o.戶別 || '戶別未填', [o.單號, o.狀態, o.車位 ? '車位 ' + o.車位 : '', o.日期, (o.演練 ? '演練' : '')].filter(Boolean).join('・')) + (o.狀態 === '有效' && o.單號 ? '<div class="cufill"><button class="btn sec" type="button" data-loan="' + esc(o.單號) + '">客戶資料回報（證件／對保）</button></div>' : '') + (o.狀態 === '駁回' && o.單號 ? (o.已重送 ? '<div class="mini">已重送→' + esc(o.已重送) + '</div>' : '<div class="cufill"><button class="btn" type="button" data-ed="' + esc(o.單號) + '">補件重送</button></div>') : ''); }).join('');   /* 【1009 23:06】駁回單補件重送入口（業務底欄沒有我的訂單） */   /* 左欄放短的戶別，單號放右欄，長字不擠出格 */
    }
    if ((r.來訪 || []).length){
      h += '<h3>來訪（最近 ' + r.來訪.length + ' 次）</h3>' + r.來訪.map(function(v){
        return '<div style="padding:var(--space-4) 0 var(--space-8);border-bottom:2px solid var(--line)">' +
          ['來訪時間','屬意戶別','產品類型','房數','坪數','預算','購屋用途','重視條件','車位需求','得知媒體','LINE ID','聯絡狀況','下次跟進日','洽詢紀錄']
            .map(function(k){ return kv(k === '來訪時間' ? '來訪' : k, v[k]); }).join('') + '</div>';
      }).join('');
    }
  }
  CU_CUR = r;
  $('cuDetail').innerHTML = h;
  $('cuDetail').style.display = '';
  $('cuList').style.display = 'none';
  window.scrollTo(0, 0);
}
$('cuForm').onsubmit = function(e){ if (e) e.preventDefault(); custSearch_(); return false; };
$('cuList').onclick = function(e){
  var b = e.target.closest('[data-cu]'); if (!b || !CU) return;
  var r = (CU.rows || [])[Number(b.dataset.cu)]; if (r) drawCustOne_(r);
};
$('cuDetail').onclick = function(e){
  if (e.target.closest('#cuBack')){ $('cuDetail').style.display = 'none'; $('cuList').style.display = ''; }
  if (e.target.closest('[data-cufill]')) custToForm_(CU_CUR);   /* 【令#0929_1854 D】 */
  var ed = e.target.closest('[data-ed]'); if (ed) openResubmit_(ed.dataset.ed, 'cust');   /* 【1009 23:06】 */
};
/* 【令#0929_1854 D】客戶頁 → 填單：帶入該客姓名＋電話，不用重打；填單四段結構不動。
 * 填單頁上已有別人的未送出資料：有戶別的先存草稿（上方「未送出草稿」找得回來）再開新單；沒戶別的先問。
 * 登入後草稿還原還沒跑完（DRAFT_READY＝false）就先等，免得帶入值被還原蓋掉。 */
var CU_CUR = null;
function custToForm_(r){
  if (!r || r.lim) return;
  var nm = String(r.姓名 || '').trim(), ph = String(r.電話 || '').replace(/\D/g, '');
  if (/^886\d{9}$/.test(ph)) ph = '0' + ph.slice(3);
  var go = function(){
    var cur = null; try { cur = draftCollect_(); } catch(e){}
    var curN = String($('buyerName').value || '').trim(), curP = String($('buyerPhone').value || '').replace(/\D/g, '');
    var same = (!curN || curN === nm) && (!curP || !ph || curP === ph);
    /* 【單153 第 2 項】原生 confirm → 頁內視窗 ⇒ 確認變非同步，「帶入」這一段抽成 fill_ 讓兩條路都叫得到（內容一字未改） */
    var fill_ = function(){
      view('form');
      $('buyerName').value = nm;
      if (ph) $('buyerPhone').value = ph;
      try { phoneHint($('buyerPhone'), 'hBuyerPhone'); } catch(e){}
      ['buyerName','buyerPhone'].forEach(function(id){
        var el = $(id); el.classList.add('auto');
        el.addEventListener('input', function f(){ el.classList.remove('auto'); el.removeEventListener('input', f); });
      });
      try { scheduleDraft(); } catch(e){}
      say('fMsg', 'ok', '已從客戶頁帶入 ' + nm + (ph ? '（' + cuPhone_(ph) + '）' : '') + '，其餘照常填。');
      try { $('cBuyer').scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); } catch(e){}
    };
    if (cur && draftHasAny_(cur) && !same){
      var who = curN || curP || '未命名';
      var msg = cur.unit ? ('填單頁上有「' + who + '」（' + cur.unit + '）的未送出資料，會先存成草稿（填單頁上方「未送出草稿」找得回來），再開一張帶入「' + nm + '」的新單。')
                         : ('填單頁上有「' + who + '」的未送出資料（還沒選戶別）。開一張帶入「' + nm + '」的新單會蓋掉那份，確定嗎？');
      gyConfirm_(msg, function(ok){
        if (!ok) return;
        if (cur.unit){ try { saveDraft(); } catch(e){} }
        EDIT_DOC = null; clearForm(true);
        fill_();
      }, { t: '開一張帶入「' + nm + '」的新單', ok: '開新單' });
      return;
    }
    fill_();
  };
  if (!DRAFT_READY){ var n = 0, t = setInterval(function(){ if (DRAFT_READY || ++n > 40){ clearInterval(t); go(); } }, 150); return; }
  go();
}
/* ══ 【長單_20261117_2312_141 第一件】「我的客戶」：一個客戶（一戶）一列，看得到走到哪一步 ═══════
 * 資料來自 api_myUnits（一列＝一張有效／退戶單；逐格資料來源寫在 站3_我的.js 的 api_myUnits__raw 註解）。
 * 這張表不取代客戶總表（#meCli）：那張是「我手上有哪些人」（含還沒下單的來客），這張是「我成交的每一戶」。
 * 畫面照今天的簡化標準：一列只放 戶別／客戶／進度格／獎金／請款狀態一個字；其餘全在點開後的展開區，
 * 不在列上堆鈕、不加常駐說明字。展開區用 <details>（原生，手機點得到），一次只展開一戶不另寫狀態機。 */
var MYU = null, MYU_WHO = '', MYU_OPEN_ = '';
/* 【長單_20261118_0255_142 第二件3】棟別分組與分頁的狀態（每頁上限不寫死，照 127 的 pageSize 預設 50） */
var MYU_BLD_ = '', MYU_PG_ = 0, MYU_PAGE_SIZE_ = 50;
function loadMyUnits_(){
  if (isViewer_()){ $('meUnits').style.display = 'none'; return; }   /* V01 唯讀沒有「我的」 */
  var who = ME ? ME.id : '';
  if (MYU_WHO !== who){ MYU = null; MYU_WHO = who; MYU_OPEN_ = ''; MYU_BLD_ = ''; MYU_PG_ = 0; $('meUnitsQ').value = ''; }
  /* 【長單_20261118_0255_142 第三件3】標題要一眼分得出來：這張是「成交客戶」（一戶一列、含進度），
     #meCli 那張是「來客名單」（一人一列、含還沒下單的來客）。原本兩張對業務都叫「我的客戶」。 */
  $('meUnitsT').textContent = (ME && ME.isAdmin) ? '成交客戶（全案進度）' : '我的成交客戶（進度）';
  $('meUnitsQ').placeholder = (ME && ME.isAdmin) ? '搜尋戶別、客戶或業務' : '搜尋戶別或客戶';
  $('meUnits').style.display = '';
  if (MYU) drawMyUnits_(); else { $('meUnitsN').textContent = ''; $('meUnitsBox').innerHTML = '<div class="mini">載入中…</div>'; }
  sCall_('api_myUnits', [TOKEN], function(d){ if (MYU_WHO !== who) return; MYU = d || null; drawMyUnits_(); },
    function(m){ if (!MYU) $('meUnitsBox').innerHTML = '<div class="msg err">' + esc('我的客戶載入失敗：' + m) + '</div>'; });
  /* 【長單175】「我的待辦」跟這一支同時送出＝「我的」頁最後一波；開頁第一批（api_maskBoot／api_units）放行之後才會走到這裡，
     所以不跟開頁那一批擠。第一版是等這一支回來才打（一前一後），2026-11-22 00:27 S01 實量出齊 15.63／10.09／10.63 秒，
     比加卡前 8.84／7.51／7.51 多 2–3 秒（多的就是那一趟來回），貼著 172 閘的中位 11 秒 ⇒ 改成同時送。 */
  try { loadMyTodo_(); } catch(e){}
}

/* ══ 【長單_20261121_2236_175】業務「我的待辦」卡（Jeffrey 11/21 10:46：業務行政放「我的」頁一張待辦卡，不另開分頁）══
 * 不是新做一套：催款回填照舊走 api_payTrack（五欄與規則沒改），代刻／雙證件判定照舊走 共用_代刻.js；
 *   這裡只是把原本只畫在 #vMine（頁面權限表沒有 mine ⇒ 沒人到得了，單164 查實）的東西，收成 #vMe 上的一張卡。
 * 不拖慢開頁：loadMe() 只把卡露出來，**伺服器那一支跟 api_myUnits 同時送**（「我的」頁最後一波，開頁第一批放行之後），
 *   開頁第一批呼叫數一支沒加；載入中卡上有「載入中…」⇒ 172 的「全部卡片出齊秒數」會把它算進去。
 * 做完當場消失：存成功先在本機把那一項移到「處理過的」，再背景重抓一次對帳。
 * 反向動作：「處理過的」裡每一項都有「改回」／「重填」。 */
var MT_ = null, MT_WHO_ = '', MT_FORM_ = '', MT_IDX_ = {};
function mtShow_(){
  var c = $('meTodoCard'); if (!c) return false;
  if (!ME || isViewer_() || ME.isAdmin){ c.style.display = 'none'; return false; }
  if (MT_WHO_ !== ME.id){ MT_ = null; MT_WHO_ = ME.id; MT_FORM_ = ''; $('meTodoN').textContent = ''; }
  c.style.display = '';
  if (!MT_) $('meTodoBox').innerHTML = '<div class="mini">載入中…</div>';
  return true;
}
function loadMyTodo_(){
  if (!mtShow_()) return;
  var who = ME.id;
  sCall_('api_myTodoCard', [TOKEN], function(r){ if (MT_WHO_ !== who) return; MT_ = r || {}; drawMyTodo_(); },
    function(m){ if (!MT_) $('meTodoBox').innerHTML = '<div class="msg err">' + esc('待辦載入失敗：' + m) + '</div>'; });
}
function mtToday_(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function mtForm_(key, it){
  var x = it.x, h = '<div class="mtform" data-mtf="' + esc(key) + '">';
  if (it.kind === 'pay'){
    var opts = ['貸款未核', '資金調度中', '出國', '家人未決', '聯絡不上'];
    h += '<label>未繳原因</label><input id="mtReason" list="mtReasonList" autocomplete="off">' +
         '<datalist id="mtReasonList">' + opts.map(function(v){ return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>' +
         '<label>預計繳款日</label><input id="mtExpect" type="date">' +
         (x.expect ? '<label><input type="checkbox" id="mtExpClr" style="width:auto"> 清掉預計繳款日（現在是 ' + esc(x.expect) + '）</label>' : '') +
         '<label>這次問到什麼</label><input id="mtNote" autocomplete="off">';
  } else {
    h += '<label>送刻日期</label><input id="mtSealDate" type="date" value="' + mtToday_() + '" max="' + mtToday_() + '">';
  }
  return h + '<div class="mtgo"><button class="btn" type="button" data-mtgo="' + esc(key) + '">存入</button>' +
         '<button class="btn sec" type="button" data-mtx="1">取消</button></div></div>';
}
function drawMyTodo_(){
  var d = MT_ || {};
  if (d.show === false){ $('meTodoCard').style.display = 'none'; return; }
  var pay = d.pay || [], seal = d.seal || [], id2 = d.id2 || [], done = d.done || [];
  var h = '', dr = '', drN = 0;   /* 368乙1 演練進 mt-drill 摺疊 */
  var put = function(x, s){ if (x && x.drill){ dr += s; drN++; } else h += s; };
  var n = [pay, seal, id2].reduce(function(c, a){ return c + a.filter(function(x){ return !(x && x.drill); }).length; }, 0);
  MT_IDX_ = {};
  $('meTodoN').textContent = n ? '（' + n + ' 項）' : '';
  var row = function(key, it, what, btn){
    MT_IDX_[key] = it;
    return '<div class="lrow" data-mtk="' + esc(key) + '"><span class="nm">' + esc(it.x.unit) + '</span>' +
           '<span class="sub">' + esc(it.x.cust || '') + drillTag_(it.x) + '</span>' +
           '<span class="mtwhat">' + what + '</span><span class="end">' + btn + '</span></div>' +
           (MT_FORM_ === key ? mtForm_(key, it) : '');
  };
  var red = function(s){ return '<b style="color:#8c1a20">' + s + '</b>'; };
  pay.forEach(function(x){
    put(x, row('pay|' + x.unit + '|' + x.item, { kind: 'pay', x: x },
      esc(x.item) + ' ' + esc(comma(x.amt)) + ' 萬・' + (x.overdueDays > 0 ? red('逾期 ' + x.overdueDays + ' 天') : '今天到期') + (x.hint ? '・' + esc(x.hint) : ''),
      '<button class="btn" type="button" data-mt="' + esc('pay|' + x.unit + '|' + x.item) + '">填寫聯絡結果</button>'));
  });
  seal.forEach(function(x){
    put(x, row('seal|' + x.docNo, { kind: 'seal', x: x },
      '代刻印章・' + (x.red ? red('已過送刻期限 ' + esc(x.deadline)) : (x.deadline ? esc(x.deadline) + ' 前要送刻' : (x.back ? '還沒送刻' : '簽約日還沒填'))),
      '<button class="btn" type="button" data-mt="' + esc('seal|' + x.docNo) + '">登記送刻日</button>'));
  });
  id2.forEach(function(x){
    put(x, row('id2|' + x.docNo, { kind: 'id2', x: x }, '雙證件影本・還沒收',
      '<button class="btn" type="button" data-mt="' + esc('id2|' + x.docNo) + '">已收到</button>'));
  });
  if (!n) h = '<div class="lrow none"><span class="sub">今天沒有待辦</span></div>';
  if (drN) h += mdFold_(dr, drN, '項', false, 'mt-drill');
  if (done.length){
    var dh = '';
    done.forEach(function(x){
      var key = 'done|' + x.kind + '|' + (x.kind === 'pay' ? x.unit + '|' + x.item : x.docNo);
      dh += row(key, { kind: x.kind, x: x, done: true }, (x.kind === 'pay' ? esc(x.item) + '・' : '') + esc(x.text || ''),
        '<button class="btn sec" type="button" data-mtu="' + esc(key) + '">' + (x.kind === 'pay' ? '重填' : '改回') + '</button>');
    });
    h += '<details class="mdfold" data-fold="mtdone"' + (MT_FORM_.indexOf('done|') === 0 ? ' open' : '') + '><summary>處理過的（' + done.length + ' 項）</summary><div class="mdfoldbox">' + dh + '</div></details>';
  }
  uiHTML_('meTodoBox', h);
}
/* 存成功：先在本機把那一項搬走（當場消失），再背景重抓對帳 */
function mtMoved_(key, text){
  var it = MT_IDX_[key]; if (!it || !MT_) return;
  ['pay', 'seal', 'id2', 'done'].forEach(function(k){ MT_[k] = (MT_[k] || []).filter(function(x){ return x !== it.x; }); });
  if (!it.done || it.kind === 'pay'){
    var o = {}; Object.keys(it.x).forEach(function(k){ o[k] = it.x[k]; });
    o.kind = it.kind; o.text = text; MT_.done = (MT_.done || []).concat([o]);
  } else {
    /* 改回（代刻／雙證件）：也是當場回到待辦，不等背景重抓（2026-11-22 00:20 實量等重抓要 7–22 秒） */
    var bk = {}; Object.keys(it.x).forEach(function(k){ bk[k] = it.x[k]; });
    delete bk.kind; delete bk.text; bk.back = true;
    MT_[it.kind] = (MT_[it.kind] || []).concat([bk]);
  }
  MT_FORM_ = ''; drawMyTodo_();
  try { loadMyTodo_(); } catch(e){}
}
function mtMark_(key, on, date){
  var it = MT_IDX_[key]; if (!it) return;
  call('api_myTodoMark', [TOKEN, { docNo: it.x.docNo, what: it.kind, on: on, date: date || '' }],
    function(res){ mtMoved_(key, it.kind === 'seal' ? ('已送刻 ' + (res && res.value || '')) : '雙證件影本已收'); },
    function(m){ gyAlert_('沒有存成功：' + (busyQuotaMsg_(m) || m)); });
}
$('meTodoCard').addEventListener('click', function(e){
  var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
  var key, it;
  if (b.dataset.mtx){ MT_FORM_ = ''; drawMyTodo_(); return; }
  if (b.dataset.mt){
    key = b.dataset.mt; it = MT_IDX_[key]; if (!it) return;
    if (it.kind === 'id2'){ if (b.disabled) return; b.disabled = true; mtMark_(key, true); return; }
    MT_FORM_ = (MT_FORM_ === key) ? '' : key; drawMyTodo_(); return;
  }
  if (b.dataset.mtu){
    key = b.dataset.mtu; it = MT_IDX_[key]; if (!it) return;
    if (it.kind === 'pay'){ MT_FORM_ = (MT_FORM_ === key) ? '' : key; drawMyTodo_(); return; }
    gyConfirm_(it.x.unit + (it.kind === 'seal' ? ' 的送刻日期清掉，改回還沒送刻？' : ' 的雙證件影本改回還沒收？'),
      function(ok){ if (ok) mtMark_(key, false); }, { t: '改回', ok: '改回' });
    return;
  }
  if (b.dataset.mtgo){
    key = b.dataset.mtgo; it = MT_IDX_[key]; if (!it || b.disabled) return;
    if (it.kind === 'seal'){
      var sd = String($('mtSealDate').value || '').trim();
      if (!sd){ gyAlert_('請選送刻日期。'); return; }
      b.disabled = true; mtMark_(key, true, sd); return;
    }
    var note = String($('mtNote').value || '').trim();
    if (!note){ gyAlert_('請填這次問到什麼。'); return; }
    b.disabled = true; b.textContent = '存入中…';
    call('api_payTrack', [TOKEN, { unit: it.x.unit, item: it.x.item, cust: it.x.cust || '', reason: String($('mtReason').value || '').trim(),
                                   expectDate: String($('mtExpect').value || '').trim(), note: note,
                                   clearExpect: !!($('mtExpClr') && $('mtExpClr').checked) }],
      function(res){ mtMoved_(key, (res && res.stamp) || '今天已聯絡'); },
      function(m){ b.disabled = false; b.textContent = '存入'; gyAlert_('沒有存成功：' + (busyQuotaMsg_(m) || m) + '\n剛填的字還在，可以再按一次。'); });
  }
});
/* 【長單_20261118_0255_142 第二件2】流程跳著走的格：比「最後一個做完的格」還早、自己卻是空的。
 * 判準只讀同一份 r.格（伺服器已經給的七格），沒有另立一把尺、沒有改任何算法。
 * 退戶的單不標（它本來就不會走完）。三戶演練單實況＝對保、撥款空著卻已請款 ⇒ 會標出「對保、撥款未登記」。 */
function myuSkip_(r){
  var g = r.格 || [], last = -1, out = [];
  if (r.退戶) return out;
  for (var i = 0; i < g.length; i++) if (g[i].成) last = i;
  for (var j = 0; j < last; j++) if (!g[j].成) out.push(g[j].名);
  return out;
}
/* 【長單_20261120_2101_166 第 1 條】用印／完稅做了沒，收合那一列看不出來（單161 第 6 條）。
 * api_myUnits 本來就回了 用印／完稅 兩個日期，改前只畫在展開區——本單探2.json 21:56 實讀：
 *   A7-8F 收合列＝「A7-8F 林子晴 … 訂購 11-02 … 交屋 11-18 41,031 已請」，七格以外一個字都沒有，
 *   用印＝2026-11-18／完稅＝2026-11-18 只在展開區明細裡（要點開才看得到）。
 * ⇒ 七格後面加兩個小標籤：有日期＝打勾＋月日，沒日期＝「·」。
 *   **七格的定義一個字沒動**（Jeffrey 點名的就是那七格），不新增卡片、不新增頁（11/17 18:4X 全站只刪與併）。
 *   待放行／駁回的單還沒進流程 ⇒ 不畫這兩個標籤（畫了會像流程裡的一站）。 */
function myuSeal_(r){
  var one = function(k, v){
    return '<span class="cs ck' + (v ? ' ok' : '') + '" title="' + esc(k + '：' + (v ? v + '（來源：訂購主檔 ' + k + '日期）' : '還沒登記')) + '">'
         + esc(k) + (v ? ' ✓' + esc(String(v).slice(5)) : ' ·') + '</span>';
  };
  return one('用印', r.用印 || '') + one('完稅', r.完稅 || '');
}
/* 進度格一排：做完＝實心帶日期；下一步＝虛線框標出來；卡住＝紅框；
 * 【142 第二件2】被跳過的格＝紅虛線框（不是「還沒到」，是「該做沒做」）。七格的名字由伺服器給（d.步）。 */
function myuSteps_(r){
  var sk = myuSkip_(r);
  return '<div class="steps">' + (r.格 || []).map(function(g){
    var isSk = sk.indexOf(g.名) >= 0;
    var cls = g.成 ? 'on' : (isSk ? 'sk' : (g.名 === r.下一步 ? (r.卡 ? 'bad' : 'next') : ''));
    return '<span class="st ' + cls + '" title="' + esc(g.名 + '｜' + (isSk ? '未登記（後面的格已經做了，這一格跳過了）' : (g.日 || '未到')) + '｜來源：' + (g.源 || '')) + '">'
         + '<b>' + esc(g.名) + '</b>' + (g.日 ? '<span class="d">' + esc(String(g.日).slice(5)) + '</span>' : '<span class="d">' + (isSk ? '✗' : '·') + '</span>') + '</span>';
  }).join('') + '</div>';
}
function myuBody_(r){
  var row = function(k, v){ return v ? '<tr><th>' + esc(k) + '</th><td>' + esc(v) + '</td></tr>' : ''; };
  var h = '<div class="mubody"><table>'
    + row('業務', r.業務) + row('總價（萬）', r.總價) + row('車位', r.車位) + row('貸款銀行', r.銀行)
    + row('雙證件影本已收', r.雙證件) + row('用印', r.用印) + row('完稅', r.完稅) + row('初驗', r.初驗) + row('複驗', r.複驗)
    /* 【長單_20261120_2101_166 第 2 條】拆款做了沒（單161 第 7 條）：伺服器 api_myUnits 多讀拆款本
       《拆款主檔》同戶同客（時間取《拆款歸檔》），這裡多一列。沒拆款＝這一列不出現（row() 空值不畫）；
       有列卻沒有歸檔時間（舊列）＝印「已拆款（拆款主檔第 N 列）」，不印空白。不碰拆款邏輯、不加 API。 */
    + row('拆款', r.拆款 || (r.拆款列 ? '已拆款（拆款主檔第 ' + r.拆款列 + ' 列）' : ''))
    + row('請款金額（元）', r.請款金額) + row('已送件', r.送件日) + row('獎金（這一戶）', r.獎金 || r.獎金註)
    + '</table>';
  /* 收款六格（《繳款追蹤》同戶同客列，唯讀） */
  /* 【長單_20261121_1110_173 第二節第 3 項｜Jeffrey 2026-11-21 10:4X「留著，標待退款」】
     退戶後已收的錢不再消失，《繳款追蹤》那幾列留著、退款處理欄＝待退款／已退。
     這張表多一欄「退款」，並在上面那張明細表加一列「待退款 N 萬」合計
     ⇒ 經理與業務在「我的」頁那一戶直接看得到待退款多少，不用去翻別的表。
     合計在前端算（r.收款 已經帶 退款處理／已退日期），不另加一支 API。 */
  var _rfWait = (r.收款 || []).filter(function(p){ return p.退款處理 === '待退款'; });
  var _rfDone = (r.收款 || []).filter(function(p){ return p.退款處理 === '已退'; });
  var _rfSum = function(a){ return Math.round(a.reduce(function(s,p){ return s + (Number(p.實收) || 0); }, 0) * 10000) / 10000; };
  if (_rfWait.length || _rfDone.length){
    h += '<table>'
       + (_rfWait.length ? '<tr><th>待退款</th><td><b>' + _rfSum(_rfWait) + ' 萬</b>（' + _rfWait.length + ' 筆：'
            + _rfWait.map(function(p){ return esc(p.款項) + ' ' + (Number(p.實收) || 0); }).join('、') + '）'
            + (_rfWait[0].退戶日 ? '　退戶日 ' + esc(_rfWait[0].退戶日) : '') + '</td></tr>' : '')
       + (_rfDone.length ? '<tr><th>已退款</th><td>' + _rfSum(_rfDone) + ' 萬（' + _rfDone.length + ' 筆）'
            + (_rfDone[0].已退日期 ? '　' + esc(_rfDone[0].已退日期) : '')
            + (_rfDone[0].退款經辦 ? '　經辦 ' + esc(_rfDone[0].退款經辦) : '') + '</td></tr>' : '')
       + '</table>';
  }
  if ((r.收款 || []).length){
    h += '<table><thead><tr><th>款項</th><th>應收</th><th>應收日</th><th>已收</th><th>實收日</th><th>退款</th></tr></thead><tbody>'
       + r.收款.map(function(p){
           var rf = p.退款處理 === '待退款' ? '⏪ 待退款 ' + (Number(p.實收) || 0) + ' 萬'
                  : (p.退款處理 === '已退' ? '✅ 已退' + (p.已退日期 ? ' ' + esc(p.已退日期) : '') : '—');
           return '<tr><td>' + esc(p.款項) + '</td><td>' + esc(p.應收) + '</td><td>' + esc(p.應收日 || '—') + '</td><td>'
                + (p.已收 ? '已收' : '未收') + '</td><td>' + esc(p.實收日 || '—') + '</td><td>' + rf + '</td></tr>';
         }).join('') + '</tbody></table>';
  }
  /* 這一戶的拆款單／請款單／合約，全部從這裡進（走既有入口 openSplitDoc_／openClaimDoc_／ct241One_，不另開一套；
     data-splitdoc／data-claimdoc 的委派本來就掛在 $('vMe') 上，這張表在 #vMe 裡，直接吃得到）。
     拆款單與請款單只畫給經理：那兩支後端是 _requireAdmin_（紅線「請款／拆款／月結正式單據仍只有經理開得了」），
     畫給業務只會按出一個錯誤訊息。合約兩邊都進得去（合約頁自己有角色判斷）。 */
  var acts = '';
  /* 【長單_20261120_1855_164 第 1 條】待放行／駁回的單現在也列在這張表裡：那兩種還沒放行，
     拆款／請款／已送件後端本來就會擋（放行後才有訂購主檔列），畫出來只會按出一個錯誤訊息 ⇒ 一顆都不畫。
     合約照舊畫（合約頁本來就吃待放行單：站3_合約_241.js 收 ST_ACTIVE 與 ST_PENDING）。 */
  var 未放行 = !!(r.待放行 || r.駁回);
  if (ME && ME.isAdmin && !未放行){
    /* 【長單_20261118_0255_142 第三件1】外面「拆款單」「請款」兩個分頁的動作收進這一戶的展開區：
       走的是既有的 data-split（mgrSplit_／api_splitMake）與 data-claim（mgrClaim_／api_claimMake）同一條路，
       確認框、未撥款擋下、忙碌鎖、寫入欄位一個字都沒改——只是按鈕從全案清單搬到這一戶底下。 */
    if (!r.退戶 && r.請款狀態 !== '已請')
      acts += '<button class="btn" type="button" data-split="' + esc(r.docNo) + '" data-unit="' + esc(r.unit) + '" data-buyer="' + esc(r.cust) + '">拆款</button>';
    if (!r.退戶 && r.請款狀態 === '可請')
      acts += '<button class="btn" type="button" data-claim="' + esc(r.docNo) + '" data-unit="' + esc(r.unit) + '">請款</button>';
    acts += '<button class="btn" type="button" data-splitdoc="' + esc(r.docNo) + '" data-unit="' + esc(r.unit) + '" data-buyer="' + esc(r.cust) + '">拆款單</button>';
    if (r.請款狀態 === '已請') acts += '<button class="btn" type="button" data-claimdoc="' + esc(r.docNo) + '">請款單</button>';
    /* 【長單_20261120_0835_146B 第 1 項】已送件登記：已請款的戶才有。還沒登記＝「已送件」（按下去填送件日）；
       已登記＝同一顆變「取消送件」（登記錯了清掉送件日）。只畫給經理；業務只看得到上面表格那一列。 */
    if (!r.退戶 && r.請款狀態 === '已請')
      acts += '<button class="btn" type="button" data-sent="' + esc(r.docNo) + '" data-unit="' + esc(r.unit) + '" data-day="' + esc(r.送件日 || '') + '">' + (r.送件日 ? '取消送件' : '已送件') + '</button>';
  }
  acts += '<button class="btn" type="button" data-muct="' + esc(r.docNo) + '">合約</button>';
  return h + '<div class="acts">' + acts + '</div></div>';
}
/* 【交接368】畫面上看得到的戶＝非演練戶（演練戶收在 CSS 整個不顯示的摺疊裡）。 */
function myuShown_(a){ return (a || []).filter(function(r){ return !(r && r.drill); }); }
function drawMyUnits_(){
  var d = MYU || {}, all = d.rows || [], q = String($('meUnitsQ').value || '').trim();
  var qu = q.toUpperCase().replace(/\s+/g, '');
  var rows = !q ? all : all.filter(function(r){
    return (String(r.unit || '') + ' ' + String(r.cust || '') + ' ' + String(r.業務 || '')).toUpperCase().replace(/\s+/g, '').indexOf(qu) >= 0;
  });
  /* 【交接368】標題「（N 戶）」與空白提示只算畫面上看得到的戶：演練戶那一摺疊是 CSS 整個不顯示的（交接341 ②），
     算進去會變成「（37 戶）」卻一列都看不到（2026-11-28 正式 v574 實測：M01 37 戶全演練、S01 2 戶全演練）。
     演練列照舊畫在摺疊裡（下面 dr 那一段一個字沒動），一張都沒少。 */
  var allV = myuShown_(all), rowsV = myuShown_(rows);
  /* 戶數一律印（含 0 戶）：這個數字就是「畫面上看得到幾戶」，0 也要印出來才看得出不是還在載入；
     G1／G1b 速度閘等的就是這個括號裡的數字（開頁逐支計時_172.mjs:76、開頁計時_業務_175.mjs:76）。 */
  $('meUnitsN').textContent = '（' + (q ? rowsV.length + '／' : '') + allV.length + ' 戶）';
  if (!allV.length){ $('meUnitsBox').innerHTML = '<div class="mini">' + ((ME && ME.isAdmin) ? '全案還沒有放行的單。' : '你還沒有成交的戶。') + '</div>'; return; }
  if (!rowsV.length){ $('meUnitsBox').innerHTML = '<div class="mini">沒有符合「' + esc(q) + '」的戶（清空搜尋即回全表）。</div>'; return; }
  var one_ = function(r){
    var op = MYU_OPEN_ === r.docNo, sk = myuSkip_(r);
    /* 【長單_20261118_0255_142 第二件1】七格進度搬進**收合的那一列**（戶別與客戶後面）：
       Jeffrey 要的是「不點開就看得到走到哪」。窄螢幕由 CSS（order:9＋flex 100%）換行到第二行，
       展開後不再畫第二次（原本那一行已經移上來，不是複製）。 */
    /* 【長單_20261120_1855_164 第 1 條】待放行／駁回的單也列進來了（伺服器 api_myUnits 改收四種狀態）。
       這兩種還沒進流程 ⇒ 七格只有「訂購」亮；右邊那一格不印請款狀態（印「未到」會像流程裡的一站），
       改印伺服器給的狀態（待放行／已退回），整句「待放行，等經理放行」「已退回：<理由>」印在列下那一行
       （沿用「卡住」那一行的樣式，不另加一種版面），客戶名後面再標一次讓收合也看得出來。 */
    var 未進流程 = !!(r.待放行 || r.駁回);
    return '<details class="mu' + (r.drill ? ' dr' : '') + (r.待放行 ? ' pend' : '') + (r.駁回 ? ' rej' : '') + '" data-muno="' + esc(r.docNo) + '"' + (op ? ' open' : '') + '>'
      + '<summary class="muhd"><span class="u">' + esc(r.unit) + '</span>'
      + '<span class="cu">' + esc(r.cust || '—') + (r.退戶 ? '（退戶）' : (r.待放行 ? '（待放行）' : (r.駁回 ? '（已退回）' : ''))) + '</span>'
      + ((ME && ME.isAdmin) ? '<span class="ag">' + esc(r.業務 || '—') + '</span>' : '')
      + myuSteps_(r)
      + (未進流程 ? '' : myuSeal_(r))   /* 【單166 第 1 條】七格後面兩個小標籤：用印／完稅做了沒 */
      + (sk.length ? '<span class="cs sk" title="後面的格已經做了，這幾格卻還是空的">' + esc(sk.join('、') + '未登記') + '</span>' : '')
      + '<span class="bn">' + (r.獎金 ? esc(r.獎金) : '<span class="mini">獎金待算</span>') + '</span>'
      + (未進流程 ? '<span class="cs cpend">' + esc(r.待放行 ? '待放行' : '已退回') + '</span>'
                  : '<span class="cs c' + esc(r.請款狀態) + '">' + esc(r.請款狀態) + '</span>') + '</summary>'
      + (未進流程 && r.狀態字 ? '<div class="mustuck">' + esc(r.狀態字) + (r.已重送 ? '（已重送 ' + esc(r.已重送) + '）' : '') + '</div>' : '')
      + (r.卡 ? '<div class="mustuck">卡住：' + esc(r.卡) + '</div>' : '')
      + myuBody_(r) + '</details>';
  };
  var real = [], dr = [], rej = [];
  /* 【長單_20261120_2101_166 另外一條（總經理代決，Jeffrey 可推翻）】164 把待放行／駁回列也加進
     經理的「成交客戶（全案進度）」（不這樣做業務看得到的列會不在經理清單內）⇒ 經理那張表會被歷史駁回列拉長。
     ⇒ **經理**那張表的駁回列預設收成一行「已退回 N 張（點開看）」（搜尋中自動展開，不然打字會像查不到）；
     **業務自己的照 164 現狀逐張列出**，一列都沒收。
     只動「顯示在哪一個摺疊裡」，伺服器回的列一張都沒少、api_myOrders／api_allOrders 一個字沒碰
     ⇒ 上線前回歸 R5b（業務看到的單都在經理清單內，比的是 api_myOrders／api_allOrders 的單號集合）不受影響。 */
  var 經理收駁回 = !!(ME && ME.isAdmin);
  /* 【交接368】演練戶先分出去，再分駁回：改前「駁回」判在前面，演練且被退回的戶就落在
     「已退回 N 張（點開看）」那一顆摺疊裡（它不是 drill 摺疊，CSS 不隱藏）⇒ 點開就看到演練資料
     （2026-11-28 正式 v574 實測 M01：36 張全是演練-留守單）。現在演練一律進演練摺疊，一張都沒少。 */
  rows.forEach(function(r){ if (r && r.drill) dr.push(r); else if (經理收駁回 && r && r.駁回) rej.push(r); else real.push(r); });
  /* 【長單_20261118_0255_142 第二件3】戶數多時的棟別分頁與每頁上限（照 127 共用清單元件那套做法：
     分組值由資料現算、每頁筆數不寫死、有搜尋字串時不分組）。這張表一列是 <details> 不是 <tr>，
     套不進 gyList_ 的 <table> 外殼（details 會被瀏覽器搬出表格），所以用同一套 .gyl-* 樣式與同樣的狀態機自己畫。
     只動「顯示哪幾列」，不改任何資料、金額、寫入。 */
  var bldOf_ = function(r){ try { return (typeof unitBldOf === 'function' ? unitBldOf(r.unit) : '') || '其他'; } catch(e){ return '其他'; } };
  var bar = '', grps = [], grpOn = !q;
  if (grpOn){
    real.forEach(function(r){ var g = bldOf_(r); if (grps.indexOf(g) < 0) grps.push(g); });
    grps.sort();
    if (grps.length < 2) grpOn = false;
    else {
      if (!MYU_BLD_ || grps.indexOf(MYU_BLD_) < 0) MYU_BLD_ = grps[0];
      real = real.filter(function(r){ return bldOf_(r) === MYU_BLD_; });
      bar += '<div class="gyl-bar gyl-grp">' + grps.map(function(g){
        return '<button class="btn' + (g === MYU_BLD_ ? '' : ' sec') + ' gyl-cnt" type="button" data-mubld="' + esc(g) + '">' + esc(g) + '</button>';
      }).join('') + '</div>';
    }
  }
  var size = MYU_PAGE_SIZE_, tot = real.length, pages = Math.max(1, Math.ceil(tot / size)), pg = '';
  if (MYU_PG_ >= pages) MYU_PG_ = pages - 1;
  if (MYU_PG_ < 0) MYU_PG_ = 0;
  if (tot > size){
    real = real.slice(MYU_PG_ * size, MYU_PG_ * size + size);
    pg = '<div class="gyl-bar gyl-pg"><span class="mini">第 ' + (MYU_PG_ + 1) + '／' + pages + ' 頁・本頁 ' + real.length + ' 戶・共 ' + tot + ' 戶'
       + (grpOn ? '（' + esc(MYU_BLD_) + '）' : '') + '</span>'
       + '<button class="btn sec gyl-cnt" type="button" data-mupg="-1"' + (MYU_PG_ ? '' : ' disabled') + '>上一頁</button>'
       + '<button class="btn sec gyl-cnt" type="button" data-mupg="1"' + (MYU_PG_ < pages - 1 ? '' : ' disabled') + '>下一頁</button></div>';
  }
  /* 演練戶收進摺疊（與拆款單／請款／客戶總表同一個做法 mdFold_）。
     【交接257 UI 去噪 2｜Jeffrey 11/23】永遠收合，只有搜尋中（有打字）才展開；
     「沒有真資料就自動展開」那一條拿掉。 */
  /* 【長單180 第 1 件】整塊重畫改走 uiHTML_：攤開的 details 與打到一半的欄位重畫後貼回去
     （改前是裸 innerHTML＝每一支非同步呼叫回來都把人剛攤開的卡闔上，長單176 因此三趟按不到鈕）。 */
  uiHTML_('meUnitsBox', bar + (real.length ? real.map(one_).join('') : '') + pg
    + (dr.length ? mdFold_(dr.map(one_).join(''), dr.length, '戶', !!q, 'myu-drill') : '')
    /* 【單166 另外一條】經理的駁回列收成一行（一張都沒少，點開就看得到；搜尋中自動展開） */
    + (rej.length ? '<details class="mdfold" data-fold="myu-rej"' + (q ? ' open' : '') + '><summary>' + esc('已退回 ' + rej.length + ' 張（點開看）')
       + '</summary><div class="mdfoldbox">' + rej.map(one_).join('') + '</div></details>' : '')
    + (d.獎金期別 ? '<div class="mini">獎金資料來源：' + esc(d.獎金期別) + '</div>' : '')
    + (d.薪獎錯 ? '<div class="msg err">' + esc('薪獎模組讀取失敗：' + d.薪獎錯) + '</div>' : '')
    + (d.拆款錯 ? '<div class="msg err">' + esc('拆款本讀取失敗（「拆款」那一列本趟讀不到，不是沒拆款）：' + d.拆款錯) + '</div>' : ''));   /* 【單166 第 2 條】 */
  mdTidy_();
}
/* ── 【令#0928_2223】「我的」客戶總表：進頁就列（經理＝全案、業務＝自己的客戶），一人一列＝姓名／電話／戶別／接待業務。
 * 上方篩選框只篩這張表（不打伺服器），清空即回全表；「客戶」搜尋列與經理四塊都不動。V01 沒有「我的」。 */
var CLT = null, CLT_WHO = '';
function loadCliTbl_(){
  if (isViewer_()){ $('meCli').style.display = 'none'; return; }
  var who = ME ? ME.id : '';
  if (CLT_WHO !== who){ CLT = null; CLT_WHO = who; $('meCliQ').value = ''; }
  /* 【長單_20261118_0255_142 第三件3】原本經理看到「客戶總表」、業務看到「我的客戶」——與上面那張「成交客戶」撞名。
     這張是一人一列、含還沒下單的來客 ⇒ 改叫「來客名單」。 */
  $('meCliT').textContent = (ME && ME.isAdmin) ? '來客名單（全案）' : '我的來客名單';
  $('meCli').style.display = '';
  if (CLT) drawCliTbl_(); else { $('meCliN').textContent = ''; $('meCliBox').innerHTML = '<div class="mini">載入中…</div>'; }
  sCall_('api_clientTable', [TOKEN], function(d){ if (CLT_WHO !== who) return; CLT = (d && d.rows) || []; drawCliTbl_(); },
    function(m){ if (!CLT) $('meCliBox').innerHTML = '<div class="msg err">' + esc('客戶總表載入失敗：' + m) + '</div>'; });
}
/* 【交接379 瘦身】原本 drawCliTbl_／mfCliHit_ 各抄一份（見 交接379/報告.md） */
function cliHit_(r, q){
  var qu = q.toUpperCase().replace(/\s+/g, ''), qd = q.replace(/\D/g, '');
  return String(r.姓名 || '').indexOf(q) >= 0 || String(r.業務 || '').indexOf(q) >= 0
      || (qd.length >= 3 && String(r.電話 || '').replace(/\D/g, '').indexOf(qd) >= 0)
      || (r.戶別 || []).concat(r.屬意 || []).join(' ').toUpperCase().replace(/\s+/g, '').indexOf(qu) >= 0;   /* 【交接206】屬意另欄，篩選照舊找得到 */
}
function drawCliTbl_(){
  var all = CLT || [], q = String($('meCliQ').value || '').trim();
  var rows = !q ? all : all.filter(function(r){ return cliHit_(r, q); });
  $('meCliN').textContent = all.length ? '（' + (q ? rows.length + '／' : '') + all.length + ' 位）' : '';
  if (!all.length){ $('meCliBox').innerHTML = '<div class="mini">' + ((ME && ME.isAdmin) ? '還沒有來客紀錄' : '尚無資料') + '</div>'; return; }   /* 【交接266】只改經理看到的字，業務那一頁照舊 */
  if (!rows.length){ $('meCliBox').innerHTML = '<div class="mini">沒有符合「' + esc(q) + '」的客戶（清空篩選即回全表）。</div>'; return; }
  /* 【長單 1812_93 第 1 條】演練客戶收進「演練資料（N 位）」一列、預設收合——跟拆款單／請款／行政請款同一個做法
     （mdFold_／mdSplitDraw_）。這裡是 <table>，<details> 不能塞在 <tbody> 裡 ⇒ 真客一張表、演練另一張表包在摺疊裡。
     一個人都沒少：伺服器照舊不濾人（令0929_1437「本植測驗資料要看得到」），點開就看得到；上面那個「（N 位）」仍是總人數。
     篩選中（有打字）時摺疊預設展開：不然打「林子晴」會看到一片空白，像是查不到人。 */
  var cliTbl_ = function(list){
    /* 【交接368續】多一欄「跟進狀態」：值是 api_clientTable 從《來客總表》狀態欄原字帶回來的（已訂購／已補訂金／已簽約／已用印／已完稅／已貸款對保／已交屋／已退戶／無望…，
       laike 交接344 的狀態連動會把成交又收款的人從「未跟進」升上去）。沒加一支 api、沒多讀一次表；空白印「—」。
       td 借用 .ag 這個 class＝只為了套既有「不換行」那條規則（前端_index.html:1039 已有 #meCli table.clt td.ag），不新增任何 CSS。 */
    return '<table class="clt"><thead><tr><th>姓名</th><th>電話</th><th>戶別</th><th>接待業務</th><th>跟進狀態</th></tr></thead><tbody>'
      + list.map(function(r){
          return '<tr><td>' + esc(r.姓名 || '—') + (r.無來訪 ? '<div class="mini">' + esc(r.無來訪) + '</div>' : '') + '</td><td class="ph">' + esc(cuPhone_(r.電話) || '—') + '</td><td>'
               + ((r.戶別 || []).length ? r.戶別.map(function(u){ return '<span class="u">' + esc(u) + '</span>'; }).join('、') : ((r.屬意 || []).length ? '<span class="mini">屬意 ' + esc(r.屬意.join('、')) + '</span>' : '—')) + '</td><td class="ag">' + esc(r.業務 || '—') + '</td><td class="ag">' + esc(r.跟進狀態 || '—') + '</td></tr>';  /* 【交接206】戶別只放訂購戶別；沒訂購才淡字「屬意 X」；沒來訪在姓名下標無來客紀錄 */
        }).join('') + '</tbody></table>';
  };
  var real = [], dr = [];
  rows.forEach(function(r){ (r && r.drill ? dr : real).push(r); });
  /* 【長單180 第 1 件】同 drawMyUnits_：整塊重畫改走 uiHTML_，攤開的演練摺疊不被收回去 */
  uiHTML_('meCliBox', (real.length ? cliTbl_(real) : '')
    + (dr.length ? mdFold_(cliTbl_(dr), dr.length, '位', !!q, 'cli-drill') : ''));
  mdTidy_();
}
/* ══ 【長單_20261117_0755_112 第 7 項】「我的」三個搜尋框併成一個 ══════════════════
 * 改前三個入口：
 *   ① 常用卡「客戶」列 → 切到客戶頁，那裡一個框（#cuQ）打姓名／電話／戶別，走 api_clientSearch
 *   ② 單據卡的框（#mgDocQ，只有看得到單據卡的帳號有）→ 走 api_allOrders，濾待放行／已放行
 *   ③ 客戶總表卡的框（#meCliQ）→ 純本機篩選已載入的 CLT（姓名／業務／電話／戶別／屬意）
 * 改後：頁面上方一個 #mfQ，按一次同時查這三路，結果分「客戶」「單據」兩段。
 *   ・客戶段＝ api_clientSearch 的結果（①）＋ 客戶總表本機命中（③）兩塊都列，各自標明來源，
 *     所以①③原本查得到的都還查得到；點一筆走的是原本那個 data-cu 委派（同一頁同一支）。
 *   ・單據段＝②原本那支的同一條路與同一種列（data-md 委派也照用）；沒有單據權限的帳號
 *     （看不到單據卡）就只出客戶段並寫明這個帳號查不到單據——不是靜靜少一段。
 *   ・原本那三個框由 meFindFold_() 收起來（元素留著、事件照掛，舊碼與回歸的既有判準不會報錯）。
 * 一個查詢 API 都沒改、一個欄位都沒寫入。 */
function meFindFold_(){
  /* 三個舊入口收起來（不是刪掉）：元素還在，JS 照舊可以讀寫它們的 value */
  try { var f1 = $('mgDocForm'); if (f1) f1.style.display = 'none'; } catch(e) {}
  try { var f2 = $('meCliForm'); if (f2) f2.style.display = 'none'; } catch(e) {}
  try { var r = document.querySelector('#meRows [data-v="cust"]'); if (r) r.style.display = 'none'; } catch(e) {}
}
function mfCliHit_(q){
  var all = CLT || [];
  if (!q || !all.length) return [];
  return all.filter(function(r){ return cliHit_(r, q); }).slice(0, 30);
}
var MF_ = { q: '', cu: null, cuErr: '', doc: null, docErr: '' };
/* 368乙2 搜尋不列內部資料（演練／測試／壓測／隔離） */
function mfInner_(r){ return !!(r && (r.drill || /^(演練|測試|壓測|隔離)/.test(String(r.姓名 || r.buyer || '').trim()))); }
function mfVis_(a){ return (a || []).filter(function(r){ return !mfInner_(r); }); }
function mfCanDoc_(){ var c = $('mgDocs'); return !!(c && ME && ME.isAdmin); }
function mfDraw_(){
  var box = $('mfBox'); if (!box) return;
  var q = MF_.q, h = '';
  /* ── 客戶段 ── */
  h += '<h3 class="mgsub">客戶</h3>';
  if (MF_.cuErr) h += '<div class="msg err">' + esc('客戶查詢失敗：' + MF_.cuErr + '（已輸入的字還在，可再按一次）') + '</div>';
  else if (MF_.cu === null) h += '<div class="mini">查詢中…</div>';
  else {
    var rows = mfVis_((MF_.cu && MF_.cu.rows) || []);
    if (rows.length){
      h += '<div class="mini">「' + esc(q) + '」符合 ' + rows.length + ' 人' + ((MF_.cu && MF_.cu.more) ? '（只列最近 20 人，請打完整一點）' : '') + '</div>';
      h += rows.map(function(r){
        var sub = r.lim ? ('由 ' + (r.業務 || '其他業務') + ' 接待' + (r.最近 ? '・' + r.最近 : ''))
                        : [cuPhone_(r.電話), (r.戶別 || []).join('／') || ((r.屬意 || []).length ? '屬意 ' + r.屬意.join('／') : ''), r.業務, r.無來訪].filter(Boolean).join('・');
        return '<div class="lrow go" data-cu="' + r.id + '"><span class="nm">' + esc(r.姓名) + '</span><span class="sub">' + esc(sub) + '</span></div>';
      }).join('');
    } else {
      /* ── 【長單_20261117_1210_116 第 6 項】客戶段查不到、單據段卻有 ──────────────────
       * 改前實況（總經理 12:00 M01 正式 @497；本單 13:5X 在正式站實測坐實）：打「A3-8F」⇒
       *   api_clientSearch('A3-8F') 回 `{ok:true, rows:[], more:false}`（4.5 秒，沒有 why），客戶段印
       *   「客戶查詢找不到『A3-8F』」；同一頁的單據段卻有 許文彥・B20261101-01・已放行。
       *   框的說明寫「可以打戶別」，於是看起來像「這一戶沒有客戶」——實際是《來客資料》那張表沒有以戶別
       *   索引到人（客戶查詢比對的是姓名／電話／屬意戶別，已下單的戶別不在它的索引裡）。
       * 修法：客戶段 0 筆而單據段有命中時，不寫「找不到」，改寫出單據上的那位訂購人，並給一顆
       *   「改查 <姓名>」把姓名丟回同一個搜尋框（走原本那支 api_clientSearch，一個 API 都沒改）。
       *   單據段還在查（MF_.doc === null）時也不寫死「找不到」，先說還在查。 */
      var dn = MF_.doc;
      if (dn === null && mfCanDoc_()) h += '<div class="mini">客戶查詢（來客資料）沒有「' + esc(q) + '」這一位；單據段還在查，如果這是戶別、而且那一戶有單，會列在下面「單據」段。</div>';
      else if (dn && dn.length){
        var who = [], seen = {};
        dn.forEach(function(o){ var b = String(o.buyer || '').trim(); if (b && !seen[b]){ seen[b] = 1; who.push({ n: b, d: o.docNo, u: o.unit || '', s: (o.state === '有效' ? '已放行' : o.state) }); } });
        h += '<div class="mini">客戶查詢（來客資料）沒有「' + esc(q) + '」這一位——它比對的是姓名／電話／屬意戶別。'
           + (who.length ? '下面「單據」段有這一戶的單，單上的訂購人是：' : '') + '</div>';
        h += who.slice(0, 5).map(function(x){
          return '<div class="lrow"><span class="nm">' + esc(x.n) + '</span><span class="sub">' + esc([x.u, x.d, x.s].filter(Boolean).join('・'))
               + '</span><span class="end"><button class="btn sec" type="button" data-mfre="' + escAttr(x.n) + '" style="padding:4px 10px">改查 ' + esc(x.n) + '</button></span></div>';
        }).join('');
      }
      else h += '<div class="mini">' + esc((MF_.cu && MF_.cu.why) || ('客戶查詢找不到「' + q + '」。')) + '</div>';
    }
    /* 客戶總表（本機那一張）的命中另列一塊：原本 #meCliQ 查得到的，這裡一樣查得到 */
    var ch = mfVis_(mfCliHit_(q));
    if (ch.length){
      h += '<div class="mini" style="margin-top:6px">客戶總表裡另有 ' + ch.length + ' 筆符合（這張表含還沒下單的來客）：</div>';
      h += '<table class="clt"><thead><tr><th>姓名</th><th>電話</th><th>戶別</th><th>接待業務</th></tr></thead><tbody>'
        + ch.map(function(r){
            return '<tr><td>' + esc(r.姓名 || '—') + '</td><td class="ph">' + esc(cuPhone_(r.電話) || '—') + '</td><td>'
                 + ((r.戶別 || []).length ? esc(r.戶別.join('、')) : ((r.屬意 || []).length ? '<span class="mini">屬意 ' + esc(r.屬意.join('、')) + '</span>' : '—'))
                 + '</td><td class="ag">' + esc(r.業務 || '—') + '</td></tr>';
          }).join('') + '</tbody></table>';
    }
  }
  /* ── 單據段 ── */
  h += '<h3 class="mgsub" style="margin-top:10px">單據</h3>';
  if (!mfCanDoc_()) h += '<div class="mini">這個帳號沒有單據查詢（只有專案經理查得到待放行／已放行的單）。</div>';
  else if (MF_.docErr) h += '<div class="msg err">' + esc('單據載入失敗：' + MF_.docErr) + '</div>';
  else if (MF_.doc === null) h += '<div class="mini">查詢中…</div>';
  else if (!mfVis_(MF_.doc).length) h += '<div class="mini">找不到「' + esc(q) + '」（只查待放行與已放行單）。</div>';
  else h += mfVis_(MF_.doc).map(mdRow_).join('');
  box.innerHTML = h;
  try { mdTidy_(); } catch(e) {}
}
function meFind_(){
  var q = String($('mfQ').value || '').trim();
  if (q.replace(/\D/g, '').length < 3 && q.length < 2){
    $('mfBox').innerHTML = '<div class="msg warn">請輸入姓名 2 個字以上、電話 3 碼以上或戶別（例 A3-8F）。</div>'; return;
  }
  MF_ = { q: q, cu: null, cuErr: '', doc: null, docErr: '' };
  $('mfM').textContent = '「' + q + '」';
  mfDraw_();
  /* 客戶：與客戶頁同一支 API、同一個參數 */
  call('api_clientSearch', [TOKEN, q], function(d){ MF_.cu = d || {}; CU = MF_.cu; mfDraw_(); },
    function(m){ MF_.cuErr = String(m); mfDraw_(); });
  /* 單據：與單據卡同一支 API、同一道濾（待放行／有效，最多 30 筆） */
  if (!mfCanDoc_()){ mfDraw_(); return; }
  var pick = function(rows){
    var qu = q.toUpperCase();
    return (rows || []).filter(function(o){
      if (o.state !== '待放行' && o.state !== '有效') return false;
      return String(o.unit || '').toUpperCase().indexOf(qu) >= 0 || String(o.buyer || '').toUpperCase().indexOf(qu) >= 0;
    }).slice(0, 30);
  };
  if (MGR_ALL){ MF_.doc = pick(MGR_ALL); mfDraw_(); return; }
  sCall_('api_allOrders', [TOKEN], function(rows){ MGR_ALL = rows || []; MF_.doc = pick(MGR_ALL); mfDraw_(); },
    function(m){ MF_.docErr = String(m); mfDraw_(); });
}
$('mfForm').onsubmit = function(e){ if (e) e.preventDefault(); meFind_(); return false; };
/* 【長單_20261117_1210_116 第 6 項】「改查 <姓名>」：把單據上的訂購人姓名丟回同一個框再查一次
   （走原本那支 api_clientSearch，沒有新 API、沒有寫入）。 */
$('mfBox').addEventListener('click', function(e){
  var b = e.target.closest ? e.target.closest('[data-mfre]') : null; if (!b) return;
  var nm = b.getAttribute('data-mfre') || ''; if (!nm) return;
  $('mfQ').value = nm; meFind_();
}, false);
/* 點客戶段的一筆 ⇒ 切到客戶頁看那一位（data-cu 原本的委派掛在 #cuList，這一段是 #mfBox 自己的）。
   單據段的 data-md 不必另掛：#vMe 早就有一個 [data-md] 的委派（openMgrDoc_），#mfBox 在 #vMe 裡面。 */
$('mfBox').onclick = function(e){
  var b = e.target.closest('[data-cu]'); if (!b || !CU) return;
  var r = (CU.rows || [])[Number(b.getAttribute('data-cu'))]; if (!r) return;
  view('cust');
  try { $('cuQ').value = MF_.q; } catch(err) {}
  try { $('cuMsg').innerHTML = '<div class="mini">從「我的」頁搜尋「' + esc(MF_.q) + '」進來</div>'; } catch(err) {}
  $('cuList').style.display = 'none';
  drawCustOne_(r);
};
$('meCliQ').oninput = drawCliTbl_;
$('meUnitsQ').oninput = function(){ MYU_PG_ = 0; drawMyUnits_(); };   /* 【長單_20261117_2312_141 第一件】我的客戶搜尋框：純本機篩選已載入的 MYU，不打伺服器（同客戶總表那一個）；【142】打字就回第一頁 */
$('meCliForm').onsubmit = function(e){ if (e) e.preventDefault(); drawCliTbl_(); return false; };
/* 【令#0928_1402】頁首登出：按下就回登入頁。 */
$('hdLogout').onclick = function(){ logout(); };

/* 全案客戶（只 M01，唯讀）：一人一列＝姓名＋接待業務・來訪日，點列看細項。不回電話、不回洽詢長文。 */
var CLI = null, CLI_ROW = -1;
function loadClients(){
  CLI_ROW = -1;
  call('api_allClients', [TOKEN], function(d){ CLI = d.rows || []; drawClients_(); },
    function(m){ $('clBox').innerHTML = '<div class="msg err">'+esc('載入失敗：' + m)+'</div>'; });
}
function drawClients_(){
  $('clCount').textContent = (CLI && CLI.length) ? '（' + CLI.length + ' 位）' : '';
  if (!CLI || !CLI.length){ $('clBox').innerHTML = '<div class="mini">尚無正式來客。</div>'; return; }
  if (CLI_ROW >= 0 && CLI[CLI_ROW]){
    var r = CLI[CLI_ROW];
    $('clBox').innerHTML = '<button class="back" data-back="1" type="button">‹ 回列表</button>' +
      ['姓名','接待業務','來訪','屬意戶別','聯絡狀況','下次跟進日'].map(function(k){
        return r[k] ? '<div class="kv"><b>'+k+'</b><span>'+esc(r[k])+'</span></div>' : ''; }).join('');
    return;
  }
  $('clBox').innerHTML = CLI.map(function(r, i){
    return '<div class="lrow go" data-row="'+i+'"><span class="nm">'+esc(r.姓名)+'</span><span class="sub">'+esc([r.接待業務, r.來訪].filter(Boolean).join('・'))+'</span></div>';
  }).join('');
}
$('clBox').onclick = function(e){
  var t = e.target.closest('[data-row],[data-back]'); if (!t) return;
  CLI_ROW = t.dataset.row != null ? Number(t.dataset.row) : -1; drawClients_(); window.scrollTo(0, 0);
};
/* 保留戶（只 M01）：資料隨 api_myHub 一起來。 */
function drawHold_(){
  var L = (HUB && HUB['\u4fdd\u7559\u6236']) || [];
  /* 【長單_20261115_1250_41 甲2】原本沒接 fail：抓不到（含 call 的 90 秒逾時）就永遠停在「載入中…」。 */
  if (!HUB){ call('api_myHub', [TOKEN], function(h){ HUB = h; drawHold_(); }, function(m){ cardFail_('holdBox', '公司保留戶', m, 'hold'); }); $('holdBox').innerHTML = '載入中…'; return; }
  $('holdBox').innerHTML = L.length ? L.map(function(u){
    return '<div class="lrow"><span class="nm">'+esc(u.code)+'</span><span class="sub">'+esc([u.floor, u.area !== '' ? u.area + ' 坪' : ''].filter(Boolean).join('・'))+'</span><span class="end"><span class="pill">公司戶</span></span></div>';
  }).join('') : '<div class="mini">目前沒有公司戶。</div>';
}

/* 【令#0928_V01唯讀】檢視帳（V01）：分頁只留銷控板＋登出；填單區與送出列欄位全停用（換帳號登入時只解開本函式鎖的欄位） */
function isViewer_(){ return !!(ME && ME.isViewer); }
function viewerLock_(on){
  ['form','shift','mine'].forEach(function(k){
    var b = document.querySelector('#nav button[data-v="' + k + '"]');
    if (b) b.style.display = on ? 'none' : '';
  });
  [$('vForm'), $('bar')].forEach(function(el){
    if (!el) return;
    Array.prototype.forEach.call(el.querySelectorAll('input,select,textarea,button'), function(x){
      if (on){ if (!x.disabled){ x.dataset.v01lock = '1'; x.disabled = true; } }
      else if (x.dataset.v01lock){ x.disabled = false; delete x.dataset.v01lock; }
    });
  });
}

/* 【M1 舊草稿蓋回】進填單（loadUnits(true)）到草稿還原（restoreDraft()）跑完之間，填單區與送出列欄位全停用並顯示「載入中」，
   免得使用者先打的字被稍後還原的舊草稿蓋掉。成功、失敗都會解開；只解開本函式鎖的欄位（data-ldlock），
   唯讀帳號 viewerLock_ 的鎖（data-v01lock）不碰；載入中途換成唯讀帳號時，鎖改記成 v01lock 交給 viewerLock_ 管。 */
var FORM_BUSY_N_ = 0;
function formBusy_(on){
  FORM_BUSY_N_ = on ? FORM_BUSY_N_ + 1 : Math.max(0, FORM_BUSY_N_ - 1);
  if (!on && FORM_BUSY_N_ > 0) return;   // 還有別次載入沒跑完（例如快速換帳號），等最後一次再解
  var note = $('formLoading');
  if (on && !note && $('fMsg')){
    note = document.createElement('div'); note.id = 'formLoading'; note.className = 'msg warn';
    note.textContent = '載入中…（戶別／車位清單與未送出草稿還原完成前，暫停填寫）';
    $('fMsg').parentNode.insertBefore(note, $('fMsg'));
  }
  if (note) note.style.display = on ? '' : 'none';
  [$('vForm'), $('bar')].forEach(function(el){
    if (!el) return;
    Array.prototype.forEach.call(el.querySelectorAll('input,select,textarea,button'), function(x){
      if (on){ if (!x.disabled){ x.dataset.ldlock = '1'; x.disabled = true; } }
      else if (x.dataset.ldlock){
        delete x.dataset.ldlock;
        if (isViewer_()) x.dataset.v01lock = '1';
        else if (!x.dataset.v01lock) x.disabled = false;
      }
    });
  });
  if (!on){ try { planRender_(); } catch(e) {} }   // 「帶入」鈕可不可按由試算結果決定，解鎖後重算一次
}

/* ── 導覽 ── */
$('nav').onclick = function(e){
  var b = e.target.closest('button'); if (!b) return;
  var v = b.dataset.v;
  if (v === 'logout'){ gyConfirm_('確定登出？', function(ok){ if (ok) logout(); }, { t: '登出', ok: '登出' }); return; }   /* 【單153 第 2 項】原生 confirm → 頁內視窗 */
  view(v);
};
/* 【交接243 Jeffrey 11/06 22:20「很多小地方沒有回上一頁」】子頁返回：記「從哪一頁進來」，返回鈕回那一頁、字也寫那一頁。
   底欄切頁（銷控／填單／重點／班表／我的）＝重新開始，來處清掉；子頁（待放行、客戶、改單、單據、合約）才記。
   返回時不重記（免得 A→B→返回A 之後 A 的來處變成 B）。從合約這一戶出去的，返回＝回合約這一戶並重讀（ct243Return_）。 */
var NAV_CUR_ = '', NAV_FROM_ = {}, NAV_BACKING_ = false;
var NAV_NAME_ = { me:'我的', admin:'待放行', cust:'客戶', mgrdoc:'改單', paper:'單據', contract:'合約', board:'銷控', form:'填單', pitch:'重點', shift:'班表' };
function navNote_(v){
  if (roleTabs_().bar.indexOf(v) >= 0) NAV_FROM_ = {};
  else if (!NAV_BACKING_ && NAV_CUR_ && v !== NAV_CUR_) NAV_FROM_[v] = NAV_CUR_;
  NAV_CUR_ = v;
}
function navFrom_(v, dflt){ return NAV_FROM_[v] || dflt || 'me'; }
function navBackTxt_(v, dflt){
  var f = navFrom_(v, dflt);
  if (f === 'contract' && typeof CT241_ !== 'undefined' && CT241_.one && $('ctOne') && v !== 'contract') return '‹ 回合約 ' + CT241_.one.unit;
  return '‹ 回' + (NAV_NAME_[f] || '上一頁');
}
function navBack_(v, dflt){
  var f = navFrom_(v, dflt);
  NAV_BACKING_ = true;
  try { if (f === 'contract' && typeof ct243Return_ === 'function' && v !== 'contract') ct243Return_(); else view(f); }
  finally { NAV_BACKING_ = false; }
  window.scrollTo(0, 0);
}
function navLabels_(v){
  var box = $('v' + v.charAt(0).toUpperCase() + v.slice(1)); if (!box) return;
  Array.prototype.forEach.call(box.querySelectorAll('[data-navback]'), function(b){ b.textContent = navBackTxt_(b.dataset.navback); });
}
document.addEventListener('click', function(e){ var b = e.target.closest && e.target.closest('[data-navback]'); if (b) navBack_(b.dataset.navback); });
function view(v){
  if (!ME) return;
  var AL = allowedViews_(), FB = isViewer_() ? 'board' : 'pitch';
  if (AL.indexOf(v) < 0) v = AL.indexOf(FB) >= 0 ? FB : AL[0];   /* 【令#0928_1827】不在白名單＝落到重點 */
  navNote_(v);   /* 【交接243】子頁記「從哪一頁進來」，返回鈕回那一頁 */   /* 令#0928_V01唯讀＋五帳白名單；【1026】白名單看權限表 */
  ['form','shift','mine','admin','board','life','market','more','me','clients','hold','pitch','cust','mgrdoc','paper','contract'].forEach(function(k){   /* 【交接241】contract＝合約頁 */
    $('v'+k.charAt(0).toUpperCase()+k.slice(1)).style.display = (k===v)?'':'none';
  });
  /* 銷控板要寬：填單頁的 760px 容不下 87 格＋平面圖，切到板才放寬，其餘頁不動。 */
  document.body.classList.toggle('boardwide', v==='board');
  document.body.classList.toggle('pitchwide', v==='pitch');   /* 【令#0928_1522】本週頁一欄拉滿 */
  document.body.classList.toggle('ppmode', v==='paper');   /* 【令#1001_續單據】列印只印單據紙：只在單據頁生效 */
  var inMe = roleTabs_().extra.indexOf(v) >= 0;
  Array.prototype.forEach.call($('tabbar').children, function(b){
    b.className = (b.dataset.v===v || (inMe && b.dataset.v==='me')) ? 'on' : ''; });
  $('bar').style.display = (v==='form')?'flex':'none';
  /* ══ 【長單_20261117_0750_111 第 5 件】換底下分頁時捲動位置不歸零 ══════════════════
   * 實況：在填單頁捲到最底，點「重點」「班表」「我的」，新分頁一打開就在中間或底部。
   * 真因：各分頁是同一頁的 display 切換（上面那一圈），**共用同一個 window 捲軸**，
   *   而 view() 從來沒有重設捲動位置 ⇒ 切過去就留在上一頁捲到的高度。
   *   （各頁內部的動作例如客戶頁帶入、送出後回頂端，本來就各自有 window.scrollTo(0,0)；缺的是「換分頁」這一層。）
   * 修法：換分頁一律回到頂端，放在各頁 loader 之前
   *   ⇒ loader 或其回呼裡自己 scrollIntoView 的（客戶頁帶入 cBuyer、經理控台定位某一列）照原樣在這之後生效，不被壓掉。 */
  try { window.scrollTo(0, 0); } catch(e) {}
  if (v==='form'){ if (!UNITS || !UNITS.length) loadUnits(); drawDraftBox_(null); }   /* 【令#0928_2001】C：斷線回來切到填單就重抓清單 */
  if (v==='shift') loadShift();
  if (v==='mine'){ loadTodo(); loadMine(); loadReminders(); loadSealTodos('sealBox', false); }   // D3；《2100》三之A
  if (v==='admin') loadAdmin();
  if (v==='board'){   /* 【令#0928_2149】進頁一律「全部」；BD 已在就瞬間回板（不重抓），沒有才走快路＋背景全量 */
    BD_HF = ''; try { Array.prototype.forEach.call($('bdHF').children, function(x){ x.className = x.dataset.h==='' ? 'on' : ''; }); } catch(e){}
    if (BD){ BD_T0 = performance.now(); renderHouse(); BD_FIRST_MS = Math.round(performance.now() - BD_T0) || 1;
             try { window.__bdFirstMs = BD_FIRST_MS; } catch(e){}
             /* 【長單_20261117_1851_133 第一件第 5 項】首屏毫秒是工程師資訊 ⇒ 只寫 console.log，不寫進頂列 */
             try { console.log('[銷控首屏] 已預載 ' + BD_FIRST_MS + ' ms'); } catch(e){} }
    loadBoard();
  }
  if (v==='life' || v==='market') loadSurvey(v);
  if (v==='me') loadMe();
  if (v==='pitch') loadPitch();
  if (v==='clients') loadClients();
  if (v==='hold') drawHold_();
  if (v==='cust') openCust_();
  if (v==='contract' && typeof ct241Open_ === 'function') ct241Open_();   /* 【交接241】 */
  navLabels_(v);   /* 【交接243】這一頁固定的返回鈕寫上「‹ 回＜來處＞」 */
  loadWarLine();          /* 切頁就重抓：放行／退戶之後四個數字要當場跟著動 */
}

/* ── 班表（站3 內檢視，資料只讀）【令#0928_1223 第 6 項】───────────────
 * 膠囊「我的／今日／全表」；每列＝姓名＋班次。不照搬試算表整張（窄螢幕會把表頭擠成一字一行）。
 * 全表只給 M01；V01 不顯示班表（後端也擋）。 */
var SHIFT_LAST = 0, SHIFT_D = null;
/* 【令#0928_1450】一頁一張表（今天起 14 天〔令#0928_1630〕、全員）：今天欄底色、自己那列加粗；不再分我的／今日／全表。 */
var SHIFT_YM = '';
function loadShift(force, ym){
  if (!TOKEN) return;
  var now = Date.now();
  if (ym !== undefined) { SHIFT_YM = ym; force = true; }
  if (!force && SHIFT_D && now-SHIFT_LAST < 20000){ drawShift_(); return; }
  SHIFT_LAST = now;
  $('shiftMsg').innerHTML='';
  call('api_shift', [TOKEN, SHIFT_YM], function(d){
    if (!d || !d.ok){ SHIFT_D = null; $('shiftBox').innerHTML=''; say('shiftMsg','err', (d && d.why) || '班表目前無法載入，請稍後再試。'); return; }
    SHIFT_D = d;
    /* 【令#0928_1805】標題＝班表 2026年9月，左右切月（只切有資料的月） */
    var ms = d.月份 || [], k = ms.indexOf(d.月), ymTxt = function(s){ return s ? Number(s.slice(0,4)) + '年' + Number(s.slice(5,7)) + '月' : ''; };
    SHIFT_YM = d.月 || '';
    /* 【令#0928_1910】標題只寫年月；左右只留 ‹ ›，不預告上下個月是幾月 */
    $('shiftDate').innerHTML = (k > 0 ? '<button type="button" class="mnav" data-ym="'+ms[k-1]+'" aria-label="上個月">‹</button>' : '')
      + '<span class="ym">' + esc(ymTxt(d.月)) + '</span>'
      + (k >= 0 && k < ms.length - 1 ? '<button type="button" class="mnav" data-ym="'+ms[k+1]+'" aria-label="下個月">›</button>' : '');
    drawShift_();
  }, function(m){ say('shiftMsg','err','班表載入失敗：' + m); });
}
/* 【令#0928_1910】農曆：各農曆月初一的國曆日期（2025/12～2028/1，由 ICU 中國曆法產出、並核對 2026 春節 2/17、端午 6/19、中秋 9/25、重陽 10/18）。
   手機瀏覽器對 Intl 中國曆的支援不一，故不即時算、查表：找最後一個 ≤ 該日的初一，相差天數 +1＝農曆日。 */
var LUNAR_M1_ = [["2025-12-20", "冬月"], ["2026-01-19", "臘月"], ["2026-02-17", "正月"], ["2026-03-19", "二月"], ["2026-04-17", "三月"], ["2026-05-17", "四月"], ["2026-06-15", "五月"], ["2026-07-14", "六月"], ["2026-08-13", "七月"], ["2026-09-11", "八月"], ["2026-10-10", "九月"], ["2026-11-09", "十月"], ["2026-12-09", "冬月"], ["2027-01-08", "臘月"], ["2027-02-07", "正月"], ["2027-03-08", "二月"], ["2027-04-07", "三月"], ["2027-05-06", "四月"], ["2027-06-05", "五月"], ["2027-07-04", "六月"], ["2027-08-02", "七月"], ["2027-09-01", "八月"], ["2027-09-30", "九月"], ["2027-10-29", "十月"], ["2027-11-28", "冬月"], ["2027-12-28", "臘月"], ["2028-01-26", "正月"]];
function lunarOf_(ds){
  var i, base = null, mo = '';
  for (i = LUNAR_M1_.length - 1; i >= 0; i--){ if (LUNAR_M1_[i][0] <= ds){ base = LUNAR_M1_[i][0]; mo = LUNAR_M1_[i][1]; break; } }
  if (!base) return null;
  var a = base.split('-'), b = ds.split('-');
  var n = Math.round((new Date(+b[0], +b[1]-1, +b[2], 12) - new Date(+a[0], +a[1]-1, +a[2], 12)) / 86400000) + 1;
  var D1 = ['','一','二','三','四','五','六','七','八','九','十'];
  var t = n <= 10 ? '初' + D1[n] : (n < 20 ? '十' + D1[n-10] : (n === 20 ? '二十' : (n < 30 ? '廿' + D1[n-20] : '三十')));
  return { d: n, t: t, m: mo };
}
/* 【令#1010_1515】班表配色簡化：拿掉「每人固定一色」，誰的班看左邊姓名欄；「班」「休」兩種樣式都在 前端_index.html 的 CSS。
   【交接374】假日名一律用後端給的（不自己寫第二份清單）。【交接379】只有禁休／違規那兩種格子帶 inline 顏色（函式內的 禁休格）。 */
function drawShift_(){
  var d = SHIFT_D; if (!d || !d.表) return;
  var T = d.表, today = d.日期, ym = d.月 || (today || '').slice(0, 7);
  /* 【令#0928_1805】整月月曆：週一到週日七欄、一週一段往下接；每段＝日期列＋一人一列。
     七欄＋姓名欄在 390 寬也放得下，三種寬度同一套、不左右滑。今天整欄黃底、自己那列加粗、節日標＊並在表下註記。 */
  var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7));
  if (!y || !m){ $('shiftBox').innerHTML = '<div class="mini">沒有班表資料。</div>'; return; }
  var by = {}; T.days.forEach(function(x, i){ by[x.date] = i; });
  var pad = function(n){ return (n < 10 ? '0' : '') + n; };
  var first = new Date(y, m - 1, 1, 12), last = new Date(y, m, 0, 12);
  var cur = new Date(first); cur.setDate(first.getDate() - ((first.getDay() + 6) % 7));
  var end = new Date(last); end.setDate(last.getDate() + (6 - ((last.getDay() + 6) % 7)));
  /* 【交接81 1023】月曆改 CSS grid（div 格）：七欄＋姓名欄、不左右滑（令#0928_1805 不變）。
     原 <table> 在 360＋放大字時格寬只剩約 30px，假日名／農曆擠出格外、整頁橫向溢出；
     假日名改寫在該週日期列下面一條（同週多個用「・」隔開），日號照舊橘字。點格改班／休（.ed＋data-*）照舊。 */
  var hol = [], bad = [], W = ['一','二','三','四','五','六','日'];
  /* 【交接379 Jeffrey 11/29 23:08「我剛看班表也是沒有國定假日禁休啊」】禁休格灰底「國定」、來源被手改成休的紅底「違規」，都不可點。
     寫在函式裡（治具是整支切出來跑的，外層新函式它切不到）；樣式只 inline 在這兩種格子，不動全域 CSS、無 !important。 */
  var 禁休格 = function(c, s, mc){
    var v = /休/.test(s);
    return '<div class="nolv'+mc+(c.today?' today':'')+'" style="background:'+(v?'#fdecec':'#eceff1')+';color:'+(v?'#d1242f':'#6b737b')
      + ';font-size:12px'+(v?';font-weight:700':'')+'" title="'+esc(c.nl || c.hn)+'・國定假日不可排休">'+(v?'違規':'國定')+'</div>';
  };
  var h = '<div class="sgcal"><div class="wd c0"></div>' + W.map(function(w){ return '<div class="wd">'+w+'</div>'; }).join('');
  var weeks = [];
  while (cur <= end){
    var wk = [];
    for (var k = 0; k < 7; k++){
      var ds = cur.getFullYear() + '-' + pad(cur.getMonth() + 1) + '-' + pad(cur.getDate());
      var inM = cur.getMonth() === m - 1, idx = by[ds], x = (idx !== undefined) ? T.days[idx] : null;
      var hn = inM ? ((x && x.holiday) || '') : '';
      /* 【交接379】禁休用後端 noLeave、違規用後端 違規；舊快取沒這兩欄就退回 holiday／自己算（見 交接379/報告.md） */
      var nl = inM ? (x ? (x.noLeave !== undefined ? x.noLeave : (x.holiday || '')) : '') : '';
      var vio = !!(nl && x && (x.違規 !== undefined ? x.違規 : T.rows.some(function(r){ return /休/.test(r.shifts[idx] || ''); })));
      if (vio) bad.push((cur.getMonth() + 1) + '/' + cur.getDate());
      if (hn) hol.push((cur.getMonth() + 1) + '/' + cur.getDate() + ' ' + hn);
      wk.push({ ds: ds, d: cur.getDate(), m: cur.getMonth() + 1, inM: inM, idx: idx, hol: !!hn, hn: hn, nl: nl, today: inM && ds === today });
      cur.setDate(cur.getDate() + 1);
    }
    weeks.push(wk);
  }
  for (var wi = 0; wi < weeks.length; wi++){
    var wk = weeks[wi];
    h += '<div class="dh c0 wk1"></div>' + wk.map(function(c){
      var lu = c.inM ? lunarOf_(c.ds) : null;
      return '<div class="dh wk1'+(c.today?' today':'')+(c.inM?'':' out')+'"'+(lu?' title="農曆'+esc(lu.m+lu.t)+'"':'')+'>'+(c.inM ? '<b class="dn'+(c.hol?' hd':'')+'">'+c.d+'</b>'
        + (lu ? '<span class="lu'+(lu.d===1||lu.d===15?' lk':'')+'">'+esc(lu.t)+'</span>' : '')
        + (lu && lu.d === 16 ? '<span class="bai">拜</span>' : '') : '')+'</div>'; }).join('');   /* 【令#0929_0758】農曆十六＝拜 */
    var hw = wk.filter(function(c){ return c.hn; });
    if (hw.length) h += '<div class="hb">' + hw.map(function(c){ return '<span><b>'+c.m+'/'+c.d+'</b> '+esc(c.hn)+(c.nl?'・國定・不可排休':'')+'</span>'; }).join('<i>・</i>') + '</div>';   /* 【1019】假日名（交接81 起寫在日期列下）；【交接379】禁休日那一條寫明「國定・不可排休」 */
    T.rows.forEach(function(r){
      var me = r.name === d.姓名;   /* 【令#1010_1515】只留「我」那一列整列淺色底 */
      var canEdit = d.可改 && (me || d.主管);   /* 【令 2026-10-11 20:5X】業務改自己的班、經理改任何人（今天起；後端 api_shiftSet 再擋一次） */
      var mc = me ? ' me' : '';
      h += '<div class="pn'+mc+'">'+esc(r.name)+'</div>' + wk.map(function(c){
        if (!c.inM) return '<div class="out'+mc+(c.today?' today':'')+'"></div>';
        var s = (c.idx !== undefined) ? (r.shifts[c.idx] || '') : '';
        if (c.nl || c.hol) return 禁休格(c, s, mc);   /* 【交接379】禁休格不可點 */
        var ed = (canEdit && c.idx !== undefined && c.ds >= today) ? ' ed" data-sds="'+c.ds+'" data-snm="'+esc(r.name)+'" data-scur="'+(/休/.test(s)?'休':'班') : '';
        if (s === '—' || s === '') return '<div class="nil'+mc+(c.today?' today':'')+ed+'">－</div>';   /* 沒排班＝淡「－」 */
        if (/休/.test(s)) return '<div class="off'+mc+(c.today?' today':'')+ed+'"><span class="sb so">'+esc(s)+'</span></div>';   /* 休＝紅字＋框 */
        return '<div class="on'+mc+(c.today?' today':'')+ed+'">'+(/班/.test(s) ? '' : esc(s))+'</div>'; }).join('');   /* 上班日空白（1019 15:04） */
    });
  }
  h += '</div>';
  $('shiftBox').innerHTML = (bad.length ? '<div class="shnote" style="color:#d1242f;font-weight:700;margin:0 0 8px">'+esc(bad.join('、'))+' 有人在國定日排休，違反國定禁休</div>' : '')
    + h + (hol.length ? '<div class="shnote">灰底「國定」＝國定假日，不可排休</div>' : '')
    + (d.可改 ? '<div class="shnote">點' + (d.主管 ? '任一格' : '自己那一列的格子') + '可改班／休（今天起；國定不排休、每天至少 2 人在班、經理與代理人不同休）。</div>' : '');
}
/* 【令 2026-10-11 20:5X】點格子切換 班／休 → api_shiftSet（站3_班表調整_1011.js） */
$('shiftBox').addEventListener('click', function(e){
  var td = e.target.closest ? e.target.closest('#shiftBox .ed') : null; if (!td) return;   /* 交接81：格子改 div */
  var ds = td.dataset.sds, nm = td.dataset.snm, to = td.dataset.scur === '休' ? '班' : '休';
  var md = Number(ds.slice(5,7)) + '/' + Number(ds.slice(8,10));
  /* 【單153 第 2 項】原生 confirm → 頁內視窗（改班寫進班表，照舊要二次確認） */
  gyConfirm_(nm + ' ' + md + ' 改成「' + to + '」？', function(ok){
    if (!ok) return;
    say('shiftMsg', 'warn', '改班中…');
    call('api_shiftSet', [TOKEN, ds, nm, to], function(r){
      say('shiftMsg', 'ok', r && r.未變 ? '本來就是「' + to + '」。' : ('已改：' + nm + ' ' + md + ' →「' + to + '」'));
      loadShift(true, SHIFT_YM);
    }, function(m){ say('shiftMsg', 'err', String(m).replace(/^Error:\s*/, '')); });
  }, { t: '改班／休', ok: '確定改' });
});
window.addEventListener('resize', function(){ if ($('vShift') && $('vShift').style.display !== 'none') drawShift_(); });
$('shiftDate').addEventListener('click', function(e){ var b = e.target.closest ? e.target.closest('.mnav') : null; if (b) loadShift(true, b.dataset.ym); });

/* ── 講案（【令#0928_1450】開口稿）：講點照活路表《08_講案本週》原字；競品卡 ≤8；生活圈沒已核就一行。 */
var PT = null, PT_ERR = '';
/* 【交接78 Jeffrey 1022_2004–2007】重點頁重排：本週更新（一條）→ 區位 → 交通 → 生活機能 → 楠梓行情 → 周邊建案 → 上週版（收合）。
 *   「帶看說明」拆掉（新台17 併進交通、援中國小併進區位）；「話術提醒」拿掉；只寫給客人看的事實、數字與資料日期。
 *   市場只放中性的區域數字（成交、庫存、來人）；周邊建案只放基本資料與實登區間。新台17、國1匝道、新店、房貸、來人成交各只出現一次。
 *   09 表的列照「項目」分到各卡（ptKind_）；街談卡不再上頁。 */
var PT_LOC_ = [   /* 區位：講義 V102〈貳、環境篇〉；園區列 09 表有就用 09 表的字 */
  { 名稱: '南科楠梓園區', 標: '開車約 5 公里', 說明: '台積電高雄廠所在；P2 營運時程以台積電公告為準' },
  { 名稱: '樂活公園', 標: '前排', 說明: '正對樂活公園；後方是高雄大學 82.5 公頃開放校園' },
  { 名稱: '援中國小', 標: '約 320 公尺', 說明: '走路約 5 分鐘；國中學區國昌國中，開車約 4 分鐘（以教育局當學年公告為準）' }
];
/* 【交接345】標與說明拆開：標不再寫會過期的「10 月底」；現況優先用《07_環境機能》類別＝交通那一列（有就用），讀不到才用 說明。 */
var PT_ROAD_ = { 名稱: '新台17線', 標: '施工中', 路線: '橋頭典昌路→左營南門圓環，約 7.3 公里。北段 2022/6 已通。',
                 說明: '南段施工中，全線通車時程以市府公告為準；市府估全線通後橋頭到左營約少 15 分鐘。' };
var PT_NOW_ = [   /* 現在就能用：講義 V102 */
  { 名稱: '捷運紅線', 標: '開車約 7 分', 說明: '楠梓科技園區站（R19）' },
  { 名稱: '高鐵左營站', 標: '開車約 15 分', 說明: '高鐵、台鐵、捷運紅線同站' },
  { 名稱: '國道一號', 標: '', 說明: '經德民路、土庫一路上楠梓交流道' }
];
var PT_LATER_ = [   /* 興建中／規劃中 */
  { 名稱: '國1楠梓園區匝道', 標: '2028 年底', 說明: '2026/3/28 動土，行政院預計 2028 年 12 月完工', key: /^國1楠梓園區匝道/ },
  { 名稱: '捷運紫線', 標: '規劃中', 說明: '尚未核定', key: /^捷運紫線/ }
];
var PT_POOL_ = { 名稱: '楠仔坑運動中心', 說明: '50 米室內溫水池，2026 年 7 月開幕' };
/* 【交接346b 第 5 項】原本寫死的 PT_NEWSHOP_（社群巡查 2026-10-13 五列）整段拿掉：
   近兩個月新開改讀《07_環境機能》週查投進來的店家列（ptNewOpen_），一筆都沒有就寫「近兩個月無新開」。 */
/* 楠梓行情：公會過戶週報「區週彙總」楠梓區（06_市調資料/分析資料庫/公會過戶_區週彙總.csv，週報日期歸月；10 月到 10/17）。 */
var PT_TREND_ = [ ['8 月', 5, 40, 1881], ['9 月', 4, 29, 2111], ['10 月', 4, 30, 2233] ];   /* [月, 週數, 成屋成交, 月底成屋庫存]；1026 補公會 10/25（10 月 2+15+12+1） */
var PT_TREND_AT_ = '公會 10/25';   /* 【交接346a】這兩個常數＝活路表《13_重點頁數字》沒值或值壞掉時的退路，日期就是它自己的資料日 */
/* 同行來人表楠梓大樓合計（不含透天）：0914–20＝活路表 01（0929 校正）；其餘＝09 表圈溫列。 */
var PT_VISIT_ = [ ['9/21–9/27', 89, 4], ['9/28–10/5', 99, 9], ['10/6–10/11', 110, 5], ['10/12–10/18', 66, 7] ];   /* 1026：10/12–18＝活路表 01（楠梓大樓 18 案） */
var PT_VISIT_AT_ = '2026-10-26';   /* 表的最後一週＝這一版的「上週」；【交接346a】退路用，去重改比 數.來人.日 */
var PT_DONE_ = [   /* 成屋：案名｜位置與基本資料（＋公會實登區間，查得到才寫） */
  { 案名: '鳳凰萃', 對照: '大學二十六街' },
  { 案名: '月理河', 對照: '德中路×援中路、後勁溪水岸（得邑，172戶）' },
  { 案名: '遠見禾悅', 對照: '大學南路、純三房' },
  { 案名: '琢萃', 對照: '臨大學路' },
  { 案名: '日大璞境', 對照: '大學東路3號・約112戶' }   /* 【令#0929_0739】公會 0927 線上總戶數 112 */
];
var PT_PRE_ = [   /* 預售（需等完工） */
  { 案名: '遠雄一靚', 對照: '約2029交屋' },
  { 案名: '高大之森2', 對照: '預計2028下半年完工' },
  { 案名: '敘青田', 對照: '' }
];
var PT_SOON_ = [   /* 即將進場：公會 10/17 週報新列（高大圈；其餘 4 案圈層待 Jeffrey 裁，不上頁） */
  { 案名: '立揚ONE PRO', 對照: '大學五十二街・111戶・預計115/12公開' },
  { 案名: '四季Show', 對照: '德中路／大學十八街・98戶・預計115/12公開' }
];
/* 09 表列（項目）→ 哪張卡。loc 區位／road 交通（固定字，09 列不重複出）／loan 貸款／mkt 行情（圈溫已有）／shop 生活機能／news 本週更新 */
function ptKind_(k){
  k = String(k || '');
  if (/園區/.test(k)) return 'loc';
  if (/台17|國1|匝道|捷運/.test(k)) return 'road';
  if (/房貸|貸款|青安/.test(k)) return 'loan';
  if (/過戶|來人|成交/.test(k)) return 'mkt';
  if (/新店|診所|開幕|新開|店家/.test(k)) return 'shop';
  return 'news';
}
var PT_AT = 0;   /* 【令#1001_1751】上次抓到活路表的時刻 */
function loadPitch(force){
  if (PT && !force){
    drawPitch_();
    /* 【令#1001_1751】週版在伺服器算：畫面開著跨過週一 08:00、或資料超過 10 分鐘，背景重抓（不轉圈、失敗就留舊的） */
    var T0 = PT.talk || {};
    if (Date.now() - PT_AT > 600000 || (T0.換版ms && Date.now() >= T0.換版ms))
      sCall_('api_pitch', [TOKEN], function(d){ PT = d; PT_AT = Date.now(); drawPitch_(); });
    return;
  }
  PT = null; PT_ERR = ''; drawPitch_();   /* 開口與路網先畫，不等活路表 */
  call('api_pitch', [TOKEN], function(d){ PT = d; PT_AT = Date.now(); drawPitch_(); },
    function(m){ PT_ERR = '市場與生活資訊載入失敗，請稍後再試：' + m; drawPitch_(); });
}
/* 【交接341】本週重點：3–5 條，一條一句，只有事實、數字、資料日期。
   來源全是這一頁手上已經有的資料，沒有新增 api：① 09 表本週「圈溫」列（公會成交、來人這一類）
   ② 近 3 個月成屋成交表最新一個月（成交＋月底庫存＋資料日期）③ 近 4 週來人表最新一週（來人＋成交）。
   Jeffrey 定對業務的市場資訊要保守 ⇒ 街談（讓價／優惠／比價）、貸款、新聞一律不進重點；
   含降價、讓利、議價、熱銷、僅剩這類字的那一列整條不收。長句只取第一段（到「；」為止）＝一條一句。 */
/* 【交接342】句首的「上週／本週」只有在那一句自己帶的日期區間真的落在那一週時才留；對不上就拿掉那兩個字，
   讓日期區間自己說話（例：本週是 11/23–11/29，資料寫（11/09–11/15）⇒ 不是上週 ⇒ 不寫「上週」）。
   mon＝本週週一 yyyy-MM-dd（api_pitch 已經回的 talk.週一，不另打伺服器）。句子裡沒有日期區間的不動。 */
function ptWkFix_(t, mon){
  var s = String(t || ''), m = s.match(/^(上週|上周|本週|本周|這週|這周)/);
  var d = m && s.match(/(\d{1,2})\/(\d{1,2})\s*[–—~-]\s*\d{1,2}\/\d{1,2}/);
  if (!m || !d || !/^\d{4}-\d{2}-\d{2}$/.test(String(mon))) return s;
  var w = new Date(String(mon) + 'T00:00:00');
  w.setDate(w.getDate() + (m[1].charAt(0) === '上' ? -7 : 0));
  return ((w.getMonth() + 1) + '/' + w.getDate() === Number(d[1]) + '/' + Number(d[2])) ? s : s.slice(m[1].length);
}
/* 【交接345】同一個指標只留一個：09 表本週已經有來人那一句（var v 那行），就不再補寫死表最後一週（它比 09 表舊好幾週）。
   擋字清單抽成 PT_BLOCK_ 一份，本週重點與完整資料各卡共用，不再各寫一份。 */
/* 【交接346a】行情兩張表改讀活路表《13_重點頁數字》（laike num13DropTick_ 寫）：
   值的列用 ; 分隔、欄用 | 分隔（行情月表＝月|週數|成交|月底庫存；來人週表＝週區間|來人|成交）。
   依單上 08:23 補令第 4 點（Grok_to_GM_20261127_zf.md 第 2 題）：全有或全無——任一段欄數不對或數字欄
   不是整數，整組退回寫死值並照印寫死值自己的舊資料日期，不准表不完整卻顯示新日期。 */
function ptNum_(N, k, n, 退){
  var o = (N || {})[k], a = o && o.值 ? String(o.值).split(';').map(function(s){ return s.split('|'); }) : [];
  var ok = a.length > 0 && a.every(function(r){
    return r.length === n && r.slice(1).every(function(c){ return /^\d+$/.test(String(c).trim()); });
  });
  return ok && o.日 ? { 列: a, 日: o.日 } : 退;   /* 【zg 第 5 點】日期空白也當壞值，不讓新數字配舊日期 */
}
/* 【交接346c】頁尾那一行日期一律跟表走，不寫死：公會週＝d.公會（《10_市調週摘》分頁名末四碼）、
   來人區間＝13 表來人週表第一列的「起」到最後一列的「迄」（例 10/19–11/15）、新店巡查＝07 表來源欄
   「週查」最新一週（ptWkAt_，與生活機能卡同一個值）。哪一段的資料沒帶日期，那一段整段不印，不拿寫死日期補
   （原本這一行寫死 公會1025／來人 9/21–10/18／新店巡查 10/13）。 */
function ptFootTxt_(d, 數, CP, T){
  var cut = function(a, i){ return String((((a || [])[i]) || [])[0] || '').split(/\s*[–—～〜~-]\s*/).filter(Boolean); };   /* 區間的連接號：全形／半形都認 */
  var V = (數 && 數.來人 && 數.來人.列) || [], s = cut(V, 0), e = cut(V, V.length - 1), 巡 = ptWkAt_(d.life || []);
  var a = [d.公會 ? '公會' + d.公會 : '', (s.length && e.length) ? '來人 ' + s[0] + '–' + e[e.length - 1] : '',
           巡 ? '新店巡查 ' + 巡 : '', (CP || []).length ? '競品：活路表10_ 公會週 ' + (d.競品週 || '') : '',
           T ? '本週版 ' + T.起 + '（' + T.換版 + ' 換版）' + (T.來源 === '預設' ? '・09 表未建' : '') + (T.認不出週一 ? '・09 表有 ' + T.認不出週一 + ' 列週一認不出' : '') : ''
          ].filter(Boolean);
  return a.length ? '資料：' + a.join('；') : '';
}
/* 【交接358／368續八】兩個口徑擇一：圈溫句「11月累計18戶」與行情月表「11月至11/22…25 戶」同一欄只差月份歸屬，第一層只留有資料日期的後者，前者累計那一截剪掉（週數字留著，完整原句仍在第二層）。詳 交接368/報告.md 續八第 3 項。 */
function ptCutMon_(t, m){
  var s = String(t || ''), mo = String((m || [])[0] || '').match(/^\s*(\d{1,2})\s*月/);
  if (!mo || !/成屋|成交/.test(s)) return s;
  return s.replace(new RegExp('[，,、；;]?\\s*' + mo[1] + '月累計\\s*[\\d,]+\\s*戶'), '').replace(/[，,、；;]\s*$/, '');
}
function ptTop_(heat, mon, 數){
  var 擋 = PT_BLOCK_, m = 數.行情.列[數.行情.列.length - 1];
  var a = (heat || []).filter(function(x){ return !x.miss && !擋.test(String(x.t || '')); })
                      .map(function(x){ return ptCutMon_(ptWkFix_(String(x.t || '').split('；')[0], mon), m); }).filter(Boolean);
  if (m) a.push('楠梓' + String(m[0]).replace(/\s/g, '') + '成屋成交 ' + m[2] + ' 戶、月底庫存 ' + Number(m[3]).toLocaleString('en-US') + ' 戶（' + 數.行情.日 + '）');
  var v = a.some(function(t){ return /來人/.test(t); }) ? null : 數.來人.列[數.來人.列.length - 1];
  if (v) a.push(v[0] + ' 同行大樓來人 ' + v[1] + ' 組、成交 ' + v[2] + ' 戶（同行來人表）');
  return a.slice(0, 5);
}
function ptRow_(nm, tag, cls, txt){
  var note = String(nm).match(/（[^）]*）$/);
  if (note){ nm = String(nm).slice(0, -note[0].length); txt = note[0] + (txt ? '・' + txt : ''); }
  return '<div class="pl"><b>'+esc(nm)+'</b>' + (tag ? '<em class="'+(cls||'')+'">'+esc(tag)+'</em>' : '') + '<span>'+esc(txt||'')+'</span></div>';
}
/* ── 【交接345 Jeffrey 11/27 07:50「重點裡面的資料…都沒有消化收斂，閱讀排版也是」】─────────
 * 六張原卡消化成四張（位置與生活／政策與貸款／市場數字／周邊建案），每一塊都是
 * 區塊標題 → 關鍵數字 → 收合明細；每個數字標資料日期與週期；重複與衍生的只留一個；
 * 缺資料寫「未取得」，不補值、不推估；降價／讓價／議價／優惠／比價類一條都不呈現（資料留在活路表，只是不上頁）。
 * 下面 grp／rows／join／fold 本來是 drawPitch_ 裡的區域函式，抽出來給各卡共用（不另寫一份）。 */
var PT_BLOCK_ = /降價|讓價|讓利|優惠|折扣|議價|談價|比價|低總價|破盤|熱銷|僅剩|搶購|下修|[！!]/;
function ptGrp_(h, body){ return body ? '<div class="lg"><div class="lgh">' + esc(h) + '</div>' + body + '</div>' : ''; }
function ptRows_(a){ return a.map(function(x){ return ptRow_(x.名稱, x.標, x.cls || '', x.說明); }).join(''); }
function ptJoin_(a){ return a.filter(function(t){ return t; }).join('・'); }
function ptFold_(h, body){ return body ? '<details><summary>' + esc(h) + '</summary>' + body + '</details>' : ''; }
function ptTab_(h, body){
  return '<table class="pttab"><tr>' + h.map(function(t){ return '<th>' + esc(t) + '</th>'; }).join('') + '</tr>'
    + body.map(function(r){ return '<tr>' + r.map(function(t){ return '<td>' + esc(t) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
}
/* 【交接346b 第 6 項】生活卡也套 PT_BLOCK_：上頁的說明文字犯字（驚嘆號、開幕特價、熱銷…）就不顯示那一段，
   列仍在（和競品卡 ptCompHtml_ 的 plain 同一把尺，不另寫一份清單）。 */
function ptSafe_(t){ return PT_BLOCK_.test(String(t || '')) ? '' : String(t || ''); }
/* 07 表「重點」裡的官方日期：2026-11-11／2026/11/11／115/11（民國＋1911）都收，取第一個；沒有回 null。
   只認帶年份的寫法——裸的「11/04」不算（週查提示詞第 9 條要官方日期，投遞腳本也擋）。 */
function ptDate_(t){
  var s = String(t || ''), m = s.match(/(20\d{2})\s*[-/年]\s*(\d{1,2})(?:\s*[-/月]\s*(\d{1,2}))?/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3] || 1));
  m = s.match(/(1\d{2})\s*[-/年]\s*(\d{1,2})(?:\s*[-/月]\s*(\d{1,2}))?/);
  return m ? new Date(Number(m[1]) + 1911, Number(m[2]) - 1, Number(m[3] || 1)) : null;
}
/* 【交接346b 第 7 項】07 表同一個地方有兩列（興建中｜援中派出所暨社區中心＝115/11、116/3；
   公家機關｜援中派出所＝2026-11-11 啟用）⇒ 興建中那一列不再照原樣上頁，改用寫了啟用日期的那一列。
   判法照 Grok zcb 收窄：只認類別＝公家機關或交通、重點沒有「預計／規劃／將」、日期取得出來且不晚於今天；名稱空白回 null。 */
function ptOpened_(life, x, now){
  if (!String(x.名稱 || '').trim()) return null;
  var a = (life || []).filter(function(o){
    var t = String(o.重點 || ''), d = ptDate_(t);
    return (o.類別 === '公家機關' || o.類別 === '交通') && /啟用|開幕|營運/.test(t) && !/預計|規劃|將/.test(t)
      && d && d <= now && String(o.名稱 || '').trim()
      && (String(x.名稱).indexOf(o.名稱) === 0 || String(o.名稱).indexOf(String(x.名稱)) === 0);
  });
  return a.length ? { 名稱: a[0].名稱, 標: '已啟用', cls: 'done', 說明: ptSafe_(a[0].重點) } : null;
}
/* 【交接346b 第 5 項】近兩個月新開改讀《07_環境機能》：類別＝店家（api_pitch 只收已核）、來源開頭是「週查」，
   開幕日取距離欄的「M/D 開幕／試營運」，跨年往前推一年；距今 60 天內才列，日期新到舊。寫死清單已拿掉。 */
function ptOpenDay_(t, now){
  var m = String(t || '').match(/(\d{1,2})\/(\d{1,2})\s*(開幕|試營運|開業|啟用)/);
  if (!m) return null;
  var d = new Date(now.getFullYear(), Number(m[1]) - 1, Number(m[2]));
  if (d - now > 7 * 86400000) d.setFullYear(d.getFullYear() - 1);
  return d;
}
function ptNewOpen_(life, now){
  var out = [];
  (life || []).forEach(function(x){
    if (x.類別 !== '店家' || String(x.來源 || '').indexOf('週查') !== 0) return;
    var d = ptOpenDay_(x.距離, now);
    if (!d || (now - d) / 86400000 > 60 || d - now > 7 * 86400000) return;
    out.push({ 名稱: x.名稱, 標: (d.getMonth() + 1) + '/' + d.getDate(), cls: 'done',
               說明: ptSafe_(String(x.距離 || '').split('・')[0]), ms: d.getTime() });
  });
  return out.sort(function(p, q){ return q.ms - p.ms; });
}
/* 來源欄「週查 YYYYMMDD」的最新一週（卡片標題印它，看得出投遞停了幾週）；一列都沒有回空字串。 */
function ptWk_(s){ return String(s || '').match(/^週查\s*(\d{4})[-/]?(\d{2})[-/]?(\d{2})/); }
function ptWkAt_(life){
  var b = '';
  (life || []).filter(function(x){ return x.類別 === '店家'; }).forEach(function(x){ var m = ptWk_(x.來源); if (m && m[1] + m[2] + m[3] > b) b = m[1] + m[2] + m[3]; });   /* 【行政部 11/27 14:24】只算店家列：交通列（新台17線）每週查一次，會把店家卡與頁尾的「新店巡查」帶成今天 */
  return b ? Number(b.slice(4, 6)) + '/' + Number(b.slice(6, 8)) : '';
}
/* 【交接346b 第 10 項】07 列印兩個日期：重點裡的官方／報導日與來源欄的週查日（例「報導 11/4・週查 11/27」），
   沒有新報導時週查日每週刷新、報導日留在原地，看得出到底有沒有變動。 */
function ptWhen_(x){
  var d = ptDate_(x.重點), w = ptWk_(x.來源), a = [];
  if (d) a.push('報導 ' + (d.getMonth() + 1) + '/' + d.getDate());
  if (w) a.push('週查 ' + Number(w[2]) + '/' + Number(w[3]));
  return a.length ? '（' + a.join('・') + '）' : '';
}
/* 《07_環境機能》距離欄（例「步行約 4 分」「約 70 公尺」「直線約 1,620 公尺」）換算成步行分鐘，只拿來分層、不顯示換算值；
   認不出回 -1（當成最近的一層，像 7-11 那幾列只有地址沒有距離）。公尺→分鐘用每分 80 公尺。 */
function ptMins_(t){
  var s = String(t || ''), m = s.match(/步行約\s*(\d+)/);
  if (m) return Number(m[1]);
  m = s.match(/([\d,]+)\s*公尺/);
  return m ? Math.ceil(Number(m[1].replace(/,/g, '')) / 80) : -1;
}
/* 同一個項目名（例 09 表兩列都叫「青安3.0」）併成一列，句子用「；」接，畫面不再出現兩個一樣的標題。 */
function ptMergeK_(a){
  var o = [], m = {};
  (a || []).forEach(function(x){
    if (m[x.k]) { m[x.k].t += '；' + x.t; return; }
    m[x.k] = { k: x.k, t: x.t, miss: x.miss }; o.push(m[x.k]);
  });
  return o;
}
/* 交通：新台17線現況優先用 07 表「交通」那一列（寫死字只留路線與里程，不寫會過期的通車月份）；
   興建中只留交通類，學校、派出所這些交給生活那一塊（原本全擠在交通卡）。 */
function ptRoadHtml_(life){
  var road = life.filter(function(x){ return x.類別 === '交通' && /台17/.test(x.名稱); })[0];
  var later = PT_LATER_.slice();
  life.forEach(function(x){
    if (x.類別 === '興建中' && /匝道|捷運|道路|台17|國道|車站|公路/.test(x.名稱) && !PT_LATER_.some(function(p){ return p.key.test(x.名稱); }))
      later.push(ptOpened_(life, x, new Date()) || { 名稱: x.名稱, 標: '', 說明: ptSafe_(x.距離 || x.重點 || '') });
  });
  return ptGrp_('交通', ptRow_(PT_ROAD_.名稱, PT_ROAD_.標, 'now',
      PT_ROAD_.路線 + (road ? ptSafe_(road.重點) + ptWhen_(road) : PT_ROAD_.說明))
    + ptGrp_('現在就能用', ptRows_(PT_NOW_)) + ptGrp_('興建中／規劃中', ptRows_(later)));
}
/* 生活機能：店家照步行分鐘分兩層（5 分內第一層、6 分以上收合，各自由近到遠），名稱＋步行分鐘一行、地址與開幕日在下一行；
   近兩個月新開＋09 表本週新店列＋街談「商圈新店」同一塊；非交通的興建中（學校、派出所）放這裡。 */
function ptLifeHtml_(life, shopHtml, newHtml, msg){
  if (msg) return ptGrp_('步行 5 分內', msg);
  var near = [], far = [], build = [];
  life.forEach(function(x){
    if (x.類別 === '興建中' && !/匝道|捷運|道路|台17|國道|車站|公路/.test(x.名稱))
      return void build.push(ptOpened_(life, x, new Date()) || { 名稱: x.名稱, 標: '', 說明: ptSafe_(x.距離 || x.重點 || '') });
    if (x.類別 !== '店家') return;
    /* 距離欄的步行分鐘／公尺抽出來當標籤，就不要在說明裡再寫一次（原本「步行 1 分」後面還跟著「約 70 公尺」）；
       範圍寫法（3～5 分）照原樣留在標籤上，分層只取第一個數。沒寫距離的（7-11 那幾列）排在 5 分內那一層最後面。 */
    var n = ptMins_(x.距離), r = String(x.距離 || '').match(/步行約\s*([\d～~]+)\s*分/);
    var t = String(x.距離 || '').replace(/步行約\s*[\d～~]+\s*分[・]?/, '').replace(/(直線|步行)?約\s*[\d,]+\s*公尺[・]?/, '');
    (n <= 5 ? near : far).push({ 名稱: x.名稱, 標: r ? '步行 ' + r[1] + ' 分' : (n >= 0 ? '步行 ' + n + ' 分' : ''),
                                 說明: ptSafe_(ptJoin_([x.地址, t])), n: n < 0 ? 5.5 : n });
  });
  var byN = function(p, q){ return p.n - q.n; }, 新 = ptNewOpen_(life, new Date()), 週 = ptWkAt_(life);
  return ptGrp_('步行 5 分內', ptRows_(near.sort(byN)))
    + ptGrp_('步行 6 分以上（' + far.length + ' 家）', ptFold_('點開看 ' + far.length + ' 家', ptRows_(far.sort(byN))))
    + ptGrp_('近兩個月新開' + (週 ? '（週查 ' + 週 + '）' : ''),
        (新.length ? ptRows_(新) : '<div class="pl"><span>近兩個月無新開</span></div>') + shopHtml + newHtml)
    + ptGrp_('興建中', ptRows_(build))
    + ptGrp_('運動', ptRow_(PT_POOL_.名稱, '', '', PT_POOL_.說明));
}
/* 市場數字：兩張表去掉衍生欄（原「每週平均」＝成交÷週數，月欄已經寫了週數）；
   09 表圈溫的完整原句（含全高雄）收進第二層，第一層不跟「本週重點」重複。 */
function ptMktHtml_(heat, street, sentHtml, 數){
  var n0 = function(v){ return Number(v).toLocaleString('en-US'); };
  var keep = street.filter(function(x){ return /上週成交|即將進場/.test(x.k); });
  return ptGrp_('近 3 個月成屋成交（' + 數.行情.日 + '・月）',
      ptTab_(['月', '成交', '月底庫存'], 數.行情.列.map(function(r){ return [String(r[0]).replace(/\s/g, '') + '・' + r[1] + '週', r[2] + ' 戶', n0(r[3]) + ' 戶']; })))
    + ptGrp_('近 4 週來人（同行來人表・大樓・整理日 ' + 數.來人.日 + '）', ptTab_(['週', '來人', '成交'], 數.來人.列.map(function(r){ return [r[0], r[1] + ' 組', r[2] + ' 戶']; })))
    + ptGrp_('上週成交與即將進場', ptRows_(keep.map(function(x){ return { 名稱: x.k, 標: '', 說明: x.t }; })))
    + (heat.length ? ptFold_('本週原句（含全高雄數字）', sentHtml) : '');
}
/* 周邊建案：一案一列、各案同一個欄位順序（案名｜類別｜公會實登｜來人／成交），方便橫向比對；
   開價、實登筆數、位置說明點案名才看（價格後置）。狀態詞、同條件變化、議價、讓利、年趨勢、每層價差、判讀一律不上頁。 */
function ptCompHtml_(CP, wk){
  var ord = { 成屋: 0, 預售: 1, 即將: 2 };
  /* 同一類別裡照當週來人組數由多到少（來人是表上有的中性數字）；沒有來人數字的排後面。不按價格或降幅排。 */
  var vis = function(x){ var m = String(((x.M || {}).來人) || '').match(/^(\d+)\s*\/\s*\d+$/); return m ? -Number(m[1]) : 1; };
  var cell = function(t){ return '<td>' + esc(t || '未取得') + '</td>'; };
  var row = function(x){
    var M = x.M || {}, plain = (x.說明 && !PT_BLOCK_.test(x.說明) && !/^有送|^有廣告戶|^有車位/.test(x.說明)) ? x.說明 : '';
    /* 【令#20261025_1649】開價（591／樂居的賣方開價）只給 M01；業務與 V01 的第二層只有位置與實登筆數。
       公會實登是公會登錄的成交事實，原本 PT.競品 讀不到時的退路（rng()）業務就看得到，維持全帳號都有。 */
    var det = ptJoin_([plain, (M.開價 && ME && ME.id === 'M01') ? '開價 ' + M.開價 : '', M.筆數 ? '實登 ' + M.筆數 + ' 筆' : '']);
    return '<tr><td>' + (det ? '<details><summary>' + esc(x.案名) + '</summary>' + esc(det) + '</details>' : esc(x.案名)) + '</td>'
      + cell(x.類別) + cell(M.實登) + cell(/^\d+\s*\/\s*\d+$/.test(String(M.來人 || '').trim()) ? M.來人 : '') + '</tr>';
  };
  var a = CP.slice().sort(function(p, q){ return (ord[p.類別] == null ? 9 : ord[p.類別]) - (ord[q.類別] == null ? 9 : ord[q.類別]) || vis(p) - vis(q); });
  var head = '<tr><th>案名</th><th>類別</th><th>公會實登<br>萬/坪</th><th>來人／<br>成交</th></tr>', b = a.map(row);
  return '<div class="mini">公會週 ' + esc(wk || '') + '・' + a.length + ' 案・實登＝公會萬/坪，來人／成交＝活路表 01 當週；點案名看明細</div>'
    + '<table class="pttab">' + head + b.slice(0, 8).join('') + '</table>'
    + ptFold_('看全部 ' + a.length + ' 案', '<table class="pttab">' + head + b.slice(8).join('') + '</table>');
}
function drawPitch_(){
  var d = PT || {}, wait = !PT && !PT_ERR, byName = {};
  (d.cards||[]).forEach(function(c){ byName[c.案名] = c; });
  var rng = function(nm){ var c = byName[nm]; return (c && c.實登低 && c.實登高) ? '實登 ' + c.實登低 + '–' + c.實登高 + ' 萬/坪' : ''; };
  var T = d.talk && d.talk.本週 ? d.talk : null;   /* 【令#1001_1751】週版 */
  var talk = T ? T.本週.能聊.filter(function(x){ return !x.miss; }) : [];
  var of = function(kind){ return talk.filter(function(x){ return ptKind_(x.k) === kind; }); };
  var tk = function(x){ return x.k ? ptRow_(x.k, '', '', x.t).replace('<span>', x.miss ? '<span class="miss">' : '<span>')
                                  : '<div class="pl"><span class="tk'+(x.miss?' miss':'')+'">'+esc(x.t)+'</span></div>'; };
  var note = function(t){ return '<div class="mini">' + esc(t) + '</div>'; };
  var none = note(wait ? '載入中…' : (PT_ERR || (d.talk && d.talk.錯) || '目前無法取得本週資料，請稍後再試'));
  /* 【交接341】本週重點（第一層）：同一份資料挑中性數字，不另打伺服器 */
  /* 【交接346a】行情兩張表的值與資料日期：有活路表《13_重點頁數字》就用它，壞值或讀不到退回寫死值（ptNum_）。
     去重與本週重點那一句也改跟表上的資料日期走（單上 08:23 補令第 2、3 點）。 */
  var N = d.數字 || {}, 數 = { 行情: ptNum_(N, '行情月表', 4, { 列: PT_TREND_, 日: PT_TREND_AT_ }),
                               來人: ptNum_(N, '來人週表', 3, { 列: PT_VISIT_, 日: PT_VISIT_AT_ }) };
  var visitIn = !!(T && T.週一 === 數.來人.日);
  var heat = T ? T.本週.圈溫.filter(function(x){ return !(visitIn && /來人/.test(x.k)); }) : [];
  var tops = T ? ptTop_(heat, T.週一, 數) : [];
  $('ptTopM').textContent = T ? '（' + T.起 + '–' + T.迄 + '）' : '';
  $('ptTopBox').innerHTML = tops.length ? tops.map(function(t){ return '<div class="pl"><span class="tk">' + esc(t) + '</span></div>'; }).join('') : none;
  /* 【交接345】位置與生活（區位／交通／生活機能併一張卡，好處先講） */
  var loc = of('loc')[0], street = T ? (T.本週.街談 || []).filter(function(x){ return !x.miss; }) : [];
  $('ptLoc').innerHTML = ptGrp_('區位', (loc ? tk(loc) : ptRow_(PT_LOC_[0].名稱, PT_LOC_[0].標, '', PT_LOC_[0].說明)) + ptRows_(PT_LOC_.slice(1)));
  $('ptRoad').innerHTML = ptRoadHtml_(d.life || []);
  $('ptLife').innerHTML = ptLifeHtml_(d.life || [], of('shop').map(tk).join(''),
    street.filter(function(x){ return /商圈新店/.test(x.k); }).map(tk).join(''),
    wait ? note('載入中…') : (PT_ERR ? '<div class="msg err">' + esc(PT_ERR) + '</div>' : ''));
  /* 【交接345】政策與貸款：09 表 news／loan 列，同一個項目名併成一列（青安3.0 原本出現兩次） */
  $('ptUpdM').textContent = T ? '（' + T.起 + '–' + T.迄 + '）' : '';
  $('ptUpd').innerHTML = T ? (ptGrp_('產業與政策', ptMergeK_(of('news')).map(tk).join('')) + ptGrp_('貸款', ptMergeK_(of('loan')).map(tk).join('')) || none) : none;
  /* 【交接345】市場數字：兩張表去掉衍生欄（每週平均），圈溫原句收進第二層 */
  $('ptMktM').textContent = '（楠梓區）';
  $('ptMkt').innerHTML = T ? ptMktHtml_(heat, street, heat.map(function(x){ return tk({ k: '', t: x.t, miss: x.miss }); }).join(''), 數) : none;
  /* 【令#20261024_2015 B】周邊建案：有 d.競品（活路表 10_ 最新公會週）就用它；讀不到或空 ⇒ 退回寫死的 PT_DONE_／PT_PRE_。
     【交接345】全帳號同一份消化表；M01 原本那張 12 欄寬表與街談「這週比價重點」都不上頁（資料留在活路表，只是不呈現）。 */
  var CP = d.競品 || [];
  $('ptComp').innerHTML = CP.length ? ptCompHtml_(CP, d.競品週)
    : ptGrp_('成屋', PT_DONE_.map(function(x){ return ptRow_(x.案名, '成屋', 'done', ptJoin_([x.對照, rng(x.案名)])); }).join(''))
      + ptGrp_('預售（需等完工）', PT_PRE_.map(function(x){ return ptRow_(x.案名, '預售', '', ptJoin_([x.對照, rng(x.案名)])); }).join(''))
      + ptGrp_('即將進場（公會 10/17）', PT_SOON_.map(function(x){ return ptRow_(x.案名, '預售', '', x.對照); }).join(''));
  /* 上週版（收合）：只留行情一句與本週更新列（新店已在生活機能，不重複） */
  var O = T && T.上週;
  var oldKeep = O ? O.能聊.filter(function(x){ return ptKind_(x.k) === 'news'; }) : [];
  var oldOn = !!(O && (O.圈溫.length || oldKeep.length));
  $('ptOld').innerHTML = oldOn ? '<details class="ptold"><summary>上週版（' + esc(O.起 + '–' + O.迄) + '）</summary>'
      + (O.圈溫.length ? '<div class="lgh">楠梓行情</div>' + O.圈溫.map(function(x){ return '<p class="oldp">'+esc(x.t)+'</p>'; }).join('') : '')
      + (oldKeep.length ? '<div class="lgh">產業與政策</div>' + oldKeep.map(tk).join('') : '') + '</details>' : '';
  $('ptOld').style.display = oldOn ? '' : 'none';
  try { $('ptOldCard').style.display = oldOn ? '' : 'none'; } catch (eOC) {}
  $('ptFoot').textContent = ptFootTxt_(d, 數, CP, T);   /* 【交接346c】頁尾日期跟表走，見 ptFootTxt_ */
}

/* ── 生活圈／市調（【令#0928_1223 第 10 項】讀活路表，列＋子頁）─────────────
 * 分頁＝膠囊；列表一列一案（名稱＋兩個重點欄）；點列進子頁看各欄。後端已截短每格，不貼長文。 */
var SV = {};
function loadSurvey(kind, force){
  var box = kind==='life' ? 'lifeBox' : 'mktBox';
  if (SV[kind] && !force){ drawSurvey_(kind); return; }
  $(box).innerHTML = '載入中…';
  call('api_survey', [TOKEN, kind], function(d){ SV[kind] = { d:d, pg:0, row:-1 }; drawSurvey_(kind); },
    function(m){ $(box).innerHTML = '<div class="msg err">'+esc('市場與生活資訊載入失敗，請稍後再試：' + m)+'</div>'; });
}
function svTitle_(pg, r){
  var ni = pg.cols.indexOf('案名'); if (ni < 0) ni = 0;
  var rest = [];
  pg.cols.forEach(function(c, i){ if (i !== ni && r[i] && rest.length < 2) rest.push(r[i]); });
  return [r[ni] || '—', rest.join('・')];
}
function drawSurvey_(kind){
  var st = SV[kind], d = st.d, box = kind==='life' ? 'lifeBox' : 'mktBox';
  if (kind === 'market') $('mktZone').textContent = d.zoneOnly ? '（' + d.zones.join('＋') + '）' : '';
  if (!d.pages || !d.pages.length){
    /* 【令#0928_1417】生活圈空頁：建置中＋按鈕切市調；市調空頁照舊一句話。 */
    $(box).innerHTML = kind === 'life' ? '<div class="ptlife">目前沒有已核項目。</div>'   /* 令#0928_1450：未核不列，一行就好 */
      : '<div class="mini">目前還沒有市場調查資料。</div>';
    return;
  }
  if (!d.pages[st.pg]) st.pg = 0;
  var pg = d.pages[st.pg];
  var h = '<div class="caps">' + d.pages.map(function(p, i){
    return '<button data-pg="'+i+'" class="'+(i===st.pg?'on':'')+'">'+esc(p.name)+'</button>'; }).join('') + '</div>';
  if (st.row >= 0 && pg.rows[st.row]){
    var r = pg.rows[st.row];
    h += '<button class="back" data-back="1" type="button">‹ 回列表</button>';
    h += pg.cols.map(function(c, i){ return r[i] ? '<div class="kv"><b>'+esc(c||'—')+'</b><span>'+esc(r[i])+'</span></div>' : ''; }).join('');
  } else {
    h += '<div class="mini">' + pg.rows.length + ' 筆資料，點選可查看詳細內容</div>';
    h += pg.rows.map(function(r, i){
      var t = svTitle_(pg, r);
      return '<div class="lrow go" data-row="'+i+'"><span class="nm">'+esc(t[0])+'</span><span class="sub">'+esc(t[1])+'</span></div>';
    }).join('');
  }
  $(box).innerHTML = h;
}
['lifeBox','mktBox'].forEach(function(id){
  $(id).onclick = function(e){
    var kind = id==='lifeBox' ? 'life' : 'market', st = SV[kind]; if (!st) return;
    if (e.target.closest('[data-gomkt]')) { view('market'); return; }
    var t = e.target.closest('[data-pg],[data-row],[data-back]'); if (!t) return;
    if (t.dataset.pg != null){ st.pg = Number(t.dataset.pg); st.row = -1; }
    else if (t.dataset.row != null) st.row = Number(t.dataset.row);
    else st.row = -1;
    drawSurvey_(kind); window.scrollTo(0, 0);
  };
});

/* ── 戰情列（《指令單_1530》第 2 項）────────────────────────────────
 * 這裡**不組字、不算數**：整行字是 `GYTools.salesSnapshotLine()` 產的，
 * 站3 只負責把它畫出來，並把幾個數字做成可點的入口。
 * 為什麼連字串都不在前端組：今天已經因為「同一件事有好幾份算法」錯過三次；
 * 前端自己拼一次，就是第四份。
 * 失敗只讓這一行安靜消失，**不擋任何頁面**——戰情列壞掉不該讓人不能填單。 */
var WL_LAST = 0;
function loadWarLine(force){
  var el = $('warline'); if (!el || !TOKEN) return;
  var now = Date.now();
  if (!force && WL_LAST && now - WL_LAST < 20000) return;   /* 連點切頁不重複打 */
  WL_LAST = now;
  var gyWL_ = typeof gyDirect_ === 'function' ? gyDirect_('api_warLine') : function(){};
  var wlPaint = function(r){
    if (!r || !r.ok){ el.style.display='none'; return; }
    /* ⚠ 不能寫 `display=''`：那是**清掉行內樣式**，會退回 CSS 規則
       `#warline{...display:none}` ⇒ 戰情列永遠不出現。
       本機用站3 同一份 HTML／JS 渲染時抓到（畫面空、DOM 裡卻有字）。
       這個錯在正式站上長得跟「後端沒回」一模一樣，不會有任何錯誤訊息。 */
    el.style.display='block';
    el.innerHTML = warLineHtml(r.line, r.line2, r.snap); WL_R = r; wlUi_();   /* 【1045】尾端資料時間／過期灰 */
  };
  /* 【令#1005_0900】先畫上次的戰情列（force＝按了重新整理就不畫舊的） */
  var sw = force ? { hit: false, ok: function(r){ swrPut_('api_warLine', [TOKEN], r); wlPaint(r); }, fail: null } : swrWrap_('api_warLine', [TOKEN], wlPaint, null);
  wlLiveWrap_(sw);   /* 【1045】即時回來才算「更新成功」（先畫的本機舊值不算） */
  (typeof gyBootRun_ === 'function' ? gyBootRun_() : google.script.run).withSuccessHandler(function(r){try{sw.ok(r);}catch(e){gyWL_(true);throw e;}finally{gyWL_(!(r && r.ok));}}).withFailureHandler(function(){try{if (sw.hit) swrNote_(-1, true); else el.style.display='none';}finally{gyWL_(true);}})
    .api_warLine(TOKEN, !!force);
}
/* 【指令單_20261010_1045】戰情列自動更新：起因＝四帳同開，S03 那頁 05:4X 開著沒重新整理，戰情列停在「累計成交 1 戶」，
 * 別頁已是 5 戶，被當成系統鎖住。戰情列原本只在開頁／切頁／放行後讀。
 * ・每 60 秒重抓一次；分頁從背景切回前景（visibilitychange）立刻重抓（距上次 10 秒內不重打）。背景分頁不打。
 * ・只打 api_warLine(token, false)＝走開頁快取（站3_開頁快取_1010.js，寫入經 _log_ 即換版），不帶 fresh。
 *   不疊開頁並發：開頁那批還在等（SWR_PEND_>0）、上一支自動重抓還沒回來，就跳過這一輪；也不經 call()（不轉圈、不跳窗）。
 * ・失敗靜默退避：60→120→240→300 秒（封頂）再試，期間戰情列照舊顯示上次的數字。
 * ・尾端標「資料時間 hh:mm」＝最後一次即時讀取成功的時刻（還沒成功前＝本機舊值的產出時間）；
 *   超過 3 分鐘沒成功 ⇒ 整列變灰＋「資料可能過期，請重新整理」。
 * 字串仍只由後端產，這裡只加時間戳與過期提示，不改戰情列任何一個字。 */
var WL_AUTO_MS_ = 60000, WL_VIS_GAP_MS_ = 10000, WL_STALE_MS_ = 180000, WL_BACKOFF_MAX_MS_ = 300000, WL_INFLIGHT_MAX_MS_ = 90000;
/* 【長單_20261115_1310_44 第 2 條】這一輪過期有沒有自己補抓過（補一次就好，不要每秒重打）。 */
var WL_SELFTRY_ = 0;
var WL_R = null, WL_OK_AT = 0, WL_OK_TK = null, WL_TK = null, WL_TK_AT = Date.now(), WL_INFLIGHT = 0, WL_FAILS = 0, WL_NEXT = 0;
function wlHHMM_(d){ return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function wlOk_(now){ WL_OK_AT = now || Date.now(); WL_OK_TK = TOKEN; WL_FAILS = 0; WL_NEXT = 0; }
function wlFail_(now){
  now = now || Date.now(); WL_FAILS++;
  WL_NEXT = now + Math.min(WL_BACKOFF_MAX_MS_, WL_AUTO_MS_ * Math.pow(2, WL_FAILS - 1));
}
function wlLiveWrap_(sw){
  var ok0 = sw.ok;
  sw.ok = function(r){ if (r && r.ok && !r.舊值) wlOk_(); ok0 && ok0(r); wlUi_(); if (r && r.ok && r.舊值) wlRefresh_(); };   /* 【交接247】後端先回的舊值不算即時成功，立刻補新 */
}
/* 【交接247】後端先回舊值（過了 120 秒新鮮期、資料版本沒換）時：畫面已標「資料時間 hh:mm・更新中…」＋灰底，這裡立刻補打 api_warLineNow 取新值覆蓋。
   不經 call()（不轉圈、不算進開頁遮罩）；失敗照自動重抓的退避規則，3 分鐘沒成功照舊出「資料可能過期，請重新整理」。 */
/* 【交接379 瘦身】原本 wlRefresh_／wlAutoTick_ 各抄一份（見 交接379/報告.md） */
function wlFetchNow_(tk, el){
  google.script.run.withSuccessHandler(function(r){
    WL_INFLIGHT = 0; if (TOKEN !== tk) return;
    if (!(r && r.ok)){ wlFail_(); wlUi_(); return; }
    wlOk_(); swrPut_('api_warLine', [tk], r);
    el.style.display = 'block';   /* 見 loadWarLine：不能寫 display='' */
    el.innerHTML = warLineHtml(r.line, r.line2, r.snap); WL_R = r; wlUi_();
  }).withFailureHandler(function(){
    WL_INFLIGHT = 0; if (TOKEN !== tk) return;
    wlFail_(); wlUi_();
  }).api_warLineNow(tk);
}
function wlRefresh_(){
  var tk = TOKEN, el = $('warline'); if (!tk || !el) return;
  WL_INFLIGHT = Date.now();
  wlFetchNow_(tk, el);
}
/* 【交接179 Jeffrey 11/1 20:30 表頭兩行】資料時間放哪一行：手機寬（≤600px，同 CSS）且有「今日追蹤」那行 ⇒ 放那行右端；否則照舊第一行尾（桌機不變） */
function wlTsRow_(el){
  var trk = el.querySelector('.wlTrk'), mob = false;
  try { mob = !!(window.matchMedia && window.matchMedia('screen and (max-width:600px)').matches); } catch (e) {}
  /* 【交接187 Jeffrey 11/2 07:41】資料時間要獨立一行靠右：統計格線（.wsA）在就掛那一格線最後一列（CSS 跨兩欄靠右）；格線不在（後端字串認不出）才照 179 掛追蹤行 */
  var grid = el.querySelector('.wlrow.wsA .wsmain') ? el.querySelector('.wlrow.wsA') : null;
  if (mob && grid) return grid;
  return (mob && trk) ? trk : el.querySelector('.wlrow');
}
/* 尾端時間戳＋過期灰。重畫（innerHTML）後、每次即時成功、每輪計時器都叫；只動 .wlts／.wlsn 兩個自己加的節點。 */
function wlUi_(now){
  /* 【長單_20261117_0750_111 第 2 件】戰情列快照（WL_R.snap）每次更新，填單頁那一行可售也跟著重畫
     ——兩邊讀同一份快照才不會一頁兩個數字。放在最前面：下面那些 return 不該讓這一行漏掉。 */
  try { if (typeof OPTS !== 'undefined' && OPTS && OPTS.units) drawUnitHint_(OPTS); } catch(e) {}
  var el = $('warline'); if (!el || !el.querySelector) return;
  now = now || Date.now();
  var okAt = WL_OK_TK === TOKEN ? WL_OK_AT : 0;   /* 只認本帳號的成功 */
  var row = wlTsRow_(el);
  if (row){
    var t = '';
    if (WL_R && typeof WL_R.資料時間ms === 'number') t = wlHHMM_(new Date(WL_R.資料時間ms));   /* 【C15】優先標後端開算時刻（快取舊幾分鐘看得出來）；舊後端沒這欄才退回抓取成功時刻 */
    else if (okAt) t = wlHHMM_(new Date(okAt));
    else { var m = /(\d{1,2}):(\d{2})/.exec(String((WL_R && WL_R.snap && WL_R.snap['產出時間']) || '')); if (m) t = ('0' + m[1]).slice(-2) + ':' + m[2]; }
    var ts = el.querySelector('.wlts');
    if (!ts){ ts = document.createElement('span'); ts.className = 'wlts'; }
    if (ts.parentNode !== row) row.appendChild(ts);   /* 【交接179】換寬度（直橫切換）時搬到對的那一行 */
    ts.textContent = t ? '資料時間 ' + t : '';   /* 【1655_88】「・更新中…」不再黏在時間後面；更新中統一由 .wlswr 那顆小狀態表示（swrChip_） */
  }
  swrChip_();   /* 戰情列每次重畫都會把子節點清掉，小狀態要跟著補回來 */
  var stale = now - (okAt || WL_TK_AT) > WL_STALE_MS_;
  if (el.classList) el.classList.toggle('wlstale', stale || !!(WL_R && WL_R.舊值));   /* 【交接247】舊值也灰（沿用既有 .wlstale，不加 CSS） */
  /* 【長單_20261115_1310_44 第 2 條】原本直接紅字叫使用者「請重新整理」。Jeffrey：系統自己該做的事不要丟給人。
     改成：第一次判定過期 ⇒ 系統自己補抓一次（wlRefresh_），這段期間不顯示任何紅字；
     補抓成功 ⇒ wlOk_() 會把 stale 清掉，使用者從頭到尾不會看到這句；
     補抓失敗（WL_FAILS>0 才算真的拿不到）⇒ 才顯示一句白話＋一顆「重新整理」小鈕。
     只改顯示與「誰去按」，資料來源與退避節奏（wlFail_ 的 60→120→240→300 秒）一個字沒動。 */
  var sn = el.querySelector('.wlsn');
  if (stale && !WL_INFLIGHT && !WL_SELFTRY_){ WL_SELFTRY_ = 1; wlRefresh_(); }   /* 自己先補一次，不煩使用者 */
  if (!stale) WL_SELFTRY_ = 0;
  var 真拿不到 = stale && WL_FAILS > 0 && !WL_INFLIGHT;
  if (真拿不到 && !sn){
    sn = document.createElement('div'); sn.className = 'wlrow wlsn';
    sn.innerHTML = '<span>資料有點舊了，系統重抓沒成功。</span> <button class="btn mbtn gh" type="button" data-wlretry="1">重新整理</button>';
    el.appendChild(sn);
  }
  else if (!真拿不到 && sn && sn.parentNode) sn.parentNode.removeChild(sn);
}
/* 【長單_20261115_1310_44 第 2 條】戰情列「重新整理」小鈕：只重抓戰情列那一支，不整頁 reload。 */
document.addEventListener('click', function(e){
  var b = e.target && e.target.closest ? e.target.closest('[data-wlretry]') : null;
  if (!b) return;
  b.disabled = true; b.textContent = '重抓中…';
  WL_FAILS = 0; WL_NEXT = 0; WL_SELFTRY_ = 1;
  wlRefresh_();
});
function wlAutoTick_(vis, now){
  now = now || Date.now();
  if (TOKEN !== WL_TK){ WL_TK = TOKEN; WL_TK_AT = now; WL_FAILS = 0; WL_NEXT = 0; WL_INFLIGHT = 0; }   /* 登入／換帳號：過期從這刻起算 */
  wlUi_(now);
  var el = $('warline');
  if (!el || !TOKEN || !ME || document.hidden) return;
  if (WL_INFLIGHT && now - WL_INFLIGHT < WL_INFLIGHT_MAX_MS_) return;   /* 上一支還沒回來 */
  if (SWR_PEND_ > 0) return;                                             /* 開頁那批還在等：不疊並發 */
  if (vis){ if (WL_LAST && now - WL_LAST < WL_VIS_GAP_MS_) return; }
  else if (now < Math.max(WL_LAST + WL_AUTO_MS_, WL_NEXT)) return;
  WL_INFLIGHT = now; WL_LAST = now;
  wlFetchNow_(TOKEN, el);   /* 【交接247】自動重抓只收新值（不拿舊值）；【交接379】與 wlRefresh_ 共用同一支 */
}
setInterval(function(){ try { wlAutoTick_(false); } catch(e){} }, 15000);   /* 15 秒看一次條件，實際 60 秒才打一支 */
document.addEventListener('visibilitychange', function(){ if (!document.hidden){ try { wlAutoTick_(true); } catch(e){} } });
/* 把後端那一行字加上可點的入口。**只加連結，不改任何一個字**——
   改字就等於前端偷偷產生了第二種版本。找不到要掛的詞就原字照印。 */
var DRILL_W_ = '\u6f14\u7df4';   /* 【令#0928_1223 第 4／5 項】站3 畫面一律不印這個標籤；後端若帶來就剝掉 */
/* 【令#0928_1522】畫面上「今日要盯」一律改稱「今日追蹤」；字串仍由 GYTools.watchTodayLine() 產，LINE 日報原字不動。 */
function trackLabel_(t){ return String(t || '').replace(new RegExp('\u4eca\u65e5\u8981\u76ef', 'g'), '今日追蹤'); }
function stripDrill_(t){ return String(t || '').replace(new RegExp('\\s*\u203b' + DRILL_W_ + '[^\\s\u3000\uff5c|]*', 'g'), ''); }
/* 【交接173 Jeffrey 11/1 11:50】車位顯示只講賣出幾個、剩下幾個，畫面不出現「保留」兩字。
   資料表的狀態值（保留）與總數都不動，這裡只換顯示字。 */
function parkSoldLeft_(sold, left){ return '已賣 ' + String(sold).trim() + ' 個／剩 ' + String(left).trim() + ' 個'; }
/* ── 【長單_20261117_1722_131 第一件・順手一件】車位板剛開、全量還沒回來時不要叫人重整 ──────────
 * 實況：板子有兩路（`bdFast_`／`bdWarm_` 的 api_boardFast 快路先到，`bdFull_` 的 api_board 全量後到）。
 *   「可售車位數」只在全量那一份的 `母體.可售.車位`（銷控板.js:89 warBoardQuota_）⇒ 快路畫的那一幀 pQuota 是 null，
 *   舊文字當場寫「剩 —（板子母體沒帶可售車位數，請重整）」。重整沒有用（重整也是先畫快路），只是讓人白做一次。
 * 改法：把最後一次量到的真值記在 localStorage（分帳號；板子母體的可售數是全帳號同一份、純數字，不含客戶資料），
 *   全量還在路上就印那個數字並標「更新中」；沒有可用的舊值才印「剩 更新中…」。
 *   全量**已經回來**卻還是沒有這一欄（真的是母體缺欄）⇒ 照舊明講，但改成「請回報」而不是「請重整」。
 *   仍然不退回舊算式（單58：前端不自己拄「扣 2」的式子）。 */
function parkQuotaKey_(){ return 'gy_pk_quota_' + ((typeof ME !== 'undefined' && ME && ME.id) ? ME.id : ''); }
function parkQuotaPut_(n){ try { localStorage.setItem(parkQuotaKey_(), JSON.stringify({ t: Date.now(), n: n })); } catch(e) {} }
function parkQuotaGet_(){
  try { var o = JSON.parse(localStorage.getItem(parkQuotaKey_()) || 'null'); if (o && typeof o.n === 'number') return o; } catch(e) {}
  return null;
}
function parkQuotaPending_(sold){
  var pending = false;
  try { pending = !!BD_FULL_PENDING || BD_SRC !== '全量'; } catch(e) { pending = true; }
  if (!pending) return '已賣 ' + sold + ' 個／剩 —（板子母體沒帶可售車位數，請回報專案經理）';
  var c = parkQuotaGet_();
  if (!c) return '已賣 ' + sold + ' 個／剩 更新中…';
  var mins = Math.floor((Date.now() - c.t) / 60000);
  return '已賣 ' + sold + ' 個／剩 ' + c.n + ' 個（上次的數字，'
       + (mins < 1 ? '不到 1 分前' : (mins + ' 分前')) + '；完整資料更新中）';
}
var PARK_OFF_LABEL_ = '可售';   /* 【交接174 Jeffrey 11/1 12:35】車位全部 115 個、不再扣保留 3 格 ⇒《車位資料》狀態＝保留的那幾格，畫面一律當可售（資料不動） */
/* 【長單_20261115_1720_47 Jeffrey 11/15 17:00】無障礙車位是公司保留不銷售，車位板不可以再印「可售」。
 * 只有「類別＝無障礙且狀態＝保留」這幾格例外印「公司保留」（比照店面戶圖例「公司戶」的講法）；
 * 一般保留席（112 號 EMS 示範位）照舊走 交接174 的 PARK_OFF_LABEL_，Jeffrey 沒說要改它。
 * 字串與 設定.js 的 PARK_TYPE_ACCESSIBLE_ 同一個實物值（《車位資料》類別欄：標準／特大／殘障）。 */
var PARK_ACCESSIBLE_TYPE_ = '殘障';
var PARK_ACCESSIBLE_OFF_LABEL_ = '公司保留';
function parkStLabel_(st, ty){
  if (st === '保留' && ty === PARK_ACCESSIBLE_TYPE_) return PARK_ACCESSIBLE_OFF_LABEL_;
  return st === '保留' ? PARK_OFF_LABEL_ : st;
}
/* ── 【長單_20261115_1722_48 Jeffrey 11/15 17:01】可售的數字旁邊要備註「店面 N 戶、車位 M 個沒有算進可售」 ──
 * 前文：16:58「店面公司跟殘障車位都是公司保留不銷售」、17:00「車位可以改113」（＝長單 1720_47 已上線 @479）。
 * ・N／M **不寫死**：一律從主表現況算（戰情列讀後端快照的 店面保留／車位無障礙保留；填單／放行／銷控板讀該頁自己那份
 *   UNITS／PARKS／BD 的 hold 旗標）。保留數改了備註跟著變；為 0 就不顯示那一句（兩個都 0 ⇒ 整句不畫）。
 * ・只加備註，**不改任何一個數字、不改算法**（算法是 1720_47 的事）。
 * ・對客文件（講義、對客報表）不在本單範圍，這裡只動內部畫面。
 * ・寬窄兩套文案：桌機放得下就貼在該數字後面（兩句分開）；手機（≤600px，頂列已擠成兩行三格）改用合成的一句，
 *   小字放在該列下方一行（CSS 切換，見 前端_index.html 交接・長單48 那段），不把數字擠到換行。 */
var HOLD_TYPE_SHOP_RE_ = /^S/;   /* 店面戶別代號（同 業務API.js warRealSnapshot_ 的 /^S/，兩邊同一把尺） */
function holdShopUnit_(code){ return HOLD_TYPE_SHOP_RE_.test(String(code == null ? '' : code).trim()); }
function holdN_(v){ v = Number(v); return (isFinite(v) && v > 0) ? Math.round(v) : 0; }
/* 戰情列：數字來源＝後端 warRealSnapshot_ 的同一份快照（和「可售 84／剩 113」同一次讀表，不會各說各話） */
function warHoldCounts_(snap){
  var s = snap || {};
  return { 店面保留: holdN_(s['店面保留']), 車位無障礙保留: holdN_(s['車位無障礙保留']) };
}
/* 填單頁／放行頁：那一頁自己的 UNITS／PARKS（hold＝主表狀態「保留」、type＝《車位資料》類別欄實物值） */
function holdCountsFromLists_(units, parks){
  var u = 0, p = 0;
  (units || []).forEach(function(x){ if (x && x.hold && holdShopUnit_(x.code)) u++; });
  (parks || []).forEach(function(x){ if (x && x.hold && x.type === PARK_ACCESSIBLE_TYPE_) p++; });
  return { 店面保留: u, 車位無障礙保留: p };
}
/* 銷控板：BD.銷控／BD.車位（狀態是主表原值；車位的「色」在 renderPark 會被交接174 改掉，所以認狀態不認色） */
function holdCountsFromBoard_(bd){
  var u = 0, p = 0;
  ((bd && bd.銷控) || []).forEach(function(x){ if (x && x.狀態 === '保留' && holdShopUnit_(x.戶別)) u++; });
  ((bd && bd.車位) || []).forEach(function(x){ if (x && x.狀態 === '保留' && x.類別 === PARK_ACCESSIBLE_TYPE_) p++; });
  return { 店面保留: u, 車位無障礙保留: p };
}
/* 單裡指定的三種文案，一字不改：戶／車位／窄版合成句 */
function holdNoteUnit_(c){ return c && c.店面保留 ? '不含店面 ' + c.店面保留 + ' 戶（公司保留）' : ''; }
function holdNotePark_(c){ return c && c.車位無障礙保留 ? '不含無障礙車位 ' + c.車位無障礙保留 + ' 個（公司保留）' : ''; }
function holdNoteNarrow_(c){
  if (!c || (!c.店面保留 && !c.車位無障礙保留)) return '';
  if (c.店面保留 && c.車位無障礙保留) return '店面 ' + c.店面保留 + ' 戶、車位 ' + c.車位無障礙保留 + ' 個公司保留，未計入可售';
  return c.店面保留 ? holdNoteUnit_(c) : holdNotePark_(c);   /* 只剩一句時不必合成 */
}
/* 純文字版（填單頁 hUnit／放行頁 apPickHint／銷控板表頭這種 textContent 的地方用）：
   要哪幾句自己點名（戶／車位），回傳前面已經帶好分隔號，沒有要講的就回空字串。 */
function holdNoteText_(c, 要戶, 要車位){
  var a = [];
  if (要戶) { var t1 = holdNoteUnit_(c); if (t1) a.push(t1); }
  if (要車位) { var t2 = holdNotePark_(c); if (t2) a.push(t2); }
  return a.length ? '（' + a.join('、') + '）' : '';
}
/* ══ 【長單_20261117_0750_111 第 2 件】同一頁兩個可售數字不一樣 ════════════════════
 * 實況：戰情列「可售 84」，填單頁戶別下方「全案可售 81 戶（不含店面 2 戶）」。
 * 真因＝兩邊口徑不同，各自都對自己的定義：
 *   ・戰情列 可售 ← warRealSnapshot_（業務API.js 可售戶數）＝(店面總數−店面保留)+(住家總數−住家保留−已售戶)。
 *     其中「已售戶」刻意**不算只有演練／測驗單的戶**（令#0930_1228「測驗單不算成交、不扣可售」）；
 *     狀態＝「預約」（真單待放行）也不扣 ⇒ 現況三戶演練單不扣 ⇒ 84。
 *   ・填單頁 ← api_units 的 available:true 戶數；available＝《銷控資料》狀態＝可售 **且** 沒被待放行／有效單鎖住
 *     ⇒ 演練單鎖住的那三戶算進扣除 ⇒ 81。
 * 修法：填單頁不再自己另算一個基數，**統一用戰情列那一個數字**（全站唯一那支 warRealSnapshot_ 的輸出，
 *   就是這一頁戰情列那一次回傳的 WL_R.snap，同一份資料、同一支算式），並把差額白話攤成一條會平的式子：
 *     「全案可售 84 戶（不含店面 2 戶（公司保留））＝現在選得到 81 戶 ＋ 演練單佔住 3 戶」
 *   快照還沒到（開頁順序／斷線）就只講「現在選得到 N 戶」，不印一個來源不明的基數。
 * 不改任何一個算法、不改戰情列一個字；只有填單頁這一行字變了。 */
function unitHintText_(res){
  res = res || OPTS;
  if (!res || !res.units) return '';
  var free = res.units.filter(function(u){ return u && u.available; }).length;
  var drill = res.units.filter(function(u){ return u && !u.available && u.drill; }).length;
  var note = holdNoteText_(holdCountsFromLists_(res.units, res.parks), true, false);
  var ts = res.資料時間 ? '｜資料時間 ' + res.資料時間 : '';
  var snap = (typeof WL_R !== 'undefined' && WL_R && WL_R.snap) ? WL_R.snap : null;
  var base = snap ? Number(snap['可售戶數']) : NaN;
  if (isFinite(base) && base >= free + drill){
    var rest = base - free - drill;
    return '全案可售 ' + base + ' 戶' + note + '＝現在選得到 ' + free + ' 戶 ＋ 演練單佔住 ' + drill + ' 戶'
         + (rest ? ' ＋ 還沒放行／已鎖住 ' + rest + ' 戶' : '') + '（與上面戰情列「可售」同一個數字）' + ts;
  }
  /* 戰情列快照還沒到、或兩邊湊不成一條會平的式子（表被改到對不上）⇒ 只講自己確定的那一個數字，並說明口徑差在哪 */
  return '現在選得到 ' + free + ' 戶' + note
       + (drill ? '；另有演練單佔住 ' + drill + ' 戶（戰情列「可售」不扣演練單，所以會比這裡多）' : '') + ts;
}
function drawUnitHint_(res){ var h = $('hUnit'); if (h) h.textContent = unitHintText_(res); }
function warSummaryHtml_(line, snap){
  var m = /^累計成交\s*(\S+)\s*戶（可售\s*([^）]+)）\s*[｜|]\s*車位已售\s*([^（]+)（餘\s*([^）]+)）\s*[｜|]\s*今日\s*([+＋]\S+)\s*戶\s*([−－-]\S+)\s*退\s*[｜|]\s*待補足\s*([^｜|]+)\s*[｜|]\s*待簽約\s*(.+)$/.exec(line);
  if (!m) return '';
  /* 【長單_20261115_1722_48】可售／車位兩格的備註：桌機貼在數字後面（.hnx，小字），手機改用下面那一行合成句（.wsnote）。
     數字來自同一份快照，保留數 0 就都是空字串＝不畫。 */
  var hc = warHoldCounts_(snap), hnU = holdNoteUnit_(hc), hnP = holdNotePark_(hc), hnN = holdNoteNarrow_(hc);
  var hx = function(t){ return t ? '<small class="hnx">'+esc(t)+'</small>' : ''; };
  function item(label,value,go,note){return '<span class="wsitem"><span class="wslabel'+(go?' wl':'')+'"'+(go?' data-go="'+go+'"':'')+'>'+label+'</span><strong>'+esc(value.trim())+'</strong>'+(note||'')+'</span>';}
  /* 【交接177 Jeffrey 11/1 15:24】頂列車位格只放兩個數字（標題「車位」不變）：已賣＝紅（--brand，同成交／可售大數字）、剩＝深色（--ink）；
     兩個都是同列大數字的 <strong>（同字級字重），並排只留間距，不用斜線、不加「個」。說明字只放 title／aria-label，畫面不顯示。
     數字照後端那一行（已售／餘），不改算法（CSS 只掛 #warline .wspk .pkv）。 */
  var pkS=esc(m[3].trim()), pkL=esc(m[4].trim()), pkT='已賣 '+pkS+'／剩 '+pkL;
  /* 【交接187 Jeffrey 11/2 07:41】車位格改寫成「已賣 2／剩 113」：兩數仍是同列大數字 strong（同字級字重、同色），「已賣」「／剩」用標籤字樣；數字照後端那一行，不改算法。 */
  var pk='<span class="wsitem wspk" title="'+pkT+'" role="group" aria-label="車位 '+pkT+'"><span class="wslabel wl" data-go="board">車位</span>'
    +'<span class="pkrow"><span class="pku">已賣</span> <strong class="pkv pks" title="已賣 '+pkS+'" aria-label="已賣 '+pkS+'">'+pkS+'</strong>'
    +'<span class="pku">／剩</span> <strong class="pkv pkl" title="剩 '+pkL+'" aria-label="剩 '+pkL+'">'+pkL+'</strong></span>'+hx(hnP)+'</span>';
  /* 【交接258｜Jeffrey 11/23 20:56】「今日 +N／−N」那一格不畫（日報只走 LINE）；伺服器那一行沒動，所以上面的尺照舊。 */
  var items=[item('成交',m[1],'board'),item('可售',m[2],'',hx(hnU)),pk,item('待補足',m[7],'admin'),item('待簽約',m[8],'admin')];
  /* 【長單48】手機合成句：獨立一行、小字，放在兩列數字下面（CSS 跨滿欄）。整句空＝不畫這個節點。 */
  var note = hnN ? '<div class="wsnote" role="note">'+esc(hnN)+'</div>' : '';
  return '<div class="wsmain">'+items.slice(0,3).join('')+'</div><div class="wsminor">'+items.slice(3).join('')+'</div>'+note;
}
function warLineHtml(line, line2, snap){
  line = stripDrill_(line);
  var s = esc(line || '');
  [['累計成交', 'board'], ['車位已售', 'board'], ['待補足', 'admin'], ['待簽約', 'admin']]
    .forEach(function(p){
      s = s.replace(p[0], '<span class="wl" data-go="' + p[1] + '">' + p[0] + '</span>');
    });
  var h = '<div class="wlrow wsA">' + (warSummaryHtml_(line, snap) || s) + '</div>';   /* 【長單48】snap＝api_warLine 回的快照，備註的保留數從它來 */
  /* 【交接257 UI 去噪 3｜Jeffrey 11/23】第二行「今日追蹤」不在頁面顯示（日報那一段照舊走 LINE）；頂端只留上面那一行摘要。
     line2 參數留著不用：呼叫端與 api 回傳都沒動。 */
  return h;
}
document.addEventListener('click', function(e){
  var t = e.target.closest ? e.target.closest('#warline .wl') : null;
  if (!t) return;
  var go = t.dataset.go;
  /* 銷控板與放行只有專案經理看得到；業務點了不該跳到一個看不見的分頁。 */
  if ((go === 'board' && !(ME && (ME.isAdmin || ME.isViewer))) || (go === 'admin' && !(ME && ME.isAdmin))) return;   /* 令#0928_V01唯讀：檢視帳可進銷控板 */
  view(go);
});

/* ── B1 戶別兩層選擇（棟別→該棟可售戶；照車位「層別→編號」那套） ── */
function unitBldOf(code){ return String(code || '').split('-')[0]; }
/* 【1011】棟別說明：這棟最常見的坪數（2F 露台等少數不同坪數不影響）＋朝向，例「｜36.59 坪｜東向」；店面沒坪數就只標朝向或不標 */
function bldDesc_(b){
  var cnt = {}, best = '', bn = 0, view = '';
  (UNITS || []).forEach(function(u){
    if (unitBldOf(u.code) !== b) return;
    if (!view && u.view) view = String(u.view);
    if (u.area){ var k = String(u.area); cnt[k] = (cnt[k] || 0) + 1; if (cnt[k] > bn){ bn = cnt[k]; best = k; } }
  });
  return (best ? '｜' + best + ' 坪' : '') + (view ? '｜' + view : '');
}
function rebuildUnitSelects(keepUnit){
  var bldSel = $('unitBld'), uSel = $('unit');
  var prevBld = bldSel.value, prevUnit = keepUnit !== undefined ? keepUnit : uSel.value;
  if (prevUnit) prevBld = unitBldOf(prevUnit);   // 指定戶別時棟別一律跟著戶別走（看板帶入／補件帶回）
  // 棟別清單：取自銷控資料實有棟別（含已售完的棟，避免「整棟消失」誤判系統壞掉）
  var blds = [];
  (UNITS || []).forEach(function(u){ var b = unitBldOf(u.code); if (b && blds.indexOf(b) < 0) blds.push(b); });
  bldSel.innerHTML = '<option value="">請選擇</option>';
  blds.forEach(function(b){
    var n = (UNITS || []).filter(function(u){ return unitBldOf(u.code) === b && u.available; }).length;
    var o = document.createElement('option');
    o.value = b; o.textContent = b + bldDesc_(b) + '（可售 ' + n + ' 戶）';   /* 【1011】棟別後面標坪數＋朝向 */
    if (!n) o.disabled = true;
    bldSel.appendChild(o);
  });
  if (prevBld && blds.indexOf(prevBld) > -1) bldSel.value = prevBld;
  var bld = bldSel.value;
  uSel.innerHTML = '<option value="">' + (bld ? '請選擇' : '請先選棟別') + '</option>';
  if (bld){
    (UNITS || []).forEach(function(u){
      if (unitBldOf(u.code) !== bld || !u.available) return;   // 只列可售（照車位邏輯）
      var o = document.createElement('option');
      o.value = u.code;
      o.textContent = u.code + (u.area ? '　' + u.area + '坪' : '') + (u.view ? '　' + u.view : '');
      uSel.appendChild(o);
    });
  }
  if (prevUnit){
    uSel.value = prevUnit;
    if (uSel.value !== prevUnit){   // 草稿／補件帶回的戶別已非可售：補一個標示選項，不無聲丟值
      var ox = document.createElement('option');
      ox.value = prevUnit; ox.textContent = prevUnit + '　⚠ 目前非可售，送出會被擋';
      uSel.appendChild(ox); uSel.value = prevUnit;
    }
  }
  try { onUnitChange(); } catch (e) {}   // S-15：程式指派 value 不觸發 change，補叫一次
}

/* S-15（2026-08-23 指令單1150）：房屋面積改自動帶入、欄位唯讀。
   坪數直接取 api_units 回傳的銷控資料「坪數」欄，**不在前端硬編 A3=33 那張對照表**——
   硬編會在改隔間、改建照或加戶時默默失準，而現場不會發現。 */
function onUnitChange(){
  var code = $('unit').value, u = null;
  for (var i = 0; i < (UNITS || []).length; i++) if (UNITS[i].code === code) { u = UNITS[i]; break; }
  if (u && u.area !== '' && u.area != null && u.area !== 0){
    $('houseArea').value = u.area;
    $('hHouseArea').textContent = '已依銷控資料自動帶入 ' + u.area + ' 坪（' + code + '）。';
  } else {
    $('houseArea').value = '';
    $('hHouseArea').textContent = code ? '銷控資料查無此戶坪數，請回報專案經理，不要手填。' : '選定戶別後依銷控資料自動帶入，不必手填。';
  }
  /* 【2026-10-09 Jeffrey】選戶別自動帶代收款應收（暫定一律 20 萬）；空白或還是上次自動帶的值才覆蓋，業務手改過的不動 */
  var cd = $('collectDue');
  /* 【1011 18:0X Jeffrey「代收款不可能是 0」】草稿帶回的 0 也當空白覆蓋（A5-4F 演練實摔：舊草稿 0 蓋住自動帶的 20） */
  if (cd && u && u.collectDue !== '' && u.collectDue != null && (cd.value === '' || nz(cd.value) === 0 || cd.value === cd.getAttribute('data-auto'))) {
    cd.value = u.collectDue; cd.setAttribute('data-auto', String(u.collectDue));
    try { cd.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
  }
  /* 【長單_20261116_2155_97】換戶別重畫「要配 N 個車位」：原本這一行寫在上面那個 if（代收款自動帶）**裡面**，
     ⇒ 業務手改過代收款（或該戶銷控沒有代收款、或帶回的草稿值不等於 data-auto）之後換戶，
     條件不成立 ⇒ pkSync() 整個不跑 ⇒ #pkAddHint 停在上一戶的應配數（2045_96 回報第 1 點：A2-3F→A1-3F 過 6 秒還寫「要配 2 個」）。
     提示是「換戶當下依新戶 pq 重算」，不是代收款的附屬品 ⇒ 搬到 onUnitChange 尾段無條件跑。
     pq 讀不到時 pkQuotaTail_() 自己回空字串（不騙數字），所以這裡不必再判。 */
  try { pkSync(); } catch(e) {}
  checkAll();
}

/* ── 選項 ── */
function loadUnits(andRestore, tryN, done){
  if (andRestore && !tryN) formBusy_(true);   /* 【M1】草稿還原前先鎖填單；【1010 第7件】自動重試那幾輪沿用第一輪的鎖 */
  call('api_units', [TOKEN], function(res){
   try {
    UNITS = res.units; OPTS = res;
    try { swap212Mark_(); } catch(eSw212) {}   /* 【長單212】回歸 R7-104 的記號：開關與按鈕對得上 */
    rebuildUnitSelects();
    PARKS = res.parks || [];
    ['', '2', '3'].forEach(function(sfx){
      fill('parkFloor' + sfx, res.parkFloors);
      fill('parkType' + sfx, res.parkTypes);
    });
    rebuildParkSelects();
    fill('depositMethod', res.depositMethods, '請選擇');
    fill('giftInstall', res.giftInstall);
    fill('chkBank', res.chkBanks && res.chkBanks.length ? res.chkBanks : []);
    $('depositMethod').onchange = function(){
      var ok = res.orderDepositMethods || [];
      $('hDepositMethod').textContent =
        (this.value && ok.length && ok.indexOf(this.value) < 0)
        ? '「'+this.value+'」不在訂購主檔既有的下拉清單內，會完整存在預約單主檔，但訂購主檔該格會留空並標記。'
        : '';
    };

    /* 《2120》：常數（拆款比例／E3 天數）此刻才到，六格與里程碑要用新值重算一次。
       form2120Init() 是同步跑的，那時 OPTS 還是空的——只算保底值。 */
    try { totalAuto(); milestoneAuto(); } catch(e) {}
    /* 【長單_20261115_1722_48】可售戶數旁邊備註店面公司保留幾戶（數字現算自 res.units 的 hold 旗標，不寫死；0 戶就不加這句）
       【長單_20261117_0750_111 第 2 件】整行改由 unitHintText_ 產（口徑統一到戰情列那一個數字，見該函式的註）；
       【令#1001_1751 第 1 項】87＝可售 84＋公司保留戶 3，不留總數；【1010 一屋二賣】標資料時間 */
    drawUnitHint_(res);
    $('unitBld').onchange = function(){ rebuildUnitSelects(''); };   // 換棟即重列該棟可售戶
    $('unit').onchange = function(){ onUnitChange(); draftUnitSwitch_(); };   // S-15：選定戶別即帶坪數；【令#0928_2001】C 同戶再選帶回草稿
    if (andRestore) restoreDraft();
    /* 【長單_20261117_0755_112 第 5 項】銷控板按「填這一戶」時清單還沒載 ⇒ 載完才帶得進去 */
    if (BD_FILL_WANT_){ var w = BD_FILL_WANT_; BD_FILL_WANT_ = ''; try { bdApplyFill_(w); } catch(e) {} }
    /* 【長單_20261117_1230_121 A 第 1 項】車位那條路同一個掛點（PARKS 也是這一支載的） */
    if (BD_FILL_PARK_WANT_){ var wp = BD_FILL_PARK_WANT_; BD_FILL_PARK_WANT_ = ''; try { bdApplyFillPark_(wp); } catch(e) {} }
   } finally { if (andRestore) formBusy_(false); }   /* 【M1】草稿還原完（或中途出錯）才解鎖 */
    if (done) done();   /* 【1010 第7件】開頁第二批放行 */
  }, function(m){
    /* 【1010 第7件】撞試算表並發上限（冷快取開頁）：不出錯誤、不解鎖，退避後自動重抓，最多 2 次；之後才走原本的失敗訊息 */
    if (/同時呼叫服務的次數過多|短時間內呼叫服務的次數過多|too many simultaneous invocations|invoked too many times in a short time/i.test(String(m)) && (tryN || 0) < 2){
      var hu = $('hUnit'); if (hu) hu.textContent = '戶別清單讀取忙碌，自動重試中…';
      setTimeout(function(){ loadUnits(andRestore, (tryN || 0) + 1, done); }, (tryN ? 4000 : 1500) + Math.floor(Math.random() * 800));
      return;
    }
    /* 【令#0928_2001】C：清單抓不到（斷線／逾時）也照樣還原草稿，不清、不 reload */
    try {
      say('fMsg','err','戶別／車位清單載入失敗：' + m + '\n已填的內容都在，網路恢復後切回「填單」就會重新載入。');
      if (andRestore) restoreDraft();
    } finally { if (andRestore) formBusy_(false); }   /* 【M1】失敗分支也要解鎖 */
    if (done) done(m);   /* 【交接31-2】帶失敗訊息：開頁提示改顯示失敗（bootRelease_ 不看參數） */
  });
}
function fill(id, arr, ph){
  var s = $(id); s.innerHTML = '<option value="">' + (ph||'') + '</option>';
  (arr||[]).forEach(function(v){
    var o = document.createElement('option'); o.value=v; o.textContent=v; s.appendChild(o);
  });
}

/* ── 特別約定 ──
   條文來源：紅單實物「110.04.20 修訂版」，逐字照錄，不改寫、不歸納、不濃縮。
   取樣：IMG_8767(111.5.19) 為底本，經 IMG_8852(113.2.13)、IMG_8822(112.11.17) 逐字比對，三份文字完全相同。
   ※ 徵詢（願意／不願意接獲購屋資訊）不是第 8 條，是獨立勾選項；本版未納入，待裁示。 */
var SPECIAL_TERMS = [
  '訂購人應於預付訂金前後或簽立正式契約書前，充分審閱及瞭解「買賣契約書」之相關內容。',
  '訂購人須依約定時間內完成補足訂金及簽約手續（如有短缺之證件或款項者，應於指定期限內補齊），逾期未完成辦理者，視同違約棄權論，賣方不另行催告，本預訂單自動失效。',
  '本房地買賣預約單不得轉售予第三人。',
  '訂購人若有他項附加購屋條件時，須於本預訂單內註記說明，並經公司同意後，簽註於正式契約書內容中，始可成立。',
  '本預訂單為訂購人優先保留戶之臨時憑證，未加蓋收款專用章視為無效；本房地買賣合約條件以雙方正式簽訂之契約書內容為準；正式契約書簽立後，本預訂單須同時繳回，並自動失效。',
  '本預訂單所載面積如有變動，則以簽約時之面積為準。並依本預訂單所載之總價款及面積計算，換算所得每坪單價乘以簽約時之面積為本買賣標的之總價款。',
  '辦理簽約手續時，訂購人應攜帶預登記名義人之①身分證②印章③本預約單④簽約金＿＿＿萬元。'
];
(function(){
  function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  /* 【長單_20261117_0755_112 第 1 項】七條一條一條勾太慢 ⇒ 條文上面加一顆「全部勾選」。
     勾選狀態照舊逐條存（sp1…sp7 各自的 checked），送出的值一個字都沒變；
     這顆鈕只是替業務把七個 checkbox 一次設成同一個狀態。 */
  /* 樣式寫 inline：本專案 CSS 同一段規則在 index 裡有三份容器前綴展開（原始／:is(#vPaper,.paper)／:where(#vBoard)），
     只加在其中一處會在某些容器下不生效；inline 不吃容器前綴。 */
  var h = '<div class="spsall" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 6px">' +
          '<button class="btn sec" type="button" id="spAll">全部勾選</button>' +
          '<span class="mini" id="spAllHint">七條都看過了就按這顆；也可以一條一條勾。</span></div>';
  for (var i=1;i<=7;i++) h += '<div class="chk term"><input type="checkbox" id="sp'+i+'">'+
    '<label for="sp'+i+'" style="margin:0"><span class="no">'+i+'.</span> '+esc(SPECIAL_TERMS[i-1])+'</label></div>';
  $('sps').innerHTML = h;
  if ($('spAll')) $('spAll').onclick = function(){ spToggleAll_(); };
  for (var j=1;j<=7;j++){ var e1 = $('sp'+j); if (e1) e1.addEventListener('change', function(){ try { spAllSync_(); } catch(e) {} }); }
  try { spAllSync_(); } catch(e) {}
})();
/* 【長單_20261117_0755_112 第 1 項】全勾／全取消：七條現在全勾就變「全部取消」，否則「全部勾選」。
   程式設定 .checked **不會**觸發 change ⇒ 這裡自己叫 scheduleDraft()（草稿照舊逐條存）與 checkAll()（送出檢核照舊重判）。 */
function spAllChecked_(){
  for (var i=1;i<=7;i++){ var el = $('sp'+i); if (!el || !el.checked) return false; }
  return true;
}
function spAllSync_(){
  var b = $('spAll'); if (!b) return;
  var all = spAllChecked_();
  b.textContent = all ? '全部取消' : '全部勾選';
  var hint = $('spAllHint');
  if (hint) hint.textContent = all ? '七條都勾了。要改就按這顆取消，或一條一條改。'
                                  : '七條都看過了就按這顆；也可以一條一條勾。';
}
function spToggleAll_(){
  var to = !spAllChecked_();
  for (var i=1;i<=7;i++){ var el = $('sp'+i); if (el) el.checked = to; }
  spAllSync_();
  try { scheduleDraft(); } catch(e) {}
  try { checkAll(); } catch(e) {}
}

/* ── 刷卡明細 ── */
function addCard(v){
  v = v || {};
  var d = document.createElement('div');
  d.className = 'cardrow';
  d.innerHTML = '<button class="del" type="button" title="刪除">&times;</button>'+
    '<div class="row"><div><label>發卡行庫</label><input data-k="bank"></div>'+
    '<div><label>卡號末四碼</label><input data-k="last4" inputmode="numeric" maxlength="4"></div></div>'+
    '<div class="row"><div><label>持卡人</label><input data-k="holder"></div>'+
    '<div><label>授權碼</label><input data-k="auth"></div></div>';
  d.querySelector('.del').onclick = function(){ d.remove(); scheduleDraft(); };
  $('cards').appendChild(d);
  Object.keys(v).forEach(function(k){
    var el = d.querySelector('[data-k="'+k+'"]'); if (el) el.value = v[k]; });
}
/* 【單153 第 2 項】原生 confirm → 頁內視窗 */
$('addCard').onclick = function(){
  if ($('cards').children.length >= 3){
    gyConfirm_('紅單實物最多三張，確定要再新增一筆？', function(ok){ if (ok) addCard(); }, { t: '再新增一筆紅單實物', ok: '新增' });
    return;
  }
  addCard();
};
function cardsValue(){
  return Array.prototype.map.call($('cards').children, function(d){
    var o = {};
    Array.prototype.forEach.call(d.querySelectorAll('[data-k]'), function(i){ o[i.dataset.k]=i.value.trim(); });
    return o;
  }).filter(function(o){ return o.bank||o.last4||o.holder||o.auth; });
}

/* ── 即時提示：民國、萬、六格 ── */
function hookHints(){
  [['orderDate','hOrderDate'],['chkDate','hChkDate'],['topupDate','hTopupDate'],['signDate','hSignDate']]
    .forEach(function(p){
      $(p[0]).addEventListener('change', function(){ $(p[1]).textContent = roc(this.value); checkAll(); });
    });
  [['housePrice','hHousePrice'],['totalPrice','hTotalPrice'],
   ['depositAmount','hDeposit']].forEach(function(p){
    $(p[0]).addEventListener('input', function(){ $(p[1]).textContent = yuanHint(this.value); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('.money'), function(el){
    if (!el.readOnly) el.addEventListener('input', function(){ fmtMoneyEl(el); });
    el.addEventListener('input', checkAll);
  });
  if ($('renoNeed')) $('renoNeed').addEventListener('change', checkAll);   /* 【1011】改裝潢類型即時重判實品屋提醒 */
  $('buyerPhone').addEventListener('input', function(){ phoneClean_(this); phoneHint(this, 'hBuyerPhone'); });   /* 【C14】P9 */
  if ($('familyPhone')) $('familyPhone').addEventListener('input', function(){ phoneClean_(this); });   /* 【1017】同家庭來客電話 */
  $('coPhone').addEventListener('input', function(){ phoneClean_(this); phoneHint(this, 'hCoPhone'); });
  $('vForm').addEventListener('input', scheduleDraft);
  $('vForm').addEventListener('change', scheduleDraft);
}
function checkAll(){
  if ($('signAmount') && $('g_sign')) $('signAmount').value = $('g_sign').value;   /* 【令#0928_1924】簽約金額跟六格簽約金 */
  var g = ['g_deposit','g_sign','g_seal','g_tax','g_loan'];
  var any = g.some(function(k){ return has($(k).value); });
  var sum = g.reduce(function(a,k){ return a + nz($(k).value); }, 0);
  var msgs = [];
  /* 【長單_20261118_0343_143 第 3 條】六格對得上時不再印「六格五項合計 1,680 萬，與訂購總價相符 ✓」
     那條綠底整行（139 單第 2 點本來就要求縮成欄位旁一個 ✓，139 沒做到）：
     ・相符 ⇒ 不印任何一行，只在「總價（萬）」欄標籤旁亮一個 ✓（#sixOk）。
     ・不符 ⇒ 照舊整行顯示（改紅字 .msg.err），並且只留帶 ⚠ 的那幾行，純報數的那一行一併縮掉。
     金額算法一個字沒改：sum／d／gt 三式與改前逐字相同，只改「要不要印出來」。 */
  var 六格相符 = false;
  if (any){
    var t = $('totalPrice').value, gt = $('g_total').value;
    var line = '六格五項合計 ' + comma(sum) + ' 萬';
    if (has(t)){
      var d = sum - nz(t);
      六格相符 = (d === 0);
      line += d === 0 ? '，與訂購總價相符 ✓' : '，與訂購總價差 ' + comma(d) + ' 萬 ⚠';
      msgs.push(line);
    } else msgs.push(line);
    if (has(gt) && sum !== nz(gt)){
      msgs.push('六格五項合計與六格「總價」欄差 ' + comma(sum - nz(gt)) + ' 萬 ⚠');
      六格相符 = false;
    }
  }
  /* 1800 甲案：訂購總價＝房地＋車位＋裝潢。這一式必須與伺服器端 `_runChecks`
     （業務API.js）逐字同步——前端少加裝潢，畫面就會對業務跳一個伺服器不認的假警告。 */
  var hp = $('housePrice').value, pp = $('parkPrice').value, tp = $('totalPrice').value,
      rp = $('renoAmount') ? $('renoAmount').value : '';
  if (has(tp) && (has(hp)||has(pp)||has(rp)) && (nz(hp)+nz(pp)+nz(rp)) !== nz(tp))
    msgs.push('房地售價＋車位售價＋裝潢金額 ' + comma(nz(hp)+nz(pp)+nz(rp)) + ' 萬 與訂購總價差 ' +
              comma(nz(hp)+nz(pp)+nz(rp)-nz(tp)) + ' 萬 ⚠');
  /* 裝潢金額上限（2026-08-30 00:15 裁示）：權狀坪 × 4 萬。
     伺服器端 `api_submit` 是**硬擋**（throw）；這裡先在畫面提醒，讓業務不要按了才知道。
     兩邊同一個數字 4，改的時候三處一起改（這裡／共用_裝潢徵詢.js／報表尺.js 尺14）。 */
  /* 【令#1005_1909】款項一律整數萬：伺服器 intMoneyBad_ 硬擋，這裡先提醒 */
  var _intBad = [['housePrice','房地售價'],['parkPrice1','車位售價1'],['parkPrice2','車位售價2'],['parkPrice3','車位售價3'],['renoAmount','裝潢金額'],
    ['totalPrice','訂購總價'],['depositAmount','訂金金額'],['g_deposit','六格訂金'],['g_sign','六格簽約金'],['g_seal','六格用印'],['g_tax','六格完稅'],['g_loan','六格銀貸']]
    .filter(function(f){ return $(f[0]) && has($(f[0]).value) && Math.abs(nz($(f[0]).value) - Math.round(nz($(f[0]).value))) > 1e-9; })
    .map(function(f){ return f[1] + ' ' + $(f[0]).value; });
  if (_intBad.length) msgs.push('款項一律整數萬，不能有小數：' + _intBad.join('、') + '，送出會被擋 ⚠');
  var _rpAmt = $('renoAmount') ? nz($('renoAmount').value) : 0;
  var _rpPing = $('houseArea') ? nz($('houseArea').value) : 0;
  /* 《裁示單_0025》第 8 項：係數不再寫死在這裡，改讀 api_units 帶來的
     `GYTools.renoCapRule()`。取不到才用 4 保底——**保底值只在程式庫叫不到時才會用到**，
     而那時畫面本來就沒有其他數字可用，寧可提醒得保守一點，也不要不提醒。 */
  var _rpCap = (OPTS && OPTS.renoCapPerPing) ? Number(OPTS.renoCapPerPing) : 4;
  if (_rpAmt > 0 && _rpPing > 0 && _rpAmt > _rpPing * _rpCap)
    msgs.push('裝潢金額 ' + comma(_rpAmt) + ' 萬 超過上限（權狀坪 ' + _rpPing + ' × ' + _rpCap + ' 萬 ＝ ' +
              comma(_rpPing * _rpCap) + ' 萬），超出 ' + comma(_rpAmt - _rpPing * _rpCap) + ' 萬，送出會被擋 ⚠');

  var d1 = $('topupDate').value, d2 = $('signDate').value, d0 = $('orderDate').value, d3 = $('chkDate').value;
  if (d1 && d2 && d1 > d2) msgs.push('日期順序異常：預補訂金日期晚於預訂簽約日期 ⚠');
  if (d0 && d1 && d1 < d0) msgs.push('日期順序異常：預補訂金日期早於訂購日期 ⚠');
  if (d0 && d2 && d2 < d0) msgs.push('日期順序異常：預訂簽約日期早於訂購日期 ⚠');
  if (d0 && d3 && d3 < d0) msgs.push('日期順序異常：支票兌現日期早於訂購日期 ⚠');
  var _sh = showhouseMiss_($('unit') ? $('unit').value : '', $('renoNeed') ? $('renoNeed').value : '');   /* 【1011】實品屋名單 vs 裝潢類型 */
  var _shEl = $('hRenoSh'); if (_shEl){ _shEl.textContent = _sh ? '⛔ ' + _sh + '，不改不能送出' : ''; _shEl.style.display = _sh ? '' : 'none'; }   /* 提醒放在裝潢類型欄正下方 */
  var bad = msgs.filter(function(m){ return m.indexOf('⚠')>=0; });
  /* 【單 143 第 3 條】相符 ⇒ 欄位旁一個 ✓、整行縮掉；有 ⚠ ⇒ 只印 ⚠ 那幾行，整行紅字。 */
  var okMark = $('sixOk');
  if (okMark) okMark.style.display = 六格相符 ? '' : 'none';
  $('sixMsg').innerHTML = bad.length
    ? '<div class="msg err">'+esc(bad.join('\n'))+
      '\n（警示不擋送出，系統會把兩個值都存下來並標記不一致）</div>'
    : '';
  try { planRender_(); } catch (e) {}   /* 【令 1010_0229】方案試算跟著戶別／房地／車位即時重算；壞了不影響填單 */
}
/* ── 【令 1010 方案試算（第四張令定稿）】預約單頁「裝潢需求」卡內 ──
   參數：OPTS.planCalc（伺服器讀《參數設定》方案試算參數區）；上限：OPTS.renoCapPerPing（權狀坪 × 4 萬那一條）。
   口徑＝現行甲案：訂購總價＝房地＋車位＋裝潢；貸款＝sixIntAuto_（FLOOR(總價×sixRule.loanPct)，零頭入自備），不另寫第二套。
   裝潢合計帶入前無條件進位成整數萬（令#1005_1909 款項整數），上限也用進位後金額。
   唯一動作＝「帶入」填畫面上的 裝潢金額＋裝潢類型（自裝／無），不直接寫任何表；放行照現有流程寫訂購主檔 R／BS 並算 T。 */
var PLAN_SEL = 'none';
function planR4_(x){ return Math.round(x * 10000) / 10000; }
function planPmt_(rate, n, pv){ var r = rate / 12; return r ? pv * r / (1 - Math.pow(1 + r, -n)) : pv / n; }
function planCompute_(inp, P, capPer, rule){
  /* inp: {ping, house, park, plan:'none|p80|p100|p120|custom', custom}；金額單位萬
     【Jeffrey 1010_1434】裝潢只給總金額方案：80／100／120 萬，更多就填金額；不按坪、不另加濾水器／Powerwall。 */
  var fixed = { p80: 80, p100: 100, p120: 120 }[inp.plan];
  var reno = 0, water = 0, pw = 0;
  if (inp.plan === 'custom') reno = Number(inp.custom) || 0;
  else if (fixed != null) reno = fixed;
  var pack = planR4_(reno + water), raw = planR4_(pack + pw);
  var sum = inp.plan === 'none' ? 0 : Math.ceil(raw - 1e-9);           /* 無條件進位整數萬 */
  var cap = (capPer > 0 && inp.ping > 0) ? planR4_(inp.ping * capPer) : null;
  var within = inp.plan === 'none' ? true : (cap != null && sum <= cap + 1e-9);
  var base = inp.house + inp.park, total = base + sum;
  var loanW = sixIntAuto_(total, rule).loan, loanO = sixIntAuto_(base, rule).loan;   /* 現行 FLOOR 規則，含／不含裝潢各算一次 */
  var dLoan = loanW - loanO, n = P['貸款年期'] * 12, rate = P['房貸年利率'];
  var mon = planPmt_(rate, n, loanW * 10000);
  return { reno: reno, water: water, pw: pw, pack: pack, raw: raw, sum: sum, cap: cap, within: within, total: total,
           loan: loanW, loanBase: loanO, dLoan: dLoan, selfMore: sum - dLoan,
           monthly: Math.round(mon), more: Math.round(planPmt_(rate, n, dLoan * 10000)), interest: Math.round(mon * n - loanW * 10000) };
}
/* 【1011】拉桿上限＝權狀坪 × 每坪上限（OPTS.renoCapPerPing，取不到用 4），向下取整到 10 萬；沒選戶別就停用拉桿只留打字。
   第一次切到「其他金額」且還沒填過：預設 100 萬（超過上限就用上限）。打字的值不受拉桿格距限制，拉桿只是停在最接近的那一格。 */
function planSlideSync_(){
  var sl = $('planSlider'), ip = $('planCustom'), nt = $('planSlideNote'); if (!sl || !ip) return;
  var ping = nz($('houseArea') ? $('houseArea').value : ''), per = (OPTS && OPTS.renoCapPerPing) ? Number(OPTS.renoCapPerPing) : 4;
  var cap = ping > 0 ? Math.floor(ping * per / 10) * 10 : 0;
  if (!cap){ sl.disabled = true; sl.max = '0'; if (nt) nt.textContent = '先選戶別，拉桿才會依坪數算上限'; return; }
  sl.disabled = false; sl.max = String(cap);
  if (PLAN_SEL === 'custom' && String(ip.value).trim() === '') ip.value = String(Math.min(100, cap));
  var v = nz(ip.value); sl.value = String(Math.max(0, Math.min(cap, Math.round(v / 10) * 10)));
  if (nt) nt.textContent = '0～' + cap + ' 萬（權狀 ' + ping + ' 坪 × ' + per + ' 萬，取整到 10 萬）' + (v > cap ? '；目前填的 ' + comma(v) + ' 萬超過上限' : '');
}
function planInputs_(){
  return { ping: nz($('houseArea').value), house: nz($('housePrice').value), park: nz($('parkPrice').value),
           plan: PLAN_SEL, custom: $('planCustom').value, pw: $('planPw').checked };
}
function planRender_(){
  var box = $('planBox'); if (!box) return;
  if (!box.getAttribute('data-wired')) {
    box.setAttribute('data-wired', '1');
    [].forEach.call($('planBtns').querySelectorAll('button'), function(b){
      b.onclick = function(){ PLAN_SEL = b.getAttribute('data-plan'); $('planApplyMsg').textContent = ''; planRender_(); };
    });
    $('planCustom').addEventListener('input', function(){ $('planApplyMsg').textContent = ''; planRender_(); });
    /* 【1011】拉桿：一格 10 萬，拉的當下把值寫進 #planCustom 再重算（帶入／送出仍只認 #planCustom），打字時拉桿跟著跑 */
    if ($('planSlider')) $('planSlider').addEventListener('input', function(){ $('planCustom').value = this.value; $('planApplyMsg').textContent = ''; planRender_(); });
    $('planPw').addEventListener('change', function(){ $('planApplyMsg').textContent = ''; planRender_(); });
    $('renoNeed').addEventListener('change', planRender_);
    $('planApply').onclick = planApply_;
  }
  [].forEach.call($('planBtns').querySelectorAll('button'), function(b){ b.classList.toggle('on', b.getAttribute('data-plan') === PLAN_SEL); });
  $('planCustomWrap').style.display = PLAN_SEL === 'custom' ? '' : 'none';
  try { planSlideSync_(); } catch (e) {}   /* 【1011】拉桿上限跟著戶別坪數走 */
  var pc = OPTS && OPTS.planCalc, inp = planInputs_(), rule = OPTS && OPTS.sixRule;
  $('planBase').textContent = $('unit').value
    ? ($('unit').value + '｜權狀 ' + (inp.ping || '—') + ' 坪｜房地 ' + comma(inp.house) + ' 萬｜車位 ' + comma(inp.park) + ' 萬')
    : '選定戶別後自動帶出權狀坪數、房地、車位';
  if (!pc || !pc.ok || !rule) {
    $('planOut').innerHTML = '<span class="ng">目前無法取得試算設定：' + esc(pc && pc.why ? pc.why : (!rule ? '尚未取得拆款比例' : '尚未載入')) + '</span>';
    $('planTalk').textContent = ''; $('planApply').disabled = true; return;
  }
  var P = pc.p;
  var capPer = (OPTS && OPTS.renoCapPerPing) ? Number(OPTS.renoCapPerPing) : 0;
  var c = planCompute_(inp, P, capPer, rule);
  var showroom = $('renoNeed').value === '實品屋';
  var capTxt = c.cap == null ? '<span class="ng">上限算不出（缺權狀坪數）</span>'
    : (c.within ? '<span class="ok">上限內 ✓</span>' : '<span class="ng">超過 ✗</span>') +
      '（權狀 ' + inp.ping + ' 坪 × ' + capPer + ' 萬 ＝ ' + comma(c.cap) + ' 萬）';
  if (PLAN_SEL === 'none') {
    $('planOut').innerHTML = '不裝：裝潢合計 0 萬。按「帶入」會把裝潢金額清為 0、類型改「無」。';
    $('planTalk').textContent = '';
  } else {
    $('planOut').innerHTML =
      '裝潢總金額：' + (c.sum !== c.raw ? comma(c.raw) + ' 萬 → 進位 ' : '') + '<b>' + comma(c.sum) + ' 萬</b>　' + capTxt + '<br>' +
      '訂購總價（房＋車＋裝潢，甲案）：' + comma(c.total) + ' 萬<br>' +
      /* 【長單_20261117_0755_112 第 3 項】原文「現行 FLOOR 80%」⇒ FLOOR 是程式取整函式名，不給業務看 */
      '貸款金額（總價的 ' + Math.round(rule.loanPct * 100) + '%，不足一萬的零頭不算進去）：' + comma(c.loan) + ' 萬（不含裝潢 ' + comma(c.loanBase) + ' 萬，多貸 ' + comma(c.dLoan) + ' 萬）<br>' +
      '每月房貸總額：' + comma(c.monthly) + ' 元（年利率 ' + planR4_(P['房貸年利率'] * 100) + '%、' + P['貸款年期'] + ' 年）<br>' +
      '其中裝潢讓每月多付：' + comma(c.more) + ' 元<br>' +
      '裝潢讓自備款多：' + comma(c.selfMore) + ' 萬<br>' +
      '全期總利息：' + comma(c.interest) + ' 元';
    $('planTalk').textContent = '「裝潢只要準備約' + comma(c.selfMore) + '萬自備，其餘併進房貸，每月多約' + comma(c.more) + '元，交屋就能住。」';
  }
  $('planApply').disabled = showroom || !(PLAN_SEL === 'none' || (c.cap != null && c.within && c.sum > 0));
  if (showroom) $('planApplyMsg').textContent = '實品屋戶不適用';
  else if ($('planApplyMsg').textContent === '實品屋戶不適用') $('planApplyMsg').textContent = '';
  box.setAttribute('data-sum', String(c.sum));
}
function planApply_(){
  var box = $('planBox'), el = $('renoAmount'), ty = $('renoNeed');
  if (!box || !el || !ty || $('planApply').disabled) return;
  var v = PLAN_SEL === 'none' ? '0' : (box.getAttribute('data-sum') || '0');
  el.value = v;                                   /* 重選再按即覆蓋；不裝＝清為 0 */
  ty.value = PLAN_SEL === 'none' ? '無' : '自裝';
  try { el.dispatchEvent(new Event('input', { bubbles: true })); ty.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
  $('planApplyMsg').textContent = '已帶入：裝潢金額 ' + comma(Number(v)) + ' 萬、類型「' + ty.value + '」（送出後經放行才寫進訂購主檔）';
  checkAll();
}
/* ── 車位「層別→編號」連動（2026-08-15）──
   編號下拉只列：可售 ∧ 符合該格已選層別 ∧ 未被本單其他格選走。
   選定編號後，層別與型式自動帶入該車位的實物值（型式值來自車位資料「類別」欄）。
   下拉只是誤選保護的第一層；送出時後端三道占用檢核照舊，仍是硬防線。 */
/* 【長單_20261117_0755_112 第 2 項】車位改成「直接選編號」：下拉每一項寫成一整句
   「B3F 6 號・標準・180 萬」，業務不必先點三個下拉才看得到售價。
   ・售價來源與 onParkNoChange 完全同一條路（先取車位資料「標價(萬)」，空白才退回層別規則），
     規則推得的標明「（規則價）」；兩邊都判不出來就寫「售價待確認」——**不猜數字**。
   ・編號本身已含樓層（例「B3-29」）就不重複印層別，避免「B3F B3-29」這種疊字。
   ・只列可售（上面那道 filter 照舊）、公司保留的殘障位本來就不在 PARKS.available 裡 ⇒ 照舊選不到。
   ・送出的欄位與值完全沒變：下拉的 value 仍是 p.no，顯示字只是 option 的文字。 */
function parkOptLabel_(p){
  var no = String(p.no == null ? '' : p.no);
  var fl = String(p.floor == null ? '' : p.floor);
  var head = no;
  /* no 沒帶樓層字樣時才把層別補在前面（B3F → 比對 "B3"／"B3F" 兩種寫法） */
  var flBare = fl.replace(/F$/i, '');
  if (fl && no.indexOf(fl) < 0 && (!flBare || no.indexOf(flBare) !== 0)) head = fl + ' ' + no;
  var pr;
  if (p.price !== '' && p.price != null && p.price !== 0) pr = p.price + ' 萬';
  else { var r = _parkPriceByRule(p); pr = (r === '') ? '售價待確認' : r + ' 萬（規則價）'; }
  return head + ' 號・' + (p.type || '未分類') + '・' + pr;
}
function rebuildParkSelects(){
  ['', '2', '3'].forEach(function(sfx){
    var sel = $('parkNo' + sfx);
    var cur = sel.value;
    var floor = $('parkFloor' + sfx).value;
    var others = ['', '2', '3'].filter(function(o){ return o !== sfx; })
                               .map(function(o){ return $('parkNo' + o).value; })
                               .filter(has);
    var opts = PARKS.filter(function(p){
      if (!p.available && p.no !== cur) return false;
      if (floor && p.floor !== floor) return false;
      if (others.indexOf(p.no) >= 0) return false;
      return true;
    });
    sel.innerHTML = '<option value="">請選車位編號</option>' + opts.map(function(p){
      return '<option value="'+esc(p.no)+'">'+esc(parkOptLabel_(p))+'</option>';
    }).join('');
    if (cur && opts.some(function(p){ return p.no === cur; })) sel.value = cur;
    else if (cur) { sel.value = ''; }
  });
}
/* S-16（2026-08-23 指令單1150）：車位售價自動帶入。
   第一順位取車位資料的「標價(萬)」實物值；該欄空白才退回指令單的規則
   （B1F 200／B2F 190／B3F 180，大型位 +10），並在 hint 標明這個數字是「規則推得」，
   讓現場看得出它不是表上的價。判不出層別就留空，不猜。 */
function _parkPriceByRule(p){
  var base = { 'B1F': 200, 'B2F': 190, 'B3F': 180 }[String(p.floor || '').toUpperCase()];
  if (base === undefined) return '';
  if (String(p.type || '').indexOf('大') >= 0) base += 10;
  return base;
}
function onParkNoChange(sfx){
  var v = $('parkNo' + sfx).value;
  if (v) {
    var p = null;
    for (var i = 0; i < PARKS.length; i++) if (PARKS[i].no === v) { p = PARKS[i]; break; }
    if (p) {
      $('parkFloor' + sfx).value = p.floor;
      $('parkType' + sfx).value = p.type || '';
      $('hParkNo' + sfx).textContent = '層別與型式已依車位資料自動帶入（' + p.floor + '・' + (p.type||'未分類') + '）。';
      var idx = (sfx === '' ? '1' : sfx);                       // S-16：售價自動帶入
      if (p.price !== '' && p.price != null && p.price !== 0){
        $('parkPrice' + idx).value = p.price;
        $('hParkPrice' + idx).textContent = '已依車位資料標價自動帶入 ' + p.price + ' 萬。';
      } else {
        var rule = _parkPriceByRule(p);
        $('parkPrice' + idx).value = rule;
        $('hParkPrice' + idx).textContent = rule === ''
          ? '車位資料無標價、層別也判不出定價，請回報專案經理。'
          : '車位資料無標價，依層別規則推得 ' + rule + ' 萬（非表上價，請覆核）。';
      }
      sumPark();
    }
  } else {
    var idx0 = (sfx === '' ? '1' : sfx);                        // S-16：清空編號即清售價
    $('parkPrice' + idx0).value = '';
    $('hParkPrice' + idx0).textContent = '選定車位編號後依車位資料自動帶入。';
    sumPark();
    $('hParkNo' + sfx).textContent = '直接在這裡選一個車位（每一項都寫明層別・型式・售價），選了層別／型式／售價自動帶入。';
  }
  rebuildParkSelects();
  sumPark();
}

/* ── 車位售價三格自動加總 ── */
function sumPark(){
  var s = 0, any = false;
  [1,2,3].forEach(function(i){
    var v = $('parkPrice'+i).value;
    if (has(v)) { any = true; s += nz(v); }
  });
  var out = any ? comma(s) : '';
  $('parkPrice').value = out;
  $('parkPriceEcho').value = out;
  var n = [1,2,3].filter(function(i){ return has($('parkNo'+(i===1?'':i)).value); }).length;
  if (!has($('parkCount').value) || Number($('parkCount').value) !== n) $('parkCount').placeholder = '已填 ' + n + ' 格';
  try { pkSync(); } catch(e) {}   /* 【長單_20261114_1810_12】車位格一改就重畫「還缺幾個」（onParkNoChange 的三條路最後都走 sumPark） */
  checkAll();
}
try {
  [1,2,3].forEach(function(i){
    var sfx = (i===1?'':String(i));
    $('parkPrice'+i).addEventListener('input', sumPark);
    $('parkNo'+sfx).addEventListener('change', function(){ onParkNoChange(sfx); });
    $('parkFloor'+sfx).addEventListener('change', rebuildParkSelects);
  });
  sumPark();
} catch (e) {
  // 初始化失敗也不准把後面的事件綁定一起帶走（否則按鈕會變成沒反應）
  window.onerror('車位欄初始化失敗：' + e.message, '', 0, 0);
}

hookHints();
addCard();

/* ── 送出 ── */
/* 【交接376】送出鈕還原：原本四處各抄同樣三行 */
function sbReset_(){ SUBMITTING = false; $('btnSubmit').disabled = false; $('btnSubmit').textContent = SUBMIT_LABEL; }
function payload(){
  var p = fieldsCollect_();
  p.parkPrice = String(nz($('parkPrice').value));
  p.cards = cardsValue();
  return p;
}
var SUBMITTING = false, SUBMIT_LABEL = '送出';
function markBad(ids){
  Array.prototype.forEach.call(document.querySelectorAll('.fieldbad'), function(el){ el.classList.remove('fieldbad'); });
  var first = null;
  ids.forEach(function(id){
    var el = (typeof id === 'string') ? $(id) : id; if (!el) return;
    try { var dt = el.closest('details'); if (dt) dt.open = true; } catch(e) {}   /* 手機收合的卡（如特別約定裡的徵詢）先打開，否則捲過去看不到 */
    el.classList.add('fieldbad');
    el.addEventListener('input', function h(){ el.classList.remove('fieldbad'); el.removeEventListener('input', h); });
    /* 【C12】徵詢是兩顆 radio，紅框標在「願意」：選了「不願意」紅框原本不會消。同名 radio 任一顆改了就收紅框。 */
    if (el.type === 'radio' && el.name){
      Array.prototype.forEach.call(document.querySelectorAll('input[name="' + el.name + '"]'), function(r){
        r.addEventListener('change', function h2(){ el.classList.remove('fieldbad'); r.removeEventListener('change', h2); });
      });
    }
    if (!first) first = el;
  });
  /* 【令#0928_2001】單一長頁：欄位全攤開，捲到第一個缺欄即可（不再跳步）。 */
  if (first){
    if (first.scrollIntoView) try { first.scrollIntoView({behavior:'smooth', block:'center'}); } catch(e){}
  }
}
function doSubmit(){
 try {
  if (isViewer_()){ say('fMsg','warn','檢視帳號只能看，不能送出。'); return; }   /* 令#0928_V01唯讀 */
  if (SUBMITTING) return;   // UX5：防連點
  say('fMsg','','');
  say('jsErr','','');
  var p = payload();
  var miss = [], badIds = [];
  /* 【令#0928_2001】B：收款全在這一頁必填，放行只核對、不再補（與 設定.js REQUIRED_FIELDS 同一份清單）。 */
  [['unit','戶別','unit'],
   ['buyerName','訂購人姓名','buyerName'],
   ['buyerPhone','訂購人電話','buyerPhone'],
   ['depositAmount','預付訂金金額','depositAmount'],
   ['depositMethod','收法','depositMethod'],
   ['topupDate','預補訂金日期','topupDate'],
   ['signDate','預訂簽約日期','signDate'],
   ['payDetail','付款明細','payDetail'],
   ['collectDue','代收款應收','collectDue'],
   /* 【2026-10-08 20:31 Jeffrey】代收款實收改選填（簽約當天不會有實收），空白＝尚未收 */
   ['consent','※徵詢（願意／不願意）','consentYes']].forEach(function(f){
    if (!has(p[f[0]])){ miss.push(f[1]); badIds.push(f[2]); }
  });
  var pm = p.depositMethod;
  if (pm === '刷卡' || pm === '併用'){
    var rows = Array.prototype.slice.call($('cards').children);
    if (!rows.length){ addCard(); rows = Array.prototype.slice.call($('cards').children); }
    var used = rows.filter(function(d){ return Array.prototype.some.call(d.querySelectorAll('[data-k]'), function(i){ return has(i.value); }); });
    if (!used.length) used = [rows[0]];
    var cardBad = false;
    used.forEach(function(d){
      Array.prototype.forEach.call(d.querySelectorAll('[data-k]'), function(i){
        var ok = i.dataset.k === 'last4' ? /^\d{4}$/.test(String(i.value).trim()) : has(i.value);
        if (!ok){ cardBad = true; badIds.push(i); }
      });
    });
    if (cardBad) miss.push('刷卡明細（發卡行庫／卡號末四碼／持卡人／授權碼）');
  }
  /* 【1011 18:0X Jeffrey「代收款不可能是 0」】填了 0 也擋 */
  if (has(p.collectDue) && nz(p.collectDue) <= 0){ miss.push('代收款應收不可為 0'); badIds.push('collectDue'); }
  if (pm === '支票' || pm === '併用'){
    [['chkBank','票據付款行庫'],['chkNo','支票號碼'],['chkAcct','票據帳號'],['chkDate','兌現日期']].forEach(function(f){
      if (!has(p[f[0]])){ miss.push(f[1]); badIds.push(f[0]); }
    });
  }
  if (miss.length){
    say('fMsg','err','以下必填欄位未填：' + miss.join('、'));
    try { markBad(badIds); } catch(e) {}   // UX7：標紅並捲到第一個缺欄；標紅失敗不得吃掉必填訊息
    return;
  }
  var editing = EDIT_DOC;
  var _shm = showhouseMiss_(p.unit, p.renoNeed);   /* 【Jeffrey 1017 21:46】實品屋戶裝潢類型不是實品屋：擋下（原 1011 只提醒） */
  if (_shm) { say('fMsg','err', _shm + '，請改回再送出。'); try { markBad(['renoNeed']); } catch(e) {} return; }
  /* 【單153 第 2 項】原生 confirm → 頁內視窗。確認變非同步 ⇒ 送出那一整段原封不動包成 send_，
     由下面 gyConfirm_ 的回呼叫起來（旗標、鈕字樣、call 參數、兩個回呼一字未改）。 */
  var _askMsg = (editing ? '補件重送單號 ' + editing + '：' : '') +
                '送出後戶別 ' + p.unit + ' 會暫停給其他人選用。\n狀態為「待放行」，須專案經理放行才能收訂金與簽約。\n\n確定送出？';
  var send_ = function(){
  SUBMITTING = true;
  $('btnSubmit').disabled = true;
  $('btnSubmit').textContent = '送出中…';
  call(editing ? 'api_resubmit' : 'api_submit', editing ? [TOKEN, editing, p] : [TOKEN, p], function(res){
    sbReset_();
    EDIT_DOC = null; ED_BACK = null; try { edBar_(false); } catch(e3) {}
    clearDraft(p.unit);   // 【令#0928_2001】C：送出成功才刪（只刪這一戶）
    // UX5：成功畫面大字
    var now = new Date();
    var ts = now.getFullYear() + '/' + (now.getMonth()+1) + '/' + now.getDate() + ' ' +
             now.getHours() + ':' + ('0'+now.getMinutes()).slice(-2);
    var h = '<div class="bigok"><div>' + (editing ? '已補件重送（原單 ' + esc(editing) + ' 標已重送），新單狀態「待放行」' : '已送出，狀態「待放行」') + '</div>' +
            '<div class="no">' + esc(res.docNo) + '</div>' +
            '<div class="u">戶別 ' + esc(p.unit) + '</div>' +
            '<div class="t">' + esc(ts) + '　車位 ' + (res.parkCount||0) + ' 位　銷控：' + esc(res.unitStatus||'預約') + '</div>' +
            '<div class="t">訂購主檔要等專案經理放行後才會寫入。</div>' +
            ((res.warnings && res.warnings.length) ? '<div class="w">【檢核警示，已標記但未擋下】\n・' + esc(res.warnings.join('\n・')) + '</div>' : '') +
            '</div>';
    $('fMsg').innerHTML = h;
    clearForm(true); window.scrollTo(0,0); loadUnits();
  }, function(m){
    sbReset_();
    /* 【令#0928_2001】C：失敗一律不清表單；斷線給白話，不丟英文原文 */
    var net = /NetworkError|HTTP 0|Failed to fetch|連線逾時/i.test(String(m));
    /* 【C12】撞 Google 服務並發／次數上限：原文是英文或技術字，改白話（只換畫面字，送出邏輯不變） */
    if (!net && busyQuotaMsg_(m)) m = busyQuotaMsg_(m);
    say('fMsg','err', (net ? '網路斷線／逾時，這張可能沒送出去。' : m) + '\n已填的內容都還在（草稿已存本機），' +
        (net ? '網路回來先到「我的」看有沒有這張，沒有再按一次「送出」。' : '改好再按「送出」。'));
    window.scrollTo(0,0);
    if (m.indexOf('鎖定')>=0 || m.indexOf('銷控')>=0 || m.indexOf('車位')>=0) loadUnits();
  });
  };   /* ← send_ 到此結束（【單153 第 2 項】） */
  gyConfirm_(_askMsg, function(_ok){
    if (!_ok) return;
    /* send_ 被回呼叫起來 ⇒ 下面那個外層 catch 已經罩不到它（它那一段註解講的「call 同步丟錯」情形
       照樣要還原旗標與鈕字樣），所以這裡補同一組還原，行為與外層 catch 一致。 */
    try { send_(); } catch (eS) {
      sbReset_();
      say('fMsg','err','送出前檢查發生錯誤，未送出：' + eS.message + '\n請截圖回報專案經理。');
      window.scrollTo(0,0);
    }
  }, { t: (editing ? '補件重送單號 ' + editing : '送出訂購單'), ok: '確定送出' });
 } catch (e) {
  /* 【C12】例外若發生在 SUBMITTING=true 之後（例如 call 同步丟錯），旗標與「送出中…」字樣也要還原，否則之後按送出永遠沒反應 */
  sbReset_();
  say('fMsg','err','送出前檢查發生錯誤，未送出：' + e.message + '\n請截圖回報專案經理。');
  window.scrollTo(0,0);
 }
}
/* 【長單_20261117_1210_116 第 9 項】原生 confirm → 頁內視窗（gyConfirm_，見它的註） */
$('btnClear').onclick = function(){
  gyConfirm_('清空整張表單？（這一戶已暫存的草稿一併刪除' + (EDIT_DOC ? '，並取消補件重送' : '') + '）',
    function(ok){ if (!ok) return; EDIT_DOC = null; clearDraft(); clearForm(false); },
    { t: '清空整張表單', ok: '清空' });
};
function clearForm(keepMsg){
  FIELDS.forEach(function(k){ $(k).value=''; });
  ['buyerName','buyerPhone'].forEach(function(id){ $(id).classList.remove('auto'); });   /* 【令#0929_1854 D】客戶頁帶入的黃底不留到下一單 */
  $('unitBld').value=''; rebuildUnitSelects('');   // B1 兩層選擇一併歸零
  for (var i=1;i<=7;i++) $('sp'+i).checked = false;
  $('idCopy2').checked = false; $('sentScrivener').checked = false;                  // D3
  ['consentYes','consentNo'].forEach(function(id){ $(id).checked = false; });
  $('cards').innerHTML=''; addCard();
  var td = new Date();   /* 【令#0928_2001】清空後訂購日回今天，兩個日期照 E3 自動帶 */
  $('orderDate').value = td.getFullYear() + '-' + ('0'+(td.getMonth()+1)).slice(-2) + '-' + ('0'+td.getDate()).slice(-2);
  rebuildParkSelects();
  sumPark();
  ['hOrderDate','hChkDate','hTopupDate','hSignDate','hHousePrice','hParkPrice','hTotalPrice','hDeposit']
    .forEach(function(h){ $(h).textContent=''; });
  $('hOrderDate').textContent = roc($('orderDate').value);
  $('sixMsg').innerHTML='';
  if (!keepMsg) say('fMsg','','');
  try {   /* 《2120》：清空要連四步化自己加的狀態一起清，否則下一單會沿用上一單的痕跡 */
    ['buyer','co'].forEach(function(pfx){
      if (!$(pfx + 'City')) return;
      $(pfx + 'City').value = ''; addrAreas_(pfx);
      $(pfx + 'Road').value = ''; $(pfx + 'Rest').value = ''; $(pfx + 'Addr').value = '';
    });
    SIX_DIRTY = {};
    $('pkBlk2').style.display = 'none'; $('pkBlk3').style.display = 'none'; pkSync();
    ['topupDate','signDate'].forEach(function(id){ $(id).value = ''; });
    totalAuto(); milestoneAuto(); if (PAY_VIZ_) PAY_VIZ_();
    bdRender_();
    drawDraftBox_(null);
  } catch(e) {}
}

/* ── 我的訂單 ── */
/* 《指令單_2100》第一節：顏色照圖例——訂購／補足黃、簽約紅、可售綠、保留(退)灰。
   上色吃後端算好的 `stage`（_orderFlags_ 由訂購主檔實際簽約日期判），
   前端**不再自己從狀態推階段**——那會變成第二份口徑。取不到 stage 才退回看狀態。 */
function stateTag(o){
  var stg = (o && typeof o === 'object') ? (o.stage || o.state) : o;
  var st  = (o && typeof o === 'object') ? o.state : o;
  var map = { '待放行':'pend', '訂購':'pend', '簽約':'sign', '駁回':'rej', '退':'ret', '退戶':'ret', '有效':'act' };
  var c = map[stg] || 'ret';
  var txt = (stg === '退' || st === '退戶') ? '退' : (stg === '訂購' || stg === '簽約' ? stg : st);
  /* 【令#0930_1228】待放行的測驗單照列（會鎖戶），後端帶 drill:true ⇒ 加標「演練」 */
  return '<span class="tag '+c+'">'+esc(txt)+'</span>' + drillTag_(o);
}
function drillTag_(o){ return (o && o.drill) ? ' <span class="tag ret">演練</span>' : ''; }
/* ── 【長單_20261116_1655_88】「我的」頁畫面整理共用小工具 ──────────────────────
 * Jeffrey 同一頁講了四次（11/14 排版、11/15 12:58 太多資訊、11/15 19:38 亂糟糟的文字、11/16 16:50 都沒有優化）。
 * 總原則（1310_44 那把尺）：畫面上不得出現未整理的原始字串——「｜」「・」串成的一長段、檔名原文、
 * 內部編號、「主檔第 N 列」、秒級時間戳。
 * 紅線：**只改顯示**。不動資料、不動任何計算、不動 api 回傳內容、不刪任何按鈕。
 * 下面每一支都是純文字／HTML 加工，拿不到預期格式一律原樣退回（寧可照舊，不要畫出錯的東西）。 */
function mdDay_(s){                       /* 2026-11-12 18:11:37 → 11/12；只留到日期（單 1655_88 第 4 條） */
  var m = /(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/.exec(String(s || ''));
  return m ? (('0' + m[2]).slice(-2) + '/' + ('0' + m[3]).slice(-2)) : String(s || '');
}
function mdDayTime_(s){                   /* 2026-11-13 18:43:02 → 11/13 18:43；給「上次產生」用，不留秒 */
  var m = /(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})[ T](\d{1,2}):(\d{2})/.exec(String(s || ''));
  return m ? (('0' + m[2]).slice(-2) + '/' + ('0' + m[3]).slice(-2) + ' ' + ('0' + m[4]).slice(-2) + ':' + m[5]) : mdDay_(s);
}
function mdStTag_(st){                    /* 狀態字 → 標籤（不再混在一長串「・」句子裡） */
  st = String(st || '').trim(); if (!st) return '';
  var cls = /退件|失敗|駁回/.test(st) ? 'ret' : (/已請款|已核|完成|全過/.test(st) ? 'ok' : 'p');
  return '<span class="tag ' + cls + '">' + esc(st) + '</span>';
}
function mdNum_(v){                       /* 數字靠右、等寬；拿不到數字就原樣 */
  var s = String(v == null ? '' : v).replace(/,/g, '');
  return (s !== '' && !isNaN(Number(s))) ? '<span class="mdnum">' + esc(Number(s).toLocaleString()) + '</span>' : esc(String(v == null ? '' : v));
}
/* ══ 【長單_20261121_1520_180 第 1 件】重畫不要把人已經做過的操作吃掉 ══════════════
 * 實況（長單176 回報「按鈕按不到卡了三趟」逐字寫明）：「我的」頁的卡片是 innerHTML 整塊重寫，
 *   而非同步呼叫一支一支回來、每一支回來就重畫自己那一塊（開頁那幾秒就有好幾次）。
 *   `<details>` 重畫後回到 HTML 寫死的預設值 ⇒ **剛攤開的卡自己闔上**：
 *   ・演練摺疊（mdFold_）與經理的「已退回 N 張」摺疊：預設收合 ⇒ 一律收回去
 *   ・成交客戶那一戶（.mu）：只有 MYU_OPEN_ 記住的**那一戶**會重新寫 open ⇒ 攤開第二戶就被收掉
 *   176 的機器人三趟按不到摺疊裡的鈕、真人「點開一戶正要按，卡自己闔上」都是這一件事。
 * 修法：重畫前把「人的操作狀態」抄下來，重畫後貼回去。**只動這三樣**：
 *   ① 每個 <details> 的開合　② 焦點欄位的值與游標位置（且只在它真的被重畫掉時才還原）　③ 捲動位置
 *   資料、金額、API、寫入一個字都沒碰；HTML 結構也沒改（只多讀／多寫 .open 與 .value）。
 * 鑰匙（重畫前後認得出同一顆 details／欄位）：id ＞ data-muno（單號）＞ data-fold（摺疊名）＞ 在 box 內的序號。
 *   序號是備援：有鑰匙的優先，順序變了也不會錯貼。 */
function uiKeyOf_(el){
  try {
    if (!el) return '';
    if (el.id) return '#' + el.id;
    var d = el.dataset || {};
    if (d.muno) return 'muno:' + d.muno;
    if (d.fold) return 'fold:' + d.fold;
  } catch(e){}
  return '';
}
function uiKeep_(box){
  var st = { k: {}, idx: [], focus: null, sy: 0 };
  try {
    if (!box) return st;
    st.sy = window.pageYOffset || document.documentElement.scrollTop || 0;
    var ds = box.querySelectorAll('details');
    for (var i = 0; i < ds.length; i++){
      var key = uiKeyOf_(ds[i]);
      if (key) st.k[key] = !!ds[i].open;
      st.idx.push({ key: key, open: !!ds[i].open });
    }
    var a = document.activeElement;
    if (a && a !== document.body && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName || '')){
      st.focus = { key: uiKeyOf_(a), el: a, v: a.value,
                   s: (typeof a.selectionStart === 'number' ? a.selectionStart : null),
                   e: (typeof a.selectionEnd === 'number' ? a.selectionEnd : null) };
    }
  } catch(e){}
  return st;
}
function uiRestore_(box, st){
  try {
    if (!box || !st) return;
    var ds = box.querySelectorAll('details');
    for (var i = 0; i < ds.length; i++){
      var key = uiKeyOf_(ds[i]), want;
      if (key && st.k[key] !== undefined) want = st.k[key];
      else if (!key && st.idx[i] && !st.idx[i].key) want = st.idx[i].open;
      else continue;
      /* 只「開回來」，不主動關：重畫後預設是關的，人自己關掉的那一顆本來就是關的
         ⇒ 不會把 MYU_OPEN_ 那一戶（重畫時已寫 open）又關掉。 */
      if (want && !ds[i].open) ds[i].open = true;
    }
    /* 焦點欄位：只有「它真的被重畫掉了（已不在文件裡）」才還原——還在的（例如 #meUnitsQ
       在 box 外面，innerHTML 根本沒碰它）一個字都不要動，免得把人正在打的字又寫一次。 */
    var f = st.focus;
    if (f && f.el && !document.body.contains(f.el) && f.key){
      var el = null;
      if (f.key.charAt(0) === '#') el = document.getElementById(f.key.slice(1));
      else if (f.key.indexOf('muno:') === 0) el = box.querySelector('[data-muno="' + f.key.slice(5).replace(/"/g, '') + '"]');
      else if (f.key.indexOf('fold:') === 0) el = box.querySelector('[data-fold="' + f.key.slice(5).replace(/"/g, '') + '"]');
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || '')){
        if (el.value !== f.v) el.value = f.v;
        try { el.focus(); if (f.s !== null && el.setSelectionRange) el.setSelectionRange(f.s, f.e); } catch(e2){}
      }
    }
    if (st.sy && Math.abs((window.pageYOffset || 0) - st.sy) > 2){ try { window.scrollTo(0, st.sy); } catch(e3){} }
  } catch(e){}
}
/** 會被整塊重畫的卡片一律走這一支：抄下來 → 重畫 → 貼回去。 */
function uiHTML_(id, html){
  var box = (typeof id === 'string') ? document.getElementById(id) : id;
  if (!box){ return; }
  var st = uiKeep_(box);
  box.innerHTML = html;
  uiRestore_(box, st);
}
/* 演練列收進一列「演練資料（N 筆）」，預設收合（單 1655_88 第 3 條）。
   用原生 <details>：不必自己接事件，鍵盤也打得開；展開後整段淡色底（CSS .mdfold）。
   不分環境一律收：ENV_NAME（設定.js:10）在測試版與正式版都是常數 '正式'，前端沒有任何
   可靠的環境判別可用（ME.env 也是同一顆常數）⇒ 與其靠一個永遠為真的判斷，不如一律收合，
   兩個環境看到的版面也才一致。資料一筆都沒少，點開就看得到。 */
/* 【長單 1812_93】第三、四個參數接上（原本 what 宣告了沒用）：
   what＝量詞，客戶總表要的是「演練資料（3 位）」，單據類照舊「筆」（不給就是「筆」＝既有呼叫端行為一個字沒變）；
   open＝預設展開（只有客戶總表「篩選中」那一種情形給 true，避免打了字卻看到空白）。 */
/* 【長單180 第 1 件】第五個參數 key＝這一顆摺疊的名字，寫成 data-fold 讓 uiKeep_／uiRestore_
   在重畫前後認得出是同一顆（不給 key 就退回「在 box 內的序號」那條備援路，行為與改前相同）。 */
function mdFold_(rowsHtml, n, what, open, key){
  if (!n) return '';
  /* 【交接341】這一顆的輸出一個字沒改（_長單2_1812_93/驗收_客戶總表演練收合_1812.mjs 把整串寫死比對）；
     「不顯示給使用者」靠 前端_index.html 的 CSS 認 data-fold 結尾是 drill 那幾顆（myu-drill／cli-drill／admin-drill），
     只隱藏顯示：列照舊畫進頁內，querySelector 與既有治具都查得到，伺服器一格沒濾。 */
  return '<details class="mdfold"' + (open ? ' open' : '') + (key ? ' data-fold="' + esc(key) + '"' : '') + '><summary>演練資料（' + n + ' ' + (what || '筆') + '）</summary><div class="mdfoldbox">' + rowsHtml + '</div></details>';
}
/* 【交接257 UI 去噪】收合一段，summary 的字自己給（mdFold_ 的字寫死「演練資料」）。空的不畫；key＝data-fold（重畫後記得開合）。 */
function mdMore_(html, label, key){
  return html ? '<details class="mdfold" data-fold="' + esc(key) + '"><summary>' + esc(label) + '</summary><div class="mdfoldbox">' + html + '</div></details>' : '';
}
/* 【交接341】次要卡（請款＋零用金、表單、來客名單）預設收合：點卡標題那一行開合。
   只加／去一個 class（.mdopen），卡、標題、裡面每一個元素都還在頁內，資料流與 api 一個字沒動。
   mdsec 在這裡掛、不寫進 前端_index.html 的 class：225 治具 F10a 把 `<div class="card mgr" id="mgForms"…>` 整串寫死比對。 */
['mgPayCard', 'mgForms', 'meCli'].forEach(function(id){ var c = document.getElementById(id); if (c) c.classList.add('mdsec'); });
document.addEventListener('click', function(e){
  var h = (e.target && e.target.closest) ? e.target.closest('#vMe .card.mdsec > h2') : null;
  if (h && h.parentNode) h.parentNode.classList.toggle('mdopen');
});
/* ══ 【長單_20261117_1851_133 第三件】「我的」頁 9 塊 → 5 塊的三支小工具 ════════════════
 * 剩下的 5 塊＝搜尋｜今天要處理｜請款｜本月獎金｜客戶總表。
 * 這三支只動版面歸屬與顯示，資料流、api、寫入值一個字都沒改。 */
var MG_PAYTAB_ = '';
/* ⑤ 請款那一塊的三個分頁籤：一次只顯示一個分頁，籤上標 on。
      三張原卡（#mgSplit／#mgClaim／#mgAdmin）都還在頁內，只是同時最多一張在畫面上。 */
/* 【長單_20261118_0255_142 第三件1】拆款單／請款兩個分頁從外面拿掉（內容搬進「成交客戶」那一戶的展開區），
   這一塊只剩經理才需要的 行政請款＋產生本月合併單 ⇒ 分頁籤沒有了，恆顯示 #mgAdmin。
   #mgSplit／#mgClaim 兩個容器**留在頁內**（既有 loadSplitList_／loadClaimList_ 仍往裡面寫、
   回歸 R7-20／R7-33／R7-34 也 querySelector 它們），只是永遠 display:none，不佔畫面。 */
function mgPayTab_(id){
  id = 'mgAdmin';
  MG_PAYTAB_ = id;
  ['mgSplit','mgClaim','mgAdmin'].forEach(function(k){ var e = document.getElementById(k); if (e) e.style.display = (k === id) ? '' : 'none'; });
  try {
    Array.prototype.slice.call(document.querySelectorAll('#mgPayTabs [data-paytab]')).forEach(function(bt){
      bt.className = (bt.dataset.paytab === id) ? 'on' : '';
    });
  } catch(e) {}
}
/* ④ 「常用」只有「合約」一列 ⇒ 把 #meRows 整顆搬進「今天要處理」當最後一列，原本那張空卡收起來。
      搬的是**同一顆元素**（onclick 綁在它身上），所以事件、資料、進頁的路一條都沒變。 */
function meMergeFav_(){
  var rows = document.getElementById('meRows'), now = document.getElementById('meNow'), fav = document.getElementById('meFav');
  if (!rows || !now) return;
  if (rows.parentNode !== now) now.appendChild(rows);
  if (fav) fav.style.display = 'none';
}
/* ⑧ 「我的」頁的長句說明收進 ⓘ：**字留在原地**（textContent 不動 ⇒ 既有判準照舊命中），只加 .tipped 不佔畫面一行。
      與 132 填單頁 foldHints() 同一套機制（.ihelp＋TIPBOX）；ⓘ 掛在 data-tiphost 指的元素，沒指就掛在自己的父層。 */
function meTip_(root){
  root = root || document.getElementById('vMe');
  if (!root) return;
  tipInit_();
  Array.prototype.slice.call(root.querySelectorAll('.mehint')).forEach(function(h){
    if (h.dataset.tipped === '1') return;
    var txt = String(h.textContent || '').trim();
    if (!txt) return;
    h.dataset.tipped = '1'; h.dataset.tip = txt; h.classList.add('tipped');
    var host = (h.dataset.tiphost && document.getElementById(h.dataset.tiphost)) || h.parentNode;
    if (!host) return;
    var i = document.createElement('span');
    i.className = 'ihelp'; i.textContent = 'i'; i.dataset.tipfor = '1';
    var show = function(){ tipShow_(i, String(h.dataset.tip || h.textContent || '').trim()); };
    i.onmouseenter = show; i.onclick = show;
    i.onmouseleave = tipHide_;
    host.appendChild(i);
  });
}
/* 【1655_88 第 8 條】空的區塊不要各佔一張大卡：卡片內容只剩一句「尚無／沒有…」時，
   把整張卡收成一行（標題與那句話同一行、去掉大留白）。
   **只加 class、不設 display:none**——元素一律留在頁內查得到（R7-20 要 querySelector 到
   #mgAdmin／#mgAdminBox；真把卡藏起來那一項會變紅，而且使用者也會以為功能不見了）。 */
function mdTidy_(){
  try {
    ['mgPend','mgSplit','mgClaim','mgAdmin','mgBonus','meCli'].forEach(function(id){
      var card = $(id); if (!card) return;
      var 有料 = card.querySelector('.lrow, table, .mdfold, form');
      card.classList[有料 ? 'remove' : 'add']('mdempty');
    });
  } catch(e){}
  /* 【長單_20261117_1851_133 第三件】每次重畫完順手把新寫進來的長句說明收進 ⓘ（已收過的不會再收一次）。 */
  try { meTip_(); } catch(e){}
}
/* 把一組列依 drill 分流後各自畫出來：真資料永遠在外面，演練收進摺疊列。 */
/* 【長單180 第 1 件】第三個參數 key 傳給 mdFold_ 當 data-fold（不給＝行為與改前相同）。 */
function mdSplitDraw_(list, draw, key){
  list = list || [];
  var real = [], dr = [];
  list.forEach(function(o){ (o && o.drill ? dr : real).push(o); });
  return (real.map(draw).join('') || '') + mdFold_(dr.map(draw).join(''), dr.length, '', false, key);
}
/* 班表那格（1655_88 第 1 條）：主表存的是代碼（「班」「休」「—」），原樣印到畫面上就成了
   「今天班表　班」這種半句話。代碼照原值讀，只在顯示時翻成人話。
   null＝api_shift 還沒回來 ⇒ 回空字串讓那一列先不出現（絕不先寫「沒排班」騙人）；
   ''／'—'＝查得到人但今天沒班 ⇒ 「今天沒排班」；其他代碼不認得就原樣加後綴，不吃掉資訊。 */
function mdShift_(s){
  if (s === null || s === undefined) return '';
  s = String(s).trim();
  if (s === '' || s === '—' || s === '-') return '今天沒排班';
  if (s === '班') return '今天有班';
  if (s === '休') return '今天休假';
  return s;
}
/* 車位「B3-29 180」＝編號＋價金黏在一起（2055_20 第 4 條）：顯示層拆兩欄，拆不開就原樣。 */
function mdCar_(v){
  var m = /^(\S+)\s+([\d,]+)$/.exec(String(v || '').trim());
  return m ? { no: m[1], price: m[2] } : { no: String(v || ''), price: '' };
}
function rowsTable(list, admin, limit){
  if (!list.length) return '<div class="mini">目前沒有資料。</div>';
  /* 《指令單_2100》一之6：全部單據預設只列最近 N 筆。_bookRows 已 reverse()＝新的在前。
     被截掉幾筆要印出來——**不得靜靜少列**（規章：沒有無聲的上限）。 */
  var total = list.length, cut = 0;
  if (limit && total > limit){ list = list.slice(0, limit); cut = total - limit; }
  /* 【C14】P8 放行頁（admin）手機 390 寬改卡片式：同一份資料另畫一組卡片，CSS 依螢幕寬切換（≤600px 顯示卡片、寬螢幕維持表格）。
     兩組按鈕的 data-* 完全相同，vAdmin 的點擊委派（closest('button')）不分表格或卡片，放行／駁回／撤銷流程一行未改。 */
  var h = '<div'+(admin?' class="rt-wide"':'')+' style="overflow-x:auto"><table><tr><th>單號</th><th>戶別</th><th>訂購人</th>'+
          (admin?'<th>業務</th>':'')+'<th>總價(萬)</th><th>狀態</th><th>建立</th><th></th></tr>';
  var cards = '';
  list.forEach(function(o){
    var flags = [];
    if (o.sixMismatch) flags.push('六格不符');
    if (o.dateBad) flags.push('日期異常');
    var stHtml = stateTag(o)+
           (flags.length?'<div class="mini" style="color:#b26a00">⚠ '+flags.join('／')+'</div>':'')+
           (o.rejectReason?'<div class="mini" style="color:#8c1a20">'+esc(o.rejectReason)+'</div>':'');
    var btns = rowBtns_(o, admin);
    h += '<tr><td>'+esc(o.docNo)+'</td><td>'+esc(o.unit)+'</td><td>'+esc(o.buyer)+'</td>'+
         (admin?'<td>'+esc(o.agentName)+'</td>':'')+
         '<td>'+(o.total===''?'':comma(o.total))+'</td>'+
         '<td>'+stHtml+'</td><td class="mini">'+esc(o.created)+'</td><td>'+btns+'</td></tr>';
    if (admin)
      cards += '<div class="rcard"><div class="rc-top"><b class="rc-unit">'+esc(o.unit)+'</b> '+stHtml+'</div>'+
               '<div class="rc-kv"><span>訂購人</span><b>'+esc(o.buyer)+'</b></div>'+
               '<div class="rc-kv"><span>業務</span><b>'+esc(o.agentName)+'</b></div>'+
               '<div class="rc-kv"><span>單號</span><b>'+esc(o.docNo)+'</b></div>'+
               '<div class="rc-kv"><span>總價</span><b>'+(o.total===''?'—':comma(o.total)+' 萬')+'</b></div>'+
               '<div class="rc-kv"><span>建立</span><b style="font-weight:var(--fw-normal)">'+esc(o.created)+'</b></div>'+
               (btns?'<div class="rc-btns">'+btns+'</div>':'')+'</div>';
  });
  h += '</table></div>';
  if (admin) h += '<div class="rt-cards">'+cards+'</div>';
  if (cut) h += '<div class="mini">另有 ' + cut + ' 筆較早的單據未列（共 ' + total + ' 筆），按「顯示全部」展開。</div>';
  return h;
}
/* 【C14】P8 每列的動作鈕（表格與卡片共用同一段，原本寫在 rowsTable 迴圈裡，內容未改） */
function rowBtns_(o, admin){
  var h = '';
  // A4 退回補件：業務端駁回單可帶回原內容補正重送
  if (o.resentTo) h += '<span class="mini">已重送→' + esc(o.resentTo) + '</span>';   /* 【令#20261010_1040】原單已重送：不再給補件重送鈕 */
  else if (!admin && o.state === '駁回')
    h += '<button class="btn" style="padding:var(--space-4) var(--space-8);font-size:var(--fs-body)" data-ed="'+esc(o.docNo)+'">補件重送</button>';
  if (!admin && o.state === '有效')   /* 【16:13 Jeffrey 對保銀行業務追】業務填自己單的對保資料 */
    h += '<button class="btn sec" style="padding:var(--space-4) var(--space-8);font-size:var(--fs-body)" data-loan="'+esc(o.docNo)+'">客戶資料</button>';
  // B4：放行／駁回拉開距離、駁回退為次要樣式（誤按事故 B20260815-02）；駁回另有二次確認
  if (admin && o.state === '待放行')
    h += '<button class="btn" style="padding:var(--space-4) var(--space-8);font-size:var(--fs-body)" data-ap="'+esc(o.docNo)+'">放行</button>'+
         '<span style="display:inline-block;width:28px"></span>'+
         '<button class="btn sec" style="padding:var(--space-4) var(--space-8);font-size:var(--fs-body);opacity:.75" data-rj="'+esc(o.docNo)+'" data-unit="'+esc(o.unit)+'">駁回</button>';
  // 2026-08-15 缺口修補：放行不是單行道——有效單可撤銷退回（僅 M01 看得到；rowsTable 只在 admin 檢視傳 true）
  if (admin && o.state === '有效')
    h += '<button class="btn sec" style="padding:var(--space-4) var(--space-8);font-size:var(--fs-body)" data-rv="'+esc(o.docNo)+
         '" data-unit="'+esc(o.unit)+'" data-parks="'+esc(o.parks||'')+'">撤銷退回</button>';
  return h;
}
/* ── 今日待辦（《指令單_2100》第三節 A）────────────────────────────
 * 業務登入「我的訂單」就看到，**不推 LINE**（令文明寫）。
 * 資料與 Jeffrey 的戰情列第二行、17:40 LINE 日報「◆今日要盯」同一支
 * `GYTools.watchToday()`，站3 只負責畫。取不到就整張卡收起來，不擋我的訂單。
 * 「點列帶入該單」：本頁下方就是該業務的訂單清單，點列即捲到那一戶並標黃，
 *   不另開頁面——業務要的是「哪一戶要處理」，不是再跳一次。
 */
function todoRowsHtml(items){
  if (!items.length) return '<div class="mini">今天沒有到期或逾期的待辦。</div>';
  var ORDER = { '逾期':0, '簽約日':1, '三日內':2, '未送刻':3, '雙證件':4, '待放行':5 };
  var LABEL = { '逾期':'款項逾期', '三日內':'款項 3 日內到期', '簽約日':'簽約日將至',
                '未送刻':'代刻印章未送刻', '雙證件':'雙證件未收', '待放行':'待放行' };
  items = items.slice().sort(function(a,b){
    var ra = ORDER[a['類']] == null ? 9 : ORDER[a['類']];
    var rb = ORDER[b['類']] == null ? 9 : ORDER[b['類']];
    if (ra !== rb) return ra - rb;
    var da = (a['差幾天'] === '' || a['差幾天'] == null) ? 9999 : a['差幾天'];
    var db = (b['差幾天'] === '' || b['差幾天'] == null) ? 9999 : b['差幾天'];
    return da - db;
  });
  var h = '';
  items.forEach(function(x){
    var d = x['差幾天'];
    var red = (d !== '' && d != null && d < 0) || x['類'] === '背景沒做完';   /* 【交接261續1】背景後續失敗：紅底 */
    /* 「戶別｜事項｜期限｜差幾天」——沒有期限的事項（代刻／雙證件）就不印那兩格，
       印「—｜—」只是把版面填滿，讀的人還要多看兩眼才知道是空的。 */
    var seg = ['<b>' + esc(x['戶別']) + '</b>'];
    seg.push(x['類'] === '雙證件' ? esc(x['期別'] || '雙證件未收')
                                  : esc(LABEL[x['類']] || x['類']) +
                                    (x['期別'] && x['類'] !== '未送刻' ? '（' + esc(x['期別']) + '）' : ''));
    if (x['期限']) seg.push(esc(x['期限']));
    if (d !== '' && d != null) seg.push(d < 0 ? ('已逾 ' + (-d) + ' 天') : ('剩 ' + d + ' 天'));
    h += '<div class="chk" data-todo="' + esc(x['戶別']) + '" style="cursor:pointer;border-bottom:1px solid var(--line);padding:var(--space-4) 0;margin:0' +
         (red ? ';background:#fdecec' : '') + '">' + seg.join('｜') + drillTag_(x) + '</div>';
  });
  return h;
}
function loadTodo(){
  $('todoBox').innerHTML = '載入中…';
  call('api_todayTodo', [TOKEN], function(r){
    if (!r || !r.ok){ $('todoCard').style.display = 'none'; return; }
    $('todoCard').style.display = '';
    var n = (r.items || []).length;
    /* 首行：M01 看的是「今日要盯」那串（與戰情列第二行同字串）；
       業務看的是自己這一份的件數——把 Jeffrey 的四格數字印給業務看，
       只會讓他以為「無」是說他沒事做（實際下面列著兩件）。
       r.line 已由後端組好，這裡不再另外加標籤。 */
    $('todoBox').innerHTML =
      '<div class="mini" style="margin-bottom:var(--space-4)">' +
      (r.isAdmin ? esc(trackLabel_(stripDrill_(r.line)))
                 : ('今日 ' + n + ' 件')) + '</div>' +
      todoRowsHtml(r.items || []);
  }, function(){ $('todoCard').style.display = 'none'; });
}
$('vMine').addEventListener('click', function(e){
  var t = e.target.closest ? e.target.closest('[data-todo]') : null; if (!t) return;
  var unit = t.dataset.todo;
  var cells = $('mineBox').querySelectorAll('td');
  for (var i = 0; i < cells.length; i++){
    if (String(cells[i].textContent).trim() === unit){
      var tr = cells[i].parentNode;
      tr.style.background = '#fff8e6';
      tr.scrollIntoView({ block: 'center' });
      return;
    }
  }
});
function loadMine(){
  try { meFindFold_(); } catch(e) {}   /* 【長單_20261117_0755_112 第 7 項】三個舊搜尋入口收起來（併到頁面上方那一個） */
  $('mineBox').innerHTML = '載入中…';
  call('api_myOrders', [TOKEN], function(list){
         $('mineBox').innerHTML = rowsTable(list, false);
         roadListFrom_(list);          // 《2120》：路／街建議清單取自本人既有訂單地址
       },
       function(m){ $('mineBox').innerHTML = '<div class="msg err">'+esc(m)+'</div>'; });
}
/* 1700 追款循環：清單＋回填（業務只見自己的；提醒對象＝業務，系統不對客戶發訊息） */
function remTable(rows, adminView){
  if (!rows.length) return '<div class="mini">目前沒有' + (adminView ? '未收款項' : '需要追的款項') + '。</div>';
  var h = '<div style="overflow-x:auto"><table><tr><th>戶別</th><th>期別</th><th>應收(萬)</th><th>期限</th><th>提醒</th><th>聯絡次數</th><th>上次未繳原因</th><th>預計繳款日</th>' +
          (adminView ? '<th>業務</th><th>最近追蹤</th>' : '<th></th>') + '</tr>';
  rows.forEach(function(x){
    var tag = x.alert ? ('<span style="color:#b26a00;font-weight:bold">' + esc(x.alert) + (x.bounced ? '（已跳票一次）' : '') + '</span>') : '<span class="mini">—</span>';
    if (x.overdueDays > 0) tag += '<div class="mini" style="color:#8c1a20">已超過 ' + x.overdueDays + ' 天</div>';
    h += '<tr><td>' + esc(x.unit) + '</td><td>' + esc(x.item) + '</td><td>' + (x.amt === '' ? '' : comma(x.amt)) + '</td>' +
         '<td class="mini">' + esc(x.due || '未排期') + '</td><td>' + tag + '</td>' +
         '<td>' + x.trackCount + ' 次</td><td class="mini">' + esc(x.reason || '—') + '</td><td class="mini">' + esc(x.expect || '—') + '</td>' +
         (adminView ? '<td>' + esc(x.agent) + '</td><td class="mini">' + esc(x.lastTrack || '—') + '</td>'
                    : '<td><button class="btn sec" style="padding:var(--space-4) var(--space-8);font-size:var(--fs-body)" data-tr="' + esc(x.unit) + '|' + esc(x.item) + '">填寫聯絡結果</button></td>');
    h += '</tr>';
  });
  return h + '</table></div>';
}
/* ── 追款一戶一行（《指令單_2100》第一節 3）───────────────────────────
 * 舊版把《繳款追蹤》15 列原樣攤開，其中 9 列是用印／完稅／銀貸——**都還沒排期**，
 * 現在什麼也做不了，卻佔掉放行頁大半個屏。
 * 新版：一戶一行，只列「逾期」與「7 日內到期」；點戶別展開該戶全部期別（含未排期）。
 * 桶別是後端 `api_payReminders` 分好的（`x.bucket`），畫面不自己再切一次界線。
 */
function loadReminders(){
  call('api_payReminders', [TOKEN], function(r){
    var mine = (r.rows || []).filter(function(x){ return x.alert; });
    /* 【C12】回填成功後會重抓清單：原本整格重畫把「已存入（第 N 次）」那行一起洗掉，業務看不到回饋。只保留成功訊息，不保留表單。 */
    var keep = $('trForm') && $('trForm').querySelector('.msg.ok') ? $('trForm').innerHTML : '';
    $('remBox').innerHTML = remTable(mine, false) + '<div id="trForm">' + keep + '</div>';
  }, function(m){ $('remBox').innerHTML = '<div class="msg err">' + esc(m) + '</div>'; });
}
/* 指令單1625 D3：代刻印章／雙證件待辦。逾期未送刻整列跳紅，與追款提醒同區。 */
function sealTable(rows, adminView){
  if (!rows.length) return '<div class="mini">目前沒有代刻或雙證件待辦。</div>';
  var h = '<div style="overflow-x:auto"><table><tr><th>單號</th><th>戶別</th><th>訂購人</th><th>簽約日</th>' +
          '<th>代刻</th><th>送刻期限</th><th>倒數</th><th>雙證件</th>' + (adminView ? '<th>業務</th>' : '') + '</tr>';
  rows.forEach(function(x){
    var red = x.red ? ' style="background:#fdecec"' : '';
    var lv = !x.level ? '<span class="mini">—</span>'
           : (x.red ? '<span style="color:#8c1a20;font-weight:bold">逾期未送刻</span>'
                    : '<span style="color:#b26a00">' + esc(x.level) + '</span>');
    var cnt = (x.daysLeft === '' || x.daysLeft === null) ? '—'
            : (x.daysLeft < 0 ? ('已逾 ' + (-x.daysLeft) + ' 天') : ('尚餘 ' + x.daysLeft + ' 天'));
    var id2 = (x.idCopy2 ? '影本已收' : '<span style="color:#8c1a20">影本未收</span>') + '／' +
              (x.sentScrivener ? '已傳代書' : '<span style="color:#8c1a20">未傳代書</span>');
    h += '<tr' + red + '><td>' + esc(x.docNo) + drillTag_(x) + '</td><td>' + esc(x.unit) + '</td><td>' + esc(x.cust) + '</td>' +
         '<td class="mini">' + esc(x.signDate || '未填') + '</td><td>' + lv + '</td>' +
         '<td class="mini">' + esc(x.deadline || '—') + '</td><td class="mini">' + cnt + '</td>' +
         '<td class="mini">' + id2 + '</td>' + (adminView ? '<td>' + esc(x.agent) + '</td>' : '') + '</tr>';
    if (x.note) h += '<tr' + red + '><td colspan="' + (adminView ? 9 : 8) + '" class="mini">' + esc(x.note) + '</td></tr>';
  });
  return h + '</table></div>';
}
/** 【單 132】代刻／雙證件小節的顯示開關（元素不在就什麼都不做：業務頁用的是別的容器）。 */
function sealSubViz_(on){ var e = $('aSealSub'); if (e) e.style.display = on ? '' : 'none'; }
function loadSealTodos(boxId, adminView){
  call('api_sealTodos', [TOKEN], function(r){
    /* 【長單_20261115_1538_45 嚴重1 ③】工作日年度表只剩 6 個月（或已過期）時在經理頁顯示一行提醒。
       117 年（2028）辦公日曆表官方尚未公告，不自己編 ⇒ 用這一行提醒人去補。業務頁不顯示（不是他們要做的事）。 */
    var cal = (adminView && r && r.calNote) ? '<div class="msg err">⚠ ' + esc(r.calNote) + '</div>' : '';
    $(boxId).innerHTML = cal + sealTable(r.rows || [], adminView);
    /* 【長單_20261117_1850_132】經理控台的代刻／雙證件：沒有待辦就整塊不顯示（有待辦才出現，掛在「收款」下面）。
       年度工作日表那一行提醒（calNote）也算待辦 ⇒ 有它就要露出來，不然提醒等於沒發。 */
    sealSubViz_(((r && r.rows) || []).length > 0 || !!cal);
  }, function(m){ $(boxId).innerHTML = '<div class="msg err">' + esc(m) + '</div>'; sealSubViz_(true); });
}
$('vMine').addEventListener('click', function(e){
  var b = e.target.closest('button'); if (!b || !b.dataset.tr) return;
  var kk = b.dataset.tr.split('|'), u = kk[0], it = kk[1];
  var opts = ['貸款未核', '資金調度中', '出國', '家人未決', '聯絡不上'];
  $('trForm').innerHTML =
    '<div class="card"><b>填寫聯絡結果：' + esc(u) + '／' + esc(it) + '</b>' +
    '<label>未繳原因（可自由填）</label><input id="trReason" list="trReasonList" autocomplete="off">' +
    '<datalist id="trReasonList">' + opts.map(function(v){ return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>' +
    '<label>預計繳款日（問到大約時間才填；有值即改為到期前提醒）</label><input id="trExpect" type="date">' +
    '<label>這次問到什麼（必填）</label><input id="trNote" autocomplete="off">' +
    '<div style="margin-top:var(--space-8)"><button class="btn" id="trGo">存入追蹤紀錄</button></div></div>';
  $('trGo').onclick = function(){
    if (isViewer_()){ gyAlert_('檢視帳號只能看，不能送出。'); return; }   /* 令#0928_V01唯讀 */   /* 【單153 第 2 項】原生 alert → 頁內視窗 */
    var note = String($('trNote').value).trim();
    if (!note){ gyAlert_('請填寫這次聯絡的結果，方便後續追蹤。'); return; }   /* 【單153 第 2 項】同上 */
    var go = $('trGo'); if (go.disabled) return;
    go.disabled = true; go.textContent = '存入中…';   /* 【C12】防連按：連按會記成兩次追蹤 */
    call('api_payTrack', [TOKEN, { unit: u, item: it, reason: String($('trReason').value).trim(),
                                   expectDate: String($('trExpect').value).trim(), note: note }],
      function(res){ say('fMsg','',''); $('trForm').innerHTML = '<div class="msg ok">已存入（第 ' + res.trackCount + ' 次追蹤）：' + esc(res.stamp) + '</div>'; loadReminders(); },
      function(m){ go.disabled = false; go.textContent = '存入追蹤紀錄'; gyAlert_('存入失敗：' + (busyQuotaMsg_(m) || m) + '\n剛填的字還在，可再按一次。'); });   /* 【單153 第 2 項】原生 alert → 頁內視窗 */
  };
});

/* A4 退回補件：帶回原單內容 → 標紅缺項 → 同單號重送 */
var EDIT_DOC = null;
var ED_BACK = null;   /* 【1009 23:06】補件重送從哪一頁進來（cust／mine），「‹ 上一頁」回那裡 */
function edBar_(on){
  var bar = $('edBar');
  if (!bar){ bar = document.createElement('div'); bar.id = 'edBar'; bar.style.margin = '0 0 8px';
    $('fMsg').parentNode.insertBefore(bar, $('fMsg'));
    bar.addEventListener('click', function(e){
      if (!e.target.closest('#edBack')) return;
      /* 【單153 第 2 項】原生 confirm → 頁內視窗（放棄補件重送會丟掉改到一半的內容，照舊要二次確認） */
      var back_ = function(){
        var back = ED_BACK || 'cust';
        EDIT_DOC = null; ED_BACK = null; clearForm(true); say('fMsg', '', ''); edBar_(false);
        view(back);
      };
      if (EDIT_DOC){
        gyConfirm_('放棄這次補件重送，回上一頁？（這次改到一半的內容不保留，原單仍是「駁回」）',
          function(ok){ if (ok) back_(); }, { t: '放棄這次補件重送', ok: '放棄並返回' });
        return;
      }
      back_();
    });
  }
  /* 【長單_20261118_0712_144 第三件】返回鍵字樣統一成「‹ 回○○」（寫明回到哪）：補件重送這一顆原本寫「‹ 上一頁」，
     全站只剩它不照 navBackTxt_ 的格式。ED_BACK＝從哪一頁進來（cust／mine），走同一支產字樣。 */
  bar.innerHTML = on ? '<button class="back" type="button" id="edBack">' + esc(navBackTxt_('edit', ED_BACK || 'mine')) + '</button>' : '';
}
$('vMine').addEventListener('click', function(e){
  var b = e.target.closest('button'); if (!b || !b.dataset.ed) return;
  openResubmit_(b.dataset.ed, 'mine');
});
function openResubmit_(docNo, from){
  call('api_orderForEdit', [TOKEN, docNo], function(r){
    clearForm(true);
    fillFormFromPayload(r.payload);
    $('docNo').value = '';   /* 【令#20261010_1040】補件重送產生新單號，單號欄清空（要用手寫單號可自行填） */
    EDIT_DOC = r.docNo;
    view('form');
    var lackTxt = (r['缺欄'] && r['缺欄'].length) ? '\n缺項（已標紅）：' + r['缺欄'].join('、') : '';
    say('fMsg','warn','補件重送中：單號 ' + r.docNo +
        (r.rejectReason ? '\n駁回理由：' + r.rejectReason : '') + lackTxt +
        '\n原內容已帶回，補正後按「送出」即產生新單號、走一般待放行；原單標「已重送→新單號」。');
    var lackIds = { '訂購人姓名':'buyerName', '訂購人聯絡電話':'buyerPhone', '訂金收法':'depositMethod' };
    try { markBad((r['缺欄']||[]).map(function(n){ return lackIds[n]; }).filter(Boolean)); } catch(e2) {}
    ED_BACK = from || 'cust'; edBar_(true);
    window.scrollTo(0,0);
  }, function(m){ gyAlert_(m); });   /* 【單153 第 2 項】原生 alert → 頁內視窗 */
}

/* 追款：點戶別展開該戶全部期別（含未排期） */
$('vAdmin').addEventListener('click', function(e){
  var t = e.target.closest ? e.target.closest('[data-ru]') : null; if (!t) return;
  var row = document.getElementById('ru_' + String(t.dataset.ru).replace(/[^A-Za-z0-9_-]/g,'_'));
  if (row) row.style.display = (row.style.display === 'none') ? '' : 'none';
});

/* ── 放行 ── */
var ALL_ROWS = null, ALL_LIMIT = 10;
function loadAdmin(){
  if (!ME.isAdmin) return;
  $('pendBox').innerHTML='載入中…';
  call('api_pending',[TOKEN], function(l){ $('pendBox').innerHTML = rowsTable(l, true); },
       function(m){ $('pendBox').innerHTML = '<div class="msg err">' + esc('待放行載入失敗：' + (busyQuotaMsg_(m) || m) + '（請切換到其他頁面，再回來重新載入）') + '</div>'; });   /* 【C12】原本沒接失敗：跳英文 alert、這格永遠「載入中…」 */
  call('api_allOrders',[TOKEN], function(l){ ALL_ROWS = l; renderAllOrders(); },
       function(m){ $('allBox').innerHTML = '<div class="msg err">'+esc(m)+'</div>'; });
  /* 【長單_20261117_1850_132】「追款」整塊併進「收款」（已收登記那張一戶一列的表）。
     api_payReminders 這一支**不再呼叫**：同一份《繳款追蹤》不要讀兩次、也不要在畫面上看兩次。
     逾期與 7 日內到期改成在「收款」表裡排最上面並標色（前端_三入口.html tePayRender_）。 */
  loadSealTodos('sealAllBox', true);        // D3；《2100》一之4：已退戶不列（後端擋）
  /* 【單 132】「戶別／車位帶入」整塊刪：銷控板可售戶的「填這一戶」與車位板的「用這個車位填單」
     已經是同一條路（grep 坐實 #apBld／#apUnit／#apPkFl／#apPkNo 只有這一塊自己在用）。
     buildPickSelects／fillPickUnits／fillPickParks 的碼留著不刪（別處若回頭要用不必重寫），
     但沒有元素就自己早退 ⇒ 不呼叫、也不會因為元素不在而炸。 */
}
/* ── 全部單據：一列一單＋計數篩選＋搜尋＋分頁（【長單_20261117_1410_127】F）──────
 * 舊版「預設最近 10 筆／顯示全部」兩段式：84 戶滿賣 100+ 筆、別案 500 戶 500+ 筆，
 * 「顯示全部」就是一次倒出一整本帳，駁回原因每列三行紅字。
 * 新版：預設只列「待放行＋今天的＋有效單」，駁回與演練各一個計數鈕（預設收起）；
 *       狀態一個詞，⚠ 旗標與駁回原因收進展開區（點列展開）；搜尋單號／戶別／訂購人／業務；每頁 50 筆。
 * 一列的動作鈕（放行／駁回／撤銷退回）用 rowBtns_ 原樣，流程與權限一個字沒改。
 */
function allIsToday_(o){
  var d = String((o && o.created) || '');
  if (!d) return false;
  var t = new Date(), ymd = t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);
  return d.indexOf(ymd) === 0 || d.indexOf(ymd.replace(/-/g, '/')) === 0;
}
function allRowDraw_(o){
  var flags = [];
  if (o.sixMismatch) flags.push('六格不符');
  if (o.dateBad) flags.push('日期異常');
  var key = o.docNo || (o.unit + '_' + o.created);
  var btns = rowBtns_(o, true);
  var h = '<tr class="al-row" data-ald="' + esc(key) + '">' +
          '<td><span class="wl" style="cursor:pointer">' + esc(o.docNo) + '</span></td>' +
          '<td>' + esc(o.unit) + '</td><td>' + esc(o.buyer) + '</td><td>' + esc(o.agentName) + '</td>' +
          '<td>' + (o.total === '' ? '' : comma(o.total)) + '</td>' +
          '<td>' + stateTag(o) + ((flags.length || o.rejectReason) ? '<span class="mini"> ⚠</span>' : '') + '</td>' +
          '<td class="mini">' + esc(o.created) + '</td><td>' + btns + '</td></tr>';
  var note = (flags.length ? '<div class="mini" style="color:#b26a00">⚠ ' + esc(flags.join('／')) + '</div>' : '') +
             (o.rejectReason ? '<div class="mini" style="color:#8c1a20">' + esc(o.rejectReason) + '</div>' : '') +
             (o.resentTo ? '<div class="mini">已重送→' + esc(o.resentTo) + '</div>' : '');
  h += '<tr id="' + gylRowId_('allBox', key) + '" style="display:none"><td colspan="8">' +
       (note || '<span class="mini">這一單沒有額外註記。</span>') + '</td></tr>';
  return h;
}
function renderAllOrders(){
  gylRender_({
    box: 'allBox',
    rows: (ALL_ROWS || []).slice(),
    defaultKey: 'now',
    pageSize: 50,
    searchPlaceholder: '單號、戶別、訂購人或業務',
    counts: [
      { key: 'now', label: '待放行＋今天＋有效', test: function(o){ return !o.drill && (o.state === '待放行' || o.state === '有效' || allIsToday_(o)); } },
      { key: 'pd',  label: '待放行',  test: function(o){ return o.state === '待放行'; } },
      { key: 'rj',  label: '駁回',    test: function(o){ return o.state === '駁回'; } },
      { key: 'all', label: '全部',    test: function(){ return true; } }   /* 368乙3 拿掉演練計數鈕 */
    ],
    search: function(o, q){
      q = String(q).toLowerCase();
      return ((o.docNo || '') + ' ' + (o.unit || '') + ' ' + (o.buyer || '') + ' ' + (o.agentName || '')).toLowerCase().indexOf(q) >= 0;
    },
    empty: '這個條件下沒有單據。',
    head: '<tr><th>單號</th><th>戶別</th><th>訂購人</th><th>業務</th><th>總價(萬)</th><th>狀態</th><th>建立</th><th></th></tr>',
    draw: allRowDraw_
  });
}
try {
  /* 既有的「顯示全部」鈕留著（不拿掉任何既有元素）：改成切到元件的「全部」桶，不再自己截 10 筆 */
  $('allMore').onclick = function(){
    var st = GYL_['allBox'] || null;
    var to = (st && st.key === 'all') ? 'now' : 'all';
    if (st){ st.key = to; st.page = 0; }
    this.textContent = (to === 'all') ? '只顯示要處理的' : '顯示全部';
    renderAllOrders();
  };
} catch(e) {}
/* 點一列＝展開／收合那一單的註記（駁回原因、六格不符、日期異常） */
try {
  $('allBox').addEventListener('click', function(e){
    if (e.target.closest && e.target.closest('button')) return;
    var tr = e.target.closest ? e.target.closest('tr[data-ald]') : null;
    if (tr) gylToggle_('allBox', tr.dataset.ald);
  });
} catch(e) {}

/* ── 戶別／車位帶入（《指令單_2100》一之5）─────────────────────────
 * 87 格大表從放行頁移除，改兩組下拉：棟別→該棟可售戶、車位樓層→該層可售車位。
 * 資料就是填單頁那一份 `api_units`（UNITS／PARKS），**不另外開一支 API**——
 * 開第二支就等於同一個「哪些可售」有兩個答案。全貌看「銷控板」分頁。
 */
function fillPickUnits(){
  var b = $('apBld').value, u = $('apUnit');
  u.innerHTML = '<option value="">' + (b ? '請選擇' : '請先選棟別') + '</option>';
  if (!b) return;
  UNITS.forEach(function(x){
    if (unitBldOf(x.code) !== b || !x.available) return;   // 只列可售
    var o = document.createElement('option');
    o.value = x.code; o.textContent = x.code + (x.area ? '　' + x.area + '坪' : '') +
      (x.listWan ? '　' + comma(x.listWan) + '萬' : '');
    u.appendChild(o);
  });
}
function fillPickParks(){
  var f = $('apPkFl').value, n = $('apPkNo');
  n.innerHTML = '<option value="">' + (f ? '請選擇' : '請先選車位樓層') + '</option>';
  if (!f) return;
  (PARKS || []).forEach(function(p){
    if (p.floor !== f || !p.available) return;             // 只列可售
    var o = document.createElement('option');
    o.value = p.no; o.textContent = p.no + '　' + (p.type || '未分類') +
      (p.price ? '　' + comma(p.price) + '萬' : '');
    n.appendChild(o);
  });
}
try {
  $('apBld').onchange = fillPickUnits;
  $('apPkFl').onchange = fillPickParks;
  $('apUnit').onchange = function(){
    var code = this.value; if (!code) return;
    view('form'); rebuildUnitSelects(code);
    say('fMsg','ok','已帶入戶別 ' + code + '，請繼續填單。');
    window.scrollTo(0,0);
  };
  $('apPkNo').onchange = function(){
    var no = this.value; if (!no) return;
    view('form');
    $('parkNo').value = no; onParkNoChange('');
    say('fMsg','ok','已帶入車位 ' + no + '，請繼續填單。');
    window.scrollTo(0,0);
  };
} catch(e) {}
/* B2 銷控看板（87 格）**已於《指令單_20260830_2100》一之5 自放行頁移除**。
   ・理由：14 吋一屏放不下，而前面已經有「銷控板」分頁做同一件事的全貌版。
   ・取代品：本頁「戶別／車位帶入」兩組下拉（`buildPickSelects()`），只列可售、選定即帶入。
   ・後端 `api_salesBoard` **保留**——親驗束仍逐支呼叫它取資料，且這是回退時的原路。
   ・要退回舊版：還原 `前端_index.html`／`前端_js.html` 的
     `.bak-20260830_2250_2100放行頁前` 兩支即可。 */

/* 【C12】放行／駁回／撤銷防連按：按下確認後到回來前，這顆鈕停用並顯示「處理中…」；失敗才還原（成功會重載整張表）。
   12:04 事故放行跑過 199 秒，期間再按一次會再跳確認、再送一次。 */
function admBtnBusy_(b, on){
  if (!b) return;
  if (on){ b.dataset.t0 = b.dataset.t0 || b.textContent; b.disabled = true; b.textContent = '處理中…'; }
  else { b.disabled = false; if (b.dataset.t0) b.textContent = b.dataset.t0; }
}
$('vAdmin').addEventListener('click', function(e){
  var b = e.target.closest('button'); if (!b) return;
  if (b.disabled) return;
  if (b.dataset.ap){
    if (AP237_[b.dataset.ap]){ say('aMsg', 'warn', ap237WaitTx_(b.dataset.ap, AP237_[b.dataset.ap].n)); try { $('aMsg').firstChild.setAttribute('data-ap237', 'wait'); $('aMsg').firstChild.setAttribute('data-ap237doc', b.dataset.ap); } catch(e){} window.scrollTo(0,0); return; }   /* 【長單237】這張單的放行還在確認中：不再送一次 */
    /* 【單153 第 2 項】原生 confirm → 頁內視窗。確認變非同步 ⇒ 放行那一整段原封不動包成 ap_，
       由本區塊尾端 gyConfirm_ 的回呼叫起來（apOk／doAp／三個覆寫口內容不變）。 */
    var ap_ = function(){
    var apOk = function(res){
      admBtnBusy_(b, false);
      var t = bg261Tx_(res, '已放行 '+b.dataset.ap+'，寫入訂購主檔第 '+res.orderRow+' 列。');
      if (res.warnings && res.warnings.length) t += '\n\n【未寫入訂購主檔的欄位】\n・'+res.warnings.join('\n・');
      say('aMsg', res.warnings && res.warnings.length ? 'warn':'ok', t); loadAdmin(); loadWarLine(true); };
    var doAp = function(opts){
      admBtnBusy_(b, true);
      bg261_(call, 'api_approve', [TOKEN,b.dataset.ap,opts], apOk, function(m){   /* 【交接261續1】兩段式 */
        if (ap237IsTimeout_(m)){ ap237Confirm_(b.dataset.ap, 'admin'); return; }   /* 【長單237】前端 90 秒逾時不是失敗：改成還在確認＋自動重讀（按鈕維持鎖住） */
        admBtnBusy_(b, false);
        // 坪數勾稽（T2）：不符時給 M01 覆寫路徑（分坪表未出前坪數為概算），覆寫會寫入操作紀錄
        if (String(m).indexOf('AREA_MISMATCH|') >= 0 && !(opts && opts.overrideArea)){
          var msg = String(m).split('AREA_MISMATCH|')[1];
          /* 【單153 第 2 項】原生 confirm → 頁內視窗（兩條分支一字未改） */
          gyConfirm_(msg + '\n\n分坪表未出前坪數為概算；若紅單實物確為單上坪數，可以 M01 權限覆寫檢核放行（會寫入操作紀錄）。\n\n確定覆寫放行？', function(ok){
            if (ok) doAp(Object.assign({}, opts || {}, {overrideArea:true}));
            else { say('aMsg','warn','未放行：坪數不符。可回「預約單主檔」修正房屋面積後再放行。');
                   window.scrollTo(0,0); }   // 見下方 aMsg 捲動註記
          }, { t: 'M01 覆寫坪數檢核放行', ok: '確定覆寫放行' });
          return;
        }
        /* 【2026-10-07】低於底價：先問是不是打錯；確定以此價成交才強制通過（訂購主檔留紀錄） */
        if (String(m).indexOf('PARK_SHORT|') >= 0 && !(opts && opts.overridePark)){
          /* 【長單_20261114_1810_12 第 4 點】例外口：沿用同型的 M01 覆寫，不新造一個機制 */
          /* 【單153 第 2 項】原生 confirm → 頁內視窗 */
          gyConfirm_(String(m).split('PARK_SHORT|')[1] + '\n\n這是公司「戶戶必配車位」的規定。\n特殊個案可以 M01 權限本戶例外放行（會寫入操作紀錄）。\n\n確定例外放行？',
            function(ok){ if (ok) doAp(Object.assign({}, opts || {}, {overridePark:true})); }, { t: 'M01 本戶例外放行（車位未配足）', ok: '確定例外放行' });
          return;
        }
        if (String(m).indexOf('BELOW_BASE|') >= 0 && !(opts && opts.overrideBase)){
          /* 【單153 第 2 項】原生 confirm → 頁內視窗（兩條分支一字未改） */
          gyConfirm_(String(m).split('BELOW_BASE|')[1] + '\n\n如果是打錯，請按「取消」，回去改單上的房地售價。\n確定要以這個價格成交，才按「確定」強制通過（會寫入訂購主檔強制通過欄與操作紀錄）。', function(ok){
            if (ok) doAp(Object.assign({}, opts || {}, {overrideBase:true}));
            else { say('aMsg','warn','未放行：房地售價低於底價。請確認金額，改正後再放行。'); window.scrollTo(0,0); }
          }, { t: '低於底價強制通過', ok: '確定強制通過' });
          return;
        }
        // B3：缺放行必補欄 → 放行畫面就地補，不再叫人開試算表
        if (String(m).indexOf('APPROVE_LACK|') >= 0){
          var lacks = String(m).split('APPROVE_LACK|')[1].split('|')[0].split('、');
          var ids = { '訂購人姓名':'lkName', '訂購人聯絡電話':'lkPhone', '訂金收法':'lkMethod' };   /* 【令#0928_2001】放行不再要應補 */
          var hh = '<div class="msg warn">單號 ' + esc(b.dataset.ap) + ' 尚缺：' + esc(lacks.join('、')) + '——在下方補齊後一鍵放行：</div><div class="card">';
          lacks.forEach(function(nm){
            if (nm === '訂金收法'){
              hh += '<label>' + esc(nm) + '</label><select id="' + ids[nm] + '">' +
                    ((OPTS && OPTS.depositMethods) || ['現金','刷卡','支票','併用']).map(function(v){ return '<option>' + esc(v) + '</option>'; }).join('') + '</select>';
            } else {
              hh += '<label>' + esc(nm) + '</label><input id="' + ids[nm] + '" autocomplete="off">';
            }
          });
          hh += '<div style="margin-top:var(--space-8)"><button class="btn" id="lkGo">補齊並放行</button></div></div>';
          /* 2026-08-23 修：放行頁的 aMsg 是 vAdmin 的第一個元素，而放行鈕在往下第 4／5 張卡片裡。
             訊息渲染後若不捲動，使用者原地看不到任何變化＝「按了沒反應」（B20260823-02 事故）。
             填單那邊每條失敗路徑都有捲動，放行這條漏了，這裡補齊。 */
          $('aMsg').innerHTML = hh;
          window.scrollTo(0,0);
          $('lkGo').onclick = function(){
            if (this.disabled) return;
            this.disabled = true; this.textContent = '處理中…';   /* 【C12】防連按；回來後 aMsg 整塊重畫 */
            var fill = {};
            var rmap = { lkName:'訂購人姓名', lkPhone:'訂購人聯絡電話', lkMethod:'訂金收法' };
            Object.keys(rmap).forEach(function(id){ var el = $(id); if (el && String(el.value).trim()) fill[rmap[id]] = String(el.value).trim(); });
            doAp(Object.assign({}, opts || {}, {fill: fill}));
          };
          return;
        }
        say('aMsg','err', busyQuotaMsg_(m) || m); window.scrollTo(0,0);
      });
    };
    doAp(null);
    };   /* ← ap_ 到此結束（【單153 第 2 項】） */
    gyConfirm_('放行單號 ' + b.dataset.ap + '？\n放行後才會寫進訂購主檔，並可進到收訂金與簽約。',
      function(ok){ if (ok) ap_(); }, { t: '放行單號 ' + b.dataset.ap, ok: '確定放行' });
  } else if (b.dataset.rj){
    // B4：駁回二次確認（照撤銷退回那套）——先確認效果，再必填理由
    /* 【長單_20261117_1210_116 第 9 項】兩個原生框（confirm＋prompt）改成頁內視窗，兩道確認一道都沒少 */
    gyConfirm_('確定駁回單號 ' + b.dataset.rj + '？\n\n戶別 ' + (b.dataset.unit || '') + ' 與所選車位將釋出回可售，單據退回業務端（業務可用「補件重送」修正後重送）。', function(ok0){
     if (!ok0) return;
     gyPrompt_('二次確認：請填駁回理由（必填，會退回業務端並寫入操作紀錄）：', '', function(r){
      if (r === null || !String(r).trim()) return;
      admBtnBusy_(b, true);
      bg261_(call, 'api_reject',[TOKEN,b.dataset.rj,String(r).trim()], function(res){
        admBtnBusy_(b, false);
        var rw = (res && res.warnings) || [];   /* 【令#0930_1541 副本修正】退回警示照列（業績沖銷／請款・獎金・拆款收回失敗） */
        say('aMsg', rw.length ? 'warn' : 'ok', bg261Tx_(res, '已駁回 '+b.dataset.rj+'，戶別已釋放，銷控資料第 '+res.unitRow+' 列改回「'+res.unitStatus+'」' + (rw.length ? '\n⚠ ' + rw.join('\n⚠ ') : '')));
        loadAdmin(); loadWarLine(true); },
           function(m){ admBtnBusy_(b, false); say('aMsg','err', busyQuotaMsg_(m) || m); window.scrollTo(0,0); });
     }, { t: '駁回待放行單', ok: '確定駁回' });
    }, { t: '駁回單號 ' + b.dataset.rj, ok: '繼續' });
  } else if (b.dataset.rv){
    // 撤銷退回：確認框載明單號＋戶別＋將釋出車位，理由必填＝二次確認
    /* 【長單_20261117_1210_116 第 9 項】這一條路上四個原生框（confirm／prompt／prompt／confirm）
       全部改成頁內視窗；判斷、順序、取消語意（任一步取消＝整個不做）一個字都沒改。 */
    gyConfirm_('單號：' + b.dataset.rv +
               '\n戶別：' + b.dataset.unit + '（將釋出回可售）' +
               '\n車位：' + (b.dataset.parks || '無') + (b.dataset.parks ? '（將一併釋出）' : '') +
               '\n\n訂購主檔該列會標「駁回退回」，資料保留不刪。', function(ok0){
     if (!ok0) return;
     gyPrompt_('二次確認：請填撤銷理由（必填，會寫入操作紀錄）：', '', function(rv){
      if (rv === null || !String(rv).trim()) return;
      rv = String(rv).trim();
    /* ── 【長單_20261117_0915_113 第 1 件｜2026-08-18 Jeffrey 定案（B9）①】原因可選「換戶」＋填新戶號 ──
     * 退戶與換戶是兩件事：換戶在《銷售明細》要寫「換戶：舊→新」、不計入退戶數、新舊單互相掛號。
     * 這一步只收「要換到哪一戶」：留空＝一般退戶（行為與改前完全相同）；填了戶號＝換戶。
     * 新戶號由伺服器驗（要在《銷控資料》裡、現在可售、不能跟原戶同一戶），驗不過回白話錯訊、一筆都不退。
     * 新單不在這裡開——照定案②「新單照新戶全額重算」，由業務在填單頁對新戶重新填一張。 */
      gyPrompt_('這一筆是「退戶」還是「換戶」？\n\n'
                    + '・一般退戶：這一格留空，直接按「確定」。\n'
                    + '・換戶（客戶要改買別一戶）：填新戶號，例如 A5-4F。\n'
                    + '　換戶會在《銷售明細》寫「換戶：' + (b.dataset.unit || '舊戶') + '→新戶」、不計入退戶數；\n'
                    + '　之後請到填單頁對新戶開一張新單（金額照新戶全額重算），新單會自動與這張互相掛號。', '', function(sw){
       if (sw === null) return;                                  /* 按取消＝整個不做（連退戶也不做） */
       var swTo = String(sw || '').trim().toUpperCase();
       var go2 = function(){
        admBtnBusy_(b, true);
        bg261_(call, 'api_reject',[TOKEN,b.dataset.rv,(swTo ? '【換戶→' + swTo + '】' : '【撤銷退回】') + rv, swTo ? { swapTo: swTo } : null], function(res){
          admBtnBusy_(b, false);
          var rw2 = (res && res.warnings) || [];   /* 【令#0930_1541 副本修正】退回警示照列 */
          say('aMsg', rw2.length ? 'warn' : 'ok', bg261Tx_(res, ((res && res.swapTo) ? '已作廢（換戶）' : '已撤銷退回 ')+b.dataset.rv+'，戶別與車位已釋出，銷控資料第 '+res.unitRow+' 列改回「'+res.unitStatus+'」'+
              (res.parkReleased && res.parkReleased.length ? '\n車位釋出：'+res.parkReleased.join('｜') : '')
              + ((res && res.swapNote) ? '\n' + res.swapNote : '') + (rw2.length ? '\n⚠ ' + rw2.join('\n⚠ ') : '')));
          loadAdmin(); loadWarLine(true); },
             function(m){ admBtnBusy_(b, false); say('aMsg','err', busyQuotaMsg_(m) || m); window.scrollTo(0,0); });
       };
       if (swTo) gyConfirm_('確定是「換戶」？\n\n' + b.dataset.unit + ' → ' + swTo
                          + '\n\n這張單會作廢、' + b.dataset.unit + ' 與車位釋回可售；' + swTo + ' 要另外開一張新單。',
                          function(ok2){ if (ok2) go2(); }, { t: '換戶二次確認', ok: '確定換戶' });
       else go2();
      }, { t: '退戶 或 換戶', ok: '確定' });
     }, { t: '撤銷退回（已放行單）', ok: '確定' });
    }, { t: '撤銷退回「有效」單？', ok: '繼續' });
  }
});

/* S-20-4（2026-08-23）分區摺疊：非每單必填的區塊在手機版預設收合，縮短捲動長度。
   HTML 裡一律寫 <details open>，這裡只在窄螢幕把它關起來——順序反過來寫（預設關、寬螢幕再開）
   的話，萬一這支腳本沒跑完（S-18 的 BOOT_OK 就是為了抓這種情況），桌機端會看到一堆收合不開的卡片。
   現在的寫法即使腳本掛掉，最壞情況只是手機也維持展開，＝退回 S-19 的行為，不會少任何欄位。
   只在載入時做一次；使用者自己開合之後不再干預，也不隨旋轉螢幕重設。 */
function foldOnPhone_(){
  try{
    if (!window.matchMedia || !matchMedia('(max-width:430px)').matches) return;
    var n = document.querySelectorAll('details.card.fold');
    for (var i=0;i<n.length;i++) n[i].removeAttribute('open');
  }catch(e){ /* 摺疊是體驗層，失敗不得影響填單 */ }
}
/* ══════════ 銷控板（站3 內一頁）《指令單_20260829_1645／1650／1655》 ══════════
   ・資料開頁現算：api_board(token) → GYTools.boardData() → weeklyDataJson()，
     與週報 p4／p5 同一份。
   ・價格分角色在**伺服器**就砍掉了，這裡只負責畫。
   ・車位板一層一屏（1655）：格上三行「編號／戶別／姓名」，類別用框線區分不另加顏色。 */
var BD = null, PLANS = null, BD_FL = '', BD_CAT = '';
/* D-31 色票收斂（2026-08-31《0815 令》第 9 條）：
   色票的單一真值在 laike 的 `WK_PALETTE_`，隨 `api_board` 的 `色票` 欄一起來。
   這裡留的值只是**後備**——雲端沒帶色票時仍畫得出板子，不是第二份定義。
   收斂前這條線其實有三份寫死：本 map、樣板的 CSS 變數、圖例的 inline background。
   三份都改成跟著 CSS 變數走，變數由 `bdApplyPalette()` 一次設定。 */
var BD_FILL = {'黃':'#ffff00','藍':'#bdd7ee','灰':'#a6a6a6','粉':'#ff3399'};

function bdApplyPalette(P){
  if (!P) return;                                  /* 沒帶就用後備，不報錯 */
  var el = $('vBoard'); if (!el) return;
  var map = {'黃':'\u672c\u9031新售','藍':'已售','灰':'業主保留','粉':'車位\u672c\u9031新售'};
  Object.keys(map).forEach(function(k){ if (P[map[k]]) BD_FILL[k] = P[map[k]]; });
  var css = {'--新售':'\u672c\u9031新售','--已售':'已售','--保留':'業主保留',
             '--車新售':'車位\u672c\u9031新售','--格線':'格線'};
  Object.keys(css).forEach(function(v){ if (P[css[v]]) el.style.setProperty(v, P[css[v]]); });
}

/* 【令#0928_2149】首屏 <3 秒：先讀快路（api_boardFast＝隱藏分頁《_站3快取》只讀，或精簡板）立刻畫「全部」87 格，
 * 再在背景跑 api_board 全量；全量回來若資料沒變只更新時間、不重畫。車位平面圖在首屏畫好後背景先抓，切「車位」不用等。
 * 進頁到格出現的毫秒記在 BD_FIRST_MS（畫面時間列也印），供量測。 */
var BD_T0 = 0, BD_FIRST_MS = 0, BD_SRC = '', BD_SIG = '', BD_FULL_PENDING = false;
function bdSig_(d){ try { return JSON.stringify([d.銷控, d.成交索引, d.車位, d.車位歸屬]); } catch(e){ return String(Math.random()); } }
/* ── 【長單_20261115_2057_53 二】寫入成功後不准再畫寫入前的板子 ─────────────────────────
 * 病徵（11/15 20:33 實測）：經理按「撤銷退回」成功、伺服器也在同一次執行內把《_站3快取》重建好了（回傳 銷控板快取 資料時間 20:32），
 *   可是切到銷控板的**第一幀**畫的是 20:27 的舊資料，A5-6F 還是藍色已售（時間列寫「首屏 11 ms（已預載）」）。
 * 真因：不是伺服器快取沒更新，是**前端自己手上那一份**：bdWarm_ 在經理登入時就把板子抓好放在 BD 裡，
 *   view('board') 看到 BD 有值就先瞬間畫出來（那一幀就是舊的），才去 loadBoard() 背景重抓。
 *   經理退完戶馬上看，看到的就是那一幀，會以為沒退成功。
 * 改法：寫入類呼叫一成功就把 BD 整個丟掉（連 BD_SIG／BD_SRC 一起），下一次進板沒有東西可以瞬間畫 ⇒ 只會畫重抓回來的。
 *   掛在 call()／sCall_() 這兩支共用出口各一行，不逐個按鈕改（放行、退戶、拆款、送單、改單走的是同兩支）。
 * 名單只放會動到銷控／車位／單狀態的；讀取類一個都不放（放了會每抓一次就把板子丟掉，白重抓）。 */
var BD_WRITE_FNS_ = { api_submit:1, api_resubmit:1, api_approve:1, api_reject:1, api_splitMake:1,
                      api_adminEditOrder:1, api_signRegister:1, api_signCancel:1 };
function bdAfterWrite_(fn){
  if (!BD_WRITE_FNS_[fn]) return;
  BD = null; BD_SIG = ''; BD_SRC = '';
}
/* ── 【長單_20261115_2057_53 二】時間列：寫**真的**資料時間與真的屋齡 ─────────────────
 * 病徵（11/15 20:38 實測）：畫面寫「資料時間 20:32｜…（快取 1 分前）」，但那份資料是 20:32:42 產的，當下已經 5 分多鐘。
 * 真因：`快取秒齡` 是伺服器在**算那一份回應的那一刻**算好寫進 JSON 的，之後這份回應整個被
 *   開頁快取（ScriptCache）與前端預載（bdWarm_ 抓好放在 BD 裡）端著走，秒齡就凍在那一刻，不會自己長大。
 * 改法：秒齡一律在**畫面要畫的這一刻**用 `資料時間ms` 現算（和 loadBoard 判「超過 2 分鐘就重抓」同一個欄位、同一把尺），
 *   不再讀伺服器凍住的 `快取秒齡`。資料時間本來就是 `資料時間ms` 轉的 HH:mm，照原樣印。
 * 「未滿 1 分」不寫「0 分前」：寫「不到 1 分前」，免得看起來像剛剛才算的卻其實是 59 秒。 */
function bdAgeTxt_(d){
  if (!d) return '';
  if (d.快取層 === '精簡') return '（精簡板，明細更新中）';
  if (!d.資料時間ms) return '';
  var sec = Math.round((Date.now() - d.資料時間ms) / 1000);
  if (sec < 0) sec = 0;
  return sec < 60 ? '（不到 1 分前）' : '（' + Math.floor(sec / 60) + ' 分前）';
}
function bdTsText_(d){
  /* 【長單_20261117_1851_133 第一件第 5 項】頂列只留「資料時間 HH:mm」（＋幾分前，單文第 6 項要講明看到的是幾點的數字）。
     產出時間是工程師資訊 ⇒ 寫 console.log 就好，不佔畫面。 */
  try { console.log('[銷控] 產出時間 ' + (d.產出時間 || '—') + '｜資料時間 ' + (d.資料時間 || '—')); } catch(e){}
  return (d.資料時間 ? '資料時間 ' + d.資料時間 : '') + bdAgeTxt_(d);
}
function bdShow_(d, src){
  typeof bootLdEnd_ === 'function' && bootLdEnd_();   /* 【交接31-2】V01 落地銷控：板子第一次畫出＝收開頁「載入中…」 */
  var sig = bdSig_(d), same = (BD && sig === BD_SIG);
  BD = d; BD_SRC = src; BD_SIG = sig;
  bdApplyPalette(d.色票);                        /* D-31：先套色票再畫，否則第一幀是後備色 */
  $('bdTs').textContent = bdTsText_(d) + (BD_FULL_PENDING ? '　正在更新完整資料…' : '');   /* 【1010 一屋二賣】【長單_20261115_2057_53 二】時間列抽成一支，三處同文 */
  try { bdStale_(); } catch(e) {}   /* 【長單_20261117_1230_121 A 第 3 項】舊數字要一眼看得出來 */
  /* 【長單_20261117_1851_133 第一件第 5 項】檢視角色是工程師資訊 ⇒ 元素留著照寫（舊碼與判準不報錯），
     但 #bdRole 已在樣板裡 display:none；人要查就看 console。 */
  $('bdRole').textContent = '檢視角色：' + d.角色 + '・控台專用';
  try { console.log('[銷控] 檢視角色 ' + d.角色 + '・控台專用'); } catch(e){}
  $('bdMode').style.display='none';   /* 【令#0928_1223 第 4 項】站3 不印模式標籤 */
  $('bdDiff').textContent = (d.對帳差異 && d.對帳差異.length)
    ? ('車位資料「客戶」欄與訂購主檔對不上 ' + d.對帳差異.length + ' 筆（不自動覆蓋，請人判）：\n' + d.對帳差異.join('\n'))
    : '';
  if (!same){
    renderHouse();
    if (BD_TAB === 'park' && PLANS) { applyPlanFold(); renderPark(); }
  }
  if (!BD_FIRST_MS && BD_T0){
    BD_FIRST_MS = Math.round(performance.now() - BD_T0);
    try { window.__bdFirstMs = BD_FIRST_MS; console.log('[銷控首屏] 進頁到出格 ' + BD_FIRST_MS + ' ms（' + src + '）'); } catch(e){}
  }
  /* 【長單_20261117_1851_133 第一件第 5 項】首屏毫秒不寫進頂列（上面那一行 console.log 已經印了） */
  bdTab_();
}
/* ── 【長單_20261117_1230_121 A 第 3 項】更新期間：板面上的數字是舊的，要一眼看得出來 ────────
 * 實況（總經理 11/17 12:1X，M01 正式 @497）：頂列寫「資料時間 12:16（6 分前）　正在更新完整資料…
 *   ｜首屏 2752 ms」，停留近十秒才換成新時間。那十秒裡，板上 87 格全是 6 分鐘前那份快取的數字，
 *   而唯一的提示只有頂上那一行小字。
 * 那十秒在等什麼（查到的）：開板時 loadBoard() 同時打兩支——
 *   ① api_boardFast（快路，回「銷控摘要」分頁那份預算好的快取）：先到，畫面就是它畫的，
 *      所以它的「資料時間」是**快取產生的時刻**，不是現在；
 *   ② api_board（全量，warBoardReal_ 現算：GYTools.weeklyDataJson → 成交索引／車位歸屬／對帳差異
 *      → 本植格子 benzhiAttach_ → 母體 warBoardQuota_ → 車位型式售價）：慢的是它，
 *      整整那十秒都花在這一支的伺服器往返上，前端沒有在睡、也沒有在輪詢。
 *   為了讓「十秒是誰花的」以後有數字可查，warBoardReal_ 這一趟補了 分段毫秒／伺服器毫秒
 *   （快路本來就有），回來後寫進 console，不佔畫面。
 * 這一支負責的是第二句：更新中且手上這份已經「舊」（≥60 秒）時，掛 .bdstale——
 *   黃底橫幅寫明看到的是幾點的數字，同時把房屋板與車位板淡化。全量一到就自己收掉。
 * 門檻 60 秒的理由：快路本來就是「最多兩分鐘內的快取」（loadBoard 的 120000 那條），
 *   不到一分鐘的差距在銷控上不會改變任何一格的買/不買判斷，掛橫幅反而變成每次開板都閃一下。 */
function bdStale_(){
  var v = document.getElementById('vBoard'), bar = document.getElementById('bdStale');
  if (!v || !bar) return;
  var sec = -1;
  try { if (BD && BD.資料時間ms) sec = Math.round((Date.now() - BD.資料時間ms) / 1000); } catch(e) {}
  var on = !!(BD && BD_FULL_PENDING && sec >= 60);
  if (on){
    bar.textContent = '⚠ 畫面上的數字是 ' + ((BD && BD.資料時間) || '稍早') + ' 這一份（'
                    + Math.floor(sec / 60) + ' 分前），不是現在的；完整資料正在更新，更新完會自己換成新的。';
  }
  v.classList.toggle('bdstale', on);
}
/* 更新拖得越久、字上的「幾分前」越要跟著走 ⇒ 更新中每 5 秒重算一次（不在更新中就什麼都不做）。 */
setInterval(function(){ try { if (BD_FULL_PENDING) bdStale_(); } catch(e) {} }, 5000);
function loadBoard(force){
  /* 【1010 一屋二賣】手上的板子資料時間超過 2 分鐘＝當沒有，重抓（快路先畫、全量背景補） */
  if (BD && !force && BD.資料時間ms && Date.now() - BD.資料時間ms > 120000){ BD_SRC = '過期'; force = true; }
  if (BD && !force){
    if (BD_SRC !== '全量' && !BD_FULL_PENDING) bdFull_();   /* 預載的是快取：背景補全量一次 */
    return;
  }
  BD_T0 = performance.now(); BD_FIRST_MS = 0;
  if (!BD) { $('bdTs').textContent = '載入中…'; }
  bdPrefetchPlans_();   /* 【1015 准 A】平面圖與房屋板並行預抓（原本等房屋板回來才抓，冷開多 2–3 秒）；已有或抓取中會自己跳過 */
  /* 不走共用 call()：那支會蓋全頁「處理中…」。首屏與背景全量都靜默，狀態只寫在時間列。 */
  var g1 = bdNoAns_('銷控摘要');
  google.script.run.withSuccessHandler(function(d){
    if (g1.done()) return;
    if (BD && BD_SRC === '全量') return;          /* 全量先到就不拿快路蓋回去 */
    bdShow_(d, '快取');
    setTimeout(bdPrefetchPlans_, 50);
  }).withFailureHandler(function(e){
    g1.done();
    var m = (e && e.message) || String(e);
    if (m.indexOf('AUTH_REQUIRED') >= 0){ logout(true); return; }
    if (!BD) $('bdTs').textContent = '銷控摘要載入失敗：' + m + '（仍在載入完整資料）';
  }).api_boardFast(TOKEN);
  bdFull_();
}
/* 【長單_20261115_1250_41 甲2】銷控板兩支直呼（api_boardFast／api_board）原本沒有逾時：
   失敗那一路有接（會把原因寫進時間列），但伺服器慢到不回時兩個 handler 都不會被叫 ⇒ 第一次開板永遠停在「載入中…」。
   共用這支「沒人回應」看門狗：到 CALL_TIMEOUT_MS 還沒有任何一邊回來，時間列就改成白話錯誤＋重試鈕。
   已經有板子（BD）時的背景更新逾時不動畫面——照原本「暫時顯示上次資料」的規矩，不把看得到的板子換成錯誤字。 */
function bdNoAns_(what, onTO){
  var g = { settled: false };
  g.timer = setTimeout(function(){
    if (g.settled) return; g.settled = true;
    if (onTO) try { onTO(); } catch (e) {}   /* 逾時也要把 in-flight 旗標收掉，否則下次進銷控板不會再補全量 */
    if (BD) return;
    var el = $('bdTs'); if (!el) return;
    el.innerHTML = esc(what + '連線逾時（' + (CALL_TIMEOUT_MS / 1000) + ' 秒沒有回應），資料沒有載進來。')
      + ' <button class="btn mbtn" type="button" data-cardretry="board">重試</button>';
  }, CALL_TIMEOUT_MS);
  g.done = function(){ if (g.settled) return true; g.settled = true; clearTimeout(g.timer); return false; };
  return g;
}
function bdFull_(){
  BD_FULL_PENDING = true;
  var g2 = bdNoAns_('銷控板', function(){ BD_FULL_PENDING = false; });
  google.script.run.withSuccessHandler(function(d){
    BD_FULL_PENDING = false;
    if (g2.done()) return;
    /* 【單121 A 第 3 項】「那十秒在等什麼」以後有數字可查：全量這一支的伺服器分段毫秒寫進 console。 */
    try { if (d && d.伺服器毫秒) console.log('[銷控全量] 伺服器 ' + d.伺服器毫秒 + ' ms｜分段 ' + JSON.stringify(d.分段毫秒 || {})); } catch(e) {}
    bdShow_(d, '全量');
    setTimeout(bdPrefetchPlans_, 50);
  }).withFailureHandler(function(e){
    g2.done();
    BD_FULL_PENDING = false;
    var m = (e && e.message) || String(e);
    if (m.indexOf('AUTH_REQUIRED') >= 0){ logout(true); return; }   /* 【C12】同快路那支：登入逾期回登入頁，不印「載入失敗：AUTH_REQUIRED」 */
    if (!BD){ $('bdTs').textContent = '載入失敗：' + m; typeof bootLdEnd_ === 'function' && bootLdEnd_(m); }
    else $('bdTs').textContent = String($('bdTs').textContent).replace('　正在更新完整資料…', '') + '（完整資料更新失敗，暫時顯示上次資料）';
  }).api_board(TOKEN);
}
/* 【令#0928_2149】經理登入落「我的」時就背景先抓快路（不轉圈、不擋畫面）；點銷控時 BD 已在＝直接畫，只剩全量在背景補。 */
function bdWarm_(){
  if (BD || !TOKEN || !ME || !ME.isAdmin) return;
  google.script.run.withSuccessHandler(function(d){
    if (BD || !d || !d.銷控) return;
    BD = d; BD_SRC = '快取'; BD_SIG = bdSig_(d);
    try { bdApplyPalette(d.色票); renderHouse(); } catch(e){}
    $('bdTs').textContent = bdTsText_(d);   /* 【1010 一屋二賣】【長單_20261115_2057_53 二】秒齡現算 */
    $('bdRole').textContent = '檢視角色：' + d.角色 + '・控台專用';   /* 【令#1001_1719】角色本身帶（M01），不再疊第二組括號 */
    setTimeout(bdPrefetchPlans_, 50);
  }).withFailureHandler(function(){}).api_boardFast(TOKEN);
}
/* 車位平面圖（約 88KB）背景先抓一次；抓到只存，不切頁。 */
var BD_PLANS_LOADING = false;
function bdPrefetchPlans_(){
  if (PLANS || BD_PLANS_LOADING || !TOKEN) return;
  BD_PLANS_LOADING = true;
  google.script.run.withSuccessHandler(function(txt){
    BD_PLANS_LOADING = false;
    try { PLANS = JSON.parse(txt).樓層; } catch(e){ PLANS = null; }
    if (PLANS && BD_TAB === 'park' && BD) { applyPlanFold(); renderPark(); }
  }).withFailureHandler(function(){ BD_PLANS_LOADING = false; if (BD_TAB === 'park' && BD) bdLoadPark_(); }).api_boardPlans(TOKEN);   /* 【1015】背景預抓失敗時人若已在車位頁：改走 call 重抓並顯示錯誤，不卡在「平面圖載入中…」 */
}

/* ── 【令#0928_1223 第 7 項】房屋先出：膠囊預設房屋；車位板點了才載平面圖。篩選是真的篩（不符的格清空）。── */
var BD_TAB = 'house', BD_HF = '';
function bdTab_(){
  Array.prototype.forEach.call($('bdCaps').children, function(b){ b.className = b.dataset.b===BD_TAB ? 'on' : ''; });
  $('bdHouseCard').style.display = BD_TAB==='house' ? '' : 'none';
  $('bdParkCard').style.display  = BD_TAB==='park'  ? '' : 'none';
  if (BD_TAB === 'park' && BD) bdLoadPark_();
}
function bdLoadPark_(){
  if (!PLANS && BD_PLANS_LOADING){ $('bdPlan').textContent = '平面圖載入中…'; return; }   /* 【令#0928_2149】背景已在抓，抓到會自己畫 */
  if (!PLANS){
    call('api_boardPlans', [TOKEN], function(txt){
      try { PLANS = JSON.parse(txt).樓層; } catch(e){ PLANS = null; }
      applyPlanFold(); renderPark();   /* 【令#0928_1732】先展開再畫：收合中量不到格寬，字級會算錯 */
    }, function(m){ $('bdPlan').textContent = '平面圖載入失敗：' + m; });
  } else { applyPlanFold(); renderPark();   /* 【令#0928_1732】先展開再畫：收合中量不到格寬，字級會算錯 */ }
}
function houseKind_(u){
  if (u.狀態 === '保留' || u.色 === '灰') return 'hold';
  if (BD.成交索引[u.戶別] || u.色 === '黃' || u.色 === '藍' || (u.成交總價 !== '' && u.成交總價 !== undefined)) return 'sold';
  return 'avail';
}
function hfCls_(u){ return (BD_HF && !u.演練 && houseKind_(u) !== BD_HF) ? ' class="fx"' : ''; }   /* 【令#0930_1228】演練格（銷控已售）任何篩選都不淡掉 */
$('bdCaps').onclick = function(e){ var b = e.target.closest('button'); if (!b) return; if (b.dataset.b === 'park' && BD_TAB !== 'park'){ BD_FL = 'B1F'; BD_PLAN_OPEN = true; }   /* 【交接87】從房屋切進車位＝預設 B1F 並展開平面圖；只在這裡設，資料刷新（bdShow_→bdTab_）不會把人切回 B1F */ BD_TAB = b.dataset.b; bdTab_(); };
$('bdHF').onclick = function(e){
  var b = e.target.closest('button'); if (!b) return;
  BD_HF = b.dataset.h;
  Array.prototype.forEach.call($('bdHF').children, function(x){ x.className = x.dataset.h===BD_HF ? 'on' : ''; });
  if (BD) renderHouse();
};

/* ── 房屋板：週報 p4 的格，加森之丘那條「戶格內寫車位」（第 4 行為「業務 · 車位」）── */
function renderHouse(){
  var TYPES = [], byFl = {}, meta = {}, shops = [];
  BD.銷控.forEach(function(u){
    if (/^S/i.test(u.戶別)){ shops.push(u); return; }
    var p = u.戶別.split('-'), ty = p[0], fl = p[1];
    if (TYPES.indexOf(ty) < 0) TYPES.push(ty);
    (byFl[fl] = byFl[fl] || {})[ty] = u;
    if (!meta[ty]) meta[ty] = {坪數:u.坪數, 朝向:u.朝向};
  });
  TYPES.sort();
  var floors = Object.keys(byFl).sort(function(a,b){ return parseInt(b,10)-parseInt(a,10); });
  var h = '<tr><th style="width:64px">棟別<br>樓層</th>';
  TYPES.forEach(function(t){
    /* 【令#1005_2220 1007 照本植】本植欄頭＝棟別＋門牌（大學二十七街112號）。門牌照《大學26-門牌.pdf》門牌初編證明書（楠梓戶政 115/3/26，門證字第0000048號）
       與其「貳層至拾伍層平面圖」：A1＝1356巷2號、A2＝6號、A3＝8號、A5＝10號、A6＝12號、A7＝16號；不在表上的棟別照舊印坪數＋朝向。 */
    var DOOR_ = {A1:'2號', A2:'6號', A3:'8號', A5:'10號', A6:'12號', A7:'16號'};   /* 【2026-10-08 07:56 Jeffrey】欄頭只放門牌號（大學二十六街1356巷○號），全名太長手機縮不了 */
    h += '<th>'+t+'<div class="sub">'+(DOOR_[t] ? DOOR_[t] : (meta[t].坪數||'')+'坪　'+String(meta[t].朝向||'').replace(/\(/g,'（').replace(/\)/g,'）'))+'</div></th>';   /* 【令#1001_1719】朝向的半形括號顯示成全形，跟全頁一致 */
  });
  h += '</tr>';
  floors.forEach(function(fl){
    h += '<tr><th><span>'+fl+'</span></th>';   /* 【交接81】樓層字包 span：格高＝整列高，字本身只佔一行 */
    TYPES.forEach(function(t){
      var u = byFl[fl][t];
      if (!u){ h += '<td></td>'; return; }
      var bg = u.演練 ? ' style="background:'+BD_FILL['藍']+'"' : (BD_FILL[u.色] ? ' style="background:'+BD_FILL[u.色]+'"' : '');   /* 【令#1002_0809】演練格底色＝圖例「已售」，靠演練章分辨 */
      /* data-det：六行明細塞進屬性，hover 時由浮層讀出來（浮層放格子裡會被 overflow:auto 裁掉）。 */
      h += '<td'+bg+hfCls_(u)+' data-det="'+escAttr(houseDetail(u).join('\n'))
         + '" data-ttl="'+escAttr(u.戶別)+'">'+houseCell(u)+'</td>';
    });
    h += '</tr>';
  });
  if (shops.length){
    /* 【令#1001_1719】1F 店舖真置中：欄數整除就每間跨欄平分（6 欄 3 間＝各跨 2 欄）；除不盡才左右補空格。
       格內：戶號＋置中「公司保留戶」（狀態仍是保留，不放行、不拿去演練）；店舖若售出照住家六格。 */
    var span = (TYPES.length % shops.length === 0) ? TYPES.length / shops.length : 1;
    var padL = span > 1 ? 0 : Math.max(0, Math.floor((TYPES.length - shops.length) / 2));
    h += '<tr><th>1F<br>店舖</th>';
    for (var k0 = 0; k0 < padL; k0++) h += '<td></td>';
    shops.forEach(function(s){
      var bg = BD_FILL[s.色] ? ' style="background:'+BD_FILL[s.色]+'"' : '';
      h += '<td'+(span > 1 ? ' colspan="'+span+'"' : '')+bg+hfCls_(s)+' data-det="'+escAttr(s.戶別+'\n'+(s.狀態==='保留'?'公司戶':'—'))
         + '" data-ttl="'+escAttr(s.戶別)+'">'+hnHtml_(s.戶別)+houseSix_(s)+'</td>';   /* 【令#0928_2133】店舖也先寫號 */
    });
    for (var k = padL + shops.length * span; k < TYPES.length; k++) h += '<td></td>';
    h += '</tr>';
  }
  $('bdHouse').innerHTML = h;
  $('bdHouse').className = 'sk' + (h.indexOf('class="bz') >= 0 ? ' bzt' : '');   /* 【令#1006_1434】有本植八行格才加最小寬，窄窗左右滑不疊字 */

  var sold = BD.銷控.filter(function(u){ return u.色==='黃'||u.色==='藍'; }).length;
  var hold = BD.銷控.filter(function(u){ return u.色==='灰'; }).length;
  /* 【令#1001_1719】標題只留篩選名＋實數：房屋銷控板（可售 84）；總格數＝可售＋保留＋已售，重複又怪，拿掉。 */
  var hk = BD_HF || 'avail', hn = BD.銷控.filter(function(u){ return houseKind_(u) === hk; }).length;
  $('bdHcount').textContent = '（' + ({avail:'可售', sold:'已售', hold:'公司戶'})[hk] + ' ' + hn + '）';
  var drl = BD.銷控.filter(function(u){ return u.演練; }).length;
  /* 【長單_20261115_1722_48】可售戶數旁邊備註店面公司保留幾戶（現算自 BD.銷控 的主表狀態，不寫死；0 戶不加） */
  $('bdHsum').textContent = '已售 '+sold+'　公司戶 '+hold+'　可售 '+(BD.銷控.length-sold-hold)
    + holdNoteText_(holdCountsFromBoard_(BD), true, false)
    + (drl ? '（含演練測驗單 '+drl+' 戶：銷控已售，不算成交）' : '');
}
var BD_DRILL_BG_ = 'repeating-linear-gradient(135deg,#f1f1f1 0 6px,#dddddd 6px 12px)';   /* 【令#0930_1228】演練格：斜紋灰，一眼分得出不是真成交 */
/* ── 2026-08-30 09:14 急件第 4 項：板面收高 ──────────────────────────────
 * 原本 1735 令要求「固定六行、售與未售同高」，代價是**每一格都佔六行**，
 * 87 格的板子高得要捲。本次裁示改為：
 *   ・空格／保留／退  → **一行**
 *   ・成交格          → **三行**（人名·業務／房＋車＋裝潢／單價）
 *   ・六行完整明細    → **移到 hover 浮層**，要看細節才展開
 * 1735 的「格高不隨內容跑」在同一列內仍成立（同列所有格都是三行或都是一行）。
 * 浮層用 position:fixed＋JS 定位：放在格子裡會被表格外層的 overflow:auto 裁掉。 */
/* data-* 屬性用：在 esc() 之上再把換行編成 &#10;（屬性裡放裸換行雖合法，但編過比較穩）。 */
function escAttr(s){ return esc(s).replace(/\r?\n/g, '&#10;'); }
/** 六行完整明細（hover 浮層用）。回傳陣列。 */
function houseDetail(u){
  var d = BD.成交索引[u.戶別];
  if (u.演練){   /* 【令#1002_0809】演練格浮層也列五項，沒有的寫未記 */
    var q = drillCell_(u);
    return ['已售（演練測驗單・不算成交、不扣可售）', '單號 ' + q.單號, '客戶 ' + q.客戶, '業務 ' + q.業務, '總價 ' + q.總價, '日期 ' + q.日期];
  }
  if (u.狀態 === '保留') return ['公司戶'];
  if (u['退戶\u672c\u9031']) return ['退戶'];
  if (d){
    var pk = (d.車位標 && d.車位標.length) ? d.車位標.join('、') : '無車位';
    var reno = (d.裝潢價 === '' || d.裝潢價 === null || d.裝潢價 === undefined || Number(d.裝潢價) === 0)
             ? '無' : ((d.裝潢類型 ? d.裝潢類型 + ' ' : '') + fmtInt(d.裝潢價) + ' 萬');
    return [d.客戶 + ' ' + (d.狀態||'訂'),
            (d.業務||'') + ' · ' + pk,
            '房 ' + fmtInt(d.房地售價) + ' 萬',
            '車 ' + (Number(d.車價合計) ? fmtInt(d.車價合計) + ' 萬' : '無'),
            '裝潢 ' + reno,
            '單價 ' + fmtNum(d.單價) + ' 萬/坪'];
  }
  if (u.成交總價 !== '' && u.成交總價 !== undefined)
    return ['已售', '', '房 ' + fmtInt(u.成交總價) + ' 萬', '車 —', '裝潢 —',
            '單價 ' + fmtNum(u.成交單價) + ' 萬/坪'];
  return ['可售'];
}
/* 【令#0928_2133】每一格先寫戶號（可售空戶也要），有客／保留／成交才接六格。 */
function hnHtml_(code){ return '<div class="hn">' + esc(code).replace('-', '-<wbr>') + '</div>'; }   /* 窄螢幕在「-」後換行：A2-／12F，不擠出格 */
function houseCell(u){ return hnHtml_(u.戶別) + (u.本植 && u.狀態 !== '保留' ? benzhiCell_(u) : houseSix_(u)); }   /* 【令#1005_2220 格子】有本植八行就照本植 */
/* 【令#1005_2220 格子】照《冠億－本植銷控表》房屋頁每戶八行（交接156 起客戶併入坪數三行右半＝七行；交接171 右半改 客戶／贈品／裝潢 各一列，仍七行）：客戶／坪數／訂日／簽日／底單價·成交單價／底總價·成交總價／車號·溢價／車底·銷員。
   沒有的值留空（標籤照印，跟本植一樣）；演練單另蓋「演練」章，不算成交。 */
function benzhiCell_(u){
  var b = u.本植 || {}, v = function(x){ return (x === '' || x == null) ? '' : String(x); };
  var nm = function(x){ if (x === '' || x == null) return ''; var k = Number(x); return isNaN(k) ? String(x) : String(Math.round(k * 100) / 100); };
  /* 【令#1005_2220 1007 照本植】本植銷控表：坪數、底單價、成交單價一律兩位小數（28.10、44.27）；總價千分位（1,271） */
  var n2 = function(x){ if (x === '' || x == null) return ''; var k = Number(x); return isNaN(k) ? String(x) : k.toFixed(2); };
  var nt = function(x){ if (x === '' || x == null) return ''; var k = Number(x); return isNaN(k) ? String(x) : (Math.round(k * 100) / 100).toLocaleString('en-US'); };
  var one = function(l, x){ return '<div class="bzr"><b>'+l+'</b><span>'+esc(x)+'</span></div>'; };
  /* 【交接163 1101】兩欄行每組「標籤＋值」包成一塊（.bzp）：平常照舊一行左右兩組；字放大到放不下時第二組整組換到下一行，不再疊字／出格 */
  /* 【交接175 1101】贈品／裝潢短值（1–3 字，如「無」）加 bzs：不替它留 3em，標籤旁放得下就同一行（360＋字 20「裝潢 無」不再折兩行） */
  var bzs = function(x){ var n = Array.from(v(x).trim()).length; return (n >= 1 && n <= 3) ? ' bzs' : ''; };
  var two = function(l1, x1, l2, x2){ return '<div class="bzr bz2"><div class="bzp"><b>'+l1+'</b><span>'+esc(x1)+'</span></div><div class="bzp"><b>'+l2+'</b><span>'+esc(x2)+'</span></div></div>'; };
  /* 【交接156 1101】客戶名不再獨佔戶別下那一行：改放坪數／訂日／簽日三行右半（三格合一塊，名字長就在塊內換行），卡片八行收成七行 */
  return '<div class="bz'+(u.演練 ? ' bzd' : '')+'">' + (u.演練 ? '<span class="stamp">演練</span>' : '')
    /* 【交接171 1101 Jeffrey 退 @399】名字縮成一列高，贈品／裝潢放名字正下方（右半同一直欄）：上三列＝左 坪數／訂日／簽日｜右 客戶／贈品／裝潢，卡片仍七列。
       三列兩欄排成一張格（.bzt3 grid），左右同列等高、格線對齊；標題只寫「贈品」「裝潢」，單位印在值裡（例「實品屋 120萬」）。 */
    + '<div class="bzr bzt3">' + one('坪數', n2(b.坪數)) + '<div class="bzn"><span>'+esc(v(b.客戶))+'</span></div>'
    + one('訂日', v(b.訂日)) + '<div class="bzr bzw'+bzs(b.贈品)+'"><b>贈品</b><span>'+esc(v(b.贈品))+'</span></div>'
    + one('簽日', v(b.簽日)) + '<div class="bzr bzw'+bzs(b.裝潢)+'"><b>裝潢</b><span>'+esc(v(b.裝潢))+'</span></div></div>'
    + two('底單價', n2(b.底單價), '成交單價', n2(b.成交單價))
    + two('底總價', nt(b.底總價), '成交總價', nt(b.成交總價))
    + two('車號', v(b.車號).replace(/-/g, '\u2011'), '溢價', nm(b.溢價))
    + two('車底', v(b.車底), '銷員', v(b.銷員)) + '</div>';
}
function houseSix_(u){
  /* 【令#0928_1706】三行改六格。資料只用板子本來就有的欄位；日期欄 boardData 目前沒帶，先留白。 */
  var d = BD.成交索引[u.戶別];
  if (u.演練){   /* 【令#1002_0809】演練格：演練章＋單號／客戶／業務／總價／日期，沒有的標未記（仍不算成交、不扣可售） */
    var q = drillCell_(u);
    return '<div class="six drl"><span class="stamp">已售・演練</span><span>單號'+esc(q.單號)+'</span><span class="cu">'+esc(q.客戶)+'</span>'
         + '<span>'+esc(q.總價)+'</span><span>'+esc(q.日期s)+'</span><span class="cu">業務 '+esc(q.業務)+'</span></div>';   /* 客戶、業務各佔整列：不截斷 */
  }
  if (d){
    var tot = (Number(d.房地售價) || 0) + (Number(d.車價合計) || 0);
    var pk = (d.車位標 && d.車位標.length) ? d.車位標.join('、') : '';
    var rn = (d.裝潢價 === '' || d.裝潢價 == null || Number(d.裝潢價) === 0) ? '' : (d.裝潢類型 || '裝潢') + fmtInt(d.裝潢價) + '萬';
    return sixCells_(['已售' + (d.狀態 ? '・' + d.狀態 : ''), d.客戶 || '', fmtWan_(tot), d.日期 || '', pk, rn]);
  }
  if (u.狀態 === '保留') return '<div class="hold1">公司戶</div>';   /* 【令#1001_1719】置中一行，不再塞六格左上角 */
  if (u.成交總價 !== '' && u.成交總價 !== undefined) return sixCells_(['已售', '', fmtWan_(u.成交總價), '', '', '']);
  if (u.色 === '藍' || u.色 === '黃' || u.色 === '粉') return sixCells_(['已售', '', '', '', '', '']);   /* 業務版不帶價時仍標已售 */
  return sixCells_([]);   /* 可售空戶：六格全空 */
}
/* 【令#1002_0809】演練格五項：伺服器 warDrillCellInfo_ 帶來（預約單主檔該戶最後一張有效單），缺的一律「未記」 */
function drillCell_(u){
  var x = u.演練單 || {}, t = function(v){ return (v === '' || v == null) ? '未記' : String(v); };
  var dt = t(x.日期), m = String(x.日期 || '').match(/^\d{4}\/(\d{2})\/(\d{2})$/);
  return { 單號: t(x.單號), 客戶: t(x.客戶), 業務: t(x.業務), 總價: (x.總價 === '' || x.總價 == null) ? '未記' : fmtInt(x.總價) + '萬', 日期: dt, 日期s: m ? m[1] + '/' + m[2] : dt };
}
/* 【令#0928_1706】每戶固定六格（2 欄×3 列）：上 狀態｜客戶、中 總價｜日期、下 車位或編號｜備註。
   一格一事、單行、超出省略號；空項留白（不寫無／—／未填）。可售空戶六格全空。 */
function sixCells_(a){
  a = (a || []).slice(0, 6); while (a.length < 6) a.push('');
  if (!a.some(function(t){ return t != null && String(t) !== ''; })) return '';   /* 【令#0928_1751】可售空戶＝乾淨一格 */
  return '<div class="six">' + a.map(function(t){
    t = (t == null) ? '' : String(t);
    return t ? '<span title="'+escAttr(t)+'">'+esc(t)+'</span>' : '<span class="e"></span>'; }).join('') + '</div>';
}
function fmtInt(v){ var n=Number(v); return isNaN(n)?String(v||''):Math.round(n).toLocaleString('en-US'); }
function fmtWan_(v){ var n = Number(v); return (v===''||v==null||isNaN(n)||n===0) ? '' : fmtInt(n) + '萬'; }
function fmtNum(v){ if (v===''||v==null) return ''; var n=Number(v); return isNaN(n)?String(v):String(n); }
/* ⚠ 2026-08-30 11:0X：這裡原本又宣告了一次 esc()，且那份「不逸脫雙引號」。
   GAS 前端整份是同一個全域範圍，函式宣告會提升，後宣告者覆蓋先宣告者 ——
   於是第 57 行那份完整版（含 " → &quot;）其實從來沒生效過。已刪除弱的這份，只留第 57 行。
   （登記為 D-47）*/

/* ── 車位板：一層一屏（1655）。平面圖疊格，格上三行；類別走框線，顏色只給狀態 ── */
function renderPark(){
  var floors = [];
  BD.車位.forEach(function(c){ if (floors.indexOf(c.樓層)<0) floors.push(c.樓層); });
  floors.sort();
  if (!BD_FL || floors.indexOf(BD_FL)<0) BD_FL = floors[0] || '';
  /* 【交接174 Jeffrey 11/1 12:35】車位全部 115 個、不再扣保留 3 格：《車位資料》狀態＝保留的格畫面當未賣（灰→白、算進剩、樓層鈕與統計表「餘 可 售」同步），資料不動 */
  BD.車位.forEach(function(c){ if (c.色 === '灰') c.色 = ''; });
  var pSold = BD.車位.filter(function(c){ return c.色 === '藍' || c.色 === '粉'; }).length;   /* 【交接173】＝統計表「合計銷售」同一把尺 */
  /* 【長單_20261115_2346_58】抬頭的「剩 N 個」不再自己算。
     舊寫法 `BD.車位.length - pSold`（【交接174】）沒扣無障礙保留席 ⇒ 抬頭 115、頂列戰情列 113，同一頁兩個數字。
     改向板子母體要：BD.母體.可售.車位（銷控板.js warBoardQuota_ ← warRealSnapshot_ 的 車位可售），
     跟頂列是同一支、同一次讀表。**前端不再拄一份「扣 2」的算式**（單58 明寫）。
     為什麼選母體而不是再呼一次戰情列 API：母體就在手上這份板子裡，同一次快照 ⇒ 不會因為兩次讀表差幾秒而又差一個數。
     母體讀不到（舊快取沒有這欄）⇒ 剩餘印「—」並標明，**不退回舊算式**：寫回 115 等於把病惄默裝回去。 */
  var pQuota = (BD.母體 && BD.母體.可售 && typeof BD.母體.可售.車位 === 'number') ? BD.母體.可售.車位 : null;
  if (pQuota !== null) parkQuotaPut_(pQuota);                    /* 【單131 順手一件】記住最後一個真值，給全量還沒回來的那段用 */
  $('bdPcount').textContent = '（' + (pQuota === null ? parkQuotaPending_(pSold) : parkSoldLeft_(pSold, pQuota)) + '）'
    + holdNoteText_(holdCountsFromBoard_(BD), false, true);   /* 【單58】補「不含無障礙車位 N 個（公司保留）」；文字走既有 holdNoteText_，不新寫一句 */
  $('bdFloors').innerHTML = floors.map(function(f){
    var n = BD.車位.filter(function(c){ return c.樓層===f && c.色===''; }).length;
    return '<button data-f="'+f+'" class="'+(f===BD_FL?'on':'')+'">'+f+'（餘可售 '+n+'）</button>';
  }).join('');
  var cats = [];
  BD.車位.forEach(function(c){ if (c.類別 && cats.indexOf(c.類別)<0) cats.push(c.類別); });
  $('bdCats').innerHTML = '<button data-c="" class="'+(BD_CAT===''?'on':'')+'">全部</button>'
    + cats.map(function(c){ return '<button data-c="'+c+'" class="'+(BD_CAT===c?'on':'')+'">'+c+'</button>'; }).join('');
  drawFloor();
}

function drawFloor(){
  var fl = BD_FL, cells = BD.車位.filter(function(c){ return c.樓層===fl; });
  var plan = PLANS && PLANS[fl];
  if (!plan){ $('bdPlan').textContent = '查無 '+fl+' 平面圖資產。'; }
  else {
    var z = Number($('bdZoom').value||100);
    var html = '<div class="pin" style="height:'+z+'%">'
             + '<img src="data:image/png;base64,'+plan.圖+'" alt="'+fl+' 平面圖">';
    var miss = [];
    cells.forEach(function(c){
      var b = plan.格[c.編號];
      if (!b){ miss.push(c.編號); return; }
      var own = BD.車位歸屬[c.編號];
      var bg = c.演練 ? BD_DRILL_BG_ : (BD_FILL[c.色] || '');
      var cls = 'pc t'+(c.類別||'');
      if (BD_CAT){
        /* 【令#0928_1346】選了類別：該類全留（可售亮綠框、業主保留照灰、已售照藍），別類才藏——平面圖不准全空。 */
        if (c.類別 !== BD_CAT) cls += ' dim';
        else if (c.色 === '' && !c.演練) cls += ' hit';   /* 【令#0930_1228】演練車位不亮可售綠框 */
      }
      /* 【令#0928_1706】車位也六格：上 狀態｜客戶、中 總價｜日期（板子沒帶，留白）、下 編號｜備註（所屬戶別）。可售位六格全空。 */
      /* 【令#0928_1751】平面圖格內只放編號（顏色＝狀態、殘障＝灰圈）；六行詳情改成點格才出。 */
      var lines = '<b>'+esc(c.編號)+'</b>';
      var tag = '';
      html += '<div data-no="'+esc(c.編號)+'" class="'+cls+'" title="'+esc(c.編號+'｜'+(c.類別||'')+'｜'+(own?own.戶別+' '+own.客戶+' / 業務 '+own.業務:(c.演練?'已售（演練）':parkStLabel_(c.狀態, c.類別))))+'"'   /* 【長單_20261115_1720_47】帶類別進去：無障礙保留席印「公司保留」不印「可售」 */
            + ' style="left:'+b[0]+'%;top:'+b[1]+'%;width:'+b[2]+'%;height:'+b[3]+'%'
            + (bg?';background:'+bg:'') + '">'+lines+tag+'</div>';
    });
    html += '</div>';
    $('bdPlan').innerHTML = html;
    sizeCellFonts();
    try { parkFitWidth_(); } catch(e) {}   /* 【長單_20261117_1210_116 第 4 項】窄視窗把平面圖放大到容器可用寬度，見該函式的註 */
    try { parkFitHeight_(); } catch(e) {}  /* 【長單_20261117_1230_121 A 第 2 項】圖框高度吃滿畫面可用高度（留底列），見該函式的註 */
    /* 【令#0928_1732】預設就要讀得到：使用者還沒動滑桿時，依實際格子大小算出讓六格字級 ≥ PARK_MIN_FS_ 的放大值，
       自動套一次（1366 寬約 200%）。滑桿照舊可調；手動拉過就不再自動。 */
    /* 【令#0928_1751】不再為了六格自動放大；放大滑桿照舊手動。 */
    if (miss.length) $('bdPlan').insertAdjacentHTML('beforeend',
      '<div class="msg err">平面圖查無座標的車位（沒有靜靜消失，列出來）：'+miss.join('、')+'</div>');
  }
  var catCells = BD_CAT ? cells.filter(function(c){ return c.類別 === BD_CAT; }) : cells;
  drawParkStat(fl, catCells);
  drawParkList(fl, catCells);
}

var BD_ZOOM_TOUCHED = false, PARK_MIN_FS_ = 11.5;   /* 令文下限 11px，留 0.5 邊際（量測與級距取整誤差） */
/* ── 【長單_20261117_1210_116 第 4 項】窄視窗：平面圖放大到容器可用寬度 ──────────────
 * 改前實況（總經理 12:00 M01 正式 @497，視窗 865×1400）：車位板平面圖只佔中間一小塊（約四分之一寬），
 *   下方大片空白、字看不清。
 * 真因：圖是**高度驅動**的——`.planwrap` 高 clamp(280px, 100vh-215px, 600px)、`.plan{height:100%}`、
 *   `.pin{height:<縮放>%}`、`img{height:100%;width:auto}` ⇒ 寬度是「高度×圖的長寬比」算出來的，
 *   跟容器有多寬無關。視窗一窄（或圖偏瘦長），寬度就只剩容器的一小部分，旁邊與下方都是空白。
 *   （右側統計表在窄視窗已經會排到下方：樣板 @media (max-width:900px) 那一條，不是這一項的原因。）
 * 修法：畫完量一次真值——圖的實際寬 < 容器可用寬，就把這一張改成**寬度驅動**（.pin width:100%、
 *   img width:100%/height:auto、外框高度放開）。車位格的座標是 `.pin` 的百分比（left/top/width/height 都是 %），
 *   所以換成寬度驅動**不會跑位**。
 * 不碰的：圖本來就等寬或更寬（桌機常態）⇒ 一個字都不動，維持「一層一屏」的原樣；
 *   人動過放大滑桿（BD_ZOOM_TOUCHED）⇒ 照人的，不自動搶。 */
function parkFitWidth_(){
  if (BD_ZOOM_TOUCHED) return;
  var plan = $('bdPlan'); if (!plan) return;
  var pin = plan.querySelector('.pin'); if (!pin) return;
  var img = pin.querySelector('img'); if (!img) return;
  var fit = function(){
    var wrap = plan.parentNode || plan;
    var availW = (wrap.clientWidth || 0) - 2;
    var w = Math.round(pin.getBoundingClientRect().width);
    if (!availW || !w) return;
    if (w >= availW - 2) return;   /* 已經滿寬或更寬：不動 */
    pin.style.display = 'block'; pin.style.width = '100%'; pin.style.height = 'auto';
    img.style.width = '100%'; img.style.height = 'auto';
    try { wrap.style.height = 'auto'; wrap.style.maxHeight = 'none'; wrap.dataset.wfit = '1'; } catch(e) {}   /* 不放開就只看得到放大後的上半張 */
    try { sizeCellFonts(); } catch(e) {}   /* 格子變大 ⇒ 字級重算（原本就跟著實際格寬走） */
  };
  if (img.complete && img.naturalWidth) fit();
  else img.addEventListener('load', fit, { once: true });
}

/* ── 【長單_20261117_1230_121 A 第 2 項】圖框高度吃滿畫面可用高度（留底列）──────────────
 * 改前實況（總經理 11/17 12:1X 用 M01 在正式 @497 實按，865×1400 視窗）：車位板按「放大」之後，
 *   圖只在一個約 250 點高的小框裡捲，框下面整片空白；要找一個車位得在小框裡上下左右一直捲。
 * 真因：`.planwrap` 的高是寫死的 CSS `clamp(280px, calc(100vh - 215px), 600px)`——
 *   ① 上限 600px 是**硬上限**，螢幕再高也不會再長；
 *   ② `100vh - 215` 的 215 是當初量的「卡片外框」常數，板子後來加了頂列／資料時間列／分頁鈕／圖例／
 *      提示列，實際佔掉的早就不是 215 ⇒ 扣太少就超出一屏，扣得不夠多又留一片空白，兩邊都不準；
 *   ③ 放大滑桿一動 `BD_ZOOM_TOUCHED=true`，116 第 4 項那支寬度驅動的 parkFitWidth_ 直接 return，
 *      高度就一直停在那個小框 ⇒ 「放大後更難找」。
 * 做法：不猜常數，畫完**量真值**——拿 `.planwrap` 自己在畫面上的 top，減掉固定底列（#tabbar）的高，
 *   剩下的就是這一框真正可用的高。下限仍留 280px（極矮視窗不壓成一條）。
 *   右欄統計表在兩欄版跟著同一個高（它本來就寫「兩邊同一個上限」）；窄視窗（≤900px）樣板已經把右欄
 *   排到圖下方且 max-height:none，那時候不動它。
 * 不碰的：parkFitWidth_ 已經接手改成寬度驅動（圖比容器窄）那一張 —— 它把高度放開成 auto 是刻意的，
 *   這裡看 data-wfit 旗標就跳過，不要再壓回固定高。 */
function parkFitHeight_(){
  var wrap = document.querySelector('#vBoard .planwrap');
  if (!wrap) return;
  if (wrap.classList.contains('folded')) return;          /* 收合中：高度歸 0 是對的 */
  if (wrap.dataset && wrap.dataset.wfit === '1') return;  /* 寬度驅動那條路已經放開高度 */
  var top = wrap.getBoundingClientRect().top;
  var tb = document.getElementById('tabbar');
  var bot = 0;
  try { bot = tb ? Math.round(tb.getBoundingClientRect().height) : 0; } catch(e) {}
  var avail = Math.round((window.innerHeight || 0) - top - bot - 12);   /* 12＝框與底列之間留一條縫 */
  if (!(avail > 0)) return;
  var h = Math.max(280, avail);
  wrap.style.height = h + 'px';
  wrap.style.maxHeight = 'none';
  var right = document.querySelector('#vBoard .pkright');
  if (right && (window.innerWidth || 0) > 900) right.style.maxHeight = h + 'px';
  return h;
}
/* 字級跟著實際格寬走：一層一屏放大後三行才讀得到，縮小時不會爆框。 */
function sizeCellFonts(){
  var host = $('bdPlan').querySelector('.pin');
  if (!host) return;
  Array.prototype.forEach.call($('bdPlan').querySelectorAll('.pc'), function(el){
    var r = el.getBoundingClientRect(), cw = r.width, ch = r.height;
    /* 【令#0928_1723】六格＝2 欄×3 列：字級取「半格寬放 2 字」與「格高放 3 列」兩者較小，三列一定都看得到 */
    var fs = Math.max(6, Math.min(13, cw * 0.3, ch * 0.55));   /* 【令#0928_1751】格內只剩編號一行 */
    el.style.fontSize = fs.toFixed(1) + 'px';
  });
}

function drawParkStat(fl, cells){
  var cats = [];
  cells.forEach(function(c){ if (cats.indexOf(c.類別)<0) cats.push(c.類別); });
  function cnt(cat, f){ return cells.filter(function(c){ return c.類別===cat && f(c); }).length; }
  function row(label, f, style){
    return '<tr'+(style||'')+'><th>'+label+'</th>'
      + cats.map(function(c){ return '<td>'+cnt(c,f)+'</td>'; }).join('')
      + '<td><b>'+cells.filter(f).length+'</b></td></tr>';
  }
  $('bdPkStat').innerHTML =
    '<tr class="hd"><th colspan="'+(cats.length+2)+'">'+fl+'</th></tr>'
    + '<tr><th style="width:26%">類　別</th>'+cats.map(function(c){ return '<th>'+c+'</th>'; }).join('')+'<th>合計</th></tr>'
    + row('車 位 數', function(){ return true; })
    + row('已售累計', function(c){ return c.色==='藍'; })
    + row('本期新售', function(c){ return c.色==='粉'; }, ' style="background:#ff3399"')
    + row('合計銷售', function(c){ return c.色==='藍'||c.色==='粉'; })
    + row('餘 可 售', function(c){ return c.色===''; })
    + (cells.some(function(c){ return c.演練; }) ? row('（含演練）', function(c){ return c.演練; }) : '');   /* 【令#0930_1228】測驗單佔的車位：銷控已售、不算銷售 */
}

function drawParkList(fl, cells){
  var rows = cells.filter(function(c){ return BD.車位歸屬[c.編號]; }).map(function(c){
    var o = BD.車位歸屬[c.編號];
    return '<tr><td>'+esc(o.標||c.編號)+'</td><td>'+esc(o.戶別)+'</td><td>'+esc(o.客戶)+'</td><td>'+esc(o.業務)+'</td></tr>';
  });
  /* 【令#1002_1337】演練車位也列（統計寫「含演練 N」，清單不能空著）；配給讀不到就印未記 */
  cells.filter(function(c){ return c.演練 && !BD.車位歸屬[c.編號]; }).forEach(function(c){
    var o = c.演練單 || {};
    rows.push('<tr><td>'+esc(c.編號)+' <span class="drill">演練</span></td><td>'+esc(o.戶別 || '未記')+'</td><td>'+esc(o.客戶 || '未記')+'</td><td>'+esc(o.業務 || '未記')+'</td></tr>');
  });
  $('bdPkList').innerHTML = '<tr><th>車位</th><th>戶別</th><th>姓名</th><th>業務</th></tr>'
    + (rows.length ? rows.join('') : '<tr><td colspan="4">本層尚無已配車位</td></tr>');
}

/* ── hover 六行明細浮層（2026-08-30 09:14 急件第 4 項）──────────────────
 * 用 position:fixed＋JS 定位，不放在 <td> 裡：房屋表外層是 overflow:auto，
 * 格子內的絕對定位浮層會被裁掉（尤其最後一列與最右一欄）。 */
var BD_TIP = null;
function bdTipEl(){
  if (!BD_TIP){ BD_TIP = document.createElement('div'); BD_TIP.className = 'bdtip';
    BD_TIP.style.display = 'none'; document.body.appendChild(BD_TIP); }
  return BD_TIP;
}
/* ══ 【長單_20261117_0755_112 第 5 項】點可售戶直接去填單 ════════════════════════
 * 實況：銷控板點（hover）一戶只跳「A2-12F 可售」那張小標籤，要填單得自己切到填單頁再選一次棟別＋戶別。
 * 做法：可售戶的小標籤上多一顆「填這一戶」，按了切到填單頁並帶好棟別、戶別、坪數
 *   —— 帶入走的是現成那一支 rebuildUnitSelects(code)（它會把棟別跟著戶別設好，尾端自己叫
 *      onUnitChange() 帶坪數），**沒有另寫一套帶入**，送出的欄位與值也一個字沒碰。
 * 不出這顆的三種情形：① 已售（houseKind_ 回 sold，含演練單佔住的）② 公司戶／保留（hold）
 *   ③ 沒有填單權限的帳號（老闆檢視 isViewer_()，它連填單頁都進不去）。
 * 浮層原本是純 hover 的 div，滑到浮層上就被 mouseout 收掉 ⇒ 按不到鈕。
 *   這裡把浮層自己也算進「還在格子上」的範圍（mouseout 判 relatedTarget 時多認 .bdtip），
 *   游標離開格子與浮層兩者才收。
 * 單裡沒寫要改 hover／點擊的觸發方式，所以觸發照舊（滑到格子上出標籤），只是標籤上多一顆鈕。 */
function bdCanFill_(u){
  try { if (isViewer_()) return false; } catch(e) {}
  if (!u) return false;
  try { if (allowedViews_().indexOf('form') < 0) return false; } catch(e) {}
  return houseKind_(u) === 'avail' && !u.演練;
}
function bdUnitOf_(code){
  var r = null;
  try { (BD && BD.銷控 || []).forEach(function(u){ if (u.戶別 === code) r = u; }); } catch(e) {}
  return r;
}
function bdFillThis_(code){
  if (!code) return;
  var u = bdUnitOf_(code);
  if (!bdCanFill_(u)) return;
  if (BD_TIP) BD_TIP.style.display = 'none';
  /* 【長單_20261117_1210_116 第 2 項】這一趟是「從銷控板指定某一戶進來」⇒ restoreDraft() 不要問舊草稿、也不要灌。
     旗標在這裡立（view('form') 之前，因為 view 當場就會去 loadUnits→restoreDraft），由 bdApplyFill_ 收尾時放掉。 */
  BD_FILL_FROM_BOARD_ = true;
  try { draftAskClose_(); } catch(e) {}   /* 之前那一趟已經問出來的黃框，當場收掉（不然按「接著填」還是會蓋掉剛選的戶） */
  view('form');
  /* UNITS 還沒載（第一次進填單）時 view('form') 會去 loadUnits()，它載完自己會 rebuildUnitSelects()
     ⇒ 把要帶的戶別記在 BD_FILL_WANT_，由那一支載完後套用；已經載好就當場帶。 */
  if (UNITS && UNITS.length){ BD_FILL_WANT_ = ''; bdApplyFill_(code); }
  else BD_FILL_WANT_ = code;
}
var BD_FILL_WANT_ = '';
var BD_FILL_FROM_BOARD_ = false;   /* 【單116 第 2 項】見 bdFillThis_／restoreDraft */

/* ── 【長單_20261117_1230_121 A 第 1 項】車位也要有「下一步」────────────────────────
 * 實況：車位板點一個可售車位，詳情列只有字，沒有任何可按的；要下單得自己切填單頁再選一次樓層＋編號。
 * 做法照房屋格那顆「填這一戶」：切到填單頁，把車位編號 1 設好，再叫現成的 onParkNoChange('')
 *   —— 層別、型式、售價都由它依《車位資料》帶（S-16 那一段），**沒有另寫一套帶入**，
 *   送出的欄位與值一個字沒碰。
 * 不出這顆的情形：① 已售／被預約單佔住／保留／公司保留 ② 演練車位 ③ 沒有填單權限（V01 檢視帳號）。
 * PARKS 還沒載（第一次進填單）時記在 BD_FILL_PARK_WANT_，由 loadUnits 載完那一行套用，與戶別那條路同一個掛點。 */
function bdCanFillPark_(c){
  try { if (isViewer_()) return false; } catch(e) {}
  if (!c) return false;
  try { if (allowedViews_().indexOf('form') < 0) return false; } catch(e) {}
  if (c.演練) return false;
  if (c.色) return false;                                      /* 灰＝保留／公司保留，藍／粉＝已售 */
  if (String(c.狀態 || '').indexOf('已售') >= 0) return false;
  if (String(c.狀態 || '') === '保留') return false;
  var o = null;
  try { o = (BD && BD.車位歸屬 || {})[String(c.編號)] || null; } catch(e) {}
  if (o && (o.戶別 || o.客戶 || o.已售)) return false;          /* 已被訂購主檔配走（業務端只拿得到 已售:true） */
  return true;
}
var BD_FILL_PARK_WANT_ = '';
function bdFillPark_(no){
  if (!no) return;
  var c = null;
  try { (BD && BD.車位 || []).forEach(function(x){ if (String(x.編號) === String(no) && x.樓層 === BD_FL) c = x; }); } catch(e) {}
  if (!bdCanFillPark_(c)) return;
  BD_FILL_FROM_BOARD_ = true;                                   /* 同單116 第 2 項：從板子指定進來，不問舊草稿 */
  try { draftAskClose_(); } catch(e) {}
  view('form');
  if (PARKS && PARKS.length){ BD_FILL_PARK_WANT_ = ''; bdApplyFillPark_(no); }
  else BD_FILL_PARK_WANT_ = String(no);
}
/* ── 【長單_20261117_1722_131 第一件】從車位板帶車位進來，有當日草稿時誤報「清單裡沒有這一個」──
 * 現象（總經理 2026-11-17 16:5X、M01、測試網址、真滑鼠）：B1F 點 85 號（可售、未配）→「用這個車位填單」
 *   → 黃底「填單頁的車位清單裡沒有這一個（可能剛被別人選走）。請重新選一次車位。」
 *   填單頁上是 M01 中午留的當日草稿（A1-15F、車位 B3F 1 號、180 萬）。
 * 真因（實碼坐實，不是猜）：`parkNo` 的選項是 `rebuildParkSelects()` 依 `$('parkFloor')` 的值過濾出來的
 *   —— 該支第 4 行 `if (floor && p.floor !== floor) return false;`。
 *   這一趟之前填單頁已經有過草稿（或自己選過層別），`parkFloor` 停在 B3F ⇒ 選項裡只有 B3F 的編號，
 *   B1F 的 85 當然不在裡面，於是走進那句「可能剛被別人選走」的誤報。
 *   舊碼完全沒有設層別，是靠 `onParkNoChange('')` 事後從《車位資料》把層別帶回來——
 *   但那一步在「比對選項」之後，比對就已經先失敗了。
 *   121 的工人是在**沒有草稿**的帳號上用 1 號測的：`parkFloor` 空＝不過濾 ⇒ 全層的編號都在清單裡，所以沒抓到。
 *   （另一個備選真因「B1F 清單還沒載好」排除：PARKS／parkFloors 是 `loadUnits` 同一次 `api_units` 一起到的，
 *     沒載好時走的是 `BD_FILL_PARK_WANT_` 那條延後路徑，不會走到這裡。）
 * 改法：比對選項**之前**先把層別設成《車位資料》裡那一顆的層別並重列編號；帶完才比對。
 *   單116 第 2 項（有草稿不問、不靜靜蓋掉客戶資料）照舊：`BD_FILL_FROM_BOARD_` 仍然擋掉 restoreDraft 的詢問與灌值，
 *   這裡**只動車位那四欄**（編號／層別／型式／售價），客戶姓名、電話、戶別、坪數一個字都不碰。
 *   兩者衝突的那一格是「草稿本來就填了另一顆車位」：單要求「不論有沒有草稿都要真的帶到」⇒ 車位欄以板子帶進來的為準，
 *   但**把換掉的那一顆寫在訊息裡**（不靜靜換）。
 *   旗標 `BD_FILL_FROM_BOARD_` 原本只在 `bdApplyFill_()`（戶別那條路）放掉、車位這條路漏放 ⇒ 一併補，
 *   否則按過車位鈕之後自己切回填單，112 第 4 項的舊草稿詢問就永遠不會再出現。 */
function bdApplyFillPark_(no){
  try {
    try { draftAskClose_(); } catch(e) {}
    var sel = $('parkNo'); if (!sel) return;
    no = String(no);
    var i, p = null;
    for (i = 0; i < PARKS.length; i++) if (String(PARKS[i].no) === no) { p = PARKS[i]; break; }
    /* 同一顆已經在第 2／3 個車位欄裡：不報錯、不重複帶（rebuildParkSelects 的 others 過濾本來就會把它濾掉） */
    var inOther = '';
    ['2','3'].forEach(function(o){ var e2 = $('parkNo' + o); if (!inOther && e2 && String(e2.value) === no) inOther = o; });
    if (inOther){
      say('fMsg','ok','車位 ' + no + ' 已經填在第 ' + inOther + ' 個車位欄了，沒有重複帶入。接著選戶別與填客戶資料。');
      window.scrollTo(0,0);
      return;
    }
    var was = String(sel.value || '');                                  /* 草稿／先前選的那一顆，換掉要說 */
    var fsel = $('parkFloor');
    if (p && p.floor && fsel){
      fsel.value = p.floor;
      if (String(fsel.value) !== String(p.floor)){                      /* 層別清單（api_units 的 parkFloors）沒有這一層 ⇒ 自己補上，不要卡住 */
        var op = document.createElement('option');
        op.value = p.floor; op.textContent = p.floor;
        fsel.appendChild(op); fsel.value = p.floor;
      }
      rebuildParkSelects();                                             /* 依新層別重列編號，85 才會在清單裡 */
      sel = $('parkNo');
    }
    var ok = false;
    for (i = 0; i < sel.options.length; i++) if (String(sel.options[i].value) === no) ok = true;
    if (!ok){
      /* 真的帶不進來時把**實際原因**寫出來，不要一律推給「剛被別人選走」 */
      say('fMsg','warn', p === null
        ? ('銷控板要帶入車位 ' + no + '，但填單頁這一次讀到的《車位資料》裡沒有這個編號（板子與填單頁不是同一次讀表）。請重新選一次車位。')
        : ('銷控板要帶入車位 ' + no + '（' + (p.floor || '層別不明') + '），但填單頁的清單把它標成不可選'
           + (p.available ? '' : '（已配／已售）') + '，可能剛被別人選走。請重新選一次車位。'));
      return;
    }
    sel.value = no;
    onParkNoChange('');
    say('fMsg','ok','已帶入車位 ' + no + '（層別 ' + ($('parkFloor') ? $('parkFloor').value : '')
      + '・型式 ' + ($('parkType') ? ($('parkType').value || '未分類') : '')
      + '・售價 ' + ($('parkPrice1') ? ($('parkPrice1').value || '待確認') : '') + ' 萬）'
      + ((was && was !== no) ? ('，原本第 1 個車位欄的 ' + was + ' 號已換成這一顆（客戶資料沒有動）') : '')
      + '，接著選戶別與填客戶資料。');
    window.scrollTo(0,0);
  } catch(e) {}
  BD_FILL_FROM_BOARD_ = false;   /* 【單131】與 bdApplyFill_ 同一個收尾：這一趟帶入做完，之後自己切填單進來舊草稿照舊會問 */
}
function bdApplyFill_(code){
  try {
    try { draftAskClose_(); } catch(e) {}   /* 【單116 第 2 項】帶戶別進來就不問舊草稿 */
    rebuildUnitSelects(code);   /* 棟別跟著戶別走、坪數由它尾端的 onUnitChange() 帶 */
    var ok = $('unit') && $('unit').value === code;
    say('fMsg', ok ? 'ok' : 'warn', ok
      ? ('已帶入 ' + code + '（棟別、戶別、坪數都填好了），接著填客戶資料。')
      : ('銷控板要帶入 ' + code + '，但填單頁的戶別清單裡沒有這一戶（可能剛被別人下單）。請重新選一次戶別。'));
  } catch(e) {}
  /* 【長單_20261117_1210_116 第 2 項】這一趟帶戶別的事做完了 ⇒ 旗標放掉：
     之後業務自己從底欄切「填單」進來，舊草稿照舊會問（112 第 4 項那一條沒有被關掉）。 */
  BD_FILL_FROM_BOARD_ = false;
}
$('bdHouse').addEventListener('mouseover', function(e){
  var td = e.target.closest('td'); if (!td || !td.dataset.det) return;
  var t = bdTipEl();
  var code = td.dataset.ttl || '';
  var canFill = bdCanFill_(bdUnitOf_(code));
  t.innerHTML = '<b>'+esc(code)+'</b>'
    + td.dataset.det.split('\n').map(function(x){ return '<div>'+esc(x)+'</div>'; }).join('')
    + (canFill ? '<div style="margin-top:6px"><button class="btn" type="button" data-bdfill="'+escAttr(code)+'" style="padding:4px 12px">填這一戶</button></div>' : '');
  t.style.display = 'block';
  var r = td.getBoundingClientRect(), th = t.getBoundingClientRect();
  var top = r.bottom + 4, left = r.left;
  if (top + th.height > window.innerHeight - 6) top = r.top - th.height - 4;   /* 下方放不下就翻到上方 */
  if (left + th.width > window.innerWidth - 6) left = window.innerWidth - th.width - 6;
  t.style.top = Math.max(6, top) + 'px'; t.style.left = Math.max(6, left) + 'px';
});
$('bdHouse').addEventListener('mouseout', function(e){
  if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('#bdHouse')) return;
  /* 【長單_20261117_0755_112 第 5 項】滑到浮層上（要按「填這一戶」）不算離開 */
  if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.bdtip')) return;
  if (BD_TIP) BD_TIP.style.display = 'none';
});
/* 【長單_20261117_0755_112 第 5 項】浮層自己的 mouseleave 才真的收掉；浮層上可以點鈕 */
(function(){
  var t = bdTipEl();
  t.style.pointerEvents = 'auto';
  t.addEventListener('mouseleave', function(){ t.style.display = 'none'; });
  t.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('[data-bdfill]') : null;
    if (!b) return;
    bdFillThis_(b.getAttribute('data-bdfill'));
  });
})();

/* ── 車位平面圖預設收合，點樓層才展開（同一裁示）───────────────────── */
var BD_PLAN_OPEN = false;
function applyPlanFold(){
  var w = document.querySelector('#vBoard .planwrap');
  if (!w) return;
  w.classList.toggle('folded', !BD_PLAN_OPEN);
  var h = $('bdPlanHint');
  if (h) h.textContent = BD_PLAN_OPEN ? '平面圖已展開（再點一次同樓層可收合）'
                                      : '平面圖已收合 —— 點上方任一樓層展開';
}
$('bdFloors').onclick = function(e){
  var b = e.target.closest('button'); if (!b) return;
  /* 點同一層＝收合／展開切換；點別層＝切層並展開。 */
  if (b.dataset.f === BD_FL) BD_PLAN_OPEN = !BD_PLAN_OPEN;
  else { BD_FL = b.dataset.f; BD_PLAN_OPEN = true; }
  applyPlanFold(); renderPark();   /* 【令#0928_1732】先展開再畫：收合中量不到格寬，字級會算錯 */
};
$('bdCats').parentNode.onclick = function(e){
  var b = e.target.closest('button'); if (!b || b.dataset.c === undefined) return;
  BD_CAT = b.dataset.c;
  if (BD_CAT) BD_PLAN_OPEN = true;   /* 【令#0928_1346】點類別就把平面圖打開，不讓畫面停在收合的空白 */
  applyPlanFold(); renderPark();   /* 【令#0928_1732】先展開再畫：收合中量不到格寬，字級會算錯 */
};
$('bdZoom').oninput = function(){ BD_ZOOM_TOUCHED = true; drawFloor(); };
/* 【令#0928_1751】點平面圖上的車位格才出詳情（沒值的欄不印）。 */
$('bdPlan').addEventListener('click', function(e){
  var el = e.target.closest ? e.target.closest('.pc[data-no]') : null; if (!el || !BD) return;
  var no = el.getAttribute('data-no'), c = null;
  BD.車位.forEach(function(x){ if (x.編號 === no && x.樓層 === BD_FL) c = x; });
  if (!c) return;
  var o = BD.車位歸屬[no] || {};
  var st = c.演練 ? '已售（演練）' : (o.戶別 || o.客戶 ? '已售' : (c.色 === '灰' ? parkStLabel_('保留', c.類別) : (c.色 ? '已售' : '可售')));   /* 【交接173】灰格不印「保留」；【長單_20261115_1720_47】無障礙保留席例外，印「公司保留」 */
  /* 【令#1002_1337】演練車位跟房屋格一樣帶配給哪戶／單號／客戶／業務；沒配給任何戶一律標「未配」 */
  var dj = c.演練 ? (c.演練單 || {}) : null, own = dj || o;
  /* 【長單_20261117_1230_121 A 第 1 項】型式一律印（原本「標準就不印」⇒ 本案絕大多數車位一個字都沒有）；
     售價印《車位資料》的標價，業務端伺服器已經把 c.標價 拿掉 ⇒ 這一列自己不會出現。 */
  var pv = (c.標價 === '' || c.標價 === null || c.標價 === undefined) ? '' : (Number(c.標價).toLocaleString() + ' 萬');
  var rows = [['車位', no], ['型式', c.類別 || '標準'], ['狀態', st], ['售價', pv], ['配給戶別', own.戶別 || (dj ? '未記' : '未配')],
              ['單號', own.單號 || ''], ['客戶', own.客戶 || ''], ['業務', own.業務 || '']]
    .filter(function(r){ return r[1]; });
  var d = $('bdPkDet');
  if (!d){ d = document.createElement('div'); d.id = 'bdPkDet'; d.className = 'pkdet'; $('bdPlan').parentNode.insertBefore(d, $('bdPlan')); }
  d.innerHTML = rows.map(function(r){ return '<span><i>'+esc(r[0])+'</i>'+esc(r[1])+'</span>'; }).join('')
    /* 【長單_20261117_1230_121 A 第 1 項】配合 112 第 5 項「點可售戶直接去填單」：可售車位也給一顆下一步 */
    + (bdCanFillPark_(c) ? '<span style="flex:0 0 auto"><button class="btn" type="button" id="bdPkFillBtn" data-pkfill="'+escAttr(no)+'" style="padding:4px 12px">用這個車位填單</button></span>' : '');
  d.style.display = '';
});
/* 【長單_20261117_1230_121 A 第 1 項】車位詳情上那顆鈕（委派在 #vBoard 上，詳情列每次都重畫） */
document.addEventListener('click', function(e){
  var b = e.target && e.target.closest ? e.target.closest('[data-pkfill]') : null;
  if (!b) return;
  bdFillPark_(b.getAttribute('data-pkfill'));
});
$('bdReload').onclick = function(){ loadBoard(true); };   /* 【令#0928_2149】重新整理不先清空板子：舊格留著、新資料到了換上 */
window.addEventListener('resize', function(){ if (BD && PLANS) { sizeCellFonts(); try { parkFitHeight_(); } catch(e) {} } });   /* 【單121 A 第 2 項】視窗變高變矮，圖框跟著吃滿 */



/* ══════════ 《指令單_20260830_2120》填單四步化與地址選單 ══════════════════
 * 令文一句話：「業務在 14 吋筆電上，一張紅單 3 分鐘內填完，不漏必填、不看說明文字。」
 * 所以這一段只動**組織與輸入方式**：
 *   ・欄位一個都沒刪、id 一個都沒改 ⇒ payload／草稿／《預約單主檔》90 欄對應完全不變
 *   ・特別約定七條逐字照 110.04.20 版、徵詢必填、送出檢核式一律不動
 * 改前已逐格比對本植紅單實物（IMG_8767 111.5.19／IMG_8852 113.2.13），
 * 差異表見信箱 22:5X 那則。
 */

/* ── 步驟定義 ────────────────────────────────────────────────────
 * ⚠ 令文本身有兩種順序：單文正文「①訂購人 ②戶別車位 ③價金 ④約定」，
 *   交接檔記的 21:2X 口頭補充是「①戶別車位 ②價金 ③訂購人 ④約定」。
 *   本班照**單文正文**（有白紙黑字，且與本植紅單第 1 列就是訂購人一致），
 *   並把順序做成這一個常數 —— 要改成口頭補充那版，**把這個陣列的前三項對調即可**，
 *   欄位、驗證、送出邏輯一行都不用動。已列信箱待裁。 */
/* 2026-08-31《裁示單_0025》第 1 項定案：**改用 21:2X 口頭補充那版順序**
   （①戶別車位 ②價金訂金六格 ③訂購人 ④裝潢代刻約定徵詢）。
   理由照裁示：口頭補充晚於 21:20 單文，後令優先；現場節奏是**先鎖戶**。
   表頭（單號／日期）留在第 ① 步：它是這張單的身分，填單第一件事就是它，
   口頭版沒點名它，但把它丟到第 ③ 步會變成「先填了兩步才寫日期」。
   要改回單文版：把前三項對調回去即可，欄位與驗證一行都不用動。 */
/* 【令#0928_2001】A：刪 1.2.3.4 四步，改單一長頁，由上到下四段（段頭不編號）：
 *   戶別／車位＋訂購人 → 價金／訂金／六格／兩日期 → 收款（必填） → 裝潢／代刻／約定
 * B：實收、付款明細、代收款、刷卡、票據全部攤開在「收款」段；刷卡／票據跟著收法出。
 *   不設「放行後補填」「其他」收合組；應補與預付重複，業務頁只留預付（應補欄收起、放行不再要）。
 * 卡片一樣是「搬 DOM、不重建」，欄位 id 一個都沒改 ⇒ payload／草稿／主檔對應不變。 */
/* 【2026-10-07 21:40 Jeffrey】裝潢、備註、贈品、代簽往上移：代簽跟姓名一起；要填金額的一起（價格→裝潢→贈品→六格→訂金→日期）；
   要寫備註的一起（特別約定→備註→代刻）。實收改選填，移到收款段最後、段名拿掉「必填」。仍照 0831 裁示先鎖戶。只動順序，欄位 id 不變。 */
/* 【長單_20261117_1850_132】Jeffrey 11/17 18:42「你用排版就這麼複雜，那如果很多 500 戶的大樓要怎麼辦」
 * ＋18:4X 按鈕「全站一起簡化」⇒ 他講的是**畫面太複雜**（127 只壓了列數，東西沒變少）。
 * 這一版：原本 19 塊各自一張卡 → 5 塊。欄位一個都不刪、name／id 一個都不改（回歸與送單都靠它）。
 * 併法照單文與紙本紅單由上到下的順序：
 *   ① 戶別車位＝填單資料（單號、日期）＋戶別＋車位
 *   ② 訂購人  ＝訂購人＋共同訂購人（收合）＋代簽（收合）
 *   ③ 價金    ＝價格＋裝潢（方案試算預設收合）＋贈品（收合）＋六格
 *   ④ 收款    ＝訂金（刷卡／票據跟著收法出）＋日期＋代收款＋實收＋付款明細
 *   ⑤ 約定    ＝代刻印章與雙證件＋特別約定（含徵詢）＋備註（收合）
 * 原本那三條分段標題列（.fsec-h）不是另外多出來的字：它就是這 5 塊自己的標題，
 * 所以「拿掉兩條分段標題列」＝段數從 3 變 5、每一段升成一塊，不再有「段頭＋卡標題」兩層。 */
var STEPS = [
  { t: '戶別車位', cards: ['cHead','cUnit','cPark'] },
  { t: '訂購人',   cards: ['cBuyer','cCo','cProxy'] },
  { t: '價金',     cards: ['cPrice','cReno','cGift','cSix'] },
  /* 刷卡／票據明細跟著「收法」出，排在訂金正下方（payViz 照舊，一個字沒改） */
  { t: '收款',     cards: ['cDeposit','cCard','cChk','cMile','cCollect','cRecv','cPay'] },
  { t: '約定',     cards: ['cSeal','cTerms','cNote'] }
];
/* 【長單_20261117_2224_139】框內小標題的唯一例外：單文第 1 條點名「會被收合／展開的那幾個」
   ——共同訂購人（cCo）、代簽（cProxy）、贈品（cGift）、備註（cNote）。
   方案試算（#planFold）本來就是 cReno 裡的 .sub、不在 STEPS 裡，標題照舊留著 ⇒ 連它共 5 個。
   其餘 14 個小標題收起來（字留在原地，只是不佔畫面）⇒ 看得到的標題數＝5 個框＋5 個可收合小節＝10。 */
var 留小標題_ = { cCo: 1, cProxy: 1, cGift: 1, cNote: 1, cTerms: 1 };   /* 【交接257 UI 去噪 5】特別約定也留標題：未勾選預設收合（含桌機），點標題展開 */
var PAY_VIZ_ = null;

function buildSteps(){
  var host = $('vForm');
  STEPS.forEach(function(st, i){
    var box = document.createElement('div');
    /* 【單 132】這一段**就是**那一塊：加上 .card ⇒ 它才是畫面上有外框的區塊 */
    box.className = 'card fsec'; box.id = 'fsec' + i;
    var h = document.createElement('h2');
    h.className = 'fsec-h'; h.textContent = st.t;
    box.appendChild(h);
    var 第一節 = true;
    st.cards.forEach(function(id){
      var el = $(id); if (!el) return;
      /* 【單 132】降級：拿掉 .card（不再是獨立區塊）、加上 .sub（同一塊裡的小節）。
         只動 class，元素本身連搬都是原來那一顆 ⇒ 既有事件綁定、草稿、payload 全不受影響。
         details.card.fold 拿掉 card 之後剩 fold+sub，收合行為由 details.fold.sub 那組 CSS 接手。 */
      el.classList.remove('card');
      el.classList.add('sub');
      /* 【單 139】框內小標題收起來（例外見 留小標題_）。
         ・一般小節：收 h2（.subh-off ⇒ display:none，字還在 DOM）。
         ・details（cTerms 特別約定，本來就 open）：收整條 summary；open 的內容照舊看得到，
           只是不再有那一行標題，也不再能收合——東西變少，不是變多。
         ・第一節不畫分隔線（它緊接在框標題下面，再畫一條是多的）。 */
      if (!留小標題_[id]){
        var sm = el.querySelector(':scope > summary');
        if (sm) sm.classList.add('subh-off');
        else { var h2 = el.querySelector(':scope > h2'); if (h2) h2.classList.add('subh-off'); }
        if (!第一節) el.classList.add('subh-line');
        /* 【長單_20261118_0712_144 第一件1】summary 一藏起來，details 就再也打不開 ⇒ 一併強制 open。
           真滑鼠實測（390 寬、正式 @508）：#cTerms.open=false 且 summary 已 display:none
           ⇒ 特別約定 7 顆（#sp1–#sp7）與「徵詢（必填）」兩顆（#consentYes／#consentNo）
           document.elementFromPoint 回 null、像素點擊 false→false 全不動，使用者也沒有任何地方可以展開。
           真因：foldOnPhone_（前端_js.html:3629）在 ≤430px 對 details.card.fold removeAttribute('open')，
           而 139 這一段只藏標題、沒把 open 補回來（139 原註自己寫的前提是「cTerms 本來就 open」）。
           這一行就是把那個前提補成事實：東西變少（沒有標題列），不是變少到看不見。 */
        if (sm && el.tagName === 'DETAILS') el.open = true;
      }
      第一節 = false;
      box.appendChild(el);   // 搬 DOM，不重建：既有事件綁定都跟著走
    });
    host.insertBefore(box, null);
  });
  /* 刷卡／票據明細跟著「收法」出：刷卡、併用出刷卡；支票、併用出票據 */
  var payViz = function(){
    var m = $('depositMethod').value;
    $('cCard').style.display = (m === '刷卡' || m === '併用') ? '' : 'none';
    $('cChk').style.display  = (m === '支票' || m === '併用') ? '' : 'none';
  };
  $('depositMethod').addEventListener('change', payViz); payViz(); PAY_VIZ_ = payViz;
  /* 簽約金額＝六格簽約金，同一數不寫兩次：簽約金額欄收起、跟著六格走 */
  $('signAmount').parentNode.style.display = 'none';
  $('topupAmount').parentNode.style.display = 'none';   /* 應補與預付重複：業務頁只留預付；放行也不再要應補 */
  /* 單一長頁：沒有上一步／下一步，送出一直在底欄 */
  $('btnPrev').style.display = 'none';
  $('btnNext').style.display = 'none';
  $('btnSubmit').style.display = '';
}

/* ── 說明文字收進 (i)（令文一之4）──────────────────────────────────
 * 只收「開頁就在那裡的靜態說明」。程式後來寫進去的動態訊息照常顯示 ——
 * 那是回饋不是說明，藏起來就變成靜默失敗（今晚整夜在抓的就是這種病）。 */
var TIPBOX = null;
/* 【交接379 瘦身】原本 meTip_／foldHints 各抄一份（見 交接379/報告.md）；【C12】觸控裝置沒有 mouseleave，點 (i) 以外任何地方就收起 */
function tipInit_(){
  if (TIPBOX) return;
  TIPBOX = document.createElement('div'); TIPBOX.className = 'tipbox';
  document.body.appendChild(TIPBOX);
  document.addEventListener('click', function(e){
    var t = e.target;
    if (TIPBOX && !(t && t.closest && t.closest('.ihelp'))) TIPBOX.style.display = 'none';
  }, false);
}
function tipShow_(i, txt){
  TIPBOX.textContent = txt;
  var r = i.getBoundingClientRect();
  TIPBOX.style.display = 'block';
  TIPBOX.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 320)) + 'px';
  TIPBOX.style.top = (r.bottom + window.scrollY + 4) + 'px';
}
function tipHide_(){ TIPBOX.style.display = 'none'; }
function foldHints(){
  tipInit_();
  /* 【長單_20261117_1850_132】三件事一起改：
   * (1) 收字的方式從「把字清空＋存進 dataset」改成「字留在原地，只加 .tipped 讓它不佔畫面一行」。
   *     為什麼：清空 textContent 會讓既有回歸的「文字」判準（讀 textContent）整批變紅，
   *     而那些項目檢查的是**說明文字的內容對不對**，不是「它有沒有佔一行」。字留著 ⇒ 判準不必放寬。
   * (2) 連 .mini 一起收：單文點名的六格算法、代收款那兩行、日期那行、車位那行、戶別那行、草稿那行
   *     都是 .mini 不是 .hint。但**短的 .mini 是欄位標籤不是說明**（「車位 1（主車位）」「（篩選用，可不選）」
   *     「選填」），收掉會看不懂 ⇒ 只收「獨占一行且 >=20 字」的那種；label 裡的括號註解一律不動。
   *     紅單條文本文（徵詢那段）掛 data-nofold="1"，不准收。
   * (3) 看守器：程式**後來**寫進來的字裡只要有問題記號（⚠／沒配足／失敗／忙碌…）就把 .tipped 拿掉、
   *     照舊直接顯示 —— 單文的唯一例外就是這個；其餘動態字（民國年、自動帶入了什麼）繼續躲在 (i) 裡。
   *     沒有這一條，「這一戶還缺幾個車位，沒配足送不出去」會被藏起來變成靜默失敗。 */
  var 問題記號 = /⚠|✗|沒配足|配不足|不符|失敗|忙碌|重試|逾期|不可選|被別人|請重新|錯誤|超過|不足/;
  /* 【單 139】行內小字裡點名要收的（見下面 .mini 那一段的理由）。 */
  var 強收_ = { pkAddHint: 1 };
  /* 【單 139】**恆收**：這一格的字只由一支「組說明字」的函式寫，不可能是「這張單現在有問題」的提示
     ⇒ 不走 問題記號 那道例外。實測踩到的坑：六格算法那段話裡有「算出來**不足**一萬的零頭不進貸款」，
     而 問題記號 裡有「不足」⇒ 看守器把它當成問題提示、照舊整整三行印在畫面上（本趟治具 02:35 抓到）。
     #sixAutoNote 的字一律出自 sixNotePlain_（單 112 定稿的白話版），沒有別的來源。 */
  var 恆收_ = { sixAutoNote: 1 };
  /* 宣告順序：收 → 看守_ 都是 var 函式運算式（不提升），但真正被呼叫是在本函式最後那兩個 forEach，
     那時兩支都已賦值 ⇒ 不會 undefined。別把下面那兩個 forEach 往上搬。 */
  var 看守_;
  /* 【長單_20261117_2224_139 第 3 條】「一個欄位／一個小節最多一顆 ⓘ（兩顆的併成一顆）」。
     總經理 11/17 22:2X 在 @501 實看：「方案試算」旁邊連兩顆 ⓘ（本趟 DOM 實量：方案試算 2 顆、特別約定 3 顆）。
     真因＝每一段說明字各自 new 一顆 ⓘ 掛到同一個標題上。改成：同一個 host 只生一顆，
     後來的字併進同一顆的字源陣列，點開一次看完（.tipbox 加了 white-space:pre-line 才會真的換行）。 */
  var 掛i_ = function(host, 取字){
    if (!host) return null;
    var ex = host.querySelector(':scope > .ihelp[data-tipfor="1"]');
    if (ex && ex.__src){ ex.__src.push(取字); return ex; }
    var i = document.createElement('span');
    i.className = 'ihelp'; i.textContent = 'i'; i.dataset.tipfor = '1';
    i.__src = [取字];
    var 全字 = function(){
      var a = [], k, t;
      for (k = 0; k < i.__src.length; k++){
        t = String(i.__src[k]() || '').trim();
        if (t && a.indexOf(t) < 0) a.push(t);
      }
      return a.join('\n');
    };
    i.onmouseenter = function(){ tipShow_(i, 全字()); };
    i.onmouseleave = tipHide_;
    i.onclick = i.onmouseenter;          // 觸控裝置點一下也看得到
    host.appendChild(i);
    return i;
  };
  /** HTML 裡用 data-tiphost="某個 id" 指定 ⓘ 掛哪裡（徵詢那兩段字都掛「※ 徵詢（必填）」那一行）。 */
  var 指定掛點_ = function(h){
    var id = (h.dataset && h.dataset.tiphost) ? h.dataset.tiphost : '';
    return id ? (document.getElementById(id) || null) : null;
  };
  var 收 = function(h, host, 門檻){
    if (h.dataset.nofold === '1') return;
    if (h.dataset.tipped === '1') return;
    host = 指定掛點_(h) || host;
    /* 沒有地方掛 ⓘ 就**不收**：寧可那一行照舊看得到，也不要把字藏起來卻沒有任何入口（靜默吃字）。 */
    if (!host) return;
    var txt = String(h.textContent || '').trim();
    /* 開頁時是空的那些格（#hUnit／#hOrderDate／#hDeposit… 字都是程式後來寫進去的）：
       現在不掛 (i)（掛了會是一顆點開沒東西的 i），只先裝看守器；
       第一次被寫進字的那一刻才決定——有問題記號就直接顯示，其餘收進 (i)（那時才生 i）。 */
    if (!txt){ 看守_(h, host, 門檻); return; }
    h.dataset.tipped = '1';
    h.dataset.tip = txt;
    h.classList.add('tipped');           // 字留原地，只是不佔畫面一行
    掛i_(host, function(){ return String(h.dataset.tip || h.textContent || '').trim(); });
    看守_(h, host, 門檻);
  };
  /** 看守器：之後誰改了這一格的字，就地重判要不要露出來（有問題記號＝照舊直接顯示）。
      第一次有字而還沒有 (i) 時，當場補一顆 (i)。同一格只裝一次。 */
  看守_ = function(h, host, 門檻){
    if (h.dataset.watch === '1') return;
    h.dataset.watch = '1';
    try {
      new MutationObserver(function(){
        var t = String(h.textContent || '').trim();
        if (!t) { h.classList.add('tipped'); return; }
        h.dataset.tip = t;
        if (!恆收_[h.id] && 問題記號.test(t)) { h.classList.remove('tipped'); return; }
        /* 【單 139】門檻（.mini 那一路帶 12）：後來寫進來的字很短＝欄位標籤不是說明，照舊顯示、不生 ⓘ。
           沒有這一條，#pkAddHint 這類格子被寫進「目前 1 個車位」之前的短字也會被收掉。 */
        if (門檻 && t.length < 門檻) { h.classList.remove('tipped'); return; }
        h.classList.add('tipped');
        if (h.dataset.tipped !== '1'){
          h.dataset.tipped = '1';
          掛i_(host, function(){ return String(h.dataset.tip || h.textContent || '').trim(); });
        }
      }).observe(h, { childList: true, characterData: true, subtree: true });
    } catch (e) {}
  };
  /* ① .hint：照舊只認**同一格裡的直接子 label**。
     ⚠ 用 querySelector('label') 會在「說明文字不在欄位格裡」時（例如地址那條）往上抓到整張卡的
     第一個 label，於是姓名那一格長出兩個 (i)。實測一次就看到了。
     收不進那一格的 label 時**不再原樣顯示**，改掛到所在小節的標題上（單文：畫面上平常不留整行說明）。 */
  Array.prototype.forEach.call($('vForm').querySelectorAll('.hint'), function(h){
    var cell = h.parentNode;
    var lab = cell ? cell.querySelector(':scope > label') : null;
    收(h, lab || 標題旁_(h) || cell);
  });
  /* ② .mini：只收「獨占一行」且夠長的那種 */
  Array.prototype.forEach.call($('vForm').querySelectorAll('.mini'), function(m){
    if (m.closest('label')) return;                                  // label 裡的括號註解＝欄位標籤的一部分
    var d = '';
    try { d = getComputedStyle(m).display; } catch (e) { d = 'block'; }
    /* 【單 139】行內的小字原本整批跳過。但 #pkAddHint 就是行內的，而總經理 11/17 21:39 在 @501
       看到的「目前 1 個車位（紅單『共＿位』請填車位數，一戶最多 3 位）｜這一戶要配 1 個車位，已選 1 個。」
       整句就是它 ⇒ 點名收（強收_）。它的 ⚠ 版本（還缺幾個、沒配足送不出去）照舊由看守器直接顯示。 */
    if (d.indexOf('inline') === 0 && !強收_[m.id]) return;
    var mt = String(m.textContent || '').trim();
    if (/^車位\s*\d/.test(mt)) return;                                  // 群組標籤：「車位 1（主車位）」「車位 2」
    /* 【單 139】開頁時是空的 .mini 原本在這裡就被「短於 12 字」擋掉 ⇒ 連看守器都沒裝，
       後來被寫進字照樣佔整整幾行。#sixAutoNote（六格下面那三行算法）就是這樣活下來的：
       form2120Init 先 appendChild 一個空的 .mini，字是之後 sixAuto() 才寫進去的。
       改成：空的也進 收()（它會只裝看守器、不生空 ⓘ），門檻 12 一起帶進去。 */
    if (mt && mt.length < 12) return;                                  // 已經有字而很短的＝欄位標籤，不是說明
    收(m, 標題旁_(m) || m.parentNode, 12);
  });
  /* ③ 【單 139 第 2、6 條】頂端那一行（本單為登錄；正式憑證＝紙本紅單三聯）也收進 ⓘ：目標是常駐說明字 0 行。
     ⓘ 掛第一塊的框標題旁邊，不另外佔一行；字留在原地（.notice.tipped 只是不佔畫面）
     ⇒ R7-62 的 `#vForm > .notice.slim` 照舊在（回歸是 querySelector 存在性，不看可見性）。 */
  Array.prototype.forEach.call($('vForm').querySelectorAll('.notice.slim'), function(n){
    var fs0 = document.getElementById('fsec0');
    收(n, fs0 ? fs0.querySelector(':scope > h2') : null);
  });
}
/** 這一顆說明字所在小節的標題（(i) 掛那裡）；找不到回 null。
    【單 139】小標題被收起來（.subh-off，或整條 summary 帶 .subh-off）之後，掛在它上面的 ⓘ 會跟著看不見
    ⇒ 往上找下一層還看得到的標題；通常就是那一塊的框標題（.fsec-h 本身是 h2，所以同一個選擇器就找得到）。 */
function 標題旁_(el){
  var n = el, sec, h;
  for (var g = 0; g < 6; g++){
    sec = (n && n.closest) ? n.closest('.sub, .card, details') : null;
    if (!sec) return null;
    h = sec.querySelector(':scope > h2, :scope > summary > h2');
    if (h && !收起來的標題_(h)) return h;
    n = sec.parentNode;
    if (!n) return null;
  }
  return null;
}
/** 這顆標題是不是被單 139 收起來了（自己帶 .subh-off，或它所在的 summary 帶 .subh-off）。 */
function 收起來的標題_(h){
  if (!h || !h.classList) return false;
  if (h.classList.contains('subh-off')) return true;
  var p = h.parentNode;
  return !!(p && p.classList && p.classList.contains('subh-off'));
}

/* ── 地址三層（令文二）────────────────────────────────────────────
 * 縣市→鄉鎮市區兩層下拉（內嵌 TW_AREAS，不連外），路／街可輸入可挑，末段手填。
 * 四格即時合成回原本那一個 `buyerAddr`／`coAddr` 欄 ⇒ 主檔欄位一個都沒變。
 * ⚠ 路／街做不到純下拉：全台道路名是十萬筆等級的門牌開放資料，本機沒有那份表；
 *   硬編一份不完整的清單，業務選不到自己的路只會回去手打，還以為系統壞了。
 *   所以第三層是「建議清單＋可自由輸入」，並已列信箱待裁要不要抓一份道路表落地。 */
function twNorm_(s){ return String(s == null ? '' : s).replace(/台/g, '臺').trim(); }
var ID_CITY_ = { A:'臺北市', B:'臺中市', C:'基隆市', D:'臺南市', E:'高雄市', F:'新北市',
                 G:'宜蘭縣', H:'桃園市', I:'嘉義市', J:'新竹縣', K:'苗栗縣', L:'臺中市',
                 M:'南投縣', N:'彰化縣', O:'新竹市', P:'雲林縣', Q:'嘉義縣', R:'臺南市',
                 S:'高雄市', T:'屏東縣', U:'花蓮縣', V:'臺東縣', W:'金門縣', X:'澎湖縣',
                 Y:'臺北市', Z:'連江縣' };   /* L／R／S／Y 為改制前縣市，對應到現行直轄市 */

function addrFill_(pfx){
  var sel = $(pfx + 'City');
  sel.innerHTML = '<option value="">請選擇縣市</option>';
  TW_AREAS.forEach(function(c){
    var o = document.createElement('option'); o.value = c[0]; o.textContent = c[0]; sel.appendChild(o);
  });
}
function addrAreas_(pfx, keep){
  var city = $(pfx + 'City').value, sel = $(pfx + 'Area');
  sel.innerHTML = '<option value="">' + (city ? '請選擇區' : '請先選縣市') + '</option>';
  if (!city) return;
  var hit = null;
  TW_AREAS.forEach(function(c){ if (c[0] === city) hit = c; });
  if (!hit) return;
  hit[1].split('|').forEach(function(a){
    var o = document.createElement('option'); o.value = a; o.textContent = a; sel.appendChild(o);
  });
  if (keep) sel.value = keep;
}
function addrJoin_(pfx){
  var v = [$(pfx + 'City').value, $(pfx + 'Area').value,
           String($(pfx + 'Road').value || '').trim(), String($(pfx + 'Rest').value || '').trim()]
          .filter(function(x){ return x; }).join('');
  $(pfx + 'Addr').value = v;
  try { scheduleDraft(); } catch(e) {}
}
/** 舊資料／草稿帶回來的整串地址 → 拆回四格（拆不開就整串留在「路／街」，不丟字）。 */
function addrSplit_(pfx){
  var full = String($(pfx + 'Addr').value || '').trim();
  if (!full) return;
  var rest = full, city = '', area = '';
  var n = twNorm_(full);
  TW_AREAS.forEach(function(c){
    if (city) return;
    if (n.indexOf(twNorm_(c[0])) === 0){ city = c[0]; rest = full.slice(c[0].length); }
  });
  if (city){
    var hit = null;
    TW_AREAS.forEach(function(c){ if (c[0] === city) hit = c; });
    var rn = twNorm_(rest);
    (hit ? hit[1].split('|') : []).forEach(function(a){
      if (area) return;
      if (rn.indexOf(twNorm_(a)) === 0){ area = a; rest = rest.slice(a.length); }
    });
  }
  $(pfx + 'City').value = city;
  addrAreas_(pfx, area);
  /* 末段切在第一個「段／巷／弄／號」之前；切不出來就整串當路名，寧可多留也不丟字 */
  var m = rest.match(/^(.*?)([0-9０-９].*|之.*|段.*|巷.*|弄.*|號.*)$/);
  $(pfx + 'Road').value = m ? m[1] : rest;
  $(pfx + 'Rest').value = m ? m[2] : '';
}
function addrInit_(){
  ['buyer','co'].forEach(function(pfx){
    if (!$(pfx + 'City')) return;
    addrFill_(pfx);
    $(pfx + 'City').onchange = function(){ addrAreas_(pfx); addrJoin_(pfx); };
    ['Area','Road','Rest'].forEach(function(k){
      $(pfx + k).addEventListener('change', function(){ addrJoin_(pfx); });
      $(pfx + k).addEventListener('input',  function(){ addrJoin_(pfx); });
    });
  });
  /* 身分證首字→戶籍縣市預選（令文二）。**只在縣市still空白時預選**，
     業務自己選過就不覆蓋 —— 戶籍地與通訊地不同是常態。 */
  var bid = $('buyerId');
  if (bid) bid.addEventListener('input', function(){
    var c = String(this.value || '').trim().charAt(0).toUpperCase();
    var city = ID_CITY_[c];
    if (!city || $('buyerCity').value) return;
    $('buyerCity').value = city; addrAreas_('buyer'); addrJoin_('buyer');
    $('hBuyerAddr').textContent = '已依身分證首字 ' + c + ' 預選戶籍縣市「' + city + '」（可自行改）。';
  });
}
/** 路／街建議清單：取自本人既有訂單的地址（沒有就是空的，照樣可以自己打）。 */
function roadListFrom_(rows){
  try {
    var dl = $('roadList'); if (!dl) return;
    var seen = {}, out = [];
    (rows || []).forEach(function(o){
      var a = String(o.addr || '').trim(); if (!a) return;
      var m = a.match(/[縣市].*?[區鄉鎮市](.*?[路街道大道])/);
      if (m && m[1] && !seen[m[1]]){ seen[m[1]] = 1; out.push(m[1]); }
    });
    dl.innerHTML = out.map(function(v){ return '<option value="' + esc(v) + '">'; }).join('');
  } catch(e) {}
}

/* ── 六格自動算（令文二）──────────────────────────────────────────
 * 比例**不是在這裡定的**：`api_units` 回傳 `sixRule`，值來自 GYTools 的 `splitRule()`，
 * 與《繳款追蹤》產生器 `buildPaymentTrackerCore_` 讀同一組常數。
 * 本植紅單實物自己也寫著這組比例（IMG_8852 六格上方手寫 20%／80%）。
 *   訂金＝總價×10%　簽約金＝總價×10%　用印＝0　銀貸＝FLOOR(總價×80%)
 *   完稅＝零頭（總價−其餘四項）⇒ 六格合計恆等於訂購總價，檢核不會誤報
 *   【令#0929_1854 G】改：完稅預設 0（只放稅），零頭改併入用印（＝總價−訂金−簽約−完稅−銀貸），訂金／簽約固定 10%。
 * 「自動・可改」：業務改過的格子標 dirty，之後不再被蓋掉；清空會自動補回，**不留空白**。 */
var SIX_IDS = ['g_deposit','g_sign','g_seal','g_tax','g_loan','g_total'];
var SIX_DIRTY = {};
function r4_(n){ return Math.round(n * 10000) / 10000; }
/* 【令#1005_1909 款項整數】Jeffrey：款項絕對不會有小數。訂金＝FLOOR(總價×10%)、銀貸＝FLOOR(總價×80%)，
   兩個捨去的餘數湊成整數全進房屋側頭期款的「簽約金」：簽約金＝FLOOR(總價×(訂金%＋簽約%)＋銀貸零頭)−訂金。
   1711 萬：訂金 171／簽約金 172（171＋多出來的 1）／用印 0／完稅 0／銀貸 1368；1700 萬：170／170／0／0／1360。
   跟拆款主檔 AC／AD（站3_拆款請款 splitIntUpgrade_）同一條。 */
function fl_(n){ return Math.floor(Math.round(n * 1e6) / 1e6); }
function sixIntAuto_(T, rule, loan){
  var L0 = fl_(T * rule.loanPct), lv = (loan === null || loan === undefined) ? L0 : loan;
  var zh = lv === L0 ? r4_(T * rule.loanPct - L0) : 0, dep = rule.depositTotal > 0 ? rule.depositTotal : fl_(T * rule.depositPct);   /* 【1017 照本植】訂金合計固定 20 */
  return { dep: dep, loan: L0, zh: zh, sign: fl_(T * (rule.depositPct + rule.signPct) + zh) - dep };
}
/* 【令#0929_1854 G】草稿／補件帶回：六格裡跟「自動拆」不同的格＝當初手填，標 dirty 保留原值（舊版在這一步會全部蓋回自動值） */
function sixMarkRestored_(p){
  var rule = (OPTS && OPTS.sixRule) || { depositTotal: 20, depositPct: 0.1, signPct: 0.1, loanPct: 0.8 };
  var T = nz(p.totalPrice) || (nz(p.housePrice) + nz(p.parkPrice) + nz(p.renoAmount));
  if (!(T > 0)) return;
  var v = function(k){ return has(p[k]) ? nz(p[k]) : null; };
  var dep = v('g_deposit'), seal = v('g_seal'), tax = v('g_tax'), loan = v('g_loan'), sgn = v('g_sign');
  var A = sixIntAuto_(T, rule, loan);   /* 【令#1005_1909】整數自動值；舊規則（帶小數）存的草稿也當自動值，帶回後改走整數 */
  if (dep !== null && dep !== A.dep && dep !== r4_(T * rule.depositPct) && dep !== fl_(T * rule.depositPct)) SIX_DIRTY.g_deposit = true;   /* 【1017】舊規則 FLOOR(總價×10%) 的草稿也當自動值 */
  /* 【令#1005_1206補・照本植】簽約金自動值＝總價×10%＋銀貸捨去零頭；舊規則（零頭在用印）存的草稿也當自動值，帶回後改走新規則 */
  var L0 = Math.floor(T * rule.loanPct), lv = loan === null ? L0 : loan, zh = lv === L0 ? r4_(T * rule.loanPct - L0) : 0;
  var sgnOldAuto = sgn !== null && sgn === r4_(T * rule.signPct) && seal !== null && seal === r4_(T - (dep || 0) - sgn - (tax || 0) - lv);
  var sgn1909 = fl_(T * (rule.depositPct + rule.signPct) + zh) - fl_(T * rule.depositPct);   /* 【1017】10/5–10/16 舊規則簽約金也當自動值 */
  if (sgn !== null && sgn !== A.sign && sgn !== r4_(T * rule.signPct + zh) && sgn !== sgn1909 && !sgnOldAuto) SIX_DIRTY.g_sign = true;
  if (loan !== null && loan !== L0) SIX_DIRTY.g_loan = true;
  if (tax !== null && tax !== 0) SIX_DIRTY.g_tax = true;
  if (seal !== null && seal !== r4_(T - (dep || 0) - (sgn || 0) - (tax || 0) - (loan || 0)) && !sgnOldAuto) SIX_DIRTY.g_seal = true;
}
function sixAuto(){
  var rule = (OPTS && OPTS.sixRule) || { depositTotal: 20, depositPct: 0.1, signPct: 0.1, loanPct: 0.8 };
  var T = nz($('totalPrice').value);
  if (!(T > 0)) return;
  var A0 = sixIntAuto_(T, rule, null);
  var dep = SIX_DIRTY.g_deposit ? nz($('g_deposit').value) : A0.dep;   /* 【令#1005_1909】訂金＝FLOOR(總價×10%) */
  var loan = SIX_DIRTY.g_loan ? nz($('g_loan').value) : A0.loan;
  /* 【令#1005_1206補・照本植】貸款＝FLOOR(總價×80%) 整數萬，捨去的零頭進頭期款的「簽約金」，不留在貸款、不進用印。
     本植《客戶訂購明細表》119 戶：貸款全整數、42 戶 FLOOR、0 戶進位，零頭全在簽約金（B5/10：1149×0.85＝976.65→貸 976，訂 20＋簽 153）。
     1573 萬：訂金 157.3／簽約金 157.7（157.3＋零頭 0.4）／用印 0／完稅 0／銀貸 1258。拆款主檔簽約款同一條（站3_拆款請款 splitZeroHeadUpgrade_）。
     銀貸手改成別的數（不是 FLOOR 值）＝談定的貸款，沒有零頭可搬；差額照舊落用印（＝拆款主檔自備款差額）。 */
  var A1 = sixIntAuto_(T, rule, loan);
  /* 【令#1005_1909】簽約金＝FLOOR(總價×20%＋銀貸零頭)−FLOOR(總價×10%)＝總價×10%＋兩個餘數湊成的整數；訂金手改時照手改值反推，總和仍是整數 */
  var sgn = SIX_DIRTY.g_sign ? nz($('g_sign').value) : (A1.sign + A1.dep - dep);
  /* 【令#0929_1854 G】完稅只放稅：預設 0（業務手填才有值）。用印＝總價−其餘四項（自動時恆為 0；銀貸手改的差額才落這格）。 */
  var tax = SIX_DIRTY.g_tax ? nz($('g_tax').value) : 0;
  var seal = SIX_DIRTY.g_seal ? nz($('g_seal').value) : r4_(T - dep - sgn - tax - loan);
  var v = { g_deposit: dep, g_sign: sgn, g_seal: seal, g_tax: tax, g_loan: loan, g_total: T };
  SIX_IDS.forEach(function(id){
    if (SIX_DIRTY[id] && has($(id).value)) return;      // 手改過就不蓋
    $(id).value = v[id];
    $(id).classList.add('auto');
  });
  $('sixAutoNote').textContent = sixNotePlain_(rule);
  checkAll();
}
/* ══ 【長單_20261117_0755_112 第 3 項】六格下方那段說明改白話 ══════════════════
 * 改前（@495 正式站原文）：
 *   「自動・可改（訂金合計 20 萬（紅單＋補足，照本植）／簽約＝頭期 20%−訂金／銀貸 FLOOR 80%
 *     （全部整數萬：銀貸無條件捨去，多出來的零頭進簽約金；客戶實收不同照實改）／用印＝總價−其餘四項
 *     （自動為 0，銀貸手改的差額才落這格）／完稅預設 0，只放稅；合計恆等於訂購總價）」
 * 改成業務看得懂的一兩句；`FLOOR`（程式取整函式名）不出現在畫面上。
 * **一個算法都沒改**：這支只組字串，六格的值仍由 sixAuto() 原本那套算。 */
function sixNotePlain_(rule){
  var dep = (rule.depositTotal > 0)
    ? ('訂金 ' + rule.depositTotal + ' 萬（紅單＋補足，照本植的規矩）')
    : ('訂金 ' + (rule.depositPct*100) + '%');
  var head = Math.round((rule.depositPct + rule.signPct)*100);
  return '這六格系統先幫你算好了，和客戶談的不一樣就直接改。'
       + '算法：' + dep + '；簽約金＝頭期款 ' + head + '% 扣掉訂金；銀行貸款取總價 ' + (rule.loanPct*100) + '%、'
       + '算出來不足一萬的零頭不進貸款、改放到簽約金；用印款放的是總價減掉其他四格（一般是 0，自己改過貸款才會有數字）；'
       + '完稅款預設 0，只放稅金。六格加起來一定等於訂購總價。';
}
/* ── 訂購總價＝房地＋車位＋裝潢，即時顯示、不可手填（令文二） ── */
function totalAuto(){
  var t = nz($('housePrice').value) + nz($('parkPrice').value) +
          ($('renoAmount') ? nz($('renoAmount').value) : 0);
  $('totalPrice').value = t ? t : '';
  $('hTotalPrice').textContent = t ? ('房地 ' + comma(nz($('housePrice').value)) +
      ' ＋ 車位 ' + comma(nz($('parkPrice').value)) +
      ' ＋ 裝潢 ' + comma($('renoAmount') ? nz($('renoAmount').value) : 0) +
      ' ＝ ' + comma(t) + ' 萬') : '';
  sixAuto();
}
/* ── 里程碑自動帶（規章 E3：訂購日＋7，日曆日；業務可改）── */
function milestoneAuto(){
  var d0 = $('orderDate').value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d0)) return;
  var days = (OPTS && OPTS.signDefaultDays) ? OPTS.signDefaultDays : 7;
  var d = new Date(d0 + 'T00:00:00');
  d.setDate(d.getDate() + days);
  var iso = d.getFullYear() + '-' + ('0'+(d.getMonth()+1)).slice(-2) + '-' + ('0'+d.getDate()).slice(-2);
  /* 【1012 露台戶演練抓到】草稿／先帶的日期在訂購日改了之後不跟著動 ⇒ 補足／簽約停在 10/7、早於訂購日 10/12，
     今日追蹤誤報「逾期」。改：空白、仍是系統自動帶（黃底 auto）、或早於訂購日的，一律照訂購日＋天數重帶；業務手改過且不早於訂購日的不動。 */
  ['topupDate','signDate'].forEach(function(id){
    var v = $(id).value;
    if (!has(v) || $(id).classList.contains('auto') || (/^\d{4}-\d{2}-\d{2}$/.test(v) && v < d0)){ $(id).value = iso; $(id).classList.add('auto'); }
  });
  /* 【長單_20261117_0755_112 第 3 項】原文「自動帶 訂購日＋7 天（規章 E3，可改）」⇒ 內部規章編號不出現在畫面上 */
  $('hTopupDate').textContent = '系統先帶 訂購日＋' + days + ' 天，和客戶約的不是這天就直接改。';
  $('hSignDate').textContent  = '系統先帶 訂購日＋' + days + ' 天，和客戶約的不是這天就直接改。';
  checkAll();
}
/* ── 車位「＋新增車位」（令文二）：預設一列，按一次開下一列 ── */
function pkSync(){
  var n = 1;
  if ($('pkBlk2').style.display !== 'none') n = 2;
  if ($('pkBlk3').style.display !== 'none') n = 3;
  $('pkAdd').style.display = (n >= 3) ? 'none' : '';
  $('pkAddHint').textContent = '目前 ' + n + ' 個車位（紅單「共＿位」請填車位數，一戶最多 3 位）' + pkQuotaTail_();
  /* 【長單_20261117_2224_139】只有一個車位時，「車位 1（主車位）」沒有要跟誰分辨（下面沒有車位 2／3）
     ⇒ 不顯示；按了「＋新增車位」或草稿帶回兩位以上才出現。元素留著不刪（舊碼照找得到）。 */
  if ($('pkLbl1')) $('pkLbl1').style.display = (n >= 2) ? '' : 'none';
}
/* 【長單_20261114_1810_12】填單當下的「這一戶要配 N 個車位，目前選了 M 個」。
   應配數讀伺服器給的 UNITS[].pq（api_units 那邊由 parkQuotaFor_ 算），
   前端**不自己再寫一遍 33／38／49 的坐標**：兩份算式正是這個專案踩過的病。
   pq 讀不到（舊快取的 UNITS 沒有這欄）→ 回空字串，不騙一個數字上去。 */
function pkQuotaTail_(){
  var code = $('unit') ? $('unit').value : '';
  if (!code) return '';
  var u = null, i;
  for (i = 0; i < (UNITS || []).length; i++) if (UNITS[i].code === code) { u = UNITS[i]; break; }
  if (!u || typeof u.pq !== 'number' || u.pq <= 0) return '';
  var m = [1,2,3].filter(function(k){ return has($('parkNo'+(k===1?'':k)).value); }).length;
  if (m >= u.pq) return '｜這一戶要配 ' + u.pq + ' 個車位，已選 ' + m + ' 個。';
  return '｜⚠ 這一戶要配 ' + u.pq + ' 個車位，目前選了 ' + m + ' 個，還缺 ' + (u.pq - m) + ' 個，沒配足送不出去。';
}
function form2120Init(){
  try {
    /* 已填的車位 2／3（草稿或補件帶回）要自動展開，否則資料在畫面上看不見 */
    if (has($('parkNo2').value)) $('pkBlk2').style.display = '';
    if (has($('parkNo3').value)){ $('pkBlk2').style.display = ''; $('pkBlk3').style.display = ''; }
    $('pkAdd').onclick = function(){
      if ($('pkBlk2').style.display === 'none') $('pkBlk2').style.display = '';
      else if ($('pkBlk3').style.display === 'none') $('pkBlk3').style.display = '';
      pkSync();
    };
    pkSync();

    /* 訂購總價改唯讀＋自動；六格標「自動・可改」 */
    $('totalPrice').readOnly = true;
    $('totalPrice').classList.add('auto');
    var note = document.createElement('div');
    note.className = 'mini'; note.id = 'sixAutoNote'; note.style.marginTop = '4px';
    $('cSix').appendChild(note);
    SIX_IDS.forEach(function(id){
      $(id).addEventListener('input', function(){ SIX_DIRTY[id] = true; this.classList.remove('auto');
        if (id !== 'g_seal' && id !== 'g_total') setTimeout(sixAuto, 0); });   /* 【令#0929_1854 G】用印是吸收格：別格手改就重算 */
    });
    ['housePrice','parkPrice1','parkPrice2','parkPrice3','renoAmount'].forEach(function(id){
      if ($(id)) $(id).addEventListener('input', function(){ setTimeout(totalAuto, 0); });
    });
    $('orderDate').addEventListener('change', milestoneAuto);
    ['topupDate','signDate'].forEach(function(id){ $(id).addEventListener('input', function(){ this.classList.remove('auto'); }); $(id).addEventListener('change', function(){ this.classList.remove('auto'); }); });   /* 【1012】手改過就不再自動跟訂購日 */
    addrInit_();
    /* 【單 139】順序對調（原本 foldHints 在前）：先 buildSteps 讓 5 塊成形、框內小標題收起來，
       foldHints 才知道某一段字所在小節的標題已經看不到了 ⇒ 把 ⓘ 改掛那一塊的框標題（標題旁_ 會往上找）。
       兩支本身都不依賴對方的結果：buildSteps 只搬 DOM＋換 class，foldHints 只讀字＋加 class。 */
    buildSteps();
    foldHints();
    totalAuto();
    milestoneAuto();
  } catch (e) {
    /* 這一段是體驗層，壞掉不得把填單帶走：退回原本的單頁長表單 */
    try { window.onerror('四步化初始化失敗（已退回單頁模式）：' + e.message, '', 0, 0); } catch(e2) {}
  }
}

/* ── 【令#0928_2034】生日：年＋月＋日三欄滾輪 ─────────────────────────────
 * 不用 <input type=date>（系統日曆）、不讓手打；按鈕開底板，三欄各自捲、對齊中間那條即選定。
 * 值寫回隱藏欄 buyerBirth／coBirth（yyyy-mm-dd），跟著 FIELDS 進草稿與原始表單JSON。
 * 生日不另開主檔欄（禁動來客表）；要看就讀原始表單JSON。 */
var BD_ROW = 44, BD_Y0 = 1920, BD_Y1 = new Date().getFullYear(), BD_ = null, BD_T = null;
function bdPad_(n){ return (n < 10 ? '0' : '') + n; }
function bdDays_(y, m){ return new Date(y, m, 0).getDate(); }
function bdText_(v){
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return '';
  var p = v.split('-');
  return '民國 ' + (Number(p[0]) - 1911) + ' 年 ' + Number(p[1]) + ' 月 ' + Number(p[2]) + ' 日（' + v + '）';
}
function bdRender_(){
  Array.prototype.forEach.call(document.querySelectorAll('.bdpick'), function(b){
    var t = bdText_($(b.dataset.bd).value);
    b.textContent = t || '點選生日（年／月／日滾輪）';
    b.classList.toggle('empty', !t);
  });
}
function bdSheet_(){
  var sh = $('bdSheet'); if (sh) return sh;
  sh = document.createElement('div'); sh.id = 'bdSheet'; sh.className = 'bdsheet';
  sh.innerHTML = '<div class="bdpanel"><div class="bdhead"><b id="bdTitle">生日</b><span id="bdShow"></span></div>' +
    '<div class="bdlab"><div>年</div><div>月</div><div>日</div></div>' +
    '<div class="bdcols"><div class="bdcol" id="bdY"></div><div class="bdcol" id="bdM"></div><div class="bdcol" id="bdD"></div><div class="bdband"></div></div>' +
    '<div class="bdbtns"><button class="btn sec" type="button" id="bdClr">清除</button><button class="btn sec" type="button" id="bdNo">取消</button><button class="btn" type="button" id="bdOk">確定</button></div></div>';
  document.body.appendChild(sh);
  sh.addEventListener('click', function(e){ if (e.target === sh) bdClose_(); });
  ['bdY','bdM','bdD'].forEach(function(id){
    var el = $(id);
    el.addEventListener('scroll', function(){ clearTimeout(BD_T); BD_T = setTimeout(bdRead_, 90); });
    el.addEventListener('click', function(e){   // 點某一格＝捲到那一格（滑鼠也能用）
      var it = e.target.closest('[data-i]'); if (!it) return;
      el.scrollTo({ top: Number(it.dataset.i) * BD_ROW, behavior: 'smooth' });
    });
  });
  $('bdOk').onclick = function(){ bdRead_(); bdSet_(BD_.y + '-' + bdPad_(BD_.m) + '-' + bdPad_(BD_.d)); };
  $('bdClr').onclick = function(){ bdSet_(''); };
  $('bdNo').onclick = bdClose_;
  return sh;
}
function bdFill_(el, items, idx){
  el.innerHTML = '<div class="pad"></div>' + items.map(function(t, i){ return '<div data-i="' + i + '">' + t + '</div>'; }).join('') + '<div class="pad"></div>';
  el.scrollTop = idx * BD_ROW;
  bdMark_(el);
}
function bdIdx_(el){ var n = el.querySelectorAll('[data-i]').length; return Math.max(0, Math.min(n - 1, Math.round(el.scrollTop / BD_ROW))); }
function bdMark_(el){ var k = bdIdx_(el); Array.prototype.forEach.call(el.querySelectorAll('[data-i]'), function(d){ d.classList.toggle('sel', Number(d.dataset.i) === k); }); }
function bdDayCol_(){
  var n = bdDays_(BD_.y, BD_.m), a = [];
  for (var i = 1; i <= n; i++) a.push(i + ' 日');
  if (BD_.d > n) BD_.d = n;
  bdFill_($('bdD'), a, BD_.d - 1);
}
function bdRead_(){
  if (!BD_) return;
  var y = BD_Y0 + bdIdx_($('bdY')), m = bdIdx_($('bdM')) + 1, d = bdIdx_($('bdD')) + 1;
  var ym = (y !== BD_.y || m !== BD_.m);
  BD_.y = y; BD_.m = m; BD_.d = d;
  if (ym) bdDayCol_();   // 換年／月 → 日數跟著變（2 月、小月）
  ['bdY','bdM','bdD'].forEach(function(id){ bdMark_($(id)); });
  $('bdShow').textContent = '民國 ' + (BD_.y - 1911) + ' 年 ' + BD_.m + ' 月 ' + BD_.d + ' 日';
}
function bdOpen_(id, title){
  var sh = bdSheet_(), v = $(id).value, y = 1980, m = 1, d = 1;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)){ var p = v.split('-'); y = Number(p[0]); m = Number(p[1]); d = Number(p[2]); }
  BD_ = { id: id, y: y, m: m, d: d };
  $('bdTitle').textContent = title || '生日';
  sh.classList.add('on');   // 先顯示再定位，隱藏時 scrollTop 設不進去
  var ys = []; for (var k = BD_Y0; k <= BD_Y1; k++) ys.push(k + '（民' + (k - 1911) + '）');
  var ms = []; for (var j = 1; j <= 12; j++) ms.push(j + ' 月');
  bdFill_($('bdY'), ys, y - BD_Y0);
  bdFill_($('bdM'), ms, m - 1);
  bdDayCol_();
  $('bdShow').textContent = '民國 ' + (y - 1911) + ' 年 ' + m + ' 月 ' + d + ' 日';
}
function bdSet_(v){
  if (BD_){ var h = $(BD_.id); h.value = v; h.dispatchEvent(new Event('change', { bubbles: true })); }   // 冒泡到 vForm → 草稿即存
  bdRender_(); bdClose_();
}
function bdClose_(){ var sh = $('bdSheet'); if (sh) sh.classList.remove('on'); BD_ = null; }
document.addEventListener('click', function(e){
  var b = e.target && e.target.closest ? e.target.closest('.bdpick') : null;
  if (b){ e.preventDefault(); bdOpen_(b.dataset.bd, b.dataset.bdt); }
}, false);
try { bdRender_(); } catch(e) {}

/* ══════ 【令#0928_2206】經理控台：待放行（可改＋放行／退回）、單據（搜尋＋改）、拆款單、本月獎金 ══════
 * 全部靜默載入（不蓋「處理中…」）；改單走 api_adminEditOrder（伺服器白名單＋記操作紀錄），放行／退回沿用 api_approve／api_reject。 */
var MGR_ALL = null, MD = null;
var MGR_FIELDS_ = [   // [payload 鍵, 預約單主檔欄, 型別, 標籤, 群組]
  ['buyerName','訂購人姓名','text','姓名','訂購人'], ['buyerPhone','訂購人聯絡電話','tel','電話','訂購人'], ['buyerId','訂購人身分證號','text','身分證號','訂購人'],
  ['buyerAddr','訂購人地址','text','地址','訂購人'], ['buyerEmail','訂購人E-mail','text','E-mail','訂購人'],
  ['housePrice','房地售價(萬)','wan','房地售價（萬）','價金'], ['depositAmount','預付訂金金額(萬)','wan','預付訂金（萬）','價金'],
  ['g_deposit','六格訂金(萬)','wan','六格・訂金','價金'], ['g_sign','六格簽約金(萬)','wan','六格・簽約金','價金'], ['g_seal','六格用印(萬)','wan','六格・用印','價金'],
  ['g_tax','六格完稅(萬)','wan','六格・完稅','價金'], ['g_loan','六格銀貸(萬)','wan','六格・銀貸','價金'],
  ['depositMethod','訂金收法','method','收法','收款'], ['recvAmount','實收金額(萬)','wan','實收金額（萬）','收款'], ['recvDate','實收日期','date','實收日期','收款'],
  ['payDetail','付款明細','text','付款明細','收款'], ['collectDue','代收款應收(萬)','wan','代收款應收（萬）','收款'], ['collectGot','代收款實收(萬)','wan','代收款實收（萬）','收款'],
  ['chkBank','票據付款行庫','text','票據行庫','收款'], ['chkNo','票據支票號碼','text','支票號碼','收款'], ['chkAcct','票據帳號','text','票據帳號','收款'], ['chkDate','票據兌現日期','date','兌現日期','收款'],
  ['orderDate','訂購日期','date','訂購日期','日期'], ['topupDate','預補訂金日期','date','預補訂金日期','日期'], ['signDate','預訂簽約日期','date','預訂簽約日期','日期'],
  /* 【長單_20261113_2052_2 D】經理可改第二位買方、兩位的生日、貸款名義人（白名單真正在後端 MGR_EDIT_MAP_，這裡只是畫面）。
     《20261113_裁示彙整_合約雙買方需求》第 3 項「簽約前可加名／改名，不用退訂重來」、
     第 8 項「貸款人要等簽約當天才會知道 → 要可以當場馬上改，改完就要能立刻印出合約書」。
     清空＝把輸入清掉再存（後端對空字串照寫，所以清得掉）。修改紀錄走既有的《預約單操作紀錄》，不另寫一套。
     生日用 type=date（跟填單頁同一種輸入），存進主檔是 yyyy-mm-dd 字串。
     貸款名義人沒有《預約單主檔》欄（值在 原始表單JSON，api_orderDetail 另補一格給畫面讀）。 */
  ['buyerBirth','訂購人生日','date','生日（第一位買方）','訂購人'],
  ['coName','共同訂購人姓名','text','姓名','第二位買方'], ['coId','共同訂購人身分證號','text','身分證號','第二位買方'],
  ['coPhone','共同訂購人聯絡電話','tel','電話','第二位買方'], ['coAddr','共同訂購人地址','text','地址','第二位買方'],
  ['coEmail','共同訂購人E-mail','text','E-mail','第二位買方'], ['coBirth','共同訂購人生日','date','生日','第二位買方'],
  ['loanHolder','貸款名義人','text','貸款名義人（簽約當天可改，改完到合約頁按「重新產房屋約」）','貸款']
];
/* 【長單_20261115_1250_41 甲1】sCall_ 加逾時（跟 call 同一口徑：CALL_TIMEOUT_MS=90 秒）。
   為什麼：原本只掛 withSuccessHandler／withFailureHandler，伺服器慢到不回、或 google.script.run 這一趟根本沒回來時，
   兩個 handler 都不會被叫 ⇒ 沒有任何一端會收斂，卡片永遠停在「載入中…」
   （11/15 Jeffrey 看到的行政請款卡就是這樣：#mgAdminBox 的初值「載入中…」只有 fail 那一路會被換掉）。
   逾時後走 fail 那一路，卡片才有機會畫白話錯誤＋重試鈕。
   「靜默」這件事不變：不碰 busy()、不轉圈；沒接 fail 的呼叫點逾時也不彈 alert（call 會 alert，sCall_ 不會）。
   與 call 一樣，SWR 命中已先畫過舊值的情況下逾時仍會叫 fail（口徑照抄，不另立規則）。 */
function sCall_(fn, args, ok, fail){   /* 靜默呼叫：不轉圈；登入逾期照舊登出 */
  if (SWR_FN_[fn]){ var sw = swrWrap_(fn, args, ok, fail); ok = sw.ok; fail = sw.fail; }   /* 【令#1005_0900】 */
  var settled = false;
  var timer = setTimeout(function(){
    if (settled) return;
    settled = true;
    fail && fail('連線逾時（' + (CALL_TIMEOUT_MS / 1000) + ' 秒沒有回應），資料沒有載進來。按「重試」再試一次。');
  }, CALL_TIMEOUT_MS);
  var r = (typeof gyBootRun_ === 'function' ? gyBootRun_() : google.script.run).withSuccessHandler(function(v){
    if (settled) return; settled = true; clearTimeout(timer);
    bdAfterWrite_(fn); ok && ok(v);   /* 【長單_20261115_2057_53 二】同 call()：寫入成功就把手上的銷控板丟掉 */
  }).withFailureHandler(function(e){
    if (settled) return; settled = true; clearTimeout(timer);
    var m = (e && e.message) || String(e);
    if (m.indexOf('AUTH_REQUIRED') >= 0){ logout(true); return; }
    if (typeof errShort_ === 'function') m = errShort_(m);
    fail && fail(m);
  });
  r[fn].apply(r, args);
}
/* 【長單_20261115_1250_41 甲1】卡片失敗收斂：白話錯誤＋「重試」鈕。
   為什麼：原本 fail 只印一行紅字，人只能整頁重整；重試鈕按了就重跑那張卡自己的載入函式。
   登記在 CARD_RETRY_（鍵→{box, fn}），由 #vMe／#vAdmin 的 click 委派（data-cardretry）叫回去；
   按下去先把卡片換回「載入中…」，避免舊的錯誤字留在畫面上看不出有沒有在跑。 */
var CARD_RETRY_ = {};
function cardFail_(boxId, what, msg, retryKey){
  var el = $(boxId); if (!el) return;
  if (typeof errShort_ === 'function') msg = errShort_(msg);
  el.innerHTML = '<div class="msg err">' + esc(what + '載入失敗：' + msg) + '</div>'
    + (retryKey ? '<div class="lrow"><span class="end"><button class="btn mbtn" type="button" data-cardretry="' + esc(retryKey) + '">重試</button></span></div>' : '');
}
function cardRetry_(key){
  var c = CARD_RETRY_[key]; if (!c || typeof c.fn !== 'function') return false;
  var el = c.box && $(c.box); if (el) el.innerHTML = '<div class="mini">載入中…</div>';
  c.fn();
  return true;
}
document.addEventListener('click', function(e){
  var b = e.target.closest && e.target.closest('[data-cardretry]');
  if (b) cardRetry_(b.dataset.cardretry);
});
CARD_RETRY_['hold'] = { box: 'holdBox', fn: drawHold_ };   /* 保留戶卡（drawHold_ 在本檔前段，函式宣告已提升，這裡登記才在 CARD_RETRY_ 之後） */
CARD_RETRY_['board'] = { box: '', fn: function(){ loadBoard(true); } };   /* 銷控板：loadBoard(true) 自己會把時間列換回「載入中…」 */
/* 【交接201】我的頁拆款列明細格（只用在 #mgSplitBox）：單位萬，空白印「—」，沒車位印「無」 */
function sp201Grid_(r){
  var c = function(cls, k, v){ return '<div class="' + cls + '"><dt>' + k + '</dt><dd>' + esc(v === '' || v == null ? '—' : v) + '</dd></div>'; };
  /* 【長單_20261116_1655_88／2055_20 第 4 條】車位「B3-29 180」編號與價金黏在一起 ⇒ 拆兩格顯示。
     拆不開（格式不是「編號 價」）就照舊整串印在「車位」那一格，不會少字。 */
  var cars = (r.車位 || []).map(mdCar_);
  var noTxt = cars.length ? cars.map(function(x){ return x.no; }).join('、') : '無';
  var prTxt = cars.filter(function(x){ return x.price !== ''; }).map(function(x){ return x.price; }).join('、');
  return '<dl class="spg">' + c('', '總價', r.總價) + c('', '土地', r.土地) + c('', '房屋', r.房屋)
       + c('c-car', '車位', noTxt) + (prTxt ? c('', '車位價', prTxt) : '') + c('c-loan', '貸款', r.貸款) + c('', '頭期', r.頭期) + c('', '簽約款', r.簽約款)
       + '</dl>';
}
function loadMgr_(){
  loadPend_();
  loadMgrExtras_();
  loadClaim_();   /* 【令#0929_1854 B】 */
  try { fmLoad_(false); } catch(eFm){}   /* 【長單225】表單區 */
}
/* 【長單_20261115_1250_41 甲1】經理「我的」四張卡片各自拆成一支載入函式：重試鈕只重打那一張卡的 API，
   不整頁重整、也不連帶重打別張卡（原本四支 sCall_ 擠在 loadMgr_／loadClaim_ 兩支裡，沒辦法只重試一張）。
   行為不變：loadMgr_ 照舊一次把四張都打出去，順序照原樣。 */
function loadPend_(){
  sCall_('api_pending', [TOKEN], function(rows){
    rows = rows || [];
    $('mgPendN').textContent = '（' + rows.length + '）';
    $('mgPendHd').style.display = rows.length ? '' : 'none';   /* 【交接245】有單＝標題＋整列；沒單＝一行，點了進待放行頁 */
    $('mgPendBox').innerHTML = rows.length ? rows.map(function(o){
      return '<div class="lrow go" data-md="' + esc(o.docNo) + '"><span class="nm">' + esc(o.unit || '—') + '</span><span class="sub">' +
             esc([o.buyer || '（姓名未填）', o.agentName, o.docNo].filter(Boolean).join('・')) + '</span><span class="tag p">待放行</span>' + drillTag_(o) + '</div>';
    }).join('') : '<div class="lrow go none" data-v="admin"><span class="nm">待放行</span><span class="sub">目前沒有待放行的單</span></div>';
    mdTidy_();
  }, function(m){ $('mgPendHd').style.display = ''; cardFail_('mgPendBox', '待放行', m, 'mgPend'); });
}
CARD_RETRY_['mgPend'] = { box: 'mgPendBox', fn: loadPend_ };
function loadMgrExtras_(){
  sCall_('api_mgrExtras', [TOKEN], function(x){
    x = x || {};
    $('mgSplitM').textContent = x.月 ? '（' + x.月 + '）' : '';
    /* 【令#0929_1854 A】本月拆款＝拆款本《拆款主檔》有輸入的列（歸檔補時間）；下面「待拆款」＝已放行還沒拆的單 */
    /* 【長單_20261116_1655_88 第 2 條】「✅ 全過・主檔第 2 列」是內部檢查字樣＋試算表列號，不給使用者看 ⇒ 從副標拿掉。
       燈號異常（不是全過）仍要讓經理看到，改成一顆標籤；「主檔第 N 列」「狀態說明：」整串不再印。
       時間只留到日期（第 4 條）。演練列收進摺疊（第 3 條）。資料一格都沒改，只是不印在畫面上。 */
    var splitRow_ = function(r){
      var g201 = r.詳201 ? sp201Grid_(r) : '';
      var 異常 = r.燈號 && !/全過|✅/.test(String(r.燈號));
      return '<div class="lrow' + (g201 ? ' sp201' : '') + '"><span class="nm">' + esc(r.戶別) + '</span><span class="sub">' + esc([r.姓名, mdDay_(r.時間), (r.總價 && !g201) ? '總價 ' + r.總價 + ' 萬' : ''].filter(Boolean).join('・')) + '</span>'
           + (異常 ? mdStTag_(String(r.燈號).replace(/[^一-龥A-Za-z0-9]/g, '') || '待確認') : '') + drillTag_(r)
           + g201 + '<span class="end"><button class="btn mbtn gh" type="button" data-splitdoc="' + esc(r.docNo || '') + '" data-unit="' + esc(r.戶別) + '" data-buyer="' + esc(r.姓名) + '">拆款單據</button></span></div>';   /* 【令#1001_續單據】 */
    };
    /* 【長單_20261117_1851_133 第三件第 3 項】沒資料只印一行「本月沒有」；原本那句說明（如果伺服器有帶）收進 ⓘ。 */
    var sh = (x.拆款 || []).length ? mdSplitDraw_(x.拆款, splitRow_)
           : '<div class="mini">本月沒有</div>' + (x.拆款說明 ? '<div class="mini mehint">' + esc(x.拆款說明) + '</div>' : '');
    /* 【1655_88 總原則】內部單號（BK20261103-012）不當副標印給使用者看；要查單號的在「單據」卡搜得到。
       單號仍留在 data-split 上（按鈕照原樣帶著走，行為一個字沒改）。 */
    if ((x.待拆 || []).length) sh += '<h3 class="mgsub">待拆款（已放行）</h3>' + mdSplitDraw_(x.待拆, function(o){
      return '<div class="lrow"><span class="nm">' + esc(o.unit || '—') + '</span><span class="sub">' + esc([o.buyer, o.agent].filter(Boolean).join('・')) + '</span>' + drillTag_(o)
           + '<span class="end"><button class="btn mbtn" type="button" data-split="' + esc(o.docNo) + '" data-unit="' + esc(o.unit) + '" data-buyer="' + esc(o.buyer) + '">拆款</button></span></div>';
    });
    /* 【長單_20261117_2224_139 第 5 條】這一行是「我的」頁掃完之後**唯一**剩下的常駐說明字
       （本趟 DOM 實量：我的頁 4 行 .mini，另外三行分別是登入者是誰、載入中、單 141 要直接顯示的 ⚠ 獎金警示）。
       收法照 133／141 既有那一套：掛 .mehint＋data-tiphost ⇒ meTip_ 把字收進「拆款單」標題旁那顆 ⓘ，字留在原地。 */
    if ((x.拆款 || []).some(function(r){ return r.詳201; })) sh = '<div class="mini sp201u mehint" data-tiphost="mgSplitM">金額單位：萬元（拆款主檔原值）</div>' + sh;   /* 【交接201】單位只印一次 */
    $('mgSplitBox').innerHTML = sh;
    /* 這一塊是 meTip_() 跑過之後才畫的 ⇒ 畫完要自己再收一次，否則 .mehint 永遠沒人收。 */
    try { meTip_($('mgSplitBox')); } catch(e){}
    /* ══ 【長單_20261117_0750_111 第 6 件】「本月獎金」那一列寫「2026/10 銷售獎金表」，現在是 11 月 ══
     * 真因＝**資料來源的標題列**，不是站3 把標題寫死、也不是月份算錯：
     *   獎金期別 取的是薪獎模組《銷售獎金》表頭**上面那一列**的原字（站3_經理控台.js 的 out.獎金期別），
     *   那一格現在還寫著「2026/10 銷售獎金表」（薪獎模組那張表還沒換月）。卡片標題的「本月」用的是伺服器
     *   現算的 ym（x.月，現為 2026-11）⇒ 兩者不同月時畫面上就長成「本月獎金（2026/10 銷售獎金表）」。
     * 修法：期別照抄（不改來源、薪獎模組不是本案資源），但**當場講明白這是來源表的標題、且與本月不同月**，
     *   不讓人把下面那串金額當成 11 月的獎金。兩者同月就只印期別，不加任何雜話。 */
    var bm = String(x.獎金期別 || ''), ymNow = String(x.月 || ''),
        bmM = /(\d{4})\s*[\/\-年]\s*(\d{1,2})/.exec(bm),
        bmYM = bmM ? (bmM[1] + '-' + ('0' + bmM[2]).slice(-2)) : '',
        bmDiff = !!(bmYM && ymNow && bmYM !== ymNow);
    /* ══ 【長單_20261117_1851_133 第三件第 4 項】這一整句是系統內部訊息 ══════════════════
     * 「資料來源標題：冠億199案 2026/10 銷售獎金表　⚠ 與本月 2026-11 不同月，薪獎模組那張表還沒換月」
     * ・業務：看不到這句（本來就看不到整張卡，這裡再把字也不畫，兩道都成立）。
     * ・經理：縮成一顆 ⚠，點了（或滑過去）才展開全文。
     * 判定（bm／ymNow／bmDiff）與資料來源一個字沒改，只改畫法。 */
    var bonusMsg = bm ? ('資料來源標題：' + bm + (bmDiff ? (bmYM > ymNow ? '　已是下個月那一期（每月 21 日起算下個月）' : '　與本月 ' + ymNow + ' 不同月，薪獎模組那張表還沒換月') : '')) : '';
    $('mgBonusM').textContent = '';
    if (bonusMsg && ME && ME.isAdmin){
      $('mgBonusM').innerHTML = '<span class="mini mehint" data-tiphost="mgBonusWarn">' + esc(bonusMsg) + '</span><span id="mgBonusWarn"></span>';
      try { meTip_($('mgBonusM')); } catch(e){}
      try { var wi = $('mgBonusWarn').querySelector('.ihelp'); if (wi) wi.textContent = '⚠'; } catch(e){}
    }
    var bz = (x.獎金 || []), 有額 = bz.some(function(r){ return Number(String(r.小計 || 0).replace(/,/g, '')) || Number(String(r.實發 || 0).replace(/,/g, '')); });
    /* 【交接266】沒有金額：整張卡收掉，行政請款卡最下面一行講；有金額才出卡，金額靠右等寬（mdNum_）。 */
    $('mgBonus').style.display = 有額 ? '' : 'none';
    if ($('mgBonusLine')) $('mgBonusLine').textContent = 有額 ? '' : '本月獎金' + (bmM ? '（' + Number(bmM[2]) + ' 月期）' : '') + '：還沒有';
    $('mgBonusBox').innerHTML = bz.map(function(r){
          return '<div class="lrow"><span class="nm">' + esc(r.姓名 || '—') + '</span><span class="sub">' + esc([r.戶別, r.客戶].filter(Boolean).join('・')) + '</span>'
               + '<span class="end mdamt">小計 ' + mdNum_(r.小計) + '　實發 ' + mdNum_(r.實發) + '</span></div>';
        }).join('');
    mdTidy_();
  }, function(m){
    $('mgSplitBox').innerHTML = '<div class="mini">目前無法讀取本月拆款，請稍後再試：' + esc(m) + '</div>'
      + '<div class="lrow"><span class="end"><button class="btn mbtn" type="button" data-cardretry="mgExtras">重試</button></span></div>';
    $('mgBonus').style.display = ''; $('mgBonusBox').innerHTML = '<div class="mini">目前無法讀取獎金資料，請稍後再試：' + esc(m) + '</div>';
  });
}
CARD_RETRY_['mgExtras'] = { box: 'mgSplitBox', fn: loadMgrExtras_ };
/* 【令#0929_1854 B】請款卡：可請款＋本月已請款。
   【Jeffrey 2026-11-16 22:22／令 2225_96】真單一定要有銀行撥款日才列進「可請款」（已拆款不等於可請款）；
   演練單（訂購主檔演練欄 TRUE）不受限制，照舊全通。判定在後端 claimBasis_ 一道，這裡只畫。 */
function loadClaim_(){
  loadClaimList_();
  loadAdminClaim_();
}
/* 【長單_20261116_2000_95 第一段】請款出單暫停窗：窗（from／to／每幾分一班）一律由伺服器帶下來
   （api_claimList 的 quiet，鏡像 laike S3DOC_QUIET_）；前端只做「現在時刻在不在窗內」這一次比較，不寫第二份時間。
   伺服器沒帶 quiet（舊版伺服器／讀取失敗）⇒ CLAIM_QUIET_FE_ 留 null ⇒ 一切照改之前（印「等待系統計算」），不自己編時間。 */
var CLAIM_QUIET_FE_ = null;
function claimQuietNow_(){
  var q = CLAIM_QUIET_FE_;
  if (!q || !q.from || !q.to || !q.訊) return '';
  var d = new Date(), hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  return (hm >= q.from && hm < q.to) ? q.訊 : '';
}
function loadClaimList_(){
  sCall_('api_claimList', [TOKEN], function(c){
    c = c || {};
    CLAIM_QUIET_FE_ = c.quiet || null;
    $('mgClaimM').textContent = c.月 ? '（' + c.月 + '）' : '';
    /* 【1655_88 第 4 條】「2026-11-12 18:11:37・已請款」＝秒級時間戳＋狀態擠在一句 ⇒ 時間只留到日期、狀態改標籤。
       金額靠右等寬；內部單號不印（仍在 data-claimdoc 上，按鈕行為沒動）。演練收進摺疊（第 3 條）。 */
    var h = (c.可請 || []).length ? '<h3 class="mgsub">可請款</h3>' + mdSplitDraw_(c.可請, function(o){
      return '<div class="lrow"><span class="nm">' + esc(o.unit || '—') + '</span><span class="sub">' + esc([o.buyer, o.依據].filter(Boolean).join('・')) + '</span>' + drillTag_(o)
           + '<span class="end"><button class="btn mbtn" type="button" data-claim="' + esc(o.docNo) + '" data-unit="' + esc(o.unit) + '">請款</button></span></div>';
    }) : '<div class="mini">本月沒有</div><div class="mini mehint">目前沒有可請款的單。銀行還沒撥款，撥款後才能請款（已拆款不等於可請款）；演練單不受這一條限制。</div>';   /* 【Jeffrey 1116_2222／令 2225_96】真單未撥款不可請 */   /* 【133 第三件第 3 項】沒資料只印一行「本月沒有」，那句長說明收進 ⓘ（字留原地） */
    h += '<h3 class="mgsub">本月已請款</h3>' + ((c.已請 || []).length ? mdSplitDraw_(c.已請, function(r){   /* 【133】空的只印一行「本月沒有」 */
      return '<div class="lrow"><span class="nm">' + esc(r.戶別 || '—') + '</span><span class="sub">' + esc([r.客戶, mdDay_(r.時間)].filter(Boolean).join('・')) + '</span>'
           /* 【長單_20261116_2000_95 第一段】金額還沒出來那一格：暫停窗內就把「幾點之後才會出」講白話（原本只有「等待系統計算」，使用者看不出要等到幾點） */
           + '<span class="end mdamt">' + (r.金額 !== '' ? mdNum_(r.金額) + ' 元' : '<span class="mini">' + esc(claimQuietNow_() || '等待系統計算') + '</span>') + mdStTag_(r.狀態) + drillTag_(r)
           + '<button class="btn mbtn gh" type="button" data-claimdoc="' + esc(r.單號) + '">請款單據</button></span></div>';   /* 【令#1001_續單據】 */
    }) : '<div class="mini">本月沒有</div>');
    if (c.說明) h += '<div class="mini">' + esc(c.說明) + '</div>';
    /* 【長單_20261118_0255_142 第三件2】「產生本月合併單」是經理才需要的全案動作，單文要它留一塊 ⇒
       原本它畫在請款分頁裡（#mgClaimBox），那個分頁現在收起來了，改畫進恆顯示的 #mgBatchRow。
       鈕、標籤、data-batchdry、mgBatchLoad_ 一個字都沒改，只換掛在哪個容器。 */
    /* 【長單_20261122_0749_209】同一塊多一列「正式」：出請款單（正式）＋各版清單＋作廢這一版。原本那顆留著當「先預覽」（行為沒改：不送件、不記帳）。 */
    /* 【交接266】小標帶請款月份（伺服器 ym）；先預覽跟正式同一列；預覽結果收進摺疊（mgBatchShow_）。 */
    var 批 = '<h3 class="mgsub">合併請款單 <span class="mini" id="mgBatchYm">' + esc(MG_BATCH_YMT_ || '載入中…') + '</span></h3>'
       + '<div class="lrow mdbatch"><div class="sub" id="mgBatchIssue">' + (MG_BATCH_IS_ || '讀取中…') + '</div>'
       /* 【交接341】這張卡的主按鈕＝「出請款單（正式）」一顆（實心）；先預覽是次要（灰底 .sec）。 */
       + '<span class="end"><button class="btn mbtn sec" type="button" data-batchdry="1">先預覽（不送件）</button><button class="btn mbtn" type="button" data-batchissue="1">出請款單（正式）</button></span></div>'
       + '<div class="mini" id="mgBatchSt">' + MG_BATCH_ST_ + '</div>';   /* 【1011】【派工2 F5】SWR 二次渲染不蓋回 */
    if ($('mgBatchRow')) $('mgBatchRow').innerHTML = 批; else h += 批;
    $('mgClaimBox').innerHTML = h;
    mgBatchLoad_(); mdTidy_();
  }, function(m){ cardFail_('mgClaimBox', '請款', m, 'mgClaim'); });
}
CARD_RETRY_['mgClaim'] = { box: 'mgClaimBox', fn: loadClaimList_ };
/* 【令#1001_1719】行政請款（零用金原檔《請款登記》，只讀）：本月＋未放款，同單號一列 */
function loadAdminClaim_(){
  try { pcLoad_(); } catch(ePc){}   /* 【長單239】零用金流水跟行政請款一起載 */
  sCall_('api_adminClaimList', [TOKEN], function(a){
    a = a || {};
    $('mgAdminM').textContent = a.月 ? '（' + a.月 + '）' : '';
    /* 【1655_88 第 6 條／1310_44 第 3 條】原本主標＝內部單號「演練DRILL-20261115_1058-01」，副標是一長串
       「日期・公司・案別・大類・廠商・金額・項數」塞到尾巴被截成「…」，金額與狀態看不到。
       改成：主標＝項目・廠商（o.大類・o.廠商），金額靠右等寬、狀態標籤，單號收進淡字次要位置不再當主標。
       演練的收進摺疊。單號仍在 data-admindoc 上，「請款單據」鈕行為一個字沒改。 */
    var adRow_ = function(o){
      var bad = /退件/.test(o.狀態 || '');
      var 主 = [o.大類, o.廠商].filter(Boolean).join('・') || o.單號 || '—';
      return '<div class="lrow mdadm"><span class="nm">' + esc(主) + '</span>'
           + '<span class="sub">' + esc([mdDay_(o.日期), o.公司, o.工地, o.列 > 1 ? o.列 + ' 項' : ''].filter(Boolean).join('・')) + (o.提醒 ? ' <span class="tag ret">檢核 ' + esc(o.提醒) + '</span>' : '') + '</span>'
           + '<span class="end mdamt">' + mdNum_(String(ppY_(o.請款)).replace(/,/g, '')) + ' 元'
           + '<span class="tag ' + (bad ? 'ret' : 'p') + '">' + esc(o.狀態 || '未填狀態') + '</span>' + drillTag_(o)
           + '<button class="btn mbtn gh" type="button" data-admindoc="' + esc(o.單號) + '">請款單據</button>'
           + (bad || o.列 != 1 ? '' : '<button class="btn mbtn gh" type="button" data-vc="' + esc(o.單號) + '" data-r="' + o.首列 + '">退件</button>') + '</span></div>';
    };
    /* 行政請款的演練旗標：api 沒有 drill 欄，單號以「演練」開頭的就是演練單（與畫面上原本印出來的一致）。
       【交接341】廠商或項目帶「測試」的也當內部資料（Jeffrey 11/26 23:17 截圖上那一列「企劃費・測試廠商 1 元」）
       ⇒ 一樣收進演練那一疊（CSS 把演練摺疊整顆不顯示）。列沒刪、伺服器沒濾，點不到而已。 */
    var 內部_ = function(o){ return /^演練/.test(String(o.單號 || '')) || /測試/.test(String(o.廠商 || '') + String(o.大類 || '')); };
    var ad = (a.單 || []).map(function(o){ return (o && !o.drill && 內部_(o)) ? Object.keys(o).reduce(function(c, k){ c[k] = o[k]; return c; }, { drill: true }) : o; });
    /* 【長單_20261117_1851_133 第三件第 3 項】沒資料只印一行「本月沒有」；伺服器帶來的說明收進 ⓘ。 */
    /* 【長單180 第 1 件】整塊重畫改走 uiHTML_（這張卡裡的演練摺疊、明細摺疊不被收回去） */
    uiHTML_('mgAdminBox', '<button class="btn mbtn sec" type="button" data-vc="open">登記一筆廠商請款</button><div class="mini" id="vcM">' + esc(VC_) + '</div><div id="vcBox"></div>'
      + (ad.length ? mdSplitDraw_(ad, adRow_, 'admin-drill') : '<div class="mini">這個月沒有廠商請款單</div>'));
    mdTidy_();
  }, function(m){ cardFail_('mgAdminBox', '行政請款', m, 'mgAdmin'); });
}
CARD_RETRY_['mgAdmin'] = { box: 'mgAdminBox', fn: loadAdminClaim_ };
/* 【250】廠商請款登記／退件：點了才畫表單 */
var VC_ = '';
function vcClick_(b){
  var k = b.dataset.vc, g = function(i){ return $('vc' + i).value; };
  if (k === 'open'){
    $('vcBox').innerHTML = '<input id="vc0" type="date" value="' + mtToday_() + '"><select id="vc1">'
      + '接待中心,清潔,租金,企劃費,業務雜支,水電,電話'.split(',').map(function(s){ return '<option>' + s; }).join('') + '</select>'
      + ['品項', '廠商', '請款金額', '發票號碼（可空）'].map(function(s, i){ return '<input id="vc' + (i + 2) + '" placeholder="' + s + '">'; }).join('')
      + '<button class="btn mbtn" type="button" data-vc="add">送出</button>';
    return;
  }
  var done = function(r){
    if (!r || typeof r !== 'object') r = { 原因: r };
    b.disabled = false;
    VC_ = r.ok ? '好了：' + r.請款單號 + '（第 ' + r.列 + ' 列）' : '沒有寫：' + r.原因;
    if (r.ok) loadAdminClaim_(); else $('vcM').textContent = VC_;
  };
  if (k === 'add'){ b.disabled = true; sCall_('api_vendorClaimAdd', [TOKEN, { 日期: g(0), 大類: g(1), 品項: g(2), 廠商: g(3), 請款金額: g(4), 發票號碼: g(5) }], done, done); }
  else gyPrompt_('退件原因（必填）', '', function(v){ if (v && v.trim()) sCall_('api_vendorClaimVoid', [TOKEN, b.dataset.r, k, v], done, done); }, { t: '退件 ' + k });
}
/* ══ 【長單239】零用金：記一筆＋作廢＋本月流水 ══════════════════════════════════════
 * 後端 站3_零用金_239.js（api_pettyList／api_pettyAdd／api_pettyVoid），寫《冠億199_請款零用金系統》《零用金收支》第 3–402 列。
 * 只有經理看得到（#mgPetty 在 .mgr 卡裡；伺服器另擋）。記一筆／作廢成功時伺服器把新清單一起回來，畫面當場換。
 * 不放進 SWR_FN_：流水是帳，不先畫本機上次的。重畫前先把表單裡打到一半的字收起來（pcKeep_），重畫後照填回去。 */
var PC_ = { d: null, open: false, busy: false, note: null, f: {}, rid: '' };
function pcLoad_(){
  if (!$('pcBox')) return;
  try { pcfLoad_(); } catch(ePf){}   /* 【長單240】出檔狀態一起載 */
  sCall_('api_pettyList', [TOKEN], function(r){ PC_.d = r || {}; pcDraw_(); },
    function(m){ PC_.d = { ok: false, 說明: '零用金流水載入失敗：' + m }; pcDraw_(); });
}
/* ══ 【長單240】零用金當月檔：按鈕 → api_formRequest('表單_零用金當月檔')（站3 只在《_站3請求》加一列）→ laike 每 5 分鐘那一輪出檔 →
 *    這裡每 60 秒回讀一次（api_formStatus）、最多 20 分鐘。狀態字：出檔中／已出，檔名…／沒有出成：原因。再按一次會再出一份，舊的留著。 */
var PCF_TYP_ = '表單_零用金當月檔', PCF_POLL_MS_ = 60000, PCF_POLL_MAX_ = 20;
var PCF_ = { q: null, 讀過: false, busy: false, 窗內: false, 窗: ['15:55', '17:30'], poll: null, 訊: null };
function pcfTake_(r){ if (!r) return; if (r.可選) PCF_.可選 = r.可選; if (r.窗) PCF_.窗 = r.窗; PCF_.窗內 = !!r.窗內; PCF_.列 = r.列 || []; PCF_.q = PCF_.列[0] || null; PCF_.讀過 = true; }
function pcfOpen_(){ var st = PCF_.q ? String(PCF_.q.狀態 || '').trim() : ''; return st === '待辦' || st === '處理中'; }
function pcfLoad_(){
  if (!$('pcBox')) return;
  sCall_('api_formStatus', [TOKEN, PCF_TYP_], function(r){ pcfTake_(r); pcDraw_(); if (pcfOpen_() && !PCF_.poll) pcfPoll_(PCF_.q.列); }, function(){});
}
function pcfHtml_(){   /* 【交接266】回 [正式區那一列, 演練檔那一行]：演練出的檔收進「作廢／演練」，正式區只留最近一份正式檔 */
  var q = PCF_.q, st = q ? String(q.狀態 || '').trim() : '', 字 = '', 類 = '', 正 = null;
  var 演 = function(x){ return /演練/.test(String(x.結果 || '')); };
  var 檔 = function(x){ return '已出 ' + esc(mdDayTime_(x.完成時間 || x.請求時間)) + (x.連結 ? ' <a class="btn mbtn gh" href="' + esc(x.連結) + '" target="_blank" rel="noopener" title="' + esc(x.結果) + '">開啟（需 Google 帳號）</a>' : ''); };
  (PCF_.列 || []).forEach(function(x){ if (!正 && String(x.狀態 || '').trim() === '完成' && !演(x)) 正 = x; });
  if (st === '待辦') 字 = PCF_.窗內 ? '出檔中：已排入，現在是日報時段，' + ((PCF_.窗 && PCF_.窗[1]) || '17:30') + ' 後才會出' : '出檔中：已排入，約 5 分鐘內好（最慢 20 分鐘）';
  else if (st === '處理中') 字 = '出檔中：正在做，再等一下';
  else if (st === '失敗'){ 字 = '沒有出成：' + String(q.結果 || '系統沒有寫原因'); 類 = 'bad'; }
  var h = '', 內 = 類 === 'bad' ? '<b style="color:var(--danger,#c62828)">' + esc(字) + '</b>' : (字 ? esc(字) : (正 ? 檔(正) : ''));
  if (PCF_.訊) h += '<div class="msg ' + PCF_.訊[0] + '" data-pcfnote="1">' + esc(PCF_.訊[1]) + '</div>';
  /* 【長單241】兩顆鈕並排會把狀態字擠成一個字寬：這一列改成兩行（上面狀態字整列寬、下面兩顆鈕靠右，放不下自己換行） */
  h += '<div class="lrow" id="pcFileRow" style="flex-wrap:wrap">' + (內 ? '<span class="sub" id="pcFileSt" style="white-space:normal;overflow:visible;overflow-wrap:anywhere;flex:1 1 100%;min-width:0">' + 內 + '</span>' : '')
    + '<span class="end" style="flex:1 1 100%;flex-wrap:wrap;justify-content:flex-end">' + (pcfMon_('上月') ? '<button class="btn mbtn gh" type="button" data-pc="fileprev"' + (PCF_.busy ? ' disabled' : '') + '>出上個月（' + esc(pcfMon_('上月').字) + '）的</button>' : '')   /* 【長單241】 */
    /* 【交接341】零用金這一塊的主按鈕＝「記一筆零用金」一顆；出檔兩顆都是次要（灰底）。 */
    + '<button class="btn mbtn sec" type="button" data-pc="file"' + (PCF_.busy ? ' disabled' : '') + '>' + (PCF_.busy ? '送出中…' : '出這個月的零用金檔') + '</button></span></div>';
  return [h, (q && st === '完成' && 演(q)) ? '<div class="lrow"><span class="sub" style="white-space:normal">演練檔：' + 檔(q) + '</span></div>' : ''];
}
/* 【長單241】伺服器給的可選月份（本月／上月）；還沒讀到＝null（上月鈕不畫）。畫面只把「本月／上月」這個鍵送回去，年月伺服器自己算。 */
function pcfMon_(鍵){ var L = PCF_.可選 || []; for (var i = 0; i < L.length; i++) if (L[i] && L[i].鍵 === 鍵) return L[i]; return null; }
function pcfPollStop_(){ var p = PCF_.poll; if (p && p.timer){ try { clearInterval(p.timer); } catch(e){} } PCF_.poll = null; }
function pcfPoll_(row){
  pcfPollStop_();
  var p = PCF_.poll = { n: 0, row: row || 0, timer: null };
  p.timer = setInterval(function(){
    if (PCF_.poll !== p){ try { clearInterval(p.timer); } catch(e){} return; }
    p.n++;
    var last = p.n >= PCF_POLL_MAX_;
    sCall_('api_formStatus', [TOKEN, PCF_TYP_], function(r){
      if (PCF_.poll !== p) return;
      var L = (r && r.列) || [], q = null;
      L.forEach(function(x){ if (p.row && x.列 === p.row) q = x; });
      pcfTake_(r); if (q) PCF_.q = q;
      if (!pcfOpen_()){ pcfPollStop_(); PCF_.訊 = null; pcDraw_(); return; }
      if (last){ pcfPollStop_(); PCF_.訊 = ['warn', PCF_.窗內 ? '現在是日報時段，零用金檔 ' + ((PCF_.窗 && PCF_.窗[1]) || '17:30') + ' 後才會出。不用重按，之後回這一頁就看得到。' : '看了 20 分鐘零用金檔還沒好。不用重按；晚點回這一頁看，這一列會寫結果。']; }
      pcDraw_();
    }, function(){ if (last) pcfPollStop_(); });
  }, PCF_POLL_MS_);
}
function pcfReq_(選){
  if (PCF_.busy) return;
  選 = 選 === '上月' ? '上月' : '本月';
  var mo = pcfMon_(選), 月 = 選 === '上月' ? ('上個月（' + (mo ? mo.字 : '') + '）') : ((PC_.d && PC_.d.月) || '這個月');
  gyConfirm_('要出 ' + 月 + ' 的零用金檔嗎？\n內容＝請款單＋那個月的明細（演練的、已作廢的不列）。\n約 5 分鐘內好（最慢 20 分鐘；15:55–17:30 日報時段會等到 17:30 後）。\n之前出過的檔都留著。', function(ok){
    if (!ok) return;
    PCF_.busy = true; PCF_.訊 = null; pcDraw_();
    sCall_('api_formRequest', [TOKEN, PCF_TYP_, 選], function(r){
      PCF_.busy = false; pcfTake_(r);
      if (r && r.added === false) PCF_.訊 = ['warn', '上一份零用金檔還在做，這次沒有再加。好了會在這裡講。'];
      else PCF_.訊 = ['ok', '已送出，出檔中。這一頁每分鐘會自己看一次，好了會在這裡寫檔名。'];
      pcDraw_(); pcfPoll_(r && r.這一列);
    }, function(m){ PCF_.busy = false; PCF_.訊 = ['err', '零用金檔沒有送出：' + m]; pcDraw_(); });
  }, { t: 選 === '上月' ? '出上個月的零用金檔' : '出這個月的零用金檔', ok: '確定出檔' });
}
function pcKeep_(){
  if (!$('pcSum')) return;
  PC_.f = { date: $('pcDate').value, doc: $('pcDoc').value, sum: $('pcSum').value, amt: $('pcAmt').value, inv: $('pcInv').value, ven: $('pcVen').value };
}
function pcDraw_(){
  var box = $('pcBox'); if (!box) return;
  pcKeep_();
  var d = PC_.d || {}, L = d.列 || [], f = PC_.f || {}, h = '';
  if ($('pcM')) $('pcM').textContent = d.月 ? '（' + d.月 + '）' : '';
  if (PC_.note) h += '<div class="msg ' + PC_.note[0] + '" data-pcnote="1">' + esc(PC_.note[1]) + '</div>';
  if (d.ok === false){
    box.innerHTML = h + '<div class="msg err">' + esc(d.說明 || '零用金流水載入失敗') + '</div>'
      + '<div class="lrow"><span class="end"><button class="btn mbtn" type="button" data-pc="reload">重試</button></span></div>';
    return;
  }
  if (PC_.open){
    var docs = ['收據', '發票', '電子發票', '車票', '其他'], td = d.今天 || '';
    h += '<div id="pcForm"><label>日期</label><input id="pcDate" type="date" value="' + esc(f.date || td) + '"' + (td ? ' max="' + esc(td) + '"' : '') + '>'
      + '<label>單據證明</label><select id="pcDoc">' + docs.map(function(x){ return '<option' + (x === (f.doc || '收據') ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>'
      + '<label>摘要</label><input id="pcSum" type="text" maxlength="60" placeholder="買了什麼" value="' + esc(f.sum || '') + '">'
      + '<label>金額（元）</label><input id="pcAmt" type="text" inputmode="numeric" maxlength="9" value="' + esc(f.amt || '') + '">'
      + '<label>發票號碼（選填）</label><input id="pcInv" type="text" maxlength="30" value="' + esc(f.inv || '') + '">'
      + '<label>廠商（選填）</label><input id="pcVen" type="text" maxlength="40" value="' + esc(f.ven || '') + '">'
      + (d.機器人 ? '<div class="mini">測試帳號記的每一筆，摘要前面會自動加【演練】。</div>' : '')
      + '<div class="lrow"><span class="end"><button class="btn mbtn gh" type="button" data-pc="close"' + (PC_.busy ? ' disabled' : '') + '>取消</button>'
      + '<button class="btn mbtn" type="button" data-pc="add"' + (PC_.busy ? ' disabled' : '') + '>' + (PC_.busy ? '處理中…' : '記下來') + '</button></span></div></div>';
  } else {
    var 筆 = L.filter(function(x){ return x.類 === '支出' && !x.廢 && !x.演; }).length;   /* 【交接266】筆數與合計同一口徑：支出、沒作廢、不是演練 */
    h += '<div class="lrow"><span class="sub" style="white-space:normal">本月零用金支出 ' + mdNum_(d.合計 || 0) + ' 元' + (筆 ? '（' + 筆 + ' 筆）' : '')
      + ((d.實支 && d.實支.月值 != null && Number(d.實支.月值) !== Number(d.合計 || 0)) ? '（實支總表本月 ' + mdNum_(d.實支.月值) + ' 元，兩邊不一樣）' : '') + '</span>'
      + '<span class="end"><button class="btn mbtn" type="button" data-pc="open">記一筆零用金</button></span></div>';
  }
  /* 【交接257 UI 去噪 1】預設只看得到上面那一列（本月合計＋記一筆）；流水收成一行「本月 N 筆（點開）」，作廢／演練再收一層。 */
  var pcRow_ = function(x){
    var can = x.類 === '支出' && !x.廢 && x.支 > 0 && (!d.機器人 || x.演);
    return '<div class="lrow" data-pcrow="' + x.r + '"><span class="nm">' + esc(mdDay_(x.日)) + '</span>'
      + '<span class="sub" style="white-space:normal;overflow:visible">' + esc([x.摘, x.單, x.廠, x.票].filter(Boolean).join('・')) + '</span>'
      + '<span class="end mdamt">' + (x.廢 ? '<s>' + mdNum_(x.原) + '</s> 0' : (x.類 === '支出' ? mdNum_(x.支) : esc(x.類) + ' ' + mdNum_(x.收))) + ' 元'
      + (x.廢 ? '<span class="tag ret">已作廢</span>' : '<span class="tag ok">已記</span>') + drillTag_({ drill: x.演 })
      + (can ? '<button class="btn mbtn gh" type="button" data-pc="void" data-pcr="' + x.r + '"' + (PC_.busy ? ' disabled' : '') + '>作廢</button>' : '') + '</span></div>';
  };
  /* 【交接266】真的明細一層、作廢／演練（含演練出的檔）另一層；空的那一層不畫。 */
  var pcIn = L.filter(function(x){ return x.廢 || x.演; }), pcOk = L.filter(function(x){ return !x.廢 && !x.演; }), pf = pcfHtml_();   /* 【長單240】出這個月的零用金檔 */
  h += mdMore_(pcOk.map(pcRow_).join(''), '明細 ' + pcOk.length + ' 筆（點開）', 'pc-list')
    + mdMore_(pcIn.map(pcRow_).join('') + pf[1], '作廢／演練 ' + pcIn.length + ' 筆（點開）', 'pc-void') + pf[0];
  uiHTML_(box, h);   /* 【交接257】走 uiHTML_：每分鐘回讀重畫時，人點開的流水不會被收回去 */
}
function pcAdd_(){
  if (PC_.busy) return;
  pcKeep_();
  var f = PC_.f, amt = String(f.amt || '').replace(/[,\s]/g, '');
  if (!String(f.sum || '').trim()){ PC_.note = ['err', '摘要還沒填。']; pcDraw_(); return; }
  if (!/^\d+$/.test(amt) || Number(amt) < 1){ PC_.note = ['err', '金額要填整數（元）。']; pcDraw_(); return; }
  if (!PC_.rid) PC_.rid = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  PC_.busy = true; PC_.note = null; pcDraw_();
  sCall_('api_pettyAdd', [TOKEN, { 日期: f.date, 單據: f.doc, 摘要: f.sum, 金額: amt, 發票: f.inv, 廠商: f.ven, rid: PC_.rid }], function(r){
    r = r || {};
    PC_.busy = false; PC_.rid = ''; PC_.open = false; PC_.f = {};
    if (r.清單) PC_.d = r.清單;
    PC_.note = ['ok', r.added === false ? String(r.msg || '這一筆已經記過了。')
      : '已記一筆：' + r.摘要 + '　' + Number(r.金額).toLocaleString() + ' 元（《零用金收支》第 ' + r.row + ' 列'
        + ((PC_.d && r.年月 !== PC_.d.年月) ? '；記在 ' + r.年月 + '，下面只列本月' : '') + '）。'];
    box239Gone_(); pcDraw_();
  }, function(m){ PC_.busy = false; PC_.note = ['err', '沒有記成：' + m]; pcDraw_(); });
}
function box239Gone_(){ ['pcDate','pcDoc','pcSum','pcAmt','pcInv','pcVen'].forEach(function(k){ var e = $(k); if (e && e.parentNode) e.parentNode.removeChild(e); }); }   /* 表單收掉前先拿掉輸入格，pcKeep_ 才不會把剛送出的字又收回來 */
function pcVoid_(row){
  if (PC_.busy) return;
  var x = null; ((PC_.d && PC_.d.列) || []).forEach(function(o){ if (String(o.r) === String(row)) x = o; });
  if (!x) return;
  gyConfirm_('作廢這一筆？\n' + x.日 + '　' + x.摘 + '　' + Number(x.支).toLocaleString() + ' 元\n\n作廢後這一列還在，支出改成 0；備註會寫作廢時間、作廢的人和原金額。', function(ok){
    if (!ok) return;
    PC_.busy = true; PC_.note = null; pcDraw_();
    sCall_('api_pettyVoid', [TOKEN, x.r, x.指], function(r){
      r = r || {};
      PC_.busy = false; if (r.清單) PC_.d = r.清單;
      PC_.note = ['ok', '已作廢：' + x.摘 + '（第 ' + x.r + ' 列，原金額 ' + Number(r.原金額).toLocaleString() + ' 元）。'];
      pcDraw_();
    }, function(m){ PC_.busy = false; PC_.note = ['err', '沒有作廢：' + m]; pcDraw_(); });
  }, { t: '作廢零用金', ok: '作廢' });
}
function pcClick_(b){
  var k = b.dataset.pc;
  if (k === 'open'){ PC_.open = true; PC_.note = null; pcDraw_(); }
  else if (k === 'close'){ box239Gone_(); PC_.open = false; PC_.f = {}; PC_.note = null; pcDraw_(); }
  else if (k === 'add') pcAdd_();
  else if (k === 'void') pcVoid_(b.dataset.pcr);
  else if (k === 'file') pcfReq_('本月');   /* 【長單240】 */
  else if (k === 'fileprev') pcfReq_('上月');   /* 【長單241】 */
  else if (k === 'reload'){ PC_.note = null; $('pcBox').innerHTML = '<div class="mini">載入中…</div>'; pcLoad_(); }
}
/* 【1011】實品屋提醒：戶別在 SHOWHOUSE_LIST（OPTS.showhouse，讀不到＝null 不提醒）但裝潢類型不是「實品屋」 */
function showhouseMiss_(unit, type){
  var L = OPTS && OPTS.showhouse; unit = String(unit || '').trim(); type = String(type || '').trim();
  if (!L || !L.length || !unit || L.indexOf(unit) < 0 || type === '實品屋') return '';
  return '戶別 ' + unit + ' 是實品屋（已裝潢好），裝潢類型只能選「實品屋」（目前是「' + (type || '未選') + '」）';   /* 【Jeffrey 1017 21:46】不接受客戶不要：從提醒改成擋 */
}
/* 【1011】經理「現在出本月合併單（乾跑）」：站3 只加請求列，laike 15 分班車出檔後把結果寫回 */
/* 【派工2 F5 2026-11-13】api_claimList 走 SWR（先畫上次、即時資料到了再重畫一次），loadClaim_ 重畫會把
   #mgBatchSt 的字蓋回「讀取中…」，剛按出來的「已排入」就被吃掉。改法：最後一次要顯示的 HTML 存在
   MG_BATCH_ST_，重畫時回填；所有寫 #mgBatchSt 的地方都走 mgBatchSet_。 */
var MG_BATCH_ST_ = '';
function mgBatchSet_(html){
  MG_BATCH_ST_ = html || '';
  /* 【長單180 第 1 件】這一塊裡有「明細」摺疊 ⇒ 走 uiHTML_，重畫後攤開的維持攤開 */
  uiHTML_('mgBatchSt', MG_BATCH_ST_);
}
/* 【長單_20261116_1655_88 第 5 條／長單_20261115_2000_50 甲】Jeffrey 11/15 19:38 指著這張卡說
   「像系統裡面也會有這種亂糟糟的文字，怎麼可能一個APP裡面會有這些文字」。
   原本一整段用「｜」串起來：起訖時間戳、內部檔名（…_乾跑_不准送件.xlsx）、三戶人名金額、四人獎金金額。
   改成：重點一行（N 戶、合計 X 元）＋明細收合＋一顆「開啟」鈕（不顯示檔名）＋「上次產生：11/13 18:43」。
   **只改顯示**：q 物件原樣不動，api 回傳一個欄位都沒碰。 */
/* 伺服器把戶數／各戶金額／各人金額／檔名全塞在 q.結果 這一條字串裡（後端格式，前端只能解析）。
   解得出來就畫成列表，解不出來就退回一句話，絕不把原字串倒在畫面上。 */
function mgBatchParse_(s){
  s = String(s || '');
  var out = { 戶: [], 人: [], n: null, sum: 0 };
  var mn = /(\d+)\s*戶/.exec(s); if (mn) out.n = Number(mn[1]);
  var mp = /（([^）]*)）/.exec(s);          /* 「3 戶（A7-8F 林子晴 65,090、…）」括號內那一段 */
  /* 分隔符只認「、」：金額本身帶半形逗號（65,090），一起切會把一筆拆成「65」和「090」，
     合計就從 204,055 變成 203。這是 驗收_小工具_1116.mjs「合併單 合計」那一案抓到的。 */
  if (mp) mp[1].split(/、/).forEach(function(seg){
    var m = /^\s*(\S+)\s+(\S+)\s+([\d,]+)\s*$/.exec(seg);
    if (m){ out.戶.push({ unit: m[1], name: m[2], amt: Number(m[3].replace(/,/g, '')) }); out.sum += Number(m[3].replace(/,/g, '')); }
  });
  var rest = s.split('｜').filter(function(p){ return !/戶（/.test(p) && !/\.(xlsx|xls|pdf|csv)/i.test(p); });
  rest.forEach(function(p){
    if (/戶/.test(p)) return;
    p.split(/、/).forEach(function(seg){
      var m = /^\s*([^\s\d]+)\s+([\d,]+)\s*$/.exec(seg);
      if (m) out.人.push({ name: m[1], amt: Number(m[2].replace(/,/g, '')) });
    });
  });
  if (out.n === null && out.戶.length) out.n = out.戶.length;
  return out;
}
/* ══ 【長單_20261121_1520_180 第 3 件】這張卡的字是哪裡來的、為什麼看起來像現況 ════════
 * 來源（本單讀碼坐實，**不是快取、也不是寫死**）：主表《_站3請求》分頁（站3_月結乾跑_1011.js:17
 *   S3REQ_SHEET_）裡「類型＝月結乾跑_演練」且「參數＝本月 yyyy-MM」的**最後一列**。
 *   ・「演練 3 戶 合計 204,055 元」← 那一列第 7 欄「結果」字串，由 mgBatchParse_ 解析出戶數並把各戶金額加總
 *   ・「上次產生：11/20 22:44」← 第 6 欄「完成時間」（沒有就退第 1 欄「請求時間」）
 *   路徑：api_claimBatchDryStatus → s3reqLast_ → s3reqView_ → 前端這一支。
 *   ⇒ 那份 xlsx 在不在 Drive 完全不影響這行字（Grok 在雲端找不到產出檔，但字照印）；
 *     它顯示的本來就只有「上次產生」那一次的結果，不是「現在」的數字。
 * 問題在**講法**：本文把 11/20 22:44 那一次的戶數與金額寫得像現在的狀況，腳註那一行
 *   「上次產生：11/20 22:44」字小、在最右邊，看了一天也不會發現數字是隔天的。
 * 修法（只改顯示，一個 api、一個欄位、一次呼叫都沒加）：
 *   ① 已產生那一路，數字前面先標出是哪一次的產出（「11/20 22:44 產出」）；
 *   ② 不是今天的產出就把腳註改成「N 天前產生，不是現在的數字（要更新請按『試產本月合併請款單』）」並標色；
 *   ③ 今天的照舊只印時刻。
 * 「現況」只能由那顆按鈕重產（寫入動作，本單「不做」寫明不走請款）⇒ 本件把卡講成實話，不自己按。 */
function mgBatchAge_(時){   /* 回 {日: 幾天前（0＝今天）, 字: 人話} ；解不出時間回 null */
  try {
    var m = /(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(String(時 || ''));
    if (!m) return null;
    var d0 = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    var now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var 日 = Math.round((t0 - d0) / 86400000);
    if (日 <= 0) return { 日: 0, 字: '今天' };
    return { 日: 日, 字: 日 === 1 ? '昨天' : (日 + ' 天前') };
  } catch(e){ return null; }
}
function mgBatchLine_(lab, q){   /* 【派工3 F4】一件一行：沒有對象（完成（無可請戶））顯示「無」 */
  if (!q) return '<div class="mdbrow"><span class="mdblab">' + esc(lab) + '</span><span class="mini">本月尚未產生</span></div>';
  var st = String(q.狀態 || '').trim();
  var 標 = mdStTag_(st || '沒寫狀態');
  var 時 = q.完成時間 || q.請求時間;
  /* 【長單180 第 3 件】舊的就講明是舊的，不讓隔天的數字看起來像現況 */
  var 齡 = mgBatchAge_(時);
  var 舊 = !!(齡 && 齡.日 > 0 && !/待辦|處理中/.test(st));
  var 腳 = 時 ? ('<span class="mini mdbwhen' + (舊 ? ' mdbold' : '') + '">'
        + (舊 ? esc(mdDayTime_(時)) + '（' + esc(齡.字) + '）產生，不是現在的數字——要更新請按右邊「先預覽」'
              : '上次產生：' + esc(mdDayTime_(時))) + '</span>') : '';
  /* 【長單_20261117_1225_118 第 6 點 全站盤點】月結批次這一顆也是 Drive 連結（《月結》表第 8 欄，laike 班車寫）
     ⇒ 和單據頁那三顆同一個毛病：沒登入 Google 的瀏覽器按下去只會落在 Google 選擇帳戶頁。鈕上一樣寫明。
     這顆只有經理看得到（#vAdmin 經理控台），不出現在業務格。 */
  var 本文, 細 = '', 鈕 = q.連結 ? '<a class="btn mbtn gh" href="' + esc(q.連結) + '" target="_blank" rel="noopener" title="Drive 上的檔：要用有權限的 Google 帳號才開得了（跟站3 的登入不是同一件事）">開啟（需 Google 帳號）</a>' : '';
  if (/無可請戶/.test(st)) 本文 = '<b>本月沒有可請款的戶</b>';
  else if (/待辦|處理中/.test(st)) 本文 = '<b>已排入，約 15 分鐘內完成</b>';
  else if (/失敗/.test(st)) 本文 = '<b class="mdbad">產生失敗</b><span class="mini">　' + esc(String(q.結果 || '系統沒有寫原因').slice(0, 60)) + '</span>';
  else {
    var p = mgBatchParse_(q.結果);
    if (p.n !== null){
      /* 【長單180 第 3 件】數字前面標出是哪一次的產出，一眼看得出不是「現在」 */
      本文 = (舊 ? '<span class="mini mdbas">' + esc(mdDayTime_(時)) + ' 產出</span>' : '')
           + '<b>' + esc(p.n) + ' 戶</b>' + (p.sum ? '<span class="mdbsum">合計 ' + esc(p.sum.toLocaleString()) + ' 元</span>' : '');
      if (p.戶.length || p.人.length) 細 = '<details class="mdfold" data-fold="batch-' + esc(lab) + '"><summary>明細</summary><div class="mdfoldbox">'
        + (p.戶.length ? '<div class="mini">各戶</div>' + p.戶.map(function(x){ return '<div class="lrow"><span class="nm">' + esc(x.unit) + '</span><span class="sub">' + esc(x.name) + '</span><span class="end mdamt">' + esc(x.amt.toLocaleString()) + ' 元</span></div>'; }).join('') : '')
        + (p.人.length ? '<div class="mini">人員獎金</div>' + p.人.map(function(x){ return '<div class="lrow"><span class="nm">' + esc(x.name) + '</span><span class="end mdamt">' + esc(x.amt.toLocaleString()) + ' 元</span></div>'; }).join('') : '')
        + '</div></details>';
    } else 本文 = '<b>' + esc(st || '已產生') + '</b>';
  }
  return '<div class="mdbrow"><span class="mdblab">' + esc(lab) + '</span>' + 本文 + 標 + 鈕 + 腳 + '</div>' + 細;
}
function mgBatchShow_(q, d){
  mgBatchSet_((q || d) ? mdMore_(mgBatchLine_('真客', q) + mgBatchLine_('演練', d), '預覽結果（點開）', 'batch-prev') : '');
}
function mgBatchLoad_(){
  sCall_('api_claimBatchDryStatus', [TOKEN, ''], function(r){ mgBatchShow_(r && r.請求, r && r.演練); mgBatchIssueShow_(r); },
    function(m){ mgBatchSet_(esc('狀態讀取失敗：' + m)); mgBatchIssueSet_(esc('狀態讀取失敗：' + m)); if ($('mgBatchYm')) $('mgBatchYm').textContent = MG_BATCH_YMT_; });
}
/* ══ 【長單_20261122_0749_209｜Jeffrey 2026-11-22 07:00「有一個按鈕可以隨時出單就好」】正式那一列 ══
 * 「出請款單（正式）」任何一天都能按：站3 在《_站3請求》加一列，laike 15 分班車出檔並把那幾戶記成已請款。
 *   每一版只含之前各版都沒請過的戶；沒有可請的戶不出檔，畫面回「目前沒有已撥款還沒請的戶」。
 *   只有最新一版可以作廢，按之前先問「送出去了嗎」。回讀對不上（帳沒記齊）直接在這一列印紅字與哪幾戶。
 * 資料來源：api_claimBatchDryStatus 多回的 各版／等待／最後正式／最後作廢（讀《_站3請求》，不是快取出來的假狀態）。 */
var MG_BATCH_IS_ = '', MG_BATCH_YM_ = '', MG_BATCH_YMT_ = '';
function mgBatchIssueSet_(html){ MG_BATCH_IS_ = html || ''; uiHTML_('mgBatchIssue', MG_BATCH_IS_); }
function mgBatchIssueShow_(r){
  r = r || {}; MG_BATCH_YM_ = r.ym || MG_BATCH_YM_;
  var h = '', vs = (r.各版 || []).slice().sort(function(a, b){ return b.版 - a.版; });
  var 月 = MG_BATCH_YM_ ? Number(String(MG_BATCH_YM_).split('-')[1]) + ' 月請款' : '';
  MG_BATCH_YMT_ = 月 ? 月 + '（每月 21 日起算下個月）' : ''; if ($('mgBatchYm')) $('mgBatchYm').textContent = MG_BATCH_YMT_;
  var 外 = function(s){ var m = /｜不在這一版：([\s\S]*)$/.exec(String(s || '')); return m ? m[1] : ''; };
  var 外框 = function(t, key){ return t ? '<details class="mdfold" data-fold="' + key + '"><summary>哪些戶不在這一版</summary><div class="mdfoldbox"><div class="mini">' + esc(t).replace(/｜/g, '<br>') + '</div><div class="mini">已經對單戶按過「請款」的戶走單戶那四張，不進合併單。</div></div></details>' : ''; };
  if (r.等待) h += '<div class="mdbrow"><b>' + (r.等待.類型 === '月結合併作廢' ? '作廢已排入' : '出單已排入') + '，約 15 分鐘內完成</b><span class="mini">' + esc(claimQuietNow_() || '') + '</span></div>';
  var lf = r.最後正式, lv = r.最後作廢;
  if (!r.等待 && lf && /無可請戶/.test(lf.狀態 || '')) h += '<div class="mdbrow"><b>目前沒有已撥款還沒請的戶</b><span class="mini mdbwhen">' + esc(mdDayTime_(lf.完成時間 || lf.請求時間)) + ' 按的，沒有出檔</span></div>' + 外框(外(lf.結果), 'batchis-none');
  if (!r.等待 && lf && /失敗/.test(lf.狀態 || '')) h += '<div class="mdbrow"><b class="mdbad">出單失敗，沒有記帳</b><span class="mini">　' + esc(String(lf.結果 || '系統沒有寫原因').slice(0, 120)) + '</span></div>';
  if (!r.等待 && lv && /失敗/.test(lv.狀態 || '') && ((mgBatchAge_(lv.完成時間 || lv.請求時間) || { 日: 0 }).日 === 0))   /* 只顯示今天的作廢失敗，隔天不再掛著 */
    h += '<div class="mdbrow"><b class="mdbad">作廢沒有成功</b><span class="mini">　' + esc(String(lv.結果 || '系統沒有寫原因').slice(0, 160)) + '</span></div>';
  /* 【交接257 UI 去噪 4】本月已請款各版：預設只顯示最近 5 版，其餘收合（一版都沒少，點開就看得到）。 */
  var 版行 = [];
  vs.forEach(function(x, i){
    var v = '';
    var 本 = String(x.結果 || '').replace(/｜⚠紅：[^｜]*/, '').replace(/｜不在這一版：[\s\S]*$/, ''), p = mgBatchParse_(本);
    var 可廢 = (i === 0 && !x.作廢 && !r.等待);
    v += '<div class="mdbrow"><span class="mdblab">第 ' + esc(x.版) + ' 版</span><b>' + esc(p.n === null ? '?' : p.n) + ' 戶</b>'
       + (p.sum ? '<span class="mdbsum">合計 ' + esc(p.sum.toLocaleString()) + ' 元</span>' : '')
       + (x.作廢 ? '<span class="tag ret">已作廢</span>' : '<span class="tag p">已請款</span>')
       + (x.連結 ? '<a class="btn mbtn gh" href="' + esc(x.連結) + '" target="_blank" rel="noopener" title="Drive 上的檔：要用有權限的 Google 帳號才開得了">開啟（需 Google 帳號）</a>' : '')
       + (可廢 ? '<button class="btn mbtn gh" type="button" data-batchvoid="' + esc(x.版) + '">作廢這一版</button>' : '')
       + '<span class="mini mdbwhen">' + esc(mdDayTime_(x.時間)) + ' 出單' + (x.作廢 ? '；這一版的檔不要再送' : '') + '</span></div>';
    if (x.紅) v += '<div class="mdbrow"><b class="mdbad">⚠ 第 ' + esc(x.版) + ' 版帳沒有記齊，先不要送：' + esc(x.紅) + '</b></div>';
    if (p.戶.length || p.人.length) v += '<details class="mdfold" data-fold="batchis-' + esc(x.版) + '"><summary>第 ' + esc(x.版) + ' 版明細</summary><div class="mdfoldbox">'
        + (p.戶.length ? '<div class="mini">各戶</div>' + p.戶.map(function(y){ return '<div class="lrow"><span class="nm">' + esc(y.unit) + '</span><span class="sub">' + esc(y.name) + '</span><span class="end mdamt">' + esc(y.amt.toLocaleString()) + ' 元</span></div>'; }).join('') : '')
        + (p.人.length ? '<div class="mini">每人金額合計</div>' + p.人.map(function(y){ return '<div class="lrow"><span class="nm">' + esc(y.name) + '</span><span class="end mdamt">' + esc(y.amt.toLocaleString()) + ' 元</span></div>'; }).join('') : '')
        + '</div></details>';
    if (i === 0) v += 外框(外(x.結果), 'batchis-out');
    版行.push(v);
  });
  h += 版行.slice(0, 5).join('') + mdMore_(版行.slice(5).join(''), '其餘 ' + (版行.length - 5) + ' 版（點開）', 'batchis-more');
  if (!h) h = '<span class="mini">還沒出過正式單（17–20 日自動出的草稿不算）。</span>';
  mgBatchIssueSet_(h);
}
function mgBatchIssue_(btn){
  if (btn.disabled) return;
  var go_ = function(){
    btn.disabled = true; var t0 = btn.textContent; btn.textContent = '排入中…';
    sCall_('api_claimBatchIssueRequest', [TOKEN], function(r){
      btn.disabled = false; btn.textContent = t0;
      mgBatchIssueShow_(r);
      if (r && r.dup) mgBatchIssueSet_(esc('（已有一筆在等班車，不會重複排）') + MG_BATCH_IS_);
    }, function(m){ btn.disabled = false; btn.textContent = t0; mgBatchIssueSet_('<b class="mdbad">' + esc('排入失敗：' + m) + '</b>'); });
  };
  gyConfirm_('要出請款單嗎？\n內容是現在所有銀行已撥款、還沒請過的戶（之前各版請過的不會重複）。\n出單後這幾戶會記成「已請款」，請印出來送公司。\n系統在下一班排程產生檔案（每 15 分鐘一班，15:55–17:30 暫停）。按錯了，在下一版出來之前可以按「作廢這一版」。',
    function(ok){ if (ok) go_(); }, { t: '出請款單（正式）', ok: '確定出單' });
}
function mgBatchVoid_(btn){
  if (btn.disabled) return;
  var ver = btn.dataset.batchvoid;
  var go_ = function(){
    btn.disabled = true; btn.textContent = '排入中…';
    sCall_('api_claimBatchVoidRequest', [TOKEN, MG_BATCH_YM_ || '', Number(ver)], function(r){ mgBatchIssueShow_(r); },
      function(m){ btn.disabled = false; btn.textContent = '作廢這一版'; mgBatchIssueSet_('<b class="mdbad">' + esc('作廢沒有排進去：' + m) + '</b>' + MG_BATCH_IS_); });
  };
  gyConfirm_('第 ' + ver + ' 版送出去了嗎？\n送了就不要作廢——作廢後這幾戶會回到「還沒請」，下次出單會再請一次。\n還沒送、要收回，才按下面的鈕。',
    function(ok){ if (ok) go_(); }, { t: '作廢第 ' + ver + ' 版', ok: '還沒送，作廢這一版' });
}
function mgBatchDry_(btn){
  if (btn.disabled) return;
  /* 【單153 第 2 項】原生 confirm → 頁內視窗（排入那一段原封不動包成 go_） */
  var go_ = function(){
  btn.disabled = true; var t0 = btn.textContent; btn.textContent = '排入中…';
  mgBatchSet_(esc('已排入，約 15 分鐘內完成（正在送出…）'));   /* 【派工2 F5】按下立刻看得到，不等後端回來 */
  sCall_('api_claimBatchDryRequest', [TOKEN, ''], function(r){
    btn.disabled = false; btn.textContent = t0;
    var pre = r ? (r.dup ? '（本月已有一筆等待處理，不會重複申請）' : '（已排入，約 15 分鐘內完成）') : '';
    mgBatchShow_(r && r.請求, r && r.演練);
    if (pre) mgBatchSet_(esc(pre) + MG_BATCH_ST_);
  }, function(m){ btn.disabled = false; btn.textContent = t0; mgBatchSet_(esc('排入失敗：' + m)); });
  };   /* ← go_ 到此結束（【單153 第 2 項】） */
  gyConfirm_('要試產本月合併請款單嗎（不送件）？\n系統會在下一次排程產生檔案（每 15 分鐘執行一次，15:55–17:30 暫停），檔名帶「乾跑_不准送件」，不記帳、不影響正式版。內容＝現在按「出請款單（正式）」會出的那幾戶。',
    function(ok){ if (ok) go_(); }, { t: '先預覽合併請款單（不送件）', ok: '確定預覽' });
}
/* ══ 【長單_20261122_1816_225｜Jeffrey 2026-11-22 07:01「每個表單都要有這種功能可以馬上修改、調整、出單」】經理頁「表單」區 ══
 * 一種表單一列：名稱、白話說明一句、按鈕、最近一次的結果與連結。清單由伺服器回（站3_表單請求_225.js 的 FORM_REQ_TYPES_），
 *   下一張單加第三種表單只在那個陣列加一筆，這裡不用改。
 * 按了先問 → api_formRequest 在《_站3請求》加一列「待辦」→ laike 每 5 分鐘那一輪去做 → 這裡每 60 秒自己回讀一次（api_formStatus）、最多 10 分鐘。
 *   完成或失敗用 217 那種留得住的框講（data-mgrafter="keep"＋「知道了」），框插在 #mgForms 裡、#mgFormBox 前面，重畫清單洗不到它。
 * 狀態字四種：待辦「已排入，約 5 分鐘內好」（日報時段 15:55–17:30 內「17:30 後才會做」）／處理中「正在做」／完成＝結果原文＋連結／失敗「沒有做成：原因」。
 * 頁內快取 30 秒：回「我的」頁會重叫 loadMgr_，30 秒內不重打伺服器，只照手上的重畫；按鈕與每分鐘回讀一律現讀。 */
var FM_ = { 表單: null, t: 0, 窗內: false, 窗: ['15:55', '17:30'], busy: {}, poll: {}, 訊: '' };
var FM_CACHE_MS_ = 30000, FM_POLL_MS_ = 60000, FM_POLL_MAX_ = 10;
function fmDef_(typ){ var L = FM_.表單 || []; for (var i = 0; i < L.length; i++) if (L[i].類型 === typ) return L[i]; return null; }
function fmOpenSt_(st){ return st === '待辦' || st === '處理中'; }
function fmWinTxt_(){ return (FM_.窗 && FM_.窗[1]) || '17:30'; }
/* 最近一列 → 畫面那一行字（四種狀態各一種講法；沒有列＝還沒按過） */
function fmStTxt_(q){
  if (!q) return { 字: '還沒有按過。', 類: '', 時: '' };
  var st = String(q.狀態 || '').trim();
  if (st === '待辦') return { 字: FM_.窗內 ? '已排入，' + fmWinTxt_() + ' 後才會做' : '已排入，約 5 分鐘內好', 類: 'p', 時: q.請求時間 ? mdDayTime_(q.請求時間) + ' 按的' : '' };
  if (st === '處理中') return { 字: '正在做，再等一下', 類: 'p', 時: q.完成時間 ? mdDayTime_(q.完成時間) + ' 開始' : (q.請求時間 ? mdDayTime_(q.請求時間) + ' 按的' : '') };
  if (st === '完成') return { 字: String(q.結果 || '做好了'), 類: 'ok', 時: mdDayTime_(q.完成時間 || q.請求時間) };
  if (st === '失敗') return { 字: '沒有做成：' + String(q.結果 || '系統沒有寫原因'), 類: 'ret', 時: mdDayTime_(q.完成時間 || q.請求時間) };
  return { 字: st || '沒寫狀態', 類: 'p', 時: mdDayTime_(q.完成時間 || q.請求時間) };
}
function fmRow_(d){
  var q = (d.列 || [])[0] || null, s = fmStTxt_(q), st = q ? String(q.狀態 || '').trim() : '';
  var 連 = (q && q.連結 && st === '完成') ? '<a class="btn mbtn gh" href="' + esc(q.連結) + '" target="_blank" rel="noopener" title="Drive 上的檔：要用有權限的 Google 帳號才開得了（跟站3 的登入不是同一件事）">開啟（需 Google 帳號）</a>' : '';
  var busy = !!FM_.busy[d.類型];
  return '<div class="lrow mdbatch" data-formrow="' + esc(d.類型) + '"><div class="sub mgformsub">'
       + '<div class="mdbrow"><b>' + esc(d.名稱) + '</b><span class="mini">' + esc(d.說明) + '</span></div>'
       + '<div class="mdbrow" data-formst="' + esc(d.類型) + '">' + (st === '失敗' ? '<b class="mdbad">' + esc(s.字) + '</b>' : '<span>' + esc(s.字) + '</span>')
       + (st ? mdStTag_(st) : '') + 連 + (s.時 ? '<span class="mini mdbwhen">' + esc(s.時) + '</span>' : '') + '</div></div>'
       + '<span class="end"><button class="btn mbtn" type="button" data-formreq="' + esc(d.類型) + '"' + (busy ? ' disabled' : '') + '>' + esc(busy ? '送出中…' : d.鈕) + '</button></span></div>';
}
function fmDraw_(){
  if (!$('mgFormBox')) return;
  if (!FM_.表單){ uiHTML_('mgFormBox', '<div class="mini">' + esc(FM_.訊 || '載入中…') + '</div>'); return; }
  uiHTML_('mgFormBox', FM_.表單.map(fmRow_).join('') || '<div class="mini">目前沒有可以按的表單。</div>');
}
function fmTake_(r){ if (!r) return; if (r.窗) FM_.窗 = r.窗; FM_.窗內 = !!r.窗內; }
/* 載入整區：force＝false 時 30 秒內不重打伺服器 */
function fmLoad_(force){
  if (!force && FM_.表單 && (Date.now() - FM_.t) < FM_CACHE_MS_){ fmDraw_(); return; }
  if (!FM_.表單) fmDraw_();
  sCall_('api_formStatus', [TOKEN, ''], function(r){
    fmTake_(r); FM_.表單 = (r && r.表單) || []; FM_.t = Date.now(); FM_.訊 = ''; fmDraw_();
    /* 開頁時還有在做的：自己接著每分鐘看（跟按完之後同一支） */
    FM_.表單.forEach(function(d){ var q = (d.列 || [])[0]; if (q && fmOpenSt_(String(q.狀態 || '').trim()) && !FM_.poll[d.類型]) fmPoll_(d.類型, q.列); });
  }, function(m){ if (!FM_.表單){ FM_.訊 = '表單清單讀取失敗：' + m; fmDraw_(); } });
}
/* 【交接376】單據列 HTML：meFind_ 與 mgDocFind_ 原本各抄一份，合成一支（輸出逐字不變） */
function mdRow_(o){
  return '<div class="lrow go" data-md="' + esc(o.docNo) + '"><span class="nm">' + esc(o.unit || '—') + '</span><span class="sub">' +
         esc([o.buyer, o.docNo, o.agentName].filter(Boolean).join('・')) + '</span><span class="tag' + (o.state === '待放行' ? ' p' : '') + '">' + esc(o.state === '有效' ? '已放行' : o.state) + '</span>' + drillTag_(o) + '</div>';
}
/* 【交接376】結果框的「知道了」鈕：fmBox_ 與 ppReBox_ 原本各抄一份同樣三行，合成一支（行為逐字不變） */
function okBtn_(box){
  var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn mbtn'; bt.setAttribute('data-mgrafterok', '1'); bt.textContent = '知道了';
  bt.style.cssText = 'display:block;margin-top:8px;min-height:36px;padding:6px 16px';
  bt.addEventListener('click', function(){ try { box.remove(); } catch(e){} }); box.appendChild(bt);
}
/* 留得住的結果框（217 那一種）：一種表單只留一個（同一種的新結果蓋掉舊的）；兩種同一輪做完，兩個框都留著、不互相蓋。link 有給就多一顆開檔連結 */
function fmBox_(txt, cls, link, typ){
  var host = $('mgForms'), ref = $('mgFormBox'); if (!host || !ref) return;
  Array.prototype.forEach.call(host.querySelectorAll('[data-mgrafter]'), function(o){ if ((o.getAttribute('data-formbox') || '') === (typ || '')){ try { o.remove(); } catch(e){} } });
  var box = document.createElement('div'); box.className = 'msg ' + (cls || 'ok'); box.setAttribute('data-mgrafter', 'keep'); box.setAttribute('data-formbox', typ || '');
  var tx = document.createElement('div'); tx.textContent = txt; box.appendChild(tx);
  if (link){ var a = document.createElement('a'); a.className = 'btn mbtn gh'; a.target = '_blank'; a.rel = 'noopener'; a.href = link; a.textContent = '開啟（需 Google 帳號）'; box.appendChild(a); }
  okBtn_(box);
  ref.parentNode.insertBefore(box, ref);
}
function fmPollStop_(typ){ var p = FM_.poll[typ]; if (p && p.timer){ try { clearInterval(p.timer); } catch(e){} } delete FM_.poll[typ]; }
/* 每 60 秒回讀一次、最多 10 次。row＝在等的那一列（《_站3請求》列號）；那一列變成 完成／失敗 就停並出結果框。 */
function fmPoll_(typ, row){
  fmPollStop_(typ);
  var p = FM_.poll[typ] = { n: 0, row: row || 0, timer: null };
  p.timer = setInterval(function(){
    if (FM_.poll[typ] !== p){ try { clearInterval(p.timer); } catch(e){} return; }
    p.n++;
    var last = p.n >= FM_POLL_MAX_;
    sCall_('api_formStatus', [TOKEN, typ], function(r){
      if (FM_.poll[typ] !== p) return;
      fmTake_(r);
      var d = fmDef_(typ), L = (r && r.列) || [];
      if (d){ d.列 = L; FM_.t = Date.now(); }
      var q = null; L.forEach(function(x){ if (p.row && x.列 === p.row) q = x; }); if (!q) q = L[0] || null;
      var st = q ? String(q.狀態 || '').trim() : '', 名 = d ? d.名稱 : typ;
      if (q && !fmOpenSt_(st)){
        fmPollStop_(typ); fmDraw_();
        if (st === '失敗') fmBox_(名 + '沒有做成：' + String(q.結果 || '系統沒有寫原因') + '\n可以再按一次。', 'err', '', typ);
        else fmBox_(名 + '好了：' + String(q.結果 || '做好了') + (q.完成時間 ? '（' + mdDayTime_(q.完成時間) + '）' : ''), 'ok', q.連結 || '', typ);
        return;
      }
      fmDraw_();
      if (last){ fmPollStop_(typ);
        fmBox_(FM_.窗內 ? '現在是日報時段（' + FM_.窗[0] + '–' + FM_.窗[1] + '），' + 名 + ' ' + fmWinTxt_() + ' 後才會做。不用重按，之後回這一頁就看得到結果。'
                        : '看了 10 分鐘' + 名 + '還沒好。不用重按；晚點回這一頁看，這一列會寫結果。', 'warn', '', typ); }
    }, function(){ if (last) fmPollStop_(typ); });
  }, FM_POLL_MS_);
}
function fmReq_(typ){
  var d = fmDef_(typ); if (!d || FM_.busy[typ]) return;
  gyConfirm_(d.確認 || ('要送出「' + d.名稱 + '」嗎？'), function(ok){ if (!ok) return;
    FM_.busy[typ] = true; fmDraw_();
    sCall_('api_formRequest', [TOKEN, typ], function(r){
      delete FM_.busy[typ]; fmTake_(r);
      if (r && r.列){ d.列 = r.列; FM_.t = Date.now(); }
      fmDraw_();
      var 等 = FM_.窗內 ? '現在是日報時段（' + FM_.窗[0] + '–' + FM_.窗[1] + '），' + fmWinTxt_() + ' 後才會做。' : '約 5 分鐘內好。';
      if (r && r.added === false) fmBox_(d.名稱 + '：上一份還在做，這次沒有再加。' + 等, 'warn', '', typ);
      else fmBox_(d.名稱 + '：已送出。' + 等 + '這一頁每分鐘會自己看一次，好了會在這裡講。', 'ok', '', typ);
      fmPoll_(typ, r && r.這一列);
    }, function(m){ delete FM_.busy[typ]; fmDraw_(); fmBox_(d.名稱 + '沒有送出：' + m, 'err', '', typ); });
  }, { t: d.名稱 + '　' + d.鈕, ok: '確定' + d.鈕 });
}
function mgrDone_(anchorId, txt, cls){   /* 做完回「我的」，訊息放在該卡上方並捲過去（一般訊息 12 秒後收；err 不自動收，見下） */
  MGR_ALL = null; view('me');
  var a = $(anchorId);
  /* 【長單_20261118_0255_142 第三件1】拆款單／請款兩個分頁已經從畫面上收起來（容器還在頁內供既有載入函式與回歸用）。
     從「成交客戶」展開區按的拆款／請款，訊息若落在看不見的容器裡就等於沒回話 ⇒ 看不見就改掛在成交客戶卡上面。
     只換訊息掛在哪，不改任何寫入或回傳。 */
  if ((!a || !a.offsetParent) && $('meUnits') && $('meUnits').offsetParent) a = $('meUnitsBox');
  if (!a) return;
  var box = document.createElement('div'); box.className = 'msg ' + (cls || 'ok'); box.textContent = txt;
  a.parentNode.insertBefore(box, a);
  try { box.scrollIntoView({ block: 'center' }); } catch(e){}
  /* 【交接357續】err（拆款／請款／送件登記失敗、請款被擋）不自動收：伺服器要 20–30 秒才回話，
     12 秒就收掉會讓使用者看不到擋單原因（交接350 等到第 55 秒＝沒框也沒失敗字樣）。
     改成留在畫面上，按「關閉」或離開這一頁才消失；成功／一般訊息照舊 12 秒收。 */
  if (String(cls).indexOf('err') >= 0){
    var x = box.appendChild(document.createElement('button'));
    x.type = 'button'; x.textContent = '關閉'; x.className = 'msgx';
    x.style.cssText = 'margin-left:8px;font:inherit;padding:2px 10px;border-radius:12px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer';
    x.onclick = function(){ try { box.remove(); } catch(e){} };
    return;
  }
  setTimeout(function(){ try { box.remove(); } catch(e){} }, 12000);
}
var MG_BUSY_ = {};   /* 【令#0929_1854】同一張單的拆款／請款還在跑，不重送（sCall_ 是靜默呼叫、沒有轉圈） */
function mgBusy_(key, on){
  if (on === undefined) return !!MG_BUSY_[key];
  if (on) MG_BUSY_[key] = 1; else delete MG_BUSY_[key];
  var k = key.split('|'), sel = k[0] === 'split' ? '[data-split="' + k[1] + '"],[data-mdsplit]' : '[data-claim="' + k[1] + '"],[data-mdclaim]';
  Array.prototype.forEach.call(document.querySelectorAll(sel), function(b){
    if (on){ b.dataset.t0 = b.dataset.t0 || b.textContent; b.disabled = true; b.textContent = '處理中…'; }
    else { b.disabled = false; if (b.dataset.t0) b.textContent = b.dataset.t0; }
  });
}
function mgrSplit_(docNo, unit, buyer){
  if (mgBusy_('split|' + docNo)) return;
  /* 【單153 第 2 項】原生 confirm → 頁內視窗。只換「問」的方式，拆款的金額邏輯與 api_splitMake 參數完全沒動。 */
  var go_ = function(){
  mgBusy_('split|' + docNo, true);
  sCall_('api_splitMake', [TOKEN, docNo, { ack: '拆款', unit: unit }], function(r){
    mgBusy_('split|' + docNo, false);
    var t = (r.already ? '已拆過：' : '已拆款：') + unit + '　拆款主檔第 ' + r.row + ' 列'
          + (r.總價 ? '　總價 ' + r.總價 + ' 萬' : '') + (r.土地 ? '　土地 ' + r.土地 : '') + (r.房屋 ? '　房屋 ' + r.房屋 : '') + (r.燈號 ? '　' + r.燈號 : '');
    mgrDone_('mgSplitBox', t, (r.燈號 && r.燈號.indexOf('⛔') >= 0) ? 'warn' : 'ok');
  }, function(m){ mgBusy_('split|' + docNo, false); mgrDone_('mgSplitBox', '拆款失敗：' + m, 'err'); });
  };   /* ← go_ 到此結束（【單153 第 2 項】） */
  gyConfirm_('拆款：' + unit + '　' + (buyer || '') + '（單號 ' + docNo + '）\n寫進拆款本《拆款主檔》第一列空白列，公式當場算土地／房屋／頭期／燈號。\n確定拆款？',
    function(ok){ if (ok) go_(); }, { t: '拆款　' + unit, ok: '確定拆款' });
}
/* ══ 【長單_20261120_1855_164 第 4 條】按「請款」要等約 30 秒框才出來，那 30 秒畫面上只有鈕上的
 * 「處理中…」三個字（單161 實測：框在第 30 秒才跳出來；第一張單只等 12 秒就以為沒反應，整站走不過去）。
 * 真因不是壞掉：按下去會**先打一趟 api_claimMake 預覽**（讀薪獎模組算獎金基數）才開確認框。
 * 改法：按下去當場在卡片上方印一句話說在算什麼、大約多久、不要重按——用的是既有的頁內訊息樣式
 * （.msg warn，與 mgrDone_ 同一個掛法與同一個 meUnitsBox 備援），框跳出來或失敗時自己收掉。
 * 防連按照舊（mgBusy_ 把鈕停用並寫「處理中…」，一個字沒改）。 */
function mgrWait_(anchorId, txt){
  var a = $(anchorId);
  if ((!a || !a.offsetParent) && $('meUnits') && $('meUnits').offsetParent) a = $('meUnitsBox');   /* 同 mgrDone_：訊息落在看不見的容器裡＝沒回話 */
  if (!a || !a.parentNode) return function(){};
  var box = document.createElement('div'); box.className = 'msg warn'; box.textContent = txt;
  a.parentNode.insertBefore(box, a);
  try { box.scrollIntoView({ block: 'center' }); } catch(e){}
  return function(){ try { box.remove(); } catch(e){} };
}
var MG_CLAIM_WAIT_TXT_ = '正在試算這一戶的請款金額（要去薪獎模組讀獎金基數），大約 30 秒，算完會跳出確認框。請不要重按。';
/* 【長單172 第一節第 2 項】請款完成訊息加這一句——只加字，一行邏輯都沒動。
 * 為什麼要加：《請款》那一列的「請款合計(元)」不是站3 當場寫的，是 laike 15 分一班的班車
 *   `s3docClaimTotalFill_` 事後補寫 ⇒ **按完請款馬上去看那一格必定是空的**。
 *   長單169 把這個窗口期當成「api_claimList 與 api_claimDoc 講不一樣」查了一輪，
 *   長單171 第一節第 5 項坐實只是時間差（既有記錄：請款四格由 laike 15 分班車填）。
 *   不講這一句，按鈕的人只看到「由系統更新」，不知道是等 15 分鐘還是壞了。 */
var MG_CLAIM_TOTAL_WAIT_TXT_ = '金額（請款合計）由下一班車補上，約 15 分一班：現在去看那一格是空的＝還沒跑到，不是漏寫。';
function mgrClaim_(docNo, unit){
  var bk = 'claim|' + docNo;
  if (mgBusy_(bk)) return;
  mgBusy_(bk, true);
  var 收 = mgrWait_('mgClaimBox', MG_CLAIM_WAIT_TXT_);   /* 【單164 第 4 條】按下去當場有字 */
  sCall_('api_claimMake', [TOKEN, docNo, { preview: true }], function(r){
    收();
    if (r && r.already){ mgBusy_(bk, false); mgrDone_('mgClaimBox', r.note || ('已請過：' + unit), 'ok'); return; }
    var p = (r && r.p) || {};
    /* 【令#0930_1541 副本修正】金額是推算（不是銷售獎金基數）時，確認框另起一行明講，完成訊息改黃色並帶原因 */
    /* 【單153 第 2 項】原生 confirm → 頁內視窗。問句一字未改；金額（p.金額）、依據、警示、
       api_claimMake 的參數全部照原樣，只有「問」的方式從原生框換成頁內框。 */
    gyConfirm_('請款：' + unit + '　' + (p.buyer || '') + '（單號 ' + docNo + '）\n' + (p.來源 || ('獎金基數 ' + p.金額 + ' 萬')) + '\n請款＝四人獎金（制式四張），不是房子總價\n依據：' + (p.依據 || '') +
               (p.警示 ? '\n⚠ ' + p.警示 : '') + '\n寫進薪獎模組《請款》並存檔，確定？', function(_ok){
    if (!_ok){ mgBusy_(bk, false); return; }
    sCall_('api_claimMake', [TOKEN, docNo, { ack: '請款', unit: unit, amount: p.金額 }], function(x){
      mgBusy_(bk, false);
      /* 【長單_20261116_2000_95 第一段】完成訊息後面也加同一句（窗內才加）：不然按完請款的人只看到「由系統更新」，不知道要等到 17:30 後 */
      var _q = claimQuietNow_();
      mgrDone_('mgClaimBox', (x.already ? '已請過：' : '已請款存檔：') + unit + '　請款表第 ' + x.row + ' 列（請款合計為四人獎金，由系統更新；' + (x.依據 || '') + '）' +
               '　' + MG_CLAIM_TOTAL_WAIT_TXT_ +
               (_q ? '　' + _q : '') + (x.警示 ? '　⚠ ' + x.警示 : ''), x.警示 ? 'warn' : 'ok');
    }, function(m){ mgBusy_(bk, false); mgrDone_('mgClaimBox', '請款失敗：' + m, 'err'); });
    }, { t: '請款　' + unit, ok: '確定請款' });   /* ← gyConfirm_ 到此結束（【單153 第 2 項】） */
  }, function(m){ 收(); mgBusy_(bk, false);
    /* 【Jeffrey 1116_2222／令 2225_96】真單未撥款是規則擋下、不是系統壞掉 ⇒ 不要套「請款預覽失敗」，整句白話照後端的話印出來 */
    mgrDone_('mgClaimBox', /銀行還沒撥款/.test(String(m)) ? String(m) : ('請款預覽失敗：' + m), 'err'); });
}
/* 【長單_20261120_0835_146B 第 1 項】已送件登記／取消（api_claimSent；寫薪獎模組《請款》同列「送件日」一格） */
/* ══ 【長單_20261120_1152_153 第 1 項】送件日改頁面內輸入，不走瀏覽器原生視窗 ════════════
 * 實況（總經理 11/20 11:13 用 M01 按這一顆）：原生 prompt 跳出「…script.googleusercontent.com 的嵌入式網頁
 *   顯示　送件日（年-月-日）」，把整個分頁卡住，掛在 Jeffrey 第 3 個螢幕上要他本人去關。
 * Jeffrey 11/17 已裁全站不用瀏覽器原生確認框（長單116 第 9 項）⇒ 這一條路上三個原生框
 *   （confirm 取消送件／prompt 送件日／alert 格式不對）全改走 116 那套頁內視窗。
 * 語意一比一：取消一律 return（＝原生按「取消」）；送件日預設今天、可改、確定／取消兩顆鈕；
 *   格式不對改印在「我的」頁同一個訊息匣（meUnitsBox），跟原生 alert 一樣「沒有登記」就結束。
 * 寫入邏輯、api_claimSent 參數、防連按旗標都沒動。 */
var MG_SENT_BUSY_ = {};
function mgrSent_(docNo, unit, day, btn){
  if (MG_SENT_BUSY_[docNo]) return;
  /* 真正送出的那一段：原本在函式尾端同步跑，現在被兩個頁內視窗的回呼叫起來（內容一字未改） */
  var send_ = function(opts){
    MG_SENT_BUSY_[docNo] = 1;
    var t0 = btn ? btn.textContent : ''; if (btn){ btn.disabled = true; btn.textContent = '處理中…'; }
    var fin = function(){ delete MG_SENT_BUSY_[docNo]; if (btn){ btn.disabled = false; btn.textContent = t0; } };
    sCall_('api_claimSent', [TOKEN, docNo, opts], function(r){
      fin(); MYU = null;
      mgrDone_('meUnitsBox', r.already ? (r.note || unit) : (r.取消 ? '已取消送件登記：' + unit + '　請款表第 ' + r.row + ' 列' : '已登記送件：' + unit + '　送件日 ' + r.送件日 + '　請款表第 ' + r.row + ' 列'), 'ok');
    }, function(m){ fin(); mgrDone_('meUnitsBox', (day ? '取消送件失敗：' : '送件登記失敗：') + m, 'err'); });
  };
  if (day){
    gyConfirm_('取消送件登記：' + unit + '（單號 ' + docNo + '）\n原送件日 ' + day + '，會清掉。\n確定取消？',
      function(ok){ if (!ok) return; send_({ ack: '取消送件', unit: unit }); },
      { t: '取消送件登記', ok: '確定取消' });
    return;
  }
  var n = new Date(), td = n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2);
  gyPrompt_('已送件：' + unit + '（單號 ' + docNo + '）\n送件日（年-月-日）', td,
    function(v){
      if (v === null) return;
      v = String(v).trim();
      if (!/^\d{4}[-\/]\d{1,2}[-\/]\d{1,2}$/.test(v)){
        mgrDone_('meUnitsBox', '送件日要是 年-月-日（例 ' + td + '），沒有登記。', 'err');
        return;
      }
      send_({ ack: '已送件', unit: unit, date: v });
    },
    { t: '登記已送件', ok: '確定' });
}
$('vMe').addEventListener('click', function(e){
  var se = e.target.closest('[data-sent]'); if (se){ mgrSent_(se.dataset.sent, se.dataset.unit, se.dataset.day, se); return; }
  var s = e.target.closest('[data-split]'); if (s){ mgrSplit_(s.dataset.split, s.dataset.unit, s.dataset.buyer); return; }
  var c = e.target.closest('[data-claim]'); if (c){ mgrClaim_(c.dataset.claim, c.dataset.unit); return; }
  var sd = e.target.closest('[data-splitdoc]'); if (sd){ openSplitDoc_(sd.dataset.splitdoc, sd.dataset.unit, sd.dataset.buyer); return; }   /* 【令#1001_續單據】 */
  var cd = e.target.closest('[data-claimdoc]'); if (cd){ openClaimDoc_(cd.dataset.claimdoc); return; }
  var bd = e.target.closest('[data-batchdry]'); if (bd){ mgBatchDry_(bd); return; }   /* 【1011】 */
  var bi = e.target.closest('[data-batchissue]'); if (bi){ mgBatchIssue_(bi); return; }   /* 【209】 */
  var bv = e.target.closest('[data-batchvoid]'); if (bv){ mgBatchVoid_(bv); return; }     /* 【209】 */
  var fq = e.target.closest('[data-formreq]'); if (fq){ fmReq_(fq.dataset.formreq); return; }   /* 【225】 */
  var pk = e.target.closest('[data-pc]'); if (pk){ pcClick_(pk); return; }   /* 【239】零用金 */
  var vk = e.target.closest('[data-vc]'); if (vk){ vcClick_(vk); return; }   /* 【250】 */
  var ad = e.target.closest('[data-admindoc]'); if (ad){ openAdminClaimDoc_(ad.dataset.admindoc); return; }   /* 【令#1001_1719】行政請款單據 */
  /* 【長單_20261117_2312_141 第一件】「我的客戶」展開區的「合約」：data-ctdoc 的委派掛在 #vContract 上，
     從「我的」頁按不到 ⇒ 這裡自己換頁再叫同一支 ct241One_（不複製合約頁的邏輯）。 */
  var mc = e.target.closest('[data-muct]');
  if (mc){ view('contract'); try { ct241One_(mc.dataset.muct); } catch(eC){} return; }
  /* 【長單_20261118_0255_142 第二件3】成交客戶表的棟別鈕與上下頁：只換要畫哪幾列，不打伺服器。 */
  var mb = e.target.closest('[data-mubld]');
  if (mb){ MYU_BLD_ = mb.dataset.mubld; MYU_PG_ = 0; drawMyUnits_(); return; }
  var mp = e.target.closest('[data-mupg]');
  if (mp){ MYU_PG_ += Number(mp.dataset.mupg); drawMyUnits_(); return; }
});
/* 展開哪一戶要記住：重畫（搜尋、重新載入）後還是同一戶打開，不然每次重畫都收起來。 */
$('vMe').addEventListener('toggle', function(e){
  var d = e.target && e.target.closest ? e.target.closest('details.mu') : null;
  if (!d) return;
  if (d.open){ MYU_OPEN_ = d.dataset.muno || ''; }
  else if (MYU_OPEN_ === (d.dataset.muno || '')) MYU_OPEN_ = '';
}, true);
function mgrDocSearch_(){
  var q = String($('mgDocQ').value || '').trim().toUpperCase();
  if (!q){ $('mgDocBox').innerHTML = '<div class="mini">輸入戶別或姓名後按搜尋。</div>'; return; }
  var draw = function(){
    var rows = (MGR_ALL || []).filter(function(o){
      if (o.state !== '待放行' && o.state !== '有效') return false;   /* 已送／已放行 */
      return String(o.unit || '').toUpperCase().indexOf(q) >= 0 || String(o.buyer || '').toUpperCase().indexOf(q) >= 0;
    }).slice(0, 30);
    $('mgDocBox').innerHTML = rows.length ? rows.map(mdRow_).join('') : '<div class="mini">找不到「' + esc(q) + '」（只查待放行與已放行單）。</div>';
  };
  if (MGR_ALL) { draw(); return; }
  $('mgDocBox').innerHTML = '<div class="mini">查詢中…</div>';
  sCall_('api_allOrders', [TOKEN], function(rows){ MGR_ALL = rows || []; draw(); },
    function(m){ $('mgDocBox').innerHTML = '<div class="msg err">' + esc('單據載入失敗：' + m) + '</div>'; });
}
$('mgDocForm').onsubmit = function(e){ if (e) e.preventDefault(); MGR_ALL = null; mgrDocSearch_(); return false; };
/* 【長單_20261120_2101_166 第 4 條】經理「我的」頁的待放行卡不能直接放行（單161 第 10 條）。
 * 改前（本單探2.json 21:54 實讀）：點那一列 → 進單據頁（vMgrdoc），畫面上「看得見的放行鈕 0 顆」
 *   ⇒ 經理要自己再切到放行頁、在一整張表裡找回那一單。
 * 改法取較小那一步（單文）：整列可點 → 跳放行頁並滾到那一單，**後端不動、不在卡上另畫放行鈕**，
 *   按的還是放行頁既有那一顆（#pendBox 的 data-ap → 同一個確認框與 api_approve，一個字沒改）。
 * 滾過去要等 loadAdmin() 的 api_pending 回來（非同步）⇒ 盯到那一顆鈕出現為止，最多 40 秒；
 *   盯不到就停在放行頁（人照樣看得到整張表），不丟錯、不跳任何框。 */
function mgPendGo_(doc){
  view('admin');
  var q = '#pendBox [data-ap="' + String(doc).replace(/"/g, '\\"') + '"]', t0 = Date.now();
  var tick = function(){
    var b = document.querySelector(q);
    if (!b){ if (Date.now() - t0 < 40000) setTimeout(tick, 400); return; }
    var row = (b.closest && (b.closest('tr') || b.closest('.rcard'))) || b;
    try { row.scrollIntoView({ block: 'center' }); } catch(e){ try { row.scrollIntoView(); } catch(e2){} }
    row.classList.add('aphit');
    setTimeout(function(){ try { row.classList.remove('aphit'); } catch(e){} }, 8000);
  };
  setTimeout(tick, 300);
}
$('vMe').addEventListener('click', function(e){
  /* 【單166 第 4 條】待放行卡那幾列改走放行頁；別處的 [data-md]（單據搜尋、全部單據）照舊進單據頁。 */
  var ap = e.target.closest('#mgPendBox [data-md]');
  if (ap){ mgPendGo_(ap.dataset.md); return; }
  var b = e.target.closest('[data-md]'); if (b) openMgrDoc_(b.dataset.md);
  var pv = e.target.closest('#mgPendBox [data-v]'); if (pv) view(pv.dataset.v);   /* 【交接245】沒單那一行進待放行頁 */
});
function mdIso_(v){ var s = String(v == null ? '' : v).trim(); var m = s.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/); return m ? m[1] + '-' + ('0'+m[2]).slice(-2) + '-' + ('0'+m[3]).slice(-2) : ''; }
function openMgrDoc_(docNo){
  view('mgrdoc');
  $('mdBox').innerHTML = '<button class="back" type="button" data-mdback="1">' + esc(navBackTxt_('mgrdoc', 'me')) + '</button><div class="mini">載入單號 ' + esc(docNo) + '…</div>';   /* 【交接243】載入中也能返回 */
  sCall_('api_orderDetail', [TOKEN, docNo], function(d){ MD = { docNo: docNo, f: (d && d.fields) || {}, loan: d && d.loan }; drawMgrDoc_(''); },
    function(m){ $('mdBox').innerHTML = '<button class="back" type="button" data-mdback="1">' + esc(navBackTxt_('mgrdoc', 'me')) + '</button><div class="msg err">' + esc('載入失敗：' + m) + '</div>'; });
}
function drawMgrDoc_(msgHtml){
  var F = MD.f, st = String(F['狀態'] || ''), pend = st === '待放行';
  var methods = (OPTS && OPTS.depositMethods) || ['現金','刷卡','支票','併用'];
  var h = '<button class="back" type="button" data-mdback="1">' + esc(navBackTxt_('mgrdoc', 'me')) + '</button>'
        + '<h2>' + esc(F['戶別'] || '') + '　' + esc(F['訂購人姓名'] || '') + ' <span class="mini">' + esc(MD.docNo) + '・' + esc(st === '有效' ? '已放行' : st) + '・' + esc(F['業務姓名'] || '') + '</span></h2>'
        + (msgHtml || '')
        + '<div class="kv"><b>車位</b><span>' + esc([F['車位編號'], F['車位編號2'], F['車位編號3']].filter(Boolean).join('、') || '無') + '</span></div>'
        + '<div class="kv"><b>訂購總價</b><span>' + esc(F['訂購總價(萬)'] === '' || F['訂購總價(萬)'] == null ? '—' : F['訂購總價(萬)'] + ' 萬') + '（存檔時依 房地＋車位＋裝潢 重算）</span></div>';
  var grp = '';
  MGR_FIELDS_.forEach(function(f){
    if (f[4] !== grp){ h += (grp ? '</div>' : '') + '<h3>' + f[4] + '</h3><div class="row">'; grp = f[4]; }
    var v = F[f[1]]; v = (v == null) ? '' : String(v);
    var inp;
    if (f[2] === 'date') inp = '<input type="date" data-mk="' + f[0] + '" value="' + esc(mdIso_(v)) + '">';
    else if (f[2] === 'method') inp = '<select data-mk="' + f[0] + '">' + [''].concat(methods).map(function(x){ return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>';
    else inp = '<input data-mk="' + f[0] + '" value="' + esc(v) + '"' + (f[2] === 'wan' ? ' inputmode="decimal"' : (f[2] === 'tel' ? ' inputmode="tel"' : '')) + ' autocomplete="off">';
    h += '<div><label>' + esc(f[3]) + '</label>' + inp + '</div>';
  });
  h += '</div>';
  if (st === '有效') h += mgrLoanSection_();   /* 【令 1008 對保撥款】放行後才有 */
  h += '<div class="mdbtns"><button class="btn sec" type="button" data-mdsave="1">儲存修改</button>'
     + (pend ? '<button class="btn" type="button" data-mdsave="approve">儲存並放行</button><button class="btn sec" type="button" data-mdreject="1">退回業務</button>' : '')
     + (st === '有效' ? '<button class="btn" type="button" data-mdsplit="1">拆款</button><button class="btn gh" type="button" data-mdclaim="1">請款</button>'
                        + '<button class="btn sec" type="button" data-mdsplitdoc="1">拆款單據</button><button class="btn sec" type="button" data-mdclaimdoc="1">請款單據</button>'
                        /* 【長單_20261117_1210_116 第 8 項】已放行單的退戶／換戶入口（改前這一頁完全沒有，見下面 data-mdrefund 的註） */
                        + '<button class="btn sec" type="button" data-mdrefund="1">退戶／換戶</button>'
                        /* 【長單202】一鍵換戶：伺服器開關（SWAP_UNIT_ENABLED）開了才畫；關的時候 OPTS 沒有這一格，這顆鈕不存在 */
                        + mdSwapBtn_() : '')   /* 【令#0929_1854 A／B】【令#1001_續單據】單據 */
     + '</div><div class="mini" style="margin-top:var(--space-4)">' + (pend ? '經理改完可直接放行；放行時以改後內容寫入訂購主檔。' : '已放行單：改動同步寫回預約單主檔與訂購主檔同一列（只寫有變動的欄）。') + '</div>';
  $('mdBox').innerHTML = h;
  /* 【長單_20261117_1210_116 第 7 項】畫完就記一份「畫面上現在的值」：按「儲存修改」時拿它比，
     一格都沒動就不打後端（改前：沒改任何欄也照打 api_adminEditOrder，5 秒後畫面還停在「處理中…」）。 */
  try { MD_SNAP_ = mgrPatch_(); } catch(e) { MD_SNAP_ = null; }
  window.scrollTo(0, 0);
}
var MD_SNAP_ = null;   /* 【單116 第 7 項】見 drawMgrDoc_ 尾端與 data-mdsave 那一段 */
function mgrPatch_(){ var p = {}; Array.prototype.forEach.call($('mdBox').querySelectorAll('[data-mk]'), function(el){ p[el.dataset.mk] = String(el.value || '').trim(); }); return p; }
/* 【C12】存檔成功後把畫面送出的值（payload 鍵）依 MGR_FIELDS_ 對回主檔欄名併進 MD.f，之後重畫才不會退回存檔前的舊值。只改畫面暫存，不寫任何表。 */
function mgrMergePatch_(p){
  if (!MD || !MD.f || !p) return;
  MGR_FIELDS_.forEach(function(f){ if (Object.prototype.hasOwnProperty.call(p, f[0])) MD.f[f[1]] = p[f[0]]; });
}
/* 【C12】單據頁訊息就地換：不重畫整張（保住輸入），有舊訊息就換掉、沒有就插在標題下 */
/* ══ 【長單_20261122_0935_212】換戶：畫面講實話 ═══════════════════════════════════════════
 * 病：伺服器做完要 90 秒以上，sCall_ 的 90 秒逾時先報「換戶沒有完成」，其實整套都做完了（205 正式站實按）。
 * 做法：這一支不掛 90 秒逾時。按下去就鎖住按鈕；60 秒還沒回來就開始每 15 秒叫唯讀的 api_swapUnitStatus 回讀：
 *   完成 ⇒ 顯示成功訊息（新單號、已收帶入、待補／多繳）；失敗 ⇒ 顯示伺服器講的原因；
 *   還在處理 ⇒「還在處理，請不要重按，15 秒後自動再查」；最多查到 5 分鐘。
 * 原本那一趟呼叫自己回來了（成功或失敗）也照樣收，先到的算數，只顯示一次。 */
var SWAP212_ = null;                       /* 換戶進行中：{ docNo, t0, done, timer } */
var SWAP212_FIRST_MS_ = 60000, SWAP212_GAP_MS_ = 15000, SWAP212_MAX_MS_ = 300000;
function mdSwapBtn_(){
  /* 伺服器開關（SWAP_UNIT_ENABLED）開了才畫；關的時候 OPTS 沒有這一格，這顆鈕不存在 */
  if (!(OPTS && OPTS.swapUnitOn === true)) return '';
  return '<button class="btn sec" type="button" data-mdswap202="1"' + (SWAP212_ ? ' disabled' : '') + '>' + (SWAP212_ ? '換戶中…' : '換戶（已收算到新戶）') + '</button>';
}
function swap212Mark_(){
  var m = document.getElementById('swap212Mark');
  if (!m){ m = document.createElement('span'); m.id = 'swap212Mark'; m.hidden = true; (document.body || document.documentElement).appendChild(m); }
  var on = !!(OPTS && OPTS.swapUnitOn === true), has = mdSwapBtn_().indexOf('data-mdswap202') >= 0;
  m.setAttribute('data-on', on ? '1' : '0');
  m.setAttribute('data-btn', has ? '1' : '0');
}
function swap212OkText_(res){
  res = res || {};
  var w = res.warnings || [];
  var tx = '已換戶 ' + res.oldUnit + ' → ' + res.newUnit + '，新單號 ' + res.newDoc;
  if (res.diff === undefined) tx += (res.line ? '\n' + res.line : '');
  else tx += '\n差額 ' + (res.diff > 0 ? '+' : '') + res.diff + ' 萬；已收帶入 ' + res.paidSum + ' 萬'
           + (res.short > 0 ? '；待補 ' + res.short + ' 萬' : '') + (res.over > 0 ? '；多繳 ' + res.over + ' 萬（已寫進新戶備註，人工處理）' : '');
  return tx + (w.length ? '\n⚠ ' + w.join('\n⚠ ') : '');
}
function swap212Run_(q, back){
  if (SWAP212_) return;
  var S = SWAP212_ = { docNo: q.docNo, t0: Date.now(), done: false, timer: null };
  var sec = function(){ return Math.round((Date.now() - S.t0) / 1000); };
  var lockBtn = function(tx){ var b = document.querySelector('[data-mdswap202]'); if (b){ b.disabled = true; b.textContent = tx || '換戶中…'; } };
  var info = function(tx){ lockBtn(); mgrMsg_('<div class="msg warn" data-swap212="info">' + esc(tx) + '</div>'); };
  var end = function(){ S.done = true; if (S.timer) clearTimeout(S.timer); SWAP212_ = null; };
  var okEnd = function(res){
    if (S.done) return; end();
    try { bdAfterWrite_('api_swapUnit'); } catch(e){}
    mgrAfter_(swap212OkText_(res), ((res && res.warnings) || []).length ? 'warn' : 'ok', '換戶');
  };
  var failEnd = function(m){
    if (S.done) return; end(); back();
    mgrMsg_('<div class="msg err" data-swap212="err">' + esc('換戶沒有完成：' + (busyQuotaMsg_(m) || m)) + '</div>');
  };
  var poll = function(){
    if (S.done) return;
    if (Date.now() - S.t0 >= SWAP212_MAX_MS_){
      end(); lockBtn('換戶結果待確認');
      mgrMsg_('<div class="msg err" data-swap212="giveup">' + esc('換戶送出已經 ' + Math.round(SWAP212_MAX_MS_ / 60000) + ' 分鐘，還查不到結果。請不要重按：先重新整理這一頁，到「全部單據」看單號 ' + S.docNo + ' 的狀態；它已經不是「有效」就代表換戶有做，請找經理看新單。') + '</div>');
      return;
    }
    var again = function(){ if (!S.done) S.timer = setTimeout(poll, SWAP212_GAP_MS_); };
    var gap = Math.round(SWAP212_GAP_MS_ / 1000);
    sCall_('api_swapUnitStatus', [TOKEN, S.docNo], function(st){
      if (S.done) return;
      st = st || {};
      if (st.狀態 === '完成'){ okEnd(st.res); return; }
      if (st.狀態 === '失敗'){ failEnd(st.err || '伺服器沒有說明原因'); return; }
      if (st.狀態 === '停在半路'){ failEnd(st.說明 || '換戶停在半路'); return; }
      info('換戶還在處理（已經 ' + sec() + ' 秒' + (st.段 ? '，正在：' + st.段 : '') + '）。請不要重按、不要關掉這一頁，' + gap + ' 秒後自動再查。');
      again();
    }, function(m){
      if (S.done) return;
      info('換戶還在處理（已經 ' + sec() + ' 秒，這一次查詢沒有回來）。請不要重按、不要關掉這一頁，' + gap + ' 秒後自動再查。');
      again();
    });
  };
  info('換戶處理中，大約要 2 分鐘。請不要重按、不要關掉或重新整理這一頁；做完畫面會自己顯示結果。');
  S.timer = setTimeout(poll, SWAP212_FIRST_MS_);
  var r = (typeof gyBootRun_ === 'function' ? gyBootRun_() : google.script.run).withSuccessHandler(function(res){
    okEnd(res);
  }).withFailureHandler(function(e){
    if (S.done) return;
    var m = (e && e.message) || String(e);
    if (m.indexOf('AUTH_REQUIRED') >= 0){ end(); logout(true); return; }
    /* 連線層的失敗（斷線、執行逾時）不代表伺服器沒做：不下結論，交給回讀；伺服器明講的錯才直接顯示 */
    if (/NetworkError|HTTP 0|Failed to fetch|連線|逾時|timed? ?out|Exceeded maximum execution time|執行時間/i.test(m)){
      if (S.timer) clearTimeout(S.timer);
      info('換戶的連線中斷了（' + m + '），正在回讀伺服器實際做到哪。請不要重按。');
      S.timer = setTimeout(poll, 3000);
      return;
    }
    failEnd(m);
  });
  r.api_swapUnit(TOKEN, q);
}
function mgrMsg_(html){
  var box = $('mdBox'); if (!box) return;
  var tmp = document.createElement('div'); tmp.innerHTML = html;
  var el = tmp.firstChild; if (!el) return;
  var old = box.querySelector(':scope > .msg');
  if (old) old.replaceWith(el);
  else { var h2 = box.querySelector(':scope > h2'); if (h2 && h2.nextSibling) box.insertBefore(el, h2.nextSibling); else box.insertBefore(el, box.firstChild); }
  try { window.scrollTo(0, 0); } catch(e){}
}
/* 【2026-10-08 Jeffrey 14:39 對保銀行要放上去】經理單據頁「對保／撥款」段：欄位清單與現值由 api_orderDetail.loan 給（站3_對保撥款.js LOAN_FIELDS_），
   存檔走 api_mgrLoanSave → 訂購主檔同列＋拆款主檔核貸上限＋操作紀錄；撥款日一填 laike 自動出請款四張。 */
function mgrLoanSection_(){
  var L = MD.loan || {}, vals = L.values || {}, flds = L.fields || [];
  /* 【18:19 令】段名「客戶資料回報」：證件／印章（f[3]==='book'，寫預約單主檔）＋對保／撥款（寫訂購主檔）；業務填、M01 追蹤訂正。 */
  var h = '<h3>客戶資料回報</h3>';
  if (!L.editable){ return h + '<div class="mini">' + esc(L.note || '放行後才能填對保資料。') + '</div>'; }
  function fld(f){ var k = f[0], t = f[1], lab = f[2], v = vals[k] == null ? '' : String(vals[k]);
    var inp = (t === 'date') ? '<input type="date" data-lk="' + k + '" value="' + esc(mdIso_(v)) + '">'
            : (t === 'yn') ? '<select data-lk="' + k + '"><option value=""' + (v === '' ? ' selected' : '') + '>未填</option><option value="是"' + (v === '是' ? ' selected' : '') + '>是</option><option value="否"' + (v === '否' ? ' selected' : '') + '>否</option></select>'
            : '<input data-lk="' + k + '" value="' + esc(v) + '"' + (t === 'wan' ? ' inputmode="decimal"' : '') + ' autocomplete="off">';
    return '<div><label>' + esc(lab) + '</label>' + inp + '</div>'; }
  var bookF = flds.filter(function(f){ return f[3] === 'book'; }), loanF = flds.filter(function(f){ return f[3] !== 'book'; });
  if (bookF.length) h += '<h4>證件／印章</h4><div class="row">' + bookF.map(fld).join('') + '</div><div class="mini">送刻日期填了＝已送刻；雙證件、傳代書填「是」後今日追蹤就不再提醒。</div>';
  h += '<h4>對保／撥款</h4><div class="row">' + loanF.map(fld).join('') + '</div>';
  h += '<div class="mdbtns"><button class="btn" type="button" data-mdloan="1">儲存客戶資料</button></div>'
     + '<div class="mini">銀行撥款日填入後，系統會自動產生請款單；這裡的資料會帶進拆款單據與訂購明細表。</div>'
     + (L.note ? '<div class="mini">' + esc(L.note) + '</div>' : '');
  return h;
}
/* 【16:13 Jeffrey「銀行都是業務要追的，我只是負責追蹤」】業務版對保頁：只有本單摘要＋對保／撥款段（存檔走同一支 api_mgrLoanSave，後端擋非本人）。
   入口：我的→客戶→點一人→預約單「對保／撥款資料」鈕（業務底欄沒有訂單頁，訂單列那顆鈕只有經理看得到）。 */
function openAgentLoan_(docNo){
  view('mgrdoc');
  $('mdBox').innerHTML = '<button class="back" type="button" data-mdback="1">' + esc(navBackTxt_('mgrdoc', 'cust')) + '</button><div class="mini">載入單號 ' + esc(docNo) + '…</div>';   /* 【交接243】 */
  sCall_('api_orderDetail', [TOKEN, docNo], function(d){ MD = { docNo: docNo, f: (d && d.fields) || {}, loan: d && d.loan, agent: true }; drawAgentLoan_(''); },
    function(m){ $('mdBox').innerHTML = '<button class="back" type="button" data-mdback="1">' + esc(navBackTxt_('mgrdoc', 'cust')) + '</button><div class="msg err">' + esc('載入失敗：' + m) + '</div>'; });
}
function drawAgentLoan_(msgHtml){
  var F = MD.f, st = String(F['狀態'] || '');
  var h = '<button class="back" type="button" data-mdback="1">' + esc(navBackTxt_('mgrdoc', 'cust')) + '</button>'
        + '<h2>' + esc(F['戶別'] || '') + '　' + esc(F['訂購人姓名'] || '') + ' <span class="mini">' + esc(MD.docNo) + '・' + esc(st === '有效' ? '已放行' : st) + '</span></h2>'
        + (msgHtml || '')
        + '<div class="kv"><b>車位</b><span>' + esc([F['車位編號'], F['車位編號2'], F['車位編號3']].filter(Boolean).join('、') || '無') + '</span></div>'
        + '<div class="kv"><b>訂購總價</b><span>' + esc(F['訂購總價(萬)'] === '' || F['訂購總價(萬)'] == null ? '—' : F['訂購總價(萬)'] + ' 萬') + '</span></div>'
        + mgrLoanSection_();
  $('mdBox').innerHTML = h;
  window.scrollTo(0, 0);
}
$('mineBox').addEventListener('click', function(e){ var b = e.target.closest('[data-loan]'); if (b) openAgentLoan_(b.dataset.loan); });
$('cuDetail').addEventListener('click', function(e){ var b = e.target.closest('[data-loan]'); if (b) openAgentLoan_(b.dataset.loan); });
function mgrLoanPatch_(){ var p = {}; Array.prototype.forEach.call($('mdBox').querySelectorAll('[data-lk]'), function(el){ p[el.dataset.lk] = String(el.value || '').trim(); }); return p; }
/* 【長單_20261122_1235_217】結果框留得住：帶警示／錯誤（cls＝warn／err）或換戶、放行、退戶（第三個參數 kind）的結果不自動消失，
   留到人按「知道了」或下一則結果出來為止；其餘成功訊息照舊 8 秒。同一時間只留一個框（插新的之前先拿掉舊的）。
   框插在 #mgPend 裡、#mgPendBox 前面：loadPend_ 只重寫 #mgPendBox 的 innerHTML，洗不到它。文字照舊走 textContent，按鈕用建立元素加。 */
function mgrAfter_(txt, cls, kind){ MGR_ALL = null; loadMgr_(); try { loadMe(); } catch(e){} view('me'); say('aMsg','',''); 
  var keep = mgrAfterKeep_(cls, kind);
  Array.prototype.forEach.call(document.querySelectorAll('[data-mgrafter]'), function(o){ try { o.remove(); } catch(e){} });
  var box = document.createElement('div'); box.className = 'msg ' + (cls || 'ok'); box.setAttribute('data-mgrafter', keep ? 'keep' : 'auto');
  var tx = document.createElement('div'); tx.textContent = txt; box.appendChild(tx);
  if (keep){ var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn mbtn'; bt.setAttribute('data-mgrafterok', '1'); bt.textContent = '知道了';
    bt.style.cssText = 'display:block;margin-top:8px;min-height:36px;padding:6px 16px';
    bt.addEventListener('click', function(){ try { box.remove(); } catch(e){} }); box.appendChild(bt); }
  $('mgPendBox').parentNode.insertBefore(box, $('mgPendBox'));
  if (!keep) setTimeout(function(){ try { box.remove(); } catch(e){} }, 8000); }
function mgrAfterKeep_(cls, kind){ return cls === 'warn' || cls === 'err' || kind === '換戶' || kind === '放行' || kind === '退戶'; }
function mgrApprove_(docNo, opts){
  bg261_(sCall_, 'api_approve', [TOKEN, docNo, opts], function(res){   /* 【交接261續1】兩段式 */
    var t = bg261Tx_(res, '已放行 ' + docNo + '，寫入訂購主檔第 ' + res.orderRow + ' 列。');
    if (res.warnings && res.warnings.length) t += '\n' + res.warnings.join('\n');
    mgrAfter_(t, res.warnings && res.warnings.length ? 'warn' : 'ok', '放行'); loadWarLine(true);
  }, function(m){
    if (ap237IsTimeout_(m)){ ap237Confirm_(docNo, 'mgrdoc'); return; }   /* 【長單237】前端 90 秒逾時不是失敗：改成還在確認＋自動重讀 */
    if (String(m).indexOf('AREA_MISMATCH|') >= 0 && !(opts && opts.overrideArea)){
      /* 【單153 第 2 項】原生 confirm → 頁內視窗（兩條分支一字未改） */
      gyConfirm_(String(m).split('AREA_MISMATCH|')[1] + '\n\n確定以 M01 權限覆寫坪數檢核放行？（會寫入操作紀錄）', function(ok){
        if (ok) mgrApprove_(docNo, { overrideArea: true });
        else drawMgrDoc_('<div class="msg warn">未放行：坪數不符。</div>');
      }, { t: 'M01 覆寫坪數檢核放行', ok: '確定覆寫放行' });
      return;
    }
    /* 【長單_20261114_1810_12 第 4 點】車位未配足的例外口：沿用既有 M01 覆寫，不新造機制 */
    if (String(m).indexOf('PARK_SHORT|') >= 0 && !(opts && opts.overridePark)){
      /* 【單153 第 2 項】原生 confirm → 頁內視窗（兩條分支一字未改） */
      gyConfirm_(String(m).split('PARK_SHORT|')[1] + '\n\n確定以 M01 權限本戶例外放行？（會寫入操作紀錄）', function(ok){
        if (ok) mgrApprove_(docNo, Object.assign({}, opts || {}, { overridePark: true }));
        else drawMgrDoc_('<div class="msg warn">未放行：車位沒配足。</div>');
      }, { t: 'M01 本戶例外放行（車位未配足）', ok: '確定例外放行' });
      return;
    }
    if (String(m).indexOf('BELOW_BASE|') >= 0 && !(opts && opts.overrideBase)){
      /* 【單153 第 2 項】原生 confirm → 頁內視窗（兩條分支一字未改） */
      gyConfirm_(String(m).split('BELOW_BASE|')[1] + '\n\n如果是打錯，請按「取消」改單上的房地售價。\n確定以這個價格成交才按「確定」強制通過（會留紀錄）。', function(ok){
        if (ok) mgrApprove_(docNo, Object.assign({}, opts || {}, { overrideBase: true }));
        else drawMgrDoc_('<div class="msg warn">未放行：房地售價低於底價。</div>');
      }, { t: '低於底價強制通過', ok: '確定強制通過' });
      return;
    }
    if (String(m).indexOf('APPROVE_LACK|') >= 0){ drawMgrDoc_('<div class="msg warn">' + esc('尚缺：' + String(m).split('APPROVE_LACK|')[1].split('|')[0] + '——在下方補齊後再按「儲存並放行」。') + '</div>'); return; }
    drawMgrDoc_('<div class="msg err">' + esc('放行失敗：' + m) + '</div>');
  });
}
/* ══ 【長單237】放行：等太久時畫面講實話 ═══════════════════════════════════════════
 * 病：放行要 50–90 秒（放完還要重算銷控板才回話），call()／sCall_ 等滿 CALL_TIMEOUT_MS（90 秒）就報「連線逾時」，
 *   其實放行多半已經成功（長單232 丙戶 20:45 實例）。人看到紅字會以為失敗，跑去改單或撤銷。
 * 做法（照 212 換戶回讀那一套）：call()／sCall_ 一個字不動；只在「放行」的兩個失敗回呼最前面多認一種
 *   「這是前端自己那個 90 秒逾時」（訊息以「連線逾時（」開頭，只有 call／sCall_ 的計時器會產生）。認到就不顯示紅字，
 *   改顯示「還在確認中」，並用唯讀的 api_allOrders 重讀那張單的狀態：逾時當下讀第 1 次，之後每 AP237_GAP_MS_（15 秒）一次，
 *   最多 AP237_MAX_READS_（12）次：
 *     有效 ⇒「已放行」（mgrAfter_ 那個要按「知道了」才關的框）；還是待放行 ⇒ 繼續等；
 *     讀滿次數還是待放行 ⇒「這次沒有確認到結果，請重新整理清單再看」（不寫失敗）。
 *   收尾時重讀待放行清單（loadAdmin／mgrAfter_ 裡的 loadMgr_）與戰情列（loadWarLine(true)）。
 *   確認期間同一張單的「放行」「儲存修改／儲存並放行」按了只會提示還在確認，不會再送一次。
 * 沒逾時的放行（成功、被擋、伺服器講的錯）完全不經過這裡。後端一行不動。 */
/* ══ 【交接261續1】放行／退戶兩段式（伺服器說明在 業務API.js bg261*）══════════════════════════
 * bg261_：替放行／退戶多帶 opts.兩段，第一趟 10 秒內回來就照原本的 ok 走（訊息用 bg261Tx_ 換成「背景處理中」那一句）；
 *   接著叫 api_bgStatus（帶 kick）把後續做完，每 10 秒看一次，做完在畫面下方跳「已完成」（失敗跳紅字＋重試鈕），留到按「知道了」。 */
function bg261Tx_(res, tx){ return res && res.背景 ? res.訊息 : tx; }
function bg261_(caller, fn, args, ok, fail){
  var i = fn === 'api_approve' ? 2 : 3, a = args.slice(), doc = String(a[1]);
  while (a.length <= i) a.push(null);
  a[i] = Object.assign({}, a[i] || {}, { 兩段: true });
  caller(fn, a, function(res){ ok(res); if (res && res.背景) bg261Watch_(doc, fn === 'api_approve' ? '放行' : '退回／退戶', 0); }, fail);
}
function bg261Say_(doc, cls, tx, retry){
  Array.prototype.forEach.call(document.querySelectorAll('[data-bg261]'), function(o){ if (o.getAttribute('data-bg261') === doc){ try { o.remove(); } catch(e){} } });
  var box = document.createElement('div'); box.className = 'msg ' + cls; box.setAttribute('data-bg261', doc); box.setAttribute('data-bg261st', cls);
  box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:76px;z-index:9000;white-space:pre-wrap;max-height:40vh;overflow:auto;box-shadow:0 2px 10px rgba(0,0,0,.25)';
  var t = document.createElement('div'); t.textContent = tx; box.appendChild(t);
  [['知道了', function(){ try { box.remove(); } catch(e){} }], retry ? ['再試一次', retry] : null].forEach(function(x){ if (!x) return;
    var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn mbtn'; bt.textContent = x[0];
    bt.style.cssText = 'margin:8px 8px 0 0;min-height:36px;padding:6px 16px'; bt.addEventListener('click', x[1]); box.appendChild(bt); });
  document.body.appendChild(box);
}
function bg261Watch_(doc, kind, n){
  var again = function(){ if (n >= 40){ bg261Say_(doc, 'warn', doc + ' 的' + kind + '後續還沒確認做完。系統每 10 分鐘會自己再做一次；「我的」頁待辦會列出沒做完的。'); return; }
    setTimeout(function(){ bg261Watch_(doc, kind, n + 1); }, 10000); };
  sCall_('api_bgStatus', [TOKEN, doc, true], function(q){
    if (q && q.st === '完成'){
      var w = (q.res && q.res.warnings) || [];
      bg261Say_(doc, w.length ? 'warn' : 'ok', doc + ' ' + kind + '已完成' + (q.res && q.res.orderRow ? '（訂購主檔第 ' + q.res.orderRow + ' 列）' : '')
        + (q.res && q.res.unitStatus ? '（戶別改回「' + q.res.unitStatus + '」）' : '') + (w.length ? '\n⚠ ' + w.join('\n⚠ ') : ''));
      try { bdAfterWrite_('api_approve'); loadWarLine(true); if (ap237Vis_('vAdmin')) loadAdmin(); } catch(e){}
      return;
    }
    if (q && q.st === '失敗'){ bg261Say_(doc, 'err', doc + ' 的' + kind + '後續沒做完（試了 ' + q.n + ' 次）：' + q.錯 + '\n已列進「我的」頁待辦。不要重開單；按「再試一次」，還是不行請通知 Code。',
      function(){ bg261Say_(doc, 'warn', doc + ' 再試一次中…'); bg261Watch_(doc, kind, 0); }); return; }
    again();
  }, again);
}
var AP237_ = {};                                   /* 確認中的單號 → { from, n, t0, timer, done } */
var AP237_GAP_MS_ = 15000, AP237_MAX_READS_ = 12;
function ap237IsTimeout_(m){ return String(m == null ? '' : m).indexOf('連線逾時（') === 0; }
function ap237Vis_(id){ var e = $(id); return !!e && e.style.display !== 'none'; }
function ap237WaitTx_(docNo, n){
  return '單號 ' + docNo + ' 的放行還在確認中，請不要重按，也不要改單或撤銷。\n' +
         '伺服器可能還在處理。畫面每 ' + Math.round(AP237_GAP_MS_ / 1000) + ' 秒會自己重讀一次（已讀 ' + (n || 0) + ' 次），確認到結果會直接顯示在畫面上。';
}
function ap237Confirm_(docNo, from){
  docNo = String(docNo);
  if (AP237_[docNo]) return;
  var S = AP237_[docNo] = { from: from, n: 0, t0: Date.now(), timer: null, done: false };
  var onDoc = function(){ return ap237Vis_('vMgrdoc') && MD && String(MD.docNo) === docNo; };
  var lock = function(){
    try {
      Array.prototype.forEach.call(document.querySelectorAll('#vAdmin [data-ap]'), function(x){
        if (x.dataset.ap === docNo){ x.dataset.t0 = x.dataset.t0 || x.textContent; x.disabled = true; x.textContent = '確認中…'; } });
      if (MD && String(MD.docNo) === docNo) Array.prototype.forEach.call($('mdBox').querySelectorAll('[data-mdsave]'), function(x){
        x.disabled = true; if (x.dataset.mdsave === 'approve') x.textContent = '確認中…'; });
    } catch(e){}
  };
  var mine = function(){
    var hit = null;
    Array.prototype.forEach.call(document.querySelectorAll('[data-ap237]'), function(x){ if (x.getAttribute('data-ap237doc') === docNo) hit = x; });
    return hit;
  };
  var paint = function(){
    var tx = ap237WaitTx_(docNo, S.n), old = mine();
    if (old){ old.className = 'msg warn'; old.textContent = tx; lock(); return; }
    var html = '<div class="msg warn" data-ap237="wait" data-ap237doc="' + esc(docNo) + '">' + esc(tx) + '</div>';
    if (S.from === 'mgrdoc'){ if (onDoc()) mgrMsg_(html); }
    else { $('aMsg').innerHTML = html; if (ap237Vis_('vAdmin')){ try { window.scrollTo(0, 0); } catch(e){} } }
    lock();
  };
  var finish = function(tx, cls){
    S.done = true; if (S.timer) clearTimeout(S.timer); delete AP237_[docNo];
    var old = mine(); if (old){ try { old.remove(); } catch(e){} }
    var here = S.from === 'mgrdoc' ? onDoc() : ap237Vis_('vAdmin');
    if (ap237Vis_('vAdmin')) loadAdmin();          /* 重讀待放行清單（按鈕跟著重畫） */
    loadWarLine(true);
    if (here || ap237Vis_('vMe')) mgrAfter_(tx, cls, '放行');   /* 留到按「知道了」 */
    else gyAlert_(tx);                               /* 人已經切到別頁（例如填單）：不把人拉走，跳頁內視窗 */
  };
  var next = function(){
    if (S.done) return;
    if (S.n >= AP237_MAX_READS_){
      finish('單號 ' + docNo + '：這次沒有確認到結果，請重新整理清單再看。\n' +
             '（畫面先等了 ' + Math.round(CALL_TIMEOUT_MS / 1000) + ' 秒沒等到回話，之後又重讀 ' + S.n + ' 次、約 ' + Math.round((Date.now() - S.t0) / 1000) + ' 秒，這張單還是「待放行」。清單上它不在待放行了，就代表已放行，不用再按。）', 'warn');
      return;
    }
    paint();
    S.timer = setTimeout(read, AP237_GAP_MS_);
  };
  var read = function(){
    if (S.done) return;
    S.n++;
    sCall_('api_allOrders', [TOKEN], function(rows){
      if (S.done) return;
      var o = null;
      (rows || []).forEach(function(r){ if (r && String(r.docNo) === docNo) o = r; });
      var st = o ? String(o.state || '') : '';
      if (st === '有效'){
        try { bdAfterWrite_('api_approve'); } catch(e){}
        finish('已放行 ' + docNo + '。\n（這一次伺服器回話超過 ' + Math.round(CALL_TIMEOUT_MS / 1000) + ' 秒，畫面沒有等到回話；這是重讀單據確認到的結果：這張單現在是「有效」。）', 'ok');
        return;
      }
      if (o && st && st !== '待放行'){
        finish('單號 ' + docNo + ' 沒有放行：這張單現在的狀態是「' + st + '」。請重新整理清單再看。', 'warn');
        return;
      }
      next();
    }, function(){ next(); });
  };
  paint();
  read();
}
$('mdBox').addEventListener('click', function(e){
  var t = e.target;
  if (t.closest('[data-mdback]')){ navBack_('mgrdoc', MD && MD.agent ? 'cust' : 'me'); return; }   /* 【交接243】回進來那一頁（待放行／我的／合約／客戶） */
  var sv = t.closest('[data-mdsave]'), rj = t.closest('[data-mdreject]');
  if (!MD) return;
  if (t.closest('[data-mdsplit]')){ mgrSplit_(MD.docNo, String(MD.f['戶別'] || ''), String(MD.f['訂購人姓名'] || '')); return; }   /* 【令#0929_1854 A】 */
  if (t.closest('[data-mdclaim]')){ mgrClaim_(MD.docNo, String(MD.f['戶別'] || '')); return; }   /* 【令#0929_1854 B】 */
  if (t.closest('[data-mdsplitdoc]')){ openSplitDoc_(MD.docNo, String(MD.f['戶別'] || ''), String(MD.f['訂購人姓名'] || '')); return; }   /* 【令#1001_續單據】 */
  if (t.closest('[data-mdclaimdoc]')){ openClaimDoc_(MD.docNo); return; }
  /* ── 【長單_20261117_1210_116 第 8 項】已放行單：退戶／換戶 ────────────────────────
   * 先查到的事實（本單 13:5X 在正式 @497 用 M01 實按＋讀碼坐實）：
   *   ・這一頁（我的 → 單據 → 點開明細 #mdBox）改前底部只有 儲存客戶資料／儲存修改／拆款／請款／
   *     拆款單據／請款單據 六顆，**沒有**退戶、沒有換戶（13 顆可見鈕實錄在
   *     夜間小場/_長單2_1350_116/探_真因.json 的「項8」）。
   *   ・但站3 本來就做得到：經理現在要退一張已放行單，走的是**「放行」頁（#vAdmin）那一張單的
   *     「撤銷退回」鈕**（data-rv，含 113 加的「換戶→新戶」），呼叫 api_reject；
   *     《長單 110》《長單 115》退八張與 A6-9F 都是這一支。**不是只能去 laike 選單。**
   *   ・缺的只是「從單據明細這條路進來時沒有入口」⇒ 這裡補一顆，走同一支既有流程、同一種理由字串
   *     （【撤銷退回】／【換戶→新戶】前綴），一個新的寫入動作都沒加。
   * 反向動作在哪（紅線要求先答）：
   *   ①戶別與車位由 api_reject 自己改回「可售」（回傳 unitStatus／parkReleased 就是憑據）；
   *   ②訂購主檔那一列標「駁回退回」，**資料保留不刪** ⇒ 要回復就在填單頁對同一戶重新開一張單
   *     （換戶定案②「新單照新戶全額重算」走的也是這條路），不是不可逆的刪除；
   *   ③換戶另外在《銷售明細》寫「換戶：舊→新」、不計入退戶數，新舊單互相掛號（113 已上線的那一段）。 */
  if (t.closest('[data-mdrefund]')){
    var rfb = t.closest('[data-mdrefund]'); if (rfb.disabled) return;
    var _no = MD.docNo, _un = String(MD.f['戶別'] || ''), _pk = [MD.f['車位編號'], MD.f['車位編號2'], MD.f['車位編號3']].filter(Boolean).join('、');
    gyConfirm_('單號：' + _no + '\n戶別：' + _un + '（將釋出回可售）\n車位：' + (_pk || '無') + (_pk ? '（將一併釋出）' : '')
             + '\n\n訂購主檔該列會標「駁回退回」，資料保留不刪。要繼續嗎？', function(ok1){
      if (!ok1) return;
      gyPrompt_('請填理由（必填，會寫入操作紀錄）：', '', function(rsn){
        if (rsn === null || !String(rsn).trim()) return;
        gyPrompt_('這一筆是「退戶」還是「換戶」？\n\n・一般退戶：這一格留空，直接按「確定」。\n'
                + '・換戶（客戶要改買別一戶）：填新戶號，例如 A5-4F。\n'
                + '　換戶會在《銷售明細》寫「換戶：' + (_un || '舊戶') + '→新戶」、不計入退戶數；\n'
                + '　之後請到填單頁對新戶開一張新單（金額照新戶全額重算），新單會自動與這張互相掛號。', '', function(sw){
          if (sw === null) return;
          var swTo = String(sw || '').trim().toUpperCase();
          var go = function(){
            rfb.disabled = true; rfb.textContent = '處理中…';
            bg261_(sCall_, 'api_reject', [TOKEN, _no, (swTo ? '【換戶→' + swTo + '】' : '【撤銷退回】') + String(rsn).trim(), swTo ? { swapTo: swTo } : null], function(res){
              var w = (res && res.warnings) || [];
              var tx = ((res && res.swapTo) ? '已作廢（換戶）' : '已退戶 ') + _no + '，戶別與車位已釋出'
                     + (res && res.unitStatus ? '，銷控資料第 ' + res.unitRow + ' 列改回「' + res.unitStatus + '」' : '')
                     + (res && res.parkReleased && res.parkReleased.length ? '\n車位釋出：' + res.parkReleased.join('｜') : '')
                     + ((res && res.swapNote) ? '\n' + res.swapNote : '')
                     + (w.length ? '\n⚠ ' + w.join('\n⚠ ') : ''); tx = bg261Tx_(res, tx);
              mgrAfter_(tx, w.length ? 'warn' : 'ok', '退戶');
            }, function(m){
              rfb.disabled = false; rfb.textContent = '退戶／換戶';
              mgrMsg_('<div class="msg err">' + esc('退戶失敗：' + (busyQuotaMsg_(m) || m) + '（這張單沒有被改動，可再按一次）') + '</div>');
            });
          };
          if (swTo) gyConfirm_('確定是「換戶」？\n\n' + _un + ' → ' + swTo + '\n\n這張單會作廢、' + _un
                             + ' 與車位釋回可售；' + swTo + ' 要另外開一張新單。', function(ok2){ if (ok2) go(); });
          else go();
        });
      });
    }, { t: '退戶／換戶（已放行單）', ok: '繼續' });
    return;
  }
  /* ── 【長單202】一鍵換戶（Jeffrey 2026-11-21 22:45「直接算到 B 戶」）──────────────────────
   * 問四格（新戶號／新車位／換戶日／新戶房地售價）→ 伺服器唯讀試算 api_swapUnitPreview → 確認框（舊戶→新戶、已收會帶過去、差額）
   * → api_swapUnit。按鈕只在 OPTS.swapUnitOn 為真時才畫得出來；伺服器那頭開關關著時兩支 api 都回「換戶尚未開放」。 */
  if (t.closest('[data-mdswap202]')){
    var swb = t.closest('[data-mdswap202]'); if (swb.disabled) return;
    /* 【長單212】換戶還在跑：不准再開第二次（鈕被重畫出來也擋） */
    if (SWAP212_){ mgrMsg_('<div class="msg warn">' + esc('單號 ' + SWAP212_.docNo + ' 的換戶還在處理中，請不要重按，等畫面自己顯示結果。') + '</div>'); return; }
    var sNo = MD.docNo, sUn = String(MD.f['戶別'] || ''), sPk = [MD.f['車位編號'], MD.f['車位編號2'], MD.f['車位編號3']].filter(Boolean).join('、');
    var sToday = (function(){ var d = new Date(), z = function(n){ return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); })();
    gyPrompt_('換戶：單號 ' + sNo + '（' + sUn + '）\n客戶要改買哪一戶？請填新戶號，例如 A5-4F。', '', function(nu){
      if (nu === null || !String(nu).trim()) return;
      gyPrompt_('新車位編號（多個用「、」隔開）。\n留空＝沿用原車位' + (sPk ? '（' + sPk + '）' : '（原單沒有車位）') + '。', '', function(np){
        if (np === null) return;
        gyPrompt_('換戶日（yyyy-MM-dd）：', sToday, function(dt){
          if (dt === null) return;
          gyPrompt_('新戶的房地售價（萬，整數）。留空＝照新戶開價。', '', function(hp){
            if (hp === null) return;
            var q = { docNo: sNo, unit: String(nu).trim().toUpperCase(), parks: String(np || '').trim(), date: String(dt || '').trim(), housePrice: String(hp || '').trim() };
            swb.disabled = true; swb.textContent = '試算中…';
            var back = function(){ swb.disabled = false; swb.textContent = '換戶（已收算到新戶）'; };
            sCall_('api_swapUnitPreview', [TOKEN, q], function(pv){
              back();
              var paidTx = (pv.paid || []).map(function(x){ return '　' + x.item + ' ' + x.amt + ' 萬' + (x.at ? '（' + x.at + ' 收）' : ''); }).join('\n');
              gyConfirm_('確定換戶？\n\n' + pv.oldUnit + ' → ' + pv.newUnit + '（' + pv.buyer + '）\n換戶日：' + pv.date
                       + '\n車位：' + ((pv.oldParks || []).join('、') || '無') + ' → ' + ((pv.newParks || []).join('、') || '無') + (pv.keepPark ? '（沿用）' : '')
                       + '\n總價：' + pv.oldTotal + ' 萬 → ' + pv.newTotal + ' 萬，差額 ' + (pv.diff > 0 ? '+' : '') + pv.diff + ' 萬'
                       + '\n新戶各期：訂金 ' + pv.six.g_deposit + '／簽約 ' + pv.six.g_sign + '／用印 ' + pv.six.g_seal + '／完稅 ' + pv.six.g_tax + '／銀貸 ' + pv.six.g_loan
                       + '\n\n已收金額會帶到新戶：合計 ' + pv.paidSum + ' 萬' + (paidTx ? '\n' + paidTx : '（原戶沒有已收紀錄）')
                       + '\n\n原單會記成換戶退出（不算退戶、不退錢），' + pv.oldUnit + ' 與原車位放回可售；系統會直接替 ' + pv.newUnit + ' 開新單並放行。', function(ok3){
                if (!ok3) return;
                /* 【長單212】畫面講實話：換戶整套要 90 秒以上，不用一般的 90 秒逾時；鎖住按鈕、逾時後自動回讀（見 swap212Run_） */
                swap212Run_(q, back);
              }, { t: '換戶確認', ok: '確定換戶' });
            }, function(m){
              back();
              mgrMsg_('<div class="msg err">' + esc('不能換戶：' + (busyQuotaMsg_(m) || m)) + '</div>');
            });
          }, { t: '換戶 4／4：新戶售價', ok: '試算' });
        }, { t: '換戶 3／4：換戶日', ok: '下一步' });
      }, { t: '換戶 2／4：新車位', ok: '下一步' });
    }, { t: '換戶 1／4：新戶號', ok: '下一步' });
    return;
  }
  if (t.closest('[data-mdloan]')){   /* 【令 1008 對保撥款】 */
    var lb = t.closest('[data-mdloan]'); lb.disabled = true; lb.textContent = '處理中…';
    sCall_('api_mgrLoanSave', [TOKEN, MD.docNo, mgrLoanPatch_()], function(r){
      sCall_('api_orderDetail', [TOKEN, MD.docNo], function(d){ MD.f = (d && d.fields) || MD.f; MD.loan = d && d.loan;
        /* 【長單_20261115_1538_45 中-1】needTermFix＝核貸上限寫了但期款差額沒寫（寫一半）⇒ 紅字，不可以只畫黃字「已存」 */
        var _cls = (r && r.needTermFix) ? 'err' : ((r.warnings || []).length ? 'warn' : 'ok');
        var _head = (r && r.needTermFix) ? '⚠ 核貸上限已存，但期款沒有自動寫——請到拆款本補「期款(萬)」'
                  : (r.changed && r.changed.length ? '客戶資料已存（' + r.changed.length + ' 欄）' : '沒有變動');
        (MD.agent ? drawAgentLoan_ : drawMgrDoc_)('<div class="msg ' + _cls + '">' + esc(_head + ((r.warnings || []).length ? '\n' + r.warnings.join('\n') : '')) + '</div>'); },
        function(m){ (MD.agent ? drawAgentLoan_ : drawMgrDoc_)('<div class="msg warn">' + esc('已存，但重新載入失敗：' + m) + '</div>'); });
    }, function(m){ lb.disabled = false; lb.textContent = '儲存客戶資料'; var box = $('mdBox').querySelector('.msg'); var el = document.createElement('div'); el.className = 'msg err'; el.textContent = '對保資料儲存失敗：' + m + '（畫面上的輸入還在，可再按一次）'; if (box) box.replaceWith(el); else $('mdBox').insertBefore(el, $('mdBox').firstChild); });
    return; }
  if (sv){
    if (sv.disabled) return;
    if (AP237_[String(MD.docNo)]){ mgrMsg_('<div class="msg warn" data-ap237="wait" data-ap237doc="' + esc(String(MD.docNo)) + '">' + esc(ap237WaitTx_(MD.docNo, AP237_[String(MD.docNo)].n)) + '</div>'); return; }   /* 【長單237】這張單的放行還在確認中：不改單、不再送一次 */
    var toApprove = sv.dataset.mdsave === 'approve', docNo = MD.docNo;
    /* 【單153 第 2 項】原生 confirm → 頁內視窗。存／放行那一整段原封不動包成 go_（含 116 第 7 項那道「沒變動不打後端」）。 */
    var go_ = function(){
    var t0 = sv.textContent, patch = mgrPatch_();
    /* 【長單_20261117_1210_116 第 7 項】沒有變動就不打後端：直接回「沒有變動」。
       只擋純「儲存修改」這一條；「儲存並放行」（toApprove）照舊送，因為放行本身就是要做的事。
       比的是這一頁畫完時的快照（MD_SNAP_，見 drawMgrDoc_ 尾端）；快照拿不到（舊版或畫面被別支重畫過）
       就照舊送後端，不猜。 */
    if (!toApprove && MD_SNAP_ && JSON.stringify(patch) === JSON.stringify(MD_SNAP_)){
      mgrMsg_('<div class="msg ok">沒有變動（這一頁一個欄位都沒改，沒有送出任何寫入）。</div>');
      return;
    }
    sv.disabled = true; sv.textContent = '處理中…';
    sCall_('api_adminEditOrder', [TOKEN, docNo, patch], function(r){
      /* 【C12】已存成功：先把改後值併回 MD.f。原本放行若被擋（缺欄／坪數／底價按取消）會用存檔前的舊值重畫，
         畫面退回舊值，經理再按一次「儲存」就把剛改的欄位寫回舊值。 */
      mgrMergePatch_(patch);
      if (toApprove){ mgrApprove_(docNo); return; }
      sCall_('api_orderDetail', [TOKEN, docNo], function(d){ MD.f = (d && d.fields) || MD.f; MD.loan = d && d.loan;
        drawMgrDoc_('<div class="msg ' + ((r.warnings || []).length ? 'warn' : 'ok') + '">' + esc((r.changed && r.changed.length ? '已存回原單（' + r.changed.length + ' 欄）' : '沒有變動') + ((r.warnings || []).length ? '\n' + r.warnings.join('\n') : '') + (r.splitHint ? '\n' + r.splitHint : '')) + '</div>'); },   /* 【長單223 第 5 項】 */
        function(m2){ drawMgrDoc_('<div class="msg warn">' + esc('已存回原單，但重新載入失敗：' + m2 + '（畫面是剛存的值）') + '</div>'); });
    }, function(m){
      /* 【C12】儲存失敗不重畫（重畫會用 MD.f 舊值蓋掉經理剛改的欄位，和訊息「修改還在」相反）：還原按鈕、訊息插在最上面 */
      sv.disabled = false; sv.textContent = t0;
      mgrMsg_('<div class="msg err">' + esc('儲存失敗：' + (busyQuotaMsg_(m) || m) + '（畫面上的修改還在，可再按一次）') + '</div>');
    });
    };   /* ← go_ 到此結束（【單153 第 2 項】） */
    if (toApprove){
      gyConfirm_('儲存修改並放行單號 ' + docNo + '？\n放行後寫進訂購主檔。',
        function(ok){ if (ok) go_(); }, { t: '儲存修改並放行單號 ' + docNo, ok: '確定儲存並放行' });
    } else go_();
  } else if (rj){
    if (rj.disabled) return;
    /* 【長單_20261117_1210_116 第 9 項】原生 prompt → 頁內視窗（必填判斷一樣，取消＝不做） */
    gyPrompt_('退回業務的理由（必填）：', '', function(reason){
      if (reason === null || !String(reason).trim()) return;
      rj.disabled = true; rj.textContent = '處理中…';   /* 【C12】防連按；成功離頁、失敗還原按鈕 */
      bg261_(sCall_, 'api_reject', [TOKEN, MD.docNo, String(reason).trim()], function(res){   /* 【令#0930_1541 副本修正】退回警示照放行（mgrApprove_）那樣列出來 */
        var t = '已退回 ' + MD.docNo + '，戶別與車位已釋出。', w = (res && res.warnings) || [];
        if (w.length) t += '\n' + w.join('\n'); t = bg261Tx_(res, t);
        mgrAfter_(t, w.length ? 'warn' : 'ok'); },
        function(m){ rj.disabled = false; rj.textContent = '退回業務'; mgrMsg_('<div class="msg err">' + esc('退回失敗：' + (busyQuotaMsg_(m) || m)) + '</div>'); });   /* 【C12】不整張重畫：未存的修改不被洗掉 */
    }, { t: '退回業務（待放行單）', ok: '確定退回' });
  }
});

/* ── 【令#1001_續單據】拆款單據／請款單據：公司版表單的可列印頁（只讀）。正式檔由 laike 班車出，連結一起列。 ── */
function ppN_(v){ var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; }
function ppW_(n){ n = Math.round(ppN_(n) * 10000) / 10000; return String(n); }               /* 萬，取到 4 位、不補零 */
function ppY_(n){ return Math.round(ppN_(n)).toLocaleString('en-US'); }                         /* 元，千分位 */
function ppShell_(title, body, links){
  return '<div class="ppbar noprint"><button class="back" type="button" data-ppback="1">' + esc(navBackTxt_('paper', 'me')) + '</button>'
       + '<button class="btn" type="button" data-ppprint="1">列印／存 PDF</button>' + (links || '') + '</div>'
       + '<div class="paper" id="ppPaper">' + body + '</div>';
}
/* ══ 【長單_20261117_1225_118 第 5／6 點】單據頁的外連三顆：鈕上要寫明，不要讓人按進死路 ═══════
 * 總經理 2026-11-17 12:21–12:23 用他的 Chrome（M01、正式 @497）實按：
 *   ・「四張正式單據（PDF）」→ 開新分頁、落在 Google「選擇帳戶」頁、顯示「已登出」
 *   ・「四張正式單據（Excel）」→ 開新分頁到 docs.google.com/spreadsheets/…，停在
 *     「正在 Google 試算表中開啟此檔案」轉圈 20 秒以上沒出來
 * 真因（坐實，不是推測）：這兩顆的網址是 laike 班車寫進《請款主檔》「請款單PDF」「請款單檔」欄的
 *   **Drive／Google 試算表網址**，開它的人必須是**有該檔權限的 Google 帳號**，
 *   跟「有沒有登入站3」是兩件事 ⇒ 業務的手機、Jeffrey 這個 Google 登出的 Chrome 一律開不了。
 * 站3 這一端換不掉這個事實：appsscript.json 的 oauthScopes 沒有 drive（加了要部署者本人重新授權），
 *   所以站3 拿不到那兩個檔的內容、做不出「不靠 Google 登入也看得到」的那條路。
 *   → 這一條列在本單回報的「需 Jeffrey／接續」段，不在這一趟硬幹。
 * 這一趟能做、也是單裡第 5 點明文要的：**鈕上寫明**要什麼才開得了，並把不需要 Google 帳號的那條路講出來
 *   （本頁上面那顆「列印／存 PDF」就是，它畫的是站3 自己組的紙，不經 Drive）。
 *   寫明之後，按鈕不再是陷阱：開不了的人一眼知道為什麼、知道改按哪一顆。 */
function ppLink_(url, txt, needG){
  if (!(url && /^https?:/.test(url))) return '';
  var tip = needG ? '要用有這個檔權限的 Google 帳號才開得了（跟站3 的登入不是同一件事）' : '';
  return '<a class="btn sec" target="_blank" rel="noopener" href="' + esc(url) + '"'
       + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + esc(txt) + '</a>';
}
/** 外連那幾顆底下的說明（不需要 Google 帳號的那條路要講出來）。 */
function ppGNote_(has){
  if (!has) return '';
  return '<div class="mini" style="flex-basis:100%;margin-top:4px">'
       + '上面帶「需 Google 帳號」的連結是 Drive 上的檔，要用有權限的 Google 帳號登入才開得了（和站3 的登入無關）。'
       + '不想登 Google：按左邊的「列印／存 PDF」，那一份是站3 自己畫的紙，手機、沒登 Google 的電腦都印得出來。</div>';
}
/* ==== 交接160 拆款表印前比對（獨立重算）BEGIN ==== */
/* 【交接160 2026-11-01】每張拆款表印出前，用「本植原版 Excel 邏輯」另算一份，跟印出來的表身逐格比；不一致就擋住不印。
 * 【交接168 2026-11-01 Jeffrey 09:33 四項裁示「照本植」】口徑改照本植原檔 197 頁的多數寫法（各戶頁 164 頁＝83%）：
 *   ①頭款三欄：訂金＝20（紅單首付＋補足訂金）、簽約金＝總價−FLOOR(總價×成數)−訂金（整個頭期）、期款＝FLOOR(總價×成數)−紙上貸款
 *     （核貸不足差額＋貸款取整尾數；沒有差額就印 0，照原版各戶頁 H9／H13＝0；例 0618 B3-10F、A3-11）
 *   ②成數 85%／90%：頭期跟著成數走（原版 A2-3-85成：1,770×85%＝FLOOR 1,504、簽約金 246＝266−20、期款 0）
 *   ③無貸款（紙上貸款 0）：照原版 A3-2 版型：表頭「訂金｜簽約金 20%｜用印 40%｜完稅 40%」、沒有貸款欄；
 *     簽約金＝ROUND(總價×20%)−訂金、用印＝ROUND(總價×40%)、完稅＝其餘；土地列 用印＝ROUND(土地÷2)、完稅＝土地−用印；其餘在房屋列
 *   ④頭款放哪一列：訂金、簽約金放房屋列（超過房屋列可放的部分才放土地列，原版 B6-5 土地列簽約金 312）；
 *     期款放土地列，超過土地款的部分放房屋列（原版把多的頭款放房屋列：A2-7、B1-11 等）⇒ 土地／房屋貸款不會變負數
 *   土地款列：房地價＝土地款、車位 0、訂金斜線、簽約金（溢出才有數，否則斜線）、期款印數字（0 也印）、貸款＝土地款−土地列頭款
 *   房屋款列：房地價＝房屋款（含裝潢）、車位、訂金、簽約金、期款（溢出才有數，否則斜線）、貸款＝紙上貸款−土地貸款
 *   合計列：每欄＝兩列相加；合計總價＝成交總價
 *   【交接165，不變】紙上全是萬整數；貸款＝FLOOR(MIN(主檔貸款, 核貸上限))；擋：小數、貸款超核貸、頭期款＋貸款≠總價
 * 獨立：本段只讀《拆款主檔》該列原始值（n）、拆款設定的預設成數（opt.成數預設）與印出來的 HTML；不呼叫、不引用站3／laike 任何拆款計算或印表函式
 *   （drawSplitPaper_、s3npHtml_、ppN_、s3npN_、splitFormCheck_…），也不讀它們算出的中間值。站3 前端與 laike 兩邊放同一段文字。
 * 用法：spGuard_(n, html, opt) → { ok, 格數, 錯: [白話], 預期, 印出 }。opt.成數預設＝拆款設定「貸款成數」（主檔「貸款成數」空白時用）。 */
function spgNum_(v) {
  if (v === null || v === undefined) return NaN;
  var s = String(v).replace(/[,\s$萬]/g, '');
  if (s === '') return NaN;
  var x = Number(s);
  return isFinite(x) ? x : NaN;
}
function spgR4_(x) { return Math.round(x * 10000) / 10000; }
/* 【交接164】原版紙面＝數字格式 #,##0：每格四捨五入到整數（.5 遠離 0）。原版 B1-12 房屋款存 663.12、紙上印 663。 */
function spgX0_(x) { var v = spgR4_(x), k = Math.floor(Math.abs(v) + 0.5); return v < 0 ? -k : k; }
function spgTxt_(x) { return typeof x === 'number' ? String(spgR4_(x)) : String(x); }
/* 【交接165】往下取整到萬（先取 4 位消浮點尾數）。 */
function spgFW_(x) { return Math.floor(spgR4_(x) + 1e-9); }
/* 【交接168】表頭字比對用：去空白、全形空白 */
function spgHd_(s) { return String(s).replace(/<[^>]+>/g, '').replace(/[\s　]/g, ''); }
/** 原版邏輯重算：只用拆款主檔輸入值。回 {土, 房, 合: 7 格（斜線＝'／'）, 欄名: 7 個, 無貸款, 前提錯: []}
 *  有貸款：7 格＝[房地價, 車位, 訂金, 簽約金, 期款, 貸款, 總價]；無貸款：[房地價, 車位, 訂金, 簽約金 20%, 用印 40%, 完稅 40%, 總價]
 *  回的是「紙上應印的萬整數」：總價／車位／土地／訂金照原版 #,##0 取整；貸款＝FLOOR(主檔貸款)，有核貸上限再 ≤ FLOOR(核貸上限)。 */
function spgExpect_(n, opt) {
  opt = opt || {};
  var g = function (k) { var x = spgNum_(n[k]); return isNaN(x) ? 0 : x; };
  var tot = g('總價(計算)'), park = g('車位小計'), deco = g('裝潢價'), land = g('土地款(計算)');
  var hasBase = n['土房拆分基數'] !== '' && n['土房拆分基數'] !== null && n['土房拆分基數'] !== undefined;
  var base = hasBase ? g('土房拆分基數') : spgR4_(tot - park - deco);   /* 房地＝總價−車位−裝潢 */
  var dep = g('紅單首付'), sgn = g('補足訂金'), loanM = g('貸款'), cap = g('核貸上限');
  var rate = spgNum_(n['貸款成數']); if (!(rate > 0)) rate = spgNum_(opt.成數預設);
  var T = spgX0_(tot), P = spgX0_(park), L = spgX0_(land), D = spgX0_(dep + sgn);   /* 【交接168】訂金欄＝訂金合計（紅單＋補足，原版 193/197 頁＝20） */
  var loan = spgFW_(loanM);
  if (cap > 0 && loan > spgFW_(cap)) loan = spgFW_(cap);
  var H = T - P - L, S = '／', pre = [], W;
  if (!(tot > 0)) pre.push('拆款主檔總價是 0／空白');
  if (Math.abs(base + park + deco - tot) > 0.005) pre.push('房地 ' + spgTxt_(base) + '＋車位 ' + spgTxt_(park) + '＋裝潢 ' + spgTxt_(deco) + ' ≠ 總價 ' + spgTxt_(tot));
  var lr = spgNum_(n['土地比例']);
  if (lr > 0 && Math.abs(land - Math.round(spgR4_(base * lr))) > 0.005) pre.push('土地款 ' + spgTxt_(land) + ' ≠ ROUND(房地 ' + spgTxt_(base) + '×' + spgTxt_(lr) + ')＝' + Math.round(spgR4_(base * lr)) + '（原版公式）');
  if (!(loan > 0)) {
    /* ③無貸款：原版 A3-2（1,139 萬：訂金 20、簽約 20% 208、用印 40% 230／226、完稅 40% 230／225、沒有貸款欄） */
    var sg0 = spgX0_(tot * 0.2) - D, seal = spgX0_(tot * 0.4), tax = T - D - sg0 - seal, sealL = spgX0_(L / 2), taxL = L - sealL;
    if (sg0 < 0) pre.push('無貸款：簽約金 20% 算出負數 ' + sg0 + '（訂金 ' + D + ' 大於總價兩成）');
    if (tax < 0 || seal - sealL < 0 || tax - taxL < 0) pre.push('無貸款：用印／完稅分列算出負數（用印 ' + seal + '、完稅 ' + tax + '）');
    W = { 土: [L, 0, S, S, sealL, taxL, L], 房: [H, P, D, sg0, seal - sealL, tax - taxL, H + P], 合: [L + H, P, D, sg0, seal, tax, T],
          欄名: ['房地價', '車位', '訂金', '簽約金20%', '用印40%', '完稅40%', '總價'], 無貸款: true };
  } else {
    if (!(rate > 0 && rate <= 1)) pre.push('讀不到貸款成數（拆款主檔「貸款成數」與拆款設定都空白），簽約金算不出來');
    var CL = rate > 0 ? spgFW_(tot * rate) : loan, top = Math.max(CL, loan);   /* 成數貸款；手動貸款高於成數貸款時頭期以實貸為準 */
    var sg = T - D - top, term = top - loan;
    var sgH = Math.min(sg, H + P - D), sgL = sg - sgH;            /* ④簽約金先放房屋列，放不下的才放土地列 */
    var tmL = Math.min(term, L - sgL), tmH = term - tmL;          /* ④期款先放土地列，超過土地款的放房屋列 */
    var landLoan = L - sgL - tmL, houseLoan = loan - landLoan;
    if (sg < 0) pre.push('簽約金算出負數 ' + sg + '（訂金 ' + D + '＋貸款 ' + loan + ' 大於總價 ' + T + '）');
    if (landLoan < 0 || houseLoan < 0) pre.push('土地貸款 ' + landLoan + '／房屋貸款 ' + houseLoan + ' 有負數（頭款大於土地＋房屋）');
    W = { 土: [L, 0, S, sgL > 0 ? sgL : S, tmL, landLoan, L], 房: [H, P, D, sgH, tmH > 0 ? tmH : S, houseLoan, H + P], 合: [L + H, P, D, sg, term, loan, T],
          欄名: ['房地價', '車位', '訂金', '簽約金', '期款', '貸款', '總價'], 無貸款: false, 成數: rate, 成數貸款: CL };
  }
  W.總價 = tot; W.貸款上限 = (cap > 0 ? Math.min(loanM, cap) : loanM); W.核貸 = cap; W.前提錯 = pre;
  return W;
}
/** 從印出的 HTML 讀表身三列×七格、表頭第一列的欄名與表頭房屋價。斜線格＝'／'（斜線上又有字＝'／'＋字）。讀不到回 null。 */
function spgGrid_(html) {
  var m = String(html || '').match(/<table class="ppgrid ppsplit">([\s\S]*?)<\/table>/);
  if (!m) return null;
  var out = {}, parts = m[1].split('<tr>');
  var hd = [], hm, hre = /<th[^>]*>([\s\S]*?)<\/th>/g, first = parts.length > 1 ? parts[1] : '';
  while ((hm = hre.exec(first)) !== null) hd.push(spgHd_(hm[1]));
  out.欄名 = hd;
  for (var i = 0; i < parts.length; i++) {
    var r = parts[i], lab = (r.match(/<td class="lab">([^<]*)/) || [])[1];
    if (!lab) continue;
    var key = lab.indexOf('土地') >= 0 ? '土' : lab.indexOf('房屋') >= 0 ? '房' : lab.indexOf('合') >= 0 ? '合' : '';
    if (!key) continue;
    var re = /<td class="([^"]*)">([\s\S]*?)<\/td>/g, x, cells = [];
    while ((x = re.exec(r)) !== null) {
      var t = x[2].replace(/<[^>]+>/g, '').replace(/,/g, '').trim();
      cells.push(/(^|\s)ppslash(\s|$)/.test(x[1]) ? '／' + t : t);
    }
    out[key] = cells.slice(1);
  }
  var h = String(html).match(/房屋價：<\/td><td[^>]*>\$([^<]*?)\s*萬/);
  out.房屋價 = h ? h[1].replace(/,/g, '').trim() : '';
  return out;
}
/** 主函式：獨立重算 vs 印出逐格比＋表頭欄名＋欄／列合計＋貸款規則。 */
function spGuard_(n, html, opt) {
  opt = opt || {};
  var ROWN = { 土: '土地款', 房: '房屋款', 合: '合計' };
  var res = { ok: false, 格數: 0, 錯: [], 預期: null, 印出: null };
  var W, G;
  try { W = spgExpect_(n || {}, opt); G = spgGrid_(html); } catch (e) { res.錯.push('比對跑不完：' + (e && e.message || e)); return res; }
  res.預期 = W; res.印出 = G;
  if (!G) { res.錯.push('印出來找不到拆款表身（土地款／房屋款／合計三列）'); return res; }
  var COLS = W.欄名;
  for (var p = 0; p < W.前提錯.length; p++) res.錯.push('拆款主檔數字本身不合原版公式：' + W.前提錯[p]);
  /* 【交接168】表頭欄名要對：有貸款＝訂金｜簽約金｜期款｜貸款；無貸款＝訂金｜簽約金 20%｜用印 40%｜完稅 40%（原版 A3-2） */
  var wantHd = ['類別'].concat(COLS);
  if (G.欄名.join('|') !== wantHd.join('|')) res.錯.push('表頭欄名印「' + G.欄名.join('｜') + '」，應為「' + wantHd.join('｜') + '」' + (W.無貸款 ? '（無貸款戶照原版 A3-2 版型，沒有貸款欄）' : ''));
  var keys = ['土', '房', '合'];
  for (var a = 0; a < keys.length; a++) {
    var k = keys[a], got = G[k];
    if (!got || got.length !== 7) { res.錯.push(ROWN[k] + '列讀不到 7 格（印出 ' + (got ? got.length : 0) + ' 格）'); continue; }
    for (var c = 0; c < 7; c++) {
      var w = W[k][c], gv = got[c], nm = ROWN[k] + '「' + COLS[c] + '」';
      res.格數++;
      if (w === '／') {
        if (gv !== '／') res.錯.push(nm + '應畫斜線（原版），卻印 ' + (gv === '' ? '空白' : gv));
        continue;
      }
      if (gv.charAt(0) === '／') { res.錯.push(nm + '印成斜線' + (gv.length > 1 ? '（斜線上又寫 ' + gv.slice(1) + '）' : '') + '，應為 ' + spgTxt_(w)); continue; }
      var gn = spgNum_(gv);
      if (isNaN(gn)) { res.錯.push(nm + '空白，應為 ' + spgTxt_(w)); continue; }
      var wx = spgX0_(w);   /* 【交接164】紙上應印的整數 */
      if (Math.abs(gn - wx) > 0.005) res.錯.push(nm + '印 ' + spgTxt_(gn) + '，應為 ' + spgTxt_(wx) + (wx !== spgR4_(w) ? '（原版值 ' + spgTxt_(w) + '，紙上印整數）' : '') + '（' + (gn > wx ? '多 ' : '少 ') + spgTxt_(Math.abs(spgR4_(gn - wx))) + '）');
    }
  }
  /* 印出來的數字自己要合得起來：欄合計＝兩列相加、列合計、總價。【交接165】紙上全是萬整數 ⇒ 不給取整容差（差 1 萬照擋） */
  var num = function (x) { var v = spgNum_(String(x).replace(/^／/, '')); return isNaN(v) ? 0 : v; };
  if (G.土 && G.房 && G.合 && G.土.length === 7 && G.房.length === 7 && G.合.length === 7) {
    for (var j = 0; j < 7; j++) {
      var s2 = spgR4_(num(G.土[j]) + num(G.房[j]));
      if (Math.abs(s2 - num(G.合[j])) > 0.005) res.錯.push('合計「' + COLS[j] + '」印 ' + spgTxt_(num(G.合[j])) + '，兩列相加是 ' + spgTxt_(s2));
    }
    /* 【交接168】每列：四個頭款／貸款欄（第 3–6 格）相加＝該列總價（期款、簽約金可能溢到另一列） */
    for (var q0 = 0; q0 < 2; q0++) {
      var rk = q0 ? '房' : '土', rs = spgR4_(num(G[rk][2]) + num(G[rk][3]) + num(G[rk][4]) + num(G[rk][5]));
      if (Math.abs(rs - num(G[rk][6])) > 0.005) res.錯.push(ROWN[rk] + '列：' + COLS.slice(2, 6).join('＋') + ' ' + spgTxt_(rs) + ' ≠ 該列總價 ' + spgTxt_(num(G[rk][6])));
    }
    if (Math.abs(num(G.合[6]) - spgX0_(W.總價)) > 0.005) res.錯.push('合計總價印 ' + spgTxt_(num(G.合[6])) + '，應印成交總價 ' + spgX0_(W.總價));
    /* 【交接165】Jeffrey 規則：①全表無小數 ②貸款萬整數且 ≤ 核貸（≤ 拆款主檔貸款）③頭期款＋貸款＝總價（尾數在頭期款） */
    var RK = ['土', '房', '合'];
    for (var q = 0; q < 3; q++) for (var c2 = 0; c2 < 7; c2++) {
      var tx = String(G[RK[q]][c2]).replace(/^／/, '');
      if (/\d\.\d/.test(tx)) res.錯.push(ROWN[RK[q]] + '「' + COLS[c2] + '」印出小數 ' + tx + '（拆款表一律萬整數，不得有小數）');
    }
    var all4 = spgR4_(num(G.合[2]) + num(G.合[3]) + num(G.合[4]) + num(G.合[5]));
    if (!W.無貸款) {
      var pl = num(G.合[5]);
      if (Math.abs(pl - Math.round(pl)) > 0.00005) res.錯.push('貸款印 ' + spgTxt_(pl) + '，不是萬整數（貸款要往下取整到萬）');
      if (pl > W.貸款上限 + 0.00005) res.錯.push('貸款印 ' + spgTxt_(pl) + '，超過' + (W.核貸 > 0 && W.核貸 <= W.貸款上限 + 0.00005 ? '核貸金額 ' + spgTxt_(W.核貸) : '拆款主檔貸款 ' + spgTxt_(W.貸款上限)) + '（多 ' + spgTxt_(spgR4_(pl - W.貸款上限)) + '；貸款只能少不能超過，尾數要放頭期款）');
      if (Math.abs(all4 - num(G.合[6])) > 0.005) res.錯.push('頭期款（訂金 ' + spgTxt_(num(G.合[2])) + '＋簽約金 ' + spgTxt_(num(G.合[3])) + '＋期款 ' + spgTxt_(num(G.合[4])) + '）＋貸款 ' + spgTxt_(pl) + '＝' + spgTxt_(all4) + ' ≠ 總價 ' + spgTxt_(num(G.合[6])) + '（差 ' + spgTxt_(spgR4_(all4 - num(G.合[6]))) + '：取整尾數沒進頭期款）');
      if (String(G.土[4]) === '' || String(G.土[4]).charAt(0) === '／' || String(G.合[4]) === '') res.錯.push('期款欄空白或斜線（期款欄一律印數字，沒有差額印 0，照原版各戶頁）');
    } else if (Math.abs(all4 - num(G.合[6])) > 0.005) res.錯.push('無貸款：訂金＋簽約金＋用印＋完稅 ' + spgTxt_(all4) + ' ≠ 總價 ' + spgTxt_(num(G.合[6])));
  }
  if (G.房屋價 !== '' && Math.abs(spgNum_(G.房屋價) - spgX0_(W.總價)) > 0.005) res.錯.push('表頭房屋價印 ' + G.房屋價 + '，應印成交總價 ' + spgX0_(W.總價));
  res.ok = res.錯.length === 0;
  return res;
}
/* ==== 交接160 拆款表印前比對（獨立重算）END ==== */
/* 【交接160】站3 拆款單據頁套印前比對：伺服器 api_splitDoc 回 guard（指令碼屬性 SPLIT_PRINT_GUARD，預設開；設 0＝關、回滾用）。
   比對不過 ⇒ 紙上方紅框寫哪一格差多少、「列印／存 PDF」鎖住、瀏覽器選單列印也只印出「不得列印」一行（樣式只掛 #ppPaper.ppblock／#ppBlockMsg）。
   比對本身跑不完也當不過（寧可擋）。 */
function spgApply_(d, html){
  var PAPER = '<div class="paper" id="ppPaper">';
  if (d && d.guard === false) return html.replace(PAPER, '<div class="msg warn noprint">印前比對已關閉（指令碼屬性 SPLIT_PRINT_GUARD＝0）：本張沒有和原版邏輯逐格比對</div>' + PAPER);
  var g;
  try { g = spGuard_((d && d.n) || {}, html, { 成數預設: d && d.set ? d.set['貸款成數'] : '' }); } catch (eG) { g = { ok: false, 錯: ['比對跑不完：' + (eG && eG.message || eG)] }; }
  if (g.ok) return html.replace(PAPER, '<div class="msg ok noprint">印前比對 ✓ 與原版 Excel 邏輯獨立重算逐格一致（' + g.格數 + ' 格）</div>' + PAPER);
  var ban = '<div class="msg err noprint" id="ppBlockBan"><b>印前比對不一致，這張拆款表不能印</b>（請回報系統修正；不要手改紙本）<br>' + g.錯.map(esc).join('<br>') + '</div>'
          + '<style>#ppBlockMsg{display:none}@media print{#ppPaper.ppblock{display:none}#ppBlockMsg{display:block}}</style><div id="ppBlockMsg">印前比對不一致，本張拆款表不得列印。</div>';
  return html.replace('data-ppprint="1">列印／存 PDF</button>', 'data-ppprint="1" disabled title="印前比對不一致">列印鎖住（比對不一致）</button>')
             .replace(PAPER, ban + '<div class="paper ppblock" id="ppPaper">');
}
/* ══ 【長單_20261122_1635_223】拆款單「重出一份」：按了先問，確認後伺服器在《拆款歸檔》加一列請求（api_splitReissue），
 *   laike 每 5 分鐘那一輪順帶出檔。狀態字讀伺服器回的《拆款歸檔》現況；按了之後每 60 秒自己看一次（api_splitReissueStatus），最多看 10 分鐘。
 *   結果用 217 那種留得住的框（data-mgrafter="keep"＋「知道了」），不會 8 秒消失。只動 #ppBox 裡自己加的元素。 */
var PP_RE_ = { timer: null, n: 0, doc: '' };
function ppReTxt_(s){
  if (!s) return '';
  if (s.待出 && s.卡住) return '上一份還沒出來（超過 30 分鐘，可能卡住）：可以再按一次「重出一份」。目前第 ' + s.份數 + ' 份。';
  if (s.待出) return (s.重出請求 ? '重出中' : '第一份出單中') + (s.窗內 ? '，17:30 後出' : '，約 5 分鐘內好') + (s.份數 ? '（目前第 ' + s.份數 + ' 份）' : '');
  if (s.份數) return '第 ' + s.份數 + ' 份（' + String(s.出檔時刻 || '').slice(5, 16) + ' 出）';
  return '';
}
function ppReBox_(txt, cls){
  var host = $('ppBox'); if (!host) return;
  Array.prototype.forEach.call(host.querySelectorAll('[data-mgrafter]'), function(o){ try { o.remove(); } catch(e){} });
  var box = document.createElement('div'); box.className = 'msg ' + (cls || 'ok') + ' noprint'; box.setAttribute('data-mgrafter', 'keep'); box.id = 'ppReBox';
  var tx = document.createElement('div'); tx.textContent = txt; box.appendChild(tx);
  okBtn_(box);
  var bar = host.querySelector('.ppbar'); if (bar && bar.parentNode) bar.parentNode.insertBefore(box, bar.nextSibling); else host.insertBefore(box, host.firstChild);
}
function ppReStop_(){ if (PP_RE_.timer){ try { clearInterval(PP_RE_.timer); } catch(e){} } PP_RE_.timer = null; PP_RE_.n = 0; PP_RE_.doc = ''; }
function ppReShow_(s, done){
  var st = $('ppReSt'); if (st) st.textContent = ppReTxt_(s);
  if (!done || !s || !s.url) return;
  /* 好了：連結換成新的那一份（沒有連結就補一個），結果框寫第幾份 */
  var bar = $('ppBox') && $('ppBox').querySelector('.ppbar'), a = bar ? bar.querySelector('a.btn.sec[href*="//"]') : null;
  if (a){ a.href = s.url; a.textContent = '正式印本 PDF・需 Google 帳號'; }
  else if (bar && $('ppReBtn')){ var na = document.createElement('a'); na.className = 'btn sec'; na.target = '_blank'; na.rel = 'noopener'; na.href = s.url; na.textContent = '正式印本 PDF・需 Google 帳號'; bar.insertBefore(na, $('ppReBtn')); }
  ppReBox_('新的拆款單好了：第 ' + s.份數 + ' 份（' + String(s.出檔時刻 || '').slice(5, 16) + ' 出）。按上面的「正式印本 PDF」開新的那一份；舊的那份還留著。', 'ok');
}
function ppRePoll_(docNo){
  ppReStop_(); PP_RE_.doc = docNo;
  PP_RE_.timer = setInterval(function(){
    if (PP_RE_.doc !== docNo || !$('ppReSt')){ ppReStop_(); return; }
    PP_RE_.n++;
    var last = PP_RE_.n >= 10;
    sCall_('api_splitReissueStatus', [TOKEN, docNo], function(r){
      if (PP_RE_.doc !== docNo) return;
      var s = r && r.state;
      if (s && !s.待出){ ppReStop_(); ppReShow_(s, true); return; }
      ppReShow_(s, false);
      if (last){ ppReStop_(); ppReBox_(s && s.窗內 ? '現在是日報時段（15:55–17:30），新的拆款單 17:30 後才會出。之後回這一頁就看得到新連結。' : '看了 10 分鐘新的拆款單還沒出來。不用重按；晚點回這一頁看，連結旁會寫第幾份。', 'warn'); }
    }, function(){ if (last) ppReStop_(); });
  }, 60000);
}
function ppReissue_(docNo, unit, buyer){
  var btn = $('ppReBtn'); if (!docNo || (btn && btn.disabled)) return;
  var n = new Date(), w = n.getHours() * 60 + n.getMinutes();   /* 【250】15:55–17:30 日報時段 */
  gyConfirm_('會用現在的資料再出一份新的拆款單，舊的那份留著。' + (w >= 955 && w < 1050 ? '現在是日報時段，17:30 後出。' : '約 5 分鐘內好。'),
    function(ok){ if (!ok) return;
      if (btn){ btn.disabled = true; btn.textContent = '處理中…'; }
      sCall_('api_splitReissue', [TOKEN, docNo, { ack: '重出', unit: unit }], function(r){
        if (btn){ btn.disabled = false; btn.textContent = '重出一份'; }
        var s = (r && r.state) || null;
        if (r && r.added === false){ ppReBox_('上一份還在出，這次沒有再加。' + (s && s.窗內 ? '現在是日報時段，17:30 後出。' : '約 5 分鐘內好。'), 'warn'); }
        else ppReBox_(s && s.窗內 ? '已送出重出。現在是日報時段（15:55–17:30），17:30 後出。舊的那份留著。' : '已送出重出，約 5 分鐘內好。這一頁每分鐘會自己看一次，好了會換成新連結。舊的那份留著。', 'ok');
        ppReShow_(s, false); ppRePoll_(docNo);
      }, function(m){ if (btn){ btn.disabled = false; btn.textContent = '重出一份'; } ppReBox_('重出沒有送出：' + m, 'err'); });
    }, { t: '重出一份　' + (unit || ''), ok: '確定重出' });
}
function openSplitDoc_(docNo, unit, buyer){
  ppReStop_();
  view('paper'); $('ppBox').innerHTML = '<button class="back" type="button" data-ppback="1">' + esc(navBackTxt_('paper', 'me')) + '</button><div class="mini">載入拆款單據 ' + esc(unit || docNo || '') + '…</div>';
  sCall_('api_splitDoc', [TOKEN, docNo || '', unit || '', buyer || ''], function(d){ $('ppBox').innerHTML = spgApply_(d, drawSplitPaper_(d)); try { spMobLabel_(); } catch (eM) {} window.scrollTo(0, 0); try { if (d && d.reissue && d.reissue.待出 && d.docNo) ppRePoll_(d.docNo); } catch (eR223) {} },   /* 【交接202】手機版真欄名 */   /* 【交接160】印前比對 */
    function(m){ $('ppBox').innerHTML = ppShell_('', '<div class="msg err">' + esc('拆款單據載入失敗：' + m) + '</div>'); });
}
function openClaimDoc_(docNo){
  view('paper'); $('ppBox').innerHTML = '<button class="back" type="button" data-ppback="1">' + esc(navBackTxt_('paper', 'me')) + '</button><div class="mini">載入請款單據 ' + esc(docNo) + '…</div>';
  sCall_('api_claimDoc', [TOKEN, docNo], function(d){ $('ppBox').innerHTML = drawClaimPaper_(d); window.scrollTo(0, 0); },
    function(m){ $('ppBox').innerHTML = ppShell_('', '<div class="msg err">' + esc('請款單據載入失敗：' + m) + '</div>'); });
}
/* 分期拆款表：格子同拆款本《拆款表》A1:L25。數字取《拆款主檔》該列公式值（土地 V、房屋 W、車位 X、紅單 AB、補足 AC、簽約 AD、貸款 AA）。
   【令#1002_0809】照填單改：
   ①成交總價＝房地＋車位＋裝潢（1,400＝1,180＋200＋20）；房地價只算土地＋房屋（不含裝潢），裝潢自己一欄、只算一次。
     拆款主檔 W 房屋款是「含裝潢」（拆款設定：裝潢全數歸入房屋款），這裡拆回 房屋（房地部分）＝土房拆分基數 T−土地 V，裝潢另列。
   ②土地／房屋比例的標與金額同一套：土地＝房地×土地比例、房屋＝房地−土地，標的 % 就是對房地 T 的比例。
   ③訂金欄只放紅單首付，補足訂金獨立一欄，簽約金＝簽約款（不再把補足併進簽約金）。期款欄＝四段小計（期款＋用印＋完稅＋貸差），明細在表底。
   ④代收款印填單（預約單主檔「代收款應收」），不印拆款設定預設 22；日期／對保／貸款銀行／經辦／覆核沒資料一律標「未記」；有車位沒勾分類標「未填」。
   ⑤總燈號＝拆款主檔燈號＋對填單三條（底價／代收款／頭期，伺服器 splitFormCheck_），任一不過不印全過。 */
function drawSplitPaper_(d){
  var f = d.f || {}, n = d.n || {}, S = d.set || {}, F = d.form || {}, C = d.chk || null;
  var r4 = function(x){ return Math.round(x * 10000) / 10000; };
  var tot = ppN_(n['總價(計算)']), park = ppN_(n['車位小計']), deco = ppN_(n['裝潢價']), land = ppN_(n['土地款(計算)']);
  var base = (n['土房拆分基數'] !== '' && n['土房拆分基數'] != null) ? ppN_(n['土房拆分基數']) : r4(tot - park - deco);   /* 房地＝總價−車位−裝潢 */
  var red = ppN_(n['紅單首付']), top = ppN_(n['補足訂金']), sign = ppN_(n['簽約款']), loan = ppN_(n['貸款']);
  var term = ppN_(n['期款(萬)']), seal = ppN_(n['用印款(萬)']), tax = ppN_(n['完稅款(萬)']), gap = ppN_(n['貸差(萬)']);
  var four = r4(term + seal + tax);   /* 【1012 16:13 Jeffrey：照本植實戶】期款／用印／完稅／核貸不足差額一律放房屋款列的「期款」欄（本植 148 張：有值的 21 張中 18 張在房屋列；B1-11、B6-11 核貸不足同）；土地貸款＝整筆土地款 */
  var lr = f['土地比例'] !== '' && f['土地比例'] != null ? ppN_(n['土地比例']) : ppN_(S['土地比例']);
  var hr = ppN_(n['房屋比例(計算)']);   /* 【令#1005_1930補】比例不准寫死：房屋比例取拆款主檔 U（＝拆款表 A13，經拆款設定 B4），不拿 1−土地 也不預設 0.46／0.54 */
  var noRatio = f['土地款(計算)'] === '' || f['房屋款(計算)'] === '' || f['房屋比例(計算)'] === '' || f['土地比例'] === '' && (S['土地比例'] === '' || S['土地比例'] == null);   /* 比例空白＝土地、房屋不拆、不代填 */
  /* 【令#1005_1930 拆款表套本植公式】本植甲版（冠億本植拆款表0627.xls 範例頁）：土地 B9＝ROUND((房屋價−車位)×0.46,0) 整數；
     房屋 B11＝(房屋價−車位)×0.54 小數留在房屋（不是殘差）；車位在房屋列；土地貸款＝土地−期款；房屋貸款＝房屋＋車位−訂金−簽約金（倒扣）；
     合計＝兩列相加（跟成交總價差 ≤0.5＝土地取整差，本植 A2-14 也是 1409.9 印 1,410）。裝潢照本案慣例歸房屋列。 */
  var house = noRatio ? 0 : r4(base - land);   /* 【令#1005_2220 拆款整數】房屋＝房地−土地（本植 A3-12 殘差式），不留小數 */
  /* 【1013 07:42 Jeffrey「期款斜線不是都放在房屋款那格？」】照本植《空白範本》公式：土地貸款 J9＝土地−期款（期款格在土地列開著），房屋列期款格畫斜線、房屋貸款 J11＝房屋＋車位−訂金−簽約金。B1-12 實戶同。昨天改到房屋列是看錯 18 張手打在斜線上的。 */
  /* 【交接159 11/1 Jeffrey「期款欄每張都要有數字」照 0627.xls B1-12（訂金20／簽約100／期款92）】三段頭期對原版三欄：
     訂金＝紅單首付、簽約金＝補足訂金、期款＝簽約款＋期款／用印／完稅／貸差（＝總價−訂金−簽約金−貸款）；期款放土地款列、土地款列期款格一律印數字（0 也印）。
     土地貸款＝土地−期款；房屋貸款＝房屋＋車位＋裝潢−訂金−簽約金。舊版把補足＋簽約款全塞簽約金 ⇒ 期款永遠 0、土地列畫斜線。 */
  var rowH = r4(house + park + deco), sumOk = Math.abs(r4(land + house + park + deco) - tot) <= 0.5;
  /* 【交接165 11/1 Jeffrey 01:30「貸款只能少不能超過貸款金額，多出來的一萬都一定是放在頭期款」】紙面一律萬整數、先取整再倒推：
     貸款＝往下取整到萬（≤拆款主檔貸款、≤核貸上限）。以前各格各自四捨五入：核貸 1,100.5 印 1,101（超核貸）、頭期＋貸款 1,511≠總價。 */
  var X0 = function(x){ var v = r4(x), k = Math.floor(Math.abs(v) + 0.5); return v < 0 ? -k : k; }, FW = function(x){ return Math.floor(r4(x) + 1e-9); };
  var self0 = '', capW = ppN_(n['核貸上限']), pLoan = FW(loan);
  if (capW > 0 && pLoan > FW(capW)) { self0 = '拆款主檔貸款 ' + ppW_(loan) + ' 超過核貸上限 ' + ppW_(capW) + '，紙上照核貸取整印 ' + FW(capW); pLoan = FW(capW); }
  /* 【交接168 11/1 09:33 Jeffrey 四項裁示「照本植」＝本植原檔 197 頁多數寫法（各戶頁 164 頁）】
     ①訂金欄＝訂金合計（紅單＋補足＝20，原版 193/197 頁訂金 20）；簽約金＝總價−FLOOR(總價×成數)−訂金（整個頭期）；期款＝FLOOR(總價×成數)−紙上貸款（核貸不足＋取整尾數，沒有就印 0）
     ②成數取拆款主檔「貸款成數」，空白用拆款設定：85%／90% 頭期跟著成數走（原版 A2-3-85成 1,770：貸 1,504、簽約金 246、期款 0）
     ③紙上貸款 0 ⇒ 原版 A3-2 無貸款版型：簽約金 20%＝ROUND(總×20%)−訂金、用印 40%＝ROUND(總×40%)、完稅 40%＝其餘；土地列用印＝ROUND(土地÷2)、完稅＝土地−用印
     ④簽約金放房屋列（放不下的才放土地列，原版 B6-5）；期款放土地列，超過土地款的放房屋列（原版把多的頭款放房屋列）⇒ 土地／房屋貸款不會負 */
  var rate = ppN_(n['貸款成數']) || ppN_(S['貸款成數']);
  var pT = X0(tot), pP = X0(park), pL = X0(land), pDep = X0(red + top), pHouse = pT - pP - pL, noLoan = !(pLoan > 0);
  var pCL = rate > 0 ? FW(tot * rate) : pLoan, pTop = Math.max(pCL, pLoan), pSg, pMid = 0, sgH = 0, sgL = 0, tmL = 0, tmH = 0, pJ10 = 0, pJ12 = 0, pSeal = 0, pTax = 0, sealL = 0, taxL = 0;
  if (noLoan) { pSg = X0(tot * 0.2) - pDep; pSeal = X0(tot * 0.4); pTax = pT - pDep - pSg - pSeal; sealL = X0(pL / 2); taxL = pL - sealL; }
  else { pSg = pT - pDep - pTop; pMid = pTop - pLoan; sgH = Math.min(pSg, pHouse + pP - pDep); sgL = pSg - sgH; tmL = Math.min(pMid, pL - sgL); tmH = pMid - tmL; pJ10 = pL - sgL - tmL; pJ12 = pLoan - pJ10; }
  var pct = function(x){ return Math.round(x * 1000) / 10 + '%'; };
  var LR = noRatio ? '<span class="ppmiss">比例未填</span>' : pct(lr), HR = noRatio ? '<span class="ppmiss">比例未填</span>' : pct(hr);
  var MISS = '<span class="ppmiss">未記</span>';
  var cell = function(v, cls){ return '<td class="' + (cls || 'num') + '">' + v + '</td>'; };
  /* 【令#1005_1930 取代 1914 殘差式】土地＝ROUND(房地×46%,0) 整數、房屋＝房地×54% 留小數（本植甲版）。
     表內自核：土地＝房地×比例、房屋列各款相加＝房屋＋車位＋裝潢、合計＝成交總價。對不上就把那格標紅並寫進燈號 */
  var self = [];
  if (noRatio) self.push('土地／房屋比例未填（拆款本《拆款表》A11 土地比例、A13 房屋比例），土地、房屋不拆');
  else if (Math.abs(land - Math.round(r4(base * lr))) > 0.005) self.push('土地款 ' + ppW_(land) + ' ≠ 房地 ' + ppW_(base) + '×' + pct(lr));
  if (!noRatio && n['房屋款(計算)'] !== '' && n['房屋款(計算)'] != null && Math.abs(r4(house + deco) - ppN_(n['房屋款(計算)'])) > 0.005) self.push('房屋款 ' + ppW_(house) + '＋裝潢 ' + ppW_(deco) + ' ≠ 拆款主檔房屋款 ' + ppW_(n['房屋款(計算)']) + '（主檔還不是本植公式）');
  if (!noRatio && !sumOk) self.push('土地＋房屋＋車位＋裝潢 ' + ppW_(r4(land + house + park + deco)) + ' 跟成交總價 ' + ppW_(tot) + ' 差超過 0.5');
  if (Math.abs(base + park + deco - tot) > 0.005) self.push('房地＋車位＋裝潢 ' + ppW_(base + park + deco) + ' ≠ 成交總價 ' + ppW_(tot));
  if (self0) self.push(self0);   /* 【交接165】 */
  if (!noLoan && !(rate > 0)) self.push('讀不到貸款成數（拆款主檔與拆款設定都空白），簽約金照實貸倒算');   /* 【交接168】 */
  if (pSg < 0) self.push('簽約金算出負數 ' + pSg + '（訂金＋貸款大於總價）');
  if (!noRatio && !noLoan && (pJ10 < 0 || pJ12 < 0)) self.push('土地貸款 ' + pJ10 + '／房屋貸款 ' + pJ12 + ' 有負數');
  var bad = function(ok){ return ok ? 'num' : 'num ppbad'; };
  var dDep = F.實收日期 || F.訂購日期, dTop = F.補足日期 ? '預定 ' + F.補足日期 : '', dSign = F.簽約日實際 || (F.簽約日預定 ? '預定 ' + F.簽約日預定 : '');
  var lv = F.車位層別 || [];
  /* 【令#1005_2220 格子】紙面照本植《冠億本植拆款表0627.xls》範例頁一格不差：
     表頭 案別／姓名、戶別／房屋價（含車位價）、車位編號／車位價／車位分類；
     表身 類別｜房地價｜車位｜訂金｜簽約金｜期款｜貸款｜總價 八欄（不另開裝潢、補足欄：訂金＝紅單＋補足、裝潢併房屋款並寫在註）；
     比例印在土地款、房屋款下方那格（拆款主檔讀到的比例，空白就空白，不代填）；
     表尾 註（實品屋：房屋價款含裝潢 X 萬元整(含稅)；客戶自裝：含客戶自理裝潢 X 萬，交接269）、匯款帳戶、代收款、繳款日期、對保時間、貸款銀行、經辦人、覆核。
     燈號、頭期明細不屬本植紙面 ⇒ 移到紙外（noprint），列印／存 PDF 不會出現。 */
  var dep = r4(red), signCol = r4(top);   /* 【1012 16:13 Jeffrey「照本植」】訂金欄只放紅單；【交接159】簽約金欄＝補足訂金，簽約款改進期款欄（照 B1-12）——【交接168】已改：訂金欄＝紅單＋補足、簽約金＝整個頭期（見上 pDep／pSg） */
  /* 【令#1005_2220 1007 照本植原件逐格】本植 A1-6.xls／A3-12.xls 實看：戶別寫 A3/12；房屋價／車位價寫「$1,335 萬」；比例印在類別格第二行「46%」（不另開列）；
     土地款的訂金／簽約金／期款、房屋款的期款畫斜線；貸款欄頭「80%」；數字千分位；日期「9月24日」；註只在有裝潢才印（實品屋「本戶為實品屋，房屋價款含裝潢 X 萬元整(含稅)」；客戶自裝「含客戶自理裝潢 X 萬（隨貸款撥付，非本公司收入）」，交接269）；
     代收款「18 萬」；繳款日期＝簽約日（兩張原件都是）；經辦人＝該戶銷員（7 張原件對銷控表銷員）；沒有覆核列；A4 橫式。 */
  var bzU = function (u) { return String(u || '').trim(); };   /* 【Jeffrey 1018 00:59 選 A：照本植拆款表原件】戶別印「A7-2F」（本植 0627 B3-10F／B1-12 棟-樓；原 A1/2 非本植） */
  /* 【交接164 11/1】照本植原版數字格式 #,##0（表身）／"$"#,##0"萬"（表頭）：紙上只印整數，四捨五入（.5 遠離 0）。
     原版 B1-12 房屋款 B11＝(D3−D4)×54% 沒取整、存 663.12，紙上印 663；本系統以前印到 4 位小數，輸入帶小數就印出 663.12。 */
  var bzN = function (x) { var v = Math.round(ppN_(x) * 10000) / 10000, k = Math.floor(Math.abs(v) + 0.5); return (v < 0 && k ? '-' : '') + k.toLocaleString('en-US'); };
  var bzD = function (s) { var m = String(s || '').match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/); return m ? Number(m[2]) + '月' + Number(m[3]) + '日' : ''; };
  var bzP = function (x) { return noRatio ? '' : Math.round(x * 1000) / 10 + '%'; };
  var nw = function (x) { return noRatio ? '' : bzN(x); };
  var slash = '<td class="ppslash"></td>';
  var dl = function (s) { return '<th class="sm">日期：<span class="ppul">' + esc(bzD(s)) + '</span></th>'; };
  var cnNum = function (v) {   /* 本植寫法：壹 百 壹 拾 零 萬元整 */
    var D = '零壹貳參肆伍陸柒捌玖', k = Math.round(ppN_(v)); if (!k) return '　　';
    var o = '', q = Math.floor(k / 1000), h = Math.floor(k / 100) % 10, t = Math.floor(k / 10) % 10, u = k % 10;
    if (q) o += D[q] + ' 仟 '; if (q || h) o += D[h] + ' 百 '; if (q || h || t) o += D[t] + ' 拾 '; return o + D[u];
  };
  var pkRow = function (k, i) {
    var no = f['車位編號' + k] || '', pr = f['車位' + k + '價'] || '';
    if (i > 0 && !no && !pr) return '';
    var fl = String(lv[i] || '').replace(/F$/i, ''), lab = (fl && no) ? fl + '-' + no : no;
    /* 【令#1005_2220 1007 Jeffrey：車位類別照施工圖】《變一圖說1150212》地下壹～參層平面（第 11–13 張）圖例：法定停車 53 輛＝圖號 63～115、
       自行增設停車 62 輛＝圖號 1～62；圖上每格也寫「法定」／「自行增設」（B3F 1–41 全自設、B2F 42–62 自設 63–83-1 法定、B1F 85–115 全法定）。
       車位編號＝圖號（避 4 寫法 43-1 照圖），取整數部分判。 */
    var pn = parseInt(String(no).replace(/^B\dF?-/i, ''), 10), legal = isNaN(pn) ? null : pn >= 63;
    return '<tr><td>車位' + (i ? k : '') + '編號：</td><td class="fill c">' + esc(lab) + '</td><td>車位' + (i ? k : '') + '價：</td><td class="fill c">' + (pr === '' ? '' : '$' + bzN(n['車位' + k + '價']) + ' 萬') + '</td>'
         + '<td colspan="2" class="mini" style="font-size:inherit">車位' + (i ? k : '') + '分類:' + (legal === false ? '■' : '□') + '自設　' + (legal === true ? '■' : '□') + '法定</td></tr>';   /* 【Jeffrey 1017 23:18】只印「自設／法定」兩字加框，樓層不印（編號已寫） */
  };
  var body = (d.drill ? '<div class="ppdrill">演練・不作真拆款</div>' : '')
    + '<style>@page{size:A4 landscape;margin:12mm}</style>'
    + '<div class="pph bz">分期拆款表</div>'
    + '<table class="pphead"><tr><td>案　　別：</td><td>冠億植淬</td><td>姓　名：</td><td class="c"><span class="ppul">' + esc(f['客戶'] || d.buyer) + '</span></td><td colspan="2"></td></tr>'
    + '<tr><td>戶　　別：</td><td class="fill c">' + esc(bzU(d.unit)) + '</td><td>房屋價：</td><td class="fill c">$' + bzN(tot) + ' 萬</td><td colspan="2">(含車位價)</td></tr>'
    + ['①', '②', '③'].map(pkRow).join('')
    + '<tr><td></td><td></td><td></td><td></td><td colspan="2" class="r mini">單位：萬元</td></tr></table>'
    /* 【交接168】有貸款＝訂金｜簽約金｜期款｜貸款；紙上貸款 0＝原版 A3-2 無貸款版型 訂金｜簽約金 20%｜用印 40%｜完稅 40%（沒有貸款欄） */
    + '<table class="ppgrid ppsplit"><tr><th rowspan="2">類別</th><th rowspan="2">房地價</th><th rowspan="2">車位</th><th>訂　金</th>' + (noLoan ? '<th>簽約金 20%</th><th>用印 40%</th><th>完稅 40%</th>' : '<th>簽約金</th><th>期款</th><th>貸款</th>') + '<th rowspan="2">總價</th></tr>'
    + '<tr>' + dl(dDep) + dl(dSign) + (noLoan ? dl('') + dl('') : dl(pMid ? (F.期款日期 || F.對保日期 || '') : '')   /* 【1012 16:45 Jeffrey】期款日期沒填就印對保日：客戶匯款進來當天簽約、對保、驗屋一起辦 */ + '<th class="sm">' + (pT && !noRatio ? Math.round(pLoan / pT * 100) + '%' : '') + '</th>') + '</tr>'
    /* 【交接165】表身三列一律印紙面整數，頭期款（訂金＋簽約金＋期款）＋貸款＝總價逐字成立 */
    + (noLoan
      ? '<tr><td class="lab">土地款<br>' + bzP(lr) + '</td>' + cell(nw(pL), bad(noRatio || Math.abs(land - Math.round(r4(base * lr))) <= 0.005)) + cell('0') + slash + slash + cell(nw(sealL)) + cell(nw(taxL)) + cell(nw(pL)) + '</tr>'
      + '<tr><td class="lab">房屋款<br>' + bzP(hr) + '</td>' + cell(nw(pHouse)) + cell(bzN(pP)) + cell(bzN(pDep)) + cell(bzN(pSg)) + cell(nw(pSeal - sealL)) + cell(nw(pTax - taxL)) + cell(nw(pHouse + pP), bad(noRatio || sumOk)) + '</tr>'
      + '<tr><td class="lab">合　計</td>' + cell(nw(pL + pHouse)) + cell(bzN(pP)) + cell(bzN(pDep)) + cell(bzN(pSg)) + cell(bzN(pSeal)) + cell(bzN(pTax)) + cell(nw(pT), bad(noRatio || sumOk)) + '</tr></table>'
      : '<tr><td class="lab">土地款<br>' + bzP(lr) + '</td>' + cell(nw(pL), bad(noRatio || Math.abs(land - Math.round(r4(base * lr))) <= 0.005)) + cell('0') + slash + (sgL > 0 ? cell(nw(sgL)) : slash) + cell(bzN(tmL)) + cell(nw(pJ10)) + cell(nw(pL)) + '</tr>'
      + '<tr><td class="lab">房屋款<br>' + bzP(hr) + '</td>' + cell(nw(pHouse)) + cell(bzN(pP)) + cell(bzN(pDep)) + cell(bzN(sgH)) + (tmH > 0 ? cell(nw(tmH)) : slash) + cell(nw(pJ12)) + cell(nw(pHouse + pP), bad(noRatio || sumOk)) + '</tr>'
      + '<tr><td class="lab">合　計</td>' + cell(nw(pL + pHouse)) + cell(bzN(pP)) + cell(bzN(pDep)) + cell(bzN(pSg)) + cell(bzN(pMid)) + cell(nw(pLoan)) + cell(nw(pT), bad(noRatio || sumOk)) + '</tr></table>')
    + (deco ? '<div class="ppnote c">註：' + (/實品屋/.test(F.裝潢類型 || '') ? '本戶為' + esc(F.裝潢類型) + '，房屋價款含裝潢 ' + cnNum(deco) + ' 萬元整(含稅)' : '含客戶自理裝潢 ' + cnNum(deco) + ' 萬（隨貸款撥付，非本公司收入）') + '</div>' : '')   /* 【交接269｜Jeffrey 2026-11-24 t674s2182／t675u】自裝戶改字；X＝同一個 deco（拆款主檔「裝潢價」），不寫死、不另讀 */
    + '<table class="ppfoot"><tr><td>【匯款帳戶】</td><td>代收款：<span class="ppul">' + (F.代收款 === '' || F.代收款 == null ? '' : esc(bzN(F.代收款)) + ' 萬') + '</span></td><td>繳款日期:<span class="ppul">' + esc(bzD(dSign)) + '</span></td></tr>'
    + '<tr><td>　銀行：土地銀行中山分行</td><td></td><td></td></tr><tr><td>　帳號:　04800-1108088</td><td>對保時間:<span class="ppul">' + esc(bzD(F.對保日期)) + '</span></td><td>貸款銀行:<span class="ppul">' + esc(F.貸款銀行 || '') + '</span></td></tr>'   /* 【1010 01:1X】 */
    + '<tr><td>　戶名：冠億建設實業有限公司</td><td></td><td></td></tr><tr><td></td><td></td><td>經辦人：<span class="ppul">' + esc(F.業務 || d.經辦 || '') + '</span></td></tr></table>';
  /* 總燈號：伺服器對填單燈＋表內自核；任一不過就不印全過（紙外、不列印） */
  var lamps = (C && C.lamps) ? C.lamps.slice() : [{ k: '對填單', ok: false, msg: '伺服器沒回對填單結果，核不了' }];
  if (self.length) lamps.push({ k: '表內', ok: false, msg: self.join('；') });
  var pass = lamps.every(function(x){ return x.ok; });
  var after = '<div class="pplamp noprint ' + (pass ? 'ok' : 'ng') + '"><b>總燈號：' + (pass ? '✅ 全過' : '✗ 不過（不得當全過）') + '</b>'
    + lamps.map(function(x){ return '<div>' + (x.ok ? '✓ ' : '✗ ') + esc(x.k) + '：' + esc(x.msg) + '</div>'; }).join('') + '</div>'
    + '<div class="ppnote noprint">頭期三段（拆款主檔）：紅單首付 ' + ppW_(red) + '｜補足訂金 ' + ppW_(top) + '｜簽約款 ' + ppW_(sign) + '｜頭期小計 ' + ppW_(n['頭期小計'])
    + '　四段：期款 ' + ppW_(term) + '｜用印 ' + ppW_(seal) + '｜完稅 ' + ppW_(tax) + '｜貸差 ' + ppW_(gap)
    + '<br>紙面（交接168 照本植各戶頁）：' + (noLoan ? '無貸款版型（原版 A3-2）' : '成數 ' + ppW_(rate) + '、成數貸款 ' + pCL + '、紙上貸款 ' + pLoan + '、期款＝' + pCL + '−' + pLoan + '＝' + pMid)
    + '<br>拆款主檔第 ' + esc(d.row) + ' 列' + (d.docNo ? '　單號 ' + esc(d.docNo) : '') + (F.業務 ? '　業務 ' + esc(F.業務) : '') + '　印於 ' + esc(d.印時) + '</div>';
  var oldPdf = d.pdf && d.pdfTs && d.pdfNewFrom && String(d.pdfTs) < String(d.pdfNewFrom);
  /* 【長單 118 第 6 點】這一顆也是 Drive 連結（laike 班車寫的）⇒ 同樣標明要 Google 帳號，並指出不需登入的那條路 */
  var links = d.pdf ? ppLink_(d.pdf, (oldPdf ? '舊版印本 PDF（' + String(d.pdfTs).slice(5, 16) + '）' : '正式印本 PDF') + '・需 Google 帳號', 1)
                    + (oldPdf ? '<span class="mini">舊版印本：代收款照拆款設定、房地含裝潢、補足併簽約金；以本頁為準</span>' : '')
                    + ppGNote_(1)
                    : '<span class="mini">正式列印版 PDF：系統會在 15 分鐘內存到 03_成品交付區/拆款存檔</span>';
  /* 【長單_20261122_1635_223】拆款單連結旁「重出一份」＋狀態字（#ppReSt）。有單號才有鈕；狀態＝伺服器讀《拆款歸檔》最新一筆 */
  if (d.docNo){
    var reBtn223 = '<button class="btn sec" type="button" id="ppReBtn" data-ppreissue="' + esc(d.docNo) + '" data-unit="' + esc(d.unit || '') + '" data-buyer="' + esc(d.buyer || '') + '">重出一份</button>';
    var cut223 = links.indexOf('</a>');   /* 有正式印本連結：鈕緊接在連結後面（同一行）；還沒有連結：鈕排最前面 */
    links = (cut223 >= 0 ? links.slice(0, cut223 + 4) + reBtn223 + links.slice(cut223 + 4) : reBtn223 + links)
          + '<span class="mini" id="ppReSt" style="flex-basis:100%">' + esc(ppReTxt_(d.reissue)) + '</span>';
  }
  /* 【交接202】重點卡：只螢幕、只手機（≤480px 顯示），不進 #ppPaper、不進列印／PDF。數值＝拆款主檔該列（n），用紙面同一個 bzN 印法（萬整數、千分位）；貸款＝紙面同一個 pLoan（往下取整、≤核貸，交接165）、期款＝紙面合計列期款 pMid（主檔「期款(萬)」是四段之一、常空白），車位標籤＝紙面 pkRow 同規則（層別-編號），不另算 */
  var kv = function (k, v, w, c) { return '<div class="spci' + (w ? ' w' : '') + '"><span class="spck">' + esc(k) + '</span><span class="spcv' + (c ? ' ' + c : '') + '">' + v + '</span></div>'; };
  var wn = function (k) { var x = n[k]; return (x === '' || x == null) ? MISS : bzN(x); };
  var pks = ['①', '②', '③'].map(function (k, i) { var no = f['車位編號' + k] || '', pr = f['車位' + k + '價'], fl = String(lv[i] || '').replace(/F$/i, ''), lb = (fl && no) ? fl + '-' + no : no; return (no || (pr !== '' && pr != null)) ? esc(lb || '未填編號') + '　' + ((pr === '' || pr == null) ? MISS : bzN(n['車位' + k + '價'])) : ''; }).filter(Boolean);
  var card = '<div class="spcard noprint"><div class="spct">重點（拆款主檔第 ' + esc(d.row) + ' 列，單位：萬元）</div><div class="spcg">'
    + kv('戶別', esc(bzU(d.unit))) + kv('客戶', esc(f['客戶'] || d.buyer || ''))
    + kv('總價', wn('總價(計算)')) + kv('土地款', wn('土地款(計算)')) + kv('房屋款', wn('房屋款(計算)'))
    + kv('車位（編號＋價）', pks.length ? pks.join('<br>') : '無') + kv('貸款', noLoan ? '0' : bzN(pLoan)) + kv('頭期小計', wn('頭期小計'))
    + kv('簽約款', wn('簽約款')) + kv('紅單首付', wn('紅單首付')) + kv('補足訂金', wn('補足訂金')) + kv('期款', noLoan ? '無（無貸款版型）' : bzN(pMid))
    + kv('總燈號', pass ? '✅ 全過' : '✗ 不過', true, pass ? 'ok' : 'ng') + '</div></div>';
  return ppShell_('拆款單據', body, links).replace(/(<div class="ppbar noprint">[\s\S]*?<\/div>)/, function (m) { return m + card; }) + after;
}
/* 【交接202】拆款單據頁手機版：每格帶紙面真欄標題（不再「第 N 欄」）。只動 #ppPaper 的 DOM 屬性／class，不改格內文字；桌面與列印不吃這些 class（CSS 只在 screen ≤480px）。 */
function spMobLabel_(){
  var P = $('ppPaper'); if (!P) return; P.classList.add('spmob');
  var T = function (c) { return String(c.textContent || '').replace(/\s+/g, ' ').trim(); };
  var clean = function (s) { return String(s).replace(/[：:]\s*$/, '').replace(/[\s　]+/g, ''); };
  P.querySelectorAll('table').forEach(function (t) {
    t.setAttribute('data-own-label', '');
    var rows = Array.prototype.slice.call(t.rows);
    if (t.classList.contains('ppsplit')) {
      var names = [], occ = [];
      rows.slice(0, 2).forEach(function (r, ri) { var c = 0; Array.prototype.forEach.call(r.cells, function (cell) { while (occ[ri] && occ[ri][c]) c++; names[c] = names[c] || clean(T(cell)); if (cell.rowSpan > 1) { occ[ri + 1] = occ[ri + 1] || []; occ[ri + 1][c] = 1; } c += cell.colSpan; }); });
      if (rows[0]) rows[0].classList.add('sphide');
      if (rows[1]) { var c1 = 0; Array.prototype.forEach.call(rows[1].cells, function (cell) { while (occ[1] && occ[1][c1]) c1++; cell.setAttribute('data-label', (names[c1] || '') + (/^日期/.test(T(cell)) ? '' : '成數')); c1 += cell.colSpan; }); }
      rows.slice(2).forEach(function (r) { var c = 0; Array.prototype.forEach.call(r.cells, function (cell) { if (c === 0) cell.classList.add('sprowh'); else cell.setAttribute('data-label', names[c] || ''); c += cell.colSpan; }); });
      return;
    }
    rows.forEach(function (r) {
      var cs = Array.prototype.slice.call(r.cells), lastVal = null;
      cs.forEach(function (cell, i) {
        var x = T(cell);
        if (!x) { cell.classList.add('sphide'); return; }
        if (t.classList.contains('pphead') && /[：:]$/.test(x) && cs[i + 1] && T(cs[i + 1])) { cs[i + 1].setAttribute('data-label', clean(x)); cell.classList.add('sphide'); return; }
   /* 標題有、值空白：照紙面留空 */
        if (/^\(.*\)$/.test(x) && lastVal && lastVal.hasAttribute('data-label')) { lastVal.setAttribute('data-label', lastVal.getAttribute('data-label') + x); cell.classList.add('sphide'); return; }
        lastVal = cell;
      });
    });
  });
}
/* 請款核驗單：框同薪獎模組「核驗單_人名」（■冠億建設實業…四統編、核驗內容、應付／扣減／實付、附件、簽核六格）。
   核驗金額＝《請款》請款金額（萬→元）；獎金明細取《銷售獎金》同戶列（經理／銷售／溢價／小計／稅／實發）。正式制式四張由班車出檔。 */
function drawClaimPaper_(d){
  /* 【令#1005_2220 請款】請款＝每人獎金（經理／業務／溢價／特獎，扣 10% 執行業務所得稅），照本植《本植-113.6月薪獎.xls》每人一張；
     房子的錢（訂購總價）不是請款。正式單據＝laike 班車出的「制式四張」（薪獎模組原檔置換）；本頁不再自畫核驗單、不把總價當請款金額，
     只列本戶獎金明細（薪獎模組《銷售獎金》同戶列）＋制式四張連結。 */
  var c = d.c || {}, B = d.bonus || {}, O = d.order || {}, drill = d.drill;
  var v = function(k){ var x = B[k]; return (x === '' || x == null) ? '' : esc(x); };
  var voidTag = c.狀態 && c.狀態 !== '已請款' ? '<div class="ppdrill" style="top:' + (drill ? 30 : 6) + 'px">' + esc(c.狀態) + '・不得請款</div>' : '';
  var body = (drill ? '<div class="ppdrill">演練・不作真請款</div>' : '') + voidTag
    + '<h1 class="pph">請款（每人獎金）</h1>'
    + '<div class="ppmeta"><span>戶別 ' + esc(c.戶別) + '　客戶 ' + esc(c.客戶) + '</span><span>單號 ' + esc(c.單號) + '</span></div>'
    + '<div class="msg">正式請款單據＝<b>制式四張</b>（每人一張請款核驗單：經理、三位業務，另一張執行業務所得稅）。本頁不是請款單，訂購總價不是請款金額。</div>'
    + '<table class="ppgrid ppbonus"><tr><th colspan="8">本戶獎金（薪獎模組《銷售獎金》第 ' + esc(B._列 || '—') + ' 列' + (B._期別 ? '｜' + esc(B._期別) : '') + '，元）</th></tr>'
    + '<tr><th>經理獎金</th><th>銷售獎金</th><th>溢價池分配</th><th>特獎</th><th>獎金小計</th><th>代扣所得稅10%</th><th>二代健保</th><th>實發</th></tr>'
    + '<tr>' + ['經理獎金','銷售獎金','溢價池分配','特獎','獎金小計','代扣所得稅10%','二代健保','實發金額'].map(function(k){ return '<td class="num">' + v(k) + '</td>'; }).join('') + '</tr></table>'
    + '<div class="ppmeta"><span>請款合計（四人獎金，元）：' + (c.金額 !== '' && c.金額 != null ? esc(Number(String(c.金額).replace(/,/g, '')).toLocaleString()) : '系統正在更新金額') + '</span></div>'
    + (drill ? '<div class="ppnote">演練單姓名不進獎金池，《銷售獎金》該列人名欄留空 ⇒ 上表空白屬設計；每人金額看制式四張。</div>' : '');
  /* 【長單 118 第 5 點】Excel 那一顆：Google 試算表網址，只有在電腦上、用有權限的 Google 帳號才開得起來
     （業務的手機開它只會一直轉）⇒ 業務格不出現，只留給經理，鈕字直接寫明。 */
  var mgr = !!(ME && ME.isAdmin);
  var links = ppLink_(c.pdf, '四張正式單據（PDF・需 Google 帳號）', 1)
            + (mgr ? ppLink_(c.檔, '四張正式單據（Excel・需 Google 帳號・電腦開）', 1) : '')
            + ((c.pdf || (mgr && c.檔)) ? ppGNote_(1) : '<span class="mini">四張正式單據：系統會在 15 分鐘內存到 03_成品交付區/請款單</span>');
  return ppShell_('請款單據', body, links);
}
/* ── 【令#1001_1719】行政請款單據：零用金原檔《請款登記》同單號各列 → 同一套請款核驗單（■所屬公司依該單、品項逐列）。 ── */
var PP_CO_ = [['冠億建設', '冠億建設實業有限公司'], ['冠偉', '冠偉營造股份有限公司'], ['谷僑', '谷僑建設實業有限公司'], ['聯茂', '聯茂統業有限公司']];
function ppCoHead_(co, table){   /* 抬頭四家：勾所屬公司；統編取零用金原檔《系統參數》 */
  var ids = {}; (table || []).forEach(function(r){ ids[r[0]] = r[1]; });
  return '<div class="ppco">' + PP_CO_.map(function(c){ return (String(co || '').indexOf(c[0]) === 0 ? '■' : '□') + c[1]; }).join('　') + '<br>'
       + PP_CO_.map(function(c){ return esc(ids[c[0]] || ''); }).join('　　　　') + '</div>';
}
function ppDate_(s){ var m = String(s || '').match(/^(\d{4})\D(\d{1,2})\D(\d{1,2})/); return m ? m[1] + ' 年 ' + Number(m[2]) + ' 月 ' + Number(m[3]) + ' 日' : esc(s || ''); }
function openAdminClaimDoc_(no){
  view('paper'); $('ppBox').innerHTML = '<button class="back" type="button" data-ppback="1">' + esc(navBackTxt_('paper', 'me')) + '</button><div class="mini">載入行政請款單據 ' + esc(no) + '…</div>';
  sCall_('api_adminClaimDoc', [TOKEN, no], function(d){ $('ppBox').innerHTML = drawAdminClaimPaper_(d); window.scrollTo(0, 0); },
    function(m){ $('ppBox').innerHTML = ppShell_('', '<div class="msg err">' + esc('行政請款單據載入失敗：' + m) + '</div>'); });
}
function drawAdminClaimPaper_(d){
  var R = d.rows || [], h = R[0] || {};
  /* 【令#1001_2005】逐格核：退件列照列、不計入本期核驗／應付（同原檔 V／W 退件歸 0、總表 <>退件）；扣減列出全部非 0 代扣（沖銷列是負數）；應付−扣減＝實付 */
  var bad = R.filter(function(x){ return x.狀態 === '退件'; });
  var live = R.filter(function(x){ return x.狀態 !== '退件'; });
  var lsum = function(k){ return live.reduce(function(a, x){ return a + ppN_(x[k]); }, 0); };
  var amt = lsum('請款金額'), inv = lsum('發票金額'), pay = lsum('實付金額');
  var cut = live.filter(function(x){ return ppN_(x.代扣金額) !== 0; });
  var warn = R.filter(function(x){ return x.提醒; });
  var cats = R.map(function(x){ return x.大類; }).filter(function(v, i, a){ return v && a.indexOf(v) === i; }).join('、');
  var row = function(x){ return '<tr><td></td><td>' + esc(x.品項 || x.大類 || '') + (x.廠商 ? '<br><span class="sm">' + esc(x.廠商) + '</span>' : '') + '</td><td>式</td><td class="num">1</td>'
                             + '<td class="num">' + ppY_(x.請款金額) + '</td><td class="num">' + ppY_(x.請款金額) + '</td><td></td><td class="num">' + (x.發票金額 === '' ? '' : ppY_(x.發票金額)) + '</td>'
                             + '<td>' + esc([x.票期, x.狀態 === '退件' ? '退件' : ''].filter(Boolean).join('｜')) + '</td></tr>'; };
  var body = (bad.length ? '<div class="ppdrill">' + (live.length ? '含退件 ' + bad.length + ' 項・不計入本期' : '退件・不得請款') + '</div>' : '')
    + ppCoHead_(h.公司, d.公司表)
    + '<h1 class="pph">請款核驗單</h1>'
    + '<div class="ppmeta"><span>工程名稱：' + esc([h.工地 === '冠億199' ? '冠億植淬（冠億199）' : h.工地, cats].filter(Boolean).join(' ')) + '</span>'
    + '<span>編　號：' + esc(d.單號) + '</span><span>請款日期：' + ppDate_(h.日期) + '</span></div>'
    + '<table class="ppgrid ppclaim"><tr><th rowspan="2" class="vt">核驗內容</th><th rowspan="2">工程項目</th><th rowspan="2">單位</th><th rowspan="2">核驗數量</th><th colspan="2">金額</th><th rowspan="2">保留款</th><th rowspan="2">發票金額</th><th rowspan="2">備註</th></tr>'
    + '<tr><th>單價</th><th>合計</th></tr>'
    + R.map(row).join('')
    + '<tr><td></td><td>本期核驗</td><td></td><td></td><td></td><td class="num">' + ppY_(amt) + '</td><td></td><td class="num">' + ppY_(inv) + '</td><td>' + (Math.round(amt) !== Math.round(inv) ? '⚠ 請款≠發票' : '') + '</td></tr>'
    + '<tr><td></td><td>前期累計</td><td colspan="7"></td></tr><tr><td></td><td>截至本期累計</td><td colspan="7"></td></tr><tr><td></td><td>合約金額</td><td colspan="7"></td></tr></table>'
    + '<table class="ppgrid"><tr><th>應付金額（含稅）</th><th colspan="2">扣減款項</th><th>本期實付金額（含稅）</th></tr>'
    + '<tr><td class="num big" rowspan="' + (1 + Math.max(cut.length, 1) + (cut.length >= 2 ? 0 : 1)) + '">' + ppY_(amt) + '</td><td>項目</td><td>金額</td><td class="num big" rowspan="' + (1 + Math.max(cut.length, 1) + (cut.length >= 2 ? 0 : 1)) + '">' + ppY_(pay) + '</td></tr>'
    + (cut.length ? cut.map(function(x){ return '<tr><td>' + esc(x.代扣類別) + '</td><td class="num">' + ppY_(x.代扣金額) + '</td></tr>'; }).join('') : '<tr><td>—</td><td></td></tr>')
    + (cut.length >= 2 ? '' : '<tr><td></td><td></td></tr>') + '</table>'
    + '<table class="ppsign"><tr><td>核准</td><td>主管</td><td>財務部</td><td>審核</td><td>核驗人</td><td>領款人</td></tr><tr><td></td><td></td><td></td><td></td><td></td><td></td></tr></table>'
    + '<div class="ppnote">※請款金額務必與發票金額一致，不同者將退件。※申請不同公司或工地款項，請分別填寫請款核驗單。※帳單於每月20日前送達公司（送至工地概不受理），隔月之8、9、10日，下午統一放款（2:00~5:00）<br>'
    + '零用金原檔《請款登記》第 ' + esc(R.map(function(x){ return x.row; }).join('、')) + ' 列｜狀態 ' + esc(R.map(function(x){ return x.狀態 || '—'; }).filter(function(v, i, a){ return a.indexOf(v) === i; }).join('／'))
    + (h.送件日 ? '｜送件 ' + esc(h.送件日) : '') + (h.核驗日 ? '｜核驗 ' + esc(h.核驗日) : '') + (h.放款日 ? '｜放款 ' + esc(h.放款日) : '')
    + (bad.length ? '<br>退件原因：' + esc(bad.map(function(x){ return x.退件原因; }).filter(Boolean).join('；')) : '')
    + (warn.length ? '<br>檢核提醒：' + esc(warn.map(function(x){ return '第 ' + x.row + ' 列 ' + x.提醒; }).join('；')) : '')
    + '｜印於 ' + esc(d.印時) + '</div>';
  return ppShell_('行政請款單據', body, '<span class="mini">行政請款：照零用金原檔《請款登記》即時列印（只讀，不改原檔）</span>');
}
$('ppBox').addEventListener('click', function(e){
  if (e.target.closest('[data-ppback]')){ ppReStop_(); navBack_('paper', 'me'); return; }   /* 【交接243】從改單點進來的回改單 */
  var re223 = e.target.closest('[data-ppreissue]'); if (re223){ ppReissue_(re223.dataset.ppreissue, re223.dataset.unit, re223.dataset.buyer); return; }   /* 【長單223】 */
  if (e.target.closest('[data-ppprint]') && $('ppBlockBan')){ gyAlert_('印前比對不一致，這張拆款表不能印：\n' + $('ppBlockBan').innerText); return; }   /* 【交接160】 */   /* 【單153 第 2 項】原生 alert → 頁內視窗 */
  if (e.target.closest('[data-ppprint]')){ try { window.print(); } catch(eP){ gyAlert_('這個瀏覽器不能直接列印：請用瀏覽器選單列印。'); } }   /* 【單153 第 2 項】同上 */
});

/* 交接60：遮罩專用首載傳輸，固定七支唯讀 API 合成一次往返。
   原 callback、驗證、快取、錯誤處理不變；非首載／非白名單仍走原傳輸。 */
var GY_BATCH_ = null;
function gyBootRun_(){
 if(typeof GY_BOOT_==='undefined'||!(GY_BOOT_.active||GY_BOOT_.soft))return google.script.run;   /* 【交接246】soft＝遮罩已用本機上次畫面先收、合併請求還在路上：照樣併進同一趟 */
 /* 交接62：設定回呼後要回傳代理本身；回傳 run 會讓白名單外 API（例：開頁 6 秒上限後的 api_pitch 預抓）變成 undefined 而遮罩判失敗卡住。 */
 var ok=null,fail=null,px=null,run={withSuccessHandler:function(f){ok=f;return px;},withFailureHandler:function(f){fail=f;return px;}};
 ['api_session','api_myHub','api_clientTable','api_todayTodo','api_shift','api_warLine'].forEach(function(fn){run[fn]=function(){   /* 【交接246】api_units 不進合併請求：獨立並行，遮罩不等它 */
  var args=Array.prototype.slice.call(arguments);
  if(!(GY_BOOT_.active||GY_BOOT_.soft) || args[0]!==TOKEN || (fn==='api_shift'&&args[1]) || (fn==='api_warLine'&&args[1])){
   var normal=google.script.run.withSuccessHandler(ok).withFailureHandler(fail);return normal[fn].apply(normal,args);
  }
  if(!GY_BATCH_){GY_BATCH_={ready:false,waiters:[],parts:null};
   gyEvent_('batch-start');
   GY_BATCH_.noTodo=!!(BT_&&BT_.pending&&BT_.tk===TOKEN);   /* 【交接249】新手機：摘要同時在跑 ⇒ 合併請求不算待辦（不兩支搶表算同一份），完整待辦等摘要回來再一般呼叫（伺服器快取已熱） */
   google.script.run.withSuccessHandler(function(parts){GY_BATCH_.parts=parts;GY_BATCH_.ready=true;gyEvent_('batch-response');try{if(typeof bootMeRelease_==='function'&&!isViewer_())bootMeRelease_();}catch(e){}var q=GY_BATCH_.waiters.splice(0);q.forEach(function(w){w();});gySoftEnd_();bootStaleCheck_(parts);})
    .withFailureHandler(function(e){GY_BATCH_.error=e;GY_BATCH_.ready=true;var q=GY_BATCH_.waiters.splice(0);q.forEach(function(w){w();});gySoftEnd_();}).api_maskBoot(TOKEN,GY_BATCH_.noTodo?{noUnits:1,noTodo:1}:{noUnits:1});
  }
  if(fn==='api_todayTodo'&&GY_BATCH_.noTodo){bootTodoGate_(function(){var normal=google.script.run.withSuccessHandler(ok).withFailureHandler(fail);normal.api_todayTodo.apply(normal,args);});return;}
  var deliver=function(){var p=GY_BATCH_.parts&&GY_BATCH_.parts[fn];
   if(GY_BATCH_.error||!p||!p.ok){if(fail)fail(GY_BATCH_.error||{message:p&&p.message||'啟動資料回覆不完整'});return;}
   gyEvent_('batch-deliver:'+fn);if(fn==='api_todayTodo')TD_STALE_=p.舊值?{tk:TOKEN,s:p.舊值秒,at:Date.now()}:null;if(ok)ok(p.value);
  };
  /* 非同步交付：避免同步回覆改變既有 settled／busy／首載計數時序。 */
  var queue=function(){setTimeout(deliver,0);};if(GY_BATCH_.ready)queue();else GY_BATCH_.waiters.push(queue);
 };});
 /* 其他 API 不進合併請求，不改其傳輸及權限。 */
 px=new Proxy(run,{get:function(target,key){if(key in target)return target[key];return function(){var normal=google.script.run.withSuccessHandler(ok).withFailureHandler(fail);return normal[key].apply(normal,arguments);};}});
 return px;
}

/* 【交接247】合併請求有幾項是伺服器長備份（舊值：原快取過期、同日、沒寫入過）：頁首「更新中…」，背景再打一趟 noStale 合併請求（伺服器照舊現算、一趟完成不疊並發），
   回來後把「我的」頁的待辦／班表／三格／客戶表照一般呼叫重畫（此時伺服器快取已是新的，很快）。戶別清單、銷控板不在此列。 */
function bootStaleCheck_(parts){
  var st=[];try{for(var k in parts)if(parts[k]&&parts[k].舊值)st.push(k.replace('api_','')+parts[k].舊值秒);}catch(e){}
  if(!st.length||!TOKEN||!ME||isViewer_())return;
  gyEvent_('stale:'+st.join(','));
  var tk=TOKEN;swrNote_(1);
  var done=function(){swrNote_(-1);if(TOKEN!==tk)return;gyEvent_('stale-refreshed');TD_STALE_=null;
   try{if($('vMe')&&$('vMe').style.display!=='none'){meToday_();call('api_myHub',[TOKEN],function(h){HUB=h;drawMe_();},function(){});loadCliTbl_();}}catch(e){}};
  setTimeout(function(){google.script.run.withSuccessHandler(done).withFailureHandler(function(){swrNote_(-1,true);}).api_maskBoot(tk,GY_BATCH_&&GY_BATCH_.noTodo?{noUnits:1,noStale:1,noTodo:1}:{noUnits:1,noStale:1});},0);   /* 【交接249】待辦已由一般呼叫補新，這趟不重算 */
}
/* 交接55：首載 RPC 只認伺服器回覆；快取不計入資料就緒。 */
(function(){
 if(typeof GY_BOOT_==='undefined')return;
 /* 交接73：PIN 登入／換帳也啟動同一遮罩；登入成功已完成 session 驗證。
    留在既有遮罩控制區，不改登入／頁面／資料 API 本體。 */
 var originalBoardShow=bdShow_;
 bdShow_=function(data,source){
  originalBoardShow.apply(this,arguments);
  if(GY_BOOT_.active && isViewer_()){
   /* 【長單_20261117_1230_121 A 第 4 項／B 第 4 項】原本寫死 `source==='全量'`：V01 開頁一定要等
      api_board 全量回來，開場遮罩才散。11/17 16:1X 在 9343 那支真 Chrome 實測（診斷_V01遮罩.mjs 逐秒傾印）：
      快路 api_boardFast 6.5 秒就回來、板子已經整張畫好（BD_SRC='快取'），遮罩卻一直蓋到
      **38.8 秒**全量回來才收（events：units-ready@38760ms → viewer-board-ready@38779ms）——
      離 gyFail_ 的 45 秒 watchdog 只差 6 秒，再慢一點 V01 就會看到「資料尚未就緒，請重新載入」。
      這同時是回歸截圖的真因：今天 10 個跑夾 1,782 張截圖裡的 43 張開場畫面**全部是 V01**，
      全是在這 38.8 秒窗裡截的（R1_V01_開頁 每一趟都中，而那一項在回歸裡是綠的）。
      改成「板子第一次畫出來就收」，快路也算；全量照常在背景補，到了自己會重畫。
      不違 交接55「首載只認伺服器回覆」：api_boardFast 是伺服器 RPC（讀《銷控摘要》那份預算好的），
      BD_SRC 的「快取」講的是**資料**來源，不是瀏覽器本機快取。
      遮罩收掉之後那段「數字是幾分鐘前的」，由本單 A 第 3 項的黃底橫幅（.bdstale）接手講明白。 */
   GY_BOOT_.units=true;
   gyEvent_(source==='全量'?'viewer-board-ready':'viewer-board-ready-fast');
   gyCheck_();
  }
 };
 var originalEnter=enter;
 enter=function(){
  /* 【交接247】骨架／上次畫面已先收遮罩後，開頁核對（api_session）發現本機帳號資料跟伺服器不同而重進（同一 token）：不是新登入，
     不再把遮罩叫回來、不重開合併請求（合併結果已到）；照原路重畫，待辦等由剛存的本機結果先畫、戶別清單照舊另抓、填單照舊鎖到清單回來。 */
  var sameBoot=!GY_BOOT_.active&&!!GY_BOOT_.earlyTk&&GY_BOOT_.earlyTk===TOKEN&&!!GY_BATCH_;
  if(sameBoot)gyEvent_('re-enter-same-boot');
  if(!GY_BOOT_.active&&!sameBoot){
   clearTimeout(GY_BOOT_.timer);clearTimeout(GY_BOOT_.hideTimer);clearTimeout(GY_BOOT_.watchdog);
   GY_BATCH_=null;
   GY_BOOT_.active=true;GY_BOOT_.pending=0;GY_BOOT_.units=false;GY_BOOT_.session=true;GY_BOOT_.failed=false;
   var mask=document.getElementById('gyMask');
   mask.classList.remove('finished','failed','show');mask.hidden=false;
   document.querySelector('#gyMask .gyPhase').textContent='資料載入中';
   void mask.offsetWidth;mask.classList.add('show');
   gyEvent_('login-start');GY_BOOT_.watchdog=setTimeout(gyFail_,45000);
  }
  if(isViewer_())GY_BOOT_.units=false;else{GY_BOOT_.units=true;gyEvent_('units-skip');}   /* 【交接246】落地「我的」不等戶別清單；填單自己鎖到清單回來 */
  originalEnter.apply(this,arguments);gyEarly_();try{if(BT_&&BT_.res&&BT_.tk===TOKEN&&BT_.res.todo)bootTodoPaint_(BT_.res.todo,BT_.pending===false&&BT_.at?'boot':'login');}catch(e){}gyCheck_();
 };
 /* 【交接246 Jeffrey 11/06「登入／開頁壓到 3–5 秒」令第 3 項】落地「我的」：這支手機有上次的我的頁（三格 12 小時內、今天的待辦、戰情列）
    就先畫上次畫面、遮罩先收、頁首「更新中…」，合併請求照常在背景跑，回來即覆寫（交接55「遮罩只認伺服器」在「我的」頁放寬，Jeffrey 本令授權）。
    安全底線不變：填單戶別清單（api_units）不走本機快取，回來前填單鎖住（formBusy_）；銷控板照舊向伺服器抓；檢視帳、剛登入（沒有上次）走原路。 */
 function gyEarly_(){
  if(!GY_BOOT_.active||GY_BOOT_.failed||isViewer_()||!TOKEN||!ME||!ME.id)return;
  GY_BOOT_.active=false;var hub=swrGet_('api_myHub',[TOKEN]),td=swrGet_('api_todayTodo',[TOKEN]),wl=swrGet_('api_warLine',[TOKEN]);GY_BOOT_.active=true;
  /* 【交接247 Jeffrey 11/07「管他什麼設備」】新手機／清過資料（沒有上次）也不等合併請求：遮罩先收、先畫「我的」骨架（區塊、標題、合約／客戶列；
     待辦／班表顯示「載入中…」、頁首「更新中…」），合併請求回來照 246 同一路覆寫。骨架不放任何數字：沒有本機舊值就不顯示戰情列，等伺服器回來才畫。
     填單戶別清單、銷控板照舊只收伺服器新資料（填單鎖不變）。檢視帳（落地銷控）不走這裡。 */
  var full=!!(hub&&td&&wl&&new Date(td.t).toDateString()===new Date().toDateString());
  GY_BOOT_.soft=true;GY_BOOT_.earlyTk=TOKEN;gyEvent_(full?'cache-ready':'skeleton-ready');
  clearTimeout(GY_BOOT_.timer);clearTimeout(GY_BOOT_.watchdog);GY_BOOT_.active=false;
  var m=document.getElementById('gyMask');m.classList.add('finished');GY_BOOT_.hideTimer=setTimeout(function(){m.hidden=true;},300);
  try{if(!HUB&&hub)HUB=hub.v;drawMe_();if(full)meToday_(true);else if(!/件待辦|沒有待辦|無法取得|尚無法確認/.test($('meToday').innerText||''))$('meToday').innerHTML='<div class="lrow"><span class="nm">待辦</span><span class="sub">載入中…</span></div><div class="lrow"><span class="nm">今天班表</span><span class="sub">載入中…</span></div>';}catch(e){}
  try{var el=$('warline');if(wl&&wl.v&&wl.v.ok){el.style.display='block';el.innerHTML=warLineHtml(wl.v.line,wl.v.line2,wl.v.snap);WL_R=wl.v;wlUi_();}}catch(e){}
  GY_BOOT_.softNote=true;swrNote_(1);
 }
 window.gySoftEnd_=function(){if(!GY_BOOT_.soft)return;GY_BOOT_.soft=false;gyEvent_('soft-end');if(GY_BOOT_.softNote){GY_BOOT_.softNote=false;setTimeout(function(){swrNote_(-1);},0);}};
 /* 【交接243 Jeffrey 11/06「打開 app 3–5 秒是極限」】遮罩只等開頁第一批（合併請求那七支＋檢視帳的銷控板）；
    經理我的頁第二批卡片（待放行、單據、拆款、請款、試產狀態）不再擋遮罩：遮罩收了它們各自顯示「載入中…」再補上（先畫骨架再補資料）。
    實測（@425 熱開）：第一批 2.6 秒就回，遮罩卻要再等第二批 3.2 秒。 */
 var BOOT_WAVE1_={api_session:1,api_myHub:1,api_clientTable:1,api_todayTodo:1,api_shift:1,api_warLine:1,api_board:1,api_boardFast:1};
 function track(original){return function(fn,args,ok,fail){
  if(!GY_BOOT_.active||!(BOOT_WAVE1_[fn]&&(fn.indexOf('api_board')<0||isViewer_())))return original(fn,args,ok,fail);   /* 銷控板兩支只在檢視帳（落地就是銷控）算第一批 */
  GY_BOOT_.pending++;gyEvent_('start:'+fn);var done=false;
  function end(bad){if(done)return;done=true;GY_BOOT_.pending--;gyEvent_((bad?'fail:':'fresh:')+fn);if(bad)gyFail_();gyCheck_();}
  try{return original(fn,args,function(v){try{if(ok)ok(v);}catch(e){end(true);throw e;}finally{end(false);}},function(m){try{if(fail)fail(m);}finally{end(true);}});}catch(e){end(true);throw e;}
 };}
 call=track(call);sCall_=track(sCall_);
 var end=bootLdEnd_;bootLdEnd_=function(err){end(err);if(err){gyFail_();return;}GY_BOOT_.units=true;gyEvent_('units-ready');gyCheck_();};
})();
/* ══ 【交接368續三】「我的」頁第二波：開頁那一次合成一趟 api_meBoot（伺服器只讀每帳號快照、不讀表）══
 * 既有 loadMyUnits_／loadMyTodo_／loadPend_／loadMgrExtras_／loadClaimList_／loadAdminClaim_ 一個字都沒改：
 *   它們照原樣寫 sCall_，由 mebCall_ 攔下來、從同一份 parts 交付 ⇒ 開頁 RPC 從 2 支（業務）／5 支（經理）變 1 支，
 *   而且那一支在伺服器端一張表都不讀（站3_遮罩啟動.js api_meBoot）。
 * 只攔「開頁那一次」：同一支只交付一次（用過），120 秒回抓、寫入後重抓、卡片重試鈕照舊打伺服器。
 * 伺服器回的是快照（標舊值秒）⇒ 畫完立刻背景再打一趟 noStale 現算、回來重畫（同 交接247 bootStaleCheck_ 那一套）。
 * 合併那一趟失敗或沒帶某一支 ⇒ 那一支照舊自己打伺服器，畫面行為與改前相同。 */
var MEB_FN_ = { api_myUnits: 1, api_myTodoCard: 1, api_pending: 1, api_mgrExtras: 1, api_claimList: 1, api_adminClaimList: 1 };
var MEB_ = null, MEB_ORIG_ = null;
function mebCall_(fn, args, ok, fail){
  var B = MEB_;
  if (!(B && MEB_FN_[fn] && !B.用過[fn] && args && args[0] === B.tk)) return MEB_ORIG_(fn, args, ok, fail);
  B.用過[fn] = 1;
  var 交 = function(){
    var p = B.parts && B.parts[fn];
    if (B.壞 || !p) return MEB_ORIG_(fn, args, ok, fail);
    if (!p.ok) { if (fail) fail({ message: p.message || '我的頁啟動資料不完整' }); return; }
    if (ok) ok(p.value);
  };
  if (B.好了) setTimeout(交, 0); else B.等.push(function(){ setTimeout(交, 0); });
}
function meBoot368_(){
  if (!TOKEN || !ME || isViewer_() || (MEB_ && MEB_.tk === TOKEN)) return;
  var tk = TOKEN, B = MEB_ = { tk: tk, 好了: false, 壞: false, parts: null, 等: [], 用過: {} };
  MEB_ORIG_('api_meBoot', [tk], function(r){
    if (MEB_ !== B) return;
    B.parts = (r && r.parts) || null; B.壞 = !B.parts; B.好了 = true;
    try { gyEvent_('meboot:' + ((r && r.乾淨) ? '快照乾淨' : ((r && r.快照) ? '快照舊' + (r.舊值秒 || 0) : '現算'))); } catch(e){}
    B.等.splice(0).forEach(function(w){ w(); });
    if (r && r.快照) mebFresh_(tk);
  }, function(){ if (MEB_ !== B) return; B.壞 = true; B.好了 = true; B.等.splice(0).forEach(function(w){ w(); }); });
}
function mebFresh_(tk){
  swrNote_(1);
  setTimeout(function(){
    MEB_ORIG_('api_meBoot', [tk, { noStale: 1 }], function(r){
      swrNote_(-1);
      if (TOKEN !== tk || !(r && r.parts)) return;
      MEB_ = { tk: tk, 好了: true, 壞: false, parts: r.parts, 等: [], 用過: {} };
      try { gyEvent_('meboot-fresh'); } catch(e){}
      try { if ($('vMe') && $('vMe').style.display !== 'none'){ loadMyUnits_(); if (ME && ME.isAdmin) loadMgr_(); } } catch(e){}
    }, function(){ swrNote_(-1, true); });
  }, 0);
}
MEB_ORIG_ = sCall_; sCall_ = mebCall_;
boot();
foldOnPhone_();
form2120Init();
/* 【令#1005_0744】三螢幕：量頁首／戰情列實高給 sticky 用；觸控輸入時標 html.kbd（CSS 收送出列＋底欄）並把欄位捲到中間 */
(function(){
  var de = document.documentElement, hd = document.querySelector('header'), wl = $('warline');
  function sync(){
    de.style.setProperty('--hdH', (hd ? hd.offsetHeight : 44) + 'px');
    de.style.setProperty('--wlH', (wl && wl.offsetParent !== null && getComputedStyle(wl).position !== 'static' ? wl.offsetHeight : 0) + 'px');   /* 【派工3b】電腦版戰情列不固定（static）時不佔固定高度 ⇒ 0，.notice／scroll-padding 等用 --wlH 算的全部跟著對 */
  }
  sync(); window.addEventListener('resize', sync);
  if (window.ResizeObserver){ var ro = new ResizeObserver(sync); if (hd) ro.observe(hd); if (wl) ro.observe(wl); }
  var touch = window.matchMedia && matchMedia('(pointer:coarse)').matches;
  function field_(t){ return !!(t && t.matches && t.matches('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([readonly]),textarea')); }
  document.addEventListener('focusin', function(e){
    var t = e.target;
    if (!touch || !t || !t.matches) return;
    if (field_(t)) de.classList.add('kbd');
    else if (!t.matches('select')) return;   /* 下拉不叫鍵盤：不收底欄，只捲到中間 */
    setTimeout(function(){ try { t.scrollIntoView({ block:'center' }); } catch(x){} }, 300);
  });
  document.addEventListener('focusout', function(){
    if (!touch) return;
    setTimeout(function(){ if (!field_(document.activeElement)) de.classList.remove('kbd'); }, 150);
  });
})();
BOOT_OK = true;   // S-18：跑到這一行＝整支腳本執行完畢，所有綁定都在
/* 【令#1019_2255 入口紀錄】①開頁成功就通知最外層（備援入口頁靠這個判斷「主入口有開出來」；不是備援頁開的也無害）。
   ②開頁 9 秒後回報一次入口資訊到伺服器（api_entryLog → Apps Script 執行項目的 Cloud 記錄）：時間、外層網址、UA、套了幾層框。
   只記環境，不記手機／PIN／客戶資料；失敗一律吞掉，不影響畫面。 */
/* 【長單_20261114_1112_6 開頁搬出 Google】把本次登入憑證交給外層的靜態開頁。
   為什麼要交：靜態開頁在 italymanoec.github.io，和這支 Apps Script 畫面不同源，拿不到這裡的 localStorage；
   不交就永遠沒有 token ⇒ 靜態開頁永遠落回 iframe ⇒ 快的那條路對真人完全不會生效。
   安全：targetOrigin **寫死**成入口頁那一個來源（不是 '*'），別的外框收不到；沒 TOKEN 不送；token 不寫日誌、不進網址。
   kind：'booking-token' 交付、'booking-token-clear' 登出或逾期時叫外層丟掉。 */
var GY_ENTRY_ORIGIN_ = 'https://italymanoec.github.io';
function gyTokenUp_(tok, clear){
  try {
    var pw = window;
    for (var k = 0; k < 6 && pw !== pw.parent; k++){
      pw = pw.parent;
      pw.postMessage(clear ? { gy: 'booking-token-clear' } : { gy: 'booking-token', token: String(tok || '') }, GY_ENTRY_ORIGIN_);
    }
  } catch(e){}
}
/* 【交接293】入口頁已經向伺服器要到的待辦件數，先畫上去；自己那一趟（api_bootTodo／合併請求）回來照樣再蓋。只收入口頁那一個來源；這裡已經有待辦數字（上次的畫面）就不動；帳號不等於目前帳號、檢視帳、完整待辦已畫過，bootTodoPaint_ 自己會擋；入口頁說是伺服器長備份（舊值）就照標資料時間。 */
window.addEventListener('message', function(ev){
  var d = ev.data, el = $('meToday'); if (ev.origin !== GY_ENTRY_ORIGIN_ || !d || d.gy !== 'entry-todo' || typeof d.n !== 'number' || (BT_ && BT_.res) || !el || /件待辦|沒有待辦/.test(el.textContent || '')) return;
  if (entryTodoFull_(d)) return;   /* 【交接368續四】入口頁連戶別、演練數一起交過來 ⇒ 直接當完整待辦畫，不等自己那一趟 */
  bootTodoPaint_({ ok: true, 帳號: String(d.帳號 || ''), n: d.n, 舊值: d.舊值 === true, 舊值秒: Number(d.舊值秒) || 0, 來源: '入口頁' }, 'entry');
});
/* 【交接368續四】入口頁交的是「完整待辦」（件數＋戶別＋演練數，同一份 api_todayTodo，交接293 只交件數）⇒ 畫完就當完整待辦，
   省掉等自己那一趟（實量 1.4–2.4 秒）。戶別印法照 meToday_ 同一套（前 3 戶＋等 N 戶）；伺服器那一趟回來照舊重畫。
   少帶戶別或演練數（資料口落回 api_bootTodo 那條路）就回 false，照 293 原樣只畫件數。 */
function entryTodoFull_(d){
  if (!d || typeof d.d !== 'number' || !(d.n >= 0) || (d.f !== true && !(d.u && d.u.length))) return false;   /* 【交接368續十一】f＝資料口說這包是 items 的全部 ⇒ 0 件（沒有戶別）也算完整；沒有 f 的舊版入口頁照 293 原樣要有戶別 */
  var u = (d.u || []).map(function(x){ return String(x || '').trim(); }).filter(function(x, i, a){ return x && a.indexOf(x) === i; });
  if (!u.length && d.f !== true) return false;
  var ok = bootTodoPaint_({ ok: true, 帳號: String(d.帳號 || ''), n: d.n, d: d.d, 舊值: d.舊值 === true, 舊值秒: Number(d.舊值秒) || 0, 來源: '入口頁' }, 'full入口');
  if (!ok) return false;
  var sp = $('meToday') ? $('meToday').querySelector('.sub') : null;
  if (sp && u.length) sp.textContent += '　' + u.slice(0, 3).join('、') + (u.length > 3 ? ' 等 ' + u.length + ' 戶' : '');
  ME_TODAY_FULL_ = TOKEN;   /* 完整待辦畫過：摘要不再蓋回（同 meToday_ 那一行） */
  /* 【交接381】班表那格也是入口頁交的（為什麼、怎麼量：交接381/報告.md） */
  if (typeof d.s === 'string'){ ME_SHIFT_ = d.s; var tb = $('meToday'); tb.innerHTML = tb.innerHTML.replace('今天班表</span><span class="sub">載入中…', '今天班表</span><span class="sub">' + esc(mdShift_(d.s))); }
  return true;
}
(function(){
  var depth = 0, w = window; try { while (w !== w.parent && depth < 6){ w = w.parent; depth++; } } catch(e){}
  /* 【令#1019_2257】通知「每一層」外框（不只最外層）：Sites 內嵌的探測框在中間層，只發給 top 收不到 */
  try { var pw = window; for (var k = 0; k < 6 && pw !== pw.parent; k++){ pw = pw.parent; pw.postMessage({ gy: 'booking-ready', t: Date.now() }, '*'); } } catch(e){}
  /* 開頁時已經有 token（不是剛輸 PIN）也要交一次：使用者可能先在 iframe 裡登入過、外層那份被清掉或換過裝置。 */
  try { if (TOKEN) gyTokenUp_(TOKEN); } catch(e){}
  /* 【交接252 甲案計時】回報加 tm：開頁各里程碑距內框導航起點的毫秒（performance.now）。
     a1＝看得到畫面（cache-ready 上次畫面／skeleton-ready 骨架／fresh-ready 遮罩照原路收）；a2＝伺服器驗身＋待辦新值回來（batch-response 或 fresh-ready）；
     u＝填單解鎖（units-ready）；f＝開頁失敗；pin＝本次是剛輸 PIN 登入（開頁時沒 token）。內框起點比外層導航晚，外層那段另計。
     送出時機：9 秒時 a2 已到就送；沒到就等 a2，最晚 30 秒送（a2 空白＝30 秒內沒等到）。只送一次；不記手機／PIN／token。 */
  var tk0 = !!TOKEN, sent = false;
  function tm_(){
    var ev = (typeof GY_BOOT_ !== 'undefined' && GY_BOOT_.events) || [], o = { pin: !tk0 ? 1 : 0 };
    function first(re){ for (var i = 0; i < ev.length; i++) if (re.test(ev[i].event)) return { e: ev[i].event, ms: Math.round(ev[i].at) }; return null; }
    var a1 = first(/^(cache-ready|skeleton-ready|fresh-ready)$/), a2 = first(/^(batch-response|fresh-ready)$/), u = first(/^units-ready$/), f = first(/^failed$/);
    if (a1){ o.a1 = a1.ms; o.k1 = a1.e.slice(0, 5); } if (a2){ o.a2 = a2.ms; o.k2 = a2.e.slice(0, 5); } if (u) o.u = u.ms; if (f) o.f = f.ms;
    try { var n = performance.getEntriesByType('navigation')[0]; if (n){ o.rs = Math.round(n.responseStart); o.dl = Math.round(n.domContentLoadedEventEnd); } } catch(e){}
    o.n = ev.length; return o;
  }
  function a2Done_(){ var ev = (typeof GY_BOOT_ !== 'undefined' && GY_BOOT_.events) || []; for (var i = 0; i < ev.length; i++) if (/^(batch-response|fresh-ready|failed)$/.test(ev[i].event)) return true; return false; }
  function send_(){
    if (sent) return; sent = true;
    try {
      var ao = []; try { ao = [].slice.call(window.location.ancestorOrigins || []); } catch(e){}
      google.script.run.withFailureHandler(function(){}).api_entryLog({
        t: new Date().toISOString(), ref: String(document.referrer || '').slice(0, 300), ao: ao.slice(0, 6),
        depth: depth, ua: String(navigator.userAgent || '').slice(0, 300), lang: navigator.language || '',
        w: window.innerWidth, h: window.innerHeight, who: (ME && ME.id) || '', login: !!TOKEN, dev: devId_(), tm: tm_()
      });
    } catch(e){}
  }
  setTimeout(function wait_(){ if (a2Done_() || performance.now() >= 30000) send_(); else setTimeout(wait_, 1000); }, 9000);
})();

;

/* 【長單_20261117_1410_127】共用清單元件 gyList_
 * 由來：Jeffrey 11/17 13:56 直令「這個要濃縮，84 戶怎麼對，別案可能 4–500 戶」。
 * 一支元件四件事：① 計數篩選鈕　② 搜尋一格（純前端過濾既有資料，不另開 API）
 *                ③ 分組（棟別）＋分頁　④ 一列一筆＋點列展開。
 * 不寫死戶數、棟別、每頁幾戶：分組值一律由資料現算（unitBldOf 之類的 callback），
 * 每頁筆數由呼叫端給、預設 50。別的案（4–500 戶）直接用同一支。
 * 元件只管「顯示與查找」，不碰任何金額算法與寫入欄位（本單紅線）。
 */
var GYL_ = {};   /* box id → 狀態 { key, q, page, grp } */

function gylEsc_(s){ return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s); }

/* 取狀態；第一次用時吃預設值 */
function gylState_(id, o){
  if (!GYL_[id]) GYL_[id] = { key: o.defaultKey || (o.counts && o.counts.length ? o.counts[0].key : ''), q: '', page: 0, grp: '' };
  return GYL_[id];
}

/* 主繪製：把整個清單（工具列＋合計＋表＋分頁）畫進 box。 */
function gylRender_(o){
  var box = (typeof $ === 'function') ? $(o.box) : document.getElementById(o.box);
  if (!box) return;
  var st = gylState_(o.box, o), rows = (o.rows || []).slice();

  /* ① 計數：每個桶的筆數一律用全量算（搜尋不影響鈕上的數字，免得以為資料不見了） */
  var counts = (o.counts || []).map(function(c){
    return { key: c.key, label: c.label, n: rows.filter(c.test).length, test: c.test };
  });
  var cur = counts.filter(function(c){ return c.key === st.key; })[0] || counts[0];
  /* 【單 132】開關模式下「要追的」是 0 戶時，自己退到「全部」—— 單文：不要給一片空白。
     只動這一趟看哪個桶，不碰資料、不碰 test，使用者手動切回去照舊有效。 */
  if (o.switch && counts.length >= 2 && cur && cur.key === counts[0].key && !counts[0].n){
    cur = counts[counts.length - 1];
    st.key = cur.key;
  }
  var view = cur ? rows.filter(cur.test) : rows;

  /* ② 搜尋：打了字就只剩命中的那幾筆（在目前這個桶裡找；桶切到「全部」就是全案找） */
  var q = String(st.q || '').trim();
  if (q && o.search) view = view.filter(function(r){ return o.search(r, q); });

  /* ③ 分組（棟別）：全部模式下一次只畫一組；有搜尋字串時不分組（找人不該還要先選棟） */
  var groups = [], grpOn = !!(o.groupBy && !q);
  if (grpOn){
    view.forEach(function(r){ var g = o.groupBy(r) || '其他'; if (groups.indexOf(g) < 0) groups.push(g); });
    groups.sort();
    if (groups.length < 2) grpOn = false;
    else {
      if (!st.grp || groups.indexOf(st.grp) < 0) st.grp = groups[0];
      view = view.filter(function(r){ return (o.groupBy(r) || '其他') === st.grp; });
    }
  }

  /* ④ 分頁 */
  var size = o.pageSize || 50, total = view.length, pages = Math.max(1, Math.ceil(total / size));
  if (st.page >= pages) st.page = pages - 1;
  if (st.page < 0) st.page = 0;
  var slice = total > size ? view.slice(st.page * size, st.page * size + size) : view;

  var h = '<div class="gyl-bar">';
  /* 【長單_20261117_1850_132】Jeffrey 11/17「全站一起簡化」：一排計數鈕是給系統自己看的，
   * 業務／經理要的只有「現在有哪幾戶要追」。呼叫端給 switch:true 時，同一組 counts 只畫**一個開關**：
   *   勾上＝counts[0]（要追的）／取消＝counts[counts.length-1]（全部）。
   * 不是新功能：桶、test、狀態機（st.key）全是原來那一套，只換畫法 ⇒ 既有行為與寫入一個字沒動。
   * counts 少於 2 個桶時沒有東西可切，照舊畫鈕（不自己長出一個切不動的開關）。 */
  if (o.switch && counts.length >= 2){
    var 要追 = counts[0], 全部 = counts[counts.length - 1];
    h += '<label class="chk gyl-sw"><input type="checkbox" data-gylsw="' + gylEsc_(o.box) + '"' +
         (st.key === 要追.key ? ' checked' : '') + (要追.n ? '' : ' disabled') + '> ' +
         gylEsc_(要追.label) + ' ' + 要追.n + (要追.n ? '' : '（沒有要追的，直接顯示全部 ' + 全部.n + '）') + '</label>';
  } else {
    counts.forEach(function(c){
      h += '<button class="btn' + (c.key === (cur && cur.key) ? '' : ' sec') + ' gyl-cnt" type="button" data-gylk="' + gylEsc_(c.key) + '" data-gylbox="' + gylEsc_(o.box) + '">' +
           gylEsc_(c.label) + ' ' + c.n + '</button>';
    });
  }
  h += '<span class="gyl-sp"></span><form class="cusearch gyl-find" autocomplete="off" onsubmit="return false">' +
       '<input type="search" enterkeyhint="search" placeholder="' + gylEsc_(o.searchPlaceholder || '輸入關鍵字篩選') + '" autocomplete="off" ' +
       'data-gylq="' + gylEsc_(o.box) + '" value="' + gylEsc_(st.q) + '"></form></div>';

  if (o.summary) h += '<div class="gyl-sum">' + o.summary + '</div>';

  if (grpOn){
    h += '<div class="gyl-bar gyl-grp">';
    groups.forEach(function(g){
      h += '<button class="btn' + (g === st.grp ? '' : ' sec') + ' gyl-cnt" type="button" data-gylg="' + gylEsc_(g) + '" data-gylbox="' + gylEsc_(o.box) + '">' + gylEsc_(g) + '</button>';
    });
    h += '</div>';
  }

  if (!total){
    h += '<div class="mini">' + gylEsc_(q ? ('「' + q + '」找不到資料。') : (o.empty || '目前沒有資料。')) + '</div>';
  } else {
    h += '<div style="overflow-x:auto"><table>' + (o.head || '') + slice.map(o.draw).join('') + '</table></div>';
    if (pages > 1){
      h += '<div class="gyl-bar gyl-pg"><span class="mini">第 ' + (st.page + 1) + '／' + pages + ' 頁・本頁 ' + slice.length + ' 筆・共 ' + total + ' 筆</span>' +
           '<button class="btn sec gyl-cnt" type="button" data-gylp="-1" data-gylbox="' + gylEsc_(o.box) + '"' + (st.page ? '' : ' disabled') + '>上一頁</button>' +
           '<button class="btn sec gyl-cnt" type="button" data-gylp="1" data-gylbox="' + gylEsc_(o.box) + '"' + (st.page < pages - 1 ? '' : ' disabled') + '>下一頁</button></div>';
    } else {
      h += '<div class="mini">共 ' + total + ' 筆' + (grpOn ? '（' + gylEsc_(st.grp) + '）' : '') + '。</div>';
    }
  }
  box.innerHTML = h;

  /* 事件只掛一次；元件自己的鈕一律帶 data-gyl*，呼叫端既有的 onclick 不受影響 */
  if (!box.dataset.gylOn){
    box.dataset.gylOn = '1';
    box.addEventListener('click', function(e){
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !b.dataset.gylbox) return;
      var s = gylState_(o.box, o), cfg = GYL_[o.box + '::cfg'];
      if (b.dataset.gylk !== undefined){ s.key = b.dataset.gylk; s.page = 0; }
      else if (b.dataset.gylg !== undefined){ s.grp = b.dataset.gylg; s.page = 0; }
      else if (b.dataset.gylp !== undefined){ s.page += Number(b.dataset.gylp); }
      else return;
      e.preventDefault();
      if (cfg) gylRender_(cfg);
    });
    /* 【單 132】開關：勾＝要追的、不勾＝全部。走的還是同一顆 st.key，不另立狀態。 */
    box.addEventListener('change', function(e){
      var c = e.target; if (!c || c.dataset.gylsw === undefined) return;
      var s = gylState_(o.box, o), cfg = GYL_[o.box + '::cfg'];
      var cs = (cfg && cfg.counts) || [];
      if (cs.length >= 2){ s.key = c.checked ? cs[0].key : cs[cs.length - 1].key; s.page = 0; }
      if (cfg) gylRender_(cfg);
    });
    box.addEventListener('input', function(e){
      var i = e.target; if (!i || i.dataset.gylq === undefined) return;
      var s = gylState_(o.box, o), cfg = GYL_[o.box + '::cfg'];
      s.q = i.value; s.page = 0;
      if (cfg){
        gylRender_(cfg);
        var again = box.querySelector('[data-gylq]');
        if (again){ again.focus(); try { again.setSelectionRange(s.q.length, s.q.length); } catch(err){} }
      }
    });
  }
  GYL_[o.box + '::cfg'] = o;
}

/* 展開／收合一列的明細（同 remGroupTable 的 data-ru 做法，id 一律去掉非英數字） */
function gylRowId_(box, key){ return box + '_d_' + String(key).replace(/[^A-Za-z0-9_-]/g, '_'); }
function gylToggle_(box, key){
  var el = document.getElementById(gylRowId_(box, key));
  if (!el) return false;
  el.style.display = (el.style.display === 'none') ? '' : 'none';
  return true;
}

;

/* 【令#20261010_1040 站3補三個入口】經理端「簽約登記」「已收登記」兩張卡（只 M01 的放行頁）。
 * 另檔放、由 前端_index.html 在 前端_js 之後 include：不改 前端_js 的放行頁版面，只把 loadAdmin 包一層，進放行頁時順手載這兩張卡。
 * 後端：站3_三入口_1040.js（api_signList／api_signRegister／api_signCancel、api_payLedger／api_payMark／api_payUnmark）。
 * 補件重送（業務端）沿用 前端_js 既有 openResubmit_ 流程，後端改產生新單號。 */
var TE_SIGN_ = [], TE_PAY_ = [];
/* 【C12】防連按：送出到回來前停用該鈕並顯示「處理中…」。後端會擋重複（已簽／已收），但第二下的紅字會蓋掉第一下的成功訊息，像是失敗。 */
function teBusy_(b, on){
  if (!b) return;
  if (on){ b.dataset.t0 = b.dataset.t0 || b.textContent; b.disabled = true; b.textContent = '處理中…'; }
  else { b.disabled = false; if (b.dataset.t0) b.textContent = b.dataset.t0; }
}
/* 【C12】結果訊息在卡片頂端，手機上按鈕常在下面一大段：寫完訊息捲過去，免得「按了沒反應」 */
function teSay_(box, cls, txt){
  say(box, cls, txt);
  try { $(box).scrollIntoView({ block: 'center' }); } catch (e) {}
}
function teToday_(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
/* 【長單_20261117_1850_132】經理控台 7 塊 → 3 塊（待放行｜收款｜全部單據）。
 * ・「簽約登記」那一整塊**不再自己建卡**：收進「收款」表裡該戶那一列的明細上方一格
 *   （實際簽約日＋登記／取消）。寫入的 API、欄位與值一個字沒改（api_signRegister／api_signCancel
 *   → 訂購主檔「實際簽約日期」）。api_signList 照舊呼叫，只是結果拿來對那一戶、不再畫下拉。
 * ・「已收登記」改名「收款」，版面搬到 前端_index.html（id tePayCard／tePayBox／tePayMsg 全沒改）。
 *   那四行說明字整段刪掉（單文第 2 項）：款項七欄的欄名就印在表頭上，不必再用一段字講一次。
 * ・teCards_ 只剩「把點擊事件掛上去」這一件事，而且只掛一次。 */
function teCards_(){
  var box = document.getElementById('tePayBox'); if (!box) return;
  if (box.dataset.teOn === '1') return;
  box.dataset.teOn = '1';
  box.onclick = tePayClick_;
}
/** 某一戶對到的「有效單」（簽約登記要靠它拿 docNo）。同戶多張時取還沒登記簽約的第一張。 */
function teSignOf_(u){
  var hit = TE_SIGN_.filter(function(x){ return x.unit === u.unit && (!u.cust || !x.buyer || x.buyer === u.cust); });
  if (!hit.length) hit = TE_SIGN_.filter(function(x){ return x.unit === u.unit; });
  return hit.filter(function(x){ return !x.signedAt; })[0] || hit[0] || null;
}
/** 【單 164 第 3 條】這一格每一戶各畫一份 ⇒ id 一律帶那一戶的鍵。
 * 改前（單161 實測坐實）：`teSignDate`／`teSignMemo`／`teSignMsg`／`teSignNow` 四個 id 每戶各畫一份，
 *   同時展開兩戶以上時 `$('teSignDate')` 取到的是**文件裡第一個**，也就是別一戶那一格——
 *   填 2026-11-20、框卻問 2026-11-10，按確定寫進去的也是別戶那個日期（本單的實際簽約日期仍空）。
 * 改法：四個 id 全部後綴 `_<戶鍵>`，鈕上多帶 `data-tesk="<戶鍵>"`，讀值一律用那一顆鈕自己的鍵；
 *   寫入的 API（api_signRegister／api_signCancel）、參數、確認語、回傳處理一個字沒改。 */
function teSignKey_(u){ return String(u.key).replace(/[^A-Za-z0-9_-]/g, '_'); }
/** 【單 164】那一戶展開區裡某一格（id 帶戶鍵）的值；拿不到回空字串。 */
function teSignVal_(id, k){ var e = $(id + '_' + k); return e ? String(e.value || '').trim() : ''; }
/** 【單 132】那一戶列展開後、明細上方那一格：實際簽約日＋登記／取消。沒有有效單就不畫這一格。 */
function teSignRow_(u){
  var o = teSignOf_(u); if (!o) return '';
  var k = teSignKey_(u);
  return '<div class="sub" id="teSignRow_' + k + '" style="border-bottom:1px solid var(--line);padding-bottom:var(--space-8)">' +
    '<h2>實際簽約日</h2>' +
    '<div class="mini" id="teSignNow_' + k + '">' + esc('單號 ' + o.docNo + '・預訂簽約日 ' + (o.signDate || '未填') +
       '・實際簽約日 ' + (o.signedAt || '未登記') + (o.rowOk === false ? '・⚠ 訂購主檔列與戶別對不上' : '')) + '</div>' +
    '<input id="teSignDate_' + k + '" type="date" value="' + esc(o.signedAt || teToday_()) + '">' +
    '<label>備註（選填，進操作紀錄）</label><input id="teSignMemo_' + k + '" autocomplete="off">' +
    '<div style="margin-top:var(--space-8)"><button class="btn" type="button" id="teSignGo_' + k + '" data-tesg="' + esc(o.docNo) + '" data-tesk="' + esc(k) + '">登記簽約</button>' +
    '<span style="display:inline-block;width:20px"></span>' +
    '<button class="btn sec" type="button" id="teSignUndo_' + k + '" data-tesx="' + esc(o.docNo) + '" data-tesk="' + esc(k) + '">取消簽約登記</button></div>' +
    '<div id="teSignMsg_' + k + '"></div></div>';
}
/** 登記／取消簽約（鈕在那一戶的展開區裡；參數、確認語、回傳處理一律照舊）。 */
function teSignGo_(btn, doc, k){
  var d = teSignVal_('teSignDate', k) || teToday_();
  /* 【長單_20261120_1152_153 第 2 項】原生 confirm → 116 那套頁內視窗（gyConfirm_，定義在 前端_js.html，
     兩支都 include 進同一頁 ⇒ 同一個全域。）問句、api_signRegister 參數、回傳處理一律照舊。 */
  gyConfirm_('單號 ' + doc + ' 登記實際簽約日期 ' + d + '？', function(ok){
    if (!ok) return;
    teBusy_(btn, true);
    call('api_signRegister', [TOKEN, doc, d, teSignVal_('teSignMemo', k)], function(r){
      teBusy_(btn, false);
      teSay_('teSignMsg_' + k, (r.payNote && r.payNote.indexOf('⚠') >= 0) ? 'warn' : 'ok', '已登記：' + r.unit + '（' + r.docNo + '）實際簽約日期 ' + r.signedAt + '。' + (r.payNote ? ' ' + r.payNote : ''));   /* 【1017】顯示繳款進度，未達一成用黃色 */
      teLoadSign_();
    }, function(m){ teBusy_(btn, false); teSay_('teSignMsg_' + k, 'err', m); });
  }, { t: '登記實際簽約日期', ok: '確定登記' });
}
function teSignCancel_(btn, doc, k){
  /* 【單153 第 2 項】原生 confirm → 頁內視窗 */
  gyConfirm_('取消單號 ' + doc + ' 的簽約登記？（清空實際簽約日期，操作紀錄留一筆）', function(ok){
    if (!ok) return;
    teBusy_(btn, true);
    call('api_signCancel', [TOKEN, doc, teSignVal_('teSignMemo', k)], function(r){
      teBusy_(btn, false);
      teSay_('teSignMsg_' + k, 'ok', '已取消：' + r.unit + '（' + r.docNo + '）原實際簽約日期 ' + r.before + ' 已清空。');
      teLoadSign_();
    }, function(m){ teBusy_(btn, false); teSay_('teSignMsg_' + k, 'err', m); });
  }, { t: '取消簽約登記', ok: '確定取消' });
}
function teLoadSign_(){
  call('api_signList', [TOKEN], function(l){
    TE_SIGN_ = l || [];
    if (TE_PAY_ && TE_PAY_.length) tePayRender_(TE_PAY_);   /* 有效單變了 ⇒ 列裡那一格跟著重畫 */
  }, function(m){ if ($('tePayMsg')) say('tePayMsg', 'err', m); });
}
/* ── 已收登記：一戶一列（【長單_20261117_1410_127】Jeffrey 11/17 13:56 直令「要濃縮」）──
 * 舊版把《繳款追蹤》每一筆款項各佔一列：3 戶 18 列、84 戶滿賣 504 列、別案 500 戶 3,000 列，對不了。
 * 新版一列＝一戶：六個款項各一個小格只顯示狀態，列尾「還差多少（萬）」；點一列才展開那一戶的
 * 六筆明細與「已收／取消已收」鈕（明細與寫入口徑一個字沒改，原樣搬進展開區）。
 * 狀態口徑**照前案《繳款追蹤》H 欄公式**（本單提案寫「7 日內到期＝黃」，與前案衝突 ⇒ 照前案）：
 *   已收＝✅／逾期＝🔴＋天數／即將到期＝🟡（期限 ≤ 今天+2 日）／未到期＝⬜／未排期＝⬜（無期限）。
 *   「7 日內」只當篩選鈕用（前案 7／14 天是逾期後的警戒分段，不是到期前的黃燈）。
 * 應收 0（或空）的格一律留白、不出鈕——同前案 addRow 的 `!(amt>0) return`。
 */
/* 【長單_20261117_1420_129】款項欄改照本植《客戶訂購明細表》「現場」分頁（不是「內銷」）。
 * 實讀 ~/植淬工作區/本植/冠億本植專案檔案/本植_客戶訂購明細表_20240623.xlsx（md5 22b5a38689d29f180442bfdf5c1f2b01）：
 *   現場 20 欄＝NO｜購買日期｜簽約日期｜對保日期｜交屋日期｜戶別｜車位｜姓名｜銷售人員｜
 *               訂金｜簽約金｜用印｜完稅｜貸款｜合計｜銀行｜代收款｜初驗｜複驗｜備註（內銷只有 18 欄，少了用印、完稅兩欄）。
 * ⇒ 欄名與欄序一律照「現場」：訂金｜簽約金｜用印｜完稅｜貸款｜合計｜代收款（銀行是銀行名、不是款項，不進這張卡）。
 * 「合計」＝訂金＋簽約金＋用印＋完稅＋貸款，**不含代收款**（本植實檔 121 戶逐戶跨兩小列對帳 121/121 相符）。
 * 欄一律畫（跟本植一樣，用印／完稅就算全案都 0 也照畫），應收 0 的那一格留白、不出鈕。 */
var TE_PAY_ITEMS_ = [
  { col: '訂金',   items: ['補足訂金', '紅單首付差額'] },
  { col: '簽約金', items: ['簽約款'] },
  { col: '用印',   items: ['用印款'] },
  { col: '完稅',   items: ['完稅款'] },
  { col: '貸款',   items: ['銀貸'] },
  { col: '代收款', items: ['代收款'] }
];
/* 合計欄算哪幾格（＝本植現場「合計」那一格的內容）；合計欄本身插在貸款與代收款之間 */
var TE_PAY_SUM5_ = ['訂金', '簽約金', '用印', '完稅', '貸款'];
var TE_PAY_SUM_AT_ = 5;   /* 插在 cells 的第幾個位置（0-based）：訂金0 簽約金1 用印2 完稅3 貸款4 → 合計5 → 代收款6 */
var TE_PAY_TODAY_ = '';
function teDays_(due){            /* 期限距今天幾天（負＝已逾期）；無期限回 null */
  if (!due) return null;
  var a = new Date(String(due).replace(/-/g, '/') + ' 00:00:00');
  if (isNaN(a.getTime())) return null;
  var t = TE_PAY_TODAY_ ? new Date(String(TE_PAY_TODAY_).replace(/-/g, '/') + ' 00:00:00') : new Date();
  t = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((a - t) / 86400000);
}
/* 一筆款項的狀態：paid／overdue／soon（≤2 日）／future／none（未排期）／zero（應收 0） */
function tePayState_(x){
  var amt = Number(x.amt);
  if (!(amt > 0)) return 'zero';
  if (x.paid) return 'paid';
  var d = teDays_(x.due);
  if (d === null) return 'none';
  if (d < 0) return 'overdue';
  if (d <= 2) return 'soon';
  return 'future';
}
/* 一戶的款項聚成一列：六個小格＋還差多少＋最重的狀態 */
function tePayUnits_(rows){
  var by = {}, order = [];
  (rows || []).forEach(function(x, i){
    var k = x.unit + '|' + x.cust;
    if (!by[k]){ by[k] = { key: k, unit: x.unit, cust: x.cust, agent: x.agent, drill: x.drill, idx: [], owe: 0, due: 0, got: 0 }; order.push(k); }
    var u = by[k];
    u.idx.push(i);
    if (!u.agent && x.agent) u.agent = x.agent;
    var amt = Number(x.amt);
    if (amt > 0){
      u.due += amt;
      if (x.paid) u.got += (Number(x.got) > 0 ? Number(x.got) : amt); else u.owe += amt;
    }
  });
  return order.map(function(k){
    var u = by[k], cells = [], known = {};
    TE_PAY_ITEMS_.forEach(function(g){
      var st = 'zero', days = null, amt = 0;
      g.items.forEach(function(nm){
        known[nm] = 1;
        u.idx.forEach(function(i){
          var x = rows[i]; if (x.item !== nm) return;
          var s = tePayState_(x), rank = { overdue: 0, soon: 1, none: 2, future: 3, paid: 4, zero: 5 };
          if (rank[s] < rank[st]){ st = s; days = teDays_(x.due); }
          if (Number(x.amt) > 0) amt += Number(x.amt);
        });
      });
      cells.push({ col: g.col, st: st, days: days, amt: amt });
    });
    /* 【單 129】合計格：本植現場分頁的「合計」＝訂金+簽約金+用印+完稅+貸款（不含代收款）。
       這一格不是一筆款項、沒有自己的期限，所以只畫金額（萬）＋那五格收齊沒有；五格應收都 0 時留白。 */
    var s5 = cells.filter(function(c){ return TE_PAY_SUM5_.indexOf(c.col) >= 0; });
    var s5amt = s5.reduce(function(a, c){ return a + Number(c.amt || 0); }, 0);
    var s5live = s5.filter(function(c){ return c.st !== 'zero'; });
    cells.splice(TE_PAY_SUM_AT_, 0, {
      col: '合計', sum: true, amt: s5amt, days: null,
      st: !(s5amt > 0) ? 'zero'
          : (s5.some(function(c){ return c.st === 'overdue'; }) ? 'overdue'
             : (s5live.length && s5live.every(function(c){ return c.st === 'paid'; }) ? 'paid' : 'part'))
    });
    u.cells = cells;
    u.other = u.idx.filter(function(i){ return !known[rows[i].item]; }).length;   /* 不認得的款項名不吞掉：另標出來 */
    u.overdue = cells.some(function(c){ return c.st === 'overdue'; });
    u.soon7 = u.idx.some(function(i){ var x = rows[i], d = teDays_(x.due); return tePayState_(x) !== 'zero' && !x.paid && d !== null && d >= 0 && d <= 7; });
    u.unpaid = u.owe > 0;
    u.oweOverdue = u.idx.reduce(function(s, i){ var x = rows[i]; return s + (tePayState_(x) === 'overdue' ? Number(x.amt) : 0); }, 0);
    return u;
  });
}
function teCell_(c){
  if (c.sum) return teSumCell_(c);                                                           /* 【單 129】合計格走自己的畫法 */
  if (c.st === 'zero') return '<td></td>';                                                   /* 應收 0：留白、不出鈕 */
  if (c.st === 'paid') return '<td class="te-paid mini">已收</td>';
  if (c.st === 'overdue') return '<td class="te-od"><b>逾 ' + Math.abs(c.days) + ' 天</b></td>';
  if (c.st === 'soon') return '<td class="te-soon">' + (c.days === 0 ? '今日到期' : c.days + ' 日內') + '</td>';
  if (c.st === 'none') return '<td class="mini te-non">未排期</td>';
  return '<td class="mini te-non">—</td>';                                                   /* 未到期 */
}
function teWan_(n){ return (Math.round(Number(n) * 100) / 100).toLocaleString('en-US'); }
/* 【單 129】合計格：本植那一格就是金額，所以這裡也印金額（萬），不印狀態字。
   五項全收齊＝綠、有逾期＝紅、其餘無底色；五項應收都 0 ⇒ 跟本植一樣留白。 */
function teSumCell_(c){
  if (!(Number(c.amt) > 0)) return '<td></td>';
  return '<td class="te-sum' + (c.st === 'paid' ? ' te-paid' : (c.st === 'overdue' ? ' te-od' : '')) + '"><b>' + teWan_(c.amt) + '</b></td>';
}
function tePayDetail_(u, rows){
  /* 【單 132】明細上方一格：實際簽約日＋登記／取消（原本獨立那一塊「簽約登記」整塊拿掉） */
  var h = teSignRow_(u);
  h += '<table style="width:100%"><tr><th>款項</th><th>應收(萬)</th><th>期限</th><th>狀態</th><th></th></tr>';
  u.idx.forEach(function(i){
    var x = rows[i];
    h += '<tr><td class="mini">' + esc(x.item) + '</td><td class="mini">' + esc(x.amt) + '</td>' +
         '<td class="mini">' + esc(x.due || '未排期') + '</td>' +
         '<td class="mini">' + (x.paid ? '已收 ' + esc(x.gotAt || '') + '・' + esc(x.got) + ' 萬' : '未收') +
         /* 【長單175】業務填的聯絡結果（有填才印） */
         ((!x.paid && x.trackCount > 0) ? '<div data-tetrack="1">聯絡 ' + x.trackCount + ' 次' + (x.reason ? '・' + esc(x.reason) : '') +
            (x.expect ? '・預計 ' + esc(x.expect) : '') + (x.trackLast ? '<br>' + esc(x.trackLast) : '') + '</div>' : '') +
         '</td><td>' +
         (Number(x.amt) > 0
            ? (x.paid ? '<button class="btn sec" type="button" style="padding:var(--space-4) var(--space-8);font-size:var(--fs-body)" data-teun="' + i + '">取消已收</button>'
                      : '<button class="btn" type="button" style="padding:var(--space-4) var(--space-8);font-size:var(--fs-body)" data-temk="' + i + '">已收</button>')
            : '') +
         '</td></tr><tr id="tePayF' + i + '" style="display:none"><td colspan="5"></td></tr>';
  });
  return h + '</table>';
}
function tePayRender_(rows){
  var units = tePayUnits_(rows);
  /* 【單 132】逾期與 7 日內到期的戶排最上面（標色沿用 127 的 te-odrow／te-od／te-soon）。
     只排序、不過濾：全部模式下每一戶都還在，順序照 逾期 → 7 日內 → 其他，同組內維持原順序。 */
  units.forEach(function(u, i){ u._i = i; });
  units.sort(function(x, y){
    var r = function(u){ return u.overdue ? 0 : (u.soon7 ? 1 : 2); };
    return (r(x) - r(y)) || (x._i - y._i);
  });
  var sum = units.reduce(function(a, u){ a.due += u.due; a.got += u.got; a.owe += u.owe; a.od += u.oweOverdue; return a; },
                         { due: 0, got: 0, owe: 0, od: 0 });
  gylRender_({
    box: 'tePayBox',
    rows: units,
    defaultKey: 'now',
    switch: true,          /* 【單 132】五顆計數鈕 → 一個開關「只看要追的」（預設開） */
    pageSize: 50,
    groupBy: function(u){ return unitBldOf(u.unit); },
    /* 電話不在 api_payLedger 的欄位裡 ⇒ 這一格只認戶別／姓名／業務，不寫「電話」騙人；
       要用電話找人走頁面上方那個統一搜尋（#mfQ，令 112 第 7 項併好的那一個），查到戶別再回來這裡打戶別。 */
    searchPlaceholder: '戶別、姓名或業務',
    /* 【單 132】桶只留頭尾兩個：元件在 switch:true 下畫成一個開關（勾＝頭、不勾＝尾）。
       中間那三顆（逾期／7 日內／未收）的資訊沒有不見：逾期與 7 日內的戶已經排在表最上面並標色，
       未收的金額印在「還差(萬)」欄與合計那一行。 */
    counts: [
      { key: 'now',  label: '只看要追的', test: function(u){ return u.overdue || u.soon7; } },
      { key: 'all',  label: '全部',       test: function(){ return true; } }
    ],
    search: function(u, q){
      q = String(q).toLowerCase();
      return (u.unit + ' ' + (u.cust || '') + ' ' + (u.agent || '') + ' ' + (u.phone || '')).toLowerCase().indexOf(q) >= 0;
    },
    summary: '<span class="mini">合計：應收 <b>' + teWan_(sum.due) + '</b> 萬・已收 <b>' + teWan_(sum.got) +
             '</b> 萬・未收 <b>' + teWan_(sum.owe) + '</b> 萬・逾期 <b style="color:#8c1a20">' + teWan_(sum.od) +
             '</b> 萬・' + units.length + ' 戶</span>',
    empty: '今天沒有要追的款。',
    /* 【單 129】欄名、欄序照本植《客戶訂購明細表》「現場」分頁；合計插在貸款與代收款之間。
       th 上掛 data-tecol 給上線前回歸認（R7-59），不影響畫面。 */
    head: '<tr><th>戶別</th><th>客戶</th><th>業務</th>' +
          '<th data-tecol="訂金">訂金</th><th data-tecol="簽約金">簽約金</th>' +
          '<th data-tecol="用印">用印</th><th data-tecol="完稅">完稅</th>' +
          '<th data-tecol="貸款">貸款</th><th data-tecol="合計">合計<span class="mini">(萬)</span></th>' +
          '<th data-tecol="代收款">代收款</th><th>還差(萬)</th></tr>',
    draw: function(u){
      var h = '<tr class="te-row' + (u.overdue ? ' te-odrow' : '') + '" data-teup="' + esc(u.key) + '">' +
              '<td><span class="wl" style="cursor:pointer">' + esc(u.unit) + '</span>' + drillTag_(u) +
              (u.other ? '<div class="mini">⚠ 另有 ' + u.other + ' 筆其他款項（點開看）</div>' : '') + '</td>' +
              '<td>' + esc(u.cust) + '</td><td class="mini">' + esc(u.agent || '') + '</td>' +
              u.cells.map(teCell_).join('') +
              '<td>' + (u.owe > 0 ? '<b>' + teWan_(u.owe) + '</b>' : '<span class="mini">—</span>') + '</td></tr>';
      h += '<tr id="' + gylRowId_('tePayBox', u.key) + '" style="display:none"><td colspan="11">' + tePayDetail_(u, TE_PAY_) + '</td></tr>';   /* 【單 129】加了合計欄 ⇒ 10→11 */
      return h;
    }
  });
}
function teLoadPay_(){
  call('api_payLedger', [TOKEN], function(r){
    TE_PAY_ = (r && r.rows) || [];
    TE_PAY_TODAY_ = (r && r.today) || '';
    tePayRender_(TE_PAY_);
  }, function(m){ $('tePayBox').innerHTML = '<div class="msg err">' + esc(m) + '</div>'; });
}
function tePayClick_(e){
  var b = e.target.closest ? e.target.closest('button') : null;
  if (!b){            /* 【單 127】點一列＝展開／收合那一戶的六筆明細（元件自己的鈕帶 data-gyl*，不走這裡） */
    /* 【單 132】展開區裡現在有「實際簽約日」等輸入格：點輸入格不該把那一列收起來 */
    if (e.target.closest && e.target.closest('input,select,textarea,label')) return;
    var tr = e.target.closest ? e.target.closest('tr[data-teup]') : null;
    if (tr) gylToggle_('tePayBox', tr.dataset.teup);
    return;
  }
  if (b.disabled || b.dataset.gylbox) return;
  /* 【單 132】簽約登記的兩顆鈕（在那一戶的展開區裡） */
  /* 【單 164 第 3 條】第三參數＝那一顆鈕自己的戶鍵（data-tesk）⇒ 讀的日期一定是同一戶那一格 */
  if (b.dataset.tesg !== undefined){ teSignGo_(b, b.dataset.tesg, b.dataset.tesk || ''); return; }
  if (b.dataset.tesx !== undefined){ teSignCancel_(b, b.dataset.tesx, b.dataset.tesk || ''); return; }
  if (b.dataset.temk !== undefined){
    var i = Number(b.dataset.temk), x = TE_PAY_[i], f = $('tePayF' + i); if (!x || !f) return;
    f.style.display = '';
    f.firstChild.innerHTML = '<label>實收日期</label><input type="date" id="teGotAt' + i + '" value="' + teToday_() + '">' +
      '<label>實收金額（萬，預設＝應收）</label><input type="number" step="any" inputmode="decimal" id="teGot' + i + '" value="' + esc(x.amt) + '">' +
      '<div style="margin-top:var(--space-4)"><button class="btn" type="button" data-tego="' + i + '">確認已收</button></div>';
    return;
  }
  var q = function(x, extra){ var o = { unit: x.unit, cust: x.cust, item: x.item }; for (var k in (extra || {})) o[k] = extra[k]; return o; };
  if (b.dataset.tego !== undefined){
    var j = Number(b.dataset.tego), y = TE_PAY_[j]; if (!y) return;
    var at = String($('teGotAt' + j).value || '').trim(), amt = String($('teGot' + j).value || '').trim();
    /* 【單153 第 2 項】原生 confirm → 頁內視窗（金額、日期、api_payMark 參數都沒動） */
    gyConfirm_(y.unit + '／' + y.item + '：登記已收 ' + (amt || y.amt) + ' 萬（' + (at || teToday_()) + '）？', function(ok){
      if (!ok) return;
      teBusy_(b, true);
      call('api_payMark', [TOKEN, q(y, { date: at, amount: amt })], function(r){
        teBusy_(b, false);
        teSay_('tePayMsg', 'ok', '已收登記：' + r.unit + '／' + r.item + ' ' + r.got + ' 萬（' + r.gotAt + '）'); teLoadPay_();
      }, function(m){ teBusy_(b, false); teSay_('tePayMsg', 'err', m); });
    }, { t: '登記已收', ok: '確認已收' });
    return;
  }
  if (b.dataset.teun !== undefined){
    var k2 = Number(b.dataset.teun), z = TE_PAY_[k2]; if (!z) return;
    /* 【單153 第 2 項】原生 confirm → 頁內視窗 */
    gyConfirm_(z.unit + '／' + z.item + '：要取消已收紀錄嗎？（會改為未收、清除實收日期與金額，並恢復繳款提醒）', function(ok){
      if (!ok) return;
      teBusy_(b, true);
      call('api_payUnmark', [TOKEN, q(z)], function(r){
        teBusy_(b, false);
        teSay_('tePayMsg', 'ok', '已取消已收：' + r.unit + '／' + r.item); teLoadPay_();
      }, function(m){ teBusy_(b, false); teSay_('tePayMsg', 'err', m); });
    }, { t: '取消已收紀錄', ok: '確定取消' });
  }
}
/* 【單 127】已收登記六格的狀態色：只掛 #tePayBox 底下的 .te-*，不影響其他頁（紅線） */
function teLoadAdmin_(){
  if (!ME || !ME.isAdmin) return;
  /* 【單 132】兩支併發（照 127 原樣）：api_signList 與 api_payLedger 同時發，誰先回來誰先畫，
     晚到的那一支在自己的 callback 裡再補畫一次（teLoadSign_ 裡的 tePayRender_）。
     本趟實測過「收款表畫完才發 signList」那一版：功能一樣，但有效單要多等好幾秒才到，
     期間展開那一戶看不到「實際簽約日」那一格 ⇒ 退回併發。 */
  try { teCards_(); teLoadSign_(); teLoadPay_(); } catch (e) {}
}
(function(){
  if (typeof loadAdmin !== 'function') return;
  var base = loadAdmin;
  loadAdmin = function(){ var r = base.apply(this, arguments); teLoadAdmin_(); return r; };
})();
