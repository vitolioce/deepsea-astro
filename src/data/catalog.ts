import data from './catalog-data.json' with {type:'json'};

export const raidFactions = {
 dockers:'Dockers', cdn:'Compagnie du Nord', lantern:'Lantern Clan', fishermen:'Fishermen'
} as const;
export type RaidFaction = keyof typeof raidFactions;

export const factions = {
 ...raidFactions, civil:'AL-IX Civilians', generic:'Generic', corbeau:'Corbeau',
 mercenary:'Mercenaries', fauna:'Wildlife', neutral:'No faction'
} as const;
export type Faction = keyof typeof factions;
export type Kind = 'capitano'|'nave'|'equipaggio'|'veicolo'|'fauna'|'arma'|'regola';
export type Tag = 'unique'|'uniqueVehicle'|'armour'|'jetpack'|'onSite'|'pet'|'troll'|'mate';
export type Card = {
 id:string; name:string; kind:Kind; factions:Faction[]; gold:number|null; fp:number;
 tags:Tag[]; page:number; row:number; col:number; wide:boolean; raidEligible:boolean; maxCopies?:number;
};
export const cards:Card[] = data as Card[];

export function isRaidFaction(faction:string):faction is RaidFaction {
 return Object.hasOwn(raidFactions,faction);
}
export function captainCanLead(card:Card|undefined,faction:RaidFaction){
 return card?.raidEligible && card.kind==='capitano' &&
 (card.factions.includes(faction)||card.factions.includes('generic'));
}
export function matchesFaction(card:Card,faction:string){
 return card.factions.some(value=>value===faction) ||
 (isRaidFaction(faction) && Boolean(captainCanLead(card,faction)));
}
