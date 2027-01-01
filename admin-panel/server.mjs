import http from 'node:http';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {readFileSync,realpathSync,statSync,openSync,closeSync,unlinkSync,writeFileSync} from 'node:fs';
import {resolve,dirname,extname,join,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {openStore} from './store.mjs';
import {branchId,branches,replaceSnapshot,publicSnapshot} from '../menu/snapshot.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const token=()=>randomBytes(32).toString('hex');
export function passwordVerifier(password){if(typeof password!=='string'||password.length<12||password.length>256)throw Error('Пароль: 12–256 символов');const salt=randomBytes(16);return {salt:salt.toString('hex'),hash:scryptSync(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024}).toString('hex')}};
function match(password,verifier){if(typeof password!=='string'||password.length>256)return false;const hash=scryptSync(password,Buffer.from(verifier.salt,'hex'),64,{N:32768,r:8,p:1,maxmem:64*1024*1024});return timingSafeEqual(hash,Buffer.from(verifier.hash,'hex'));}
const bad=(status,message)=>Object.assign(Error(message),{status});
async function body(req){if(req.headers['content-type']?.split(';')[0]!=='application/json')throw bad(415,'Требуется JSON');let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>512000)throw bad(413,'Слишком большой запрос');chunks.push(chunk)}try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw bad(400,'Некорректный запрос')}}
export function createAdminServer({dataDir,origin}){
 const dir=realpathSync(dataDir);if(dir===root||dir.startsWith(root+sep)||!statSync(dir).isDirectory())throw Error('Каталог данных должен находиться вне репозитория');
 const verifier=JSON.parse(readFileSync(join(dir,'owner.json'),'utf8'));if(!/^[a-f0-9]{32}$/.test(verifier.salt)||!(/^[a-f0-9]{128}$/.test(verifier.hash)))throw Error('Некорректная настройка владельца');
 const url=new URL(origin);if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.pathname!=='/'||url.origin!==origin)throw Error('Разрешён только отдельный локальный HTTP сервер 127.0.0.1');
 const lock=join(dir,'server.lock');const lockFd=openSync(lock,'wx',0o600);closeSync(lockFd);let stores;try{stores=Object.fromEntries(Object.keys(branches).map(branch=>[branch,openStore(join(dir,branch==='logika'?'menu.json':'menu-'+branch+'.json'))]));}catch(e){unlinkSync(lock);throw e;}
 const sessions=new Map();let attempts=[];
 const send=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
 const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
 try{
 if(req.headers.host!==url.host)throw bad(403,'Неверный адрес');const requestUrl=new URL(req.url,origin),path=requestUrl.pathname;
 const requestedBranch=()=>{try{return branchId(requestUrl.searchParams.get('branch'))}catch{throw bad(400,'Выберите кофейню')}};
 const writeBranch=value=>{try{return branchId(value)}catch{throw bad(400,'Выберите кофейню')}};
 const isWrite=req.method==='POST';if(isWrite&&req.headers.origin!==origin)throw bad(403,'Неверный источник');
 if(path==='/api/menu'&&req.method==='GET'){const branch=requestedBranch(),{revision,menu}=stores[branch].snapshot();return send(res,200,publicSnapshot({branch,revision,menu},branch));}
 const id=req.headers.cookie?.split(';').map(v=>v.trim()).find(v=>v.startsWith('logika_session='))?.slice(15);const now=Date.now();for(const [k,v] of sessions)if(v.expires<now)sessions.delete(k);const session=sessions.get(id);
 if(path==='/api/admin/login'&&isWrite){attempts=attempts.filter(t=>now-t<15*60000);if(attempts.length>=8)throw bad(429,'Слишком много попыток. Подождите 15 минут.');attempts.push(now);const {password}=await body(req);if(!match(password,verifier))throw bad(401,'Неверный пароль');attempts=[];if(sessions.size>=16)sessions.delete(sessions.keys().next().value);if(session)sessions.delete(id);const key=token(),csrf=token();sessions.set(key,{csrf,expires:now+8*3600000});res.setHeader('Set-Cookie',`logika_session=${key}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`);return send(res,200,{csrf});}
 if(path.startsWith('/api/admin/')){if(!session)throw bad(401,'Войдите в панель');if(isWrite&&req.headers['x-csrf-token']!==session.csrf)throw bad(403,'Сессия устарела');
 if(path==='/api/admin/state'&&req.method==='GET'){const branch=requestedBranch();return send(res,200,{branch,...stores[branch].snapshot(),csrf:session.csrf});}
 if(path==='/api/admin/publish'&&isWrite){const {branch:raw,revision,menu}=await body(req);const branch=writeBranch(raw);return send(res,200,{branch,...stores[branch].publish(revision,menu)});}
 if(path==='/api/admin/rollback'&&isWrite){const {branch:raw,revision,target}=await body(req);const branch=writeBranch(raw);return send(res,200,{branch,...stores[branch].rollback(revision,target)});}
 if(path==='/api/admin/export'&&isWrite){const {branch:raw,revision}=await body(req);const branch=writeBranch(raw),state=stores[branch].snapshot();if(revision!==state.revision)throw bad(409,'Версия меню изменилась');return send(res,200,publicSnapshot({branch,revision,menu:state.menu},branch));}
 if(path==='/api/admin/logout'&&isWrite){sessions.delete(id);res.setHeader('Set-Cookie','logika_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return send(res,200,{ok:true});}throw bad(404,'Не найдено');}
 if(req.method!=='GET')throw bad(405,'Метод недоступен');
 let rel=path==='/'?'index.html':path==='/admin/'?'admin-panel/index.html':path.slice(1);
 if(!(/^(?:(?:index|logika|central|kvartaly)\.html|app\.js|(?:style|central)\.css|menu\/(?:default-menu|menu-schema|menu-view|snapshot)\.mjs|src\/paint-worker\.js|admin-panel\/(?:index\.html|admin\.mjs|admin\.css|menu-view\.mjs|menu-schema\.mjs|default-menu\.mjs)|(?:assets|fonts)\/[a-zA-Z0-9_./-]+)$/.test(rel))||rel.split('/').includes('..')||!mime[extname(rel)])throw bad(404,'Не найдено');
 let data;try{data=readFileSync(join(root,rel))}catch{throw bad(404,'Не найдено');}
 const matched=Object.entries(branches).find(([,v])=>v.page===rel);if(matched){const [branch]=matched,{revision,menu}=stores[branch].snapshot();data=replaceSnapshot(data.toString('utf8'),branch,{branch,revision,menu});}
 if(rel.startsWith('admin-panel/'))res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 res.writeHead(200,{'Content-Type':mime[extname(rel)]});res.end(data);
 }catch(e){send(res,e.status||400,{error:e.status?e.message:'Запрос не выполнен. Проверьте поля и попробуйте снова.'});}
 });server.on('close',()=>{try{unlinkSync(lock)}catch{}});return server;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){const dataDir=process.env.LOGIKA_DATA_DIR;const port=Number(process.env.LOGIKA_PORT||8787);if(!dataDir||!Number.isInteger(port)||port<1024||port>65535)throw Error('Укажите LOGIKA_DATA_DIR и допустимый LOGIKA_PORT');const server=createAdminServer({dataDir,origin:`http://127.0.0.1:${port}`});server.listen(port,'127.0.0.1',()=>console.log(`Панель: http://127.0.0.1:${port}/admin/`));for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>server.close(()=>process.exit(0)));}
