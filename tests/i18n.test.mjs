import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial,raid} from '../src/data/raid.ts';
import {cards} from '../src/data/catalog.ts';
import {copy,kindLabels,formatNumber} from '../src/data/i18n.ts';
test('Both interface languages have the same message keys',()=>assert.deepEqual(Object.keys(copy.en),Object.keys(copy.it)));
test('English and Italian use distinct labels, number formats and Raid messages',()=>{
 assert.equal(kindLabels('en').nave,'Ship');
 assert.equal(kindLabels('it').nave,'Nave');
 assert.equal(formatNumber('en').format(15000),'15,000');
 assert.equal(formatNumber('it').format(15000),'15.000');
 assert.match(raid(initial(),cards,'en').issues[0],/Choose a captain/);
 assert.match(raid(initial(),cards,'it').issues[0],/Scegli un capitano/);
});

test("French covers every label and preserves rule placeholders",()=>{
 const fields=text=>[...text.matchAll(/\{(\w+)\}/g)].map(match=>match[1]).sort();
 assert.deepEqual(Object.keys(copy.fr).sort(),Object.keys(copy.en).sort());
 for(const key of Object.keys(copy.en))assert.deepEqual(fields(copy.fr[key]),fields(copy.en[key]),key);
 assert.equal(copy.fr.archive,"Mes listes");
 assert.equal(formatNumber("fr").format(12345.6),new Intl.NumberFormat("fr-FR").format(12345.6));
});
