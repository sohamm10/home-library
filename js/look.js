// Theme and background chooser, shared by visitors and the admin.
import{h,icon}from'./core.js';import{THEMES,BACKGROUNDS,TEXTURES}from'./themes.js';
const HL=window.HL;
const TN={none:'Smooth',mottle:'Parchment',grain:'Grain',laid:'Laid',linen:'Linen',fibre:'Fibre',wood:'Wood',leather:'Leather'};
export function lookPanel(get,set,t=x=>x){
  const root=h('div',{class:'look'});
  const swatch=(l,cls,...k)=>{const e=h('button',{type:'button',class:cls},...k);HL.apply(l,e);return e};
  function draw(){
    const y=[...root.querySelectorAll('.themes')].map(e=>e.scrollLeft),l=get();
    root.replaceChildren(
      h('h3',{text:t('Theme')}),
      h('div',{class:'themes'},THEMES.map(x=>{const e=swatch({...l,theme:x.id},'tsw'+(x.id===l.theme?' on':''),h('span',{class:'tsw-b'},h('b',{text:x.name}),h('i',{class:'orn'})),h('span',{class:'tsw-s'},[0,1,2,3,4,5,6].map(i=>h('i',{vars:{background:`var(--s${i})`,height:[86,70,94,78,100,74,88][i]+'%'}}))),h('small',{text:x.desc}));e.setAttribute('aria-pressed',x.id===l.theme);e.addEventListener('click',()=>{set({theme:x.id});draw()});return e})),
      h('h3',{text:t('Background')}),
      h('div',{class:'bgs'},BACKGROUNDS.map(b=>{const e=swatch({...l,bg:b.id},'bsw'+(b.id===l.bg?' on':''),h('b',{text:'Aa অ'}),h('small',{text:b.name}));e.setAttribute('aria-pressed',b.id===l.bg);e.addEventListener('click',()=>{set({bg:b.id});draw()});return e}),
        (()=>{const e=swatch({...l,bg:'custom',custom:l.custom||{color:'#e7d3c0',tex:'grain'}},'bsw'+(l.bg==='custom'?' on':''),h('b',{text:'Aa অ'}),h('small',{text:t('Your own')}));e.setAttribute('aria-pressed',l.bg==='custom');e.addEventListener('click',()=>{set({bg:'custom',custom:l.custom||{color:'#e7d3c0',tex:'grain'}});draw()});return e})()),
      l.bg==='custom'?h('div',{class:'row'},h('label',{class:'fld'},h('span',{text:t('Colour')}),h('input',{type:'color',value:l.custom.color,oninput:e=>set({custom:{...get().custom,color:e.target.value}})})),
        h('label',{class:'fld'},h('span',{text:t('Texture')}),sel(TEXTURES.map(x=>[x,TN[x]]),l.custom.tex,v=>set({custom:{...get().custom,tex:v}})))):'',
      h('div',{class:'row'},
        h('label',{class:'fld'},h('span',{text:t('Text size')}),h('input',{type:'range',min:'.85',max:'1.4',step:'.05',value:String(l.fs||1),onchange:e=>set({fs:+e.target.value})})),
        h('label',{class:'fld'},h('span',{text:t('Paper texture')}),h('input',{type:'range',min:'0',max:'1.6',step:'.1',value:String(l.txm??1),oninput:e=>set({txm:+e.target.value})}))),
      h('label',{class:'chk'},h('input',{type:'checkbox',checked:l.vig!==false,onchange:e=>set({vig:e.target.checked})}),h('span',{text:t('Darkened page edges')})));
    root.querySelectorAll('.themes').forEach((e,i)=>e.scrollLeft=y[i]||0);
  }
  draw();return root;
}
export function sel(opts,val,on,props={}){const s=h('select',{...props,onchange:e=>on&&on(e.target.value)},opts.map(o=>Array.isArray(o)?h('option',{value:o[0],text:o[1]}):h('option',{value:o,text:o})));s.value=val??'';return s}
