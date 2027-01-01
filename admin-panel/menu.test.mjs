import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,writeFileSync,rmSync,readFileSync,copyFileSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';import {createAdminServer,passwordVerifier} from './server.mjs';import {validateMenu} from './menu-schema.mjs';import {defaultMenu} from './default-menu.mjs';import {branches,readSnapshot,initialSnapshot,publicSnapshot} from '../menu/snapshot.mjs';import {applyMenu} from '../scripts/apply-menu.mjs';
test('exact original 40 entries, all three independent initial snapshots and nullable prices',()=>{
 const menu=validateMenu(defaultMenu);assert.deepEqual(Object.values(menu.groups).map(v=>v.length),[11,7,3,8,5,6]);assert.deepEqual(menu.groups.coffee[0].variants,[{size:'250 мл',price:219},{size:'350 мл',price:279},{size:'410 мл',price:329}]);assert.equal(menu.groups.desserts[0].variants[0].price,null);
 for(const [branch,{page}] of Object.entries(branches))assert.deepEqual(readSnapshot(readFileSync(page,'utf8'),branch),initialSnapshot(branch));
 const bad=structuredClone(menu);bad.groups.coffee[0].look='custom';assert.throws(()=>validateMenu(bad));
});
test('existing owner data stays intact, 3 independent local menus, preview, export, conflicts, rollback and restart',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'logika-test-'));let server;const password='synthetic-only-password';const port=28781;const origin=`http://127.0.0.1:${port}`;let cookie='',csrf='';
 const start=async()=>{server=createAdminServer({dataDir:dir,origin});await new Promise(r=>server.listen(port,'127.0.0.1',r))};
 const close=async()=>{await new Promise(r=>server.close(r));server=null};
 const request=async(path,data,extra={})=>fetch(origin+path,{method:data===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Connection:'close',Origin:origin,Cookie:cookie,'X-CSRF-Token':csrf,...extra},body:data===undefined?undefined:JSON.stringify(data)});
 const publicState=async branch=>(await request('/api/menu?branch='+branch)).json();
 const state=async branch=>(await request('/api/admin/state?branch='+branch)).json();
 const login=async()=>{let response=await request('/api/admin/login',{password});assert.equal(response.status,200);cookie=response.headers.get('set-cookie').split(';')[0];csrf=(await response.json()).csrf;};
 try{
  writeFileSync(join(dir,'owner.json'),JSON.stringify(passwordVerifier(password)),{mode:0o600});
  const legacy=validateMenu(defaultMenu);legacy.groups.coffee[0].variants[1].price=281;
  const legacyState={revision:7,menu:legacy,history:[{revision:6,at:'2026-01-01T10:00:00Z',menu:validateMenu(defaultMenu)}]};
  writeFileSync(join(dir,'menu.json'),JSON.stringify(legacyState),{mode:0o600});const originalBytes=readFileSync(join(dir,'menu.json'));
  await start();assert.deepEqual(readFileSync(join(dir,'menu.json')),originalBytes);
  assert.equal((await request('/api/admin/state?branch=central')).status,401);
  assert.equal((await request('/api/admin/login',{password},{Origin:'http://example.test'})).status,403);
  await login();assert.equal((await state('logika')).revision,7);assert.equal((await state('logika')).menu.groups.coffee[0].variants[1].price,281);
  assert.equal((await state('central')).revision,1);assert.equal((await state('kvartaly')).revision,1);
  const c=(await state('central')).menu; c.groups.coffee[0].name='Тест <капучино>';c.groups.coffee[0].variants=[{size:'300 мл',price:230},{size:'500 мл',price:350.5}];c.groups.cold.pop();c.groups.food.push({id:'synthetic-food',name:'Тестовая позиция',look:null,image:null,hidden:true,variants:[{size:'120 г',price:120}]});c.groups.desserts[0].variants[0].price=150;
  assert.equal((await request('/api/admin/publish',{revision:1,menu:c})).status,400);
  assert.equal((await request('/api/admin/publish',{branch:'other',revision:1,menu:c})).status,400);
  assert.equal((await request('/api/admin/publish',{branch:'central',revision:1,menu:c},{'X-CSRF-Token':'wrong'})).status,403);
  assert.equal((await request('/api/admin/publish',{branch:'central',revision:1,menu:c})).status,200);
  assert.equal((await request('/api/admin/publish',{branch:'central',revision:1,menu:c})).status,409);
  const visible=publicSnapshot({branch:'central',revision:2,menu:c},'central').menu;assert.deepEqual((await publicState('central')).menu,visible);assert.deepEqual((await state('central')).menu,c);assert.deepEqual((await publicState('kvartaly')).menu,validateMenu(defaultMenu));assert.deepEqual((await publicState('logika')).menu,legacy);
  const html=await (await request('/central.html')).text();assert.match(html,/\\u003cкапучино>/);assert.deepEqual(readSnapshot(html,'central').menu,visible);assert.doesNotMatch(html,/synthetic-food/);
  assert.equal(readSnapshot(await (await request('/kvartaly.html')).text(),'kvartaly').revision,1);
  assert.equal(readSnapshot(await (await request('/logika.html')).text(),'logika').revision,7);
  assert.equal((await request('/admin-panel/server.mjs')).status,404);
  assert.equal((await request('/api/admin/export',{branch:'central',revision:1})).status,409);
  const exported=await (await request('/api/admin/export',{branch:'central',revision:2})).json();assert.deepEqual(exported,{branch:'central',revision:2,menu:visible});
  assert.deepEqual(readFileSync(join(dir,'menu.json')),originalBytes);
  const k=(await state('kvartaly')).menu;k.groups.coffee[0].variants[0].price=232;
  assert.equal((await request('/api/admin/publish',{branch:'kvartaly',revision:1,menu:k})).status,200);
  await close();await start();assert.equal((await request('/api/admin/state?branch=central')).status,401);await login();
  assert.equal((await state('central')).revision,2);assert.equal((await state('kvartaly')).menu.groups.coffee[0].variants[0].price,232);
  const roll=await request('/api/admin/rollback',{branch:'central',revision:2,target:1});assert.equal(roll.status,200);assert.deepEqual((await roll.json()).menu,validateMenu(defaultMenu));assert.equal((await state('kvartaly')).revision,2);assert.equal((await state('logika')).revision,7);
  assert.equal((await request('/api/admin/logout',{})).status,200);assert.equal((await request('/api/admin/export',{branch:'central',revision:3})).status,401);
  // Real isolated static export handoff. No public remote/Git operations.
  const snapshotFile=join(dir,'export.json');writeFileSync(snapshotFile,JSON.stringify(exported));
  for(const {page} of Object.values(branches))copyFileSync(page,join(dir,page));
  const other=readFileSync(join(dir,'kvartaly.html')),logika=readFileSync(join(dir,'logika.html'));
  assert.throws(()=>applyMenu({siteRoot:dir,branch:'kvartaly',expectedRevision:1,snapshotFile}));
  assert.throws(()=>applyMenu({siteRoot:dir,branch:'central',expectedRevision:9,snapshotFile}));
  assert.deepEqual(applyMenu({siteRoot:dir,branch:'central',expectedRevision:1,snapshotFile}),{branch:'central',revision:2,page:'central.html'});
  assert.deepEqual(readSnapshot(readFileSync(join(dir,'central.html'),'utf8'),'central'),exported);
  assert.deepEqual(readFileSync(join(dir,'kvartaly.html')),other);assert.deepEqual(readFileSync(join(dir,'logika.html')),logika);
  assert.throws(()=>applyMenu({siteRoot:dir,branch:'central',expectedRevision:1,snapshotFile}));
 }finally{if(server)await close();rmSync(dir,{recursive:true,force:true})}
});
