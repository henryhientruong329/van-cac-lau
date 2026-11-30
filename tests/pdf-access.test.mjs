import {test} from 'node:test';import assert from 'node:assert/strict';
import {authorizeChapterPdf} from '../src/pdf-access.ts';
const book={id:'id',chapters:[{title:'Chương 1',text:'Nội dung'}]};
function client({user=true,published=true,archived=false,changed=false}={}){return {auth:{getUser:async()=>({data:{user:user?{id:'u'}:null}})},from:()=>({select:()=>({eq:()=>({single:async()=>({data:{published,archived,data:changed?{chapters:[]}:book}})})})})}}
test('registered active member can export current public chapter',async()=>assert.equal(await authorizeChapterPdf(client(),async()=>({locked:false}),book,0),book));
test('guests and locked members cannot export',async()=>{await assert.rejects(authorizeChapterPdf(client({user:false}),async()=>({locked:false}),book,0),/đăng nhập/);await assert.rejects(authorizeChapterPdf(client(),async()=>({locked:true}),book,0),/bị khóa/)});
test('hidden, archived, changed or missing chapter cannot be downloaded from stale reading state',async()=>{for(const options of [{published:false},{archived:true},{changed:true}])await assert.rejects(authorizeChapterPdf(client(options),async()=>({locked:false}),book,0));await assert.rejects(authorizeChapterPdf(client(),async()=>({locked:false}),book,2))});
