import { defaultMenu } from './default-menu.mjs';
export const groups = Object.freeze({coffee:'Кофе',tea:'Чай и какао',juice:'Соки и коктейли',cold:'Холодные напитки',food:'К кофе',desserts:'Десерты'});
export const isDrink = group => !['food','desserts'].includes(group);
export const looks = Object.freeze({...Object.fromEntries(Object.entries(defaultMenu.groups).filter(([g])=>isDrink(g)).flatMap(([,items])=>items.map(i=>[i.look,i.name]))),doppio:'Доппио'});
export const images = Object.freeze({'assets/cheesecake-new-york.webp':'Чизкейк Нью-Йорк','assets/cheesecake-peanut.webp':'Чизкейк с арахисом'});
const fail = msg => {throw new Error(msg)};
function exact(value, keys) {return value && typeof value==='object' && !Array.isArray(value) && Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k))}
export function validateMenu(menu) {
 if(!exact(menu,['schema','groups']) || menu.schema!==1 || !exact(menu.groups,Object.keys(groups))) fail('Неверная структура меню');
 const ids=new Set();let total=0;const result={schema:1,groups:{}};
 for(const group of Object.keys(groups)) {
  const items=menu.groups[group];if(!Array.isArray(items))fail('Неверный раздел');
  result.groups[group]=items.map(item=>{
   if(++total>200)fail('Не более 200 позиций');
   if(!exact(item,['id','name','look','image','hidden','variants'])||typeof item.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(item.id)||ids.has(item.id))fail('Неверный или повторяющийся идентификатор');ids.add(item.id);
   if(typeof item.name!=='string'||!item.name.trim()||item.name.length>100||/[\u0000-\u001f]/.test(item.name)||typeof item.hidden!=='boolean')fail('Введите название (до 100 символов)');
   if(isDrink(group)?(!Object.hasOwn(looks,item.look)||item.image!==null):(item.look!==null||!(item.image===null||Object.hasOwn(images,item.image))))fail('Выберите допустимый шаблон или фото');
   if(!Array.isArray(item.variants)||!item.variants.length||item.variants.length>6)fail('От 1 до 6 размеров');
   const sizes=new Set();const variants=item.variants.map(v=>{
    if(!exact(v,['size','price'])||typeof v.size!=='string'||v.size.length>32||/[\u0000-\u001f]/.test(v.size))fail('Неверный размер');
    const size=v.size.trim();if((isDrink(group)&&(!/^[1-9]\d{0,3} мл$/.test(size)||parseInt(size)>3000))||(!size&&item.variants.length>1)||sizes.has(size))fail('Укажите разные размеры; напитки — от 1 до 3000 мл');sizes.add(size);
    if(v.price===null?isDrink(group):(!Number.isFinite(v.price)||v.price<0||v.price>1000000||Math.abs(Math.round(v.price*100)-v.price*100)>0.000001))fail('Некорректная цена');
    return {size,price:v.price};
   });
   return {id:item.id,name:item.name.trim(),look:item.look,image:item.image,hidden:item.hidden,variants};
  });
 }return result;
}
export const rubles = price => price===null?'':`${new Intl.NumberFormat('ru-RU',{useGrouping:false,maximumFractionDigits:2}).format(price)} ₽`;
