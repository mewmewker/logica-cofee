/* Operator-only offline static snapshot handoff. No network/Git commands. */
import {readFileSync,writeFileSync,renameSync,unlinkSync,openSync,closeSync,fsyncSync,statSync} from 'node:fs';
import {resolve,dirname} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';import {randomUUID} from 'node:crypto';
import {branchId,branches,publicSnapshot,readSnapshot,replaceSnapshot} from '../menu/snapshot.mjs';
export function applyMenu({siteRoot,branch,expectedRevision,snapshotFile}){
 branch=branchId(branch);if(!Number.isSafeInteger(expectedRevision)||expectedRevision<1)throw Error('Нужна точная текущая версия страницы');
 if(statSync(snapshotFile).size>512000)throw Error('Слишком большой файл меню');
 const next=publicSnapshot(JSON.parse(readFileSync(snapshotFile,'utf8')),branch);
 const dest=resolve(siteRoot,branches[branch].page),html=readFileSync(dest,'utf8'),current=readSnapshot(html,branch);
 if(current.revision!==expectedRevision||next.revision<=current.revision)throw Error('Версия страницы изменилась или экспорт устарел');
 const result=replaceSnapshot(html,branch,next);
 if(readFileSync(dest,'utf8')!==html)throw Error('Страница изменилась');
 const temp=dest+'.'+randomUUID()+'.tmp';let fd;
 try{fd=openSync(temp,'wx',0o644);writeFileSync(fd,result);fsyncSync(fd);closeSync(fd);fd=undefined;renameSync(temp,dest)}
 catch(e){if(fd!==undefined)closeSync(fd);try{unlinkSync(temp)}catch{}throw e}
 return {branch,revision:next.revision,page:branches[branch].page};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [branch,revision,snapshotFile,...extra]=process.argv.slice(2);
 if(!snapshotFile||extra.length)throw Error('node scripts/apply-menu.mjs <branch> <expected-site-revision> <export.json>');
 console.log(applyMenu({siteRoot:resolve(dirname(fileURLToPath(import.meta.url)),'..'),branch,expectedRevision:Number(revision),snapshotFile}));
}
