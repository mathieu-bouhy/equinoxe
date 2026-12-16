import { z } from 'zod';
import { gimiBudgetAccountPlanningDefaults, gimiBudgetPlanDefaults, medipostBusinessPlanDefaults, type AccountAnalyticAllocation, type AnalyticAllocationCode, type BfrSection, type BillingSettings, type Company, type CompanyAccess, type DashboardDefinition, type EmployeeAnalyticAllocation, type FeedbackRecord, type GimiBudgetPlan, type HistoricalAccountBalance, type IntegrationMetadata, type MedipostBusinessPlanAssumptions, type ProfitLossSection, type ProfitLossSubsection, type ReportSettings, type SpreadsheetSourceDocument, type TimeEntry, type User } from '@equinoxe/shared';
import { JsonFile } from './json-file';
import type { Collection } from './collection';
import { PostgresDatabase, PostgresFile } from './postgres-file';

const status=z.enum(['active','inactive']);
const user=z.object({id:z.string(),name:z.string(),email:z.string().email(),role:z.enum(['admin','user','viewer']),status,companyIds:z.array(z.string()).optional(),equinoxAccess:z.boolean().default(false),analysisAccess:z.array(z.string()).default([]),passwordHash:z.string(),passwordSalt:z.string(),createdAt:z.string(),updatedAt:z.string(),lastLoginAt:z.string().nullable()});
const company=z.object({id:z.string(),slug:z.string(),name:z.string(),status,connectorType:z.enum(['odoo','rest','none']),createdAt:z.string(),updatedAt:z.string()});
const access=z.object({userId:z.string(),companyId:z.string(),createdAt:z.string()});
const dashboard=z.object({id:z.string(),companyId:z.string(),slug:z.string(),label:z.string(),order:z.number(),status});
const integration=z.object({id:z.string(),companyId:z.string(),provider:z.enum(['odoo','rest']),status:z.enum(['connected','disconnected','not_configured']),baseUrl:z.string().nullable(),database:z.string().nullable(),lastTestAt:z.string().nullable(),lastError:z.string().nullable(),managedByEnvironment:z.boolean()});
const pnlSection=z.object({id:z.string(),companyId:z.string(),label:z.string(),kind:z.enum(['accounts','calculation']).default('accounts'),prefixes:z.array(z.string()).default([]),formula:z.array(z.object({sectionId:z.string(),operator:z.enum(['add','subtract'])})).default([]),order:z.number(),createdAt:z.string(),updatedAt:z.string()});
const pnlSubsection=z.object({id:z.string(),companyId:z.string(),parentSectionId:z.string(),label:z.string(),prefixes:z.array(z.string()),order:z.number(),createdAt:z.string(),updatedAt:z.string()});
const historicalBalance=z.object({companyId:z.string(),accountCode:z.string(),label:z.string(),year:z.number().int(),amount:z.number(),importedAt:z.string(),sourceFile:z.string()});
const reportSettings=z.object({companyId:z.string(),lastClosedMonth:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),updatedAt:z.string()});
const bfrSection=z.object({id:z.string(),companyId:z.string(),label:z.string(),sign:z.enum(['add','subtract']),prefixes:z.array(z.string().regex(/^\d{1,12}$/)),order:z.number(),createdAt:z.string(),updatedAt:z.string()});
const analyticAllocationCode=z.object({id:z.string(),companyId:z.string(),label:z.string(),intrusion:z.number().finite(),fireInstallation:z.number().finite(),fireMaintenance:z.number().finite(),led:z.number().finite(),order:z.number(),createdAt:z.string(),updatedAt:z.string()});
const accountAnalyticAllocation=z.object({id:z.string(),companyId:z.string(),odooAccountId:z.string(),accountCode:z.string().regex(/^\d{1,12}$/),accountLabel:z.string(),profitLossSectionId:z.string().nullable(),profitLossSectionLabel:z.string().nullable(),analyticAllocationCodeId:z.string().nullable(),createdAt:z.string(),updatedAt:z.string()});
const feedbackRecord=z.object({id:z.string(),requestKey:z.string(),contentHash:z.string(),authorId:z.string(),authorName:z.string(),authorEmail:z.string().email(),message:z.string(),context:z.object({pageId:z.enum(['home','account','company-reporting','budget','dossier','time-tracking','admin-users','admin-integrations','admin-company-config','admin-feedbacks']),pageLabel:z.string(),pagePath:z.string(),sectionId:z.string().nullable(),viewport:z.object({width:z.number(),height:z.number()}),capturedAt:z.string()}),status:z.enum(['new','inProgress','resolved']),revision:z.number().int().nonnegative(),files:z.array(z.object({id:z.string(),name:z.string(),mimeType:z.string(),size:z.number().int().nonnegative(),kind:z.enum(['screenshot','attachment']),sha256:z.string()})),history:z.array(z.object({id:z.string(),status:z.enum(['new','inProgress','resolved']),changedAt:z.string(),changedByUserId:z.string(),changedByName:z.string()})),createdAt:z.string(),updatedAt:z.string()});
const spreadsheetCellValue=z.union([z.string(),z.number().finite(),z.boolean(),z.null()]);
const spreadsheetSourceDocument=z.object({id:z.string(),companyId:z.string(),kind:z.literal('employee-workbook'),sourceUrl:z.string().url(),fileName:z.string(),mimeType:z.string(),contentBase64:z.string(),sha256:z.string(),sheetNames:z.array(z.string()),sheets:z.array(z.object({name:z.string(),rowCount:z.number().int().nonnegative(),columnCount:z.number().int().nonnegative(),cells:z.array(z.object({address:z.string(),row:z.number().int().positive(),column:z.number().int().positive(),value:spreadsheetCellValue,formula:z.string().nullable()}))})).default([]),importedAt:z.string()});
const employeeAnalyticAllocation=z.object({id:z.string(),companyId:z.string(),sourceDocumentId:z.string(),sourceSheet:z.string(),sourceRow:z.number().int().positive(),firstName:z.string(),lastName:z.string(),fullName:z.string(),entryDate:z.string().nullable(),endDate:z.string().nullable().optional(),function:z.string().nullable(),employmentType:z.enum(['employee','independent']).optional(),annualSalaryCost:z.number().finite().nullable(),annualCarCost:z.number().finite().nullable(),jointCommittee:z.enum(['cp200','cp14901']).nullable().optional().default(null),analyticAllocationCodeId:z.string().nullable(),createdAt:z.string(),updatedAt:z.string()});
const timeEntry=z.object({id:z.string(),sourceCalendar:z.string(),sourceEventId:z.string(),title:z.string(),start:z.string(),end:z.string(),attendees:z.array(z.object({name:z.string(),email:z.string().nullable()})),client:z.enum(['Gimi','Eurodrill']).nullable(),correctedHours:z.number().nonnegative().nullable().optional().default(null),importedAt:z.string()});
const billingSettings=z.object({hourlyRate:z.number().finite().nonnegative(),diverseHours:z.number().finite().nonnegative(),updatedAt:z.string(),updatedByUserId:z.string().nullable()});
const forecastValues=z.object({2026:z.number().finite(),2027:z.number().finite(),2028:z.number().finite()});
export const medipostBusinessPlanAssumptions=z.object({growth:forecastValues,oldRent:z.number().finite().default(138000),newRent:z.number().finite().default(208847),salaryDifference:z.number().finite().default(-76000),rentDifference:forecastValues,outgoingExecutiveSalary:forecastValues,incomingExecutiveSalary:forecastValues,companyValue:z.number().finite(),cashExtraction:z.number().finite(),loanAmount:z.number().finite(),loanYears:z.number().finite().positive(),loanRate:z.number().finite(),workingCapitalRate:z.number().finite(),capex:forecastValues.default({2026:284966,2027:299214,2028:314175}),rates:z.record(z.string(),forecastValues),updatedAt:z.string(),updatedByUserId:z.string().nullable()});
const budgetValue=z.number().finite().nullable(),gimiBudgetValues=z.object({2027:budgetValue,2028:budgetValue,2029:budgetValue,2030:budgetValue,2031:budgetValue,2032:budgetValue,2033:budgetValue,2034:budgetValue,2035:budgetValue,2036:budgetValue,2037:budgetValue.default(null)});
const budgetDriverValues=z.object({growth:gimiBudgetValues,purchasesRate:gimiBudgetValues,servicesRate:gimiBudgetValues,payrollRate:gimiBudgetValues,workingCapitalRate:gimiBudgetValues});
const budgetScenarioName=z.enum(['best','neutral','worst']),budgetDepartment=z.enum(['fireInstallation','fireMaintenance','intrusion','led','shared']),budgetJointCommittee=z.enum(['cp200','cp14901']);
const budgetScenario=z.object({name:budgetScenarioName,values:budgetDriverValues});
const gimiBudgetDecisions=z.object({growthTaper:z.boolean(),revenueMix:z.boolean(),recurringRevenue:z.boolean(),priceVolume:z.boolean(),backlog:z.boolean(),churn:z.boolean(),purchaseInflation:z.boolean(),pricePassThrough:z.boolean(),grossMarginDefinition:z.boolean(),staffingModel:z.boolean(),productivity:z.boolean(),absenceOvertime:z.boolean(),workingCapital:z.boolean(),badDebt:z.boolean(),inventoryWip:z.boolean(),vehiclePlan:z.boolean(),capexPlan:z.boolean(),buildingTransition:z.boolean(),financing:z.boolean(),taxDividends:z.boolean(),seasonality:z.boolean()});
const gimiCapexBudget=z.object({software:gimiBudgetValues,vehicles:gimiBudgetValues,it:gimiBudgetValues,tools:gimiBudgetValues,building:gimiBudgetValues,layout:gimiBudgetValues,leasing:gimiBudgetValues,progress:gimiBudgetValues,other:gimiBudgetValues});
const decisionDefaults={growthTaper:false,revenueMix:false,recurringRevenue:false,priceVolume:false,backlog:false,churn:false,purchaseInflation:false,pricePassThrough:false,grossMarginDefinition:false,staffingModel:false,productivity:false,absenceOvertime:false,workingCapital:false,badDebt:false,inventoryWip:false,vehiclePlan:false,capexPlan:false,buildingTransition:false,financing:false,taxDividends:false,seasonality:false};
const emptyBudgetYears={2027:null,2028:null,2029:null,2030:null,2031:null,2032:null,2033:null,2034:null,2035:null,2036:null,2037:null};
const capexDefaults={software:{...emptyBudgetYears},vehicles:{...emptyBudgetYears},it:{...emptyBudgetYears},tools:{...emptyBudgetYears},building:{...emptyBudgetYears},layout:{...emptyBudgetYears},leasing:{...emptyBudgetYears},progress:{...emptyBudgetYears},other:{...emptyBudgetYears}};
const debtForecastDefaults={openingCash2027:null,useMbpGroupReference:true,cbc:{2027:330000,2028:330000,2029:330000,2030:0,2031:0,2032:0,2033:0,2034:0,2035:0,2036:0,2037:0},mbp1:{...emptyBudgetYears},mbp2:{...emptyBudgetYears},mbpGroupReference:{2027:149000,2028:149000,2029:149000,2030:149000,2031:149000,2032:0,2033:0,2034:0,2035:0,2036:0,2037:0}};
const debtBudgetValues=gimiBudgetValues.refine(values=>Object.values(values).every(value=>value===null||value>=0),'Les remboursements de dette ne peuvent pas être négatifs.');
const gimiDebtForecast=z.object({openingCash2027:budgetValue,useMbpGroupReference:z.boolean(),cbc:debtBudgetValues,mbp1:debtBudgetValues,mbp2:debtBudgetValues,mbpGroupReference:debtBudgetValues});
const budgetAccountDepartment=z.enum(['fireInstallation','fireMaintenance','intrusion','led','other']);
const budgetSalesSubcategory=z.enum(['installation','supply','repair','contract','goods','subcontracting','stockVariation','ancillary','other']);
const budgetOperatingCategory=z.enum(['rent','insurance','energy','maintenance','fees','vehicles','itTelecom','marketing','travel','temporaryStaff','taxes','losses','penalties','subsidies','recoveries','recharges','employeeContributions','operatingIncome','other']);
const accountPlanningDefaults=gimiBudgetAccountPlanningDefaults();
const budgetOperatingRates=z.object({rent:budgetValue.default(null),insurance:budgetValue.default(null),energy:budgetValue.default(null),maintenance:budgetValue.default(null),fees:budgetValue.default(null),vehicles:budgetValue.default(null),itTelecom:budgetValue.default(null),marketing:budgetValue.default(null),travel:budgetValue.default(null),temporaryStaff:budgetValue.default(null),taxes:budgetValue.default(null),losses:budgetValue.default(null),penalties:budgetValue.default(null),subsidies:budgetValue.default(null),recoveries:budgetValue.default(null),recharges:budgetValue.default(null),employeeContributions:budgetValue.default(null),operatingIncome:budgetValue.default(null),other:budgetValue.default(null)});
const budgetAccountPlanning=z.object({
  departmentRates:z.record(budgetAccountDepartment,budgetValue),
  departmentPurchaseRates:z.record(budgetAccountDepartment,z.number().finite().min(0).max(1).nullable()).default(accountPlanningDefaults.departmentPurchaseRates),
  categoryRates:budgetOperatingRates,
  categoryGrowthRates:budgetOperatingRates.default(accountPlanningDefaults.categoryGrowthRates),
  lines:z.array(z.object({id:z.string(),sourceAccountId:z.string().nullable(),accountCode:z.string().max(12).refine(value=>value===''||/^\d{1,12}$/.test(value),'Numéro de compte invalide.'),accountLabel:z.string().max(180),group:z.enum(['salesPurchases','operating']),department:budgetAccountDepartment,subcategory:budgetSalesSubcategory.default('other'),category:budgetOperatingCategory,method:z.enum(['department','category','revenueGrowth','exception','pending','growth','indexation','absolute','notRenewed']),indexationRate:z.number().finite().min(-1).max(10).nullable(),absolute2027:z.number().finite().nonnegative().nullable(),exceptionAmount2027:z.number().finite().nullable().default(null),note:z.string().max(500),manual:z.boolean()})).max(2500),
});
const budgetHiring=z.object({id:z.string(),count:z.number().int().min(1).max(1000),function:z.string().trim().min(1).max(120),department:budgetDepartment,jointCommittee:budgetJointCommittee,startDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),annualSalary2027:z.number().finite().nonnegative().optional(),annualSalary2026:z.number().finite().nonnegative().optional(),hasCompanyCar:z.boolean().default(false),annualCarLeaseBudget:z.number().finite().nonnegative().nullable().default(null)}).transform(value=>{const {annualSalary2026,...rest}=value;return {...rest,annualSalary2027:value.annualSalary2027??annualSalary2026??0}});
const budgetSalaryIncrease=z.object({id:z.string(),count:z.number().int().min(1).max(1000),function:z.string().trim().min(1).max(120),department:budgetDepartment,jointCommittee:budgetJointCommittee,effectiveDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),annualSalary2026:z.number().finite().nonnegative(),increaseRate:z.number().finite().min(0).max(10).nullable(),hasCompanyCar:z.boolean().default(false),annualCarLeaseBudget:z.number().finite().nonnegative().nullable().default(null)});
export const gimiBudgetPlan=z.object({companyId:z.string(),baseDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),useInterimBase:z.boolean(),selectedScenario:budgetScenarioName,baseline2026:z.object({growth:budgetValue,purchasesRate:budgetValue,servicesRate:budgetValue,payrollRate:budgetValue,workingCapitalRate:budgetValue}),scenarios:z.object({best:budgetScenario,neutral:budgetScenario,worst:budgetScenario}),validation:z.object({interimBase:z.boolean(),scenarios:z.boolean(),hiring:z.boolean(),indexation:z.boolean(),building:z.boolean(),bajoma:z.boolean()}),salaryIndexation:z.object({cp200:budgetValue,cp14901:budgetValue}),decisions:gimiBudgetDecisions.default(decisionDefaults),hires:z.array(budgetHiring).max(500),salaryIncreases:z.array(budgetSalaryIncrease).max(500).default([]),capexBudget:gimiCapexBudget.default(capexDefaults),debtForecast:gimiDebtForecast.default(debtForecastDefaults),accountPlanning:budgetAccountPlanning.default(accountPlanningDefaults),building:z.object({startDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),currentAnnualRent:z.number().finite().nonnegative().default(145000),annualRent:z.number().finite().nonnegative(),annualIndexation:z.number().finite().min(-.5).max(1)}),bajoma:z.object({startDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),monthlyExclVat:z.number().finite().nonnegative(),vatRate:z.number().finite().min(0).max(1)}),revision:z.number().int().nonnegative(),updatedAt:z.string(),updatedByUserId:z.string().nullable()});

export class GimiBudgetPlanConflictError extends Error {}

type CalculationSpec={label:string;terms:Array<[string,'add'|'subtract']>};
const calculationSpecs:CalculationSpec[]=[
  {label:'Marge brute',terms:[['Chiffre d’affaires','add'],['Marchandises','add']]},
  {label:'Coûts hors achats',terms:[['Sous-traitance','add'],['Services et biens divers','add'],['Personnel','add'],['Charges d’exploitation','add'],['Produits d’exploitation','add']]},
  {label:'EBITDA',terms:[['Marge brute','add'],['Coûts hors achats','add']]},
  {label:'Résultat d’exploitation',terms:[['EBITDA','add'],['Amortissements','add']]},
  {label:'Résultat avant impôts',terms:[['Résultat d’exploitation','add'],['Financier','add']]},
  {label:'Résultat après impôts',terms:[['Résultat avant impôts','add'],['Impôts','add']]}
];
const displayOrder=['Chiffre d’affaires','Marchandises','Marge brute','Sous-traitance','Services et biens divers','Personnel','Charges d’exploitation','Produits d’exploitation','Coûts hors achats','EBITDA','Amortissements','Résultat d’exploitation','Financier','Résultat avant impôts','Impôts','Résultat après impôts'];

export class Store {
  users:Collection<User>;companies:Collection<Company>;access:Collection<CompanyAccess>;dashboards:Collection<DashboardDefinition>;integrations:Collection<IntegrationMetadata>;pnlSections:Collection<ProfitLossSection>;pnlSubsections:Collection<ProfitLossSubsection>;historicalBalances:Collection<HistoricalAccountBalance>;reportSettings:Collection<ReportSettings>;bfrSections:Collection<BfrSection>;analyticAllocationCodes:Collection<AnalyticAllocationCode>;accountAnalyticAllocations:Collection<AccountAnalyticAllocation>;spreadsheetSourceDocuments:Collection<SpreadsheetSourceDocument>;employeeAnalyticAllocations:Collection<EmployeeAnalyticAllocation>;timeEntries:Collection<TimeEntry>;billingSettings:Collection<BillingSettings>;medipostBusinessPlanAssumptions:Collection<MedipostBusinessPlanAssumptions>;gimiBudgetPlans:Collection<GimiBudgetPlan>;feedbacks:Collection<FeedbackRecord>;
  private readonly database?:PostgresDatabase;
  private readonly postgresFiles:Array<PostgresFile<unknown>>=[];
  constructor(dir:string,databaseUrl?:string){
    this.database=databaseUrl?new PostgresDatabase(databaseUrl):undefined;
    const collection=<T>(name:string,schema:z.ZodType<T[]>,seed:()=>T[]):Collection<T>=>{
      if(!this.database)return new JsonFile<T>(dir,name,schema,seed);
      const file=new PostgresFile<T>(this.database,dir,name,schema,seed);
      this.postgresFiles.push(file as unknown as PostgresFile<unknown>);
      return file;
    };
    this.users=collection<User>('users.json',z.array(user) as unknown as z.ZodType<User[]>,()=>[]);
    this.companies=collection<Company>('companies.json',z.array(company),()=>[]);
    this.access=collection<CompanyAccess>('company-access.json',z.array(access),()=>[]);
    this.dashboards=collection<DashboardDefinition>('dashboards.json',z.array(dashboard),()=>[]);
    this.integrations=collection<IntegrationMetadata>('integrations.json',z.array(integration),()=>[]);
    this.pnlSections=collection<ProfitLossSection>('profit-loss-sections.json',z.array(pnlSection) as unknown as z.ZodType<ProfitLossSection[]>,()=>[]);
    this.pnlSubsections=collection<ProfitLossSubsection>('profit-loss-subsections.json',z.array(pnlSubsection),()=>[]);
    this.historicalBalances=collection<HistoricalAccountBalance>('lonneux-historical-balances.json',z.array(historicalBalance),()=>[]);
    this.reportSettings=collection<ReportSettings>('report-settings.json',z.array(reportSettings),()=>[]);
    this.bfrSections=collection<BfrSection>('bfr-sections.json',z.array(bfrSection),()=>[]);
    this.analyticAllocationCodes=collection<AnalyticAllocationCode>('analytic-allocation-codes.json',z.array(analyticAllocationCode),()=>[]);
    this.accountAnalyticAllocations=collection<AccountAnalyticAllocation>('account-analytic-allocations.json',z.array(accountAnalyticAllocation),()=>[]);
    this.spreadsheetSourceDocuments=collection<SpreadsheetSourceDocument>('spreadsheet-source-documents.json',z.array(spreadsheetSourceDocument) as unknown as z.ZodType<SpreadsheetSourceDocument[]>,()=>[]);
    this.employeeAnalyticAllocations=collection<EmployeeAnalyticAllocation>('employee-analytic-allocations.json',z.array(employeeAnalyticAllocation),()=>[]);
    this.timeEntries=collection<TimeEntry>('time-entries.json',z.array(timeEntry) as unknown as z.ZodType<TimeEntry[]>,()=>[]);
    this.billingSettings=collection<BillingSettings>('billing-settings.json',z.array(billingSettings),()=>[]);
    this.medipostBusinessPlanAssumptions=collection<MedipostBusinessPlanAssumptions>('medipost-business-plan-assumptions.json',z.array(medipostBusinessPlanAssumptions) as unknown as z.ZodType<MedipostBusinessPlanAssumptions[]>,()=>[]);
    this.gimiBudgetPlans=collection<GimiBudgetPlan>('gimi-budget-plans.json',z.array(gimiBudgetPlan) as unknown as z.ZodType<GimiBudgetPlan[]>,()=>[]);
    this.feedbacks=collection<FeedbackRecord>('feedbacks.json',z.array(feedbackRecord) as unknown as z.ZodType<FeedbackRecord[]>,()=>[]);
  }
  async getBillingSettings(){
    const existing=(await this.billingSettings.read())[0];
    if(existing)return existing;
    const created:BillingSettings={hourlyRate:90,diverseHours:8,updatedAt:new Date().toISOString(),updatedByUserId:null};
    return this.billingSettings.mutate(current=>current[0]?{values:current,result:current[0]}:{values:[created],result:created});
  }
  async saveBillingSettings(values:Pick<BillingSettings,'hourlyRate'|'diverseHours'>,userId:string){
    await this.getBillingSettings();
    return this.billingSettings.mutate(current=>{const saved={...current[0],...values,updatedAt:new Date().toISOString(),updatedByUserId:userId};return {values:[saved],result:saved};});
  }
  async getGimiBudgetPlan(companyId:string){
    const existing=(await this.gimiBudgetPlans.read()).find(plan=>plan.companyId===companyId);if(existing)return existing;
    const created:GimiBudgetPlan={...gimiBudgetPlanDefaults(companyId),updatedAt:new Date().toISOString(),updatedByUserId:null};
    return this.gimiBudgetPlans.mutate(current=>{const concurrent=current.find(plan=>plan.companyId===companyId);return concurrent?{values:current,result:concurrent}:{values:[...current,created],result:created};});
  }
  async saveGimiBudgetPlan(companyId:string,values:Omit<GimiBudgetPlan,'companyId'|'updatedAt'|'updatedByUserId'>,userId:string){
    await this.getGimiBudgetPlan(companyId);
    return this.gimiBudgetPlans.mutate(current=>{const existing=current.find(plan=>plan.companyId===companyId);if(!existing||existing.revision!==values.revision)throw new GimiBudgetPlanConflictError('Le budget a été modifié dans une autre session. Rechargez avant d’enregistrer.');const saved:GimiBudgetPlan={...values,companyId,revision:existing.revision+1,updatedAt:new Date().toISOString(),updatedByUserId:userId};return {values:current.map(plan=>plan.companyId===companyId?saved:plan),result:saved};});
  }
  async bootstrap(){
    await this.database?.bootstrap();
    // Les imports JSON sont des migrations ponctuelles, jamais une étape de
    // démarrage : un redéploiement ne doit en aucun cas écraser PostgreSQL.
    await this.getMedipostBusinessPlanAssumptions();
    const companies=await this.companies.read(),now=new Date().toISOString();
    const ensureCompany=async(slug:string,name:string)=>{let item=companies.find(c=>c.slug===slug);if(!item){item={id:crypto.randomUUID(),slug,name,status:'active' as const,connectorType:'odoo' as const,createdAt:now,updatedAt:now};companies.push(item);await this.companies.write(companies)}return item};
    const gimi=await ensureCompany('gimi','Gimi'),lonneux=await ensureCompany('lonneux','Lonneux');
    const boards=await this.dashboards.read(),ensureBoard=async(companyId:string,slug:string,label:string,order:number)=>{if(!boards.some(d=>d.companyId===companyId&&d.slug===slug)){boards.push({id:crypto.randomUUID(),companyId,slug,label,order,status:'active'});await this.dashboards.write(boards)}};
    await ensureBoard(gimi.id,'compte-resultat','Compte de résultat',0);await ensureBoard(gimi.id,'compte-resultat-ltm','Compte de résultat LTM',1);await ensureBoard(gimi.id,'compte-resultat-extrapole','Compte de résultat extrapolé',2);await ensureBoard(gimi.id,'bilan','Bilan',3);await ensureBoard(gimi.id,'investissements-capex','Investissements – CAPEX',4);await ensureBoard(gimi.id,'bfr','BFR',5);await ensureBoard(lonneux.id,'compte-resultat','Compte de résultat',0);await ensureBoard(lonneux.id,'compte-resultat-extrapole','Compte de résultat',1);await ensureBoard(lonneux.id,'bilan','Bilan',2);await ensureBoard(lonneux.id,'investissements-capex','Investissements – CAPEX',3);await ensureBoard(lonneux.id,'bfr','BFR',4);
    const settings=await this.reportSettings.read(),previousMonth=new Date(Date.UTC(new Date().getUTCFullYear(),new Date().getUTCMonth()-1,1)).toISOString().slice(0,7);
    await this.dashboards.mutate(current=>({values:current.some(row=>row.companyId===gimi.id&&row.slug==='analyse-marge')?current:[...current,{id:crypto.randomUUID(),companyId:gimi.id,slug:'analyse-marge',label:'Analyse de marge',order:6,status:'active' as const}],result:null}));
    for(const item of [gimi,lonneux])if(!settings.some(setting=>setting.companyId===item.id))settings.push({companyId:item.id,lastClosedMonth:previousMonth,updatedAt:now});
    await this.reportSettings.write(settings);
    const sections=await this.pnlSections.read();
    const defaults:Array<[string,string[]]>=[['Chiffre d’affaires',['70','71']],['Marchandises',['60']],['Sous-traitance',['603']],['Services et biens divers',['61']],['Personnel',['62']],['Charges d’exploitation',['64']],['Produits d’exploitation',['74']],['Amortissements',['630']],['Financier',['65','75']],['Impôts',['67','77']]];
    for(const item of [gimi,lonneux]){
      if(!sections.some(section=>section.companyId===item.id)) sections.push(...defaults.map(([label,prefixes],order)=>({id:crypto.randomUUID(),companyId:item.id,label,kind:'accounts' as const,prefixes,formula:[],order,createdAt:now,updatedAt:now})));
      const companySections=sections.filter(section=>section.companyId===item.id);
      if(!companySections.some(section=>section.kind==='calculation')){
        const byLabel=new Map(companySections.map(section=>[section.label,section]));
        for(const spec of calculationSpecs){
          const formula=spec.terms.flatMap(([label,operator])=>{const source=byLabel.get(label);return source?[{sectionId:source.id,operator}]:[]});
          const created={id:crypto.randomUUID(),companyId:item.id,label:spec.label,kind:'calculation' as const,prefixes:[],formula,order:0,createdAt:now,updatedAt:now};
          sections.push(created);byLabel.set(created.label,created);
        }
        for(const section of sections.filter(section=>section.companyId===item.id)) section.order=displayOrder.indexOf(section.label)>=0?displayOrder.indexOf(section.label):section.order;
      }
    }
    await this.pnlSections.write(sections);
    const bfr=await this.bfrSections.read();
    if(!bfr.some(section=>section.companyId===gimi.id)){
      const defaults:Array<[string,'add'|'subtract',string[]]>=[
        ['Stocks','add',['30','32','33','34','35','36','39']],
        ['En cours','add',['31','37']],
        ['Créances commerciales et avances fournisseurs','add',['40']],
        ['Autres créances d’exploitation','add',['41']],
        ['Régularisations actives','add',['490','491']],
        ['Dettes fournisseurs','subtract',['44']],
        ['Dettes fiscales et sociales d’exploitation','subtract',['45']],
        ['Avances clients, autres dettes et régularisations passives','subtract',['46','48','492','493']],
      ];
      bfr.push(...defaults.map(([label,sign,prefixes],order)=>({id:crypto.randomUUID(),companyId:gimi.id,label,sign,prefixes,order,createdAt:now,updatedAt:now})));
      await this.bfrSections.write(bfr);
    }
    const legacyStock=bfr.find(section=>section.companyId===gimi.id&&section.label==='Stocks et encours');
    if(legacyStock){
      legacyStock.label='Stocks';legacyStock.prefixes=['30','32','33','34','35','36','39'];legacyStock.updatedAt=now;
      for(const section of bfr.filter(section=>section.companyId===gimi.id&&section.id!==legacyStock.id&&section.order>legacyStock.order))section.order+=1;
      bfr.push({id:crypto.randomUUID(),companyId:gimi.id,label:'En cours',sign:'add',prefixes:['31','37'],order:legacyStock.order+1,createdAt:now,updatedAt:now});
    }
    const legacyPayables=bfr.filter(section=>section.companyId===gimi.id&&['Avances clients et charges à imputer','Autres dettes d’exploitation','Régularisations passives'].includes(section.label));
    if(legacyPayables.length){
      const first=legacyPayables.sort((a,b)=>a.order-b.order)[0];
      first.label='Avances clients, autres dettes et régularisations passives';first.prefixes=['46','48','492','493'];first.updatedAt=now;
      const removed=new Set(legacyPayables.slice(1).map(section=>section.id));
      const next=bfr.filter(section=>!removed.has(section.id));
      next.filter(section=>section.companyId===gimi.id).sort((a,b)=>a.order-b.order).forEach((section,order)=>section.order=order);
      await this.bfrSections.write(next);
    }else if(legacyStock){await this.bfrSections.write(bfr);}
    if(!bfr.some(section=>section.companyId===lonneux.id)){
      const gimiBfr=bfr.filter(section=>section.companyId===gimi.id).sort((a,b)=>a.order-b.order);
      bfr.push(...gimiBfr.map((section,order)=>({...section,id:crypto.randomUUID(),companyId:lonneux.id,order,createdAt:now,updatedAt:now})));
      await this.bfrSections.write(bfr);
    }
    const revenue=sections.find(s=>s.companyId===gimi.id&&s.kind==='accounts'&&s.prefixes.includes('70'));
    const subs=await this.pnlSubsections.read();
    if(revenue&&!subs.some(s=>s.companyId===gimi.id)){
      const defaults:Array<[string,string[]]>=[['Contrats · Incendie',['700007','700008','700009','700016','700035','700036','700059','700099']],['Contrats · Alarme',['700031','700032','700033','700034','700080','700089']],['Contrats · Caméra',['700069']],['Contrats · Gaz',['700037']],['Contrats · Extincteurs et dévidoirs',['700023','700024','700025']],['Contrats · WIFI',['700021']],['Contrats · Appel personne',['700010','700011']],['Contrats · Autres',['700054','700057','700058']],['Autres · Incendie',['700001','700003','700005','700018','717000']],['Autres · Alarme',['700014','700028','700038','717010']],['Autres · LED',['700050','700052','700090','717050']],['Autres · Contrôle d’accès',['700013','700030','700042','700063','700073','717020']],['Autres · Caméra',['700029','700039','717090']],['Autres · Gaz',['700067','700077','700087','717040']],['Autres · Extincteurs et dévidoirs',['700026','700066','700083','717060']],['Autres · WIFI',['700056','700076','700086','717070']],['Autres · Appel personne',['700002','700004','700006','700040','700045','700046','700048']],['Autres · Electricité',['700015','700017','700019']],['Autres · Divers',['700000','700049','705000','717080']]];
      subs.push(...defaults.map(([label,prefixes],order)=>({id:crypto.randomUUID(),companyId:gimi.id,parentSectionId:revenue.id,label,prefixes,order,createdAt:now,updatedAt:now})));await this.pnlSubsections.write(subs);
    }
  }
  async getMedipostBusinessPlanAssumptions(){
    const existing=(await this.medipostBusinessPlanAssumptions.read())[0],defaults=medipostBusinessPlanDefaults(),now=new Date().toISOString();
    if(!existing){const created={...defaults,updatedAt:now,updatedByUserId:null};await this.medipostBusinessPlanAssumptions.write([created]);return created;}
    const stored=existing as unknown as Record<string,unknown>;
    // Migration non destructive : les premières configurations utilisaient le
    // libellé « Charges financières ». Le tableau l'appelle maintenant
    // « Charges financières historiques » tout en conservant la valeur saisie.
    const storedRates=(stored.rates as Record<string,unknown>|undefined)??{};
    if(!storedRates['Charges financières historiques']&&storedRates['Charges financières']){
      storedRates['Charges financières historiques']=storedRates['Charges financières'];
    }
    const merged={...existing,...Object.fromEntries(Object.entries(defaults).map(([key,value])=>[key,typeof value==='object'&&!Array.isArray(value)?{...value,...(key==='rates'?storedRates:(stored[key] as object))}:(stored[key]??value)]))} as MedipostBusinessPlanAssumptions;
    if(JSON.stringify(existing)!==JSON.stringify(merged))await this.medipostBusinessPlanAssumptions.write([merged]);
    return merged;
  }
  async saveMedipostBusinessPlanAssumptions(values:Omit<MedipostBusinessPlanAssumptions,'updatedAt'|'updatedByUserId'>,userId:string){
    await this.getMedipostBusinessPlanAssumptions();
    return this.medipostBusinessPlanAssumptions.mutate(current=>{const saved={...current[0],...values,updatedAt:new Date().toISOString(),updatedByUserId:userId};return {values:[saved],result:saved};});
  }
}
