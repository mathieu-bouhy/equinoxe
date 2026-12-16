import { annualCarLeaseCost, bajomaAnnualCharge, buildingAnnualRent, employeeDepartureAdjustmentSummary, employeeSalaryIndexationSummary, gimiBudgetScenarioYears, gimiBudgetYears, hiringAnnualCost, salaryIncreaseAnnualCost, type EmployeeAnalyticAllocation, type GimiBudgetAccountTotals2027, type GimiBudgetPlan, type GimiBudgetProjection, type GimiBudgetProjectionLine, type GimiBudgetYear, type ProfitLossReport } from '@equinoxe/shared';

type PrivateCompensationPoint={ebitda:number;compensation:number};

// Donnée confidentielle : elle reste volontairement côté API et n'est jamais
// renvoyée au navigateur, même dans la réponse détaillée du budget.
const privateCompensationSchedule:PrivateCompensationPoint[]=[
  [0,140000],[100000,140000],[200000,140000],[300000,140000],[400000,140000],[500000,140000],[600000,140000],
  [700000,147857],[800000,155714],[900000,163571],[1000000,171429],[1100000,179286],[1200000,187143],[1300000,195000],
  [1400000,202857],[1500000,210714],[1600000,218571],[1700000,226429],[1800000,234286],[1900000,242143],[2000000,250000],
  [2100000,257857],[2200000,265714],[2300000,273571],[2400000,281429],[2500000,289286],[2600000,297143],[2700000,305000],
].map(([ebitda,compensation])=>({ebitda,compensation}));

export interface GimiBudgetProjectionBaseline {
  revenue:number;merchandise:number;subcontracting:number;servicesExcludingBuildingAndPrivateFlow:number;
  building:number;privateFlow:number;payroll:number;operatingNet:number;depreciation:number;financial:number;
}

export interface GimiBudgetHistorical2025 {
  revenue:number;merchandise:number;subcontracting:number;services:number;building:number;payroll:number;
  vehicles:number;operatingNet:number;depreciation:number;financial:number;tax:number;
}

const reference2026:GimiBudgetProjectionBaseline={
  revenue:8_012_000,merchandise:-2_724_000,subcontracting:-400_000,
  servicesExcludingBuildingAndPrivateFlow:-622_000,building:-145_000,privateFlow:-265_000,
  payroll:-2_125_000,operatingNet:160_000,depreciation:-190_000,financial:38_000,
};

export function gimiBudgetBaselineFromProfitLoss(report:ProfitLossReport):GimiBudgetProjectionBaseline|null{
  const value=(label:string)=>report.lines.find(line=>line.label===label)?.values['2026'];
  const revenue=value("Chiffre d’affaires"),merchandise=value('Marchandises'),subcontracting=value('Sous-traitance'),services=value('Services et biens divers'),payroll=value('Personnel'),charges=value("Charges d’exploitation"),products=value("Produits d’exploitation"),depreciation=value('Amortissements'),financial=value('Financier');
  if([revenue,merchandise,subcontracting,services,payroll,charges,products,depreciation,financial].some(item=>item===undefined))return null;
  return {revenue:revenue!,merchandise:merchandise!,subcontracting:subcontracting!,servicesExcludingBuildingAndPrivateFlow:services!-reference2026.building-reference2026.privateFlow,building:reference2026.building,privateFlow:reference2026.privateFlow,payroll:payroll!,operatingNet:charges!+products!,depreciation:depreciation!,financial:financial!};
}

export function gimiBudgetHistorical2025FromProfitLoss(report:ProfitLossReport,split?:{vehicles:number;rent:number}):GimiBudgetHistorical2025|null{
  const value=(label:string)=>report.lines.find(line=>line.label===label)?.values['2025'];
  const revenue=value("Chiffre d’affaires"),merchandise=value('Marchandises'),subcontracting=value('Sous-traitance'),services=value('Services et biens divers'),payroll=value('Personnel'),charges=value("Charges d’exploitation"),products=value("Produits d’exploitation"),depreciation=value('Amortissements'),financial=value('Financier'),tax=value('Impôts');
  if([revenue,merchandise,subcontracting,services,payroll,charges,products,depreciation,financial,tax].some(item=>item===undefined)||!split)return null;
  return {revenue:revenue!,merchandise:merchandise!,subcontracting:subcontracting!,services:services!-split.rent-split.vehicles,building:split.rent,payroll:payroll!,vehicles:split.vehicles,operatingNet:charges!+products!,depreciation:depreciation!,financial:financial!,tax:tax!};
}

const privateCompensation=(ebitda:number)=>{
  const points=privateCompensationSchedule;
  if(ebitda<=points[0].ebitda)return points[0].compensation;
  const last=points[points.length-1];if(ebitda>=last.ebitda)return last.compensation;
  const upper=points.find(point=>point.ebitda>=ebitda)!,lower=points[points.indexOf(upper)-1];
  const fraction=(ebitda-lower.ebitda)/(upper.ebitda-lower.ebitda);
  return lower.compensation+(upper.compensation-lower.compensation)*fraction;
};

const line=(key:string,label:string,kind:GimiBudgetProjectionLine['kind']='amount',emphasis?:GimiBudgetProjectionLine['emphasis'],hidden=false):GimiBudgetProjectionLine=>({key,label,kind,emphasis,hidden,values:{}});

export function buildGimiBudgetProjection(plan:GimiBudgetPlan,options?:{baseline?:GimiBudgetProjectionBaseline;historical2025?:GimiBudgetHistorical2025|null;source?:GimiBudgetProjection['source'];accountTotals?:GimiBudgetAccountTotals2027;employees?:EmployeeAnalyticAllocation[]}):GimiBudgetProjection{
  const base=options?.baseline??reference2026,source=options?.source??'budget2026Reference';
  const years=[2025,2026,...gimiBudgetYears],scenario=plan.scenarios[plan.selectedScenario],lines=[
    line('revenue',"Chiffre d'affaires",'amount','total'),
    line('purchases','Marchandises et achats','amount',undefined,true),
    line('merchandise','Marchandises et achats'),
    line('grossMargin','Marge brute','amount','total'),line('grossMarginRate','% marge brute','percentage'),
    line('subcontracting','Sous-traitance'),line('subcontractingRate','% sous-traitance','percentage'),
    line('services','Services et biens divers hors bâtiment'),line('servicesRate','% services et biens divers','percentage'),line('building','Frais bâtiment'),line('buildingRate','% frais bâtiment','percentage'),
    line('payroll','Rémunérations, charges sociales et pensions'),line('payrollRate','% rémunérations','percentage'),line('vehicles','Frais de voitures'),line('vehiclesRate','% frais de voitures','percentage'),line('operatingNet','Produits - charges d’exploitation'),line('operatingNetRate','% produits - charges d’exploitation','percentage'),
    line('ebitda','EBITDA','amount','result'),line('ebitdaRate','% EBITDA','percentage'),
    line('depreciation','Amortissements'),line('operatingResult','Résultat d’exploitation','amount','subtotal'),
    line('financial','Produits - charges financières'),line('preTax','Résultat net avant impôts','amount','total'),
    line('tax','Impôts (25 %)'),line('netResult','Résultat net après impôts','amount','result'),
    line('operatingCashFlow','Cash-flow opérationnel avant BFR','amount','total'),
  ];
  const values=(key:string)=>lines.find(item=>item.key===key)!.values;
  const set=(key:string,year:number,value:number)=>{values(key)[String(year)]=value;};
  for(const item of lines)item.values['2025']=null;
  const costRate=(amount:number,revenue:number)=>revenue===0?0:-amount/revenue;
  const baseVehicles=options?.accountTotals?.vehicles2026??0;
  const basePurchases=base.merchandise+base.subcontracting,baseGross=base.revenue+base.merchandise,baseServices=base.servicesExcludingBuildingAndPrivateFlow+base.privateFlow-baseVehicles;
  const baseEbitda=baseGross+base.subcontracting+baseServices+baseVehicles+base.building+base.payroll+base.operatingNet;
  const baseOperating=baseEbitda+base.depreciation,basePreTax=baseOperating+base.financial,baseTax=-Math.max(0,basePreTax)*.25,baseNet=basePreTax+baseTax;
  const baseValues:Record<string,number>={revenue:base.revenue,purchases:basePurchases,merchandise:base.merchandise,subcontracting:base.subcontracting,subcontractingRate:costRate(base.subcontracting,base.revenue),grossMargin:baseGross,grossMarginRate:baseGross/base.revenue,services:baseServices,servicesRate:costRate(baseServices,base.revenue),building:base.building,buildingRate:costRate(base.building,base.revenue),payroll:base.payroll,payrollRate:costRate(base.payroll,base.revenue),vehicles:baseVehicles,vehiclesRate:costRate(baseVehicles,base.revenue),operatingNet:base.operatingNet,operatingNetRate:costRate(base.operatingNet,base.revenue),ebitda:baseEbitda,ebitdaRate:baseEbitda/base.revenue,depreciation:base.depreciation,operatingResult:baseOperating,financial:base.financial,preTax:basePreTax,tax:baseTax,netResult:baseNet,operatingCashFlow:baseNet-base.depreciation};
  for(const [key,value] of Object.entries(baseValues))set(key,2026,value);

  if(options?.historical2025){
    const history=options.historical2025,grossMargin=history.revenue+history.merchandise,ebitda=grossMargin+history.subcontracting+history.services+history.building+history.payroll+history.vehicles+history.operatingNet,operatingResult=ebitda+history.depreciation,preTax=operatingResult+history.financial,netResult=preTax+history.tax;
    const historicalValues:Record<string,number>={revenue:history.revenue,purchases:history.merchandise+history.subcontracting,merchandise:history.merchandise,grossMargin,grossMarginRate:history.revenue===0?0:grossMargin/history.revenue,subcontracting:history.subcontracting,subcontractingRate:costRate(history.subcontracting,history.revenue),services:history.services,servicesRate:costRate(history.services,history.revenue),building:history.building,buildingRate:costRate(history.building,history.revenue),payroll:history.payroll,payrollRate:costRate(history.payroll,history.revenue),vehicles:history.vehicles,vehiclesRate:costRate(history.vehicles,history.revenue),operatingNet:history.operatingNet,operatingNetRate:costRate(history.operatingNet,history.revenue),ebitda,ebitdaRate:history.revenue===0?0:ebitda/history.revenue,depreciation:history.depreciation,operatingResult,financial:history.financial,preTax,tax:history.tax,netResult,operatingCashFlow:netResult-history.depreciation};
    for(const [key,value] of Object.entries(historicalValues))set(key,2025,value);
  }

  const projectYear=(year:number,revenue:number,merchandise:number,subcontracting:number,services:number,building:number,payroll:number,vehicles:number,operatingNet:number,depreciation:number,financial:number)=>{
    const purchases=merchandise+subcontracting,grossMargin=revenue+merchandise,ebitda=grossMargin+subcontracting+services+building+payroll+vehicles+operatingNet;
    const operatingResult=ebitda+depreciation,preTax=operatingResult+financial,tax=-Math.max(0,preTax)*.25,netResult=preTax+tax;
    const projected:Record<string,number>={revenue,purchases,merchandise,subcontracting,subcontractingRate:costRate(subcontracting,revenue),grossMargin,grossMarginRate:revenue===0?0:grossMargin/revenue,services,servicesRate:costRate(services,revenue),building,buildingRate:costRate(building,revenue),payroll,payrollRate:costRate(payroll,revenue),vehicles,vehiclesRate:costRate(vehicles,revenue),operatingNet,operatingNetRate:costRate(operatingNet,revenue),ebitda,ebitdaRate:revenue===0?0:ebitda/revenue,depreciation,operatingResult,financial,preTax,tax,netResult,operatingCashFlow:netResult-depreciation};
    for(const [key,value] of Object.entries(projected))set(key,year,value);
    return projected;
  };

  const detailWarnings:string[]=[];
  let budget2027:Record<string,number>;
  if(options?.accountTotals){
    const totals=options.accountTotals;
    if(totals.incompleteSalesPurchases)detailWarnings.push(`${totals.incompleteSalesPurchases} ligne(s) des comptes 70/71/60 ne sont pas encore valorisées et sont exclues du total 2027.`);
    if(totals.incompleteOperating)detailWarnings.push(`${totals.incompleteOperating} ligne(s) des comptes 61/64/74 ne sont pas encore valorisées et sont exclues du total 2027.`);
    const salaryIndexation=employeeSalaryIndexationSummary(options.employees??[],plan.salaryIndexation,2027),departures=employeeDepartureAdjustmentSummary(options.employees??[],2027);
    const salaryAdditions=plan.hires.reduce((sum,item)=>sum+hiringAnnualCost(item,2027,plan.salaryIndexation),0)+plan.salaryIncreases.reduce((sum,item)=>sum+salaryIncreaseAnnualCost(item,2027,plan.salaryIndexation),0);
    const carLeases=plan.hires.reduce((sum,item)=>sum+annualCarLeaseCost(item,2027,item.startDate),0)+plan.salaryIncreases.reduce((sum,item)=>sum+annualCarLeaseCost(item,2027,item.effectiveDate),0);
    if(!options.employees?.length)detailWarnings.push("Aucun employé n'est disponible dans Répartition employés ; l'indexation de la base salariale 2026 n'est pas calculée.");
    if(salaryIndexation.missingCommitteeCount)detailWarnings.push(`${salaryIndexation.missingCommitteeCount} employé(s), représentant ${Math.round(salaryIndexation.missingCommitteeBase).toLocaleString('fr-BE')} € de coût salarial annuel 2027, n'ont pas de commission paritaire et ne sont pas indexés.`);
    if(salaryIndexation.missingSalaryCount)detailWarnings.push(`${salaryIndexation.missingSalaryCount} employé(s) n'ont pas de coût salarial annuel renseigné et sont exclus du calcul d'indexation.`);
    if(salaryIndexation.missingRateCommittees.length)detailWarnings.push(`Le taux d'indexation ${salaryIndexation.missingRateCommittees.join(' / ')} n'est pas renseigné ; les salariés concernés ne sont pas indexés.`);
    if(departures.employeeCount)detailWarnings.push(`${departures.employeeCount} fin(s) de contrat en 2027 sont proratisées, mois de départ inclus, sur les coûts salaire et voiture renseignés.`);
    const services=totals.services-bajomaAnnualCharge(plan.bajoma,2027),vehicles=totals.vehicles+departures.carReduction-carLeases;
    budget2027=projectYear(2027,totals.revenue,totals.merchandise,totals.subcontracting,services,-buildingAnnualRent(plan.building,2027),base.payroll+departures.salaryReduction-salaryIndexation.indexedIncrease-salaryAdditions,vehicles,totals.operatingNet,base.depreciation,base.financial);
  }else{
    detailWarnings.push('Les comptes détaillés Odoo ne sont pas disponibles : 2027 utilise provisoirement les hypothèses globales du scénario.');
    const revenue=base.revenue*(1+(scenario.values.growth[2027]??0)),merchandise=-revenue*(scenario.values.purchasesRate[2027]??0);
    const subcontracting=-revenue*Math.abs(base.subcontracting/base.revenue),servicesBeforePrivate=-revenue*Math.abs(base.servicesExcludingBuildingAndPrivateFlow/base.revenue),building=-buildingAnnualRent(plan.building,2027),payroll=-revenue*(scenario.values.payrollRate[2027]??0),operatingNet=base.operatingNet*1.02;
    const ebitdaBeforePrivate=revenue+merchandise+subcontracting+servicesBeforePrivate+building+payroll+operatingNet;
    let confidentialCharge=privateCompensation(ebitdaBeforePrivate);
    for(let iteration=0;iteration<8;iteration++)confidentialCharge=privateCompensation(ebitdaBeforePrivate-confidentialCharge);
    budget2027=projectYear(2027,revenue,merchandise,subcontracting,servicesBeforePrivate-confidentialCharge,building,payroll,0,operatingNet,base.depreciation*(revenue/base.revenue),base.financial);
  }

  let previousRevenue=budget2027.revenue;
  const missingScenarioDrivers=new Set<string>();
  const scenarioValue=(driver:'growth'|'purchasesRate'|'servicesRate'|'payrollRate',year:GimiBudgetYear)=>{
    const direct=scenario.values[driver][year];
    if(direct!==null&&direct!==undefined)return direct;
    missingScenarioDrivers.add(`${driver}-${year}`);
    for(let fallbackYear=year-1;fallbackYear>=2028;fallbackYear--){
      const fallback=scenario.values[driver][fallbackYear as GimiBudgetYear];
      if(fallback!==null&&fallback!==undefined)return fallback;
    }
    return 0;
  };
  for(const year of gimiBudgetScenarioYears){
    const growth=scenarioValue('growth',year),revenue=previousRevenue*(1+growth),merchandise=-revenue*Math.abs(scenarioValue('purchasesRate',year));
    const subcontracting=budget2027.revenue===0?0:-revenue*Math.abs(budget2027.subcontracting/budget2027.revenue),servicePool=-revenue*Math.abs(scenarioValue('servicesRate',year)),serviceBase=Math.abs(budget2027.services)+Math.abs(budget2027.vehicles),vehicleShare=serviceBase===0?0:Math.min(1,Math.abs(budget2027.vehicles)/serviceBase),vehicles=servicePool*vehicleShare,servicesBeforePrivate=servicePool-vehicles,building=-buildingAnnualRent(plan.building,year),payroll=-revenue*Math.abs(scenarioValue('payrollRate',year)),operatingNet=budget2027.operatingNet*Math.pow(1.02,year-2027);
    const ebitdaBeforePrivate=revenue+merchandise+subcontracting+servicesBeforePrivate+vehicles+building+payroll+operatingNet;
    let confidentialCharge=privateCompensation(ebitdaBeforePrivate);
    for(let iteration=0;iteration<8;iteration++)confidentialCharge=privateCompensation(ebitdaBeforePrivate-confidentialCharge);
    projectYear(year,revenue,merchandise,subcontracting,servicesBeforePrivate-confidentialCharge,building,payroll,vehicles,operatingNet,budget2027.depreciation*(budget2027.revenue===0?1:revenue/budget2027.revenue),base.financial);
    previousRevenue=revenue;
  }
  if(missingScenarioDrivers.size)detailWarnings.push(`${missingScenarioDrivers.size} hypothèse(s) globale(s) 2028–2037 ne sont pas renseignées ; la dernière valeur disponible est prolongée provisoirement.`);
  if(!options?.historical2025)detailWarnings.push('Les chiffres clôturés 2025 ne sont pas disponibles ; la colonne 2025 reste vide.');
  const baseNote=source==='interimAnnualized'?`Base 2026 : situation comptable au ${plan.baseDate.split('-').reverse().join('/')} annualisée sur douze mois.`:'Base 2026 : référence Budget 2026 utilisée provisoirement.';
  const detailNote=options?.accountTotals?'Budget 2027 construit à partir des onglets détaillés ; scénarios globaux appliqués de 2028 à 2037.':'Budget 2027 provisoire calculé sans les onglets détaillés.';
  return {scenario:plan.selectedScenario,baseDate:plan.baseDate,source,sourceNote:`${baseNote} ${detailNote}`,detailWarnings,years,lines,generatedAt:new Date().toISOString()};
}

