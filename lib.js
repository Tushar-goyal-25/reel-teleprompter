// Pure helpers shared by the app and the tests. No DOM access here.
(function(root){
  'use strict';
  const norm=w=>String(w).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
  const words=s=>{s=String(s||'').trim();return s?s.split(/\s+/):[]};

  // Short phrases for phrase mode: break on punctuation, never more than four words.
  function phrases(s,max=4){
    const out=[];let cur=[];
    for(const w of words(s)){
      cur.push(w);
      if(cur.length>=max||(cur.length>=2&&/[.,!?;:\u2014-]["')\]]?$/.test(w))){out.push(cur.join(' '));cur=[]}
    }
    if(cur.length)out.push(cur.join(' '));
    return out;
  }

  // How long a phrase stays up: its words at the chosen pace, plus a breath at sentence ends.
  function phraseMs(p,wpm){
    const n=words(p).length;
    return n/(wpm/60)*1000+(/[.!?]["')\]]?$/.test(p)?350:/[,;:]["')\]]?$/.test(p)?150:0);
  }

  const seconds=(n,wpm)=>Math.round(n/(wpm/60));
  function clock(s){s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}

  // Voice follow: line up the last few spoken words with the script near the current position.
  // Returns the index of the next word to be read.
  function follow(tokens,pos,spoken){
    const tail=spoken.map(norm).filter(Boolean).slice(-5);
    if(!tail.length||!tokens.length)return pos;
    let best=-1,bestScore=0;
    const from=Math.max(0,pos-4),to=Math.min(tokens.length-1,pos+24);
    for(let i=from;i<=to;i++){
      let score=0;
      for(let k=0;k<tail.length;k++){
        const j=i-(tail.length-1-k);
        if(j>=0&&tokens[j]===tail[k])score+=k===tail.length-1?2:1;
      }
      if(tokens[i]!==tail[tail.length-1])continue;
      score-=Math.abs(i-pos)*0.04+(i<pos-1?0.6:0);
      if(score>bestScore){bestScore=score;best=i}
    }
    if(best<0)return pos;
    // Going backwards needs more than one matching word, so a stray "the" cannot rewind.
    if(best+1<pos&&bestScore<2.9)return pos;
    return bestScore>=1.9?best+1:pos;
  }

  function title(script){
    if(script.title&&script.title.trim())return script.title.trim();
    const first=String(script.body||'').trim().split('\n')[0].trim();
    return first?(first.length>48?first.slice(0,46).trimEnd()+'\u2026':first):'Untitled';
  }

  const api={norm,words,phrases,phraseMs,seconds,clock,follow,title};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.Lensline=api;
})(this);
