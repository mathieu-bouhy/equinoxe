// @ts-nocheck
import { loadPartnerRankings } from '../services/partner-rankings';
import { join } from 'node:path';
import { feedbackResponse } from './feedback';
import { FeedbackFileRepository, type FeedbackFileStorage } from '../repositories/feedback-files';
import { loadBoardPresentation } from '../services/board-presentation';
import { loadGimiCapex } from '../services/gimi-capex';
import { loadLonneuxHistoricalCapex } from '../services/lonneux-capex';
import { loadGimiCashFlow } from '../services/gimi-cash-flow';
import { loadLonneuxHistoricalCashFlow } from '../services/lonneux-cash-flow';
import { treasuryResponse } from './treasury';
import { reportingDashboards } from '../services/dashboard-definitions';
import { applyLonneuxPayrollCutoff } from '../services/lonneux-payroll-cutoff';
import { userResponse, companyIdsFor } from './users';
import { canAccessEquinox, gimiBudgetAccountTotals2027 } from '@equinoxe/shared';
import { companyAvailable } from '../services/company-availability';
import { companyOdooResolver } from '../connectors/company-odoo';
import { SoConsumablesRepository, type SoConsumablesStorage } from '../repositories/so-consumables';
import { soConsumablesResponse } from './so-consumables';
import { loadAccountAllocationAmounts } from '../services/account-allocation-amounts';
import { CashHistoryRepository, type CashHistoryStorage } from '../repositories/cash-history';
import { cashHistoryResponse } from './cash-history';
import { analyticProfitLossResponse } from './analytic-profit-loss';
import { withCostAllocationKeys, salaryKeyId, vehicleKeyId, sortEmployees, isMonthlyCostKey } from '@equinoxe/shared';
import { createManualEmployee, employeeAssignmentsSchema, manualEmployeeSchema, saveEmployeeAssignments, EmployeeAssignmentError } from '../services/employee-assignments';
import { loadBalanceSheet } from '../services/balance-sheet';
import { buildMarginAnalysis } from '../services/margin-analysis';
import { buildGimiBudgetProjection, gimiBudgetBaselineFromProfitLoss, gimiBudgetHistorical2025FromProfitLoss } from '../services/gimi-budget-projection';
import { loadGimiBudgetAccounts } from '../services/gimi-budget-accounts';
import { accountSection, sortAccountAllocations } from '../services/analytic-allocation';
import { z } from 'zod'; import { config, production } from '../config'; import { GimiBudgetPlanConflictError, Store, gimiBudgetPlan, medipostBusinessPlanAssumptions } from '../repositories/store'; import { AuthService } from '../auth/service'; import { parseCookies, sign, verify } from '../auth/session'; import { OdooConnector, ConnectorError } from '../connectors/odoo'; import { extrapolateProfitLoss } from '../services/extrapolated-profit-loss'; import { applyHistoricalProfitLoss } from '../services/historical-profit-loss'; import { analysedFiles, toPublicUser, type Company, type HoursClient, type User } from '@equinoxe/shared';
const json=(data:unknown,status=200,headers:HeadersInit={})=>new Response(JSON.stringify({data}),{status,headers:{'content-type':'application/json',...headers}}); const fail=(code:string,message:string,status:number)=>new Response(JSON.stringify({error:{code,message}}),{status,headers:{'content-type':'application/json'}}); const cookie=(value:string,expired=false,name="equinoxe_session")=>`${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${expired?0:config.ttlHours*3600}${config.secureCookies?'; Secure':''}`;
const body=async(request:Request,schema:z.ZodTypeAny)=>{try{const parsed=schema.safeParse(await request.json()); return parsed.success?parsed:parsed;}catch{return {success:false,error:null} as const;}};
export function createApp(store=new Store(config.dataDir,config.databaseUrl),auth=new AuthService(store),odoo=new OdooConnector(),cashHistory:CashHistoryStorage=new CashHistoryRepository(config.databaseUrl),soConsumables:SoConsumablesStorage=new SoConsumablesRepository(config.databaseUrl),odooFor=companyOdooResolver(odoo),sessionCookieName="equinoxe_session",feedbackFiles:FeedbackFileStorage=new FeedbackFileRepository(join(config.dataDir,'feedback-files'))) { if(!/^[A-Za-z0-9_-]{1,64}$/.test(sessionCookieName))throw new Error("Nom de cookie invalide."); const ready=auth.bootstrap();
 const userFor=async(request:Request):Promise<User|null>=>{const token=parseCookies(request)[sessionCookieName]; const session=await verify(token,config.authSecret); return session?auth.activeUser(session.sub):null;};
 const companyFor=async(user:User,id:string)=>{const company=(await store.companies.read()).find(c=>c.id===id&&companyAvailable(c,config.localEurodrillEnabled,production)); if(!company)return null; if(user.role==='admin')return company; return (await companyIdsFor(store,user)).includes(id)?company:null;};
 return async (request:Request):Promise<Response>=>{ await ready; const origin=request.headers.get('origin'); const cors:Record<string,string>=origin===config.origin?{'access-control-allow-origin':origin,'access-control-allow-credentials':'true','vary':'Origin'}:{}; if(request.method==='OPTIONS')return new Response(null,{headers:{...cors,'access-control-allow-methods':'GET,POST,PATCH,PUT,OPTIONS','access-control-allow-headers':'content-type'}}); const secured=(response:Response)=>{for(const[k,v]of Object.entries(cors))response.headers.set(k,v); response.headers.set('x-content-type-options','nosniff'); response.headers.set('x-frame-options','DENY'); return response;}; try { const url=new URL(request.url), path=url.pathname, method=request.method;
 if(path==='/health'&&method==='GET')return new Response(JSON.stringify({ok:true}),{headers:{'content-type':'application/json','cache-control':'no-store'}});
 if(path==='/v1/auth/login'&&method==='POST'){const parsed=await body(request,z.object({email:z.string().email(),password:z.string().min(1)}));if(!parsed.success)return secured(fail('VALIDATION','Données de connexion invalides.',422));const user=await auth.login(parsed.data.email,parsed.data.password,request.headers.get('x-forwarded-for')??'local');if(!user)return secured(fail('UNAUTHORIZED','Identifiants incorrects.',401));const token=await sign({sub:user.id,role:user.role,exp:Date.now()+config.ttlHours*3600_000},config.authSecret);return secured(json(toPublicUser(user),200,{'set-cookie':cookie(token,false,sessionCookieName)}));}
 if(path==='/v1/auth/logout'&&method==='POST')return secured(json({ok:true},200,{'set-cookie':cookie('',true,sessionCookieName)}));
 const user=await userFor(request); if(!user)return secured(fail('UNAUTHORIZED','Session invalide ou expirée.',401)); if(path==='/v1/auth/me'&&method==='POST')return secured(json(toPublicUser(user))); if(path==='/v1/auth/me'&&method==='PATCH'){const parsed=await body(request,z.object({name:z.string().min(2).optional(),email:z.string().email().optional(),password:z.string().min(8).optional()}));if(!parsed.success||(!parsed.data.name&&!parsed.data.email&&!parsed.data.password))return secured(fail('VALIDATION','Informations de compte invalides.',422));const nextEmail=parsed.data.email?.toLowerCase(),passwordHash=parsed.data.password?await Bun.password.hash(parsed.data.password,{algorithm:'argon2id'}):undefined,updated=await store.users.mutate(users=>{if(nextEmail&&users.some(item=>item.id!==user.id&&item.email===nextEmail))return {values:users,result:null};const current=users.find(item=>item.id===user.id);if(!current)return {values:users,result:null};const changed={...current,name:parsed.data.name??current.name,email:nextEmail??current.email,passwordHash:passwordHash??current.passwordHash,passwordSalt:'embedded-argon2id',updatedAt:new Date().toISOString()};return {values:users.map(item=>item.id===current.id?changed:item),result:changed};});if(!updated)return secured(fail('CONFLICT','Cette adresse email existe déjà ou le compte n’existe plus.',409));return secured(json(toPublicUser(updated)));}
 if(path==='/v1/analysed-files'&&method==='GET')return secured(json(user.role==='admin'?analysedFiles:analysedFiles.filter(file=>user.analysisAccess.includes(file.slug))));
 const analysedFileMatch=path.match(/^\/v1\/analysed-files\/([^/]+)$/);
 if(analysedFileMatch&&method==='GET'){
   const file=analysedFiles.find(item=>item.slug===analysedFileMatch[1]);
   if(!file)return secured(fail('NOT_FOUND','Dossier analysé introuvable.',404));
   if(user.role!=='admin'&&!user.analysisAccess.includes(file.slug))return secured(fail('FORBIDDEN',`Accès au dossier ${file.name} refusé.`,403));
   return secured(json(file));
 }
 const admin=()=>user.role==='admin'?null:fail('FORBIDDEN','Cette action nécessite un administrateur.',403);
 const feedback=await feedbackResponse({request,user,store,files:feedbackFiles,canAccessPage:async(pagePath,context)=>{
   if((pagePath==='/'&&context.pageId==='home')||(pagePath==='/compte'&&context.pageId==='account'))return true;
   if(pagePath==='/suivi-des-heures'&&context.pageId==='time-tracking')return canAccessEquinox(user);
   const companyMatch=pagePath.match(/^\/(societes|budget)\/([^/]+)(?:\/.*)?$/);
   if(companyMatch&&context.pageId===(companyMatch[1]==='budget'?'budget':'company-reporting')){const company=(await store.companies.read()).find(item=>item.slug===companyMatch[2]);return Boolean(company&&await companyFor(user,company.id))}
   const dossierMatch=pagePath.match(/^\/dossiers-analyses\/([^/]+)(?:\/.*)?$/);if(dossierMatch&&context.pageId==='dossier')return user.role==='admin'||user.analysisAccess.includes(dossierMatch[1]);
   if(pagePath==='/administration/feedbacks'&&context.pageId==='admin-feedbacks')return user.role==='admin';
   if(pagePath==='/administration/utilisateurs'&&context.pageId==='admin-users')return user.role==='admin';
   if(pagePath==='/administration/integrations'&&context.pageId==='admin-integrations')return user.role==='admin';
   if(/^\/administration\/configuration\/[^/]+\//.test(pagePath)&&context.pageId==='admin-company-config')return user.role==='admin';
   return false;
 }});if(feedback)return secured(feedback);
 if(path==='/v1/analysed-files/medipost/business-plan-assumptions'){
   if(user.role!=='admin'&&!user.analysisAccess.includes('medipost'))return secured(fail('FORBIDDEN','Accès au dossier Medipost refusé.',403));
   if(method==='GET')return secured(json(await store.getMedipostBusinessPlanAssumptions()));
   if(method==='PUT'){const parsed=await body(request,medipostBusinessPlanAssumptions.omit({updatedAt:true,updatedByUserId:true}));if(!parsed.success)return secured(fail('VALIDATION','Hypothèses de business plan invalides.',422));return secured(json(await store.saveMedipostBusinessPlanAssumptions(parsed.data,user.id)));}
 }
 const budgetProjectionMatch=path.match(/^\/v1\/companies\/([^/]+)\/budget-plan\/projection$/);
 if(budgetProjectionMatch&&method==='GET'){
   const company=await companyFor(user,budgetProjectionMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
   if(company.slug!=='gimi')return secured(fail('NOT_AVAILABLE','Le budget est disponible pour Gimi uniquement.',409));
   const plan=await store.getGimiBudgetPlan(company.id);let baseline,accountTotals,historicalReport;
   const employees=(await store.employeeAnalyticAllocations.read()).filter(row=>row.companyId===company.id);
   const [sections,subsections]=await Promise.all([store.pnlSections.read(),store.pnlSubsections.read()]);
   try{
     historicalReport=await odooFor(company).getProfitLoss([2025],sections.filter(row=>row.companyId===company.id),subsections.filter(row=>row.companyId===company.id),false,'2025-12-31');
   }catch(error){if(!(error instanceof ConnectorError))throw error;}
   if(plan.useInterimBase){
     try{
       const closedMonth=Number(plan.baseDate.slice(5,7));
       const actual=await odooFor(company).getProfitLoss([2026],sections.filter(row=>row.companyId===company.id),subsections.filter(row=>row.companyId===company.id),false,plan.baseDate);
       baseline=gimiBudgetBaselineFromProfitLoss(extrapolateProfitLoss(actual,2026,closedMonth))??undefined;
     }catch(error){if(!(error instanceof ConnectorError))throw error;}
   }
   try{
     const setting=(await store.reportSettings.read()).find(row=>row.companyId===company.id);
     if(setting){
       const [salesPurchases,operating]=await Promise.all([
         loadGimiBudgetAccounts(odooFor(company),setting.lastClosedMonth,'salesPurchases'),
         loadGimiBudgetAccounts(odooFor(company),setting.lastClosedMonth,'operating'),
       ]);
       accountTotals=gimiBudgetAccountTotals2027(salesPurchases,operating,plan.accountPlanning);
     }
   }catch(error){if(!(error instanceof ConnectorError))throw error;}
   const historical2025=historicalReport?gimiBudgetHistorical2025FromProfitLoss(historicalReport,accountTotals?.history2025):null;
   return secured(json(buildGimiBudgetProjection(plan,{baseline,historical2025,accountTotals,employees,source:baseline?'interimAnnualized':'budget2026Reference'})));
 }
 const budgetAccountsMatch=path.match(/^\/v1\/companies\/([^/]+)\/budget-plan\/accounts$/);
 if(budgetAccountsMatch&&method==='GET'){
   const company=await companyFor(user,budgetAccountsMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
   if(company.slug!=='gimi')return secured(fail('NOT_AVAILABLE','Le budget est disponible pour Gimi uniquement.',409));
   const group=z.enum(['salesPurchases','operating']).safeParse(url.searchParams.get('group'));
   if(!group.success)return secured(fail('VALIDATION','Le groupe de comptes budgétaires est invalide.',422));
   const setting=(await store.reportSettings.read()).find(row=>row.companyId===company.id);
   if(!setting)return secured(fail('NOT_CONFIGURED','Le dernier mois clôturé de Gimi doit être configuré.',409));
   return secured(json(await loadGimiBudgetAccounts(odooFor(company),setting.lastClosedMonth,group.data)));
 }
 const budgetPlanMatch=path.match(/^\/v1\/companies\/([^/]+)\/budget-plan$/);
 if(budgetPlanMatch){
   const company=await companyFor(user,budgetPlanMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
   if(company.slug!=='gimi')return secured(fail('NOT_AVAILABLE','Le budget est disponible pour Gimi uniquement.',409));
   if(method==='GET')return secured(json(await store.getGimiBudgetPlan(company.id)));
   if(method==='PUT'){const denied=admin();if(denied)return secured(denied);const parsed=await body(request,gimiBudgetPlan.omit({companyId:true,updatedAt:true,updatedByUserId:true}));if(!parsed.success)return secured(fail('VALIDATION','Les hypothèses du budget sont invalides.',422));try{return secured(json(await store.saveGimiBudgetPlan(company.id,parsed.data,user.id)));}catch(error){if(error instanceof GimiBudgetPlanConflictError)return secured(fail('CONFLICT',error.message,409));throw error;}}
 }
 const analyticProfitMatch=path.match(/^\/v1\/companies\/([^/]+)\/profit-loss\/analytic(\/entries)?$/);
 if(analyticProfitMatch){const company=await companyFor(user,analyticProfitMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));return secured(await analyticProfitLossResponse(request,company,store,odooFor(company),Boolean(analyticProfitMatch[2])));}
 const soConsumablesMatch=path.match(/^\/v1\/companies\/([^/]+)\/so-consumables$/);
 if(soConsumablesMatch){const company=await companyFor(user,soConsumablesMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès refusé.',403));return secured(await soConsumablesResponse(request,company,user.role==='admin',store,soConsumables,odooFor(company)));}
 const treasuryMatch=path.match(/^\/v1\/companies\/([^/]+)\/treasury$/);
 if(treasuryMatch){
   const company=await companyFor(user,treasuryMatch[1]);
   if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
   const [settings,bfrSections,pnlSections]=await Promise.all([store.reportSettings.read(),store.bfrSections.read(),store.pnlSections.read()]);
   return secured(await treasuryResponse(request,company,odooFor(company),settings.find(s=>s.companyId===company.id),bfrSections.filter(s=>s.companyId===company.id),pnlSections.filter(s=>s.companyId===company.id)));
 }
 const cashHistoryMatch=path.match(/^\/v1\/companies\/([^/]+)\/cash-history(\/export)?$/);
 if(cashHistoryMatch){
   const company=await companyFor(user,cashHistoryMatch[1]);
   if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
   const setting=(await store.reportSettings.read()).find(row=>row.companyId===company.id);
   return secured(await cashHistoryResponse({request,company,isAdmin:user.role==='admin',setting,repository:cashHistory,connector:odooFor(company),exportCsv:Boolean(cashHistoryMatch[2])}));
 }
 if((path==='/v1/time-entries'||path.startsWith('/v1/time-entries/'))&&!canAccessEquinox(user))return secured(fail('FORBIDDEN','Accès aux applications Equinoxe refusé.',403));
 const usersResponse=await userResponse(request,store,user);if(usersResponse)return secured(usersResponse);
 const attendeeNames:Record<string,string>={'basile.pirlot@gimi.be':'Basile Pirlot','mathieu.bouhy@gmail.com':'Mathieu Bouhy'};
 const classifyHours=(sourceCalendar:string,title:string,attendees:Array<{name:string;email:string|null}>):HoursClient=>{if(/\brun\b|\bva\b/i.test(title))return null;const source=[sourceCalendar,title,...attendees.flatMap(item=>[item.name,item.email??''])].join(' ').toLocaleLowerCase('fr-BE');if(/eurodrill/.test(source))return 'Eurodrill';if(/\bgimi\b|\bjimmy\b|basile\s+pirlot|@gimi\.be/.test(source))return 'Gimi';return null};
 if(path==='/v1/time-entries'&&method==='GET')return secured(json((await store.timeEntries.read()).sort((a,b)=>a.start.localeCompare(b.start))));
 if(path==='/v1/time-entries/settings'){
   if(method==='GET')return secured(json(await store.getBillingSettings()));
   if(method==='PUT'){const denied=admin();if(denied)return secured(denied);const parsed=await body(request,z.object({hourlyRate:z.number().finite().nonnegative(),diverseHours:z.number().finite().nonnegative()}));if(!parsed.success)return secured(fail('VALIDATION','Paramètres de facturation invalides.',422));return secured(json(await store.saveBillingSettings(parsed.data,user.id)));}
 }
 const timeEntryMatch=path.match(/^\/v1\/time-entries\/([^/]+)$/);if(timeEntryMatch&&method==='PATCH'){const denied=admin();if(denied)return secured(denied);const parsed=await body(request,z.object({correctedHours:z.number().finite().min(0).nullable()}));if(!parsed.success)return secured(fail('VALIDATION','Les heures corrigées sont invalides.',422));const changed=await store.timeEntries.mutate(entries=>{const entry=entries.find(item=>item.id===timeEntryMatch[1]);if(!entry)return {values:entries,result:null};const updated={...entry,correctedHours:parsed.data.correctedHours};return {values:entries.map(item=>item.id===entry.id?updated:item),result:updated};});if(!changed)return secured(fail('NOT_FOUND','Rendez-vous introuvable.',404));return secured(json(changed));}
 if(path==='/v1/time-entries/import'&&method==='PUT'){const denied=admin();if(denied)return secured(denied);const dateTime=z.string().refine(value=>Number.isFinite(Date.parse(value)));const parsed=await body(request,z.object({entries:z.array(z.object({sourceCalendar:z.string().min(1).max(160),sourceEventId:z.string().min(1).max(512),title:z.string().min(1).max(500),start:dateTime,end:dateTime,attendees:z.array(z.object({name:z.string().min(1).max(200),email:z.string().email().nullable()})).max(200)})).max(10000)}));if(!parsed.success)return secured(fail('VALIDATION','Les rendez-vous importés sont invalides.',422));const now=new Date().toISOString(),result=await store.timeEntries.mutate(existing=>{const byKey=new Map(existing.map(entry=>[`${entry.sourceCalendar}:${entry.sourceEventId}`,entry])),seen=new Set<string>();let createdCount=0,updatedCount=0,preservedManualCorrections=0;for(const item of parsed.data.entries){const key=`${item.sourceCalendar}:${item.sourceEventId}`;if(seen.has(key))continue;seen.add(key);const current=byKey.get(key),attendees=item.attendees.map(attendee=>{const email=attendee.email?.toLowerCase()??null;return {name:email&&attendee.name===email?attendeeNames[email]??attendee.name:attendee.name,email}}),client=classifyHours(item.sourceCalendar,item.title,attendees);if(current){updatedCount++;if(current.correctedHours!==null)preservedManualCorrections++;byKey.set(key,{...current,...item,attendees,client,correctedHours:current.correctedHours,importedAt:now});}else{createdCount++;byKey.set(key,{id:crypto.randomUUID(),...item,attendees,client,correctedHours:null,importedAt:now});}}return {values:[...byKey.values()],result:{receivedCount:seen.size,createdCount,updatedCount,preservedManualCorrections,totalCount:byKey.size}};});return secured(json(result));}
 if(path==='/v1/companies'&&method==='GET'){const all=await store.companies.read(); const ids=await companyIdsFor(store,user);const allowed=user.role==='admin'?all:all.filter(c=>companyAvailable(c,config.localEurodrillEnabled,production)&&ids.includes(c.id));return secured(json(allowed));}
 const settingsMatch=path.match(/^\/v1\/companies\/([^/]+)\/report-settings$/);if(settingsMatch){const company=await companyFor(user,settingsMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));const all=await store.reportSettings.read(),current=all.find(setting=>setting.companyId===company.id);if(method==='GET')return secured(json(current));if(method==='PUT'){const denied=admin();if(denied)return secured(denied);const parsed=await body(request,z.object({lastClosedMonth:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)}));if(!parsed.success)return secured(fail('VALIDATION','Le dernier mois clôturé est invalide.',422));const setting={companyId:company.id,lastClosedMonth:parsed.data.lastClosedMonth,updatedAt:new Date().toISOString()};await store.reportSettings.write([...all.filter(item=>item.companyId!==company.id),setting]);return secured(json(setting));}}
 const analyticAllocationMatch=path.match(/^\/v1\/companies\/([^/]+)\/analytic-allocation-codes$/);if(analyticAllocationMatch){const company=await companyFor(user,analyticAllocationMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));if(company.slug!=='gimi')return secured(fail('NOT_AVAILABLE','La comptabilité analytique est disponible pour Jimmy uniquement.',409));const denied=admin();if(denied)return secured(denied);if(method==='GET')return secured(json(withCostAllocationKeys((await store.analyticAllocationCodes.read()).filter(row=>row.companyId===company.id).sort((a,b)=>a.order-b.order),company.id)));if(method==='PUT'){const parsed=await body(request,z.object({codes:z.array(z.object({id:z.string().optional(),label:z.string().trim().min(2).max(100),intrusion:z.number().finite().min(0).max(100),fireInstallation:z.number().finite().min(0).max(100),fireMaintenance:z.number().finite().min(0).max(100),led:z.number().finite().min(0).max(100)})).max(100)}));if(!parsed.success)return secured(fail('VALIDATION','Les clés de répartition sont invalides.',422));parsed.data.codes=parsed.data.codes.filter(code=>code.id!==salaryKeyId(company.id)&&code.id!==vehicleKeyId(company.id));if(parsed.data.codes.some(code=>Math.abs(code.intrusion+code.fireInstallation+code.fireMaintenance+code.led-100)>0.001))return secured(fail('VALIDATION','Chaque clé de répartition doit totaliser 100 %.',422));if(parsed.data.codes.some(code=>['salaire','voiture'].includes(code.label.toLocaleLowerCase('fr-BE'))))return secured(fail('CONFLICT','Les libellés des clés système sont réservés.',409));const labels=new Set<string>();if(parsed.data.codes.some(code=>{const label=code.label.toLocaleLowerCase('fr-BE');if(labels.has(label))return true;labels.add(label);return false;}))return secured(fail('CONFLICT','Deux clés de répartition ne peuvent pas avoir le même libellé.',409));const now=new Date().toISOString(),current=await store.analyticAllocationCodes.read(),codes=parsed.data.codes.map((code,order)=>({id:code.id??crypto.randomUUID(),companyId:company.id,...code,order,createdAt:current.find(row=>row.id===code.id)?.createdAt??now,updatedAt:now}));await store.analyticAllocationCodes.write([...current.filter(row=>row.companyId!==company.id),...codes]);const validIds=new Set(codes.map(code=>code.id));await store.employeeAnalyticAllocations.mutate(employees=>({values:employees.map(employee=>employee.companyId===company.id&&employee.analyticAllocationCodeId&&!validIds.has(employee.analyticAllocationCodeId)?{...employee,analyticAllocationCodeId:null,updatedAt:now}:employee),result:null}));return secured(json(withCostAllocationKeys(codes,company.id)));}}
 const employeeAllocationMatch=path.match(/^\/v1\/companies\/([^/]+)\/employee-analytic-allocations$/);if(employeeAllocationMatch){
   const company=await companyFor(user,employeeAllocationMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
   if(company.slug!=='gimi')return secured(fail('NOT_AVAILABLE','La répartition des employés est disponible pour Gimi uniquement.',409));
   const denied=admin();if(denied)return secured(denied);
   if(method==='GET')return secured(json(sortEmployees((await store.employeeAnalyticAllocations.read()).filter(row=>row.companyId===company.id))));
   if(method==='POST'){const parsed=await body(request,manualEmployeeSchema);if(!parsed.success)return secured(fail('VALIDATION','Les informations du nouvel employé sont invalides.',422));
     try{return secured(json(await createManualEmployee(store,company.id,parsed.data),201));}catch(error){if(error instanceof EmployeeAssignmentError)return secured(fail(error.status===409?'CONFLICT':'VALIDATION',error.message,error.status));throw error;}
   }
   if(method==='PUT'){const parsed=await body(request,employeeAssignmentsSchema);if(!parsed.success)return secured(fail('VALIDATION','Date de fin ou affectation invalide.',422));
     try{return secured(json(await saveEmployeeAssignments(store,company.id,parsed.data)));}catch(error){if(error instanceof EmployeeAssignmentError)return secured(fail(error.status===409?'CONFLICT':'VALIDATION',error.message,error.status));throw error;}
   }
 }
 const partnerRankingMatch=path.match(/^\/v1\/companies\/([^/]+)\/partner-rankings$/);if(partnerRankingMatch&&method==='GET'){const company=await companyFor(user,partnerRankingMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));if(company.slug!=='gimi'||company.connectorType!=='odoo')return secured(fail('NOT_AVAILABLE','Classements disponibles pour GIMI uniquement.',409));const mode=url.searchParams.get('mode')??'ytd';if(!['ytd','ltm'].includes(mode))return secured(fail('VALIDATION','Période de classement invalide.',422));const [settings,allSections]=await Promise.all([store.reportSettings.read(),store.pnlSections.read()]),setting=settings.find(s=>s.companyId===company.id);if(!setting)return secured(fail('NOT_AVAILABLE','Dernier mois clôturé absent.',409));return secured(json(await loadPartnerRankings(odooFor(company),allSections.filter(s=>s.companyId===company.id),setting.lastClosedMonth,mode)));}
 const marginMatch=path.match(/^\/v1\/companies\/([^/]+)\/margin-analysis$/);
 if(marginMatch&&method==='GET'){
   const company=await companyFor(user,marginMatch[1]);
   if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
   if(company.slug!=='gimi'||company.connectorType!=='odoo')return secured(fail('NOT_AVAILABLE','L’analyse de marge est disponible pour Gimi uniquement.',409));
   const [allSections,allAssignments,allKeys,allEmployees,settings]=await Promise.all([store.pnlSections.read(),store.accountAnalyticAllocations.read(),store.analyticAllocationCodes.read(),store.employeeAnalyticAllocations.read(),store.reportSettings.read()]);
   const setting=settings.find(row=>row.companyId===company.id);
   if(!setting)return secured(fail('NOT_FOUND','Paramètre de clôture introuvable.',404));
   const sections=allSections.filter(row=>row.companyId===company.id);
   if(!accountSection('700000',sections)||!accountSection('600000',sections))return secured(fail('VALIDATION','Configurez les rubriques chiffre d’affaires et marchandises du compte de résultat.',422));
   const [year,month]=setting.lastClosedMonth.split('-').map(Number),asOf=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
   const report=await odooFor(company).getProfitLoss([year-2,year-1,year],sections,[],false,asOf);
   const keys=withCostAllocationKeys(allKeys,company.id),assignments=allAssignments.filter(row=>row.companyId===company.id),monthlyKeyIds=new Set(keys.filter(isMonthlyCostKey).map(key=>key.id));
   const relevantSections=new Set([accountSection('700000',sections)?.id,accountSection('600000',sections)?.id]);
   const monthlyAccountIds=report.lines.filter(line=>relevantSections.has(line.key)).flatMap(line=>line.accounts??[]).filter(account=>assignments.some(row=>(row.odooAccountId===account.id||row.accountCode===account.code)&&monthlyKeyIds.has(row.analyticAllocationCodeId??''))).map(account=>account.id);
   const monthlyAccounts=monthlyAccountIds.length?await odooFor(company).getProfitLossAccountMonths([...new Set(monthlyAccountIds)],report.years,asOf):[];
   return secured(json(buildMarginAnalysis(report,sections,assignments,keys,allEmployees.filter(row=>row.companyId===company.id),setting.lastClosedMonth,monthlyAccounts)));
 }
 const accountAmountsMatch=path.match(/^\/v1\/companies\/([^/]+)\/account-analytic-amounts$/);
 if(accountAmountsMatch&&method==='GET'){
   const company=await companyFor(user,accountAmountsMatch[1]);
   if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
   const denied=admin();if(denied)return secured(denied);
   if(company.slug!=='gimi'||company.connectorType!=='odoo')return secured(fail('NOT_AVAILABLE','Cette configuration est réservée à Gimi.',409));
   const setting=(await store.reportSettings.read()).find(row=>row.companyId===company.id);
   if(!setting)return secured(fail('VALIDATION','Configurez le dernier mois clôturé.',422));
   return secured(json(await loadAccountAllocationAmounts(odooFor(company),setting.lastClosedMonth)));
 }
 const accountAllocationMatch=path.match(/^\/v1\/companies\/([^/]+)\/account-analytic-allocations$/);
 if(accountAllocationMatch){
   const company=await companyFor(user,accountAllocationMatch[1]);
   if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
   if(company.slug!=='gimi')return secured(fail('NOT_AVAILABLE','La répartition des comptes est disponible pour Jimmy uniquement.',409));
   const denied=admin();if(denied)return secured(denied);
   if(method==='GET'){
     const [odooAccounts,sections,keys]=await Promise.all([odooFor(company).getProfitLossAccounts(),store.pnlSections.read(),store.analyticAllocationCodes.read()]);
     const accountSections=sections.filter(section=>section.companyId===company.id&&section.kind==='accounts');
     const validKeyIds=new Set(withCostAllocationKeys(keys,company.id).map(key=>key.id)),now=new Date().toISOString();
     const saved=await store.accountAnalyticAllocations.mutate(current=>{
       const companyRows=current.filter(row=>row.companyId===company.id),byOdooId=new Map(companyRows.map(row=>[row.odooAccountId,row])),byCode=new Map(companyRows.map(row=>[row.accountCode,row]));
       const rows=odooAccounts.map(account=>{
         const existing=byOdooId.get(account.id)??byCode.get(account.code);
         const section=accountSection(account.code,accountSections);
         return {id:existing?.id??crypto.randomUUID(),companyId:company.id,odooAccountId:account.id,accountCode:account.code,accountLabel:account.label,profitLossSectionId:section?.id??null,profitLossSectionLabel:section?.label??null,analyticAllocationCodeId:existing?.analyticAllocationCodeId&&validKeyIds.has(existing.analyticAllocationCodeId)?existing.analyticAllocationCodeId:null,createdAt:existing?.createdAt??now,updatedAt:existing&&existing.odooAccountId===account.id&&existing.accountLabel===account.label&&existing.profitLossSectionId===(section?.id??null)?existing.updatedAt:now};
       }).sort((a,b)=>a.accountCode.localeCompare(b.accountCode,'fr-BE',{numeric:true}));
       return {values:[...current.filter(row=>row.companyId!==company.id),...rows],result:sortAccountAllocations(rows,accountSections)};
     });
     return secured(json(saved));
   }
   if(method==='PUT'){
     const parsed=await body(request,z.object({assignments:z.array(z.object({accountId:z.string(),analyticAllocationCodeId:z.string().nullable()})).max(5000)}));
     if(!parsed.success)return secured(fail('VALIDATION','Répartition des comptes invalide.',422));
     const companyRows=(await store.accountAnalyticAllocations.read()).filter(row=>row.companyId===company.id),accountIds=new Set(companyRows.map(row=>row.id)),keyIds=new Set(withCostAllocationKeys(await store.analyticAllocationCodes.read(),company.id).map(row=>row.id)),seen=new Set<string>();
     if(parsed.data.assignments.some(item=>seen.has(item.accountId)||(seen.add(item.accountId),false)||!accountIds.has(item.accountId)||(item.analyticAllocationCodeId!==null&&!keyIds.has(item.analyticAllocationCodeId))))return secured(fail('VALIDATION','Un compte ou une clé de répartition est inconnu.',422));
     const assignmentByAccount=new Map(parsed.data.assignments.map(item=>[item.accountId,item.analyticAllocationCodeId])),now=new Date().toISOString();
     const sections=(await store.pnlSections.read()).filter(section=>section.companyId===company.id);
     const saved=await store.accountAnalyticAllocations.mutate(rows=>{
       const values=rows.map(row=>row.companyId===company.id&&assignmentByAccount.has(row.id)?{...row,analyticAllocationCodeId:assignmentByAccount.get(row.id)??null,updatedAt:now}:row);
       return {values,result:sortAccountAllocations(values.filter(row=>row.companyId===company.id),sections)};
     });
     return secured(json(saved));
   }
 }
 const sectionsMatch=path.match(/^\/v1\/companies\/([^/]+)\/profit-loss-sections$/);if(sectionsMatch){const company=await companyFor(user,sectionsMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));const denied=admin();if(denied)return secured(denied);if(method==='GET')return secured(json((await store.pnlSections.read()).filter(s=>s.companyId===company.id).sort((a,b)=>a.order-b.order)));if(method==='PUT'){const parsed=await body(request,z.object({sections:z.array(z.object({id:z.string().optional(),label:z.string().min(2).max(80),kind:z.enum(['accounts','calculation']),prefixes:z.array(z.string().regex(/^\d{1,6}$/)).max(30),formula:z.array(z.object({sectionId:z.string(),operator:z.enum(['add','subtract'])})).max(20)})).min(1).max(40)}));if(!parsed.success)return secured(fail('VALIDATION','Configuration des rubriques invalide.',422));const ids=new Set(parsed.data.sections.map(section=>section.id).filter(Boolean) as string[]),seen=new Set<string>();if(parsed.data.sections.some(section=>section.kind==='accounts'&&section.prefixes.some(prefix=>seen.has(prefix)?true:(seen.add(prefix),false))))return secured(fail('CONFLICT','Un préfixe ne peut appartenir qu’à une seule rubrique.',409));if(parsed.data.sections.some(section=>section.kind==='calculation'&&(!section.formula.length||section.formula.some(term=>!ids.has(term.sectionId)))))return secured(fail('VALIDATION','Chaque calcul doit référencer au moins une rubrique enregistrée.',422));const now=new Date().toISOString(),current=await store.pnlSections.read(),sections=parsed.data.sections.map((section,order)=>({id:section.id??crypto.randomUUID(),companyId:company.id,label:section.label,kind:section.kind,prefixes:section.kind==='accounts'?section.prefixes:[],formula:section.kind==='calculation'?section.formula:[],order,createdAt:current.find(x=>x.id===section.id)?.createdAt??now,updatedAt:now}));const sectionIds=new Set(sections.map(section=>section.id));if(sections.some(section=>section.kind==='calculation'&&section.formula.some(term=>!sectionIds.has(term.sectionId)||term.sectionId===section.id)))return secured(fail('VALIDATION','Une formule ne peut pas se référencer elle-même.',422));await store.pnlSections.write([...current.filter(s=>s.companyId!==company.id),...sections]);return secured(json(sections));}} const historicalImportMatch=path.match(/^\/v1\/companies\/([^/]+)\/historical-profit-loss$/);if(historicalImportMatch&&method==='PUT'){const company=await companyFor(user,historicalImportMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));const denied=admin();if(denied)return secured(denied);if(company.slug!=='lonneux')return secured(fail('NOT_AVAILABLE','L’import historique est disponible pour Lonneux uniquement.',409));const parsed=await body(request,z.object({sourceFile:z.string().trim().min(1).max(255),balances:z.array(z.object({accountCode:z.string().regex(/^\d{1,12}$/),label:z.string().trim().min(1).max(200),year:z.number().int().min(2000).max(2100),amount:z.number().finite()})).min(1).max(5000)}));if(!parsed.success)return secured(fail('VALIDATION','Fichier historique invalide.',422));const identities=new Set<string>();for(const item of parsed.data.balances){const identity=`${item.year}:${item.accountCode}`;if(identities.has(identity))return secured(fail('CONFLICT',`Le compte ${item.accountCode} est présent plusieurs fois pour ${item.year}.`,409));identities.add(identity);}const now=new Date().toISOString(),years=new Set(parsed.data.balances.map(item=>item.year)),current=await store.historicalBalances.read(),imported=parsed.data.balances.map(item=>({...item,companyId:company.id,importedAt:now,sourceFile:parsed.data.sourceFile}));await store.historicalBalances.write([...current.filter(item=>!(item.companyId===company.id&&years.has(item.year))),...imported]);return secured(json({companyId:company.id,sourceFile:parsed.data.sourceFile,years:[...years].sort((a,b)=>a-b),importedCount:imported.length}));}

 const subsectionsMatch=path.match(/^\/v1\/companies\/([^/]+)\/profit-loss-subsections$/);if(subsectionsMatch){const company=await companyFor(user,subsectionsMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));const denied=admin();if(denied)return secured(denied);if(method==='GET')return secured(json((await store.pnlSubsections.read()).filter(s=>s.companyId===company.id).sort((a,b)=>a.order-b.order)));if(method==='PUT'){const parsed=await body(request,z.object({subsections:z.array(z.object({id:z.string().optional(),parentSectionId:z.string(),label:z.string().min(2).max(100),prefixes:z.array(z.string().regex(/^\d{1,12}$/)).max(60)})).max(200)}));if(!parsed.success)return secured(fail('VALIDATION','Configuration analytique invalide.',422));const validParents=new Set((await store.pnlSections.read()).filter(s=>s.companyId===company.id).map(s=>s.id));if(parsed.data.subsections.some(s=>!validParents.has(s.parentSectionId)))return secured(fail('VALIDATION','Rubrique parente invalide.',422));const now=new Date().toISOString(),current=await store.pnlSubsections.read(),subsections=parsed.data.subsections.map((section,order)=>({id:section.id??crypto.randomUUID(),companyId:company.id,parentSectionId:section.parentSectionId,label:section.label,prefixes:section.prefixes,order,createdAt:current.find(x=>x.id===section.id)?.createdAt??now,updatedAt:now}));await store.pnlSubsections.write([...current.filter(s=>s.companyId!==company.id),...subsections]);return secured(json(subsections));}}
 const bfrSectionsMatch=path.match(/^\/v1\/companies\/([^/]+)\/bfr-sections$/);if(bfrSectionsMatch){const company=await companyFor(user,bfrSectionsMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));if(method==='GET')return secured(json((await store.bfrSections.read()).filter(s=>s.companyId===company.id).sort((a,b)=>a.order-b.order)));const denied=admin();if(denied)return secured(denied);if(method==='PUT'){const parsed=await body(request,z.object({sections:z.array(z.object({id:z.string().optional(),label:z.string().min(2).max(100),sign:z.enum(['add','subtract']),prefixes:z.array(z.string().regex(/^\d{1,12}$/)).min(1).max(30)})).min(1).max(30)}));if(!parsed.success)return secured(fail('VALIDATION','Configuration BFR invalide.',422));const prefixes=parsed.data.sections.flatMap(section=>section.prefixes);if(new Set(prefixes).size!==prefixes.length)return secured(fail('CONFLICT','Un préfixe ne peut appartenir qu’à une seule rubrique BFR.',409));const now=new Date().toISOString(),current=await store.bfrSections.read(),sections=parsed.data.sections.map((section,order)=>({id:section.id??crypto.randomUUID(),companyId:company.id,label:section.label,sign:section.sign,prefixes:section.prefixes,order,createdAt:current.find(item=>item.id===section.id)?.createdAt??now,updatedAt:now}));await store.bfrSections.mutate(latest=>({values:[...latest.filter(item=>item.companyId!==company.id),...sections],result:null}));return secured(json(sections));}}
 const bfrMatch=path.match(/^\/v1\/companies\/([^/]+)\/bfr$/);if(bfrMatch&&method==='GET'){const company=await companyFor(user,bfrMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));if(company.connectorType!=='odoo')return secured(fail('NOT_AVAILABLE','Aucun connecteur comptable disponible.',409));const years=(url.searchParams.get('years')??'2023,2024,2025,2026').split(',').map(Number);if(years.length!==4||years.some(year=>!Number.isInteger(year)||year<2000||year>2100))return secured(fail('VALIDATION','Années BFR invalides.',422));const [sections,settings]=await Promise.all([store.bfrSections.read(),store.reportSettings.read()]),setting=settings.find(item=>item.companyId===company.id),asOf=setting?new Date(Date.UTC(Number(setting.lastClosedMonth.slice(0,4)),Number(setting.lastClosedMonth.slice(5,7)),0)).toISOString().slice(0,10):undefined;return secured(json(await odooFor(company).getBfr(years,sections.filter(item=>item.companyId===company.id),asOf)));}
 const monthlyMatch=path.match(/^\/v1\/companies\/([^/]+)\/profit-loss\/months$/);
 if(monthlyMatch&&method==='GET'){
  const company=await companyFor(user,monthlyMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
  if(company.connectorType!=='odoo')return secured(fail('NOT_AVAILABLE','Aucun connecteur comptable disponible.',409));
  const year=Number(url.searchParams.get('year')),ytdValue=url.searchParams.get('ytd'),ytd=ytdValue==='true';
  if(!Number.isInteger(year)||year<2000||year>2100||url.searchParams.getAll('ytd').length>1||ytdValue!==null&&!['true','false'].includes(ytdValue))return secured(fail('VALIDATION','Année ou mode YTD invalide.',422));
  if(ytd&&company.slug!=='gimi')return secured(fail('NOT_AVAILABLE','Le détail YTD est réservé à Gimi.',409));
  const bounded=['eurodrill','lonneux'].includes(company.slug)||ytd,sections=(await store.pnlSections.read()).filter(s=>s.companyId===company.id),closed=bounded?(await store.reportSettings.read()).find(row=>row.companyId===company.id)?.lastClosedMonth:undefined;
  if(bounded&&!closed)return secured(fail('NOT_FOUND','Paramètre de clôture introuvable.',404));
  const asOf=closed?new Date(Date.UTC(ytd?year:Number(closed.slice(0,4)),Number(closed.slice(5,7)),0)).toISOString().slice(0,10):undefined;
  return secured(json(await odooFor(company).getProfitLossMonths(year,sections,company.slug==='lonneux',asOf)));
 }
 const balanceMatch=path.match(/^\/v1\/companies\/([^/]+)\/balance-sheet$/);if(balanceMatch&&method==='GET'){const company=await companyFor(user,balanceMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));if(company.connectorType!=='odoo')return secured(fail('NOT_AVAILABLE','Aucun connecteur comptable disponible.',409));const years=(url.searchParams.get('years')??'2024,2025,2026').split(',').map(Number);if(years.length!==3||new Set(years).size!==3||years.some(year=>!Number.isInteger(year)||year<2000||year>2100))return secured(fail('VALIDATION','Années demandées invalides.',422));const setting=(await store.reportSettings.read()).find(item=>item.companyId===company.id),asOf=setting?new Date(Date.UTC(Number(setting.lastClosedMonth.slice(0,4)),Number(setting.lastClosedMonth.slice(5,7)),0)).toISOString().slice(0,10):undefined;return secured(json(await loadBalanceSheet({companyId:company.id,companySlug:company.slug,years,asOf,readHistory:()=>store.historicalBalances.read(),readOdoo:(requested,cutoff)=>odooFor(company).getBalance(requested,cutoff)})));}
 const fixedAssetsMatch=path.match(/^\/v1\/companies\/([^/]+)\/fixed-assets$/);if(fixedAssetsMatch&&method==='GET'){const company=await companyFor(user,fixedAssetsMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));if(company.slug==='lonneux')return secured(json(await loadLonneuxHistoricalCapex(()=>store.historicalBalances.read(),company.id)));if(company.slug!=='gimi'||company.connectorType!=='odoo')return secured(fail('NOT_AVAILABLE','Le rapport CAPEX est disponible pour Gimi et Lonneux uniquement.',409));const settings=(await store.reportSettings.read()).find(item=>item.companyId===company.id);if(!settings)return secured(fail('NOT_AVAILABLE','Dernier mois clôturé non renseigné.',409));const through=new Date(Date.UTC(Number(settings.lastClosedMonth.slice(0,4)),Number(settings.lastClosedMonth.slice(5,7)),0)).toISOString().slice(0,10);return secured(json(await loadGimiCapex(odooFor(company),through)));}
const cashFlowMatch=path.match(/^\/v1\/companies\/([^/]+)\/cash-flow$/);if(cashFlowMatch&&method==='GET'){
  const company=await companyFor(user,cashFlowMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));if(company.connectorType!=='odoo')return secured(fail('NOT_AVAILABLE','Aucun connecteur comptable disponible.',409));
  const years=(url.searchParams.get('years')??'2024,2025,2026').split(',').map(Number);if(years.length!==3||years.some(year=>!Number.isInteger(year)||year<2000||year>2100))return secured(fail('VALIDATION','Années demandées invalides.',422));
  const [sections,bfrSections,settings]=await Promise.all([store.pnlSections.read(),store.bfrSections.read(),store.reportSettings.read()]),ownSections=sections.filter(item=>item.companyId===company.id),ownBfr=bfrSections.filter(item=>item.companyId===company.id);
  if(company.slug==='lonneux')return secured(json(await loadLonneuxHistoricalCashFlow(()=>store.historicalBalances.read(),company.id,ownSections,ownBfr)));
  const setting=settings.find(item=>item.companyId===company.id),asOf=setting?new Date(Date.UTC(Number(setting.lastClosedMonth.slice(0,4)),Number(setting.lastClosedMonth.slice(5,7)),0)).toISOString().slice(0,10):undefined,connector=odooFor(company);
  return secured(json(company.slug==='gimi'?await loadGimiCashFlow(connector,years,ownSections,asOf??`${Math.max(...years)}-12-31`,ownBfr):await connector.getCashFlow(years,ownSections,asOf,ownBfr)));
 }

 const boardMatch=path.match(/^\/v1\/companies\/([^/]+)\/board-presentation$/);
 if(boardMatch&&method==='GET'){
  const company=await companyFor(user,boardMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
  if(company.slug!=='gimi'||company.connectorType!=='odoo')return secured(fail('NOT_AVAILABLE','Présentation Board disponible pour GIMI uniquement.',409));
  return secured(json(await loadBoardPresentation(odooFor(company),store,company.id)));
 }
 const entryMatch=path.match(/^\/v1\/companies\/([^/]+)\/profit-loss\/accounts\/([^/]+)\/entries$/);
 if(entryMatch&&method==='GET'){
  const company=await companyFor(user,entryMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
  if(company.connectorType!=='odoo')return secured(fail('NOT_AVAILABLE','Aucun connecteur comptable disponible.',409));
  const year=Number(url.searchParams.get('year')),ytdValue=url.searchParams.get('ytd'),ytd=ytdValue==='true';
  if(!Number.isInteger(year)||year<2000||year>2100||url.searchParams.getAll('ytd').length>1||ytdValue!==null&&!['true','false'].includes(ytdValue))return secured(fail('VALIDATION','Année ou mode YTD invalide.',422));
  if(ytd&&company.slug!=='gimi')return secured(fail('NOT_AVAILABLE','Le détail YTD est réservé à Gimi.',409));
  if(company.slug==='eurodrill'){const setting=(await store.reportSettings.read()).find(row=>row.companyId===company.id);if(!setting)return secured(fail('NOT_FOUND','Paramètre de clôture introuvable.',404));const end=year===Number(setting.lastClosedMonth.slice(0,4))?new Date(Date.UTC(year,Number(setting.lastClosedMonth.slice(5,7)),0)).toISOString().slice(0,10):`${year}-12-31`;return secured(json(await odooFor(company).getAnalyticAccountEntries(entryMatch[2],`${year}-01-01`,end)));}
  if(ytd){const setting=(await store.reportSettings.read()).find(row=>row.companyId===company.id);if(!setting)return secured(fail('NOT_FOUND','Paramètre de clôture introuvable.',404));const end=new Date(Date.UTC(year,Number(setting.lastClosedMonth.slice(5,7)),0)).toISOString().slice(0,10);return secured(json(await odooFor(company).getAccountEntries(entryMatch[2],year,false,end)));}
  return secured(json(await odooFor(company).getAccountEntries(entryMatch[2],year,company.slug==='lonneux')));
 }
 const ltmMatch=path.match(/^\/v1\/companies\/([^/]+)\/profit-loss\/ltm$/);if(ltmMatch&&method==='GET'){const company=await companyFor(user,ltmMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));if(company.connectorType!=='odoo'||!['gimi','eurodrill'].includes(company.slug))return secured(fail('NOT_AVAILABLE','Le compte de résultat LTM n’est pas disponible pour cette société.',409));const settings=(await store.reportSettings.read()).find(setting=>setting.companyId===company.id);if(!settings)return secured(fail('NOT_FOUND','Paramètre de clôture introuvable.',404));const [year,month]=settings.lastClosedMonth.split('-').map(Number),periods=[24,12,0].map(offset=>{const startDate=new Date(Date.UTC(year,month-1-offset-11,1)),endDate=new Date(Date.UTC(year,month-offset,0)),start=startDate.toISOString().slice(0,10),end=endDate.toISOString().slice(0,10),label=`${startDate.toLocaleDateString('fr-BE',{month:'long',year:'numeric'})} – ${endDate.toLocaleDateString('fr-BE',{month:'long',year:'numeric'})}`;return {key:`ltm-${offset}`,label,start,end}}),sections=(await store.pnlSections.read()).filter(section=>section.companyId===company.id);return secured(json(await odooFor(company).getProfitLossLtm(periods,sections)));}
 const extrapolatedMatch=path.match(/^\/v1\/companies\/([^/]+)\/profit-loss\/extrapolated$/);if(extrapolatedMatch&&method==='GET'){const company=await companyFor(user,extrapolatedMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));if(company.connectorType!=='odoo')return secured(fail('NOT_AVAILABLE','Aucun connecteur comptable disponible.',409));const [sections,subsections,historical,settings]=await Promise.all([store.pnlSections.read(),store.pnlSubsections.read(),store.historicalBalances.read(),store.reportSettings.read()]),setting=settings.find(item=>item.companyId===company.id);if(!setting)return secured(fail('NOT_FOUND','Paramètre de clôture introuvable.',404));const [year,month]=setting.lastClosedMonth.split('-').map(Number),asOf=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10),years=[year-2,year-1,year],configured=sections.filter(section=>section.companyId===company.id),report=await odooFor(company).getProfitLoss(years,configured,company.slug==='lonneux'?[]:subsections.filter(section=>section.companyId===company.id),company.slug==='lonneux',asOf),withHistory=company.slug==='lonneux'?applyHistoricalProfitLoss(report,historical.filter(row=>row.companyId===company.id),configured):report;if(company.slug==='lonneux'&&setting.lastClosedMonth==='2026-09'){withHistory.payrollCutoff=applyLonneuxPayrollCutoff(withHistory,configured,await odooFor(company).getLonneuxSeptemberPayrollCutoff());}return secured(json(extrapolateProfitLoss(withHistory,year,month)));}
 const profitMatch=path.match(/^\/v1\/companies\/([^/]+)\/profit-loss$/);
 if(profitMatch&&method==='GET'){
  const company=await companyFor(user,profitMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
  if(company.connectorType!=='odoo')return secured(fail('NOT_AVAILABLE','Aucun connecteur comptable disponible.',409));
  const years=(url.searchParams.get('years')??'2024,2025,2026').split(',').map(Number);if(years.length!==3||years.some(year=>!Number.isInteger(year)||year<2000||year>2100))return secured(fail('VALIDATION','Années demandées invalides.',422));
  const [sections,subsections,historical,settings]=await Promise.all([store.pnlSections.read(),store.pnlSubsections.read(),store.historicalBalances.read(),store.reportSettings.read()]);
  const configured=sections.filter(s=>s.companyId===company.id),month=settings.find(setting=>setting.companyId===company.id)?.lastClosedMonth;
  if(company.slug==='gimi'&&!month)return secured(fail('NOT_FOUND','Paramètre de clôture introuvable.',404));
  const asOf=month?new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).toISOString().slice(0,10):undefined,ytdMonth=company.slug==='gimi'&&month?Number(month.slice(5,7)):undefined;
  const report=await odooFor(company).getProfitLoss(years,configured,company.slug==='lonneux'?[]:subsections.filter(s=>s.companyId===company.id),company.slug==='lonneux',asOf,ytdMonth);
  return secured(json(company.slug==='lonneux'?applyHistoricalProfitLoss(report,historical.filter(row=>row.companyId===company.id),configured):report));
 }
 const dashboardListMatch=path.match(/^\/v1\/companies\/([^/]+)\/dashboards$/);
 if(dashboardListMatch&&method==='GET'){
  const company=await companyFor(user,dashboardListMatch[1]);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403));
  const dashboards=reportingDashboards(company,await store.dashboards.read());
  return secured(json(dashboards));
 }
 const companyMatch=path.match(/^\/v1\/companies\/([^/]+)(?:\/(dashboards)(?:\/([^/]+))?|\/integrations(?:\/(odoo)\/(status|test))?)?$/); if(companyMatch){const [,id,sub,slug,provider,operation]=companyMatch; const company=await companyFor(user,id);if(!company)return secured(fail('FORBIDDEN','Accès à cette société refusé.',403)); const connector=odooFor(company),integrationId=`odoo-${company.slug}`,integrationList=path.endsWith('/integrations'); if(integrationList&&method==='GET')return secured(json((await store.integrations.read()).filter(i=>i.companyId===id))); if(!sub&&!provider&&!integrationList&&method==='GET')return secured(json(company)); if(!sub&&!provider&&!integrationList&&method==='PATCH'){const denied=admin();if(denied)return secured(denied);const parsed=await body(request,z.object({name:z.string().min(2).optional(),slug:z.string().regex(/^[a-z0-9-]+$/).optional(),status:z.enum(['active','inactive']).optional(),connectorType:z.enum(['odoo','rest','none']).optional()}));if(!parsed.success)return secured(fail('VALIDATION','Société invalide.',422));const all=await store.companies.read();if(parsed.data.slug&&all.some(c=>c.id!==id&&c.slug===parsed.data.slug))return secured(fail('CONFLICT','Ce slug est déjà utilisé.',409));const changed={...company,...parsed.data,updatedAt:new Date().toISOString()};await store.companies.write(all.map(c=>c.id===id?changed:c));return secured(json(changed));} if(sub==='dashboards'&&method==='GET'){const dashboards=reportingDashboards(company,await store.dashboards.read());const result=slug?dashboards.find(d=>d.slug===slug):dashboards;if(!result)return secured(fail('NOT_FOUND','Tableau de bord introuvable.',404));return secured(json(result));} if(provider==='odoo'){if(operation==='status'&&method==='GET'){const item=(await store.integrations.read()).find(i=>i.companyId===id&&i.provider==='odoo')??{id:integrationId,companyId:id,...connector.getProviderInfo(),status:connector.configured()?'disconnected':'not_configured',lastTestAt:null,lastError:null,managedByEnvironment:true};return secured(json(item));}if(operation==='test'&&method==='POST'){const denied=admin();if(denied)return secured(denied);let record;try{await connector.testConnection();record={id:integrationId,companyId:id,...connector.getProviderInfo(),status:'connected' as const,lastTestAt:new Date().toISOString(),lastError:null,managedByEnvironment:true};}catch(error){const e=error instanceof ConnectorError?error:new ConnectorError('Échec de connexion.');record={id:integrationId,companyId:id,...connector.getProviderInfo(),status:e.kind==='not_configured'?'not_configured' as const:'disconnected' as const,lastTestAt:new Date().toISOString(),lastError:e.message,managedByEnvironment:true};}const current=await store.integrations.read();await store.integrations.write([...current.filter(i=>!(i.companyId===id&&i.provider==='odoo')),record]);return secured(json(record));}}}
 if(path==='/v1/companies'&&method==='POST'){const denied=admin();if(denied)return secured(denied);const parsed=await body(request,z.object({name:z.string().min(2),slug:z.string().regex(/^[a-z0-9-]+$/),connectorType:z.enum(['odoo','rest','none'])}));if(!parsed.success)return secured(fail('VALIDATION','Société invalide.',422));const all=await store.companies.read();if(all.some(c=>c.slug===parsed.data.slug))return secured(fail('CONFLICT','Ce slug est déjà utilisé.',409));const now=new Date().toISOString(),created:Company={id:crypto.randomUUID(),...parsed.data,status:'active',createdAt:now,updatedAt:now};await store.companies.write([...all,created]);return secured(json(created,201));}
 return secured(fail('NOT_FOUND','Route introuvable.',404)); }catch(error){console.error(JSON.stringify({level:'error',message:error instanceof Error?error.message:'Erreur interne'}));return secured(fail('INTERNAL','Une erreur interne est survenue.',500));} };
}
