import type { EmployeeAnalyticAllocation } from '@equinoxe/shared';

const normalizeName=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,' ').trim().toLocaleLowerCase('fr-BE');

interface PaulineDuquenneContext {
  companyId:string;
  sourceDocumentId:string;
  analyticAllocationCodeId:string;
  now:string;
}

export const upsertPaulineDuquenne=(employees:EmployeeAnalyticAllocation[],context:PaulineDuquenneContext)=>{
  const targetName=normalizeName('Pauline Duquenne');
  const existing=employees.find(employee=>employee.companyId===context.companyId&&normalizeName(employee.fullName)===targetName);
  const employee:EmployeeAnalyticAllocation={
    id:existing?.id??crypto.randomUUID(),
    companyId:context.companyId,
    sourceDocumentId:context.sourceDocumentId,
    sourceSheet:'2026',
    sourceRow:30,
    firstName:'Pauline',
    lastName:'Duquenne',
    fullName:'Pauline Duquenne',
    entryDate:'2026-03-09T00:00:00.000Z',
    endDate:existing?.endDate??null,
    function:'Magasinier',
    employmentType:'employee',
    annualSalaryCost:23839,
    annualCarCost:728,
    jointCommittee:'cp200',
    analyticAllocationCodeId:existing?.analyticAllocationCodeId??context.analyticAllocationCodeId,
    createdAt:existing?.createdAt??context.now,
    updatedAt:context.now,
  };
  return {
    employee,
    employees:existing?employees.map(row=>row.id===existing.id?employee:row):[...employees,employee],
    created:!existing,
  };
};
