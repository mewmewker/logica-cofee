import {validateMenu} from './menu-schema.mjs';
import {defaultMenu} from './default-menu.mjs';
export const branches=Object.freeze({logika:{name:'Логика',page:'logika.html'},central:{name:'Централь',page:'central.html'},kvartaly:{name:'Кварталы',page:'kvartaly.html'}});
export function branchId(value){if(typeof value!=='string'||!Object.hasOwn(branches,value))throw new Error('Выберите кофейню');return value}
export function validateSnapshot(value,expected){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==3||!['branch','revision','menu'].every(k=>Object.hasOwn(value,k)))throw Error('Некорректная версия меню');
 const branch=branchId(value.branch);if(expected!==undefined&&branch!==branchId(expected))throw Error('Неверная кофейня');
 if(!Number.isSafeInteger(value.revision)||value.revision<1)throw Error('Некорректная версия меню');
 return {branch,revision:value.revision,menu:validateMenu(value.menu)};
}
export function publicSnapshot(value,expected){const snapshot=validateSnapshot(value,expected);for(const group of Object.keys(snapshot.menu.groups))snapshot.menu.groups[group]=snapshot.menu.groups[group].filter(item=>!item.hidden);return snapshot;}
export function initialSnapshot(branch){return validateSnapshot({branch,revision:1,menu:defaultMenu},branch)}
const pattern=/<script type="application\/json" id="published-menu">([^]*?)<\/script>/g;
export function readSnapshot(html,branch){
 const matches=[...html.matchAll(pattern)];if(matches.length!==1)throw Error('Не найдена единственная версия меню');
 return validateSnapshot(JSON.parse(matches[0][1]),branch);
}
export function snapshotScript(value,branch){
 const snapshot=publicSnapshot(value,branch);
 return '<script type="application/json" id="published-menu">'+JSON.stringify(snapshot).replaceAll('<','\\u003c')+'</script>';
}
export function replaceSnapshot(html,branch,value){
 readSnapshot(html,branch);return html.replace(pattern,()=>snapshotScript(value,branch));
}
