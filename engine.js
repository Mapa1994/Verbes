/* Forms, checking and scheduling. No screen code in here. */
var TENSES = [
 {id:"pres", name:"Présent", en:"present", when:"What happens now, habits, general facts, and actions still going on with depuis.", ex:"J’habite ici depuis deux ans.",
  rule:"Drop -er / -ir / -re and add:\n-er: -e, -es, -e, -ons, -ez, -ent\n-ir: -is, -is, -it, -issons, -issez, -issent\n-re: -s, -s, –, -ons, -ez, -ent"},
 {id:"pc", name:"Passé composé", en:"completed past", when:"A finished, one-off action or a sequence of events.", ex:"Hier, j’ai fini à 18 h, puis je suis allé au cinéma.",
  rule:"Present of avoir + past participle: -er → -é, -ir → -i, -re → -u.\nVerbs of movement such as aller and venir take être, and the participle agrees with the subject (elle est allée)."},
 {id:"imp", name:"Imparfait", en:"background past", when:"Description, habit or an action in progress in the past.", ex:"Je dormais quand tu as appelé.",
  rule:"Present nous form without -ons, then add:\n-ais, -ais, -ait, -ions, -iez, -aient"},
 {id:"fut", name:"Futur simple", en:"future", when:"Predictions, promises, plans further ahead.", ex:"Un jour, je parlerai bien français.",
  rule:"Infinitive (-re verbs drop the final -e), then add:\n-ai, -as, -a, -ons, -ez, -ont"},
 {id:"cond", name:"Conditionnel présent", en:"would", when:"Polite requests, wishes, advice, and results after si + imparfait.", ex:"Si j’avais le temps, je viendrais.",
  rule:"Futur simple stem + imparfait endings:\n-ais, -ais, -ait, -ions, -iez, -aient"},
 {id:"subj", name:"Subjonctif présent", en:"after certain “que” phrases", when:"After necessity, wish, emotion or doubt + que. Not after je pense que or j’espère que.", ex:"Il faut que tu viennes.",
  rule:"Present ils form without -ent, then add -e, -es, -e, -ent.\nFor nous and vous, use the imparfait form."}
];
var PERSONS = ["je","tu","il","nous","vous","ils"];
var SUBJECTS = [["je"],["tu"],["il","elle","on"],["nous"],["vous"],["ils","elles"]];
var END = {
 er:["e","es","e","ons","ez","ent"], ir:["is","is","it","issons","issez","issent"], re:["s","s","","ons","ez","ent"],
 imp:["ais","ais","ait","ions","iez","aient"], fut:["ai","as","a","ons","ez","ont"], subj:["e","es","e","","","ent"]
};
var AUX = { avoir:["ai","as","a","avons","avez","ont"], "être":["suis","es","est","sommes","êtes","sont"] };

function presentRule(v){
  if (/oir$/.test(v.inf)) return null;            // -oir verbs follow no general rule
  var s = v.inf.slice(0,-2), e = END[v.inf.slice(-2)];
  return e ? e.map(function(x){return s+x}) : null;
}
/* What the rule on the sheet would give. A form that differs is irregular. */
function ruleForm(v, t, p){
  var pres = v.pres.split(" ");
  if (t==="pres"){ var r = presentRule(v); return r && r[p]; }
  if (t==="imp") return pres[3].replace(/ons$/,"") + END.imp[p];
  if (t==="fut" || t==="cond") return v.inf.replace(/e$/,"") + (t==="fut"?END.fut:END.imp)[p];
  if (t==="subj") return p===3||p===4 ? impStem(v,p)+END.imp[p] : /ent$/.test(pres[5]) ? pres[5].slice(0,-3)+END.subj[p] : null;
  return null;
}
/* The imparfait stem: mange- and commenç- lose the extra letter before i. */
function impStem(v, p){ return p===3||p===4 ? v.imp.replace(/ge$/,"g").replace(/ç$/,"c") : v.imp; }
function rulePP(v){ return /oir$/.test(v.inf) ? null : v.inf.slice(0,-2) + {er:"é",ir:"i",re:"u"}[v.inf.slice(-2)]; }

/* Participle endings that are right for a subject, être verbs only. */
var AGREE = { je:["","e"], tu:["","e"], il:[""], elle:["e"], on:["","e","s","es"], nous:["s","es"], vous:["","e","s","es"], ils:["s"], elles:["es"] };
var AGREE_SHOW = { je:"(e)", tu:"(e)", il:"", elle:"e", on:"(e)(s)", nous:"(e)s", vous:"(e)(s)", ils:"s", elles:"es" };

/* One form: {show, accept[], stem, end, irregular} */
function form(v, t, p, subj){
  subj = subj || SUBJECTS[p][0];
  var stem, end, irr;
  if (t==="pc"){
    var a = AUX[v.aux||"avoir"][p];
    irr = !!v.aux || v.pp !== rulePP(v);
    if (v.aux) return {show:a+" "+v.pp+AGREE_SHOW[subj], accept:AGREE[subj].map(function(x){return a+" "+v.pp+x}), stem:a+" ", end:v.pp+AGREE_SHOW[subj], irregular:irr, aux:true, ppIrr:v.pp!==rulePP(v)};
    return {show:a+" "+v.pp, accept:[a+" "+v.pp], stem:a+" ", end:v.pp, irregular:irr};
  }
  if (t==="pres"||t==="subj"){
    var f = v[t].split(" ")[p], r = ruleForm(v,t,p);
    irr = f !== r;
    var e = irr ? "" : t==="pres" ? END[v.inf.slice(-2)][p] : (END.subj[p]||END.imp[p]);
    stem = f.slice(0, f.length-e.length); end = e;
    if (irr){ stem = ""; end = f; }
  } else {
    stem = t==="imp" ? impStem(v,p) : v.fut;
    end = (t==="fut"?END.fut:END.imp)[p];
    irr = stem+end !== ruleForm(v,t,p);
  }
  var acc = [stem+end];
  if (v.alt && acc[0].indexOf(v.alt[0])===0) acc.push(acc[0].replace(v.alt[0],v.alt[1]));
  return {show:stem+end, accept:acc, stem:stem, end:end, irregular:irr};
}

/* One line on how the form is built. */
function explain(v, t, p, subj){
  var f = form(v,t,p,subj), pres = v.pres.split(" ");
  if (t==="pc"){
    if (v.aux) return "Present of être + "+v.pp+". The participle agrees with the subject.";
    return "Present of avoir + "+v.pp+(f.irregular ? ". The participle is irregular." : ".");
  }
  if (f.irregular && v.note) return v.note;
  if (t==="pres") return f.irregular ? "Irregular: learn this form by heart." : v.inf+" → "+(f.stem||"")+"- + "+(f.end?"-"+f.end:"no ending");
  if (t==="imp") return f.irregular ? "Irregular stem "+v.imp+"- + -"+f.end : "nous "+pres[3]+" → "+v.imp+"- + -"+f.end;
  if (t==="fut") return f.irregular ? "Irregular stem "+v.fut+"- + -"+f.end : v.inf+" → "+v.fut+"- + -"+f.end;
  if (t==="cond") return "Same stem as the futur"+(f.irregular?" (irregular)":"")+": "+v.fut+"- + -"+f.end;
  if (f.irregular) return "Irregular: learn this form by heart.";
  if (p===3||p===4) return "Same as the imparfait: "+f.show;
  return "ils "+pres[5]+" → "+f.stem+"- + -"+f.end;
}

/* ---- text ---- */
function vowel(s){ return /^[aeiouyéèêàâîôûh]/i.test(s); }
function strip(s){ return s.normalize("NFD").replace(/[\u0300-\u036f]/g,""); }
function join(subj, f){ return subj==="je" && vowel(f) ? "j’"+f : subj+" "+f; }
function que(s){ return s.replace(/\bque (?=[ieéo])/g,"qu’"); }
/* "que nous venions" etc: the form with its subject. */
function full(t, subj, f){ var s = join(subj,f); return t==="subj" ? que("que "+s) : s; }
/* Sentence split round the gap. filled=true gives the finished text. */
function sentence(v, t, subj, f){
  var tpl = v.ex && v.ex[TENSES.findIndex(function(x){return x.id===t})];
  if (!tpl) return null;
  var i = tpl.indexOf("~ _"), pre = que(tpl.slice(0,i)+"\u0001").replace("\u0001",""), post = tpl.slice(i+3);
  if (/que $/.test(pre) && /^[ieo]/.test(subj)) pre = pre.replace(/que $/,"qu’");
  return {pre:pre, post:post, text:pre+join(subj,f)+post};
}
function plain(f){ return f.replace(/\(e\)\(s\)|\(e\)/g,""); }

/* ---- checking ---- */
function clean(s){
  s = s.normalize("NFC").toLowerCase().replace(/['`´]/g,"’").replace(/[.!?]/g," ").replace(/\s+/g," ").trim();
  s = s.replace(/^(que |qu’)/,"").replace(/^(je |j’ ?|tu |il |elle |on |nous |vous |ils |elles )/,"");
  return s;
}
/* result: right | accent | wrong, and why; otherTense is set when it is a real form in another tense. */
function check(q, input){
  var a = clean(input), f = form(q.v,q.t,q.p,q.subj), acc = f.accept.concat([f.show]);
  if (acc.indexOf(a)>=0) return {result:"right"};
  if (acc.map(strip).indexOf(strip(a))>=0) return {result:"accent"};
  var i, j, g;
  for (i=0;i<TENSES.length;i++){ if (TENSES[i].id===q.t) continue;
    g = form(q.v,TENSES[i].id,q.p,q.subj);
    if (g.accept.concat([g.show]).map(strip).indexOf(strip(a))>=0) return {result:"wrong", otherTense:TENSES[i].id, why:"You gave the "+TENSES[i].name.toLowerCase()+"."};
  }
  if (q.t==="pc"){
    var w = a.split(" "), av = AUX.avoir[q.p], et = AUX["être"][q.p], base = strip(q.v.pp);
    var ppOK = w[1] && strip(w[1]).replace(/^(.*?)(e?s?)$/,"$1")!=="" && [base,base+"e",base+"s",base+"es"].indexOf(strip(w[1]))>=0;
    if (ppOK && q.v.aux && w[0]===et) return {result:"wrong", why:"Right verb, but the participle has to agree with "+q.subj+"."};
    if (ppOK && q.v.aux && w[0]===av) return {result:"wrong", why:q.v.inf[0].toUpperCase()+q.v.inf.slice(1)+" takes être here, not avoir."};
    if (ppOK && !q.v.aux && w[0]===et) return {result:"wrong", why:q.v.inf[0].toUpperCase()+q.v.inf.slice(1)+" takes avoir here, not être."};
  }
  for (i=0;i<6;i++) if (i!==q.p) for (j=0;j<SUBJECTS[i].length;j++){
    g = form(q.v,q.t,i,SUBJECTS[i][j]);
    if (g.accept.map(strip).indexOf(strip(a))>=0) return {result:"wrong", why:"That form goes with "+SUBJECTS[i].join(" / ")+"."};
  }
  return {result:"wrong", why:""};
}

/* ---- questions ---- */
function rnd(n){ return Math.floor(Math.random()*n); }
function shuffle(a){ for (var i=a.length-1;i>0;i--){ var j=rnd(i+1),x=a[i]; a[i]=a[j]; a[j]=x; } return a; }

function choices(q){
  var right = form(q.v,q.t,q.p,q.subj), ok = right.accept.concat([right.show]), near=[], far=[];
  function add(list, s){ if (ok.indexOf(s)<0 && near.indexOf(s)<0 && far.indexOf(s)<0) list.push(s); }
  if (q.t==="pc"){
    add(near, AUX[q.v.aux?"avoir":"être"][q.p]+" "+q.v.pp);
    if (q.v.aux && /^(elle|ils|elles)$/.test(q.subj)) add(near, AUX["être"][q.p]+" "+q.v.pp+(q.subj==="elles"?"s":""));
  }
  TENSES.forEach(function(t){
    if (t.id===q.t) return;
    if (q.style==="sentence" && q.t==="fut" && t.id==="pres") return;  // "Demain, je viens" is fine too
    add(near, form(q.v,t.id,q.p,q.subj).show);
  });
  for (var i=0;i<6;i++) if (i!==q.p) add(far, form(q.v,q.t,i).show);
  shuffle(near); shuffle(far);
  var nNear = q.style==="sentence" ? 2 : 1, out = near.slice(0,nNear).concat(far.slice(0,3-nNear));
  near.slice(nNear).concat(far.slice(3-nNear)).forEach(function(s){ if (out.length<3) out.push(s); });
  return shuffle(out.concat([right.show]));
}

/* Spaced repetition: box 0 = new or missed, 5 = solid. */
var HOUR = 3600e3, GAPS = [0, 4*HOUR, 24*HOUR, 72*HOUR, 168*HOUR, 504*HOUR], SOLID = 3;
function grade(card, result, now){
  card = card || {b:0,n:0,w:0,d:0};
  card.n++;
  if (result==="right") card.b = Math.min(5, card.b+1);
  else if (result==="wrong"){ card.b = 0; card.w++; }
  card.d = result==="wrong" ? 0 : now + (result==="accent" ? GAPS[1] : GAPS[card.b]);   // missed forms go to the front
  return card;
}
function key(t,v,p){ return t+"|"+v.inf+"|"+p; }

function pickType(mode, box){
  var r = Math.random();
  if (mode==="type") return "type";
  if (mode==="choose") return "choose";
  return r < (box===0 ? .65 : box===1 ? .4 : .2) ? "choose" : "type";
}
/* Choose the next round: things due first, then new forms, irregular ones four times as likely. */
function round(settings, cards, size, now){
  var due=[], fresh=[], later=[];
  VERBS.forEach(function(v){ if (settings.offVerbs.indexOf(v.inf)>=0) return;
    settings.tenses.forEach(function(t){ for (var p=0;p<6;p++){
      var c = cards[key(t,v,p)], it = {v:v,t:t,p:p,c:c};
      if (!c){ it.s = Math.pow(Math.random(), 1/(form(v,t,p).irregular?4:1)); fresh.push(it); }
      else if (c.d<=now) due.push(it); else later.push(it);
    }});
  });
  due.sort(function(a,b){ return a.c.d-b.c.d; });
  fresh.sort(function(a,b){ return b.s-a.s; });
  later.sort(function(a,b){ return a.c.d-b.c.d; });
  var out=[], used={};
  function take(list, n, strict){ for (var i=0;i<list.length && n>0;i++){ var it=list[i], k=it.t+it.v.inf;
    if (out.indexOf(it)>=0 || (strict && used[k])) continue; used[k]=1; out.push(it); n--; } }
  // fewer new forms while reviews are piling up
  take(due, size-(due.length>=2*size ? 1 : 3), true);
  take(fresh, size-out.length, true);
  [due,fresh,later].forEach(function(l){ take(l, size-out.length, true); });
  [due,fresh,later].forEach(function(l){ take(l, size-out.length, false); });
  return shuffle(out).map(function(it){ return question(it.v,it.t,it.p,settings,it.c); });
}
function question(v,t,p,settings,card){
  var q = {v:v,t:t,p:p, subj:SUBJECTS[p][rnd(SUBJECTS[p].length)]};
  q.style = v.ex && (settings.style==="sentence" || settings.style==="mix" && Math.random()<.5) ? "sentence" : "form";
  q.type = pickType(settings.mode, card?card.b:0);
  if (q.type==="choose") q.options = choices(q);
  return q;
}
