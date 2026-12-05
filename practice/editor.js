'use strict';
const $ = id => document.getElementById(id);
function highlightPython(code){
  const pattern=/(#[^\n]*|"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|\b(?:False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)\b|\b\d+(?:\.\d+)?\b)/g;
  const fragment=document.createDocumentFragment();let offset=0;
  for(const match of code.matchAll(pattern)){
    fragment.append(document.createTextNode(code.slice(offset,match.index)));
    const span=document.createElement('span'),s=match[0];span.className=s[0]==='#'?'comment':/^['"]/.test(s)?'str':/^\d/.test(s)?'num':'kw';span.textContent=s;fragment.append(span);offset=match.index+s.length;
  }
  fragment.append(document.createTextNode(code.slice(offset)+'\n'));return fragment;
}
function renderEditor(){
  closeSuggestions();
  $('lines').textContent=$('code').value.split('\n').map((_,i)=>i+1).join('\n');
  $('highlight').replaceChildren(highlightPython($('code').value));syncEditor();
}
function syncEditor(){
  $('lines').scrollTop=$('code').scrollTop;$('highlight').scrollTop=$('code').scrollTop;$('highlight').scrollLeft=$('code').scrollLeft;
  const before=$('code').value.slice(0,$('code').selectionStart).split('\n');$('cursor').textContent=`Ln ${before.length}, Col ${before.at(-1).length+1}`;
}
const completionGroups=[
  ['キーワード','False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'],
  ['組み込み関数','print input range abs all any ascii bin bool breakpoint bytearray bytes callable chr classmethod compile complex delattr dict dir divmod enumerate eval exec filter float format frozenset getattr globals hasattr hash help hex id int isinstance issubclass iter len list locals map max memoryview min next object oct open ord pow property repr reversed round set setattr slice sorted staticmethod str sum super tuple type vars zip __import__'],
  ['メソッド','append extend insert remove pop clear index count sort reverse copy split rsplit splitlines join strip lstrip rstrip lower upper startswith endswith replace find rfind isdigit isalpha format items keys values get update setdefault popitem add discard union intersection difference']
];
let choices=[],choiceIndex=0,wordStart=0,escapeTab=false;
const menu=$('completions'),codeBox=$('code');
const measure=document.createElement('canvas').getContext('2d');
try{$('complete-on').checked=storage.getItem('practice-completion')!=='false';}catch{}
$('complete-on').onchange=()=>{
  closeSuggestions();try{storage.setItem('practice-completion',String($('complete-on').checked));}catch{}
};
function closeSuggestions(){
  menu.hidden=true;choices=[];codeBox.removeAttribute('aria-activedescendant');
}
function chooseSuggestion(){
  const choice=choices[choiceIndex];if(!choice)return;
  const tail=codeBox.value.slice(codeBox.selectionEnd).match(/^\w*/)[0].length;
  codeBox.setRangeText(choice.word,wordStart,codeBox.selectionEnd+tail,'end');
  codeBox.dispatchEvent(new Event('input',{bubbles:true}));closeSuggestions();
}
function markSuggestion(){
  [...menu.children].forEach((b,i)=>b.setAttribute('aria-selected',String(i===choiceIndex)));
  codeBox.setAttribute('aria-activedescendant','candidate-'+choiceIndex);
  menu.children[choiceIndex].scrollIntoView({block:'nearest'});
}
function offerSuggestions(){
  if(!$('complete-on').checked||codeBox.readOnly||codeBox.selectionStart!==codeBox.selectionEnd)return;
  const before=codeBox.value.slice(0,codeBox.selectionStart),match=before.match(/[A-Za-z_]\w*$/);
  if(!match)return;
  const prefix=match[0],line=before.split('\n').at(-1);
  const fragments=highlightPython(before);
  if(['str','comment'].includes(fragments.lastChild.previousSibling?.className)&&fragments.lastChild.textContent==='\n')return;
  const member=before[match.index-1]==='.';
  const groups=member?completionGroups.slice(-1):completionGroups.slice();
  if(!member){
    const plain=Array.from(highlightPython(codeBox.value).childNodes,n=>['str','comment'].includes(n.className)?' ':n.textContent).join('');
    const vars=[...plain.matchAll(/(?:\bfor\s+|\bdef\s+|\bclass\s+)([A-Za-z_]\w*)|\b([A-Za-z_]\w*)\s*(?::=|=(?!=))/g)].map(m=>m[1]||m[2]);
    for(const m of plain.matchAll(/\bdef\s+\w+\s*\(([^)]*)\)/g))for(const arg of m[1].split(',')){
      const name=arg.trim().match(/^\**([A-Za-z_]\w*)/);if(name)vars.push(name[1]);
    }
    groups.push(['変数',vars.join(' ')]);
  }
  const seen=new Set();choices=[];
  for(const [type,words] of groups)for(const word of words.split(' ')){
    if(word!==prefix&&word.startsWith(prefix)&&!seen.has(word)){choices.push({word,type});seen.add(word);}
  }
  if(!choices.length)return;
  wordStart=match.index;choiceIndex=0;menu.replaceChildren();
  choices.forEach(({word,type},i)=>{
    const b=document.createElement('button'),label=document.createElement('small');
    b.type='button';b.tabIndex=-1;b.id='candidate-'+i;b.setAttribute('role','option');
    b.textContent=word;label.textContent=type;b.append(label);
    b.onmousedown=e=>e.preventDefault();b.onclick=()=>{choiceIndex=i;chooseSuggestion();codeBox.focus();};menu.append(b);
  });
  menu.hidden=false;menu.scrollTop=0;
  const style=getComputedStyle(codeBox);measure.font=style.fontSize+' '+style.fontFamily;
  const x=measure.measureText(line.slice(0,-prefix.length).replaceAll('\t','    ')).width+parseFloat(style.paddingLeft)-codeBox.scrollLeft;
  const y=parseFloat(style.paddingTop)+before.split('\n').length*parseFloat(style.lineHeight)-codeBox.scrollTop;
  menu.style.left=Math.max(0,Math.min(x,codeBox.clientWidth-menu.offsetWidth))+'px';
  menu.style.top=Math.max(0,Math.min(y,codeBox.clientHeight-menu.offsetHeight))+'px';
  markSuggestion();
}
codeBox.setAttribute('aria-controls','completions');
codeBox.addEventListener('blur',closeSuggestions);
codeBox.addEventListener('click',closeSuggestions);
codeBox.addEventListener('scroll',closeSuggestions);
$('code').addEventListener('scroll',syncEditor);
$('code').addEventListener('click',syncEditor);
$('code').addEventListener('keyup',syncEditor);
$('code').addEventListener('input',e=>{renderEditor();window.codeChanged?.();if(!e.isComposing)offerSuggestions();});
$('code').addEventListener('keydown',e=>{
  if(e.isComposing || e.target.readOnly)return;
  if(e.key==='Escape'){closeSuggestions();escapeTab=true;return;}
  if(e.key==='Tab'&&escapeTab){escapeTab=false;return;}
  escapeTab=false;
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();closeSuggestions();$('run').click();return;}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(!menu.hidden&&!e.shiftKey){
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();choiceIndex=(choiceIndex+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length;markSuggestion();return;
    }
    if(e.key==='Tab'||e.key==='Enter'){e.preventDefault();chooseSuggestion();return;}
    closeSuggestions();
  }
  const t=e.target,start=t.selectionStart,end=t.selectionEnd,line=t.value.slice(0,start).split('\n').at(-1);
  let insert;
  if(e.key==='Tab'){
    e.preventDefault();
    if(start!==end || e.shiftKey){
      const a=t.value.lastIndexOf('\n',start-1)+1,b=end;
      const selected=t.value.slice(a,b),changed=selected.split('\n').map(s=>e.shiftKey?s.replace(/^ {1,4}/,''):'    '+s).join('\n');
      t.setRangeText(changed,a,b,'select');
    }else t.setRangeText('    ',start,end,'end');
  }else if(e.key==='Enter'){
    e.preventDefault();insert='\n'+line.match(/^\s*/)[0]+(line.trimEnd().endsWith(':')?'    ':'');t.setRangeText(insert,start,end,'end');
  }else if('([{\'"'.includes(e.key)){
    const pairs={'(':')','[':']','{':'}',"'":"'",'"':'"'};
    if((e.key==='"'||e.key==="'")&&t.value[start]===e.key&&start===end){e.preventDefault();t.selectionStart=t.selectionEnd=start+1;}
    else {e.preventDefault();t.setRangeText(e.key+t.value.slice(start,end)+pairs[e.key],start,end,'end');t.selectionStart=start+1;t.selectionEnd=end+1;}
  }else if(')]}'.includes(e.key)&&t.value[start]===e.key&&start===end){e.preventDefault();t.selectionStart=t.selectionEnd=start+1;}
  else return;
  t.dispatchEvent(new Event('input',{bubbles:true}));
});
$('font-size').onchange=()=>{document.documentElement.style.setProperty('--font-size',$('font-size').value+'px');syncEditor();};
renderEditor();
