import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Image, Paperclip, Send, Trash2, X } from 'lucide-react';
import type { FeedbackContext } from '@equinoxe/shared';
import { api } from '../../services/api';
import { Button } from '../../components/ui';
import './feedback.css';

const MAX_FILES=8,MAX_BYTES=24*1024*1024;

export function FeedbackPanel({open,onClose,context,initialScreenshot,captureError}:{open:boolean;onClose:()=>void;context:FeedbackContext;initialScreenshot:Blob|null;captureError:string}){
  const [message,setMessage]=useState(''),[attachments,setAttachments]=useState<File[]>([]),[screenshot,setScreenshot]=useState<Blob|null>(null),[includeScreenshot,setIncludeScreenshot]=useState(true),[requestKey,setRequestKey]=useState(()=>crypto.randomUUID()),[error,setError]=useState(''),[success,setSuccess]=useState(false),[sending,setSending]=useState(false);
  const panelRef=useRef<HTMLElement>(null),closeRef=useRef<HTMLButtonElement>(null),previousFocus=useRef<HTMLElement|null>(null);
  const preview=useMemo(()=>screenshot?URL.createObjectURL(screenshot):'',[screenshot]);
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview]);
  useEffect(()=>{if(open&&initialScreenshot){setScreenshot(initialScreenshot);setIncludeScreenshot(true);setRequestKey(crypto.randomUUID())}},[open,initialScreenshot]);
  useEffect(()=>{
    if(!open)return;previousFocus.current=document.activeElement as HTMLElement;closeRef.current?.focus();const previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
    const key=(event:KeyboardEvent)=>{if(event.key==='Escape')onClose();if(event.key==='Tab'){const items=Array.from(panelRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled)')??[]).filter(item=>item.getClientRects().length);if(!items.length)return;const first=items[0],last=items[items.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}};document.addEventListener('keydown',key);return()=>{document.body.style.overflow=previousOverflow;document.removeEventListener('keydown',key);previousFocus.current?.focus()};
  },[open,onClose]);
  if(!open)return null;
  const changed=()=>{setRequestKey(crypto.randomUUID());setError('');setSuccess(false)};
  const addFiles=(files:File[])=>{const nonEmpty=files.filter(file=>file.size>0),next=[...attachments,...nonEmpty];if(next.length>MAX_FILES){setError('Maximum 8 pièces jointes.');return}if(next.reduce((sum,file)=>sum+file.size,0)>MAX_BYTES){setError('Les pièces jointes ne peuvent pas dépasser 24 Mio au total.');return}setAttachments(next);changed()};
  const submit=async()=>{if(!message.trim()){setError('Décrivez votre feedback avant l’envoi.');return}setSending(true);setError('');try{await api.sendFeedback({message:message.trim(),requestKey,context,screenshot:includeScreenshot?screenshot:null,attachments});setSuccess(true);setMessage('');setAttachments([]);setScreenshot(null);setRequestKey(crypto.randomUUID())}catch(cause){setError(cause instanceof Error?cause.message:'Envoi impossible. Votre brouillon est conservé.')}finally{setSending(false)}};
  return <div className="feedback-backdrop" data-feedback-ui onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}>
    <aside ref={panelRef} className="feedback-panel" role="dialog" aria-modal="true" aria-labelledby="feedback-title">
      <header><div><span className="eyebrow">Aide à l’amélioration</span><h2 id="feedback-title">Envoyer un feedback</h2><p>{context.pageLabel}</p></div><button ref={closeRef} className="icon-button" type="button" aria-label="Fermer" onClick={onClose}><X size={19}/></button></header>
      {success?<div className="feedback-success" role="status"><CheckCircle2 size={20}/><div><strong>Feedback envoyé</strong><span>Il est maintenant visible dans la boîte de suivi Equinoxe.</span></div></div>:null}
      <label className="feedback-message">Votre message <textarea autoFocus maxLength={5000} value={message} onChange={event=>{setMessage(event.target.value);changed()}} placeholder="Décrivez le problème ou l’amélioration souhaitée…"/><small>{message.length}/5000</small></label>
      <section className="feedback-capture"><div className="feedback-row"><div><Image size={17}/><span><strong>Capture de la page</strong><small>La page visible uniquement, sans mots de passe ni contenus privés signalés.</small></span></div><input type="checkbox" checked={includeScreenshot&&Boolean(screenshot)} disabled={!screenshot} aria-label="Joindre la capture" onChange={event=>{setIncludeScreenshot(event.target.checked);changed()}}/></div>{preview&&includeScreenshot?<img src={preview} alt="Aperçu de la capture"/>:<p>{captureError||'Aucune capture jointe. Vous pouvez envoyer le feedback sans capture.'}</p>}</section>
      <section className="feedback-files"><div className="feedback-row"><div><Paperclip size={17}/><span><strong>Pièces jointes</strong><small>8 fichiers maximum, 24 Mio au total.</small></span></div><label className="button secondary">Ajouter<input hidden type="file" multiple onChange={event=>{addFiles(Array.from(event.target.files??[]));event.currentTarget.value=''}}/></label></div>{attachments.length>0&&<ul>{attachments.map((file,index)=><li key={`${file.name}-${file.lastModified}-${index}`}><span>{file.name}<small>{(file.size/1024/1024).toLocaleString('fr-BE',{maximumFractionDigits:1})} Mio</small></span><button className="icon-button" type="button" aria-label={`Retirer ${file.name}`} onClick={()=>{setAttachments(items=>items.filter((_,itemIndex)=>itemIndex!==index));changed()}}><Trash2 size={16}/></button></li>)}</ul>}</section>
      {error&&<div className="form-error" role="alert">{error}</div>}
      <footer><Button variant="secondary" type="button" onClick={onClose}>Fermer</Button><Button type="button" disabled={sending||!message.trim()} onClick={submit}><Send size={16}/>{sending?'Envoi…':'Envoyer'}</Button></footer>
    </aside>
  </div>;
}
