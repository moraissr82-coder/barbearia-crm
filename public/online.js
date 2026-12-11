'use strict';
var vIni,vTab,vAss,cPlano; // telas definidas aqui
// Liga a interface ao servidor. Dados comerciais ficam no banco, não no navegador.
const pro=[],rec=[];let D=new Date().toLocaleDateString('en-CA'),HOJE=D,VER=0,SNAP='',RES={ok:[],rec:[],pay:{}},BUSY=[],saving=false;
const dBR=(d=D)=>d.split('-').reverse().join('/'),ext=()=>new Date(HOJE+'T12:00').toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const dateIn=()=>`<input type=date aria-label="Data" value="${D}" ${mode=='cli'?`min="${HOJE}"`:''} onchange="setD(this.value)">`;
const fill=(a,v)=>a.splice(0,a.length,...v||[]);
async function api(u,o={}){if(o.json){o.body=JSON.stringify(o.json);o.headers={'Content-Type':'application/json'}}let r;try{r=await fetch(u,o)}catch{throw Error('Sem conexão com o servidor.')}const j=await r.json();if(!r.ok)throw Object.assign(Error(j.erro),{c:r.status});return j}
const snap=()=>JSON.stringify({d:D,sv,pr,PL,pro,rec,PH,CFG,cl,dp,ap});
const dayCfg=()=>{const f=CFG.dias[D]||{};CFG.closed=f.closed;CFG.blk=f.blk};
function newMonth(){const m=HOJE.slice(0,7);cl.forEach(c=>{if(c.sub&&c.sub.mes!=m){c.sub.used=0;c.sub.mes=m}})}
async function load(){const j=await api('/api/estado?d='+D);for(const[k,a]of Object.entries({sv,pr,PL,pro,rec,cl,dp,ap}))fill(a,j[k]);PH=j.PH;CFG=j.CFG;GA=j.gal;HOJE=j.hoje;VER=j.ver;RES=j.resumo;cx=null;dr=null;dayCfg();newMonth();SNAP=snap();R0()}
async function sync(){if(saving||mode!='app'||snap()==SNAP)return;saving=true;try{const s=snap();VER=(await api('/api/estado',{method:'PUT',json:{...JSON.parse(s),ver:VER}})).ver;SNAP=s;RES=(await api('/api/estado?d='+D)).resumo}catch(e){toast(e.message);if(e.c==401){mode='login';R0()}else if(e.c==409)await load()}finally{saving=false;if(mode=='app'&&snap()!=SNAP)sync()}}
const R0=render;render=function(){R0();sync()};
async function pub(){const j=await api('/api/publico?d='+D);fill(sv,j.sv);fill(PL,j.PL);PH=j.PH;CFG={...j.CFG,dias:{}};GA=j.gal;HOJE=j.hoje;BUSY=j.busy;CFG.blk=BUSY}
async function goCli(){mode='cli';fill(cl,[]);fill(ap,[]);cv={t:null,e:0,tab:'ag',me:null};await pub();R0()}
async function setD(d){if(!d)return;D=d;cv.t=null;if(mode=='app')return load();await pub();if(cv.me!=null)await mine();R0()}
function dayLock(){CFG.dias[D]={closed:CFG.closed,blk:CFG.blk};render()}
saveShut=dayLock;setCfg=(k,v)=>{CFG[k]=v.trim();render()};
// ---- cliente
let ME=null;
async function mine(acao,extra={}){try{const j=await api('/api/cliente',{method:'POST',json:{...ME,d:D,acao,...extra}});await pub();fill(cl,[j.c]);fill(ap,j.ap);cv.me=0;newMonth();
 const own=new Set(ap.flatMap(a=>a.st=='ca'?[]:Array.from({length:Math.ceil(inf(a).d/30)},(_,i)=>a.t+i)));CFG.blk=BUSY.filter(t=>!own.has(t));return true}catch(e){toast(e.message);return false}}
cLook=t=>`<div class=card><h3>${t}</h3><label for=pn>Primeiro nome</label><input id=pn><label for=pt>Telefone</label><input id=pt placeholder="(81) 9XXXX-XXXX"><button class="btn big" style="margin-top:12px" onclick="cfind()">Entrar</button></div>`;
cfind=async()=>{ME={nome:$('#pn').value,tel:$('#pt').value};if(await mine())R0()};
cbook=async()=>{const nome=$('#cn').value.trim(),tel=$('#ct').value.trim();try{await api('/api/agendar',{method:'POST',json:{nome,tel,d:D,t:cv.t,servicos:sel(),pm:cv.pm,po:cv.po}})}catch(e){return toast(e.message)}ME={nome,tel};await mine();cv.bk=ap.length-1;cv.ok=1;cv.sel=[];cv.t=null;R0()};
// o resumo da reserva usa os serviços gravados, não a seleção atual
addS=async(i,s)=>{if(await mine('add',{k:ap[i].k,s}))R0()};
async function act(i,a){if(await mine(a,{k:ap[i].k}))R0()}
wcf=(i,x='')=>`<button class="btn w ${x}" onclick="act(${i},'confirmar')">Confirmar presença</button>`;
const pb0=payBox;payBox=i=>pb0(i).replace(`ap[${i}].pg.st='inf';render()`,`act(${i},'paguei')`).replace(/Demonstração: [^<]*/,'Pagamento online indisponível. Pague na barbearia.');
// ---- planos
const addMonth=()=>{const d=new Date(HOJE+'T12:00');d.setDate(d.getDate()+30);return dBR(d.toLocaleDateString('en-CA'))};
function vender(i,n){const p=PL[n],c=cl[i];if(!p||!c)return;if(!p.p)return toast('Defina o preço desse plano em Configurações.');const m=$('#fp')?.value||'Pix';c.sub={pl:p.n,q:p.q,used:c.sub?.mes==HOJE.slice(0,7)&&c.sub.pl==p.n?c.sub.used:0,mes:HOJE.slice(0,7),ate:addMonth()};rec.push({d:HOJE,m,v:p.p,c:c.n,pl:p.n});toast('Pagamento do plano registrado');render()}
cPlano=()=>{const c=cl[cv.me];if(!c)return cLook('Meu plano')+planos();const s=c.sub;return`<div class=card><h3>Olá, ${c.n.split(' ')[0]}!</h3>${s?`<span class=seal>Plano ${s.pl}</span><p><b>${s.q-s.used} de ${s.q}</b> usos disponíveis este mês · válido até ${s.ate}</p>`:'<p>Você ainda não tem um plano.</p>'}</div>${planos()}`};
const planos=()=>`<div class=card style="margin-top:12px"><h3>Planos mensais</h3>${PL.map(p=>`<div class=ir><span><b>Plano ${p.n}</b><br><small class=sm>${p.q} por mês</small></span><b>${p.p?fm(p.p):'Consulte'}</b>${CFG.wa?wbtn(wl(CFG.wa,'Olá! Quero assinar o plano '+p.n),'Assinar'):''}</div>`).join('')}</div>`;
vAss=()=>`<p class=warn>Cotas são mensais e não acumulam</p><div class=grid3>${PL.map(p=>`<div class="card kpi"><h3>Plano ${p.n}</h3><b>${p.p?fm(p.p):'Preço a definir'}</b>${p.q} por mês · ${sv[p.s].n}</div>`).join('')}</div><div class=card style="margin-top:16px"><h3>Nova assinatura ou renovação</h3><select id=sc aria-label=Cliente>${cl.map((c,i)=>`<option value=${i}>${c.n} · ${c.t}`).join('')}</select><select id=sp aria-label=Plano>${PL.map((p,i)=>`<option value=${i}>${p.n}`).join('')}</select><select id=fp aria-label=Pagamento><option>Pix<option>Crédito<option>Débito<option>Dinheiro</select><button class="btn big" onclick="vender(+$('#sc').value,+$('#sp').value)">Registrar pagamento</button></div><div class=card style="margin-top:16px;overflow:auto"><table><tr><th>Assinante<th>Plano<th>Usos<th>Válido até<th>${cl.map((c,i)=>c.sub?`<tr><td>${c.n}<td>${c.sub.pl}<td>${c.sub.used}/${c.sub.q}<td>${c.sub.ate}<td><button class="btn g" onclick="delete cl[${i}].sub;render()">Encerrar</button>`:'').join('')}</table></div>`;
// ---- cadastros (editar na própria tabela)
const LISTS={sv:[sv,[['n','Serviço'],['d','Minutos',1],['p','Preço',1],['off','Oculto (1)',1]],{n:'Novo serviço',d:30,p:0,pp:0,t:'',c:'Cortes e barba',cov:0}],cl:[cl,[['n','Nome'],['t','Telefone']],{n:'Novo cliente',t:'',u:'—',v:0}],pro:[pro,[['n','Profissional'],['pct','Comissão %',1]],{n:'Novo',pct:0}],pr:[pr,[['n','Produto'],['p','Preço',1]],{n:'Novo produto',p:0,g:'Produtos de cabelo'}],PL:[PL,[['n','Plano'],['p','Mensalidade',1],['q','Usos/mês',1]]],dp:[dp,[['d','Despesa'],['v','Vencimento (dd/mm/aaaa)'],['val','Valor',1],['st','Situação']],{d:'Nova despesa',v:'',c:'',f:'',val:0,st:'Pendente'}]};
const attr=s=>esc(String(s??''));
function ed(k,i,f,v,num){const n=num?Math.max(0,+v||0):v.replace(/[<>"'`&\\]/g,'');LISTS[k][0][i][f]=n;render()}
const grid=(k,t)=>{const[a,F,nw]=LISTS[k];return`<div class=card style="margin-top:16px;overflow:auto"><h3>${t}</h3><table><tr>${F.map(f=>`<th>${f[1]}`).join('')}${a.map((x,i)=>`<tr>${F.map(([f,l,num])=>`<td><input aria-label="${l}" style="min-width:90px" value="${attr(x[f])}" onchange="ed('${k}',${i},'${f}',this.value,${num||0})">`).join('')}`).join('')}</table>${nw?`<button class="btn o" onclick='LISTS.${k}[0].push(${JSON.stringify(nw)});render()'>+ Adicionar</button>`:''}</div>`};
const vc0=vCl;vCl=()=>vc0().replace(/<td><button class="btn o" onclick="toast\([^"]*\)">[^<]*<\/button>/g,`<td><button class="btn o" onclick="go('assinaturas')">Plano</button>`)+fold('cl','Cadastrar ou editar clientes');
const cf0=cfgUI;cfgUI=()=>cf0()+`<div class=card style="margin-top:16px"><label>WhatsApp da barbearia (55 + DDD + número)</label><input value="${attr(CFG.wa)}" onchange="setCfg('wa',this.value.replace(/\\D/g,''))"></div>`+fold('sv','Serviços e preços')+fold('PL','Planos')+fold('pro','Profissional e comissão')+fold('pr','Produtos e bebidas');
// ---- números reais
const sum=a=>a.reduce((s,x)=>s+(x.tot??x.v??x.val??0),0),tb=(h,R)=>`<div class=card style="margin-top:16px;overflow:auto"><h3>${h}</h3><table>${R.map(r=>`<tr>${r.map(c=>`<td>${c}`).join('')}`).join('')||'<tr><td>Sem registros neste mês.'}</table></div>`,cards=L=>`<div class=grid3>${L.map(([a,b])=>`<div class="card kpi"><span>${a}</span><b>${b}</b></div>`).join('')}</div>`;
vTab=v=>{const ent=sum(RES.ok)+sum(RES.rec),sai=sum(dp.filter(d=>d.st=='Paga'&&d.v.slice(3)==dBR(HOJE).slice(3))),pct=pro[0]?.pct||0,hist=RES.ok.map(a=>[dBR(a.d),a.c,a.i,fm(a.tot)]);
 if(v=='config')return'';
 if(v=='comissoes')return cards([['Faturamento do mês',fm(sum(RES.ok))],['Percentual',pct+'%'],['Comissão',fm(sum(RES.ok)*pct/100)]])+tb('Atendimentos',hist);
 return cards([['Entradas do mês',fm(ent)],['Despesas pagas',fm(sai)],['Resultado',fm(ent-sai)]])+tb('Histórico de atendimentos',hist)+tb('Planos recebidos',RES.rec.map(r=>[dBR(r.d),r.c,r.pl,r.m,fm(r.v)]))+'<button class="btn o" onclick="csv()">Baixar CSV</button>'};
function csv(){const L=[['Data','Cliente','Descrição','Valor'],...RES.ok.map(a=>[dBR(a.d),a.c,a.i,a.tot]),...RES.rec.map(a=>[dBR(a.d),a.c,'Plano '+a.pl,a.v])],q=s=>`"${String(s).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')}"`,a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+L.map(r=>r.map(q).join(';')).join('\n')],{type:'text/csv'}));a.download='financeiro.csv';a.click()}
vIni=()=>`${hero('Visão geral','Painel da barbearia','Acompanhe a agenda, o caixa e os resultados.',1)}${alerts()}<h2 class=sec>Indicadores</h2>${cards([['Agendamentos do dia',ap.filter(a=>a.st!='ca').length],['Receita do mês',fm(sum(RES.ok)+sum(RES.rec))],['Ocupação do dia',ocup()*5+'%']])}${tb('Entradas por forma de pagamento (mês)',Object.entries(RES.pay).map(([a,b])=>[a,fm(b)]))}${tb('Atendimentos em '+dBR(),[...ap].sort((a,b)=>a.t-b.t).map(a=>[tm(a.t),cl[a.c].n,inf(a).n,chip(a.st)]))}`;
const fin0=fin;fin=()=>{const c=done.c;fin0();c.v++;c.u=dBR();render()};
// ---- galeria no servidor
gAdd=async files=>{const s=+$('#gs').value;for(const f of files)try{GA=(await api('/api/midia?s='+s,{method:'POST',headers:{'Content-Type':f.type},body:f})).gal}catch(e){toast(e.message)}R0()};
gDel=async i=>{try{GA=(await api('/api/midia?id='+GA[i].id,{method:'DELETE'})).gal;R0()}catch(e){toast(e.message)}};
// ---- login (substitui a tela de demonstração)
function clean(){if(mode=='login'){const f=$('#app form');if(!f||f.dataset.ok)return;f.dataset.ok=1;$('#e').value='';$('#p').value='';f.querySelector('a')?.parentElement.remove();f.onsubmit=async e=>{e.preventDefault();try{await api('/api/login',{method:'POST',json:{email:$('#e').value,senha:$('#p').value}});mode='app';await load()}catch(x){$('#er').textContent=x.message}};f.querySelector('button[type=button]').onclick=goCli}}
new MutationObserver(clean).observe($('#app'),{childList:true});
document.addEventListener('click',async e=>{const t=e.target.closest('a,button');if(!t)return;const o=t.getAttribute('onclick')||'';if(o.includes("mode='cli'")){e.stopPropagation();e.preventDefault();goCli()}else if(o.includes("mode='login'")){e.preventDefault();await api('/api/logout').catch(()=>{});location.reload()}else if(o.includes('Recibo'))window.print()},true);
setInterval(async()=>{if(mode!='app'||saving||cx||nm||dr!=null||document.activeElement?.matches('input,select,textarea'))return;try{if((await api('/api/versao')).ver!=VER)await load()}catch{}},5000);
api('/api/estado').then(()=>{mode='app';load()}).catch(()=>R0());
