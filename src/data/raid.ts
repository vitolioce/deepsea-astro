import type { Card, Faction, Tag } from './catalog';
export const LIMIT = 25;
export type List = {id:string; name:string; faction:Exclude<Faction,'civil'>; captain:string|null; mate:string|null; units:Record<string,number>};
export const initial = ():List => ({id:'',name:'',faction:'dockers',captain:null,mate:null,units:{}});
export const quantity = (units:List['units'], id:string, change:number) => {
 const next={...units}; const amount=(Object.hasOwn(units,id)?units[id]:0)+change;
 if(amount<=0) delete next[id]; else next[id]=Math.min(999,amount);
 return next;
};
export function raid(list:List, catalog:Card[]) {
 const lookup=new Map(catalog.map(c=>[c.id,c]));
 const rows=Object.entries(list.units).flatMap(([id,qty])=>{const card=lookup.get(id);return card&&Number.isInteger(qty)&&qty>0 && card.kind!=='capitano' ? [{card,qty}] : [];});
 const captain=list.captain ? lookup.get(list.captain) : undefined;
 const mate=list.mate ? lookup.get(list.mate) : undefined;
 const gold=rows.reduce((sum,{card,qty})=>sum+(card.gold??0)*qty,0);
 const fp=rows.reduce((sum,{card,qty})=>sum+card.fp*qty,0);
 const count=rows.reduce((sum,{qty})=>sum+qty,0);
 const issues:string[]=[];
 if(!captain||captain.kind!=='capitano') issues.push('Scegli un capitano.');
 else if(!captain.factions.includes(list.faction)) issues.push('Il capitano non appartiene alla fazione selezionata.');
 if(!mate || !rows.some(({card})=>card.id===mate.id && card.kind==='equipaggio')) issues.push('Assegna il ruolo di Primo ufficiale a un membro dell’equipaggio.');
 if(fp>LIMIT) issues.push('Superi il limite Raid di '+LIMIT+' FP di '+(fp-LIMIT)+' FP.');
 const caps:[Tag,number,string][]=[
  ['unique',list.faction==='dockers'?6:4,'personaggi unici'],
  ['armour',list.faction==='cdn'||list.faction==='lantern'?2:1,'armature mobili'],
  ['jetpack',list.faction==='lantern'?10:list.faction==='cdn'?6:8,'unità con jetpack'],
  ['onSite',2,'unità di fanteria On site'],['pet',1,'pet']
 ];
 for(const [tag,max,label] of caps) if(rows.reduce((n,{card,qty})=>n+(card.tags.includes(tag)?qty:0),0)>max) issues.push('Massimo '+max+' '+label+'.');
 for(const {card,qty} of rows) {
   if(!card.factions.includes(list.faction) && !(list.faction!=='cdn'&&card.factions.includes('civil'))) issues.push(card.name+': non disponibile per questa fazione.');
   if(qty>1 && (card.tags.includes('unique')||card.tags.includes('uniqueVehicle'))) issues.push(card.name+': non puoi includere più copie di una carta unica.');
   if(list.faction==='lantern'&&card.tags.includes('troll')) issues.push(card.name+': il Lantern Clan non può reclutare Troll.');
 }
 if(rows.length!==Object.keys(list.units).length) issues.push('Una o più voci non sono nel catalogo corrente.');
 return {rows,fp,gold,count,issues};
}
