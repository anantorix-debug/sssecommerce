import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bestMatch, maskPersonal } from '../src/chat/chat-text';

describe('chat: hiding personal details', () => {
  const shop = ['+91 93420 83981', 'care@sssfurniture.co.in'];
  const cases: [string, string][] = [
    ['call me on 9845012345', 'call me on [phone hidden]'],
    ['my number is +91 98450 12345 ok', 'my number is [phone hidden] ok'],
    ['984-501-2345', '[phone hidden]'],
    ['mail priya.r@example.com now', 'mail [email hidden] now'],
    ['card 4111 1111 1111 1111', 'card [number hidden]'],
    ['card 4111-1111-1111-1111', 'card [number hidden]'],
    ['aadhaar 1234 5678 9012', 'aadhaar [number hidden]'],
    ['என் எண் 9845012345', 'என் எண் [phone hidden]'],
  ];
  for (const [input, want] of cases) it(input, () => assert.equal(maskPersonal(input, shop), want));

  it('keeps pincodes, prices, sizes and the shop’s own contacts', () => {
    for (const t of ['deliver to 636015?', 'sofa under 90000 or 100000', 'bed 78 x 72 inches', '₹1,04,900', 'Call +91 93420 83981 or care@sssfurniture.co.in', 'call 9342083981'])
      assert.equal(maskPersonal(t, shop), t);
  });
});

describe('chat: matching taught answers', () => {
  const answers = [
    { id: 'emi', question: 'Do you offer EMI?', phrases: ['Can I pay monthly?', 'EMI இருக்கா?'] },
    { id: 'polish', question: 'Do you polish old furniture?', phrases: [] },
  ];
  const match = (t: string) => bestMatch(t, answers)?.id ?? null;
  it('finds the same question in other words', () => {
    assert.equal(match('do you offer emi'), 'emi');
    assert.equal(match('Can i pay monthly'), 'emi');
    assert.equal(match('emi இருக்கா'), 'emi');
    assert.equal(match('can you polish my old furniture please'), 'polish');
  });
  it('leaves different questions alone', () => {
    for (const t of ['teak bed', 'old sofa', 'do you deliver furniture to Erode', 'monthly offers', '?', 'how much is it']) assert.equal(match(t), null, t);
  });
});
