import {worldRuntime} from './runtime.js';
import {buffersOf} from './engine.js';
const processMessage=worldRuntime();
let pending=Promise.resolve();
self.addEventListener('message',({data})=>{
  pending=pending.then(async()=>{
    try{
      const reply=await processMessage(data,(tick,total)=>self.postMessage({id:data.id,progress:[tick,total]}));
      self.postMessage({id:data.id,...reply},reply.frame?buffersOf(reply.frame):[]);
    }catch(error){self.postMessage({id:data.id,error:String(error.message||error)});}
  });
});

