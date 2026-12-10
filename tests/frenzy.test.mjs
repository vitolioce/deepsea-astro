import {test} from "node:test";
import assert from "node:assert/strict";
import {cards} from "../src/data/catalog.ts";
import {canAddCard,canUseRaid,fleet,initial,listMode,raid} from "../src/data/raid.ts";

test("Frenzy makes every playable catalog profile selectable but leaves rule cards as references",()=>{
 for(const card of cards){
  assert.equal(canAddCard(card,"frenzy"),card.kind!=="regola",card.name);
  assert.equal(canAddCard(card,"raid"),card.raidEligible,card.name);
 }
});

test("Frenzy totals include wildlife and ship equipment without Raid warnings or caps",()=>{
 const whale=cards.find(c=>c.name==="Sperm Whale");
 const gear=cards.find(c=>c.name==="Heavy Harpoon");
 const list={...initial(),mode:"frenzy",units:{[whale.id]:3,[gear.id]:2}};
 const summary=fleet(list,cards,"en");
 assert.deepEqual(summary.rows.map(({card,qty})=>[card.id,qty]),[[whale.id,3],[gear.id,2]]);
 assert.deepEqual([summary.fp,summary.gold,summary.count,summary.issues],[30,1200,5,[]]);
 assert.equal(canUseRaid(list,cards),false);
 assert.equal(raid(list,cards).rows.length,0);
});

test("Legacy lists still use Raid and the mode switch keeps the roster intact",()=>{
 const legacy={...initial(),units:{boat:1}};
 assert.equal(listMode(legacy),"raid");
 assert.deepEqual(fleet(legacy,cards),raid(legacy,cards));
 const casual={...legacy,mode:"frenzy"};
 assert.equal(canUseRaid(casual,cards),true);
 assert.deepEqual(casual.units,{boat:1});
});
