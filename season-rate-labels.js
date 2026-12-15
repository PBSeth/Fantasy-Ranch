// Remove redundant winning/losing season rate awards from the Wall of Fame.
// Underlying league history and calculations remain untouched.
(function () {
  const baseRenderHome=renderHome;
  renderHome=function () {
    baseRenderHome();
    const grid=document.querySelector('.highlights-grid');
    if (!grid) return;
    grid.querySelectorAll('.wall-high-card').forEach(card=>{
      const label=card.querySelector('.wall-high-label')?.textContent.trim() || '';
      if (/^(Highest|Lowest) (Winning|Losing) Season Rate\b/i.test(label)) card.remove();
    });
  };
})();

// Include verified regular-season results in Wall awards without finalizing
// postseason history or modifying the underlying manager profiles.
(function(){
  const base=renderHome;
  renderHome=function(){
    const ledger=DATA.h2hLedger, current=ledger?.currentSeason;
    if(!current?.regularSeasonComplete || !Array.isArray(current.playoffSeeds)) return base();
    const year=Number(current.season), rows=new Map(), saved=[];
    for(const g of ledger.games||[]){
      if(Number(g.season)!==year || g.phase!=='regular-season' || Number(g.week)>current.throughWeek) continue;
      for(const side of ['A','B']){
        const key=g['manager'+side], other=side==='A'?'B':'A';
        const row=rows.get(key)||{w:0,l:0,t:0,pf:0,pa:0};
        const result=g['result'+side];
        row[result==='W'?'w':result==='L'?'l':'t']++;
        row.pf+=Math.round(Number(g['score'+side])*100);
        row.pa+=Math.round(Number(g['score'+other])*100);
        rows.set(key,row);
      }
    }
    try{
      for(const [key,row] of rows){
        const m=DATA.managers[key];
        if(!m || (m.seasons||[]).some(s=>Number(s.year)===year)) continue;
        saved.push([m,m.seasons]);
        const previous=careerTotals(m);
        m.seasons=[...(m.seasons||[]),{year,record:[row.w,row.l,...(row.t?[row.t]:[])].join('-'),
          pf:row.pf/100,pa:row.pa/100,cumulativeWins:previous.wins+row.w,
          ...(current.playoffSeeds.includes(key)?{playoffRecord:'0-0'}:{})}];
      }
      return base();
    }finally{
      for(const [m,seasons] of saved)m.seasons=seasons;
    }
  };
})();
