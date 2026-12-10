localStorage.removeItem("monBudgetGoogleOAuthClientId");
const $=id=>document.getElementById(id);
const STORE="monBudgetDataV1", PINKEY="monBudgetPinHashV1", PINENABLED="monBudgetPinEnabledV1", REMINDER="monBudgetBackupReminderV1", LASTBACKUP="monBudgetLastBackupV1";
const today=()=>new Date().toISOString().slice(0,10);
const monthKey=d=>d.slice(0,7);
const fmt=n=>Number(n||0).toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
const defaultMonth=()=>({start:0,weekly:0,pleasure:0,goal:0,expenses:[],pleasures:[],bills:[]});
let data=load(), current=monthKey(today()), pinHash=localStorage.getItem(PINKEY);
function load(){try{return JSON.parse(localStorage.getItem(STORE))||{months:{}}}catch{return {months:{}}}}
function save(){localStorage.setItem(STORE,JSON.stringify(data))}
function month(){if(!data.months[current])data.months[current]=defaultMonth();return data.months[current]}
function dateLabel(s){return new Date(s+"T12:00:00").toLocaleDateString("fr-FR",{day:"2-digit",month:"short"})}
function weekStart(s){let d=new Date(s+"T12:00:00"),day=(d.getDay()+6)%7;d.setDate(d.getDate()-day);return d.toISOString().slice(0,10)}
function isoLocal(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
function renderWeekly(m){
 const [year,monthNo]=current.split("-").map(Number);
 const first=new Date(year,monthNo-1,1,12), last=new Date(year,monthNo,0,12);
 const cursor=new Date(first), offset=(cursor.getDay()+6)%7;
 cursor.setDate(cursor.getDate()-offset);
 const totals={};
 m.expenses.forEach(x=>{const key=weekStart(x.date);totals[key]=(totals[key]||0)+Number(x.amount||0)});
 const rows=[];
 while(cursor<=last){
  const start=new Date(cursor), end=new Date(cursor);end.setDate(end.getDate()+6);
  const visibleStart=start<first?first:start, visibleEnd=end>last?last:end;
  const key=isoLocal(start), total=totals[key]||0, remaining=m.weekly-total;
  const pct=m.weekly>0?Math.min(100,total/m.weekly*100):0;
  const over=m.weekly>0&&remaining<0;
  rows.push(`<div class="week-row">
   <div class="week-top"><div><strong>Semaine ${rows.length+1}</strong><small>${dateLabel(isoLocal(visibleStart))} – ${dateLabel(isoLocal(visibleEnd))}</small></div><b class="week-spent">${fmt(total)}</b></div>
   <div class="week-track"><span class="${over?"over":""}" style="width:${pct}%"></span></div>
   <div class="week-bottom"><span>${m.weekly>0?"Budget : "+fmt(m.weekly):"Budget hebdomadaire à renseigner"}</span><strong class="${over?"over-text":""}">${m.weekly>0?(over?"Dépassé de "+fmt(Math.abs(remaining)):"Reste "+fmt(remaining)):"—"}</strong></div>
  </div>`);
  cursor.setDate(cursor.getDate()+7);
 }
 $("weekly-breakdown").innerHTML=rows.join("");
}
function render(){
 const lastBackup=localStorage.getItem(LASTBACKUP);$("backup-last").textContent=lastBackup?"Dernière sauvegarde créée : "+new Date(lastBackup).toLocaleString("fr-FR"):"Aucune sauvegarde enregistrée sur cet appareil.";
 const m=month(),spent=m.expenses.reduce((a,x)=>a+Number(x.amount),0),left=m.start-spent;
 $("month-label").textContent=new Date(current+"-02T12:00:00").toLocaleDateString("fr-FR",{month:"long",year:"numeric"});
 $("monthly-left").textContent=m.start?fmt(left):"À renseigner";$("monthly-start").textContent=m.start?fmt(m.start):"À renseigner";$("monthly-spent").textContent=fmt(spent);
 $("monthly-progress").style.width=Math.max(0,Math.min(100,m.start?left/m.start*100:0))+"%";
 renderWeekly(m);
 const ws=weekStart(today()),we=m.expenses.filter(x=>weekStart(x.date)===ws).reduce((a,x)=>a+Number(x.amount),0),wl=m.weekly-we;
 $("weekly-left").textContent=m.weekly?fmt(wl):"À renseigner";$("weekly-limit").textContent=m.weekly?fmt(m.weekly):"À renseigner";
 $("pleasure-total").textContent=m.pleasure?fmt(m.pleasures.reduce((a,x)=>a+x.amount,0)):"À renseigner";
 $("expense-count").textContent=m.expenses.length;
 $("expense-list").innerHTML=m.expenses.length?m.expenses.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>`<div class="expense-row"><div class="expense-desc"><strong>${esc(x.name)}</strong><small>${dateLabel(x.date)}</small></div><span class="expense-price">− ${fmt(x.amount)}</span><button class="delete" data-del="${x.id}" aria-label="Supprimer">×</button></div>`).join(""):'<div class="list-empty">Aucune dépense enregistrée.</div>';
 $("pleasure-list").innerHTML=m.pleasures.length?m.pleasures.map(x=>`<div class="simple-row"><div class="expense-desc"><strong>Transfert compte plaisirs</strong><small>${dateLabel(x.date)}</small></div><b>${fmt(x.amount)}</b><button class="delete" data-pdel="${x.id}">×</button></div>`).join(""):'<div class="muted">Aucun transfert enregistré ce mois.</div>';
 $("bill-list").innerHTML=m.bills.length?m.bills.map(b=>`<div class="bill-row"><span class="bill-name">${esc(b.name)}</span><span class="bill-amount">${b.amount?fmt(b.amount):"—"}</span><input type="checkbox" data-bill="${b.id}" ${b.paid?"checked":""} aria-label="Cocher le prélèvement ${esc(b.name)}"><button class="delete" data-bdel="${b.id}" aria-label="Supprimer ${esc(b.name)}">×</button></div>`).join(""):'<div class="muted">Ajoute tes prélèvements pour suivre leur paiement.</div>';
 $("goal-status").textContent=m.goal?(left>=m.goal?"Objectif atteint !":"Objectif à préserver"):"Objectif à définir";$("goal-detail").textContent=m.goal?(left>=m.goal?`Tu as ${fmt(left-m.goal)} au-dessus de ton objectif.`:`Il manque ${fmt(m.goal-left)} pour atteindre ton objectif.`):"Renseigne ton objectif dans les réglages.";
 $("goal-ring").textContent=(m.goal?Math.max(0,Math.min(100,Math.round(left/m.goal*100))):0)+"%";
 $("setting-monthly").value=m.start||"";$("setting-weekly").value=m.weekly||"";$("setting-pleasure").value=m.pleasure||"";$("setting-goal").value=m.goal||"";$("pleasure-amount").value=m.pleasure||"";$("pin-enabled").checked=!!pinHash && localStorage.getItem(PINENABLED)!=="false";
 const reminder=getReminder();$("backup-reminder-enabled").checked=reminder.enabled;$("backup-reminder-time").value=reminder.time;$("backup-reminder-frequency").value=reminder.frequency;$("backup-reminder-weekday").value=String(reminder.weekday);$("backup-reminder-monthday").value=String(reminder.monthday);updateReminderDayFields();
 $("expense-date").value=today();
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("expense-form").addEventListener("submit",e=>{e.preventDefault();let m=month(),amount=Number($("expense-amount").value);if(amount<=0)return;m.expenses.push({id:crypto.randomUUID(),name:$("expense-name").value.trim(),amount,date:$("expense-date").value||today()});save();$("expense-name").value="";$("expense-amount").value="";render()});
$("expense-list").addEventListener("click",e=>{let id=e.target.dataset.del;if(id){month().expenses=month().expenses.filter(x=>x.id!==id);save();render()}});
$("add-pleasure").onclick=()=>{let amount=Number($("pleasure-amount").value);if(amount<=0)return;month().pleasures.push({id:crypto.randomUUID(),amount,date:today()});save();render()};
$("pleasure-list").addEventListener("click",e=>{let id=e.target.dataset.pdel;if(id){month().pleasures=month().pleasures.filter(x=>x.id!==id);save();render()}});
$("add-bill").onclick=()=>$("bill-dialog").showModal();
$("bill-create").onclick=e=>{e.preventDefault();let name=$("bill-name").value.trim();if(!name)return;month().bills.push({id:crypto.randomUUID(),name,amount:Number($("bill-value").value)||0,paid:false});$("bill-dialog").close();$("bill-name").value="";$("bill-value").value="";save();render()};
$("bill-list").addEventListener("change",e=>{let id=e.target.dataset.bill;if(id){let b=month().bills.find(x=>x.id===id);if(b)b.paid=e.target.checked;save();render()}});
$("bill-list").addEventListener("click",e=>{let id=e.target.dataset.bdel;if(id){month().bills=month().bills.filter(x=>x.id!==id);save();render()}});
function getReminder(){try{return Object.assign({enabled:false,time:"09:00",frequency:"monthly",weekday:0,monthday:1,lastNotified:""},JSON.parse(localStorage.getItem(REMINDER)||"{}"))}catch{return {enabled:false,time:"09:00",frequency:"monthly",weekday:0,monthday:1,lastNotified:""}}}
function updateReminderDayFields(){const weekly=$("backup-reminder-frequency").value==="weekly";$("reminder-weekday-wrap").hidden=!weekly;$("reminder-monthday-wrap").hidden=weekly}
async function requestNotificationPermission(){if(!("Notification" in window))return "unsupported";if(Notification.permission==="granted")return "granted";if(Notification.permission==="denied")return "denied";try{return await Notification.requestPermission()}catch{return "denied"}}
async function checkBackupReminder(){const r=getReminder();if(!r.enabled||!("Notification" in window)||Notification.permission!=="granted")return;const now=new Date(),[hh,mm]=(r.time||"09:00").split(":").map(Number);if(now.getHours()<hh||(now.getHours()===hh&&now.getMinutes()<mm))return;let key,due=false;if(r.frequency==="weekly"){const target=Number(r.weekday??0);due=now.getDay()===target;const monday=new Date(now);monday.setDate(now.getDate()-((now.getDay()+6)%7));key=`W-${monday.getFullYear()}-${String(monday.getMonth()+1).padStart(2,"0")}-${String(monday.getDate()).padStart(2,"0")}`}else{due=now.getDate()===Number(r.monthday||1);key=`M-${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`}if(due&&r.lastNotified!==key){try{if("serviceWorker" in navigator){const reg=await navigator.serviceWorker.ready;await reg.showNotification("Mon Budget — rappel de sauvegarde",{body:"Pense à exporter une sauvegarde chiffrée de tes données."})}else{new Notification("Mon Budget — rappel de sauvegarde",{body:"Pense à exporter une sauvegarde chiffrée de tes données."})}r.lastNotified=key;localStorage.setItem(REMINDER,JSON.stringify(r))}catch{}}}
$("backup-reminder-enabled").addEventListener("change",async e=>{const r=getReminder();if(e.target.checked){const permission=await requestNotificationPermission();if(permission!=="granted"){e.target.checked=false;$("notification-status").textContent=permission==="unsupported"?"Les notifications ne sont pas prises en charge par ce navigateur.":"Autorisation refusée. Active les notifications pour Chrome dans les paramètres Android.";return}r.enabled=true;$("notification-status").textContent="Notifications autorisées. Le rappel sera envoyé au jour choisi si l’application est ouverte."}else{r.enabled=false;$("notification-status").textContent="Rappel de sauvegarde désactivé."}localStorage.setItem(REMINDER,JSON.stringify(r));});
$("backup-reminder-frequency").addEventListener("change",updateReminderDayFields);
for(const id of ["backup-reminder-time","backup-reminder-weekday","backup-reminder-monthday"]){$(id).addEventListener("change",()=>{const r=getReminder();r.time=$("backup-reminder-time").value||"09:00";r.frequency=$("backup-reminder-frequency").value;r.weekday=Number($("backup-reminder-weekday").value);r.monthday=Number($("backup-reminder-monthday").value);r.lastNotified="";localStorage.setItem(REMINDER,JSON.stringify(r))})}
$("save-settings").onclick=async()=>{let m=month();m.start=Number($("setting-monthly").value)||0;m.weekly=Number($("setting-weekly").value)||0;m.pleasure=Number($("setting-pleasure").value)||0;m.goal=Number($("setting-goal").value)||0;
 const wantsPin=$("pin-enabled").checked, currentlyEnabled=!!pinHash && localStorage.getItem(PINENABLED)!=="false";
 if(wantsPin && !pinHash){$("pin-dialog").showModal();$("pin-msg").textContent="Configure un code PIN pour activer le verrouillage.";save();render();return}
 if(wantsPin!==currentlyEnabled && pinHash){const p=prompt("Confirme ton code PIN actuel pour modifier le verrouillage :");if(p===null){$("pin-enabled").checked=currentlyEnabled;return}if(await hashPin(p)!==pinHash){alert("Code PIN incorrect. Le réglage n’a pas été modifié.");$("pin-enabled").checked=currentlyEnabled;return}}
 localStorage.setItem(PINENABLED,wantsPin?"true":"false");const reminder=getReminder();reminder.enabled=$("backup-reminder-enabled").checked;reminder.time=$("backup-reminder-time").value||"09:00";reminder.frequency=$("backup-reminder-frequency").value;reminder.weekday=Number($("backup-reminder-weekday").value);reminder.monthday=Number($("backup-reminder-monthday").value);localStorage.setItem(REMINDER,JSON.stringify(reminder));save();render();alert("Réglages enregistrés.")};
function shiftMonth(delta){let d=new Date(current+"-15T12:00:00");d.setMonth(d.getMonth()+delta);current=monthKey(d.toISOString().slice(0,10));month();save();render()}
$("prev-month").onclick=()=>shiftMonth(-1);$("next-month").onclick=()=>shiftMonth(1);
$("settings-open").onclick=()=>$("setting-monthly").scrollIntoView({behavior:"smooth"});
// Navigation : l’onglet Mes prélèvements est une vue séparée.
document.querySelectorAll(".bottom-nav [data-nav]").forEach(link=>link.addEventListener("click",e=>{
 e.preventDefault();const view=link.dataset.nav;
 document.querySelectorAll(".bottom-nav [data-nav]").forEach(a=>a.classList.toggle("active",a===link));
 const bills=view==="bills";$("home-view").classList.toggle("hidden",bills);$("bills-view").classList.toggle("hidden",!bills);
 if(!bills){const target=view==="expenses"?$("expense-form"):view==="backup"?$("backup"):null;if(target)target.scrollIntoView({behavior:"smooth",block:"start"});else window.scrollTo({top:0,behavior:"smooth"});}
 else window.scrollTo({top:0,behavior:"smooth"});
}));
async function hashPin(pin,salt="mon-budget-local"){let enc=new TextEncoder(),buf=await crypto.subtle.importKey("raw",enc.encode(pin),"PBKDF2",false,["deriveBits"]);let bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(salt),iterations:150000,hash:"SHA-256"},buf,256);return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,"0")).join("")}
$("change-pin").onclick=()=>$("pin-dialog").showModal();
$("save-pin").onclick=async e=>{e.preventDefault();let p=$("new-pin").value,c=$("confirm-pin").value;if(!/^\d{6}$/.test(p)||p!==c){$("pin-msg").textContent="Les deux codes doivent être identiques et contenir 6 chiffres.";return}let h=await hashPin(p);localStorage.setItem(PINKEY,h);localStorage.setItem(PINENABLED,"true");pinHash=h;$("pin-dialog").close();$("new-pin").value="";$("confirm-pin").value="";$("backup-msg").textContent="Code PIN enregistré sur cet appareil.";};
async function encryptBackup(pin){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const base=await crypto.subtle.importKey("raw",new TextEncoder().encode(pin),"PBKDF2",false,["deriveKey"]);
 const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:200000,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt"]);
 const payload={version:2,exportedAt:new Date().toISOString(),data,settings:{pinEnabled:localStorage.getItem(PINENABLED)!=="false",reminder:getReminder()}};
 const plain=new TextEncoder().encode(JSON.stringify(payload));
 const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,plain);
 return {format:"MONBUDGET-ENCRYPTED-1",version:2,salt:[...salt],iv:[...iv],cipher:[...new Uint8Array(cipher)]};
}
async function makeBackupFile(){
 if(!pinHash){$("pin-dialog").showModal();$("backup-msg").textContent="Configure d'abord ton code PIN à 6 chiffres pour chiffrer la sauvegarde.";return null}
 const p=prompt("Entre ton code PIN à 6 chiffres pour chiffrer la sauvegarde :");if(!p)return null;
 if(await hashPin(p)!==pinHash){alert("Code PIN incorrect.");return null}
 const obj=await encryptBackup(p),blob=new Blob([JSON.stringify(obj)],{type:"application/octet-stream"});
 const filename="mon-budget-"+today()+".mbak";
 return {blob,filename};
}
function markBackupCreated(){localStorage.setItem(LASTBACKUP,new Date().toISOString());render()}
function downloadBackup(file){const url=URL.createObjectURL(file.blob),a=document.createElement("a");a.href=url;a.download=file.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);markBackupCreated()}
$("backup").onclick=async()=>{try{const file=await makeBackupFile();if(!file)return;downloadBackup(file);$("backup-msg").textContent="Sauvegarde chiffrée créée sur ton téléphone. Pense à copier le fichier sur un support personnel sûr."}catch(err){console.error(err);alert("La sauvegarde n'a pas pu être créée. Vérifie que le navigateur autorise le stockage et le téléchargement.")}};

$("restore-file").onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  const obj=JSON.parse(await f.text());if(obj.format!=="MONBUDGET-ENCRYPTED-1"||!Array.isArray(obj.salt)||!Array.isArray(obj.iv)||!Array.isArray(obj.cipher))throw Error("format");
  const p=prompt("Entre le code PIN utilisé pour cette sauvegarde :");if(!p)return;
  const salt=new Uint8Array(obj.salt),iv=new Uint8Array(obj.iv),cipher=new Uint8Array(obj.cipher);
  if(salt.length!==16||iv.length!==12||cipher.length<17)throw Error("corrupt");
  const base=await crypto.subtle.importKey("raw",new TextEncoder().encode(p),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:200000,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["decrypt"]);
  const restored=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv},key,cipher)));
  if(!restored.data||typeof restored.data.months!=="object"||Array.isArray(restored.data.months))throw Error("data");
  if(!confirm("Restaurer cette sauvegarde et remplacer les données présentes sur cet appareil ? Fais une sauvegarde actuelle avant de continuer."))return;
  data=restored.data;save();
  const h=await hashPin(p);localStorage.setItem(PINKEY,h);pinHash=h;
  if(restored.settings){localStorage.setItem(PINENABLED,restored.settings.pinEnabled===false?"false":"true");if(restored.settings.reminder)localStorage.setItem(REMINDER,JSON.stringify(restored.settings.reminder));}
  localStorage.setItem(LASTBACKUP,restored.exportedAt||new Date().toISOString());
  current=monthKey(today());render();
  $("backup-msg").textContent="Sauvegarde restaurée. Données et réglages inclus dans ce fichier.";
 }catch(err){console.error(err);alert("Restauration impossible : fichier invalide ou code PIN incorrect. Aucune donnée n'a été remplacée.")}
 finally{e.target.value=""}
};
function lockIfNeeded(){if(!pinHash || localStorage.getItem(PINENABLED)==="false")return;$("lock").classList.remove("hidden")}
$("unlock-btn").onclick=async()=>{let p=$("pin-entry").value;if(await hashPin(p)!==pinHash){$("lock-msg").textContent="Code incorrect.";return}$("lock").classList.add("hidden");$("pin-entry").value=""};
if("serviceWorker" in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});
render();lockIfNeeded();checkBackupReminder();setInterval(checkBackupReminder,30000);
