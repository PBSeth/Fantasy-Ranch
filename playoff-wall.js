// Playoff Wall of Fame awards.
// Replaces playoff counting awards with completed-season average wins;
// retains highest/lowest playoff percentage.
(function () {
  function playoffCard(title, value, manager, detail='') {
    return `<div class="wall-high-card">
      <div class="wall-high-label">${title}</div>
      <div class="wall-high-value">${value}</div>
      <div class="wall-high-name">${compactManagerName(manager)}</div>
      ${detail ? `<div class="wall-high-detail">${detail}</div>` : ''}
    </div>`;
  }

  function playoffRows() {
    return allManagers().map(m => {
      const seasons=careerTotals(m).seasons;
      const appearances=(m.seasons || []).filter(s=>s.playoffRecord).length;
      return {
        m,
        seasons,
        appearances,
        rate:seasons ? appearances/seasons : null
      };
    });
  }

  function replacePlayoffAwards() {
    const grid=document.querySelector('.highlights-grid');
    if (!grid) return;

    const cards=[...grid.querySelectorAll('.wall-high-card')];
    const winsCard=cards.find(card=>card.querySelector('.wall-high-label')?.textContent.trim()==='Playoff wins');
    const appsCard=cards.find(card=>card.querySelector('.wall-high-label')?.textContent.trim()==='Playoff appearances');
    if (!winsCard || !appsCard) return;

    const rows=playoffRows();
    const eligible=rows.filter(x=>x.seasons>=2 && x.rate!=null);
    if (!eligible.length) return;

    const highest=[...eligible].sort((a,b)=>b.rate-a.rate || b.seasons-a.seasons)[0];
    const lowest=[...eligible].sort((a,b)=>a.rate-b.rate || b.seasons-a.seasons)[0];

    const averages=allManagers().map(m=>{
      const records=(m.seasons || []).filter(s=>!DATA.h2hLedger?.currentSeason || Number(s.year)!==Number(DATA.h2hLedger.currentSeason.season) || DATA.h2hLedger.currentSeason.status==='complete').map(s=>parseSeasonRecord(s.record)).filter(Boolean);
      const wins=records.reduce((sum,r)=>sum+r.wins,0);
      return {m,seasons:records.length,wins,avg:records.length?wins/records.length:0};
    }).filter(x=>x.seasons>=3);
    if (!averages.length) return;
    const high=[...averages].sort((a,b)=>b.avg-a.avg || b.seasons-a.seasons)[0];
    const low=[...averages].sort((a,b)=>a.avg-b.avg || b.seasons-a.seasons)[0];
    const avgCard=(title,x)=>playoffCard(title,x.avg.toFixed(2),x.m,`${x.seasons} seasons · 3 season min.`);
    winsCard.outerHTML=avgCard('Highest Avg. Wins / Season',high);
    appsCard.outerHTML=avgCard('Lowest Avg. Wins / Season',low);
    const anchor=[...grid.querySelectorAll('.wall-high-card')].find(card=>card.querySelector('.wall-high-label')?.textContent.trim()==='Lowest Avg. Wins / Season');

    const holder=document.createElement('div');
    holder.innerHTML=[
      playoffCard('Highest Playoff %', formatSeasonRate(highest.rate), highest.m, `${highest.appearances} of ${highest.seasons} seasons`),
      playoffCard('Lowest Playoff %', formatSeasonRate(lowest.rate), lowest.m, `${lowest.appearances} of ${lowest.seasons} seasons`)
    ].join('');
    const rateCards=[...holder.children];
    anchor.insertAdjacentElement('afterend',rateCards[0]);
    rateCards[0].insertAdjacentElement('afterend',rateCards[1]);
  }

  const baseRenderHome=renderHome;
  renderHome=function () {
    baseRenderHome();
    replacePlayoffAwards();
  };
})();
