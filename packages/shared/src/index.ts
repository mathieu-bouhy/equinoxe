// `viewer` reste accepté pour relire les comptes historiques. Les nouveaux comptes utilisent `user`.
export type Role = 'admin' | 'user' | 'viewer';
export type Status = 'active' | 'inactive';
/** Registre des dossiers analysés : l'administration s'adapte automatiquement à cette liste. */
export const analysedFiles = [{ slug: 'medipost', name: 'Medipost' }, { slug: 'smiling-baker', name: 'Smiling Baker' }, { slug: 'europlantes', name: 'Europlantes' }, { slug: 'smp', name: 'S.M.P.' }] as const;
export type AnalysedFileSlug = (typeof analysedFiles)[number]['slug'];
export interface Company { id:string; slug:string; name:string; status:Status; connectorType:'odoo'|'rest'|'none'; createdAt:string; updatedAt:string }
export interface User { id:string; name:string; email:string; role:Role; status:Status; analysisAccess:string[]; companyIds?:string[]; equinoxAccess?:boolean; passwordHash:string; passwordSalt:string; createdAt:string; updatedAt:string; lastLoginAt:string|null }
export interface CompanyAccess { userId:string; companyId:string; createdAt:string }
export interface DashboardDefinition { id:string; companyId:string; slug:string; label:string; order:number; status:Status }
export type HoursClient = 'Gimi'|'Eurodrill'|null;
export interface TimeEntry { id:string; sourceCalendar:string; sourceEventId:string; title:string; start:string; end:string; attendees:Array<{name:string;email:string|null}>; client:HoursClient; correctedHours:number|null; importedAt:string }
export interface BillingSettings { hourlyRate:number; diverseHours:number; updatedAt:string; updatedByUserId:string|null }
export interface IntegrationMetadata { id:string; companyId:string; provider:'odoo'|'rest'; status:'connected'|'disconnected'|'not_configured'; baseUrl:string|null; database:string|null; lastTestAt:string|null; lastError:string|null; managedByEnvironment:boolean }
export * from './analytic-profit-loss';
export interface ProfitLossAccount { id:string; code:string; label:string; values:Record<string,number>; source?:'odoo'|'history' }
export interface HistoricalAccountBalance { companyId:string; accountCode:string; label:string; year:number; amount:number; importedAt:string; sourceFile:string }
export interface AccountingEntry { id:string; date:string; label:string; partner:string|null; debit:number; credit:number; odooUrl:string|null }
export type ProfitLossSectionKind = 'accounts' | 'calculation';
export type ProfitLossFormulaOperator = 'add' | 'subtract';
export interface ProfitLossFormulaTerm { sectionId:string; operator:ProfitLossFormulaOperator }
/** A P&L line either groups account prefixes or calculates from other lines. */
export interface ProfitLossSection { id:string; companyId:string; label:string; kind:ProfitLossSectionKind; prefixes:string[]; formula:ProfitLossFormulaTerm[]; order:number; createdAt:string; updatedAt:string }
export interface ProfitLossSubsection { id:string; companyId:string; parentSectionId:string; label:string; prefixes:string[]; order:number; createdAt:string; updatedAt:string }
export interface ProfitLossSubsectionLine { id:string; label:string; values:Record<string,number>; accounts:ProfitLossAccount[] }
export interface ProfitLossLine { key:string; label:string; values:Record<string,number>; accounts?:ProfitLossAccount[]; subsections?:ProfitLossSubsectionLine[] }
export interface ProfitLossReport { years:number[]; lines:ProfitLossLine[]; generatedAt:string; source:'odoo'; payrollCutoff?:{period:string;postingPeriod:string;amount:number;entries:Array<{id:number;date:string;move:string;code:string;accountId:string;accountLabel:string;label:string;debit:number;credit:number}>} }
export interface MarginAnalysisRow { key:string; label:string; values:Record<string,number>; accounts:ProfitLossAccount[] }
export interface MarginAnalysisBlock { key:'revenue'|'purchases'|'margin'; label:string; rows:MarginAnalysisRow[]; totals:Record<string,number> }
export interface MarginPurchaseAllocation { code:string; label:string; keyLabel:string|null; basis:'fixed'|'headcount'|'salary'|'vehicle'|'missing'; shares:Record<string,number>|null }
export interface MarginAnalysisReport { years:number[]; lastClosedMonth:string; extrapolatedYear:number; factor:number; blocks:MarginAnalysisBlock[]; generatedAt:string; purchaseAllocations?:MarginPurchaseAllocation[] }
export interface ProfitLossMonthlyReport { year:number; months:string[]; lines:Array<{key:string;label:string;values:Record<string,number>}>; generatedAt:string; source:'odoo' }
export interface ReportSettings { companyId:string; lastClosedMonth:string; updatedAt:string }
export interface ProfitLossPeriod { key:string; label:string; start:string; end:string }
export interface ProfitLossLtmReport { periods:ProfitLossPeriod[]; lines:ProfitLossLine[]; generatedAt:string; source:'odoo' }
export interface BalanceAccount { id:string; code:string; label:string; values:Record<string,number> }
export interface BalanceLine { key:string; label:string; values:Record<string,number>; accounts:BalanceAccount[] }
export interface BalancePeriod { year:number; source:'odoo'|'history'; asOf:string; status:'available'|'incomplete'|'unavailable'; warnings:string[] }
export interface BalanceReport { years:number[]; assets:BalanceLine[]; liabilities:BalanceLine[]; generatedAt:string; source:'odoo'|'history'|'mixed'; periods?:BalancePeriod[] }
export type BfrSign = 'add'|'subtract';
/** Configurable operating working-capital grouping. `subtract` denotes an operating liability. */
export interface BfrSection { id:string; companyId:string; label:string; sign:BfrSign; prefixes:string[]; order:number; createdAt:string; updatedAt:string }
/** Clé de ventilation des frais vers les départements opérationnels de Jimmy. */
export interface AnalyticAllocationCode { id:string; companyId:string; label:string; basis?:'salary'|'vehicle'; intrusion:number; fireInstallation:number; fireMaintenance:number; led:number; order:number; createdAt:string; updatedAt:string }
/** Affectation d'un compte de résultat Odoo à une clé de répartition. */
export interface AccountAnalyticAllocation { id:string; companyId:string; odooAccountId:string; accountCode:string; accountLabel:string; profitLossSectionId:string|null; profitLossSectionLabel:string|null; analyticAllocationCodeId:string|null; createdAt:string; updatedAt:string }
/** Copie intégrale d'un classeur source conservée en base, hors dépôt Git. */
export type SpreadsheetCellValue=string|number|boolean|null;
export interface SpreadsheetSourceSheet { name:string; rowCount:number; columnCount:number; cells:Array<{address:string;row:number;column:number;value:SpreadsheetCellValue;formula:string|null}> }
export interface SpreadsheetSourceDocument { id:string; companyId:string; kind:'employee-workbook'; sourceUrl:string; fileName:string; mimeType:string; contentBase64:string; sha256:string; sheetNames:string[]; sheets:SpreadsheetSourceSheet[]; importedAt:string }
/** Vue normalisée des employés utilisée pour leur affectation analytique. */
export interface EmployeeAnalyticAllocation { id:string; companyId:string; sourceDocumentId:string; sourceSheet:string; sourceRow:number; firstName:string; lastName:string; fullName:string; entryDate:string|null; endDate?:string|null; function:string|null; employmentType?:'employee'|'independent'; annualSalaryCost:number|null; annualCarCost:number|null; jointCommittee?:'cp200'|'cp14901'|null; analyticAllocationCodeId:string|null; createdAt:string; updatedAt:string }
export interface BfrLine { id:string; label:string; sign:BfrSign; values:Record<string,number>; variations:Record<string,number|null>; accounts:BalanceAccount[] }
export interface BfrReport { years:number[]; lines:BfrLine[]; total:Record<string,number>; variation:Record<string,number|null>; generatedAt:string; source:'odoo' }
export interface CashFlowLine { key:string; label:string; values:Record<string,number>; detail?:string }
export interface CashFlowReport { through?:string; explanations?:Array<{title:string;text:string;sources?:Array<{label:string;url:string}>}>; periods?:Array<{year:number;status:'available'|'incomplete'|'unavailable';closingCashAvailable?:boolean;reason:string}>; distributionLabel?:string; distributionNote?:string; years:number[]; lines:CashFlowLine[]; accountDetails?:Record<string,ProfitLossAccount[]>; nonCashDetails?:Record<string,ProfitLossAccount[]>; openingCash?:Record<string,number>; closingCash?:Record<string,number>; generatedAt:string; source:'odoo'|'history' }
export type MedipostForecastYear = 2026|2027|2028;
export type MedipostForecastValues = Record<MedipostForecastYear,number>;
/** Hypothèses globales du business plan Medipost, partagées par tous les environnements. */
export interface MedipostBusinessPlanAssumptions {
  growth:MedipostForecastValues;
  oldRent:number;
  newRent:number;
  salaryDifference:number;
  rentDifference:MedipostForecastValues;
  outgoingExecutiveSalary:MedipostForecastValues;
  incomingExecutiveSalary:MedipostForecastValues;
  companyValue:number;
  cashExtraction:number;
  loanAmount:number;
  loanYears:number;
  loanRate:number;
  workingCapitalRate:number;
  capex:MedipostForecastValues;
  rates:Record<string,MedipostForecastValues>;
  updatedAt:string;
  updatedByUserId:string|null;
}
export const medipostBusinessPlanDefaults=():Omit<MedipostBusinessPlanAssumptions,'updatedAt'|'updatedByUserId'>=>({
  growth:{2026:.05,2027:.05,2028:.05},
  oldRent:138000,newRent:208847,salaryDifference:-76000,
  rentDifference:{2026:0,2027:0,2028:0},
  outgoingExecutiveSalary:{2026:120000,2027:120000,2028:120000},
  incomingExecutiveSalary:{2026:120000,2027:120000,2028:120000},
  companyValue:4000000,cashExtraction:800000,loanAmount:3200000,loanYears:7,loanRate:.04,workingCapitalRate:.05,capex:{2026:284966,2027:299214,2028:314175},
  rates:{'Autres produits d’exploitation':{2026:165518/12403419,2027:165518/12403419,2028:165518/12403419},'Marchandises et approvisionnements':{2026:-7553179/12403419,2027:-7553179/12403419,2028:-7553179/12403419},'Services et biens divers':{2026:-1708634/12403419,2027:-1708634/12403419,2028:-1708634/12403419},'Frais de personnel':{2026:-2336496/12403419,2027:-2336496/12403419,2028:-2336496/12403419},'Autres charges d’exploitation':{2026:-119208/12403419,2027:-119208/12403419,2028:-119208/12403419},'Amortissements et réductions de valeur':{2026:-271396/12403419,2027:-271396/12403419,2028:-271396/12403419},'Produits financiers':{2026:15019/12403419,2027:15019/12403419,2028:15019/12403419},'Charges financières historiques':{2026:-47801/12403419,2027:-47801/12403419,2028:-47801/12403419},'Impôts sur le résultat':{2026:-142705/12403419,2027:-142705/12403419,2028:-142705/12403419}}
});
export interface PublicUser { id:string; name:string; email:string; role:Role; status:Status; analysisAccess:string[]; companyIds?:string[]; equinoxAccess?:boolean; createdAt:string; updatedAt:string; lastLoginAt:string|null }
/** Liste fermée : aucune propriété secrète ou ancienne ne quitte le serveur. */
export const toPublicUser = (user:User):PublicUser => ({
  id:user.id,name:user.name,email:user.email,role:user.role==='admin'?'admin':'user',status:user.status,
  analysisAccess:user.analysisAccess,companyIds:user.companyIds,equinoxAccess:user.equinoxAccess??false,
  createdAt:user.createdAt,updatedAt:user.updatedAt,lastLoginAt:user.lastLoginAt,
});
export const canAccessEquinox = (user:Pick<PublicUser,'role'|'equinoxAccess'>) => user.role==='admin'||user.equinoxAccess===true;
export type ApiResponse<T>={data:T}|{error:{code:string;message:string}};
export * from './employee-cost-allocation';
export interface AccountMonthlyAmounts { accountId:string; values:Record<string,number> }
export type { CashMovement, CashAccount, CashHistorySnapshot, CashDay, CashMonthAccount, CashMonth, CashEvolutionReport } from './cash-history';
export type AccountAllocationAmounts = {
  lastClosedMonth: string;
  through: string;
  generatedAt: string;
  accounts: Array<{ accountId: string; amount2025: number | null; amount2026: number | null }>;
};

export * from './so-consumables';
export * from './aged-balance';
export * from './sourced-dossier';
export * from './cash-overview';

export * from './capex';
export * from './lonneux-capex';

export * from './partner-rankings';
export * from './gimi-budget-plan';
export * from './gimi-budget-accounts';
export * from './board-presentation';
export * from './feedback';
