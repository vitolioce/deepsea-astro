import {cards} from '../data/catalog';
import {copy,formatNumber,factionLabel} from '../data/i18n.ts';
import type {Language} from '../data/i18n.ts';
import type {Card} from '../data/catalog';
import {LIMIT,fleet,listMode} from '../data/raid';
import type {List} from '../data/raid';

type Props={lang:Language; list:List; onBack:()=>void; onEdit:()=>void; onCard:(card:Card, sequence:Card[])=>void};

export default function RaidOverview({list,onBack,onEdit,onCard,lang}:Props){
 const ui=copy[lang];
 const fmt=formatNumber(lang);
 const frenzy=listMode(list)==='frenzy';
 const {rows,fp,gold,count,issues}=fleet(list,cards,lang);
 const captain=cards.find(card=>card.id===list.captain);
 const firstMate=cards.find(card=>card.id===list.mate);
 const roles=[[ui.captain,captain],[ui.mate,firstMate]] as const;
 const groups=[
  [frenzy?ui.shipsWildlife:ui.shipsVehicles,rows.filter(({card})=>card.kind==='nave'||card.kind==='veicolo'||card.kind==='fauna')],
  [ui.crew,rows.filter(({card})=>card.kind==='equipaggio')],
  ...(frenzy?[[ui.equipmentGroup,rows.filter(({card})=>card.kind==='arma')]] as const:[]),
 ] as const;
 const visibleCards=[...roles.flatMap(([,card])=>card?[card]:[]),...groups.flatMap(([,members])=>members.map(({card})=>card))];
 const sequence=visibleCards.filter((card,index)=>visibleCards.findIndex(c=>c.id===card.id)===index);
 return <article className="field-sheet" aria-label={ui.overview}>
   <div className="report-toolbar"><button className="ghost" onClick={onBack}>&larr; {ui.archive}</button><button className="ghost" onClick={onEdit}>{ui.edit}</button></div>
   <div className="report-hero"><p className="eyebrow">{frenzy?ui.frenzyOverview:ui.gameEyebrow}</p><h1>{list.name}</h1><p>{factionLabel(lang,list.faction)}</p></div>
   <section className="report-metrics" aria-label={ui.listTotals}>
    <div><small>{ui.fleetPower}</small><strong className={!frenzy&&fp>LIMIT?'over':''}>{fp}<span>{!frenzy&&<> / {LIMIT}</>} FP</span></strong></div>
    <div><small>{ui.goldLabel}</small><strong>{fmt.format(gold)}<span> G</span></strong></div>
    <div><small>{frenzy?ui.cards:ui.units}</small><strong>{count}</strong></div>
   </section>
   {issues.length>0&&<details className="report-alert warning"><summary>{issues.length} {issues.length===1?ui.raidWarning:ui.raidWarnings}</summary><ul>{issues.map(message=><li key={message}>{message}</li>)}</ul></details>}
   <section className="report-section" aria-labelledby="report-command"><h2 id="report-command">{ui.command}</h2><dl className="report-roles">
    {roles.map(([role,card])=><div key={role}><dt>{role}</dt><dd>{card?<button className="report-card-link" onClick={()=>onCard(card,sequence)}>{card.name} <span aria-hidden="true">&rsaquo;</span></button>:<span className="hint">{ui.unassigned}</span>}</dd></div>)}
   </dl></section>
   {groups.map(([group,members],i)=><section className="report-section" key={group} aria-labelledby={'report-group-'+i}><h2 id={'report-group-'+i}>{group} <span>{members.reduce((n,r)=>n+r.qty,0)}</span></h2>
    {members.length?<ul className="report-roster">{members.map(({card,qty})=><li key={card.id}><button className="report-row" aria-label={ui.openCard+card.name} onClick={()=>onCard(card,sequence)}><span className="report-qty">{qty}&times;</span><span className="report-name">{card.name}{list.mate===card.id&&<small>{ui.mate}</small>}</span><span className="report-fp">{qty*card.fp} FP <span aria-hidden="true">&rsaquo;</span></span></button></li>)}</ul>:<p className="hint">{ui.emptyGroup}</p>}
   </section>)}
 </article>;
}
