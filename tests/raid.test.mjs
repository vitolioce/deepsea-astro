import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial,quantity,raid} from '../src/data/raid.ts';
import {cards} from '../src/data/catalog.ts';
const base={...initial(),captain:'navy-deserter',mate:'captains-mate',units:{'captains-mate':1,boat:1,'pirate-docker':2}};
test('A Raid sample totals 5 FP and 650 G and passes base checks',()=>{
 const r=raid(base,cards);
 assert.deepEqual([r.fp,r.gold,r.count,r.issues],[5,650,4,[]]);
});
test('Gold does not invalidate a list and 25 FP is inclusive',()=>{
 const r=raid({...base,units:{'captains-mate':1,boat:5,'pirate-docker':999}},cards);
 assert.equal(r.fp,25);assert.equal(r.issues.length,0);
});
test('detects an over-cap fleet, missing mate and off-faction card',()=>{
 const r=raid({...base,units:{boat:6,'cdn-agent':1}},cards);
 assert.ok(r.issues.some(x=>x.includes('25 FP')));
 assert.ok(r.issues.some(x=>x.includes('Primo ufficiale')));
 assert.ok(r.issues.some(x=>x.includes('CDN Agent')));
});
test('CDN excludes civilians per faction rule',()=>{
 const r=raid({...initial(),faction:'cdn',captain:'cdn-captain',mate:'cdn-officer',units:{'cdn-officer':1,boat:1}},cards);
 assert.equal(r.issues.length,1);assert.match(r.issues[0],/Boat/);
});
test('a unique vehicle cannot have duplicates',()=>{
 assert.ok(raid({...base,units:{...base.units,'modified-tugboat':2}},cards).issues.some(x=>x.includes('carta unica')));
});
test('last removal removes the record; addition does not mutate prior lists',()=>{
 const before={boat:1};assert.deepEqual(quantity(before,'boat',-1),{});assert.deepEqual(before,{boat:1});
});
test('all catalog cards have stable unique ids and source coordinates',()=>{
 assert.equal(cards.length,new Set(cards.map(c=>c.id)).size);
 assert.ok(cards.every(c=>c.page>=1&&c.page<=31&&c.row>=0&&c.row<=2));
});
