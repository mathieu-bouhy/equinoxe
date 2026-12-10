import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export interface FeedbackStoredFile { id:string; bytes:Uint8Array }
export interface FeedbackFileStorage {
  stage(key:string,files:FeedbackStoredFile[]):Promise<void>;
  commit(key:string,feedbackId:string):Promise<void>;
  discard(key:string):Promise<void>;
  read(feedbackId:string,fileId:string):Promise<Uint8Array|null>;
  usage():Promise<number>;
}

const safe=(value:string)=>/^[a-f0-9-]{16,80}$/i.test(value);

export class FeedbackFileRepository implements FeedbackFileStorage {
  constructor(private readonly root:string){}
  private staging(key:string){if(!safe(key))throw new Error('Identifiant de dépôt invalide.');return join(this.root,'.staging',key)}
  private feedback(id:string){if(!safe(id))throw new Error('Identifiant de feedback invalide.');return join(this.root,id)}
  async stage(key:string,files:FeedbackStoredFile[]){
    const directory=this.staging(key);await rm(directory,{recursive:true,force:true});await mkdir(directory,{recursive:true,mode:0o700});
    await Promise.all(files.map(async file=>{if(!safe(file.id))throw new Error('Identifiant de fichier invalide.');await writeFile(join(directory,file.id),file.bytes,{mode:0o600})}));
  }
  async commit(key:string,feedbackId:string){
    const source=this.staging(key),target=this.feedback(feedbackId);await mkdir(this.root,{recursive:true,mode:0o700});
    try{await stat(target);await rm(source,{recursive:true,force:true});return}catch(error){if((error as {code?:string}).code!=='ENOENT')throw error}
    await rename(source,target);
  }
  async discard(key:string){await rm(this.staging(key),{recursive:true,force:true})}
  async read(feedbackId:string,fileId:string){try{return new Uint8Array(await readFile(join(this.feedback(feedbackId),safe(fileId)?fileId:'invalid')))}catch(error){if((error as {code?:string}).code==='ENOENT')return null;throw error}}
  async usage(){
    const {readdir}=await import('node:fs/promises');
    const walk=async(directory:string):Promise<number>=>{let total=0;try{for(const entry of await readdir(directory,{withFileTypes:true})){if(entry.name==='.staging')continue;const path=join(directory,entry.name);total+=entry.isDirectory()?await walk(path):(await stat(path)).size}}catch(error){if((error as {code?:string}).code!=='ENOENT')throw error}return total};
    return walk(this.root);
  }
}
