export type GimiBudgetAccountGroup='salesPurchases'|'operating';
export type GimiBudgetAccountMethod='department'|'category'|'revenueGrowth'|'exception'|'pending'|'growth'|'indexation'|'absolute'|'notRenewed';
export type GimiBudgetAccountDepartment='fireInstallation'|'fireMaintenance'|'intrusion'|'led'|'other';
export type GimiBudgetSalesSubcategory='installation'|'supply'|'repair'|'contract'|'goods'|'subcontracting'|'stockVariation'|'ancillary'|'other';
export type GimiBudgetOperatingCategory='rent'|'insurance'|'energy'|'maintenance'|'fees'|'vehicles'|'itTelecom'|'marketing'|'travel'|'temporaryStaff'|'taxes'|'losses'|'penalties'|'subsidies'|'recoveries'|'recharges'|'employeeContributions'|'operatingIncome'|'other';

export interface GimiBudgetAccountAssumption {
  id:string;
  sourceAccountId:string|null;
  accountCode:string;
  accountLabel:string;
  group:GimiBudgetAccountGroup;
  department:GimiBudgetAccountDepartment;
  subcategory:GimiBudgetSalesSubcategory;
  category:GimiBudgetOperatingCategory;
  method:GimiBudgetAccountMethod;
  indexationRate:number|null;
  absolute2027:number|null;
  exceptionAmount2027:number|null;
  note:string;
  manual:boolean;
}

export interface GimiBudgetAccountPlanning {
  departmentRates:Record<GimiBudgetAccountDepartment,number|null>;
  departmentPurchaseRates:Record<GimiBudgetAccountDepartment,number|null>;
  categoryRates:Record<GimiBudgetOperatingCategory,number|null>;
  categoryGrowthRates:Record<GimiBudgetOperatingCategory,number|null>;
  lines:GimiBudgetAccountAssumption[];
}

export interface GimiBudgetAccountSourceLine {
  id:string;
  code:string;
  label:string;
  group:GimiBudgetAccountGroup;
  suggestedDepartment:GimiBudgetAccountDepartment;
  suggestedSubcategory:GimiBudgetSalesSubcategory;
  suggestedCategory:GimiBudgetOperatingCategory;
  amount2025:number|null;
  amount2026:number|null;
}

export interface GimiBudgetAccountSourceReport {
  group:GimiBudgetAccountGroup;
  lastClosedMonth:string;
  through:string;
  generatedAt:string;
  accounts:GimiBudgetAccountSourceLine[];
}

export interface GimiBudgetDepartmentSummary {
  department:GimiBudgetAccountDepartment;
  revenue2027:number;
  purchases2027:number;
  grossMargin2027:number;
  grossMarginRate:number|null;
  incompleteLines:number;
}

export interface GimiBudgetAccountTotals2027 {
  revenue:number;
  merchandise:number;
  subcontracting:number;
  services:number;
  vehicles:number;
  vehicles2026:number;
  rent:number;
  operatingNet:number;
  incompleteSalesPurchases:number;
  incompleteOperating:number;
  history2025?:{vehicles:number;rent:number};
}

export const gimiBudgetAccountPlanningDefaults=():GimiBudgetAccountPlanning=>({
  departmentRates:{fireInstallation:null,fireMaintenance:null,intrusion:null,led:null,other:null},
  departmentPurchaseRates:{fireInstallation:null,fireMaintenance:null,intrusion:null,led:null,other:null},
  categoryRates:{rent:null,insurance:null,energy:null,maintenance:null,fees:null,vehicles:null,itTelecom:null,marketing:null,travel:null,temporaryStaff:null,taxes:null,losses:null,penalties:null,subsidies:null,recoveries:null,recharges:null,employeeContributions:null,operatingIncome:null,other:null},
  categoryGrowthRates:{rent:null,insurance:null,energy:null,maintenance:null,fees:null,vehicles:null,itTelecom:null,marketing:null,travel:null,temporaryStaff:null,taxes:null,losses:null,penalties:null,subsidies:null,recoveries:null,recharges:null,employeeContributions:null,operatingIncome:null,other:null},
  lines:[],
});

const normalizedMethod=(line:GimiBudgetAccountAssumption):GimiBudgetAccountMethod=>{
  if(line.group==='salesPurchases'&&line.method==='pending')return 'department';
  if(line.group==='salesPurchases'&&line.method==='indexation')return 'growth';
  if(line.group==='operating'&&(line.method==='pending'||line.method==='indexation'&&line.indexationRate===null))return 'category';
  if(line.group==='operating'&&line.method==='indexation')return 'growth';
  return line.method;
};

export function gimiBudgetAccountLines(report:GimiBudgetAccountSourceReport,planning:GimiBudgetAccountPlanning):GimiBudgetAccountAssumption[]{
  const savedBySource=new Map(planning.lines.filter(line=>line.group===report.group&&line.sourceAccountId).map(line=>[line.sourceAccountId,line]));
  const sourceLines=report.accounts.map(source=>{
    const saved=savedBySource.get(source.id);
    if(saved)return {...saved,exceptionAmount2027:saved.exceptionAmount2027??null,method:normalizedMethod(saved)};
    return {id:`odoo-${source.id}`,sourceAccountId:source.id,accountCode:source.code,accountLabel:source.label,group:report.group,
      department:source.suggestedDepartment,subcategory:source.suggestedSubcategory,category:source.suggestedCategory,
      method:report.group==='salesPurchases'?'department':'category',indexationRate:null,absolute2027:null,exceptionAmount2027:null,note:'',manual:false} satisfies GimiBudgetAccountAssumption;
  });
  return [...sourceLines,...planning.lines.filter(line=>line.group===report.group&&line.manual)];
}

export function gimiBudgetDepartmentDefaultValues(lines:GimiBudgetAccountAssumption[],sources:GimiBudgetAccountSourceLine[],planning:GimiBudgetAccountPlanning){
  const values=new Map<string,number|null>(),sourceById=new Map(sources.map(source=>[source.id,source]));
  const departments:GimiBudgetAccountDepartment[]=['fireInstallation','fireMaintenance','intrusion','led','other'];
  for(const department of departments){
    const departmentLines=lines.filter(line=>line.group==='salesPurchases'&&line.department===department&&!line.manual);
    const growthRate=planning.departmentRates[department],purchaseRate=planning.departmentPurchaseRates[department];
    const revenueLines=departmentLines.filter(line=>line.accountCode.startsWith('7'));
    for(const line of revenueLines){
      const amount2026=sourceById.get(line.sourceAccountId??'')?.amount2026??null;
      values.set(line.id,amount2026===null||growthRate===null?null:amount2026*(1+growthRate));
    }
    const purchaseLines=departmentLines.filter(line=>line.accountCode.startsWith('6'));
    if(purchaseRate===null){
      for(const line of purchaseLines){
        const amount2026=sourceById.get(line.sourceAccountId??'')?.amount2026??null;
        values.set(line.id,amount2026===null||growthRate===null?null:amount2026*(1+growthRate));
      }
      continue;
    }
    const revenueBudget=revenueLines.reduce<number|null>((total,line)=>{
      const value=values.get(line.id)??null;
      return value===null||total===null?null:total+value;
    },0);
    const purchaseBase=purchaseLines.reduce((total,line)=>total+(sourceById.get(line.sourceAccountId??'')?.amount2026??0),0);
    const purchaseBudget=revenueBudget===null?null:-Math.abs(revenueBudget)*purchaseRate;
    for(const line of purchaseLines){
      const amount2026=sourceById.get(line.sourceAccountId??'')?.amount2026??null;
      const factor=amount2026===null||purchaseBase===0||purchaseBudget===null?null:purchaseBudget/purchaseBase;
      values.set(line.id,amount2026===null||factor===null?null:amount2026*factor);
    }
  }
  return values;
}

export function gimiBudgetAccountValue(line:GimiBudgetAccountAssumption,amount2026:number|null,planning:GimiBudgetAccountPlanning,defaultValue?:number|null,revenueGrowthValue?:number|null){
  if(line.method==='department'||line.method==='category')return defaultValue??null;
  if(line.method==='revenueGrowth')return revenueGrowthValue??null;
  if(line.method==='exception'){
    if(line.exceptionAmount2027===null)return null;
    return (defaultValue??0)+line.exceptionAmount2027;
  }
  if(line.method==='pending')return null;
  if(line.method==='notRenewed')return 0;
  if(line.method==='absolute'){
    if(line.absolute2027===null)return null;
    const magnitude=Math.abs(line.absolute2027);
    return line.accountCode.startsWith('6')?-magnitude:magnitude;
  }
  if(amount2026===null)return null;
  const rate=line.indexationRate;
  return rate===null?null:amount2026*(1+rate);
}

export function gimiBudgetDepartmentSummaries(lines:GimiBudgetAccountAssumption[],sources:GimiBudgetAccountSourceLine[],planning:GimiBudgetAccountPlanning):GimiBudgetDepartmentSummary[]{
  const departments:GimiBudgetAccountDepartment[]=['fireInstallation','fireMaintenance','intrusion','led','other'];
  const sourceById=new Map(sources.map(source=>[source.id,source]));
  const defaults=gimiBudgetDepartmentDefaultValues(lines,sources,planning);
  return departments.map(department=>{
    let revenue2027=0,purchases2027=0,incompleteLines=0;
    for(const line of lines.filter(item=>item.group==='salesPurchases'&&item.department===department&&(item.accountCode.startsWith('7')||item.accountCode.startsWith('6')))){
      const amount2026=sourceById.get(line.sourceAccountId??'')?.amount2026??null;
      const value=gimiBudgetAccountValue(line,amount2026,planning,defaults.get(line.id)??null);
      if(value===null){incompleteLines+=1;continue;}
      if(line.accountCode.startsWith('7'))revenue2027+=value;
      else purchases2027+=value;
    }
    const grossMargin2027=revenue2027+purchases2027;
    return {department,revenue2027,purchases2027,grossMargin2027,grossMarginRate:revenue2027===0?null:grossMargin2027/revenue2027,incompleteLines};
  });
}

export function gimiBudgetAccountTotals2027(salesPurchases:GimiBudgetAccountSourceReport,operating:GimiBudgetAccountSourceReport,planning:GimiBudgetAccountPlanning):GimiBudgetAccountTotals2027{
  const salesLines=gimiBudgetAccountLines(salesPurchases,planning),operatingLines=gimiBudgetAccountLines(operating,planning);
  const salesSourceById=new Map(salesPurchases.accounts.map(source=>[source.id,source]));
  const operatingSourceById=new Map(operating.accounts.map(source=>[source.id,source]));
  const defaults=gimiBudgetDepartmentDefaultValues(salesLines,salesPurchases.accounts,planning);
  let revenue=0,merchandise=0,subcontracting=0,services=0,vehicles=0,vehicles2026=0,rent=0,operatingNet=0,incompleteSalesPurchases=0,incompleteOperating=0,incompleteRevenue=false;
  for(const line of salesLines){
    if(!/^(60|7)/.test(line.accountCode))continue;
    const amount2026=salesSourceById.get(line.sourceAccountId??'')?.amount2026??null;
    const value=gimiBudgetAccountValue(line,amount2026,planning,defaults.get(line.id)??null);
    if(value===null){incompleteSalesPurchases+=1;if(line.accountCode.startsWith('7'))incompleteRevenue=true;continue;}
    if(line.accountCode.startsWith('7'))revenue+=value;
    else if(line.accountCode.startsWith('603'))subcontracting+=value;
    else merchandise+=value;
  }
  const revenue2026=salesPurchases.accounts.filter(source=>/^(70|71)/.test(source.code)).reduce<number|null>((total,source)=>total===null||source.amount2026===null?null:total+source.amount2026,0);
  const revenueFactor=incompleteRevenue||revenue2026===null||revenue2026===0?null:revenue/revenue2026;
  let vehicles2025=0,rent2025=0;
  for(const line of operatingLines){
    if(!/^(61|64|74)/.test(line.accountCode))continue;
    const amount2026=operatingSourceById.get(line.sourceAccountId??'')?.amount2026??null;
    const categoryRate=planning.categoryRates[line.category];
    const defaultValue=amount2026===null||categoryRate===null?null:amount2026*(1+categoryRate);
    const revenueGrowthValue=amount2026===null||revenueFactor===null?null:amount2026*revenueFactor;
    const value=gimiBudgetAccountValue(line,amount2026,planning,defaultValue,revenueGrowthValue);
    const amount2025=operatingSourceById.get(line.sourceAccountId??'')?.amount2025;
    if(amount2025!==null&&amount2025!==undefined){
      if(line.accountCode.startsWith('61')&&line.category==='vehicles')vehicles2025+=amount2025;
      if(line.accountCode.startsWith('61')&&line.category==='rent')rent2025+=amount2025;
    }
    if(value===null){incompleteOperating+=1;continue;}
    if(line.accountCode.startsWith('61')){
      if(line.category==='rent')rent+=value;
      else if(line.category==='vehicles'){
        vehicles+=value;
        const sourceAmount=operatingSourceById.get(line.sourceAccountId??'')?.amount2026;
        if(sourceAmount!==null&&sourceAmount!==undefined)vehicles2026+=sourceAmount;
      }
      else services+=value;
    }else operatingNet+=value;
  }
  return {revenue,merchandise,subcontracting,services,vehicles,vehicles2026,rent,operatingNet,incompleteSalesPurchases,incompleteOperating,history2025:{vehicles:vehicles2025,rent:rent2025}};
}
