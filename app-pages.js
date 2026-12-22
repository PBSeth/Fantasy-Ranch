const managerMetricTabs = [
  { key:'legacy', label:'Legacy Score' },
  { key:'wins', label:'Season Wins' },
  { key:'pfpa', label:'PF/PA' },
  { key:'winpct', label:'<span>Career</span><span>Win%</span>', twoLine:true },
  { key:'finish', label:'Final Finish' }
];

function managerMetricTabMarkup(tab) {
  return `<button class="metric-tab ${tab.twoLine ? 'metric-tab-two-line ' : ''}${tab.key==='legacy'?'active':''}" data-metric="${tab.key}" aria-label="${tab.key==='winpct' ? 'Career Win%' : tab.label}">${tab.label}</button>`;
}

function h2hManagerKey(m) {
  return Object.entries(DATA.managers || {}).find(([,manager])=>manager===m)?.[0] || null;
}

function h2hOpponents(m) {
  const currentKey=h2hManagerKey(m);
  return Object.entries(DATA.managers || {})
    .filter(([key])=>key!==currentKey)
    .map(([key,manager])=>({
      key,
      manager,
      games:DATA.h2h?.records?.[currentKey]?.[key]?.games || 0
    }))
    .sort((a,b)=>managerDisplay(a.manager).localeCompare(managerDisplay(b.manager)));
}

function h2hRecordText(r) {
  if (!r) return '—';
  return r.t ? `${r.w}-${r.l}-${r.t}` : `${r.w}-${r.l}`;
}

function h2hOrderedSeries(currentKey, opponentKey) {
  return DATA.h2hSeries?.series?.[currentKey]?.[opponentKey] || [];
}

function h2hCurrentStreak(series) {
  if (!series.length) return '—';
  const last=series[series.length-1]?.result;
  let count=0;
  for(let i=series.length-1;i>=0;i--) {
    if(series[i]?.result!==last) break;
    count+=1;
  }
  return `${last}${count}`;
}

function h2hLastFiveMarkup(series) {
  const last=series.slice(-5);
  if (!last.length) return '<span class="h2h-last-empty">—</span>';
  return last.map(x=>`<span class="h2h-result-pill h2h-result-${String(x.result).toLowerCase()}" title="${x.year} Week ${x.week}">${x.result}</span>`).join('');
}

function h2hNameMarkup(manager) {
  const parts=String(managerDisplay(manager) || '').trim().split(/\s+/);
  if (parts.length < 2) return `<span>${parts[0] || '—'}</span><span>&nbsp;</span>`;
  return `<span>${parts[0]}</span><span>${parts.slice(1).join(' ')}</span>`;
}

function h2hScoreText(value) {
  const n=Number(value);
  if (!Number.isFinite(n)) return '—';
  return Number(n.toFixed(2)).toString();
}

function h2hMarginText(value) {
  const n=Number(value);
  if (!Number.isFinite(n)) return '—';
  const rounded=Number(n.toFixed(2));
  return `${rounded>0?'+':''}${rounded}`;
}

function h2hScoringExtremes(currentKey, opponentKey, expectedGames) {
  const through=Number(DATA.h2hLedger?.throughCompleteSeason || 0);
  const currentSeason=Number(DATA.h2hLedger?.currentSeason?.season || 0);
  const currentThroughWeek=Number(DATA.h2hLedger?.currentSeason?.throughWeek || 0);
  const meetings=(DATA.h2hLedger?.games || []).filter(g=>
    g.phase==='regular-season' &&
    (Number(g.season)<=through || (Number(g.season)===currentSeason && Number(g.week)<=currentThroughWeek)) &&
    ((g.managerA===currentKey && g.managerB===opponentKey) ||
     (g.managerA===opponentKey && g.managerB===currentKey))
  );
  const scored=meetings.filter(g=>
    g.scoreStatus==='exact' &&
    Number.isFinite(Number(g.scoreA)) &&
    Number.isFinite(Number(g.scoreB))
  );

  if (meetings.length!==expectedGames || scored.length!==expectedGames) {
    return {complete:false,scored:scored.length,total:expectedGames};
  }

  const rows=scored.map(g=>{
    const left=g.managerA===currentKey;
    const myScore=Number(left ? g.scoreA : g.scoreB);
    const oppScore=Number(left ? g.scoreB : g.scoreA);
    return {...g,myScore,oppScore,margin:myScore-oppScore};
  });
  const wins=rows.filter(x=>x.margin>0).sort((a,b)=>b.margin-a.margin);
  const losses=rows.filter(x=>x.margin<0).sort((a,b)=>a.margin-b.margin);
  return {complete:true,scored:scored.length,total:expectedGames,biggestWin:wins[0]||null,biggestLoss:losses[0]||null};
}

function h2hExtremeTile(label,row) {
  if (!row) {
    return `<div class="h2h-rivalry-stat"><strong>—</strong><span>${label}</span></div>`;
  }
  return `<div class="h2h-rivalry-stat">
    <strong>${h2hMarginText(row.margin)}</strong>
    <span>${label}</span>
    <small class="h2h-rivalry-detail">${row.season} W${row.week} • ${h2hScoreText(row.myScore)}–${h2hScoreText(row.oppScore)}</small>
  </div>`;
}

function h2hResultMarkup(m, opponentKey) {
  const currentKey=h2hManagerKey(m);
  const opponent=managerFromLabel(opponentKey);
  const r=DATA.h2h?.records?.[currentKey]?.[opponentKey];
  if (!opponent || !r || !r.games) {
    return `<div class="h2h-empty">No regular-season meetings logged with ${opponent ? managerDisplay(opponent) : 'this manager'}.</div>`;
  }

  const winPct=(r.w + (r.t || 0)*0.5) / r.games;
  const ordered=h2hOrderedSeries(currentKey,opponentKey);
  const streak=h2hCurrentStreak(ordered);
  const scoring=h2hScoringExtremes(currentKey,opponentKey,r.games);
  const seasons=[...(r.seasons || [])].sort((a,b)=>a.year-b.year).map(s=>`
    <span class="h2h-season-chip">
      <b>${s.year}</b>
      <span>${s.t ? `${s.w}-${s.l}-${s.t}` : `${s.w}-${s.l}`}</span>
    </span>`).join('');

  return `
    <div class="h2h-faceoff">
      <div class="h2h-faceoff-manager h2h-faceoff-left"><strong>${h2hNameMarkup(m)}</strong></div>
      <div class="h2h-faceoff-series">
        <strong>${h2hRecordText(r)}</strong>
      </div>
      <div class="h2h-faceoff-manager h2h-faceoff-right"><strong>${h2hNameMarkup(opponent)}</strong></div>
    </div>
    <div class="h2h-rivalry-stats">
      <div class="h2h-rivalry-stat"><strong>${r.games}</strong><span>Meetings</span></div>
      <div class="h2h-rivalry-stat"><strong>${(winPct*100).toFixed(1)}%</strong><span>Win%</span></div>
      <div class="h2h-rivalry-stat"><strong>${streak}</strong><span>Current streak</span></div>
      <div class="h2h-rivalry-stat h2h-last-five-stat"><div class="h2h-last-five">${h2hLastFiveMarkup(ordered)}</div><span>Last 5</span></div>
      ${scoring.complete
        ? h2hExtremeTile('Biggest win',scoring.biggestWin) + h2hExtremeTile('Biggest loss',scoring.biggestLoss)
        : `<div class="h2h-rivalry-stat"><strong>—</strong><span>Biggest win</span><small class="h2h-rivalry-detail">${scoring.scored}/${scoring.total} scores filed</small></div>
           <div class="h2h-rivalry-stat"><strong>—</strong><span>Biggest loss</span><small class="h2h-rivalry-detail">${scoring.scored}/${scoring.total} scores filed</small></div>`}
    </div>
    ${seasons ? `<div class="h2h-season-list">${seasons}</div>` : ''}`;
}

function careerMedianRecord(m, year=null) {
  const key=h2hManagerKey(m);
  const weeks=new Map();
  for(const g of DATA.h2hLedger?.games || []) {
    if(g.phase!=='regular-season' || (year!=null && Number(g.season)!==Number(year))) continue;
    const id=g.season+'-'+g.week;
    if(!weeks.has(id)) weeks.set(id,[]);
    weeks.get(id).push(g);
  }
  const r={w:0,l:0,t:0};
  for(const games of weeks.values()) {
    if(games.some(g=>g.scoreStatus!=='exact'||g.scoreA==null||g.scoreB==null||!Number.isFinite(Number(g.scoreA))||!Number.isFinite(Number(g.scoreB)))) continue;
    const scores=games.flatMap(g=>[{key:g.managerA,p:Math.round(Number(g.scoreA)*100)},{key:g.managerB,p:Math.round(Number(g.scoreB)*100)}]);
    const mine=scores.find(s=>s.key===key);
    if(!mine) continue;
    const sorted=scores.map(s=>s.p).sort((a,b)=>a-b);
    const mid=(sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
    r[mine.p>mid?'w':mine.p<mid?'l':'t']++;
  }
  return r.w+r.l+r.t ? h2hRecordText(r) : '—';
}

function renderManager(id) {
  setActiveNav('managers');
  const m=managerById(id);
  if (!m) return renderNotFound();
  const careerPF=(m.seasons || []).reduce((sum,s)=>sum+(Number.isFinite(Number(s.pf))?Number(s.pf):0),0);
  const careerPA=(m.seasons || []).reduce((sum,s)=>sum+(Number.isFinite(Number(s.pa))?Number(s.pa):0),0);
  const hasCareerPF=(m.seasons || []).some(s=>s.pf!=null && Number.isFinite(Number(s.pf)));
  const hasCareerPA=(m.seasons || []).some(s=>s.pa!=null && Number.isFinite(Number(s.pa)));
  const h2hOpps=h2hOpponents(m);
  const defaultH2HOpponent=[...h2hOpps].sort((a,b)=>b.games-a.games || managerDisplay(a.manager).localeCompare(managerDisplay(b.manager)))[0]?.key || '';
  app.innerHTML = `
    <section class="profile-hero">
      <div>
        <a class="back-link" href="#managers">← Managers</a>
        <div class="profile-name-row"><h1>${managerDisplay(m)}</h1><span class="status ${m.active2025 ? '' : 'alumni'}">${m.active2025 ? 'Active' : 'RIP'}</span></div>
      </div>
      <div class="legacy-badge"><small>Legacy Score</small><strong>${fmt.format(m.legacyScore || 0)}</strong></div>
    </section>
    <section class="profile-grid">
      <div class="panel chart-panel">
        <div class="panel-title career-overview-title"><h3>Career Overview</h3><small class="champ-legend"><span class="legend-gold-dot"></span> = 🏆</small></div>
        <div class="metric-tabs" id="metricTabs">${managerMetricTabs.map(managerMetricTabMarkup).join('')}</div>
        <div class="chart-wrap" id="chartWrap">${chartSVG(m,'legacy')}</div>
      </div>
      <div class="stat-stack career-stat-pairs" style="grid-template-columns:repeat(2,minmax(0,1fr))">
        <div class="big-stat"><strong>${safe(managerRecord(m))}</strong><span>H2H Record</span></div>
        <div class="big-stat"><strong>${careerMedianRecord(m)}</strong><span>Median Record</span></div>
        <div class="big-stat championship-stat"><strong>${m.titles}</strong><span>Championships</span></div>
        <div class="big-stat"><strong>${m.playoffWins || 0}</strong><span>Playoff wins</span></div>
        <div class="big-stat"><strong>${m.avgFinish ? fmt1.format(m.avgFinish) : '—'}</strong><span>Average finish</span></div>
        <div class="big-stat"><strong>${m.winPct != null ? winPct3(m.winPct) : '—'}</strong><span>Career Win%</span></div>
        <div class="big-stat"><strong>${hasCareerPF ? fmt1.format(careerPF) : '—'}</strong><span>Career PF</span></div>
        <div class="big-stat"><strong>${hasCareerPA ? fmt1.format(careerPA) : '—'}</strong><span>Career PA</span></div>
      </div>
    </section>
    <section class="section h2h-section">
      <div class="section-head">
        <div>
          <h2>Head to Head</h2>
          <p>Regular season</p>
        </div>
      </div>
      <div class="panel h2h-panel">
        <div class="h2h-picker">
          <label for="h2hOpponent">Opponent</label>
          <select id="h2hOpponent">
            ${h2hOpps.map(o=>`<option value="${o.key}" ${o.key===defaultH2HOpponent?'selected':''}>${managerDisplay(o.manager)}</option>`).join('')}
          </select>
        </div>
        <div id="h2hResult" class="h2h-result">${defaultH2HOpponent ? h2hResultMarkup(m,defaultH2HOpponent) : '<div class="h2h-empty">No opponents available.</div>'}</div>
      </div>
    </section>
    <section class="section profile-year-section">
      <div class="section-head"><h2>Year by year</h2></div>
      <div class="table-wrap"><table><thead><tr><th>Year</th><th>Finish</th><th>H2H Record</th><th>Median Record</th><th>Playoffs</th><th>Top Pick</th><th>PF</th><th>PA</th></tr></thead><tbody>${profileTable(m)}</tbody></table></div>
      ${m.topPick2026 && !m.seasons.some(s=>s.year===2026) ? `<div class="notice top-pick-current"><strong>2026 Top Pick:</strong> ${m.topPick2026}</div>` : ''}
    </section>`;
  document.getElementById('metricTabs')?.addEventListener('click',e=>{
    const b=e.target.closest('[data-metric]'); if(!b) return;
    document.querySelectorAll('.metric-tab[data-metric]').forEach(x=>x.classList.toggle('active',x===b));
    document.getElementById('chartWrap').innerHTML=chartSVG(m,b.dataset.metric);
  });
  document.getElementById('h2hOpponent')?.addEventListener('change',e=>{
    document.getElementById('h2hResult').innerHTML=h2hResultMarkup(m,e.target.value);
  });
}

function seasonRows(year) {
  return allManagers().map(m=>{
    const s=m.seasons.find(x=>x.year===year);
    return s && (s.record || s.finish) ? {m,s}:null;
  }).filter(Boolean).sort((a,b)=>(a.s.finish??999)-(b.s.finish??999));
}

function renderSeasons(year=2025) {
  setActiveNav('seasons');
  year=Number(year)||2025;
  const rows=seasonRows(year);
  const champ=DATA.champions[String(year)];
  const champManager = champ ? fullManagerName(champ.manager) : '—';
  const points = rows.filter(x=>x.s.pf!=null).sort((a,b)=>b.s.pf-a.s.pf);
  app.innerHTML=`
    <header class="page-head compact-page-head"><h1>${year}</h1></header>
    <div class="season-selector"><label for="seasonSelect"><strong>Season</strong></label><select id="seasonSelect">${Array.from({length:14},(_,i)=>2025-i).map(y=>`<option value="${y}" ${y===year?'selected':''}>${y}</option>`).join('')}</select></div>
    <div class="season-summary">
      <div class="kpi"><div class="kpi-label">Champion</div><div class="kpi-value">${champManager}</div></div>
      <div class="kpi"><div class="kpi-label">League size</div><div class="kpi-value">${rows.length}</div></div>
      <div class="kpi"><div class="kpi-label">Points leader</div><div class="kpi-value">${points[0] ? managerDisplay(points[0].m) : '—'}</div></div>
    </div>
    <section class="section"><div class="table-wrap"><table><thead><tr><th>Finish</th><th>Manager</th><th>Record</th><th>Playoffs</th><th>PF</th><th>PA</th></tr></thead><tbody>${rows.map(({m,s})=>`<tr><td class="cell-rank">${s.finish?`${s.finish}`:'—'}</td><td><a class="text-link" href="#manager/${m.id}">${managerDisplay(m)}</a></td><td>${safe(s.record)}</td><td>${safe(s.playoffRecord)}</td><td>${s.pf!=null?fmt1.format(s.pf):'—'}</td><td>${s.pa!=null?fmt1.format(s.pa):'—'}</td></tr>`).join('')}</tbody></table></div></section>`;
  document.getElementById('seasonSelect')?.addEventListener('change',e=>location.hash=`seasons/${e.target.value}`);
}

function renderNotFound(){ setActiveNav(''); app.innerHTML=`<header class="page-head"><h1>Not found</h1><p><a class="text-link" href="#home">Back to the Ranch →</a></p></header>`; }

function router(){
  const [page='home',arg]=routeParts();
  if(page==='home') renderHome();
  else if(page==='managers') renderManagers();
  else if(page==='manager') renderManager(arg);
  else if(page==='seasons') renderSeasons(arg||2025);
  else renderNotFound();
  window.scrollTo({top:0,behavior:'auto'});
}

function buildH2HViewsFromLedger(ledger) {
  const records={};
  const series={};
  const through=Number(ledger?.throughCompleteSeason || 0);
  const currentSeason=Number(ledger?.currentSeason?.season || 0);
  const currentThroughWeek=Number(ledger?.currentSeason?.throughWeek || 0);
  const games=(ledger?.games || [])
    .filter(g=>g.phase==='regular-season' && (
      Number(g.season)<=through ||
      (Number(g.season)===currentSeason && Number(g.week)<=currentThroughWeek)
    ))
    .slice()
    .sort((a,b)=>Number(a.season)-Number(b.season) || Number(a.week)-Number(b.week) || String(a.managerA).localeCompare(String(b.managerA)));

  const add=(manager,opponent,result,year,week)=>{
    records[manager] ||= {};
    const r=records[manager][opponent] ||= {w:0,l:0,t:0,games:0,seasons:[]};
    r.games+=1;
    if(result==='W') r.w+=1;
    else if(result==='L') r.l+=1;
    else r.t+=1;

    let s=r.seasons.find(x=>x.year===Number(year));
    if(!s) {
      s={year:Number(year),w:0,l:0,t:0,games:0};
      r.seasons.push(s);
    }
    s.games+=1;
    if(result==='W') s.w+=1;
    else if(result==='L') s.l+=1;
    else s.t+=1;

    series[manager] ||= {};
    series[manager][opponent] ||= [];
    series[manager][opponent].push({year:Number(year),week:Number(week),result});
  };

  games.forEach(g=>{
    add(g.managerA,g.managerB,g.resultA,g.season,g.week);
    add(g.managerB,g.managerA,g.resultB,g.season,g.week);
  });

  Object.values(records).forEach(opps=>{
    Object.values(opps).forEach(r=>r.seasons.sort((a,b)=>b.year-a.year));
  });

  return {
    h2h:{
      scope:'regular-season',
      throughSeason:currentSeason || through,
      source:'data-h2h-ledger.json',
      records
    },
    h2hSeries:{
      scope:'regular-season',
      throughSeason:currentSeason || through,
      source:'data-h2h-ledger.json',
      series
    }
  };
}

// Merge verified regular-season results once, before career aggregates are calculated.
function applyCompletedRegularSeason(){
  const ledger=DATA.h2hLedger, current=ledger?.currentSeason;
  if(!current?.regularSeasonComplete || !Array.isArray(current.playoffSeeds)) return;
  const year=Number(current.season), rows=new Map();
  for(const g of ledger.games||[]){
    if(Number(g.season)!==year || g.phase!=='regular-season' || Number(g.week)>current.throughWeek) continue;
    for(const side of ['A','B']){
      const key=g['manager'+side], other=side==='A'?'B':'A';
      const row=rows.get(key)||{w:0,l:0,t:0,pf:0,pa:0};
      row[g['result'+side]==='W'?'w':g['result'+side]==='L'?'l':'t']++;
      row.pf+=Math.round(Number(g['score'+side])*100);
      row.pa+=Math.round(Number(g['score'+other])*100);
      rows.set(key,row);
    }
  }
  for(const [key,row] of rows){
    const m=DATA.managers[key];
    if(!m || (m.seasons||[]).some(s=>Number(s.year)===year)) continue;
    const games=row.w+row.l+row.t;
    if(games!==Number(current.throughWeek)) continue;
    m.seasons=[...(m.seasons||[]),{year,record:[row.w,row.l,...(row.t?[row.t]:[])].join('-'),
      pf:row.pf/100,pa:row.pa/100,pfGame:row.pf/100/games,paGame:row.pa/100/games,
      diffGame:(row.pf-row.pa)/100/games,topPick:m.topPick2026,
      regularSeasonComplete:true,postseasonPending:true,
      ...(current.playoffSeeds.includes(key)?{playoffRecord:'0-0',playoffQualified:true}:{})}];
  }
}

// Championship-bracket games are separate from regular-season H2H and median scoring.
function applyCurrentPostseason(){
  const current=DATA.h2hLedger?.currentSeason;
  const rounds=current?.postseason?.rounds;
  if(!Array.isArray(rounds)) return;
  const records=new Map((current.playoffSeeds||[]).map(key=>[key,{w:0,l:0}]));
  for(const round of rounds){
    // Ranch's historical convention credits a first-round bye as a playoff win.
    for(const key of round.byes||[]){
      if(records.has(key)) records.get(key).w++;
    }
    for(const g of round.games||[]){
      if(!records.has(g.managerA) || !records.has(g.managerB)) continue;
      if(g.winner!==g.managerA && g.winner!==g.managerB) continue;
      records.get(g.winner).w++;
      records.get(g.winner===g.managerA?g.managerB:g.managerA).l++;
    }
  }
  for(const [key,r] of records){
    const m=DATA.managers[key];
    const s=m?.seasons?.find(s=>Number(s.year)===Number(current.season));
    if(!s?.postseasonPending || !s.playoffQualified) continue;
    const previousWins=Number(s.playoffRecord?.split('-')[0])||0;
    s.playoffRecord=`${r.w}-${r.l}`;
    m.playoffWins=(Number(m.playoffWins)||0)+r.w-previousWins;
  }
}

async function boot(){
  try {
    const files=[
      '/data-core.json',
      '/data-managers-1.json','/data-managers-2.json','/data-managers-3.json','/data-managers-4.json','/data-managers-5.json',
      '/data-scoring-2012-2015.json','/data-scoring-2016-2018.json','/data-scoring-2019-2021.json','/data-scoring-2022-2024.json',
      '/data-h2h-ledger.json?v=17','/data-scoring-records.json'
    ];
    const parts=await Promise.all(files.map(f=>fetch(f).then(r=>{if(!r.ok)throw new Error(`Data ${r.status}: ${f}`);return r.json();})));
    const h2hLedger=parts[10];
    const scoringRecords=parts[11];
    const h2hViews=buildH2HViewsFromLedger(h2hLedger);
    DATA={...parts[0],managers:Object.assign({},...parts.slice(1,6)),h2hLedger,scoringRecords,...h2hViews};
    const scoringHistory=Object.assign({},...parts.slice(6,10));
    applyScoringHistory(scoringHistory);
    applyCompletedRegularSeason();
    applyCurrentPostseason();
    normalizeCareerAggregates();
    router();
  } catch(err){ console.error(err); app.innerHTML=`<div class="notice">The Ranch data failed to load. ${err.message}</div>`; }
}

window.addEventListener('hashchange',router);
boot();
