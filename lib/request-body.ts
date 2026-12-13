import {BodyTooLargeError} from './public-error.ts';
/** Enforce the byte limit while reading, including bodies without Content-Length. */
export async function readBoundedBody(req:Request,limit:number){
 const tooLarge=()=>new BodyTooLargeError('The request is too large. Please use a smaller file or shorter text.');
 if(Number(req.headers.get('content-length')||0)>limit)throw tooLarge();
 if(!req.body)return '';
 const reader=req.body.getReader();const chunks:Uint8Array[]=[];let length=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>limit){await reader.cancel();throw tooLarge()}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 return new TextDecoder().decode(bytes);
}
