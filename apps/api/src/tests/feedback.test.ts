import { afterEach, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AuthService } from '../auth/service';
import { createApp } from '../http/app';
import { FeedbackFileRepository } from '../repositories/feedback-files';
import { Store } from '../repositories/store';

const directories:string[]=[];
async function setup(){const directory=await mkdtemp(join(tmpdir(),'equinoxe-feedback-'));directories.push(directory);const store=new Store(directory),auth=new AuthService(store);await auth.bootstrap();const files=new FeedbackFileRepository(join(directory,'feedback-files')),app=createApp(store,auth,undefined,undefined,undefined,undefined,'equinoxe_session',files),login=await app(new Request('http://api/v1/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@equinoxe.local',password:'change-me-now'})}));return {store,app,cookie:login.headers.get('set-cookie')!.split(';')[0]}}
const context={pageId:'home',pageLabel:'Accueil',pagePath:'/',sectionId:null,viewport:{width:1280,height:720},capturedAt:'2026-12-09T10:00:00.000Z'};
function submission(cookie:string,requestKey:string,message='Un problème précis',pageContext:unknown=context){const form=new FormData();form.set('requestKey',requestKey);form.set('message',message);form.set('context',JSON.stringify(pageContext));form.append('attachments',new File(['preuve'],'preuve.txt',{type:'text/plain'}));return new Request('http://api/v1/feedbacks',{method:'POST',headers:{cookie},body:form})}
afterEach(async()=>{await Promise.all(directories.splice(0).map(directory=>rm(directory,{recursive:true,force:true})))});

describe('feedback Equinoxe',()=>{
  test('crée, déduplique et permet le suivi administrateur',async()=>{
    const {app,cookie}=await setup(),key=crypto.randomUUID(),created=await app(submission(cookie,key));expect(created.status).toBe(201);const record=(await created.json()).data;
    const retry=await app(submission(cookie,key));expect(retry.status).toBe(200);expect((await retry.json()).data.id).toBe(record.id);
    expect((await app(submission(cookie,key,'Contenu différent'))).status).toBe(409);
    const list=await app(new Request('http://api/v1/feedbacks',{headers:{cookie}}));expect(list.status).toBe(200);expect((await list.json()).data).toMatchObject({total:1,newCount:1});
    const download=await app(new Request(`http://api/v1/feedbacks/${record.id}/files/${record.files[0].id}`,{headers:{cookie}}));expect(download.status).toBe(200);expect(await download.text()).toBe('preuve');expect(download.headers.get('cache-control')).toContain('no-store');
    const updated=await app(new Request(`http://api/v1/feedbacks/${record.id}`,{method:'PATCH',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({status:'inProgress',revision:0})}));expect(updated.status).toBe(200);expect((await updated.json()).data).toMatchObject({status:'inProgress',revision:1});
    expect((await app(new Request(`http://api/v1/feedbacks/${record.id}`,{method:'PATCH',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({status:'resolved',revision:0})}))).status).toBe(409);
  });
  test('refuse un contexte incohérent et réserve la boîte aux administrateurs',async()=>{
    const {store,app,cookie}=await setup(),now=new Date().toISOString(),passwordHash=await Bun.password.hash('reader-password',{algorithm:'argon2id'}),viewer={id:crypto.randomUUID(),name:'Lecteur',email:'lecteur-feedback@test.local',role:'viewer' as const,status:'active' as const,analysisAccess:[],passwordHash,passwordSalt:'embedded-argon2id',createdAt:now,updatedAt:now,lastLoginAt:null};await store.users.write([...(await store.users.read()),viewer]);const login=await app(new Request('http://api/v1/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:viewer.email,password:'reader-password'})})),viewerCookie=login.headers.get('set-cookie')!.split(';')[0];
    expect((await app(submission(viewerCookie,crypto.randomUUID()))).status).toBe(201);
    expect((await app(new Request('http://api/v1/feedbacks',{headers:{cookie:viewerCookie}}))).status).toBe(403);
    expect((await app(submission(cookie,crypto.randomUUID(),'Test',{...context,pageId:'admin-users',pagePath:'/administration/utilisateurs'}))).status).toBe(201);
    expect((await app(submission(viewerCookie,crypto.randomUUID(),'Test',{...context,pageId:'admin-users',pagePath:'/administration/utilisateurs'}))).status).toBe(403);
  });
});
