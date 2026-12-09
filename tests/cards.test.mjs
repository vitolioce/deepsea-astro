import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {cards,captainCanLead,matchesFaction} from '../src/data/catalog.ts';
import {initial,raid} from '../src/data/raid.ts';

test('Every unique Cards.pdf entry has a WebP and a crop, including both cannon variants',()=>{
 const crops=JSON.parse(readFileSync(new URL('../src/data/crops.json',import.meta.url)));
 const ids=cards.map(c=>c.id).sort();
 assert.equal(ids.length,161);
 assert.equal(new Set(ids).size,161);
 assert.equal(new Set(cards.map(({page,row,col})=>[page,row,col].join('/'))).size,161);
 assert.deepEqual(ids,Object.keys(crops).sort());
 assert.deepEqual(ids.map(id=>id+'.webp').sort(),readdirSync(new URL('../public/cards',import.meta.url)).sort());
 assert.equal(cards.filter(c=>c.name.startsWith('Modified Short Cannon')).length,2);
 assert.equal(cards.filter(c=>c.name==='Modified Diving Suit').length,1);
});
test('Generic captains can lead all four core factions, and Blades Lady belongs to the Dockers',()=>{
 const lookup=id=>cards.find(c=>c.id===id);
 for(const faction of ['dockers','cdn','lantern','fishermen']){
  assert.ok(captainCanLead(lookup('navy-deserter'),faction));
  assert.ok(matchesFaction(lookup('navy-deserter'),faction));
 }
 assert.deepEqual(lookup('blades-lady').factions,['dockers']);
 assert.equal(lookup('cdn-biker').fp,2);
});
test('Reference cards cannot enter Raid totals and a Trainer is limited to two',()=>{
 const data={...initial(),faction:'fishermen',captain:'poacher',mate:'fisherman',
  units:{fisherman:1,trainer:3,'beam-cutter':1}};
 const result=raid(data,cards,'en');
 assert.equal(result.count,4);
 assert.ok(result.issues.some(x=>x.includes('maximum 2')));
 assert.ok(result.issues.some(x=>x.includes('current catalog')));
 assert.ok(!result.rows.some(x=>x.card.id==='beam-cutter'));
});
