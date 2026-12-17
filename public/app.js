'use strict'
const $=id=>document.getElementById(id),main=$('main'),all=s=>Array.from(document.querySelectorAll(s))
const gateway='https://gateway.tokenocean.net/'
const ext=url=>`href="${url}" target="_blank" rel="noopener noreferrer"`
const link=(label,key,c='more')=>`<a class="${c}" ${key==='console'?ext(gateway):'href="#'+key+'"'}>${label}</a>`
const cta=(text,to,secondary='',to2='')=>`<div class="actions">${link(text,to,'btn')}${secondary?link(secondary,to2,'btn light'):''}</div>`
const tag=t=>`<p class="kicker">${t}</p>`
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const sign='Connect Global Compute,<br><em>Fuel the Future of Intelligence</em>'
const bannerA=`<p class="example-banner"><b>Example content.</b> Opportunities shown are illustrative examples, not live listings. <a href="#privacy">How listings data is used</a></p>`
const bannerB=`<p class="example-banner"><b>Example content.</b> Opportunities shown are illustrative examples, not live listings. All submissions are manually reviewed before publication. <a href="#privacy">How listings data is used</a></p>`

const bdEmail=$('bd-address').textContent.trim()
const bdLink=`<a href="mailto:${bdEmail}" class="mail-link">${bdEmail}</a>`
function composeLink(topic,entries){
 const title=String(new Map(entries).get('Subject')||'').replace(/[\u0000-\u001F\u007F]+/g,' ').trim()
 const encode=value=>encodeURIComponent(value.toWellFormed?.() ?? value)
 const mailTitle='Token Ocean | '+topic+(title?' - '+title:'')
 const start='mailto:'+bdEmail+'?subject='+encode(mailTitle)
 const body=entries.map(([name,v])=>name+' — '+v.trim()).join('\n\n').replace(/\r\n|\n|\r/g,'\r\n')
 const full=start+'&body='+encode(body)
 // Avoid a partially truncated message in mail clients with short URL limits.
 const manual=full.length>1800
 return {url:manual?start:full,manual,body}
}
async function copyToClipboard(value,btn){
 const status=$(btn.id==='copy-address'?'mail-status':'brief-status')
 try{
  await navigator.clipboard.writeText(value)
  status.textContent=btn.id==='copy-address'?'Email address copied.':'Brief copied. Paste it into your email.'
 }catch{
  const area=document.createElement('textarea')
  area.value=value;area.readOnly=true;area.rows=btn.id==='copy-address'?1:5
  area.setAttribute('aria-label','Text to copy')
  status.textContent='Select and copy the text below.'
  status.appendChild(area);area.focus();area.select()
 }
}

const prod=[
 ['factory','waves','Operate and commercialize','Turn GPU capacity into a service AI teams can buy. Match workloads, optimize inference and reach customers.'],
 ['infrastructure','stack','Deploy regional capacity','Plan power, cooling, networking and GPU capacity for the region where inference needs to run.'],
 ['models','ring','Access model inference','Compare shared API access and dedicated deployments for your traffic, latency and data requirements.'],
 ['enterprise','mesh','Build an AI pilot','Test an agent on a real business workflow. Measure completed tasks, quality and cost before expanding.']
]
const keys=prod.map(p=>p[0])
const regions=[
 ['na','North America',30.8,30.2,'Model access for application teams','Evaluate burst traffic, prompt caching and regional fallback for coding and enterprise workflows.'],
 ['sa','South America',37.1,74.6,'Local inference and delivery','Compare local processing with a remote endpoint. Measure network latency and agree who supports each language.'],
 ['eu','Europe',52,23.6,'Regional hosting and inference','Define where prompts, logs and backups may be processed, then evaluate dedicated capacity and local operations.'],
 ['af','Africa',57.1,65.2,'Site readiness and connectivity','Compare available power, resilient connections and on-site engineering support before scheduling a test.'],
 ['as','Asia',79,57,'Model deployment and optimization','Test multilingual workloads against regional GPU profiles, concurrency targets and model licensing terms.'],
 ['oc','Oceania',90,79,'Dedicated capacity and support','Set operating hours, isolation requirements and recovery options for local enterprise deployments.']
]
const regionBy=id=>regions.find(p=>p[0]===id)
const nameOf=id=>regionBy(id)?.[1]||'All regions'
let cycle, alignTimer, galleryIndex=0
$('identity').prepend(document.querySelector('header .brand').cloneNode(true))
function menu(on){$('svmenu').hidden=!on;$('svc').setAttribute('aria-expanded',on)}
function mobile(on){$('nav').classList.toggle('open',on);$('hamb').setAttribute('aria-expanded',on)}
$('svc').onclick=()=>menu($('svmenu').hidden)
$('hamb').onclick=()=>{mobile(!$('nav').classList.contains('open'));menu(false)}
document.addEventListener('click',e=>{if(!e.target.closest('.drop')||e.target.closest('a'))menu(false);if(!e.target.closest('header')||e.target.closest('a'))mobile(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('svmenu').hidden){menu(false);$('svc').focus()}else if(e.key==='Escape'&&$('nav').classList.contains('open')){mobile(false);$('hamb').focus()}})
document.addEventListener('focusin',e=>{if(!e.target.closest('.drop'))menu(false);if(!e.target.closest('header'))mobile(false)})
function atlas(active='',dark=false){
return `<div class="atlas"><img src="art/${dark?'darkmap':'atlas'}.webp" loading="lazy" alt="Illustrative map of regional inference opportunities">
<svg aria-hidden="true" viewBox="0 0 893 410"><path d="M464 96 Q545 150 510 267 Q610 340 705 234 Q792 216 803 323 M510 267 Q406 229 331 305"/></svg>
${regions.map(([id,n,x,y])=>`<a class="pin ${active===id?'chosen':''} p${id}" style="left:${x}%;top:${y}%" href="#global/${id}"><b>${n}</b></a>`).join('')}</div>`}
function hero(){
const p=[['North America','na',62.95,33.2],['South America','sa',64.55,64.45],['Europe','eu',77.85,30.3],['East Asia','as',88.72,45],['Southeast Asia','as',85.78,62.3]]
return `<section class="hero"><div class="ocean"><img src="art/sea.webp" fetchpriority="high" alt="A blue wave connecting global compute markets">
${p.map(([label,id,x,y])=>`<a href="#global/${id}" class="beacon" style="left:${x}%;top:${y}%"><span>${label}</span></a>`).join('')}</div>
<div class="shell pitch">${tag('Token Factory Operations &amp; Commercialization')}<h1>${sign}</h1>
<p class="deck">We help GPU operators turn capacity into revenue and give AI teams access to inference in the regions they serve.</p>
${cta('Explore Token Factory','factory','Partner with us','partners')}</div></section>`}
function gallery(){
return `<section class="gallery" id="gallery" aria-label="Explore four products">
${prod.map(([k,img,summary,desc],i)=>`<article class="pane ${k} ${i===galleryIndex?'on':''}">
<img class="object" src="art/${img}.webp" loading="lazy" alt="">
<h2><button data-pane="${i}" aria-expanded="${i===galleryIndex}" aria-controls="copy-${k}">${pages[k][0]}<span aria-hidden="true"></span></button></h2>
<div class="panecopy" id="copy-${k}" ${i===galleryIndex?'':'inert'}><h3>${summary}</h3><p>${desc}</p>${link('Explore '+pages[k][0],k,'btn')}</div>
<span class="smalltitle">${summary}</span></article>`).join('')}</section>`}
function bindGallery(){
const panes=all('.pane'),buttons=all('[data-pane]')
function select(j){
 galleryIndex=j
 clearTimeout(alignTimer)
 panes.forEach((el,i)=>{el.classList.toggle('on',j===i);buttons[i].setAttribute('aria-expanded',j===i);el.querySelector('.panecopy').toggleAttribute('inert',j!==i)})
 syncTab()
 if(matchMedia('(max-width: 760px)').matches){
  const origin=document.activeElement
  alignTimer=setTimeout(()=>{
   // Skip the auto-scroll when the user has already moved focus or started scrolling.
   if(document.activeElement!==origin&&!panes[j].contains(document.activeElement))return
   let box=panes[j].getBoundingClientRect()
   if(box.top<68||box.bottom>innerHeight)panes[j].scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  },280)
 }
}
// Roving tabindex: inside inactive (inert) panes the heading button is removed
// from the tab order, so keyboard users can always Tab past the gallery.
function syncTab(){buttons.forEach((b,i)=>b.setAttribute('tabindex',i===galleryIndex?'0':'-1'))}
syncTab()
panes.forEach((el,i)=>{
 el.onclick=e=>{if(e.target.closest('a'))return;if(i===galleryIndex){location.hash=prod[i][0];return}select(i)}
 buttons[i].onkeydown=e=>{let dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];if(dir){e.preventDefault();const j=(i+dir+buttons.length)%buttons.length;select(j);buttons[j].focus({preventScroll:true})}}
})
}
function home(only=false){
main.innerHTML=(only?`<div class="shell pageintro">${tag('Token Ocean')}<h1>Products</h1><p class="deck">Explore how GPU capacity becomes a model service and reaches enterprise applications.</p></div>`:`<div class="shell">${bannerA}</div>`+hero())+gallery()+
`<section class="shell split regional"><div>${tag('Global Network')}<h2>Global distribution.<br>Regional inference.<br><em>Local service.</em></h2>
<p>Start with the region where users need a response. Explore infrastructure, model access and local delivery by market.</p>${link('Explore the network','global','btn')}</div>${atlas()}</section>
<section class="shell twocol block"><div><div class="flexheading"><h2>Market Connect</h2>${link('All opportunities','market')}</div><p class="note">Sample opportunities · Company identities withheld</p>${[0,1,2].map(n=>miniLead(n)).join('')}</div>
<div><div class="flexheading"><h2>Insights Lab</h2>${link('Insights Library','library')}</div><p class="note">Research and perspectives from Token Ocean</p>${insights.slice(0,3).map(a=>link(`<small>${a[1]}</small><strong>${a[2]}</strong>`,'read/'+a[0],'mini')).join('')}</div></section>`+closePanel('Bring your capacity or workload.','Contact Us','contact','Explore partnerships','partners')
bindGallery()
}
function closePanel(t,a,b,c,d){return `<section class="end"><div class="shell"><h2>${t}</h2>${cta(a,b,c,d)}</div></section>`}
function globalPage(id){
const r=regionBy(id)
main.innerHTML=`<section class="network"><div class="shell"><div class="flexheading"><div>${tag('Global Network')}<h1>Global inference atlas</h1></div><p class="note">Select a region to explore sample projects.<br>Routes are illustrative. Capacity is unconfirmed.</p></div>
${atlas(id)}<nav class="regions" aria-label="Regional views">${[['','All regions'],...regions].map(([v,n])=>link(n,'global'+(v?'/'+v:''),v===(r?.[0]||'')?'active':'')).join('')}</nav></div></section>
<section class="regioninfo"><div class="shell">${tag(r?r[1]:'Regional planning')}<div class="flexheading"><h2>${r?r[4]:'Where will inference run?'}</h2>${link('View '+(r?r[1]+' ':'')+'opportunities',r?'market/'+r[0]:'market','btn')}</div><p>${r?r[5]:'Choose a market to review local delivery needs, see anonymous leads and prepare a site brief.'}</p></div></section>
<section class="shell block"><div class="flexheading"><h2>${r?r[1]:'Cross-region'} opportunities</h2>${link('Prepare a site brief','site')}</div><p class="note">Illustrative profiles only. No capacity is advertised or reserved.</p>${leadTable(listings.filter(a=>!r||a[1]===id).slice(0,r?3:6))}</section>`
}
function subnav(k){return `<nav class="productnav" aria-label="Products"><div class="shell">${link('Products','products','parent')+keys.map(v=>link(pages[v][0],v,k===v?'selected':'')).join('')}</div></nav>`}
function productStory(k){
let p=pages[k]
return `<section class="shell block story"><div>${tag(p[0])}<h2>${({factory:'Operating a Token Factory',infrastructure:'From site selection to handover',models:'Choosing your deployment',enterprise:'Planning an enterprise pilot',partners:'How we work together',company:'Our role in the AI supply chain'})[k]}</h2>${link(p[7],p[8])}</div><div>${p[4].map(([t,d],i)=>`<details ${i===0?'open':''}><summary>${t}</summary><p>${d}</p></details>`).join('')}</div></section>`
}
function product(k){
let [name,title,d,,parts,action,url,action2,url2]=pages[k],i=keys.indexOf(k)
const messages=[
 ['Token Factory','Operations &amp; Commercialization','Turn GPU capacity into a service customers can buy. We help operators match workloads to hardware, optimize inference and distribute it through shared APIs or dedicated deployments.'],
 ['Infrastructure','Regional compute planning',d],
 ['Model Services','Shared API &amp; dedicated inference',d],
 ['Enterprise AI','Agents and applications','Put an AI agent to work on one process. Define the data it can access, the decisions it can make and when a person should take over.']
][i]
const specs=[
 [['Global distribution','Commercialization','Define the customer, channel, billing unit and service commitment. Track actual sales against delivered inference.'],['Inference optimization','Model adaptation','Run a representative workload on the proposed GPUs. Tune the runtime, batching and caching against the agreed response targets.'],['GPU infrastructure','Compute integration','Assess hardware, power, cooling and network readiness. Confirm what is available for a test before reserving a cluster.']],
 [['Site readiness','Regional specification',parts[0][1]],['Cluster design','GPU specification',parts[1][1]],['Deployment','Operations handover',parts[2][1]]],
 [['Shared API','Variable traffic',parts[0][1]],['Dedicated inference','Predictable workloads',parts[1][1]],['Gateway','Account access',parts[2][1]]],
 [['Coding agents','Pilot metric · Accepted changes',parts[0][1]],['Customer operations','Pilot metric · Resolved cases',parts[1][1]],['Knowledge workflows','Pilot metric · Verified answers',parts[2][1]]]
][i]
let image=[
 `<figure class="blueprint"><img src="art/stack.webp" loading="lazy" alt="Exploded Token Factory with GPU racks, optimization and distribution layers">${specs.map(([s],j)=>`<button data-layer="${j}">${s}</button>`).join('')}</figure>`,
 `<div class="siteview">${atlas()}</div>`,
 `<div class="orb"><img src="art/ring.webp" loading="lazy" alt=""><strong id="orbword">Shared API</strong></div>`,
 `<div class="orb"><img src="art/mesh.webp" loading="lazy" alt="Connected AI workflows"></div>`
][i]
main.innerHTML=subnav(k)+`<section class="producthead ph${i}"><div class="shell split"><div>${tag(messages[1])}<h1>${name}</h1><p class="deck">${messages[2]}</p>${cta(action,url,action2,url2)}</div>${image}</div></section>
<section class="explorer"><div class="shell split"><div class="choices" aria-label="Explore ${name}">${specs.map(([s],j)=>`<button data-layer="${j}">${s}</button>`).join('')}</div>
<div aria-live="polite" id="explain"></div></div></section>${productStory(k)}${closePanel(['Review your GPU capacity.','Start with a region.','Compare inference options.','Choose a pilot workflow.'][i],action,url,'Contact Us','contact')}`
function change(j){
 all('[data-layer]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.layer)===j))
 let [s,t,desc]=specs[j]
 $('explain').innerHTML=tag(t)+`<h2>${s}</h2><p>${desc}</p>`+(i===2&&j===2?link('Open Token Console','console'):link(['Explore partnerships','Explore the network','Discuss this option','Scope this pilot'][i],['partners','global','inquiry','pilot'][i]))
 if($('orbword'))$('orbword').textContent=s
}
all('[data-layer]').forEach(b=>b.onclick=()=>change(Number(b.dataset.layer)))
change(0)
}

const ref=i=>'TO–'+String(300+i*7)
const badge=a=>`<span class="badge ${a[0].toLowerCase()}">${a[0]}</span>`
function miniLead(i){let a=listings[i];return link(`<small>${nameOf(a[1])} · ${a[2]}</small><strong>${a[3]} ${badge(a)}</strong>`,'project/'+i,'mini example-card')}
function leadTable(rows,watermark=false){
return `<div class="leadtable"><div class="tr cols"><div>Region</div><div>Organization profile</div><div>Type</div><div>Opportunity</div><div>Reference</div></div>
${rows.map(a=>{let i=listings.indexOf(a);return link(`<b>${nameOf(a[1])}</b><span>${a[2]}</span><span>${badge(a)}</span><strong>${a[3]}</strong><small>${ref(i)}</small>`,'project/'+i,'tr'+(watermark?' example-card':''))}).join('')}</div>`}
const notice='Illustrative examples only. No live offers or verified capacity.'
let marketState={region:'',query:'',type:'All'},libraryState={source:'',query:'',type:'All'}
const fieldSearch=(text,val)=>`<label class="search"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 20 20" stroke="currentColor" fill="none" stroke-width="1.6"><circle cx="8" cy="8" r="6"/><path d="m13 13 5 5"/></svg><input id="search" type="search" aria-label="${text}" placeholder="${text}" value="${esc(val)}"></label>`
function selectField(title,items,id,selected=''){return `<span class="select"><select id="${id}" name="${title}" aria-label="${title}">${items.map(([v,n])=>`<option value="${v}" ${selected===v?'selected':''}>${n}</option>`).join('')}</select></span>`}
const tabs=types=>`<div class="tabs">${types.map(v=>`<button data-filter="${v}">${v}</button>`).join('')}</div>`
function market(id){
let s=marketState
if(regionBy(id))s.region=id
main.innerHTML=`<div class="shell">${bannerB}</div>`+`<section class="marketh"><div class="shell">${tag('Global opportunities')}<h1>Market Connect</h1><p>Find compute, model services and regional partners.</p>
<div class="actions">${link('Post a listing','post','btn')}${link('Event display','wall','btn light')}</div></div></section>
<section class="shell collection"><div class="tools">${tabs(['All','Supply','Demand'])}${selectField('Region',[['','All regions'],...regions],'select',s.region)}${fieldSearch('Search opportunities',s.query)}</div>
<div class="resultsmeta"><span id="count" aria-live="polite"></span><span>${notice}</span></div><div id="results"></div>
<p class="note disclosure">All opportunities shown are illustrative examples, not live listings. Only an organization profile and a broad region are displayed. An introduction would require both parties’ approval. ${link('Data use','privacy')}</p></section>`
bindFilter(true)
}
function bindFilter(m){
let s=m?marketState:libraryState,attr=m?'region':'source'
function render(){
 all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===s.type))
 const rows=(m?listings:insights).filter(a=>{
  const place=m?a[1]:a[10]?'external':'own'
  const text=m?[...a,nameOf(place),ref(listings.indexOf(a))]:a.slice(1,9).flat()
  return (s.type==='All'||a[m?0:1]===s.type)&&(!s[attr]||place===s[attr])&&text.join(' ').toLowerCase().includes(s.query.trim().toLowerCase())
 })
 $('count').textContent=rows.length+(m?(rows.length===1?' opportunity':' opportunities'):(rows.length===1?' publication':' publications'))
 $('results').innerHTML=rows.length?(m?leadTable(rows,true):rows.map(reportRow).join('')):`<div class="empty">No matches for these filters. <button id="reset" class="more">Clear filters</button></div>`
 if(!rows.length)$('reset').onclick=()=>{s.type='All';s.query=$('search').value='';s[attr]=$('select').value='';render()}
}
$('select').onchange=e=>{s[attr]=e.target.value;render()}
$('search').oninput=e=>{s.query=e.target.value;render()}
all('[data-filter]').forEach(b=>b.onclick=()=>{s.type=b.dataset.filter;render()})
render()
}
function project(i){
const a=listings[i]
if(!a)return market()
main.innerHTML=`<section class="shell block back">${link('Market Connect','market')}<div class="profile"><div>
${tag(nameOf(a[1])+' &nbsp; / &nbsp; '+ref(i))}<h1>${a[3]}</h1><p class="deck">${a[4]}</p><h2>What to include</h2><p>${a[5]}</p>${cta('Discuss a similar opportunity','intro/'+i,'Regional network','global/'+a[1])}</div>
<aside>${badge(a)}<span class="example-stamp" aria-hidden="true">Example</span><h2>${a[2]}</h2><p>${nameOf(a[1])} · ${ref(i)}</p><hr><h3>Private introduction</h3><p>This profile is an illustrative example, not a live listing. ${notice} ${link('How details are protected','privacy')}</p></aside></div></section><section class="shell block"><h2>Other opportunities</h2><p class="note">Illustrative examples, not live listings.</p>${leadTable(listings.filter(x=>x[1]===a[1]&&x!==a),true)}</section>`
}
function wall(){
 main.innerHTML=`<div class="shell display"><div class="flexheading"><div>${tag('Token Ocean  /  Market Connect')}<h1>Opportunity board</h1></div><div class="actions"><button class="btn light" id="pause">Pause</button><button class="btn light" id="next">Next</button>${link('Exit display','market','btn')}</div></div><p class="example-banner">Example content. Opportunities shown are illustrative examples, not live listings.</p><div id="rotator"></div><div class="flexheading"><div><p class="note">${notice}</p>${link('Post a listing','post')}<p>Listings go live after manual review by our team.</p></div><img src="art/post.svg" width="132" height="132" loading="lazy" alt="Open the listing form at tokenocean.net"></div></div>`
 let offset=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches
 const rotate=()=>{$('rotator').innerHTML=leadTable(listings.slice(offset,offset+6),true);offset=offset+6>=listings.length?0:offset+6}
 const sync=()=>{$('pause').textContent=paused?'Resume':'Pause'}
 $('pause').onclick=()=>{paused=!paused;sync()};$('next').onclick=rotate;rotate();sync()
 cycle=setInterval(()=>{if(!paused&&!document.hidden&&!$('rotator').contains(document.activeElement))rotate()},10000)
}
function cover(n){let a=insights[n];return `<div class="cover cover${n}"><span>TOKEN OCEAN &nbsp; / &nbsp; LAB</span><strong>${a[2]}</strong><small>${a[1]}</small></div>`}
function reportRow(a){
return `<a class="reportrow" ${a[10]?ext(a[10]):'href="#read/'+a[0]+'"'}><span>${a[1]}</span><strong>${a[2]}<small>${a[3]}</small></strong><span>${a[10]?'Visit publisher':'Read brief'}</span></a>`}
function lab(){
main.innerHTML=`<section class="journal shell"><div class="flexheading"><h1>Insights Lab</h1>${link('Browse Insights Library','library','btn')}</div>
<div class="featurepaper">${link(cover(0),'read/economics','paperlink')}<div>${tag('Featured white paper brief')}<h2>${insights[0][2]}</h2><p class="deck">${insights[0][5]}</p>${link('Read the brief','read/economics','btn light')}</div></div></section>
<section class="shell block"><div class="flexheading"><h2>Industry research</h2>${link('All publications','library')}</div>${insights.slice(1,5).map(reportRow).join('')}</section>
<section class="shell block"><h2>From other publishers</h2><p class="note">Read evaluations and independent research at the original publishers’ websites.</p>${insights.slice(5).map(reportRow).join('')}</section>`+closePanel('Publish with Insights Lab.','Propose a publication','partnership/research','View partners','partners')
}
function library(){
let s=libraryState
main.innerHTML=`<section class="shell pageintro">${tag('Insights Lab')}<h1>Insights Library</h1><p class="deck">White papers, industry reports, independent model evaluations and research from think tanks.</p></section><section class="shell collection lib"><div class="tools">${fieldSearch('Search topics or publishers',s.query)}${selectField('Publisher',[['','All publishers'],['own','Token Ocean'],['external','External publishers']],'select',s.source)}${link('Propose a report','partnership/research')}</div>${tabs(['All',...new Set(insights.map(a=>a[1]))])}<div class="resultsmeta"><span id="count" aria-live="polite"></span><span>External reports open at the publisher. Hosting a full report requires permission.</span></div><div id="results"></div></section>`;bindFilter(false)
}
function article(id){
const n=insights.findIndex(a=>a[0]===id),a=insights[n]
if(!a||a[10])return library()
main.innerHTML=`<article class="shell block back">${link('Insights Library','library')}<div class="report"><aside>${cover(n)}<p class="note">${a[3]}</p></aside><div>${tag(a[1])}<h1>${a[2]}</h1><p class="deck">${a[5]}</p>${a.slice(6,9).map(([h,p])=>`<h2>${h}</h2><p>${p}</p>`).join('')}${cta('Explore Token Factory','factory','More research','library')}</div></div></article>
<section class="shell block"><h2>Related opportunities</h2><p class="note">Sample listings from Market Connect</p>${leadTable(a[9].map(j=>listings[j]))}</section>`
}
function partners(){
const p=pages.partners
main.innerHTML=`<section class="ally"><div class="shell">${tag('Partners')}<h1>Build a regional <br>inference service together.</h1><p class="deck">${p[2]}</p>${cta(p[5],p[6],p[7],p[8])}</div></section>
<div class="shell block"><h2>Where can we work together?</h2><div class="partnergrid">${p[4].map(([t,d],i)=>`<section><h3>${t}</h3><p>${d}</p>${link(['Offer capacity','Discuss optimization','Propose a channel','Propose a publication'][i],'partnership/'+['compute','model','channel','research'][i])}</section>`).join('')}</div></div>`+closePanel('Explore potential matches.','Browse Market Connect','market','Contact Us','contact')
}
function company(){
main.innerHTML=`<section class="about"><div class="shell">${tag('Company')}<h1>About Token Ocean</h1><p class="deck">${pages.company[2]}</p>${cta('Contact Us','contact','Partner with us','partners')}</div></section>
<section class="shell block mission"><div>${tag('Our mission')}<h2>${sign}</h2></div><p>We connect available compute with applications that need it. Our teams and partners bring hardware, model engineering and commercial distribution together around a specific workload.</p></section>
<section class="shell split regional"><div><h2>One model.<br>Multiple markets.</h2><p>Each region has its own infrastructure, language needs and support requirements. We help define who operates the service and how it reaches local customers.</p>${link('Explore the network','global')}</div>${atlas()}</section>`+productStory('company')+closePanel('Work with Token Ocean.','Explore partnerships','partners','Visit Insights Lab','insights')
}
const topics={contact:['Contact Token Ocean','Tell us what you want to run, where it will run and what a successful project looks like.'],capacity:['Capacity review','Describe your GPU profile, site readiness and commercial goals.'],site:['Site requirements','Outline power, cooling, connectivity and the target delivery window.'],inquiry:['Inference pricing','Describe the model family, deployment type and response targets.'],pilot:['Enterprise pilot','Outline your workflow, languages and acceptance criteria.'],partnership:['Partner with us','Tell us what your team can contribute and what you need from a partner.'],intro:['Discuss a similar opportunity','This profile is an example. Tell us what you can offer or what you need.'],post:['Post a listing','Prepare a public profile and email it to our team. All submissions are manually reviewed before publication.']}
function brief(k,id){
let [t,help]=topics[k],a=k==='intro'?listings[+id]:null,post=k==='post'
if(k==='intro'&&!a)return market()
const focus=new Map([['compute','Compute supply'],['model','Model engineering'],['research','Research and publication rights'],['channel','Distribution partnership']])
const sub=a?ref(+id)+' · '+a[3]:k==='partnership'?focus.get(id)||'':''
const back=a?'project/'+id:post?'market':k==='partnership'?'partners':'home'
main.innerHTML=`<section class="shell brief block"><div>${tag(post||a?'Market Connect':'Token Ocean')}<h1>${t}</h1><p class="deck">${help}</p>${post?bannerA:''}
<div class="business-mail"><span>Business inquiries</span><div>${bdLink}<button type="button" class="more" id="copy-address">Copy email</button></div><div id="mail-status" role="status"></div></div>
${!post&&!a?`<nav class="topicnav" aria-label="Inquiry topics">${Object.entries(topics).slice(0,6).map(([v,[n]])=>link(v==='contact'?'General inquiry':n,v,v===k?'current':'')).join('')}</nav>`:`<div class="private">${a?ref(+id)+' · '+nameOf(a[1])+' · '+a[2]:'Anonymous organization profile'}<p>Keep names, contacts, site addresses, prices and exact volumes out of your draft.</p></div>`}</div>
<div class="paper"><h2>${post?'Listing preview':'Project brief'}</h2><p class="note">Review your brief, then open it in your email app to send it to Token Ocean. Keep confidential information out of your message.</p>
<form id="brief" autocomplete="off">${post?`<label>Listing type${selectField('Type',[['Supply','Supply'],['Demand','Demand']],'type')}</label><label>Organization profile${selectField('Profile',['GPU operator','Model provider','Data center operator','Application team','Enterprise team','Services partner'].map(x=>[x,x]),'role')}</label>`:''}
<label>${post?'Public headline':'Subject'}<input name="Subject" required maxlength="90" value="${esc(sub)}" ${a?'readonly':''}></label>
<label>Target region${selectField('Region',[['Global','Multiple regions'],...regions.map(([v,n])=>[n,n])],'target',a?nameOf(a[1]):'')}</label>
${post?`<label>Valid until<input name="Valid until" type="date" min="${new Date().toISOString().slice(0,10)}" required></label>`:''}
<label>${post?'Public summary':'Project summary'}<textarea name="Summary" required rows="4" maxlength="${post?320:1200}" placeholder="Describe the use case in general terms."></textarea></label>
<div class="actions"><button class="btn">Review draft</button>${link('Cancel',back)}</div></form><div id="summary" hidden></div></div></section>`
const f=$('brief'),out=$('summary')
$('copy-address').onclick=e=>copyToClipboard(bdEmail,e.currentTarget)
f.onsubmit=e=>{
 e.preventDefault()
 const entries=[...new FormData(f)]
 const {url,manual,body}=composeLink(t,entries)
 const msg=['To — '+bdEmail,t,body].join('\r\n\r\n')
 out.innerHTML=`<h3>Review your email</h3><small>To</small>${bdLink}${entries.map(([l,v])=>`<small>${esc(l)}</small><p>${esc(v)}</p>`).join('')}
 <p class="note mail-notice">${manual?'This brief is too long for an email link. Copy the brief first, then paste it into the email before sending.':'Your email app will open a draft. Check the message and press Send in your email app.'}${post?' Listings require review before publication.':''}</p>
 <div class="actions mail-actions"><a class="btn" id="open-email" href="${esc(url)}">Open email app</a><button class="btn light" id="copy-brief">Copy brief</button></div>
 <div id="brief-status" role="status"></div>
 <div class="actions mail-actions"><button id="download" class="more">Download draft</button><button id="edit" class="more">Edit draft</button></div>`
 f.hidden=true;out.hidden=false
 $('copy-brief').onclick=e=>copyToClipboard(body,e.currentTarget)
 $(manual?'copy-brief':'open-email').focus()
$('edit').onclick=()=>{out.hidden=true;f.hidden=false;f.querySelector('input').focus()}
$('download').onclick=()=>{let anchor=document.createElement('a');anchor.href=URL.createObjectURL(new Blob([msg],{type:'text/plain;charset=utf-8'}));anchor.download='TokenOcean-'+k+'.txt';anchor.click();setTimeout(()=>URL.revokeObjectURL(anchor.href),5000)}
}}
function privacy(){
main.innerHTML=`<section class="shell block reading">${tag('Token Ocean')}<h1>Data use</h1><h2>Market profiles</h2><p>All opportunities are fictional examples. Only broad regions and organization types appear. No real company, site, price, customer or contact records are connected.</p><h2>Drafts and introductions</h2><p>Forms prepare a draft in your browser. Opening your email app passes the draft to that app. To contact Token Ocean, send your message to ${bdLink} from your email account. The website does not submit forms or publish listings automatically. You can also copy your brief or download a local copy. Please omit confidential information.</p><h2>Other services</h2><p>Token Console and publisher links open separate sites. Their access requirements and data practices apply there.</p>${cta('Market Connect','market','Home','home')}</section>`
}
let previous=''
function route(){
 let [k,id]=location.hash.slice(1).split('/');k=k||'home'
 if(k==='main'){main.focus();return}
 if(k==='console'){location.replace(gateway);return}
 clearInterval(cycle);clearTimeout(alignTimer);menu(false);mobile(false)

 document.body.classList.toggle('wall',k==='wall')
 if(k==='market'&&!['project','market','wall','intro','post'].includes(previous))marketState={query:'',type:'All',region:''}
 if(k==='market'&&previous!=='project'&&regionBy(id))marketState={query:'',type:'All',region:id}
 if(k==='library'&&previous!=='read')libraryState={query:'',type:'All',source:''}
 let active=keys.includes(k)?'products':['project','post','intro','wall'].includes(k)?'market':['library','read'].includes(k)?'insights':k
 all('header a').forEach(a=>{if(a.hash==='#'+active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})
 $('svc').classList.toggle('chosen',active==='products')
 if(k==='products')home(true)
 else if(keys.includes(k))product(k)
 else if(k==='global')globalPage(id)
 else if(k==='market')market(id)
 else if(k==='project')project(Number(id))
 else if(k==='wall')wall()
 else if(k==='insights')lab()
 else if(k==='library')library()
 else if(k==='read')article(id)
 else if(k==='partners')partners()
 else if(k==='company')company()
 else if(Object.hasOwn(topics,k))brief(k,id)
 else if(k==='privacy')privacy()
 else home()
 previous=k

 document.title=(k==='home'?'Global Token Factory Operations':main.querySelector('h1')?.innerText||'Portal')+' | Token Ocean'
 main.focus({preventScroll:true});scrollTo(0,0)
}
window.addEventListener('hashchange',route)
route()
