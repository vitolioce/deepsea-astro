import {cards,factions} from '../data/catalog';
import type {Card} from '../data/catalog';
import {LIMIT,raid} from '../data/raid';
import type {List} from '../data/raid';

const fmt=new Intl.NumberFormat('it-IT');
type Props={list:List; onBack:()=>void; onEdit:()=>void; onCard:(card:Card)=>void};

export default function RaidOverview({list,onBack,onEdit,onCard}:Props){
 const {rows,fp,gold,count,issues}=raid(list,cards);
 const captain=cards.find(card=>card.id===list.captain);
 const firstMate=cards.find(card=>card.id===list.mate);
 const roles=[['Capitano',captain],['Primo ufficiale',firstMate]] as const;
 const groups=[['Navi e veicoli',rows.filter(r=>r.card.kind==='nave'||r.card.kind==='veicolo')],['Equipaggio',rows.filter(r=>r.card.kind==='equipaggio')]] as const;
 return <article className="field-sheet" aria-label="Riepilogo lista">
   <div className="report-toolbar"><button className="ghost" onClick={onBack}>&larr; Le mie liste</button><button className="ghost" onClick={onEdit}>Modifica lista</button></div>
   <div className="report-hero"><p className="eyebrow">RAID / SCHEDA PARTITA</p><h1>{list.name}</h1><p>{factions[list.faction]}</p></div>
   <section className="report-metrics" aria-label="Totali lista">
    <div><small>Fleet Power</small><strong className={fp>LIMIT?'over':''}>{fp}<span> / {LIMIT} FP</span></strong></div>
    <div><small>Gold</small><strong>{fmt.format(gold)}<span> G</span></strong></div>
    <div><small>Unit&agrave;</small><strong>{count}</strong></div>
   </section>
   {issues.length>0&&<details className="report-alert warning"><summary>{issues.length===1?'1 avviso Raid':issues.length+' avvisi Raid'}</summary><ul>{issues.map(message=><li key={message}>{message}</li>)}</ul></details>}
   <section className="report-section" aria-labelledby="report-command"><h2 id="report-command">Comando</h2><dl className="report-roles">
    {roles.map(([role,card])=><div key={role}><dt>{role}</dt><dd>{card?<button className="report-card-link" onClick={()=>onCard(card)}>{card.name} <span aria-hidden="true">&rsaquo;</span></button>:<span className="hint">Non assegnato</span>}</dd></div>)}
   </dl></section>
   {groups.map(([group,members],i)=><section className="report-section" key={group} aria-labelledby={'report-group-'+i}><h2 id={'report-group-'+i}>{group} <span>{members.reduce((n,r)=>n+r.qty,0)}</span></h2>
    {members.length?<ul className="report-roster">{members.map(({card,qty})=><li key={card.id}><button className="report-row" aria-label={'Apri scheda: '+card.name} onClick={()=>onCard(card)}><span className="report-qty">{qty}&times;</span><span className="report-name">{card.name}{list.mate===card.id&&<small>Primo ufficiale</small>}</span><span className="report-fp">{qty*card.fp} FP <span aria-hidden="true">&rsaquo;</span></span></button></li>)}</ul>:<p className="hint">Nessuna unit&agrave; in questa sezione.</p>}
   </section>)}
 </article>;
}
