import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bestMatch, maskPersonal } from '../src/chat/chat-text';
import { siteAnswer, type SiteFacts } from '../src/chat/site-answers';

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

describe('chat: answers from the website', () => {
  const facts: SiteFacts = {
    store: { name: 'SSS Furniture', phone: '+91 93420 83981', email: 'care@sssfurniture.co.in', supportHours: 'Mon to Sat, 10am to 5pm', address: 'Saniyasi Gundu, Salem' },
    payment: { online: true, cod: false },
    categories: [{ name: 'Bedroom', slug: 'bedroom' }],
    pages: [
      { slug: 'about', type: 'STATIC', title: 'About SSS Furniture', blocks: [{ data: { body: 'SSS Furniture is a wooden furniture maker in Salem led by proprietor Yogeshwaran S.\n\n## How we make it\nOur workshop seasons the wood and cuts the joints by hand.\n\n## How we price\nWe never charge above the MRP.' } }] },
      { slug: 'faq', type: 'FAQ', title: 'Frequently asked questions', blocks: [{ data: { items: [
        { q: 'Do prices include GST?', a: 'Yes. Every price on the site includes GST.' },
        { q: 'Do you assemble the furniture?', a: 'Yes. Our team assembles beds and sofas on delivery.' },
        { q: 'Will it fit through my door?', a: 'Most pieces fit through an 80 cm door.' },
        { q: 'How long do refunds take?', a: 'Refunds take 5 to 7 working days.' }] } }] },
      { slug: 'returns', type: 'POLICY', title: 'Returns and refunds', blocks: [{ data: { body: 'In short: you can return most items within 7 days of delivery.\n\n## How to return\n1. Open your order.\n2. Pick the items.' } }] },
      { slug: 'warranty', type: 'POLICY', title: 'Warranty', blocks: [{ data: { body: 'Every product page shows its warranty period, from 1 to 5 years.\n\n## Making a claim\nEmail us with your order number and photos.' } }] },
      { slug: 'shipping', type: 'POLICY', title: 'Shipping and delivery', blocks: [{ data: { body: 'We deliver across India from Salem.\n\n## Delivery charges\nDelivery is free on orders above ₹25,000.\n\n## If something arrives damaged\nTell us within 48 hours with photos.' } }] },
    ],
  };
  const cases: [string, RegExp][] = [
    ['tell about your ss furniture', /wooden furniture maker in Salem/],
    ['tell about your shop', /wooden furniture maker in Salem/],
    ['who is the owner', /Yogeshwaran/],
    ['உங்கள் கடை பற்றி சொல்லுங்கள்', /சேலத்தில்/],
    ['who are you?', /Sofi.*not a real person/s],
    ['where are you located', /Saniyasi Gundu/],
    ['what time do you open', /10am to 5pm/],
    ['is cash on delivery available', /don’t take cash on delivery/],
    ['how can i pay', /UPI/],
    ['is gst included in the price', /includes GST/],
    ['can i return a bed', /within 7 days/],
    ['how long for refund', /5 to 7 working days/],
    ['wardrobe warranty', /1 to 5 years/],
    ['delivery charges?', /free on orders above/],
    ['my sofa came damaged', /48 hours/],
    ['will you install the bed', /assembles/],
    ['will it fit my door', /80 cm/],
    ['how do you make the furniture', /joints by hand/],
  ];
  for (const [q, want] of cases) it(q, () => {
    const a = siteAnswer(q, facts);
    assert.match(a?.text ?? 'nothing', want);
    assert.equal(a!.strong, true);
  });
  for (const q of ['which is better teak or oak', 'how to choose a sofa', 'teak bed', 'show me wardrobes', 'recliner sofa', 'asdfgh', 'mattress under 20000', 'king size bed']) {
    it(`leaves "${q}" to the product search`, () => assert.notEqual(siteAnswer(q, facts)?.strong, true));
  }
});
