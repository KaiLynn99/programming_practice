/* A fresh worker and Python runtime for every case. No host filesystem mount. */
// ランタイム本体は親が読み込んだ固定ファイルからWorker作成時に連結する。
async function initializeRuntime(files){
  const base='https://runtime.invalid/';
  const nativeFetch=self.fetch;
  self.fetch=async url=>{
    const name=String(url).slice(base.length);
    if(!String(url).startsWith(base)||!Object.hasOwn(files,name))throw Error('未登録のランタイムファイル');
    return new Response(files[name],{headers:{'Content-Type':name.endsWith('.wasm')?'application/wasm':'application/octet-stream'}});
  };
  try{return await loadPyodide({indexURL:base});}
  finally{self.fetch=nativeFetch;}
}
onmessage = async ({data}) => {
  let output='',stderr='',length=0,limited=false;
  const outDecoder=new TextDecoder(),errDecoder=new TextDecoder();
  try {
    const py=await initializeRuntime(data.files);
    function write(chunk,isError){
      const remaining=Math.max(0,65536-length),part=chunk.subarray(0,remaining);
      const value=(isError?errDecoder:outDecoder).decode(part,{stream:true});
      if(isError)stderr+=value;else output+=value;
      length+=chunk.length;
      if(length>65536){limited=true;postMessage({ok:false,kind:'output-limit',output,error:'出力上限（64 KiB）を超えました。'});close();throw Error('Output limit');}
      return chunk.length;
    }
    py.setStdout({write:c=>write(c,false)});py.setStderr({write:c=>write(c,true)});
    py.globals.set('submission',data.code);py.globals.set('input_text',data.input);
    postMessage({ready:true});
    py.runPython(`import sys, io
sys.stdin = io.StringIO(input_text)
try:
    exec(compile(submission, "solution.py", "exec"), {"__name__":"__main__"})
finally:
    sys.stdout.flush()
    sys.stderr.flush()`);
    if(!limited)postMessage({ok:true,kind:'ok',output:output+outDecoder.decode(),error:stderr+errDecoder.decode()});
  }catch(e){if(!limited){const error=String(e).slice(-10000);postMessage({ok:false,kind:/\b(SyntaxError|IndentationError|TabError):/.test(error)?'syntax':'runtime',output,error:stderr+'\n'+error});}}
};
