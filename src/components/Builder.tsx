import {useEffect,useMemo,useRef,useState} from 'react';
import type {ChangeEvent, ReactNode} from 'react';
import type {PDFDocumentProxy, RenderTask} from 'pdfjs-dist';
import {cards,factions} from '../data/catalog';
import crops from '../data/crops.json';
import type {Card,Kind} from '../data/catalog';
import {initial,LIMIT,quantity,raid} from '../data/raid';
import RaidOverview from './RaidOverview';
import type {List} from '../data/raid';

const KEY='deepsea.raid.v1';
const THEME_KEY='deepsea.theme.v1';
type Theme='light'|'dark';
const fmt=new Intl.NumberFormat('it-IT');
const modes={catalogo:'Catalogo',lista:'Lista',archivio:'Le mie liste'};
type Tab=keyof typeof modes;
const label:Record<Kind,string>={capitano:'Capitano',nave:'Nave',equipaggio:'Equipaggio',veicolo:'Veicolo'};
const selectable=Object.entries(factions).filter(([id])=>id!=='civil');
const sorted=[...cards].sort((a,b)=>a.name.localeCompare(b.name));
const normalize=(v:string)=>v.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
function listValid(x:unknown):x is List {
 if(!x||typeof x!=='object')return false;
 const a=x as List;
 return typeof a.id==='string'&&typeof a.name==='string'&&selectable.some(([id])=>id===a.faction)&&
 (a.captain===null||typeof a.captain==='string')&&(a.mate===null||typeof a.mate==='string')&&
 a.units!=null&&typeof a.units==='object'&&!Array.isArray(a.units)&&Object.entries(a.units).every(([id,n])=>cards.some(c=>c.id===id)&&Number.isInteger(n)&&n>0&&n<=999);
}
function CardImage({card,doc}:{card:Card;doc:PDFDocumentProxy}) {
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
 return bad?<p>Non sono riuscita a visualizzare questa carta dal PDF.</p>:<div className={'art'+(zoom?' zoom':'')}><button className="ghost" type="button" onClick={()=>setZoom(!zoom)} aria-pressed={zoom}>{zoom?'Adatta allo schermo':'Ingrandisci carta'}</button><div className="canvas-scroll"><canvas aria-label={'Immagine di '+card.name} role="img" ref={ref}/></div></div>;
}
function PublishedCardImage({card,fallback}:{card:Card;fallback:ReactNode}) {
 const [failed,setFailed]=useState(false);
 const [zoom,setZoom]=useState(false);
 if(failed)return <>{fallback}</>;
 const asset=import.meta.env.BASE_URL.replace(/\/?$/, "/")+"cards/"+card.id+".webp";
 const [left,top,right,bottom]=crops[card.id as keyof typeof crops];
 return <figure className={"art"+(zoom?" zoom":"")}>
  <button className="ghost" type="button" onClick={()=>setZoom(!zoom)} aria-pressed={zoom}>{zoom?"Adatta allo schermo":"Ingrandisci carta"}</button>
  <div className="canvas-scroll"><img src={asset} width={Math.round((right-left)*3)} height={Math.round((bottom-top)*3)} decoding="async" alt={"Carta originale: "+card.name} onError={()=>setFailed(true)}/></div>
  <figcaption className="hint">Illustrazione &copy; Bishok, usata con autorizzazione.</figcaption>
 </figure>;
}
export default function Builder(){
 const [tab,setTab]=useState<Tab>('catalogo');
 const [draft,setDraft]=useState<List>(initial);
 const [saved,setSaved]=useState<List[]>([]);
 const [ready,setReady]=useState(false);
 const [notice,setNotice]=useState('');
 const [storage,setStorage]=useState(true);
 const [search,setSearch]=useState('');
 const [filterFaction,setFilterFaction]=useState('');
 const [filterKind,setFilterKind]=useState('');
 const [current,setCurrent]=useState<Card|null>(null);
 const [pendingDelete,setPendingDelete]=useState<string|null>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 const main=useRef<HTMLElement>(null);
 const file=useRef<HTMLInputElement>(null);
 const [pdf,setPdf]=useState<PDFDocumentProxy|null>(null);
 const [pdfStatus,setPdfStatus]=useState('');
 const opening=useRef(false);
 const [theme,setTheme]=useState<Theme>('dark');
 const [viewId,setViewId]=useState<string|null>(null);
 const viewing=tab==='archivio'?saved.find(list=>list.id===viewId):undefined;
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
  const el=dialog.current;if(current&&el&&!el.open)el.showModal();
 },[current]);
 useEffect(()=>()=>{if(pdf)void pdf.destroy();},[pdf]);
 const totals=useMemo(()=>raid(draft,cards),[draft]);
 const visible=useMemo(()=>sorted.filter(c=>(!search.trim()||normalize(c.name).includes(normalize(search)))&&
  (!filterFaction||c.factions.some(f=>f===filterFaction))&&(!filterKind||c.kind===filterKind)),[search,filterFaction,filterKind]);
 function focusTop(){window.scrollTo(0,0);requestAnimationFrame(()=>main.current?.focus({preventScroll:true}));}
 function go(t:Tab){setTab(t);setViewId(null);focusTop();}
 function openOverview(id:string){setViewId(id);setPendingDelete(null);focusTop();}
 function openEditor(list?:List){
  if(list && list.id===draft.id){setNotice('');go('lista');return;}
  const baseline=saved.find(item=>item.id===draft.id)??initial();
  if(JSON.stringify(draft)!==JSON.stringify(baseline) && !window.confirm('Hai modifiche non salvate nella lista aperta. Vuoi scartarle?'))return;
  setDraft(list??initial());setNotice('');go('lista');
 }
 function change(card:Card,delta:number) {
  setDraft(d=>{
   if(card.kind==='capitano')return {...d,captain:card.id,faction:card.factions.find((f):f is List['faction']=>f!=='civil')??d.faction};
   const units=quantity(d.units,card.id,delta);
   return {...d,units,mate:!units[card.id]&&d.mate===card.id?null:d.mate};
  });
  setNotice(delta>0?(card.kind==='capitano'?'Capitano selezionato: ':'Aggiunto: ')+card.name:'Rimossa una copia di '+card.name);
 }
 function save(){
  const name=draft.name.trim()||'Flotta Raid '+(saved.length+1);
  const next={...draft,name,id:draft.id||crypto.randomUUID()};
  setDraft(next);setSaved(prev=>[next,...prev.filter(x=>x.id!==next.id)]);
  setNotice(storage?'Lista salvata in questo browser.':'Lista tenuta in memoria: il salvataggio locale non è disponibile.');
 }
 async function loadPdf(e:ChangeEvent<HTMLInputElement>){
  const source=e.target.files?.[0];e.target.value='';
  if(!source||opening.current)return;
  if(source.size>120*1024*1024){setPdfStatus('Il PDF supera 120 MB. Seleziona Cards.pdf.');return;}
  opening.current=true;setPdfStatus('Apertura del PDF sul dispositivo…');
  try{
   const [lib,worker]=await Promise.all([import('pdfjs-dist'),import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
   lib.GlobalWorkerOptions.workerSrc=worker.default;
   const job=lib.getDocument({data:new Uint8Array(await source.arrayBuffer()),useSystemFonts:true,enableXfa:false});
   let loaded:PDFDocumentProxy;
   try{loaded=await job.promise;}catch(err){await job.destroy().catch(()=>{});throw err;}
   if(loaded.numPages!==31){await loaded.destroy();setPdfStatus('Serve l’edizione di Cards.pdf da 31 pagine usata in questa versione.');return;}
   setPdf(loaded);setPdfStatus('Immagini disponibili per questa sessione.');
  }catch{setPdfStatus('Non sono riuscita ad aprire il PDF. Controlla che non sia protetto o danneggiato.');}
  finally{opening.current=false;}
 }
 const selectedCaptain=cards.find(c=>c.id===draft.captain);
 return <>
  <a className="skip" href="#content">Vai al contenuto</a>
  <header className="top"><div className="top-inner"><button type="button" className="brand" onClick={()=>go('catalogo')}><span className="mark" aria-hidden="true">◈</span><span>DEEPSEA<small>SECTOR AL-IX</small></span></button><div className="top-actions"><span className="mode"><span aria-hidden="true">&#9679;</span> RAID</span><button className="ghost theme-toggle" type="button" onClick={toggleTheme} aria-label={theme==="dark"?"Passa al tema chiaro":"Passa al tema scuro"}><span aria-hidden="true">{theme==="dark"?"☀":"☽"}</span><span>{theme==="dark"?"Chiaro":"Scuro"}</span></button></div></div></header>
  <main id="content" className="wrap" tabIndex={-1} ref={main}>
   <p role="status" className="sr">{notice}</p>
   {!storage&&<p className="warning">Il browser non consente il salvataggio locale. Non chiudere questa scheda se vuoi mantenere le modifiche.</p>}
   {tab==='catalogo'&&<>
    <div className="hero"><p className="eyebrow">01 / REGISTRO DI BORDO</p><h1>Catalogo</h1><p>Scegli le carte. Componi la tua flotta.</p></div>
    <div className="controls">
     <label className="search">Cerca per nome<input type="search" value={search} placeholder="Es. Navy Deserter" onChange={e=>setSearch(e.target.value)}/></label>
     <label>Fazione<select value={filterFaction} onChange={e=>setFilterFaction(e.target.value)}><option value="">Tutte</option>{Object.entries(factions).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
     <label>Tipo<select value={filterKind} onChange={e=>setFilterKind(e.target.value)}><option value="">Tutti</option>{Object.entries(label).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
    </div>
    <div className="section-head"><p>{visible.length} {visible.length===1?'carta':'carte'} · catalogo pilota</p></div>
    {pdfStatus&&<p className="hint" role="status">{pdfStatus}</p>}
    {visible.length===0&&<div className="panel"><p>Nessun risultato.</p><button className="ghost" onClick={()=>{setSearch('');setFilterFaction('');setFilterKind('');}}>Azzera filtri</button></div>}
    <ul className="cards">{visible.map(card=><li className="card" key={card.id}>
     <button className="card-open" aria-label={'Apri scheda: '+card.name} onClick={()=>setCurrent(card)}><span className="eyebrow">{label[card.kind]} <span aria-hidden="true">/</span> {card.factions.map(f=>factions[f]).join(' · ')}</span><strong>{card.name}</strong><span className="card-meta">{card.kind==='capitano'?'25 FP disponibili':fmt.format(card.gold??0)+' G · '+card.fp+' FP'}</span></button>
     <button className="add" aria-label={(card.kind==='capitano'?'Seleziona capitano: ':'Aggiungi alla flotta: ')+card.name} onClick={()=>change(card,1)}>{card.kind==='capitano'&&draft.captain===card.id?'✓':(draft.units[card.id]??0)>0?'+'+draft.units[card.id]:'+'}</button>
    </li>)}</ul>
   </>}
   {tab==='lista'&&<>
    <div className="hero"><p className="eyebrow">02 / COMPOSIZIONE FLOTTA</p><h1>Lista Raid</h1><p>Una partita, nessun tetto al Gold.</p></div>
    <section className="totals" aria-label="Totali flotta"><div><small>FLEET POWER</small><strong className={totals.fp>LIMIT?'over':''}>{totals.fp}<span> / {LIMIT} FP</span></strong></div><div><small>GOLD</small><strong>{fmt.format(totals.gold)}<span> G</span></strong></div></section>
    <div className="panel setup">
     <label>Nome della lista<input placeholder="Es. Pattuglia di Underdock" value={draft.name} maxLength={70} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
     <label>Fazione<select value={draft.faction} onChange={e=>{const f=e.target.value as List['faction'];setDraft(d=>({...d,faction:f,captain:cards.find(c=>c.id===d.captain)?.factions.includes(f)?d.captain:null}));}}>{selectable.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
     <label>Capitano<select value={draft.captain??''} onChange={e=>setDraft({...draft,captain:e.target.value||null})}><option value="">Seleziona…</option>{sorted.filter(c=>c.kind==='capitano'&&c.factions.includes(draft.faction)).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
     <label>Primo ufficiale<select value={draft.mate??''} onChange={e=>setDraft({...draft,mate:e.target.value||null})}><option value="">Seleziona dall’equipaggio…</option>{totals.rows.filter(x=>x.card.kind==='equipaggio').map(({card})=><option key={card.id} value={card.id}>{card.name}</option>)}</select></label>
     {selectedCaptain&&<button className="ghost" onClick={()=>setCurrent(selectedCaptain)}>Vedi carta del capitano</button>}
    </div>
    <div className="section-head"><h2>Flotta <span>{totals.count}</span></h2><button className="ghost" onClick={()=>go('catalogo')}>+ Dal catalogo</button></div>
    {totals.rows.length===0?<p className="panel hint">La flotta è vuota. Aggiungi navi ed equipaggio dal catalogo.</p>:
    <ul className="cards fleet">{totals.rows.map(({card,qty})=><li className="card" key={card.id}><button className="card-open" onClick={()=>setCurrent(card)}><span className="eyebrow">{label[card.kind]}{draft.mate===card.id?' / Primo ufficiale':''}</span><strong>{card.name}</strong><span className="card-meta">{fmt.format((card.gold??0)*qty)} G · {card.fp*qty} FP</span></button><div className="stepper"><button className="ghost" aria-label={'Rimuovi una copia: '+card.name} onClick={()=>change(card,-1)}>−</button><span>{qty}</span><button className="ghost" aria-label={'Aggiungi una copia: '+card.name} onClick={()=>change(card,1)}>+</button></div></li>)}</ul>}
    <section className={'panel checks '+(totals.issues.length?'warning':'success')} aria-label="Controlli Raid">
     <h2>{totals.issues.length?'Da sistemare':'Controlli base OK'}</h2>
     {totals.issues.length>0&&<ul>{totals.issues.map(i=><li key={i}>{i}</li>)}</ul>}
     <p>Controlli del catalogo pilota. Equipaggiamento, assegnazioni di bordo e regole scenario non sono verificati.</p>
    </section>
    <button className="primary save" disabled={!ready} onClick={save}>Salva lista</button>{notice&&<p className="hint">{notice}</p>}
   </>}
   {viewing&&<RaidOverview list={viewing} onBack={()=>go('archivio')} onEdit={()=>openEditor(viewing)} onCard={setCurrent}/>}
   {tab==='archivio'&&!viewing&&<>
    <div className="hero"><p className="eyebrow">03 / ARCHIVIO LOCALE</p><h1>Le mie liste</h1><p>Le flotte salvate restano in questo browser.</p></div>
    <button className="primary" onClick={()=>openEditor()}>+ Nuova lista</button>
    {saved.length===0?<p className="panel hint">Non hai ancora salvato una lista.</p>:<ul className="cards archive">{saved.map(l=>{const r=raid(l,cards);return <li key={l.id} className="card"><button className="card-open" aria-label={"Consulta "+l.name} onClick={()=>openOverview(l.id)}><span className="eyebrow">{factions[l.faction]}</span><strong>{l.name}</strong><span className="card-meta">{r.fp} FP · {fmt.format(r.gold)} G</span></button>{pendingDelete===l.id?<div className="confirm"><button className="ghost" onClick={()=>{setSaved(prev=>prev.filter(x=>x.id!==l.id));setDraft(d=>d.id===l.id?{...d,id:''}:d);setPendingDelete(null);}}>Conferma</button><button className="ghost" onClick={()=>setPendingDelete(null)}>Annulla</button></div>:<button className="ghost delete" onClick={()=>setPendingDelete(l.id)} aria-label={'Elimina lista '+l.name}>Elimina</button>}</li>;})}</ul>}
   </>}
   <footer>DeepSea · Progetto indipendente non ufficiale per Sector AL-IX.</footer>
  </main>
  <nav aria-label="Navigazione principale" className="nav"><div>{(Object.entries(modes) as [Tab,string][]).map(([t,n],i)=><button type="button" key={t} aria-current={tab===t?'page':undefined} onClick={()=>go(t)}><i aria-hidden="true">{['⌗','▤','▱'][i]}</i><span>{n}{t==='lista'&&totals.count>0?<b>{totals.count}</b>:null}</span></button>)}</div></nav>
  <input type="file" accept=".pdf,application/pdf" hidden ref={file} onChange={loadPdf}/>
  <dialog ref={dialog} onClose={()=>setCurrent(null)} aria-labelledby="card-title" onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close();}}>
   {current&&<article>
    <button className="ghost close" onClick={()=>dialog.current?.close()} aria-label="Chiudi scheda">✕</button>
    <p className="eyebrow">{label[current.kind]} / {current.factions.map(f=>factions[f]).join(' · ')}</p>
    <h2 id="card-title">{current.name}</h2>
    <p className="card-meta">{current.gold===null?'Capienza: 25 FP':fmt.format(current.gold)+' G · '+current.fp+' FP'} <span>· Cards.pdf, pag. {current.page}</span></p>
    <PublishedCardImage key={current.id} card={current} fallback={pdf?<CardImage key={current.id} card={current} doc={pdf}/>:<p className="hint">Immagine non disponibile. Puoi aprire la tua copia di <button className="inline" onClick={()=>file.current?.click()}>Cards.pdf</button>. Il file resta sul dispositivo.</p>}/>
    {pdfStatus&&!pdf&&<p role="status" className="hint">{pdfStatus}</p>}
    {!viewing&&<button className="primary" onClick={()=>{change(current,1);dialog.current?.close();}}>{current.kind==='capitano'?'Seleziona come capitano':'Aggiungi alla flotta'}</button>}
   </article>}
  </dialog>
 </>;
}
