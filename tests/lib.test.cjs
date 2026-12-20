const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../lib.js');

test('phrases break on punctuation and never run past four words',()=>{
  assert.deepEqual(L.phrases('Hi there. This is a longer sentence that keeps going, then stops!'),
    ['Hi there.','This is a longer','sentence that keeps going,','then stops!']);
  assert.deepEqual(L.phrases('  '),[]);
});

test('sentence ends hold longer than commas, which hold longer than plain words',()=>{
  const plain=L.phraseMs('one two',120),comma=L.phraseMs('one two,',120),stop=L.phraseMs('one two.',120);
  assert.equal(plain,1000);assert.ok(comma>plain);assert.ok(stop>comma);
});

test('clock and duration estimate',()=>{
  assert.equal(L.clock(0),'0:00');assert.equal(L.clock(75.4),'1:15');
  assert.equal(L.seconds(140,140),60);
});

test('titles fall back to the first line, then Untitled',()=>{
  assert.equal(L.title({title:' Launch ',body:'x'}),'Launch');
  assert.equal(L.title({title:'',body:'\n  First line here\nsecond'}),'First line here');
  assert.equal(L.title({title:'',body:''}),'Untitled');
  assert.ok(L.title({body:'a'.repeat(80)}).length<=47);
});

const script='Hey quick one before you scroll past we just shipped the thing you asked for';
const tokens=L.words(script).map(L.norm);

test('voice follow moves forward as words are spoken',()=>{
  let pos=0;
  pos=L.follow(tokens,pos,['hey']);assert.equal(pos,1);
  pos=L.follow(tokens,pos,'hey quick one before'.split(' '));assert.equal(pos,4);
  // Interim results repeat; the same words must not push it further.
  assert.equal(L.follow(tokens,pos,'hey quick one before'.split(' ')),4);
  pos=L.follow(tokens,pos,'you scroll past we just'.split(' '));assert.equal(pos,9);
});

test('voice follow skips over a few missed words but ignores far-away matches',()=>{
  // "you scroll" was not recognised; "past we" still lines up.
  assert.equal(L.follow(tokens,4,['past','we']),8);
  // A lone common word far ahead does not jump.
  assert.equal(L.follow(tokens,0,['the']),0);
});

test('voice follow only goes back when several words agree',()=>{
  assert.equal(L.follow(tokens,9,['hey']),9);
  assert.equal(L.follow(tokens,9,['you','scroll','past']),7);
});

test('normalising ignores case, accents and punctuation',()=>{
  assert.equal(L.norm('Café,'),'cafe');assert.equal(L.norm("You've"),'youve');
});
