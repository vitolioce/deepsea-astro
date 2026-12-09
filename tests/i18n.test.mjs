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
