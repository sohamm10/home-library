// Runs before first paint so the chosen theme never flashes.
(function(){
  var D=window.HL_DEFAULT||{},KEY='homelib.look';
  function lum(h){return [1,3,5].map(function(i){var c=parseInt(h.substr(i,2),16)/255;return c<=.03928?c/12.92:Math.pow((c+.055)/1.055,2.4)}).reduce(function(s,c,i){return s+c*[.2126,.7152,.0722][i]},0)}
  function mix(a,b,t){return '#'+[1,3,5].map(function(i){var x=parseInt(a.substr(i,2),16),y=parseInt(b.substr(i,2),16);return Math.round(x+(y-x)*t).toString(16).padStart(2,'0')}).join('')}
  var DARK=['dusk','walnut','leather','slate','midnight'],FR={'reading-room':'double','victorian':'corner','gutenberg':'rule','renaissance':'band','oxford':'double','paperback':'band','deco':'deco','nouveau':'rule','herbarium':'rule','cartographer':'double','letterpress':'thick','mughal':'corner','apothecary':'double','gaslight':'corner','typewriter':'dash'};
  function apply(l,el){
    el=el||document.documentElement;var s=el.style,c=l.custom,on=l.bg==='custom'&&c&&/^#[0-9a-f]{6}$/i.test(c.color);
    el.dataset.theme=FR[l.theme]?l.theme:'reading-room';el.dataset.frame=FR[el.dataset.theme];
    ['--bg','--sf','--ink','--mu','--ln'].forEach(function(p){s.removeProperty(p)});
    if(on){
      var dark=lum(c.color)<.18,ink=dark?'#f4ecdc':'#1c150c';
      el.dataset.bg='custom';el.dataset.tex=c.tex||'none';el.dataset.tone=dark?'dark':'light';
      s.setProperty('--bg',c.color);s.setProperty('--sf',mix(c.color,'#ffffff',dark?.07:.35));s.setProperty('--ink',ink);s.setProperty('--mu',mix(ink,c.color,.22));s.setProperty('--ln',mix(ink,c.color,.68));
    }else{el.dataset.bg=l.bg==='custom'||!l.bg?'parchment':l.bg;delete el.dataset.tex;el.dataset.tone=DARK.indexOf(el.dataset.bg)>-1?'dark':'light'}
    s.setProperty('--txm',l.txm==null?1:l.txm);
    if(el===document.documentElement){s.setProperty('--fs',l.fs||1);el.dataset.vig=l.vig===false?'0':'1';
      var m=document.querySelector('meta[name=theme-color]');if(m&&window.getComputedStyle)requestAnimationFrame(function(){m.content=getComputedStyle(el).getPropertyValue('--band').trim()||m.content})}
  }
  var mine={};try{mine=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}
  if(D.locked)mine={lang:mine.lang};
  var look=Object.assign({},D,mine);
  window.HL={look:look,apply:apply,KEY:KEY,defaults:D,
    save:function(p){Object.assign(look,p);Object.assign(mine,p);try{localStorage.setItem(KEY,JSON.stringify(mine))}catch(e){}apply(look)},
    reset:function(){mine={lang:mine.lang};for(var k in look)delete look[k];Object.assign(look,D,mine);try{localStorage.setItem(KEY,JSON.stringify(mine))}catch(e){}apply(look)}};
  apply(look);document.documentElement.lang=look.lang==='bn'?'bn':'en';
})();
