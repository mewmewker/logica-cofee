import { readFileSync, writeFileSync, renameSync, unlinkSync, openSync, fsyncSync, closeSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { defaultMenu } from './default-menu.mjs';
import {validateMenu} from './menu-schema.mjs';
export function openStore(file){
 let state;
 try {state=JSON.parse(readFileSync(file,'utf8'));if(!Number.isSafeInteger(state.revision)||state.revision<1||!Array.isArray(state.history)||state.history.length>12)throw Error('Некорректное хранилище');state.menu=validateMenu(state.menu);for(const h of state.history){if(!Number.isSafeInteger(h.revision)||typeof h.at!=='string')throw Error('Некорректная история');h.menu=validateMenu(h.menu);}}
 catch(e){if(e.code!=='ENOENT')throw e;state={revision:1,menu:validateMenu(defaultMenu),history:[]};writeFileSync(file,JSON.stringify(state),{flag:'wx',mode:0o600});}
 function snapshot(){return structuredClone(state)}
 function publish(expected,menu){if(expected!==state.revision)throw Object.assign(Error('Меню изменилось. Перезагрузите страницу перед повторной публикацией.'),{status:409});const next={revision:state.revision+1,menu:validateMenu(menu),history:[{revision:state.revision,at:new Date().toISOString(),menu:state.menu},...state.history].slice(0,12)};
 const tmp=`${file}.${randomUUID()}.tmp`;let fd;try{fd=openSync(tmp,'wx',0o600);writeFileSync(fd,JSON.stringify(next));fsyncSync(fd);closeSync(fd);fd=undefined;renameSync(tmp,file);}catch(e){if(fd!==undefined)closeSync(fd);try{unlinkSync(tmp)}catch{}throw e;}state=next;return snapshot();}
 return {snapshot,publish,rollback(expected,revision){const old=state.history.find(h=>h.revision===revision);if(!old)throw Object.assign(Error('Версия недоступна'),{status:404});return publish(expected,old.menu)}};
}
