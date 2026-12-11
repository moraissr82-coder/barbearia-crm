const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{DatabaseSync}=require('node:sqlite');
const root=path.join(__dirname,'..'),data=process.env.DADOS||path.join(root,'dados'),media=path.join(data,'midias');
fs.mkdirSync(media,{recursive:true});
try{process.loadEnvFile(path.join(root,'.env'))}catch{}
const PASS=process.env.ADMIN_SENHA,EMAIL=process.env.ADMIN_EMAIL;
if(!PASS||PASS.length<8||!EMAIL){console.error('Crie o arquivo .env (copie .env.example) com ADMIN_EMAIL e ADMIN_SENHA (mínimo 8 caracteres).');process.exit(1)}
const db=new DatabaseSync(path.join(data,'barbearia.db'));
db.exec(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'));
const KEYS=['sv','pr','PL','pro','rec','PH','CFG'],TAB={cl:'clientes',dp:'despesas'};
const kv=k=>JSON.parse(db.prepare('SELECT v FROM config WHERE k=?').get(k)?.v??'null');
const setkv=(k,v)=>db.prepare('INSERT INTO config VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k,JSON.stringify(v));
const list=t=>db.prepare(`SELECT dados FROM ${t} ORDER BY id`).all().map(r=>JSON.parse(r.dados));
const save=(t,a)=>{db.exec(`DELETE FROM ${t}`);const q=db.prepare(`INSERT INTO ${t}(id,dados) VALUES(?,?)`);a.forEach((x,i)=>q.run(i,JSON.stringify(x)))};
const day=d=>db.prepare('SELECT dados FROM agendamentos WHERE data=? ORDER BY id').all(d).map(r=>JSON.parse(r.dados));
const saveDay=(d,a)=>{db.prepare('DELETE FROM agendamentos WHERE data=?').run(d);const q=db.prepare('INSERT INTO agendamentos(data,dados) VALUES(?,?)');a.forEach(x=>q.run(d,JSON.stringify({...x,d})))};
const tx=f=>{db.exec('BEGIN');try{const r=f();setkv('ver',kv('ver')+1);db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Recife'});
if(kv('ver')==null){const s=require('./seed.json');KEYS.forEach(k=>setkv(k,s[k]));save('clientes',s.cl);save('despesas',s.dp);setkv('ver',1)}
const fail=(m,c=400)=>{throw Object.assign(new Error(m),{c})};
const isDate=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d));
const clean=s=>String(s??'').replace(/[<>"'`&\\]/g,'').trim().slice(0,60),dg=s=>String(s??'').replace(/\D/g,'');
const dur=(a,sv)=>Math.ceil([a.s,...(a.x||[])].reduce((t,i)=>t+sv[i].d,0)/30);
function busy(d,skip){const sv=kv('sv'),f=kv('CFG').dias[d]||{},b=new Set(f.closed?[...Array(20).keys()]:f.blk||[]);
 const now=new Date().toLocaleTimeString('en-GB',{timeZone:'America/Recife'}).split(':'),min=now[0]*60+ +now[1];
 for(let t=0;t<20;t++)if(d<today()||(d==today()&&540+30*t<=min)||new Date(d+'T12:00Z').getUTCDay()==0)b.add(t);
 for(const a of day(d))if(a.st!='ca'&&!(skip&&skip(a)))for(let i=0;i<dur(a,sv);i++)b.add(a.t+i);return[...b]}
function checkSlot(d,a,skip){const b=busy(d,skip),n=dur(a,kv('sv'));if(!Number.isInteger(a.t)||a.t<0||a.t+n>20||Array.from({length:n},(_,i)=>a.t+i).some(t=>b.includes(t)))fail('Esse horário não está disponível.',409)}
const validS=(s,sv)=>Number.isInteger(s)&&sv[s]&&!sv[s].off;
function agendar(q){const sv=kv('sv'),nome=clean(q.nome),tel=dg(q.tel),L=[...new Set(q.servicos)];
 if(nome.length<2||tel.length<10||tel.length>11)fail('Informe nome e telefone com DDD.');
 if(!isDate(q.d)||!L.length||!L.every(s=>validS(s,sv)))fail('Dados inválidos.');
 if(q.pm&&!['Pix','Cartão','Dinheiro'].includes(q.pm))fail('Pagamento inválido.');
 const a={s:L[0],x:L.slice(1),t:q.t,st:'ag',pg:q.pm?{m:q.pm,onde:q.pm!='Dinheiro'&&q.po=='online'?'online':'presencial',st:'pend'}:null,k:crypto.randomUUID()};checkSlot(q.d,a);
 return tx(()=>{const cl=list('clientes');let i=cl.findIndex(c=>dg(c.t)==tel);
  if(i<0){i=cl.length;cl.push({n:nome,t:tel,u:'—',v:0});save('clientes',cl)}else if(cl[i].n.split(' ')[0].toLowerCase()!=nome.split(' ')[0].toLowerCase())fail('Esse telefone está cadastrado com outro nome.');
  a.c=i;saveDay(q.d,[...day(q.d),a]);return{ok:1,k:a.k}})}
function cliente(q){const cl=list('clientes'),sv=kv('sv'),i=cl.findIndex(c=>dg(c.t)==dg(q.tel)&&c.n.split(' ')[0].toLowerCase()==clean(q.nome).split(' ')[0].toLowerCase());
 if(i<0||!isDate(q.d))fail('Não encontramos esse nome e telefone.',404);
 if(q.acao){const A=day(q.d),a=A.find(x=>x.c==i&&x.k&&x.k==q.k);if(!a||!['ag','co'].includes(a.st))fail('Agendamento não encontrado.',404);
  if(q.acao=='confirmar')a.st='co';
  else if(q.acao=='paguei'&&a.pg?.st=='pend')a.pg.st='inf';
  else if(q.acao=='add'&&validS(q.s,sv)&&![a.s,...a.x||[]].includes(q.s)&&(!a.pg||a.pg.st=='pend')){a.x=[...a.x||[],q.s];checkSlot(q.d,a,x=>x.k==a.k);a.pg||={m:'A combinar',onde:'presencial',st:'pend'}}
  else fail('Ação não permitida.');tx(()=>saveDay(q.d,A))}
 return{c:cl[i],ap:day(q.d).filter(a=>a.c==i).map(a=>({...a,c:0}))}}
function resumo(){const A=db.prepare('SELECT dados FROM agendamentos').all().map(r=>JSON.parse(r.dados)),cl=list('clientes'),sv=kv('sv');
 return{ok:A.filter(a=>a.fx&&a.st=='ok').map(a=>({d:a.d,c:cl[a.c]?.n,i:a.fx.items.map(x=>x.n).join(', '),tot:a.fx.tot,pay:a.fx.pay})),rec:kv('rec'),ag:A.filter(a=>a.st!='ca').map(a=>({d:a.d,n:dur(a,sv)}))}}
const ses=new Map(),hits=new Map();
function limit(ip,k,max){const key=ip+k,now=Date.now(),L=(hits.get(key)||[]).filter(t=>now-t<6e5);if(L.length>=max)fail('Muitas tentativas. Aguarde alguns minutos.',429);hits.set(key,[...L,now])}
const eq=(a,b)=>crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(),crypto.createHash('sha256').update(b).digest());
const body=(req,max)=>new Promise((ok,no)=>{const c=[];let n=0;req.on('data',x=>{n+=x.length;if(n>max){no(Object.assign(new Error('Arquivo grande demais.'),{c:413}));req.destroy()}else c.push(x)});req.on('end',()=>ok(Buffer.concat(c)))});
const MIME={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',jpg:'image/jpeg',png:'image/png',webp:'image/webp',mp4:'video/mp4',webm:'video/webm'};
http.createServer(async(req,res)=>{const send=(o,c=200,h={})=>{res.writeHead(c,{'Content-Type':'application/json',...h});res.end(JSON.stringify(o))};
try{const u=new URL(req.url,'http://x'),p=u.pathname,m=req.method,ip=req.socket.remoteAddress,d=u.searchParams.get('d')||today();
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');
 const sid=/sid=([\w-]+)/.exec(req.headers.cookie||'')?.[1],auth=ses.get(sid)>Date.now(),need=()=>auth||fail('Faça login.',401);
 const json=async()=>{if(!req.headers['content-type']?.startsWith('application/json'))fail('Formato inválido.',415);try{return JSON.parse(await body(req,8e6))}catch(e){fail(e.message,e.c)}};
 const gal=()=>db.prepare('SELECT id,servico s,tipo type,arquivo f FROM midias').all().map(x=>({...x,url:'/midia/'+x.f}));
 if(p=='/api/publico'){const{key,link,wa}=kv('CFG');return send({sv:kv('sv'),PL:kv('PL'),PH:kv('PH'),CFG:{key,link,wa},busy:busy(isDate(d)?d:today()),gal:gal(),hoje:today()})}
 if(p=='/api/agendar'&&m=='POST'){limit(ip,'a',20);return send(agendar(await json()))}
 if(p=='/api/cliente'&&m=='POST'){limit(ip,'c',60);return send(cliente(await json()))}
 if(p=='/api/login'&&m=='POST'){limit(ip,'l',8);const q=await json();if(!(eq(q.email,EMAIL)&eq(q.senha,PASS)))fail('E-mail ou senha incorretos.',401);const t=crypto.randomUUID();ses.set(t,Date.now()+432e5);return send({ok:1},200,{'Set-Cookie':`sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${process.env.HTTPS=='1'?'; Secure':''}`})}
 if(p=='/api/logout'){ses.delete(sid);return send({ok:1})}
 if(p=='/api/versao'){need();return send({ver:kv('ver')})}
 if(p=='/api/estado'){need();if(m=='PUT'){const q=await json();if(q.ver!=kv('ver'))fail('Os dados mudaram. Atualizei a tela; repita a ação.',409);if(!isDate(q.d))fail('Data inválida.');
    tx(()=>{KEYS.forEach(k=>setkv(k,q[k]));for(const k in TAB)save(TAB[k],q[k]);saveDay(q.d,q.ap)});return send({ver:kv('ver')})}
  const o={ver:kv('ver'),ap:day(d),gal:gal(),hoje:today(),resumo:resumo()};KEYS.forEach(k=>o[k]=kv(k));for(const k in TAB)o[k]=list(TAB[k]);return send(o)}
 if(p=='/api/midia'){need();if(m=='POST'){const type=req.headers['content-type'],ext=Object.keys(MIME).find(k=>MIME[k]==type&&!['html','js','css'].includes(k));if(!ext)fail('Use JPG, PNG, WEBP, MP4 ou WEBM.');
    const f=crypto.randomUUID()+'.'+ext;fs.writeFileSync(path.join(media,f),await body(req,6e7));db.prepare('INSERT INTO midias(servico,tipo,arquivo) VALUES(?,?,?)').run(+u.searchParams.get('s')||0,type,f)}
  if(m=='DELETE'){const r=db.prepare('SELECT arquivo f FROM midias WHERE id=?').get(+u.searchParams.get('id'));if(r){fs.rmSync(path.join(media,r.f),{force:true});db.prepare('DELETE FROM midias WHERE id=?').run(+u.searchParams.get('id'))}}return send({gal:gal()})}
 const name=p=='/'?'index.html':p.slice(1),isM=name.startsWith('midia/'),file=isM?path.join(media,path.basename(name)):['index.html','app.js','online.js','painel.js','style.css'].includes(name)&&path.join(root,'public',name);
 if(!file||!fs.existsSync(file))return send({erro:'Não encontrado'},404);
 const size=fs.statSync(file).size,r=/bytes=(\d+)-(\d*)/.exec(req.headers.range||''),a=r?+r[1]:0,b=r&&r[2]?Math.min(+r[2],size-1):size-1;
 if(a>b&&size){res.writeHead(416);return res.end()}
 res.writeHead(r?206:200,{'Content-Type':MIME[file.split('.').pop()],'Content-Length':b-a+1,'Accept-Ranges':'bytes',...(r&&{'Content-Range':`bytes ${a}-${b}/${size}`})});fs.createReadStream(file,{start:a,end:b}).pipe(res);
}catch(e){if(!e.c)console.error(e);send({erro:e.c?e.message:'Erro no servidor.'},e.c||500)}
}).listen(process.env.PORT||3000,process.env.HOST||'127.0.0.1',function(){console.log('Acesse http://localhost:'+this.address().port)});
