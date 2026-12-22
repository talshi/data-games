import {el} from './dom.js';
const photos=import.meta.glob('../../data/survey-media/*.webp',{eager:true,query:'?url',import:'default'});
export function collection(items){
 return el('div',{class:'survey-gallery'},items.map(item=>{
  const image=photos[`../../data/survey-media/${item.image}`];
  const target=el('a',{href:item.url,target:'_blank',rel:'noreferrer','aria-label':`${image?'פתיחת תמונה במקור':'פתיחת פריט במקור'}: ${item.title}`,text:image?'פתיחת התמונה במקור':'פתיחת הפריט במקור'});
  return el('article',{class:'survey-object'}, image?el('img',{src:image,alt:item.title,loading:'lazy',decoding:'async'}):null,
   el('div',{class:'survey-object-info'},el('strong',{},el('bdi',{text:item.date})),el('h3',{},el('bdi',{text:item.title})),
   item.material?el('p',{},el('bdi',{text:item.material})):null,
   el('small',{text:item.rights}),target));
 }));
}
