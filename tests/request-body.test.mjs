import test from 'node:test';
import assert from 'node:assert/strict';
import {readBoundedBody} from '../lib/request-body.ts';
import {BodyTooLargeError} from '../lib/public-error.ts';
test('request reader limits bytes even when Content-Length is absent',async()=>{
 let cancelled=false;const body=new ReadableStream({pull(controller){controller.enqueue(new Uint8Array(2048))},cancel(){cancelled=true}});
 const req=new Request('https://trusted.test',{method:'POST',body,duplex:'half'});
 await assert.rejects(()=>readBoundedBody(req,3000),BodyTooLargeError);assert.equal(cancelled,true);
});
test('request reader counts multibyte text correctly and preserves valid JSON',async()=>{
 const make=()=>new Request('https://trusted.test',{method:'POST',body:'{"text":"é"}'});
 assert.equal(await readBoundedBody(make(),100),'{"text":"é"}');await assert.rejects(()=>readBoundedBody(make(),12),BodyTooLargeError);
});
