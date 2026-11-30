export function worldClient(onProgress) {
  let worker=null, closed=false, seq=0, local=null, chain=Promise.resolve(), lastLog=null, adult=false;
  try{worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});}catch{}
  const waiting=new Map();
  function runLocal(data){
    const work=chain.then(async()=>{
      if(closed)throw new Error('창이 닫혔어요.');
      if(!local){
        const {worldRuntime}=await import('./runtime.js');
        local=worldRuntime();
        if(data.type!=='start'&&lastLog)await local({type:'start',log:lastLog,adult},onProgress);
      }
      const reply=await local(data,onProgress);if(reply.frame)lastLog=reply.frame.log;return reply;
    });
    chain=work.catch(()=>{});return work;
  }
  function fallback(){
    worker?.terminate();worker=null;
    for(const item of waiting.values())runLocal(item.data).then(item.resolve,item.reject);
    waiting.clear();
  }
  if(worker){
    worker.onerror=fallback;
    worker.onmessage=({data})=>{
      const item=waiting.get(data.id);if(!item)return;
      if(data.progress){onProgress?.(...data.progress);return;}
      waiting.delete(data.id);
      if(data.error)item.reject(new Error(data.error));
      else{if(data.frame)lastLog=data.frame.log;item.resolve(data);}
    };
  }
  return {send(data){
    if(closed)return Promise.reject(new Error('창이 닫혔어요.'));
    if(data.type==="start")adult=data.adult===true;
    if(!worker)return runLocal(data);
    return new Promise((resolve,reject)=>{
      const id=++seq;
      waiting.set(id,{data,resolve,reject});
      try{worker.postMessage({...data,id});}catch{fallback();}
    });
  },close(){closed=true;worker?.terminate();for(const item of waiting.values())item.reject(new Error('창이 닫혔어요.'));waiting.clear();}};
}

