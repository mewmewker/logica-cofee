import { rubles, isDrink } from './menu-schema.mjs';
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node};
export function renderItem(group,item,onPick=()=>{},assetBase='/') {
 const li=el('li');const multi=item.variants.length>1;
 if(!isDrink(group)) {
   const photo=el(item.image?'img':'div','ph');if(item.image){photo.src=assetBase+item.image;photo.width=800;photo.height=800;photo.alt='';photo.loading='lazy';photo.decoding='async';}
   const p=el('p');const first=item.variants[0];p.append(document.createTextNode(item.name+(first.size&&!multi?` · ${first.size}`:'')));
   if(multi){const options=el('span','food-variants');for(const v of item.variants)options.append(el('span','',`${v.size}${v.price===null?'':` · ${rubles(v.price)}`}`));p.append(options);}
   else if(first.price!==null)p.append(el('b','',rubles(first.price)));li.append(photo,p);return li;
 }
 let active=item.id==='cappuccino'?Math.max(0,item.variants.findIndex(v=>v.size==='350 мл')):0;
 const button=el('button','drink');button.type='button';button.setAttribute('aria-pressed','false');
 const label=el('span','drink__label',item.name);if(!multi)label.append(document.createTextNode(' '),el('small','',item.variants[active].size));
 const price=el('span','',rubles(item.variants[active].price));button.append(label,price);li.append(button);
 const choose=()=>onPick(button,item,item.variants[active]);button.addEventListener('click',choose);
 if(multi){li.className='drink-card';const sizes=el('div',`drink-sizes${item.variants.length>3?' drink-sizes--wrap':''}`);sizes.setAttribute('role','group');sizes.setAttribute('aria-label',`Объём: ${item.name}`);sizes.style.setProperty('--sizes',item.variants.length);sizes.style.setProperty('--size-index',active);
   const controls=item.variants.map((v,index)=>{const opt=el('button','',v.size);opt.type='button';opt.setAttribute('aria-label',`${v.size}, ${rubles(v.price)}`);opt.setAttribute('aria-pressed',String(index===active));opt.addEventListener('click',()=>{controls[active].setAttribute('aria-pressed','false');active=index;opt.setAttribute('aria-pressed','true');sizes.style.setProperty('--size-index',index);price.textContent=rubles(v.price);choose()});return opt});sizes.append(...controls);li.append(sizes);
 }return li;
}
