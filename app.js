/* Screens. State lives in localStorage on this device only. */
var STORE = "verbes.v1", $app = document.getElementById("app");
var state = load();
function load(){
  var s = {}; try { s = JSON.parse(localStorage.getItem(STORE)) || {}; } catch(e){}
  if (s.settings && s.settings.mode==="hand") s.settings.mode = "choose";   // renamed after the first prototype
  return {cards:s.cards||{}, settings:Object.assign({tenses:["pres","pc"], offVerbs:[], mode:"mix", style:"mix"}, s.settings)};
}
function save(){ try { localStorage.setItem(STORE, JSON.stringify(state)); } catch(e){} }

var EAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>';
function esc(s){ return s.replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]}); }
function tense(id){ return TENSES.find(function(t){return t.id===id}); }
function on(sel, fn){ $app.querySelectorAll(sel).forEach(function(el){ el.addEventListener("click", function(){ fn(el); }); }); }

/* French voice. iPhones are fussy here:
   - speak() must run directly in the tap, and cancel() just before it can swallow the speech
   - some listed voices are not installed and stay silent, so a second try uses another voice
   - silent mode can mute it, and a web page cannot detect that, hence the hint */
var hasVoice = "speechSynthesis" in window, speech = null, waiting, hints = 0;
if (hasVoice) speechSynthesis.getVoices();
function frenchVoices(){
  var odd = /eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley|jacques/i;    // robotic system voices
  function rank(v){ return (/^fr.FR/i.test(v.lang)?0:2) + (odd.test(v.name)?4:0) + (v.localService?0:1); }
  return speechSynthesis.getVoices().filter(function(v){return /^fr/i.test(v.lang)}).sort(function(a,b){return rank(a)-rank(b)});
}
function say(text){
  if (!hasVoice) return;
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch(e){}
  if (speech) speech.over = true;
  clearTimeout(waiting);                                   // quick double taps: only the last one plays
  if (speechSynthesis.speaking || speechSynthesis.pending){
    speechSynthesis.cancel();
    waiting = setTimeout(function(){ speak(text,0); }, 150);
  } else speak(text,0);
}
function speak(text, attempt){
  var vs = frenchVoices(), v = attempt ? vs[1] : vs[0], u = new SpeechSynthesisUtterance(text);
  var me = speech = {u:u, over:false, started:false};       // keeping u alive stops iOS dropping it
  u.lang = v ? v.lang : "fr-FR"; if (v) u.voice = v;
  u.rate = .9; u.volume = 1;
  function failed(why){
    if (me.over) return;
    me.over = true;
    if (!attempt){ speechSynthesis.cancel(); waiting = setTimeout(function(){ if (speech===me) speak(text,1); }, 150); }
    else toast("Your phone didn’t play the voice ("+why+", "+vs.length+" French voices found).", 9000);
  }
  u.onstart = function(){ me.started = true; if (!me.over && hints++<2) toast("Playing. No sound? Switch off silent mode and turn up the volume.", 6000); };
  u.onend = function(){ me.over = true; };
  u.onerror = function(e){ if (e.error!=="interrupted" && e.error!=="canceled") failed(e.error||"error"); };
  speechSynthesis.speak(u);
  if (speechSynthesis.paused) speechSynthesis.resume();
  setTimeout(function(){ if (!me.started) failed("no start"); }, 2000);
}
var toastTimer;
function toast(msg, ms){
  var t = document.getElementById("toast");
  if (!t){ t = document.createElement("div"); t.id="toast"; t.setAttribute("role","status"); document.body.appendChild(t); }
  t.textContent = msg; t.className = "on";
  clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.className=""; }, ms);
}

/* The form as on the sheet: ending in blue, irregular in red. */
function formHTML(f){ 
  if (f.aux) return '<span class="f irr"><b>'+f.stem+"</b></span>"+'<span class="f'+(f.ppIrr?" irr":"")+'">'+(f.ppIrr?"<b>"+f.end+"</b>":f.end)+"</span>";
  if (f.irregular && f.end!==f.show && f.stem.slice(-1)!==" ") return '<span class="f irr"><b>'+f.show+"</b></span>";
  return '<span class="f'+(f.irregular?" irr":"")+'">'+f.stem+"<b>"+f.end+"</b></span>"; }
function withSubject(t, subj, f){
  var s = subj==="je" && vowel(f.show) ? "j’" : subj+" ";
  return (t==="subj" ? que("que "+s) : s)+formHTML(f);
}

/* ---- home ---- */
function tabs(cur){
  return '<nav class="tabs">'+[["home","Practise"],["tables","Tables"]].map(function(x){
    return '<button data-tab="'+x[0]+'"'+(x[0]===cur?' aria-current="page"':"")+">"+x[1]+"</button>"}).join("")+"</nav>";
}
function bindTabs(){ on("[data-tab]", function(b){ b.dataset.tab==="home" ? home() : tables(); window.scrollTo(0,0); }); }
function seg(name, opts){
  return '<div class="seg" role="group">'+opts.map(function(o){
    return '<button data-seg="'+name+'" data-val="'+o[0]+'" aria-pressed="'+(state.settings[name]===o[0])+'">'+o[1]+"</button>"}).join("")+"</div>";
}
var MODE_NOTE = {mix:"Multiple choice for new forms, more typing as you improve.", type:"Type every answer.", choose:"Multiple choice only. No keyboard, so it works with one hand."};
var STYLE_NOTE = {mix:"Half single forms, half sentences.", form:"Verb, tense and person are given.", sentence:"Fill the gap. You work out the tense from the sentence."};

function home(){
  var S = state.settings, now = Date.now(), due = 0, stats = {};
  TENSES.forEach(function(t){ var a=0,b=0;
    VERBS.forEach(function(v){ for (var p=0;p<6;p++){ var c=state.cards[key(t.id,v,p)]; if (!c) continue;
      if (c.b>=SOLID) a++; else b++;
      if (c.d<=now && S.tenses.indexOf(t.id)>=0 && S.offVerbs.indexOf(v.inf)<0) due++; } });
    stats[t.id]=[a,b];
  });
  var total = VERBS.length*6, ready = S.tenses.length && S.offVerbs.length<VERBS.length;
  $app.innerHTML = '<div class="page"><h1>Verbes</h1>'+
   '<div class="start"><p class="soft">'+(!ready ? "Switch on at least one tense and one verb." : due ? due+(due===1?" form":" forms")+" to review." : Object.keys(state.cards).length ? "Nothing to review right now. Learn some new forms." : "About two minutes a round. Stop whenever you like.")+"</p>"+
   '<button class="primary" id="go"'+(ready?"":" disabled")+">Start 10 questions</button></div>"+
   "<h2>Tenses</h2><div class=\"list\">"+TENSES.map(function(t){ var s=stats[t.id], isOn=S.tenses.indexOf(t.id)>=0;
     return '<div class="tense"><button class="t" data-rule="'+t.id+'" aria-label="'+t.name+', see rule and forms"><b>'+t.name+'</b> <span class="soft small">'+t.en+"</span>"+
      '<div class="bar"><i style="width:'+s[0]/total*100+'%"></i><i style="width:'+s[1]/total*100+'%"></i></div>'+
      (s[0]+s[1] ? '<div class="soft small">'+s[0]+" solid, "+s[1]+" in progress, of "+total+"</div>" : "")+"</button>"+
      '<button class="sw" role="switch" data-tense="'+t.id+'" aria-checked="'+isOn+'" aria-label="Practise '+t.name+'"><i></i></button></div>'}).join("")+"</div>"+
   "<h2>How you answer</h2>"+seg("mode",[["mix","Mix"],["type","Typing"],["choose","Choices"]])+'<p class="note soft small">'+MODE_NOTE[S.mode]+"</p>"+
   "<h2>What you see</h2>"+seg("style",[["mix","Mix"],["form","Forms"],["sentence","Sentences"]])+'<p class="note soft small">'+STYLE_NOTE[S.style]+"</p>"+
   [["Verbs from your overview",false],["More common verbs",true]].map(function(g,i){
     var vs = VERBS.filter(function(v){return !!v.added===g[1]}), off = vs.some(function(v){return S.offVerbs.indexOf(v.inf)>=0});
     return '<div class="headrow"><h2>'+g[0]+'</h2><button class="plain" data-all="'+i+'" aria-label="'+(off?"Select":"Clear")+" all, "+g[0]+'">'+(off?"Select all":"Clear all")+'</button></div><div class="chips">'+vs.map(function(v){
      return '<button class="chip" data-verb="'+v.inf+'" aria-pressed="'+(S.offVerbs.indexOf(v.inf)<0)+'">'+v.inf+"</button>"}).join("")+"</div>"}).join("")+
   (Object.keys(state.cards).length ? '<p style="margin-top:28px"><button class="plain" id="reset">Reset progress</button></p>' : "")+
   "</div>"+tabs("home");
  bindTabs();
  function toggle(list, x){ var i=list.indexOf(x); if (i<0) list.push(x); else list.splice(i,1); }
  function redraw(sel){ save(); home(); var el = sel && $app.querySelector(sel); if (el) el.focus({preventScroll:true}); }
  on("#go", start);
  on("[data-tense]", function(b){ toggle(S.tenses,b.dataset.tense); redraw('[data-tense="'+b.dataset.tense+'"]'); });
  on("[data-verb]", function(b){ toggle(S.offVerbs,b.dataset.verb); redraw('[data-verb="'+b.dataset.verb+'"]'); });
  on("[data-all]", function(b){
    var vs = VERBS.filter(function(v){return !!v.added===(b.dataset.all==="1")}).map(function(v){return v.inf});
    var off = vs.some(function(x){return S.offVerbs.indexOf(x)>=0});
    S.offVerbs = S.offVerbs.filter(function(x){return vs.indexOf(x)<0}).concat(off ? [] : vs);
    redraw('[data-all="'+b.dataset.all+'"]'); });
  on("[data-seg]", function(b){ S[b.dataset.seg]=b.dataset.val; redraw('[data-seg="'+b.dataset.seg+'"][data-val="'+b.dataset.val+'"]'); });
  on("[data-rule]", function(b){ tables(b.dataset.rule); window.scrollTo(0,0); });
  on("#reset", function(){ if (confirm("Reset all progress? Your settings stay. This cannot be undone.")){ state.cards={}; redraw(); } });
}

/* ---- tables ---- */
var tableTense = "pres", tableFind = "";
function tables(id){
  tableTense = id || tableTense; var t = tense(tableTense);
  $app.innerHTML = '<div class="page"><h1>Tables</h1><div class="picker">'+TENSES.map(function(x){
     return '<button class="chip" data-pick="'+x.id+'" aria-pressed="'+(x.id===t.id)+'">'+x.name+"</button>"}).join("")+"</div>"+
   '<div class="rule"><p>'+t.when+" <i>"+t.ex+'</i></p><p class="r">'+t.rule+'</p><p class="soft small"><span class="f irr"><b>Red</b></span> breaks the rule, so learn it by heart.'+(hasVoice?" Tap a form to hear it.":"")+"</p></div>"+
   '<input class="entry find" type="search" aria-label="Find a verb" placeholder="Find a verb" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" value="'+esc(tableFind)+'"><p class="soft" id="none" hidden>No verb matches.</p>'+
   VERBS.map(function(v,vi){ return '<section class="vt"><h3>'+v.inf+' <span class="soft">'+v.en+'</span></h3><div class="grid">'+[0,1,2,3,4,5].map(function(p){
      return '<button data-say="'+vi+","+p+'">'+withSubject(t.id,SUBJECTS[p][0],form(v,t.id,p))+"</button>"}).join("")+"</div></section>"}).join("")+
   "</div>"+tabs("tables");
  bindTabs();
  var cur = $app.querySelector('.picker [aria-pressed=true]'), pk = cur.parentNode;
  pk.scrollLeft = cur.offsetLeft - (pk.clientWidth-cur.offsetWidth)/2;
  var box = $app.querySelector(".find");
  function filter(){
    tableFind = box.value; var x = strip(tableFind.trim().toLowerCase()), any = false;
    $app.querySelectorAll(".vt").forEach(function(el,i){ var hit = strip(VERBS[i].inf).indexOf(x)>=0 || VERBS[i].en.indexOf(x)>=0; el.hidden = !hit; any = any||hit; });
    document.getElementById("none").hidden = any;
  }
  box.addEventListener("input", filter); filter();
  on("[data-pick]", function(b){ tables(b.dataset.pick); });
  on("[data-say]", function(b){ var x=b.dataset.say.split(","), p=+x[1]; say(full(t.id,SUBJECTS[p][0],plain(form(VERBS[x[0]],t.id,p).show))); });
}

/* ---- a round ---- */
var run;
function start(){
  run = {qs:round(state.settings, state.cards, 10, Date.now()), i:0, marks:[]};
  run.n = run.qs.length;
  window.scrollTo(0,0); ask();
}
function promptHTML(q, answered, hint){
  var f = form(q.v,q.t,q.p,q.subj), gap = '<span class="gap" role="img" aria-label="gap"></span>', s;
  var open = (q.subj==="je" ? "je/j’" : q.subj)+" "+gap;
  if (q.style==="sentence"){
    s = sentence(q.v,q.t,q.subj,plain(f.show));
    var mid = answered ? (q.subj==="je"&&vowel(f.show)?"j’":q.subj+" ")+formHTML(f) : open;
    return '<p class="verb"><b>'+q.v.inf+'</b> <span class="soft">'+q.v.en+"</span>"+(answered||hint?' <span class="tag">'+tense(q.t).name+"</span>":"")+"</p>"+
      '<p class="prompt" lang="fr">'+s.pre+mid+s.post+"</p>";
  }
  return '<p class="verb"><b>'+q.v.inf+'</b> <span class="soft">'+q.v.en+'</span> <span class="tag">'+tense(q.t).name+"</span></p>"+
    '<p class="prompt short" lang="fr">'+(answered ? withSubject(q.t,q.subj,f) : (q.t==="subj"?que("que "+open):open))+"</p>";
}
function frame(q, answered, hint, body, foot){
  var dots=""; for (var i=0;i<run.n;i++) dots += '<i class="'+(run.marks[i]||(i===run.i?"now":""))+'"></i>';
  $app.innerHTML = '<div class="quiz"><div class="top"><button id="quit" aria-label="Stop this round">×</button><div class="dots" role="img" aria-label="Question '+Math.min(run.i+1,run.n)+" of "+run.n+'">'+dots+"</div></div>"+
    '<div class="ask">'+(q.again?'<p class="soft small">Once more</p>':"")+'<div id="prompt">'+promptHTML(q,answered,hint)+"</div>"+(!answered&&q.style==="sentence"&&!hint?'<button class="plain" id="hint">Show the tense</button>':"")+"</div>"+
    body+'<div class="foot">'+(foot||"")+"</div></div>";
  on("#quit", function(){ if (run.marks.length) finish(); else home(); });
  on("#hint", function(b){ q.hint=true; document.getElementById("prompt").innerHTML=promptHTML(q,false,true); b.remove(); var e=$app.querySelector(".entry"); if (e) e.focus(); });
}
function ask(){
  var q = run.qs[run.i];
  if (q.type==="choose"){
    frame(q,false,false,'<div class="opts" lang="fr">'+q.options.map(function(o){return '<button class="opt">'+o+"</button>"}).join("")+"</div>");
    on(".opt", function(b){ var r = check(q,b.textContent); done(q, r, b.textContent); });
  } else {
    frame(q,false,false,'<form><input class="entry" lang="fr" aria-label="Your answer" placeholder="Type the verb form" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="go">'+
      '<div class="keys">'+["é","è","ê","û","’"].map(function(c){return '<button type="button" data-ch="'+c+'">'+c+"</button>"}).join("")+"</div>"+
      '<p class="nudge" role="status" hidden></p><button class="primary">Check</button><button type="button" class="plain" id="skip" style="text-align:center">I don’t know</button></form>');
    var input = $app.querySelector(".entry");
    input.focus();                                   // same tap as "Next", so iOS opens the keyboard
    $app.querySelectorAll("[data-ch]").forEach(function(b){
      b.addEventListener("pointerdown", function(e){ e.preventDefault(); });
      b.addEventListener("click", function(){ input.setRangeText(b.dataset.ch, input.selectionStart, input.selectionEnd, "end"); input.focus(); });
    });
    on("#skip", function(){ done(q,{result:"wrong",why:"",skipped:true}); });
    $app.querySelector("form").addEventListener("submit", function(e){
      e.preventDefault();
      if (!input.value.trim()) return input.focus();
      var r = check(q,input.value);
      /* In a sentence the tense can be debatable, so a real form in another tense gets one free retry. */
      if (r.otherTense && q.style==="sentence" && !q.nudged){
        q.nudged = true;
        var n = $app.querySelector(".nudge"); n.hidden=false;
        n.textContent = "That’s the "+tense(r.otherTense).name.toLowerCase()+". This sentence calls for another tense. Try again.";
        return input.select();
      }
      done(q, r, input.value);
    });
  }
}
function done(q, r, given){
  var f = form(q.v,q.t,q.p,q.subj), body = "", t = tense(q.t);
  if (q.type==="choose") body = '<div class="opts" lang="fr">'+q.options.filter(function(o){return o===given||o===f.show}).map(function(o){
    return '<button disabled class="opt '+(o===f.show?"yes":"no")+'">'+o+"<small lang=\"en\">"+(o===f.show?"Correct":"Your answer")+"</small></button>"}).join("")+"</div><br>";
  var title = r.result==="right" ? "Correct" : r.result==="accent" ? "Almost: check the accents" : r.skipped ? "Here it is" : "Not quite";
  var lines = [];
  if (given && q.type==="type" && r.result!=="right") lines.push("You typed <b>"+esc(given.trim())+"</b>. "+(r.why||""));
  else if (r.why) lines.push(r.why);
  lines.push(explain(q.v,q.t,q.p,q.subj));
  if (q.style==="sentence") lines.push('<span class="soft">'+t.name+": "+t.when[0].toLowerCase()+t.when.slice(1)+"</span>");
  body += '<div class="fb '+r.result+'" role="status"><h3>'+title+"</h3>"+lines.map(function(l){return "<p>"+l+"</p>"}).join("")+
    (hasVoice?'<button class="hear" id="hear">'+EAR+"Listen</button>":"")+"</div>";
  record(q,r.result);
  frame(q,true,true,body, '<button class="primary" id="next">Next</button>');
  window.scrollTo(0,0);
  on("#hear", function(){ say(q.style==="sentence" ? sentence(q.v,q.t,q.subj,plain(f.show)).text : full(q.t,q.subj,plain(f.show))); });
  on("#next", next); $app.querySelector("#next").focus({preventScroll:true});
}
function record(q, result){
  if (!q.again){
    var k = key(q.t,q.v,q.p);
    state.cards[k] = grade(state.cards[k], result, Date.now()); save();
    run.marks[run.i] = result;
    if (result==="wrong") run.qs.push(Object.assign({}, q, {again:true, nudged:false, options:q.options&&shuffle(q.options.slice())}));
  }
}
function next(){ run.i++; run.i<run.qs.length ? ask() : finish(); }

function finish(){
  var good = run.marks.filter(function(m){return m!=="wrong"}).length, n = run.marks.length;
  var missed = run.qs.slice(0,n).filter(function(q,i){return run.marks[i]==="wrong"});
  $app.innerHTML = '<div class="page"><h1>'+good+" of "+n+" right</h1>"+
    (missed.length ? '<h2>To review</h2><div class="list">'+missed.map(function(q,i){
      return '<div class="missed"><div><span class="w" lang="fr">'+withSubject(q.t,q.subj,form(q.v,q.t,q.p,q.subj))+'</span><br><span class="soft small">'+q.v.inf+", "+tense(q.t).name.toLowerCase()+"</span></div>"+
       (hasVoice?'<button class="icon" data-m="'+i+'" aria-label="Listen">'+EAR+"</button>":"")+"</div>"}).join("")+'</div><p class="note soft small">These come back first in your next round.</p>'
      : '<p class="soft" style="margin:8px 0 24px">No misses. These forms come back in a few hours or days, to check they stick.</p>')+
    '<div class="row"><button class="second" id="home">Done</button><button class="primary" id="more">10 more</button></div></div>';
  window.scrollTo(0,0);
  on("#home", home); on("#more", start);
  on("[data-m]", function(b){ var q=missed[b.dataset.m]; say(full(q.t,q.subj,plain(form(q.v,q.t,q.p,q.subj).show))); });
}

home();
if ("serviceWorker" in navigator && /^http/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(function(){});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
