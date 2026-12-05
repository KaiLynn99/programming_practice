'use strict';
const normalizeOutput=s=>s.replace(/\r\n?/g,'\n').replace(/\n$/,'');
function firstDifference(expected,actual){
  const left=normalizeOutput(expected).split('\n'),right=normalizeOutput(actual).split('\n');
  const row=Array.from({length:Math.max(left.length,right.length)},(_,i)=>i).find(i=>left[i]!==right[i]);
  if(row===undefined)return '';
  const a=left[row]??'',b=right[row]??'';let col=0;while(col<Math.min(a.length,b.length)&&a[col]===b[col])col++;
  const preview=s=>s===undefined?'（行なし）':JSON.stringify(s.slice(Math.max(0,col-16),col+24));
  return `${row+1}行目・${col+1}文字目\n期待: ${preview(left[row])}\n実際: ${preview(right[row])}`;
}
let runtimeBundle;
function readRuntime(){
  if(!runtimeBundle){
    runtimeBundle=(async()=>{
      const scripts=['runtime/pyodide.js','runtime/pyodide.asm.js','runner.js'];
      const files=['pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'];
      async function read(path){
        const response=await fetch(path,{credentials:'omit',redirect:'error'});
        if(!response.ok)throw Error(path+' '+response.status);
        return response.blob();
      }
      const [parts,assets]=await Promise.all([
        Promise.all(scripts.map(read)),Promise.all(files.map(name=>read('runtime/'+name)))
      ]);
      return {script:new Blob(parts.flatMap(blob=>[blob,'\n;\n']),{type:'text/javascript'}),
        files:Object.fromEntries(files.map((name,i)=>[name,assets[i]]))};
    })().catch(error=>{runtimeBundle=null;throw error;});
  }
  return runtimeBundle;
}
function executePython(code,input,onPhase=()=>{}){
  let cancel;
  const promise=new Promise(resolve=>{
    const started=performance.now();let readyAt=null,done=false,timer;
    const frame=document.createElement('iframe'),channel=new MessageChannel();
    const finish=value=>{if(done)return;done=true;clearTimeout(timer);channel.port1.close();channel.port2.close();frame.remove();resolve({...value,load_ms:Math.round((readyAt??performance.now())-started),run_ms:readyAt===null?0:Math.round(performance.now()-readyAt)});};
    cancel=()=>finish({ok:false,kind:'cancelled',error:'停止しました。',output:''});
    frame.hidden=true;frame.setAttribute('sandbox','allow-scripts');frame.src='worker-frame.html';
    onPhase('Pythonを準備中…');
    timer=setTimeout(()=>finish({ok:false,kind:'runtime-load',error:'Pythonの準備が30秒を超えました。runtime フォルダーを確認してください。',output:''}),30000);
    channel.port1.onmessage=({data})=>{
      if(data.ready){if(readyAt!==null)return;readyAt=performance.now();clearTimeout(timer);onPhase('実行中 · 上限3秒');timer=setTimeout(()=>finish({ok:false,kind:'timeout',error:'時間超過：実行上限3秒',output:''}),3000);}
      else finish(data);
    };
    frame.onload=async()=>{
      try{
        const bundle=await readRuntime();
        if(!done)frame.contentWindow.postMessage({...bundle,code,input},'*',[channel.port2]);
      }catch(error){finish({ok:false,kind:'runtime-load',error:String(error),output:''});}
    };
    document.body.append(frame);
  });
  return {promise,cancel:()=>cancel?.()};
}
