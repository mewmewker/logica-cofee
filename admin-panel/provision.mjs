import { realpathSync, writeFileSync } from 'node:fs';
import { resolve,dirname,join,sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {passwordVerifier} from './server.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');const dir=realpathSync(process.env.LOGIKA_DATA_DIR??'');if(dir===root||dir.startsWith(root+sep))throw Error('Каталог данных должен находиться вне репозитория');
let chunks=[],size=0;for await(const chunk of process.stdin){size+=chunk.length;if(size>1024)throw Error('Слишком длинный пароль');chunks.push(chunk)}const password=Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/,'');writeFileSync(join(dir,'owner.json'),JSON.stringify(passwordVerifier(password)),{flag:'wx',mode:0o600});console.log('Пароль настроен.');
