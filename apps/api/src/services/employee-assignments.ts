import { z } from 'zod';
import { sortEmployees } from '@equinoxe/shared';
import type { Store } from '../repositories/store';

const endDate=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value=>{const date=new Date(`${value}T00:00:00Z`);return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;},'Date de fin invalide.').nullable();
const entryDate=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value=>{const date=new Date(`${value}T00:00:00Z`);return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;},'Date d’entrée invalide.').nullable();
export const employeeAssignmentsSchema=z.object({assignments:z.array(z.object({employeeId:z.string(),employmentType:z.enum(['employee','independent']).optional(),analyticAllocationCodeId:z.string().nullable().optional(),endDate:endDate.optional(),jointCommittee:z.enum(['cp200','cp14901']).nullable().optional(),expectedUpdatedAt:z.string().optional()})).max(1000)});
export const manualEmployeeSchema=z.object({
  firstName:z.string().trim().min(1).max(100),
  lastName:z.string().trim().min(1).max(100),
  function:z.string().trim().max(150).nullable(),
  employmentType:z.enum(['employee','independent']),
  entryDate,
  annualSalaryCost:z.number().finite().nonnegative().nullable(),
  annualCarCost:z.number().finite().nonnegative().nullable(),
  jointCommittee:z.enum(['cp200','cp14901']).nullable(),
  analyticAllocationCodeId:z.string().nullable(),
});
export class EmployeeAssignmentError extends Error {constructor(message:string,public status=422){super(message);}}
const normalizeName=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,' ').trim().toLocaleLowerCase('fr-BE');

export async function createManualEmployee(store:Store,companyId:string,input:z.infer<typeof manualEmployeeSchema>){
  const [sourceDocuments,allocationCodes]=await Promise.all([store.spreadsheetSourceDocuments.read(),store.analyticAllocationCodes.read()]);
  const sourceDocument=sourceDocuments.find(document=>document.companyId===companyId&&document.kind==='employee-workbook');
  if(!sourceDocument)throw new EmployeeAssignmentError('Le listing RH source est introuvable. Impossible de tracer cet ajout manuel.',409);
  if(input.analyticAllocationCodeId&&!allocationCodes.some(key=>key.companyId===companyId&&key.id===input.analyticAllocationCodeId))throw new EmployeeAssignmentError('Clé inconnue. Les clés Salaire et Voiture sont réservées aux comptes, pas aux employés.');
  const fullName=`${input.firstName} ${input.lastName}`.replace(/\s+/g,' ').trim(),normalizedName=normalizeName(fullName),now=new Date().toISOString();
  return store.employeeAnalyticAllocations.mutate(employees=>{
    if(employees.some(employee=>employee.companyId===companyId&&normalizeName(employee.fullName)===normalizedName))throw new EmployeeAssignmentError(`${fullName} existe déjà dans la répartition des employés.`,409);
    const sourceRow=Math.max(0,...employees.filter(employee=>employee.companyId===companyId&&employee.sourceSheet==='Ajout manuel').map(employee=>employee.sourceRow))+1;
    const employee={
      id:crypto.randomUUID(),companyId,sourceDocumentId:sourceDocument.id,sourceSheet:'Ajout manuel',sourceRow,
      firstName:input.firstName,lastName:input.lastName,fullName,entryDate:input.entryDate?`${input.entryDate}T00:00:00.000Z`:null,endDate:null,
      function:input.function||null,employmentType:input.employmentType,annualSalaryCost:input.employmentType==='independent'?null:input.annualSalaryCost,
      annualCarCost:input.annualCarCost,jointCommittee:input.employmentType==='independent'?null:input.jointCommittee,
      analyticAllocationCodeId:input.analyticAllocationCodeId,createdAt:now,updatedAt:now,
    };
    const values=[...employees,employee];
    return {values,result:sortEmployees(values.filter(row=>row.companyId===companyId))};
  });
}
export async function saveEmployeeAssignments(store:Store,companyId:string,input:z.infer<typeof employeeAssignmentsSchema>){
  const validKeys=new Set((await store.analyticAllocationCodes.read()).filter(key=>key.companyId===companyId).map(key=>key.id));
  const ids=new Set<string>();
  for(const item of input.assignments){
    if(ids.has(item.employeeId))throw new EmployeeAssignmentError('Un employé apparaît plusieurs fois.');ids.add(item.employeeId);
    if(item.analyticAllocationCodeId!==undefined&&item.analyticAllocationCodeId!==null&&!validKeys.has(item.analyticAllocationCodeId))throw new EmployeeAssignmentError('Clé inconnue. Les clés Salaire et Voiture sont réservées aux comptes, pas aux employés.');
  }
  return store.employeeAnalyticAllocations.mutate(employees=>{
    for(const item of input.assignments){
      const employee=employees.find(employee=>employee.id===item.employeeId&&employee.companyId===companyId);
      if(!employee)throw new EmployeeAssignmentError('Employé inconnu.');
      if(item.expectedUpdatedAt!==undefined&&item.expectedUpdatedAt!==employee.updatedAt)throw new EmployeeAssignmentError('Cet employé a été modifié ailleurs. Rechargez avant d’enregistrer.',409);
      if(item.endDate&&employee.entryDate&&item.endDate<employee.entryDate.slice(0,10))throw new EmployeeAssignmentError('La date de fin ne peut pas précéder la date d’entrée.');
    }
    const changes=new Map(input.assignments.map(item=>[item.employeeId,item])),now=new Date().toISOString();
    const values=employees.map(employee=>{const change=employee.companyId===companyId?changes.get(employee.id):undefined;if(!change)return employee;
      return {...employee,...(change.employmentType!==undefined?{employmentType:change.employmentType}:{}),...(change.endDate!==undefined?{endDate:change.endDate}:{}),...(change.jointCommittee!==undefined?{jointCommittee:change.jointCommittee}:{}),...(change.analyticAllocationCodeId!==undefined?{analyticAllocationCodeId:change.analyticAllocationCodeId}:{}),updatedAt:now};});
    return {values,result:sortEmployees(values.filter(employee=>employee.companyId===companyId))};
  });
}
