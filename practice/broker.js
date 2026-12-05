'use strict';
// 一つの不透明オリジンにつき一つのWorker。親から受け取るのは当該ケースだけ。
window.addEventListener('message',event=>{
  if(window.parent===window||event.source!==parent||event.origin!==new URL(location.href).origin)return;
  const port=event.ports[0];
  if(!port)return;
  const {script,files,code,input}=event.data;
  const url=URL.createObjectURL(script);
  try{
    const worker=new Worker(url);
    worker.onmessage=({data})=>{
      port.postMessage(data);
      if(!data.ready){worker.terminate();port.close();}
    };
    worker.onerror=e=>{port.postMessage({ok:false,kind:'runtime-load',error:e.message,output:''});worker.terminate();};
    worker.postMessage({files,code,input});
  }catch(error){port.postMessage({ok:false,kind:'runtime-load',error:String(error),output:''});}
  finally{URL.revokeObjectURL(url);}
},{once:true});
