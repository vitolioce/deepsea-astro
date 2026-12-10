import { captainCanLead } from './catalog.ts';
import type { Card, RaidFaction, Tag } from './catalog';
import {copy, interpolate} from './i18n.ts';
import type {Language} from './i18n.ts';
export const LIMIT = 25;
export type ListMode = 'raid'|'frenzy';
export type List = {mode?:ListMode; id:string; name:string; faction:RaidFaction; captain:string|null; mate:string|null; units:Record<string,number>};
export const initial = ():List => ({id:'',name:'',faction:'dockers',captain:null,mate:null,units:{}});
export const quantity = (units:List['units'], id:string, change:number) => {
 const next={...units}; const amount=(Object.hasOwn(units,id)?units[id]:0)+change;
 if(amount<=0) delete next[id]; else next[id]=Math.min(999,amount);
 return next;
};
export const listMode = (list:List):ListMode => list.mode ?? 'raid';
export function canAddCard(card:Card,mode:ListMode){
 return card.kind!=='regola' && (mode==='frenzy'||card.raidEligible);
}
export function canUseRaid(list:List,catalog:Card[]){
 const lookup=new Map(catalog.map(card=>[card.id,card]));
 return Object.keys(list.units).every(id=>{const card=lookup.get(id);return !!card&&card.kind!=='capitano'&&canAddCard(card,'raid');});
}
function summarize(list:List,catalog:Card[],mode:ListMode){
 const lookup=new Map(catalog.map(c=>[c.id,c]));
 const rows=Object.entries(list.units).flatMap(([id,qty])=>{
  const card=lookup.get(id);
  return card&&Number.isInteger(qty)&&qty>0&&card.kind!=='capitano'&&canAddCard(card,mode)?[{card,qty}]:[];
 });
 const fp=rows.reduce((sum,{card,qty})=>sum+card.fp*qty,0);
 const gold=rows.reduce((sum,{card,qty})=>sum+(card.gold??0)*qty,0);
 const count=rows.reduce((sum,{qty})=>sum+qty,0);
 return {rows,fp,gold,count};
}
export function fleet(list:List,catalog:Card[],lang:Language='it'){
 return listMode(list)==='frenzy'?{...summarize(list,catalog,'frenzy'),issues:[] as string[]}:raid(list,catalog,lang);
}
export function raid(list:List, catalog:Card[], lang:Language='it') {
 const ui=copy[lang];
 const {rows,fp,gold,count}=summarize(list,catalog,'raid');
 const captain=catalog.find(card=>card.id===list.captain);
 const mate=catalog.find(card=>card.id===list.mate);
 const issues:string[]=[];
 if(!captain||captain.kind!=='capitano') issues.push(ui.issueCaptain);
 else if(!captainCanLead(captain,list.faction)) issues.push(ui.issueCaptainFaction);
 if(!mate || !rows.some(({card})=>card.id===mate.id && card.kind==='equipaggio')) issues.push(ui.issueMate);
 if(fp>LIMIT) issues.push(interpolate(ui.issueFp,{limit:LIMIT,over:fp-LIMIT}));
 const caps:[Tag,number,string][]=[
  ['unique',list.faction==='dockers'?6:4,ui.capUnique],
  ['armour',list.faction==='cdn'||list.faction==='lantern'?2:1,ui.capArmour],
  ['jetpack',list.faction==='lantern'?10:list.faction==='cdn'?6:8,ui.capJetpack],
  ['onSite',2,ui.capOnSite],['pet',1,ui.capPet]
 ];
 for(const [tag,max,label] of caps) if(rows.reduce((n,{card,qty})=>n+(card.tags.includes(tag)?qty:0),0)>max) issues.push(interpolate(ui.issueCap,{count:max,label}));
 for(const {card,qty} of rows) {
   if(!card.factions.includes(list.faction) && !(list.faction!=='cdn'&&card.factions.includes('civil'))) issues.push(interpolate(ui.issueFaction,{name:card.name}));
   if(card.maxCopies!==undefined && qty>card.maxCopies) issues.push(interpolate(ui.issueCopies,{name:card.name,count:card.maxCopies}));
   if(qty>1 && (card.tags.includes('unique')||card.tags.includes('uniqueVehicle'))) issues.push(interpolate(ui.issueUnique,{name:card.name}));
   if(list.faction==='lantern'&&card.tags.includes('troll')) issues.push(interpolate(ui.issueTroll,{name:card.name}));
 }
 if(rows.length!==Object.keys(list.units).length) issues.push(ui.issueUnknown);
 return {rows,fp,gold,count,issues};
}
