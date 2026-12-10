import { config } from '../config';
import { Store } from '../repositories/store';
import { upsertPaulineDuquenne } from '../services/employee-roster';

const apply=process.argv.includes('--apply');
const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,' ').trim().toLocaleLowerCase('fr-BE');
const store=new Store(config.dataDir,config.databaseUrl);
const company=(await store.companies.read()).find(item=>item.slug==='gimi');
if(!company)throw new Error('La société Gimi est introuvable.');
const sourceDocument=(await store.spreadsheetSourceDocuments.read()).find(item=>item.companyId===company.id&&item.kind==='employee-workbook');
if(!sourceDocument)throw new Error('Le listing employés Gimi importé est introuvable.');
const allocationCode=(await store.analyticAllocationCodes.read()).find(item=>item.companyId===company.id&&normalize(item.label)==='chiffre d affaires');
if(!allocationCode)throw new Error('La clé analytique « Chiffre d’affaires » est introuvable.');
const now=new Date().toISOString();
let preview=upsertPaulineDuquenne(await store.employeeAnalyticAllocations.read(),{companyId:company.id,sourceDocumentId:sourceDocument.id,analyticAllocationCodeId:allocationCode.id,now});
if(apply){
  preview=await store.employeeAnalyticAllocations.mutate(current=>{
    const result=upsertPaulineDuquenne(current,{companyId:company.id,sourceDocumentId:sourceDocument.id,analyticAllocationCodeId:allocationCode.id,now});
    return {values:result.employees,result};
  });
}
console.log(JSON.stringify({mode:apply?'appliqué':'aperçu',created:preview.created,employee:preview.employee},null,2));
