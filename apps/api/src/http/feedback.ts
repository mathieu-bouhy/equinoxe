import { z } from 'zod';
import { feedbackPageIds, type FeedbackContext, type FeedbackFileMeta, type FeedbackRecord, type FeedbackStatus, type User } from '@equinoxe/shared';
import type { Store } from '../repositories/store';
import type { FeedbackFileStorage } from '../repositories/feedback-files';

const MAX_SCREENSHOT=2*1024*1024,MAX_ATTACHMENTS=8,MAX_ATTACHMENTS_BYTES=24*1024*1024,DISK_CAPACITY=1024*1024*1024;
const json=(data:unknown,status=200)=>new Response(JSON.stringify({data}),{status,headers:{'content-type':'application/json','cache-control':'private, no-store'}});
const fail=(code:string,message:string,status:number)=>new Response(JSON.stringify({error:{code,message}}),{status,headers:{'content-type':'application/json','cache-control':'private, no-store'}});
const contextSchema=z.object({pageId:z.enum(feedbackPageIds),pageLabel:z.string().min(1).max(160),pagePath:z.string().min(1).max(500).refine(value=>value.startsWith('/')&&!/[?#]/.test(value)),sectionId:z.string().max(120).regex(/^[\p{L}\p{N}_. -]*$/u).nullable(),viewport:z.object({width:z.number().int().min(200).max(10000),height:z.number().int().min(200).max(10000)}),capturedAt:z.string().datetime()});
const statusSchema=z.enum(['new','inProgress','resolved']);
const hash=async(value:Uint8Array|string)=>{const bytes=typeof value==='string'?new TextEncoder().encode(value):value,buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer;return [...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(item=>item.toString(16).padStart(2,'0')).join('')};
const cleanName=(value:string)=>value.replace(/[\\/\0-\x1f\x7f]/g,'-').trim().slice(0,180)||'piece-jointe';
const adminOnly=(user:User)=>user.role==='admin'?null:fail('FORBIDDEN','Cette action nécessite un administrateur.',403);

export interface FeedbackHandlerOptions {
  request:Request;
  user:User;
  store:Store;
  files:FeedbackFileStorage;
  canAccessPage:(path:string,context:FeedbackContext)=>Promise<boolean>;
}

export async function feedbackResponse({request,user,store,files,canAccessPage}:FeedbackHandlerOptions):Promise<Response|null>{
  const url=new URL(request.url),path=url.pathname,method=request.method;
  if(path==='/v1/feedbacks'&&method==='POST'){
    let form:FormData;try{form=await request.formData()}catch{return fail('VALIDATION','Le formulaire de feedback est invalide.',422)}
    let rawContext:unknown;try{rawContext=JSON.parse(String(form.get('context')??'null'))}catch{return fail('VALIDATION','Le contexte du feedback est invalide.',422)}
    const message=String(form.get('message')??'').trim(),requestKey=String(form.get('requestKey')??''),parsedContext=contextSchema.safeParse(rawContext);
    if(message.length<1||message.length>5000||!z.string().uuid().safeParse(requestKey).success||!parsedContext.success)return fail('VALIDATION','Le message ou le contexte du feedback est invalide.',422);
    if(!await canAccessPage(parsedContext.data.pagePath,parsedContext.data))return fail('FORBIDDEN','Vous n’avez pas accès à la page concernée.',403);
    const screenshotValue=form.get('screenshot'),screenshot=screenshotValue instanceof File&&screenshotValue.size>0?screenshotValue:null;
    if(screenshot&&(!['image/jpeg','image/svg+xml'].includes(screenshot.type)||screenshot.size>MAX_SCREENSHOT))return fail('VALIDATION','La capture doit être une image de 2 Mio maximum.',422);
    const attachments=form.getAll('attachments').filter((item):item is File=>item instanceof File&&item.size>0);
    if(attachments.length>MAX_ATTACHMENTS||attachments.reduce((sum,item)=>sum+item.size,0)>MAX_ATTACHMENTS_BYTES)return fail('VALIDATION','Maximum 8 pièces jointes et 24 Mio au total.',422);
    const incoming=[...(screenshot?[{file:screenshot,kind:'screenshot' as const}]:[]),...attachments.map(file=>({file,kind:'attachment' as const}))];
    const prepared=await Promise.all(incoming.map(async({file,kind})=>{const bytes=new Uint8Array(await file.arrayBuffer());return {bytes,meta:{id:crypto.randomUUID(),name:kind==='screenshot'?(file.type==='image/svg+xml'?'capture-page.svg':'capture-page.jpg'):cleanName(file.name),mimeType:file.type||'application/octet-stream',size:file.size,kind,sha256:await hash(bytes)} satisfies FeedbackFileMeta}}));
    const contentHash=await hash(JSON.stringify({message,context:parsedContext.data,files:prepared.map(item=>({...item.meta,id:undefined}))}));
    const existing=(await store.feedbacks.read()).find(item=>item.authorId===user.id&&item.requestKey===requestKey),stageKey=await hash(`${user.id}:${requestKey}:${contentHash}`);
    if(existing){if(existing.contentHash!==contentHash)return fail('CONFLICT','Cette tentative d’envoi a déjà été utilisée avec un autre contenu.',409);await files.stage(stageKey,prepared.map((item,index)=>({id:existing.files[index]?.id??item.meta.id,bytes:item.bytes})));await files.commit(stageKey,existing.id);return json(existing)}
    const id=crypto.randomUUID(),now=new Date().toISOString(),historyId=crypto.randomUUID();
    await files.stage(stageKey,prepared.map(item=>({id:item.meta.id,bytes:item.bytes})));
    let metadataSaved=false;
    try{
      const created=await store.feedbacks.mutate(current=>{
        const concurrent=current.find(item=>item.authorId===user.id&&item.requestKey===requestKey);
        if(concurrent){if(concurrent.contentHash!==contentHash)throw new Error('IDEMPOTENCY_CONFLICT');return {values:current,result:concurrent}}
        const record:FeedbackRecord={id,requestKey,contentHash,authorId:user.id,authorName:user.name,authorEmail:user.email,message,context:parsedContext.data,status:'new',revision:0,files:prepared.map(item=>item.meta),history:[{id:historyId,status:'new',changedAt:now,changedByUserId:user.id,changedByName:user.name}],createdAt:now,updatedAt:now};
        return {values:[...current,record],result:record};
      });
      metadataSaved=true;
      await files.commit(stageKey,created.id);return json(created,201);
    }catch(error){if(!metadataSaved)await files.discard(stageKey);if((error as Error).message==='IDEMPOTENCY_CONFLICT')return fail('CONFLICT','Cette tentative d’envoi a déjà été utilisée avec un autre contenu.',409);throw error}
  }
  if(!path.startsWith('/v1/feedbacks'))return null;
  const denied=adminOnly(user);if(denied)return denied;
  if(path==='/v1/feedbacks/new-count'&&method==='GET')return json({count:(await store.feedbacks.read()).filter(item=>item.status==='new').length});
  if(path==='/v1/feedbacks'&&method==='GET'){
    const status=url.searchParams.get('status'),pageId=url.searchParams.get('pageId'),offset=Math.max(0,Number(url.searchParams.get('offset'))||0),all=(await store.feedbacks.read()).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
    const filtered=all.filter(item=>(!status||item.status===status)&&(!pageId||item.context.pageId===pageId));
    return json({items:filtered.slice(offset,offset+50),total:filtered.length,newCount:all.filter(item=>item.status==='new').length,storage:{usedBytes:await files.usage(),capacityBytes:DISK_CAPACITY}});
  }
  const fileMatch=path.match(/^\/v1\/feedbacks\/([a-f0-9-]+)\/files\/([a-f0-9-]+)$/i);
  if(fileMatch&&method==='GET'){
    const record=(await store.feedbacks.read()).find(item=>item.id===fileMatch[1]),meta=record?.files.find(item=>item.id===fileMatch[2]);if(!record||!meta)return fail('NOT_FOUND','Pièce jointe introuvable.',404);
    const bytes=await files.read(record.id,meta.id);if(!bytes)return fail('NOT_FOUND','Fichier indisponible sur le stockage privé.',404);
    return new Response(new Blob([bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer],{type:meta.mimeType}),{headers:{'content-type':meta.mimeType,'content-length':String(bytes.byteLength),'content-disposition':`attachment; filename*=UTF-8''${encodeURIComponent(meta.name)}`,'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
  }
  const itemMatch=path.match(/^\/v1\/feedbacks\/([a-f0-9-]+)$/i);
  if(itemMatch&&method==='GET'){const record=(await store.feedbacks.read()).find(item=>item.id===itemMatch[1]);return record?json(record):fail('NOT_FOUND','Feedback introuvable.',404)}
  if(itemMatch&&method==='PATCH'){
    let payload:unknown;try{payload=await request.json()}catch{return fail('VALIDATION','Mise à jour invalide.',422)}
    const parsed=z.object({status:statusSchema,revision:z.number().int().nonnegative()}).safeParse(payload);if(!parsed.success)return fail('VALIDATION','Statut ou version invalide.',422);
    type StatusResult={kind:'missing'}|{kind:'conflict'}|{kind:'ok';record:FeedbackRecord};
    const result=await store.feedbacks.mutate<StatusResult>(current=>{const existing=current.find(item=>item.id===itemMatch[1]);if(!existing)return {values:current,result:{kind:'missing'}};if(existing.revision!==parsed.data.revision)return {values:current,result:{kind:'conflict'}};if(existing.status===parsed.data.status)return {values:current,result:{kind:'ok',record:existing}};const now=new Date().toISOString(),record:FeedbackRecord={...existing,status:parsed.data.status as FeedbackStatus,revision:existing.revision+1,updatedAt:now,history:[...existing.history,{id:crypto.randomUUID(),status:parsed.data.status as FeedbackStatus,changedAt:now,changedByUserId:user.id,changedByName:user.name}]};return {values:current.map(item=>item.id===record.id?record:item),result:{kind:'ok',record}}});
    if(result.kind==='missing')return fail('NOT_FOUND','Feedback introuvable.',404);if(result.kind==='conflict')return fail('CONFLICT','Ce feedback a été modifié dans une autre session. Rechargez-le.',409);return json(result.record);
  }
  return fail('NOT_FOUND','Route de feedback introuvable.',404);
}
