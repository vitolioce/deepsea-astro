import {useEffect,useMemo,useRef,useState} from 'react';
import type {ChangeEvent, ReactNode, TouchEvent} from 'react';
import type {PDFDocumentProxy, RenderTask} from 'pdfjs-dist';
import {cards,factions,raidFactions,captainCanLead,isRaidFaction,matchesFaction} from '../data/catalog';
import type {Faction} from '../data/catalog';
import crops from '../data/crops.json';
import type {Card} from '../data/catalog';
import {copy,formatNumber,kindLabels,factionLabel,LANGUAGE_KEY,LANGUAGES,isLanguage} from '../data/i18n.ts';
import type {Language} from '../data/i18n.ts';
import {initial,LIMIT,quantity,fleet,listMode,canAddCard,canUseRaid} from '../data/raid';
import RaidOverview from './RaidOverview';
import type {List,ListMode} from '../data/raid';

const BISHOK_STORE='https://www.myminifactory.com/profile/Bishok/store?categories=3691';
const KEY='deepsea.raid.v1';
const THEME_KEY='deepsea.theme.v1';
type Theme='light'|'dark';
type Tab='catalogo'|'lista'|'archivio';
const HOME_TAB:Tab='archivio';
const selectable=Object.entries(raidFactions);
const sorted=[...cards].sort((a,b)=>a.name.localeCompare(b.name));
const normalize=(v:string)=>v.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
function listValid(x:unknown):x is List {
 if(!x||typeof x!=='object')return false;
 const a=x as List;
 return (a.mode===undefined||a.mode==='raid'||a.mode==='frenzy')&&typeof a.id==='string'&&typeof a.name==='string'&&selectable.some(([id])=>id===a.faction)&&
 (a.captain===null||typeof a.captain==='string')&&(a.mate===null||typeof a.mate==='string')&&
 a.units!=null&&typeof a.units==='object'&&!Array.isArray(a.units)&&Object.entries(a.units).every(([id,n])=>cards.some(c=>c.id===id)&&Number.isInteger(n)&&n>0&&n<=999);
}
function CardImage({card,doc,lang}:{card:Card;doc:PDFDocumentProxy;lang:Language}) {
 const ui=copy[lang];
 const ref=useRef<HTMLCanvasElement>(null);
 const [bad,setBad]=useState(false);
 const [zoom,setZoom]=useState(false);
 useEffect(()=>{
  let stopped=false; let job:RenderTask|undefined;
  const canvas=ref.current;
  if(!canvas)return;
  void doc.getPage(card.page).then(async page=>{
   if(stopped)return;
   const scale=3;
   const viewport=page.getViewport({scale});
   const [x,y,right,bottom]=crops[card.id as keyof typeof crops];
   canvas.width=Math.round((right-x)*scale);
   canvas.height=Math.round((bottom-y)*scale);
   job=page.render({canvas,viewport,transform:[1,0,0,1,-x*scale,-y*scale]});
   await job.promise;
  }).catch(()=>{if(!stopped)setBad(true);});
  return ()=>{stopped=true;job?.cancel();};
 },[card,doc]);
 return bad?<p>{ui.pdfRenderError}</p>:<div className={'art'+(zoom?' zoom':'')}><button className="ghost" type="button" onClick={()=>setZoom(!zoom)} aria-pressed={zoom}>{zoom?ui.fit:ui.zoom}</button><div className="canvas-scroll"><canvas aria-label={ui.imageAlt+card.name} role="img" ref={ref}/></div></div>;
}
function PublishedCardImage({card,fallback,lang}:{card:Card;fallback:ReactNode;lang:Language}) {
 const ui=copy[lang];
 const [failed,setFailed]=useState(false);
 const [zoom,setZoom]=useState(false);
 if(failed)return <>{fallback}</>;
 const asset=import.meta.env.BASE_URL.replace(/\/?$/, "/")+"cards/"+card.id+".webp";
 const [left,top,right,bottom]=crops[card.id as keyof typeof crops];
 return <figure className={"art"+(zoom?" zoom":"")}>
  <button className="ghost" type="button" onClick={()=>setZoom(!zoom)} aria-pressed={zoom}>{zoom?ui.fit:ui.zoom}</button>
  <div className="canvas-scroll"><img src={asset} width={Math.round((right-left)*3)} height={Math.round((bottom-top)*3)} decoding="async" alt={ui.originalAlt+card.name} onError={()=>setFailed(true)}/></div>
  <figcaption className="hint">{ui.credit}</figcaption>
 </figure>;
}
export default function Builder(){
 const [lang,setLang]=useState<Language>('en');
 const ui=copy[lang];
 const label=kindLabels(lang);
 const fmt=formatNumber(lang);
 const modes=[
  {tab:'archivio',label:ui.archive,icon:'▱'},
  {tab:'lista',label:ui.list,icon:'▤'},
  {tab:'catalogo',label:ui.catalog,icon:'⌗'},
 ] as const;
 const [tab,setTab]=useState<Tab>(HOME_TAB);
 const [draft,setDraft]=useState<List>(initial);
 const [saved,setSaved]=useState<List[]>([]);
 const [ready,setReady]=useState(false);
 const [notice,setNotice]=useState('');
 const [modeBlocked,setModeBlocked]=useState(false);
 const [storage,setStorage]=useState(true);
 const [search,setSearch]=useState('');
 const [filterFaction,setFilterFaction]=useState('');
 const [filterKind,setFilterKind]=useState('');
 const [raidOnly,setRaidOnly]=useState(false);
 const [current,setCurrent]=useState<Card|null>(null);
 const [cardSequence,setCardSequence]=useState<Card[]>([]);
 const touchStart=useRef<{id:number;x:number;y:number}|null>(null);
 const cardIndex=cardSequence.findIndex(card=>card.id===current?.id);
 const canBrowse=cardIndex>=0&&cardSequence.length>1;
 const previous=canBrowse?cardSequence[cardIndex-1]:undefined;
 const next=canBrowse?cardSequence[cardIndex+1]:undefined;
 const [pendingDelete,setPendingDelete]=useState<string|null>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 const main=useRef<HTMLElement>(null);
 const file=useRef<HTMLInputElement>(null);
 const [pdf,setPdf]=useState<PDFDocumentProxy|null>(null);
 const [pdfStatus,setPdfStatus]=useState<keyof typeof ui|null>(null);
 const opening=useRef(false);
 const [theme,setTheme]=useState<Theme>('dark');
 const [viewId,setViewId]=useState<string|null>(null);
 const viewing=tab==='archivio'?saved.find(list=>list.id===viewId):undefined;
 useEffect(()=>{
  let preferred:Language='en';
  try { const stored=localStorage.getItem(LANGUAGE_KEY);if(isLanguage(stored))preferred=stored; } catch {}
  setLang(preferred);
  document.documentElement.lang=preferred;
 },[]);
 function changeLanguage(value:Language){
  setLang(value);setNotice('');document.documentElement.lang=value;
  try {localStorage.setItem(LANGUAGE_KEY,value);} catch {}
 }
 function pickTheme(value:Theme){
  document.documentElement.dataset.theme=value;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',value==='dark'?'#0b2028':'#f4f4eb');
  setTheme(value);
 }
 useEffect(()=>{
  const media=window.matchMedia('(prefers-color-scheme: dark)');
  const sync=()=>{
   const preset=document.documentElement.dataset.themeChoice;
   pickTheme(preset==='dark'||preset==='light'?preset:media.matches?'dark':'light');
  };
  sync();media.addEventListener('change',sync);
  return ()=>media.removeEventListener('change',sync);
 },[]);
 function toggleTheme(){
  const next=theme==='dark'?'light':'dark';
  document.documentElement.dataset.themeChoice=next;
  try{localStorage.setItem(THEME_KEY,next);}catch{}
  pickTheme(next);
 }
 useEffect(()=>{
  try{
   const stored=localStorage.getItem(KEY);
   if(stored){
    const val=JSON.parse(stored);
    if(listValid(val?.draft))setDraft(val.draft);
    if(Array.isArray(val?.saved))setSaved(val.saved.filter(listValid));
   }
  }catch{setStorage(false);}
  finally{setReady(true);}
 },[]);
 useEffect(()=>{
  if(!ready)return;
  try {localStorage.setItem(KEY,JSON.stringify({draft,saved}));}
  catch{setStorage(false);}
 },[draft,saved,ready]);
 useEffect(()=>{
  const el=dialog.current;
  if(current&&el){if(!el.open)el.showModal();el.scrollTop=0;}
 },[current]);
 useEffect(()=>()=>{if(pdf)void pdf.destroy();},[pdf]);
 const mode=listMode(draft);
 const frenzy=mode==='frenzy';
 const totals=useMemo(()=>fleet(draft,cards,lang),[draft,lang]);
 const visible=useMemo(()=>sorted.filter(c=>(!search.trim()||normalize(c.name).includes(normalize(search)))&&
  (!filterFaction||matchesFaction(c,filterFaction))&&(!filterKind||c.kind===filterKind)&&(frenzy||!raidOnly||c.raidEligible)),[search,filterFaction,filterKind,raidOnly,frenzy]);
 function focusTop(){window.scrollTo(0,0);requestAnimationFrame(()=>main.current?.focus({preventScroll:true}));}
 function go(t:Tab){setTab(t);setViewId(null);focusTop();}
 function openListCard(card:Card, sequence:Card[]){setCardSequence(sequence);setCurrent(card);}
 function closeCard(){touchStart.current=null;setCardSequence([]);setCurrent(null);}
 function beginSwipe(e:TouchEvent<HTMLElement>){
  touchStart.current=null;
  if(!canBrowse||e.touches.length!==1||e.currentTarget.querySelector('.art.zoom')||
   (e.target instanceof Element&&e.target.closest('button,a,input,select,textarea')))return;
  const point=e.touches[0];
  touchStart.current={id:point.identifier,x:point.clientX,y:point.clientY};
 }
 function endSwipe(e:TouchEvent<HTMLElement>){
  const start=touchStart.current;
  touchStart.current=null;
  if(!start||e.touches.length!==0)return;
  const end=Array.from(e.changedTouches).find(point=>point.identifier===start.id);
  if(!end)return;
  const dx=end.clientX-start.x,dy=end.clientY-start.y;
  if(Math.abs(dx)<48||Math.abs(dx)<Math.abs(dy)*1.5)return;
  const neighbor=dx<0?next:previous;
  if(neighbor)setCurrent(neighbor);
 }
 function openOverview(id:string){setViewId(id);setPendingDelete(null);focusTop();}
 function openEditor(list?:List){
  setModeBlocked(false);
  if(list && list.id===draft.id){setNotice('');go('lista');return;}
  const baseline=saved.find(item=>item.id===draft.id)??initial();
  if(JSON.stringify(draft)!==JSON.stringify(baseline) && !window.confirm(ui.discard))return;
  setDraft(list??initial());setNotice('');go('lista');
 }
 function changeMode(value:ListMode){
  if(value==='raid'&&(!canUseRaid(draft,cards)||(draft.captain&&!captainCanLead(cards.find(c=>c.id===draft.captain),draft.faction)))){setModeBlocked(true);return;}
  setModeBlocked(false);
  setNotice('');
  setDraft(d=>({...d,mode:value==='raid'?undefined:value}));
 }
 function change(card:Card,delta:number) {
  if(delta>0&&!canAddCard(card,mode))return;
  setModeBlocked(false);
  setDraft(d=>{
   if(card.kind==='capitano')return {...d,captain:card.id,faction:frenzy||captainCanLead(card,d.faction)?d.faction:(card.factions.find(isRaidFaction)??d.faction)};
   const units=quantity(d.units,card.id,delta);
   return {...d,units,mate:!units[card.id]&&d.mate===card.id?null:d.mate};
  });
  setNotice(delta>0?(card.kind==='capitano'?ui.captainSelected:ui.added)+card.name:ui.removed+card.name);
 }
 function save(){
  const name=draft.name.trim()||(frenzy?ui.frenzyDefaultName:ui.defaultName)+(saved.length+1);
  const next={...draft,name,id:draft.id||crypto.randomUUID()};
  setDraft(next);setSaved(prev=>[next,...prev.filter(x=>x.id!==next.id)]);
  setNotice(storage?ui.saved:ui.memoryOnly);
 }
 async function loadPdf(e:ChangeEvent<HTMLInputElement>){
  const source=e.target.files?.[0];e.target.value='';
  if(!source||opening.current)return;
  if(source.size>120*1024*1024){setPdfStatus('pdfSize');return;}
  opening.current=true;setPdfStatus('pdfOpening');
  try{
   const [lib,worker]=await Promise.all([import('pdfjs-dist'),import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
   lib.GlobalWorkerOptions.workerSrc=worker.default;
   const job=lib.getDocument({data:new Uint8Array(await source.arrayBuffer()),useSystemFonts:true,enableXfa:false});
   let loaded:PDFDocumentProxy;
   try{loaded=await job.promise;}catch(err){await job.destroy().catch(()=>{});throw err;}
   if(loaded.numPages!==31){await loaded.destroy();setPdfStatus('pdfEdition');return;}
   setPdf(loaded);setPdfStatus('pdfReady');
  }catch{setPdfStatus('pdfOpenError');}
  finally{opening.current=false;}
 }
 const selectedCaptain=cards.find(c=>c.id===draft.captain);
 function cardStats(card:Card){
  if(card.kind==='capitano')return frenzy?'':ui.fpAvailable;
  return [card.gold===null?null:fmt.format(card.gold)+' G',card.raidEligible||card.fp>0?card.fp+' FP':null].filter(Boolean).join(' · ');
 }
 const modeControl=<div className="panel fleet-format"><label>{ui.listMode}<select className="mode-select" value={mode} onChange={e=>changeMode(e.target.value as ListMode)}><option value="raid">Raid</option><option value="frenzy">Frenzy</option></select></label><p className="hint">{frenzy?ui.frenzyHelp:ui.raidModeHelp}</p>{modeBlocked&&<p role="alert" className="hint warning">{ui.frenzySwitchBlocked}</p>}</div>;
 const unavailableLabel=(card:Card)=>card.kind==='regola'?ui.referenceOnly:ui.frenzyOnly;
 return <>
  <a className="skip" href="#content">{ui.skip}</a>
  <header className="top"><div className="top-inner"><button type="button" className="brand" onClick={()=>go(HOME_TAB)}><span className="mark" aria-hidden="true">◈</span><span>DEEPSEA<small>SECTOR AL-IX</small></span></button><div className="top-actions"><span className="mode"><span aria-hidden="true">&#9679;</span> {listMode(viewing??draft).toUpperCase()}</span><button className="ghost theme-toggle" type="button" onClick={toggleTheme} aria-label={theme==="dark"?ui.toLight:ui.toDark}><span aria-hidden="true">{theme==="dark"?"☀":"☽"}</span><span>{theme==="dark"?ui.light:ui.dark}</span></button><select className="language-select" aria-label={ui.language} value={lang} onChange={e=>changeLanguage(e.target.value as Language)}>{LANGUAGES.map(language=><option key={language} value={language} lang={language}>{language.toUpperCase()}</option>)}</select></div></div></header>
  <main id="content" className="wrap" tabIndex={-1} ref={main}>
   <p role="status" className="sr">{notice}</p>
   {!storage&&<p className="warning">{ui.notSaved}</p>}
   {tab==='catalogo'&&<>
    <div className="hero catalog-hero">
     <div><p className="eyebrow">{ui.catalogEyebrow}</p><h1>{ui.catalog}</h1><p>{ui.catalogText}</p></div>
     <a className="primary creator-link" href={BISHOK_STORE}>{ui.creatorStore}<span aria-hidden="true">&#8599;</span></a>
    </div>
    {modeControl}
    <div className="controls">
     <label className="search">{ui.search}<input type="search" value={search} placeholder={ui.searchPlaceholder} onChange={e=>setSearch(e.target.value)}/></label>
     <label>{ui.faction}<select value={filterFaction} onChange={e=>setFilterFaction(e.target.value)}><option value="">{ui.all}</option>{(Object.keys(factions) as Faction[]).map(v=><option key={v} value={v}>{factionLabel(lang,v)}</option>)}</select></label>
     <label>{ui.kind}<select value={filterKind} onChange={e=>setFilterKind(e.target.value)}><option value="">{ui.allTypes}</option>{Object.entries(label).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
    </div>
    <div className="section-head catalog-heading"><p>{visible.length} {visible.length===1?ui.card:ui.cards} · {ui.catalogSource}</p>{!frenzy&&<label className="raid-filter"><input type="checkbox" checked={raidOnly} onChange={e=>setRaidOnly(e.target.checked)}/>{ui.raidFilter}</label>}</div>
    {pdfStatus&&<p className="hint" role="status">{ui[pdfStatus]}</p>}
    {visible.length===0&&<div className="panel"><p>{ui.noResults}</p><button className="ghost" onClick={()=>{setSearch('');setFilterFaction('');setFilterKind('');setRaidOnly(false);}}>{ui.reset}</button></div>}
    <ul className="cards catalog-cards">{visible.map(card=>{
     const isCaptain=card.kind==="capitano";
     const captainSelected=isCaptain&&draft.captain===card.id;
     const count=isCaptain?0:(draft.units[card.id]??0);
     const selected=captainSelected||count>0;
     const stateId=selected?"catalog-selection-"+card.id:undefined;
     return <li className={selected?"card catalog-card is-selected":"card catalog-card"} key={card.id}>
      <button className="card-open" aria-label={ui.openCard+card.name} aria-describedby={stateId} onClick={()=>setCurrent(card)}>
       <span className="eyebrow">{label[card.kind]} <span aria-hidden="true">/</span> {card.factions.map(f=>factionLabel(lang,f)).join(" \u00b7 ")}</span>
       <span className="catalog-card-heading"><strong>{card.name}</strong>{selected&&<span className="catalog-selection" id={stateId}><span aria-hidden="true">&#10003;</span>{captainSelected?ui.catalogCaptainSelected:ui.catalogInFleet+" "+fmt.format(count)}</span>}</span>
       <span className="card-meta">{cardStats(card)}{!canAddCard(card,mode)&&<span className="reference-badge">{unavailableLabel(card)}</span>}</span>
      </button>
      {canAddCard(card,mode)&&<button className="add" aria-label={(isCaptain?ui.selectCaptain:ui.addFleet+": ")+card.name} aria-describedby={stateId} onClick={()=>change(card,1)}>{captainSelected?"\u2713":"+"}</button>}
     </li>;
    })}</ul>
   </>}
   {tab==='lista'&&<>
    <div className="hero"><p className="eyebrow">{ui.builderEyebrow}</p><h1>{frenzy?ui.frenzyTitle:ui.listTitle}</h1><p>{frenzy?ui.frenzyHelp:ui.listText}</p></div>
    {modeControl}
    <section className="totals" aria-label={ui.fleetTotals}><div><small>{ui.fleetPower}</small><strong className={!frenzy&&totals.fp>LIMIT?'over':''}>{totals.fp}<span>{!frenzy&&<> / {LIMIT}</>} FP</span></strong></div><div><small>{ui.goldLabel}</small><strong>{fmt.format(totals.gold)}<span> G</span></strong></div></section>
    <div className="panel setup">
     <label>{ui.listName}<input placeholder={ui.listExample} value={draft.name} maxLength={70} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
     <label>{ui.faction}<select value={draft.faction} onChange={e=>{const f=e.target.value as List['faction'];setDraft(d=>({...d,faction:f,captain:frenzy||captainCanLead(cards.find(c=>c.id===d.captain),f)?d.captain:null}));}}>{selectable.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
     <label>{ui.captain}<select value={draft.captain??''} onChange={e=>setDraft({...draft,captain:e.target.value||null})}><option value="">{ui.choose}</option>{sorted.filter(c=>frenzy?c.kind==='capitano':captainCanLead(c,draft.faction)).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
     <label>{ui.mate}<select value={draft.mate??''} onChange={e=>setDraft({...draft,mate:e.target.value||null})}><option value="">{ui.chooseCrew}</option>{totals.rows.filter(x=>x.card.kind==='equipaggio').map(({card})=><option key={card.id} value={card.id}>{card.name}</option>)}</select></label>
     {selectedCaptain&&<button className="ghost" onClick={()=>setCurrent(selectedCaptain)}>{ui.viewCaptain}</button>}
    </div>
    <div className="section-head"><h2>{ui.roster} <span>{totals.count}</span></h2><button className="ghost" onClick={()=>go('catalogo')}>{ui.fromCatalog}</button></div>
    {totals.rows.length===0?<p className="panel hint">{ui.emptyFleet}</p>:
    <ul className="cards fleet">{totals.rows.map(({card,qty})=><li className="card" key={card.id}><button className="card-open" onClick={()=>setCurrent(card)}><span className="eyebrow">{label[card.kind]}{draft.mate===card.id?' / '+ui.mate:''}</span><strong>{card.name}</strong><span className="card-meta">{fmt.format((card.gold??0)*qty)} G · {card.fp*qty} FP</span></button><div className="stepper"><button className="ghost" aria-label={ui.removeCopy+card.name} onClick={()=>change(card,-1)}>−</button><span>{qty}</span><button className="ghost" aria-label={ui.addCopy+card.name} onClick={()=>change(card,1)}>+</button></div></li>)}</ul>}
    {!frenzy&&<section className={'panel checks '+(totals.issues.length?'warning':'success')} aria-label={ui.checks}>
     <h2>{totals.issues.length?ui.needsFixes:ui.checksOk}</h2>
     {totals.issues.length>0&&<ul>{totals.issues.map(i=><li key={i}>{i}</li>)}</ul>}
     <p>{ui.checkScope}</p>
    </section>}
    <button className="primary save" disabled={!ready} onClick={save}>{ui.save}</button>{notice&&<p className="hint">{notice}</p>}
   </>}
   {viewing&&<RaidOverview list={viewing} lang={lang} onBack={()=>go('archivio')} onEdit={()=>openEditor(viewing)} onCard={openListCard}/>}
   {tab==='archivio'&&!viewing&&<>
    <div className="hero"><p className="eyebrow">{ui.archiveEyebrow}</p><h1>{ui.archive}</h1><p>{ui.archiveText}</p></div>
    <button className="primary" onClick={()=>openEditor()}>{ui.newList}</button>
    {saved.length===0?<p className="panel hint">{ui.emptyArchive}</p>:<ul className="cards archive">{saved.map(l=>{const r=fleet(l,cards,lang);return <li key={l.id} className="card"><button className="card-open" aria-label={ui.viewList+l.name} onClick={()=>openOverview(l.id)}><span className="eyebrow">{listMode(l)==='frenzy'?'Frenzy':'Raid'} &middot; {factionLabel(lang,l.faction)}</span><strong>{l.name}</strong><span className="card-meta">{r.fp} FP · {fmt.format(r.gold)} G</span></button>{pendingDelete===l.id?<div className="confirm"><button className="ghost" onClick={()=>{setSaved(prev=>prev.filter(x=>x.id!==l.id));setDraft(d=>d.id===l.id?{...d,id:''}:d);setPendingDelete(null);}}>{ui.confirm}</button><button className="ghost" onClick={()=>setPendingDelete(null)}>{ui.cancel}</button></div>:<button className="ghost delete" onClick={()=>setPendingDelete(l.id)} aria-label={ui.deleteList+l.name}>{ui.delete}</button>}</li>;})}</ul>}
   </>}
  </main>
  <footer className="wrap site-footer">
   <div className="footer-inner">
    <div className="footer-notice"><p>{ui.footer}</p><p>{ui.footerPermission}</p></div>
    <a className="ghost creator-link" href={BISHOK_STORE}>{ui.creatorStore}<span aria-hidden="true">&#8599;</span></a>
   </div>
  </footer>
  <nav aria-label={ui.nav} className="nav"><div>{modes.map(({tab:t,label:n,icon})=><button type="button" key={t} aria-current={tab===t?'page':undefined} onClick={()=>go(t)}><i aria-hidden="true">{icon}</i><span>{n}{t==='lista'&&totals.count>0?<b>{totals.count}</b>:null}</span></button>)}</div></nav>
  <input type="file" accept=".pdf,application/pdf" hidden ref={file} onChange={loadPdf}/>
  <dialog ref={dialog} onClose={closeCard} aria-labelledby="card-title" onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close();}}>
   {current&&<article className={canBrowse?"swipe-cards":undefined} onTouchStart={beginSwipe} onTouchEnd={endSwipe} onTouchCancel={()=>{touchStart.current=null;}}>
    <button className="ghost close" onClick={()=>dialog.current?.close()} aria-label={ui.closeCard}>✕</button>
    <p className="eyebrow">{label[current.kind]} / {current.factions.map(f=>factionLabel(lang,f)).join(' · ')}</p>
    <h2 id="card-title">{current.name}</h2>
    {canBrowse&&<div className="card-browse" role="group" aria-label={ui.browseListCards}>
     <button type="button" className="ghost" aria-label={ui.previousListCard} aria-disabled={!previous} onClick={()=>{if(previous)setCurrent(previous);}}>&larr;</button>
     <span role="status" aria-atomic="true"><span className="sr">{current.name}, </span>{fmt.format(cardIndex+1)} / {fmt.format(cardSequence.length)}</span>
     <button type="button" className="ghost" aria-label={ui.nextListCard} aria-disabled={!next} onClick={()=>{if(next)setCurrent(next);}}>&rarr;</button>
    </div>}
    <p className="card-meta">{cardStats(current)}{cardStats(current)&&' · '}<span>Cards.pdf, {ui.page} {current.page}</span></p>
    <PublishedCardImage key={current.id} card={current} lang={lang} fallback={pdf?<CardImage key={current.id} card={current} doc={pdf} lang={lang}/>:<p className="hint">{ui.missingArtwork} <button className="inline" onClick={()=>file.current?.click()}>Cards.pdf</button>. {ui.fileLocal}</p>}/>
    {pdfStatus&&!pdf&&<p role="status" className="hint">{ui[pdfStatus]}</p>}
    {!viewing&&!canAddCard(current,mode)&&<p className="hint"><strong>{unavailableLabel(current)}.</strong> {current.kind==='regola'?ui.referenceNote:ui.frenzyHelp}</p>}
    {!viewing&&canAddCard(current,mode)&&<button className="primary" onClick={()=>{change(current,1);dialog.current?.close();}}>{current.kind==='capitano'?ui.asCaptain:ui.addFleet}</button>}
   </article>}
  </dialog>
 </>;
}
