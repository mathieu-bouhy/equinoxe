import {allocationFields,employeePresent,isPayrollEmployee,withCostAllocationKeys,type AccountMonthlyAmounts,type BoardPresentationReport,type BoardYear,type BoardValues,type BoardDepartment,type BoardPayrollMonth,type EmployeeAnalyticAllocation,type ProfitLossLine,type ProfitLossSection} from '@equinoxe/shared';
import {accountShareResolver,type AllocationContext} from './analytic-profit-loss';
import {accountSection,normalizeAllocationLabel} from './analytic-allocation';
import type {OdooConnector} from '../connectors/odoo';
import type {Store} from '../repositories/store';

// Passenger-car accounts reviewed against the current GIMI chart. Utility vans,
// class 60 fuel, taxes, financing and depreciation are outside this extension.
export const BOARD_CAR_CODES=new Set(['610022','610023','610024','610025','610026','610027','610028','610029','610030','610031','610032','610033','611210','612140','612180','612182','613125']);
const empty=():BoardValues=>({revenue:0,personnel:0,cars:0});
const divide=(n:number,d:number)=>d>.005?n/d:null;
export function boardYears(closed:string){
 if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(closed)||closed<'2024-01')throw Error('Mois clôturé invalide.');
 return Array.from({length:Number(closed.slice(0,4))-2024+1},(_,i)=>2024+i);
}
export function employeeCostKind(employee:EmployeeAnalyticAllocation,keys:AllocationContext['keys']){
 const role=normalizeAllocationLabel(employee.function??'');
 if(/administr|comptab|direction|directeur|directrice|ressources humaines|\brh\b|\bhr\b|support|office/.test(role))return 'indirect';
 const key=keys.find(k=>k.id===employee.analyticAllocationCodeId);
 return key&&allocationFields.some(f=>key[f.key]===100)&&allocationFields.reduce((s,f)=>s+key[f.key],0)===100?'direct':'indirect';
}
export function buildBoardPresentation(input:AllocationContext&{closed:string;sections:ProfitLossSection[];sourceLines:ProfitLossLine[];monthly:AccountMonthlyAmounts[];payroll:BoardPayrollMonth[]}):BoardPresentationReport{
 const years=boardYears(input.closed),current=years.at(-1)!,closedMonth=Number(input.closed.slice(5,7));
 const revenueKey=accountSection('700000',input.sections)?.id,personnelKey=accountSection('620200',input.sections)?.id;
 if(!revenueKey||!personnelKey||revenueKey===personnelKey)throw Error('Rubriques CA et personnel non configurées.');
 const accounts=[...new Map(input.sourceLines.flatMap(l=>l.accounts??[]).map(a=>[a.id,a])).values()];
 const category=(a:{code:string})=>{const owner=accountSection(a.code,input.sections)?.id;return owner===revenueKey?'revenue':owner===personnelKey?'personnel':BOARD_CAR_CODES.has(a.code)?'cars':null;};
 const relevant=accounts.filter(a=>category(a)),monthly=new Map(input.monthly.map(r=>[r.accountId,r.values]));
 const resolvers=allocationFields.map(f=>accountShareResolver(input,[f.key])),warnings=new Set<string>();
 const result:BoardYear[]=years.map(year=>{
  const end=year===current?closedMonth:12,factor=year===current?12/end:1,months=Array.from({length:end},(_,i)=>`${year}-${String(i+1).padStart(2,'0')}`);
  const total=empty(),departments:BoardDepartment[]=allocationFields.map(f=>({key:f.key,label:f.label,...empty(),revenueShare:null,personnelRate:null,loadedRate:null}));
  let direct=0,indirect=0,unclassified=0,missingCosts=0,missingDates=0;
  for(const a of relevant){const values=monthly.get(a.id);if(!values)throw Error(`Détail mensuel absent pour ${a.code}.`);const actual=months.reduce((s,m)=>s+(values[m]??0),0);if(Math.abs(actual-(a.values[String(year)]??0))>.011)throw Error(`Rapprochement annuel impossible pour ${a.code}.`);
   const metric=category(a)!;total[metric]+=actual*factor;
   for(const month of months)departments.forEach((d,i)=>d[metric]+=(values[month]??0)*resolvers[i].resolve(a.id,a.code,month).share*factor);
  }
  for(const month of months){
   let knownDirect=0,knownIndirect=0;const active=input.employees.filter(e=>isPayrollEmployee(e)&&employeePresent(e,month));
   missingCosts=Math.max(missingCosts,active.filter(e=>e.annualSalaryCost===null||!Number.isFinite(e.annualSalaryCost)||(e.annualSalaryCost??0)<0).length);
   missingDates=Math.max(missingDates,active.filter(e=>!e.entryDate).length);
   for(const e of active){if(e.annualSalaryCost===null||!Number.isFinite(e.annualSalaryCost)||e.annualSalaryCost<0)continue;const n=e.annualSalaryCost/12;if(employeeCostKind(e,input.keys)==='direct')knownDirect+=n;else knownIndirect+=n;}
   const cost=-relevant.filter(a=>category(a)==='personnel').reduce((s,a)=>s+(monthly.get(a.id)?.[month]??0),0)*factor,base=knownDirect+knownIndirect;
   if(base>0){direct+=cost*knownDirect/base;indirect+=cost*knownIndirect/base;}else unclassified+=cost;
  }
  // P&L charges are negative; the Board presents net costs as positive amounts.
  total.personnel=-total.personnel;total.cars=-total.cars;
  for(const d of departments){d.personnel=-d.personnel;d.cars=-d.cars;d.revenueShare=divide(d.revenue,total.revenue);d.personnelRate=divide(d.personnel,d.revenue);d.loadedRate=divide(d.personnel+d.cars,d.revenue);}
  const other={key:'other',label:'Non réparti',...empty(),revenueShare:null as number|null,personnelRate:null as number|null,loadedRate:null as number|null};
  for(const metric of ['revenue','personnel','cars'] as const)other[metric]=total[metric]-departments.reduce((s,d)=>s+d[metric],0);
  other.revenueShare=divide(other.revenue,total.revenue);departments.push(other);
  if(missingCosts)warnings.add(`${year} : ${missingCosts} coût(s) RH absent(s) ou invalide(s) au maximum sur un mois ; ventilation direct / indirect limitée aux coûts connus.`);
  if(missingDates)warnings.add(`${year} : ${missingDates} date(s) d’entrée RH absente(s) au maximum sur un mois.`);
  return {year,projected:year===current&&end<12,factor,through:new Date(Date.UTC(year,end,0)).toISOString().slice(0,10),total,departments,workforce:{direct,indirect,unclassified,directShare:divide(direct,total.personnel),indirectShare:divide(indirect,total.personnel),missingCosts,missingDates}};
 });
 for(const r of resolvers)for(const w of r.warnings)warnings.add(w);
 const carAccounts=relevant.filter(a=>category(a)==='cars').map(a=>({code:a.code,label:a.label,values:Object.fromEntries(result.map(y=>[String(y.year),-(a.values[String(y.year)]??0)*y.factor]))}));
 return {lastClosedMonth:input.closed,generatedAt:new Date().toISOString(),years:result,warnings:[...warnings],payroll:input.payroll,carAccounts};
}

/** Evidence of posted salary entries, not a certification of payroll completeness. */
export async function boardPayrollCoverage(connector:OdooConnector,accounts:Array<{id:string;code:string}>,closed:string):Promise<BoardPayrollMonth[]>{
 const years=boardYears(closed),checkThrough=closed<'2026-10'&&closed.startsWith('2026-')?'2026-10':closed;
 const salary=accounts.find(a=>a.code==='620200'),workers=accounts.find(a=>a.code==='620300'),output:BoardPayrollMonth[]=[];
 for(const year of years){const end=year===years.at(-1)?Number(checkThrough.slice(5,7)):12;
  const entries=salary&&workers?await Promise.all([salary,workers].map(a=>connector.getAnalyticAccountEntries(a.id,`${year}-01-01`,new Date(Date.UTC(year,end,0)).toISOString().slice(0,10)))):null;
  for(let m=1;m<=end;m++){const month=`${year}-${String(m).padStart(2,'0')}`,groups=entries?.map(rows=>rows.filter(r=>r.date.startsWith(month))),evidence=groups?[...new Set(groups[0].filter(r=>r.debit>r.credit&&groups[1].some(w=>w.odooUrl===r.odooUrl&&w.debit>w.credit)).map(r=>r.odooUrl).filter((u):u is string=>!!u))]:[];
   output.push({month,status:!entries?'unverified':evidence.length?'detected':'missing',evidence:evidence.slice(0,5),inPeriod:month<=closed});
  }
 }
 return output;
}
export async function loadBoardPresentation(connector:OdooConnector,store:Store,companyId:string){
 const [settings,sections,assignments,keys,employees]=await Promise.all([store.reportSettings.read(),store.pnlSections.read(),store.accountAnalyticAllocations.read(),store.analyticAllocationCodes.read(),store.employeeAnalyticAllocations.read()]);
 const closed=settings.find(r=>r.companyId===companyId)?.lastClosedMonth;if(!closed)throw Error('Mois clôturé absent.');
 const configured=sections.filter(s=>s.companyId===companyId),years=boardYears(closed),through=new Date(Date.UTC(Number(closed.slice(0,4)),Number(closed.slice(5,7)),0)).toISOString().slice(0,10);
 const source=await connector.getProfitLoss(years,configured,[],false,through),accounts=[...new Map(source.lines.flatMap(l=>l.accounts??[]).map(a=>[a.id,a])).values()];
 const [monthly,payroll]=await Promise.all([connector.getProfitLossAccountMonths(accounts.map(a=>a.id),years,through),boardPayrollCoverage(connector,accounts,closed)]);
 return buildBoardPresentation({closed,sections:configured,sourceLines:source.lines,monthly,payroll,keys:withCostAllocationKeys(keys,companyId),assignments:assignments.filter(a=>a.companyId===companyId),employees:employees.filter(e=>e.companyId===companyId)});
}
