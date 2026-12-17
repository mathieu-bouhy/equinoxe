import { expect, test } from 'bun:test';
import { gimiBudgetAccountPlanningDefaults, gimiBudgetAccountTotals2027, gimiBudgetAccountValue, gimiBudgetDepartmentDefaultValues, gimiBudgetDepartmentSummaries, gimiBudgetSbdHistoryAnalysis, type GimiBudgetAccountAssumption, type GimiBudgetAccountSourceLine, type GimiBudgetAccountSourceReport } from '@equinoxe/shared';
import type { OdooConnector } from '../connectors/odoo';
import { loadGimiBudgetAccounts, suggestGimiBudgetCategory, suggestGimiBudgetDepartment, suggestGimiBudgetSalesSubcategory } from '../services/gimi-budget-accounts';

test('le budget lit uniquement les comptes actifs avec les libellés français Odoo',async()=>{
  const calls:unknown[]=[];
  const connector={
    getProfitLossAccounts:async(options:unknown)=>{calls.push(options);return [
      {id:'60',code:'600100',label:'Matériel détection incendie'},
      {id:'70',code:'700008',label:'Contrat entretien incendie'},
      {id:'61',code:'610001',label:'Loyers immeubles'},
      {id:'618000',code:'618000',label:'Rémunérations des administrateurs et gérants'},
      {id:'62',code:'620200',label:'Rémunérations'},
    ];},
    getProfitLossAccountMonths:async(ids:string[],years:number[],through:string)=>{calls.push([ids,years,through]);return ids.map(id=>({accountId:id,values:id==='60'?{'2025-12':-900,'2026-10':-1000}:{'2025-12':1200,'2026-10':2000}}));},
  } as unknown as OdooConnector;
  const report=await loadGimiBudgetAccounts(connector,'2026-10','salesPurchases');
  expect(calls[0]).toEqual({activeOnly:true,language:'fr_BE'});
  expect(calls[1]).toEqual([['60','70'],[2025,2026],'2026-10-31']);
  expect(report.accounts.map(row=>[row.code,row.amount2025,row.amount2026])).toEqual([['700008',1200,2400],['600100',-900,-1200]]);
  expect(report.accounts[0].suggestedDepartment).toBe('fireMaintenance');
  const operating=await loadGimiBudgetAccounts(connector,'2026-10','operating');
  expect(operating.accounts.map(row=>row.code)).toEqual(['610001']);
  expect(calls[3]).toEqual([['61'],[2025,2026],'2026-10-31']);
});

test('les catégories fournies servent de suggestions modifiables',()=>{
  expect(suggestGimiBudgetDepartment('700052','Installation LED')).toBe('led');
  expect(suggestGimiBudgetDepartment('700039','Fourniture caméras')).toBe('intrusion');
  expect(suggestGimiBudgetSalesSubcategory('700008','Contrat entretien incendie')).toBe('contract');
  expect(suggestGimiBudgetSalesSubcategory('603001','Sous-traitance intrusion')).toBe('subcontracting');
  expect(suggestGimiBudgetCategory('610001','Loyers immeubles')).toBe('rent');
  expect(suggestGimiBudgetCategory('610022','Loyer BMW I4')).toBe('vehicles');
  expect(suggestGimiBudgetCategory('612000','Fournitures de bureau')).toBe('other');
  expect(suggestGimiBudgetCategory('613120','Assurance incendie')).toBe('insurance');
  expect(suggestGimiBudgetCategory('640100','Taxes communales')).toBe('taxes');
  expect(suggestGimiBudgetCategory('740000','Subsides d’exploitation')).toBe('subsidies');
});

test('le calcul 2027 conserve les signes et refuse les hypothèses incomplètes',()=>{
  const planning=gimiBudgetAccountPlanningDefaults(),base:GimiBudgetAccountAssumption={id:'1',sourceAccountId:'1',accountCode:'610001',accountLabel:'Loyer',group:'operating',department:'other',subcategory:'other',category:'rent',method:'indexation',indexationRate:.03,absolute2027:null,exceptionAmount2027:null,note:'',manual:false};
  expect(gimiBudgetAccountValue(base,-1000,planning)).toBe(-1030);
  expect(gimiBudgetAccountValue({...base,indexationRate:null},-1000,planning)).toBeNull();
  expect(gimiBudgetAccountValue({...base,method:'absolute',absolute2027:1200},-1000,planning)).toBe(-1200);
  expect(gimiBudgetAccountValue({...base,accountCode:'740000',method:'absolute',absolute2027:1200},1000,planning)).toBe(1200);
  expect(gimiBudgetAccountValue({...base,method:'notRenewed'},-1000,planning)).toBe(0);
  const generalDefault=-1080;
  expect(gimiBudgetAccountValue({...base,method:'category',indexationRate:null},-1000,planning,generalDefault)).toBe(-1080);
  expect(gimiBudgetAccountValue({...base,method:'growth',indexationRate:.05},-1000,planning,generalDefault)).toBe(-1050);
  expect(gimiBudgetAccountValue({...base,method:'revenueGrowth'},-1000,planning,generalDefault,-1094)).toBe(-1094);
  expect(gimiBudgetAccountValue({...base,method:'exception',exceptionAmount2027:-100},-1000,planning,generalDefault)).toBe(-1180);
  const revenue={...base,accountCode:'700001',group:'salesPurchases' as const,department:'fireInstallation' as const,method:'department' as const,indexationRate:null};
  expect(gimiBudgetAccountValue(revenue,1000,planning,1120)).toBe(1120);
  expect(gimiBudgetAccountValue({...revenue,method:'growth',indexationRate:-.05},1000,planning,1120)).toBe(950);
  expect(gimiBudgetAccountValue({...revenue,method:'exception',exceptionAmount2027:100},1000,planning,1120)).toBe(1220);
  expect(gimiBudgetAccountValue({...revenue,method:'exception',exceptionAmount2027:-200},1000,planning,1120)).toBe(920);
});

test('les hypothèses départementales calculent le CA puis répartissent les achats selon le poids 2026',()=>{
  const planning=gimiBudgetAccountPlanningDefaults();planning.departmentRates.fireInstallation=.10;planning.departmentPurchaseRates.fireInstallation=.25;
  const line=(id:string,accountCode:string):GimiBudgetAccountAssumption=>({id,sourceAccountId:id,accountCode,accountLabel:id,group:'salesPurchases',department:'fireInstallation',subcategory:'other',category:'other',method:'department',indexationRate:null,absolute2027:null,exceptionAmount2027:null,note:'',manual:false});
  const lines=[line('revenue','700001'),line('purchase-a','600001'),line('purchase-b','600002')];
  const source=(id:string,code:string,amount2026:number):GimiBudgetAccountSourceLine=>({id,code,label:id,group:'salesPurchases',suggestedDepartment:'fireInstallation',suggestedSubcategory:'other',suggestedCategory:'other',amount2025:null,amount2026});
  const sources=[source('revenue','700001',1000),source('purchase-a','600001',-200),source('purchase-b','600002',-100)];
  const values=gimiBudgetDepartmentDefaultValues(lines,sources,planning);
  expect(values.get('revenue')).toBeCloseTo(1100,8);
  expect(values.get('purchase-a')).toBeCloseTo(-183.333333,5);
  expect(values.get('purchase-b')).toBeCloseTo(-91.666667,5);
  planning.departmentPurchaseRates.fireInstallation=null;
  const growthFallback=gimiBudgetDepartmentDefaultValues(lines,sources,planning);
  expect(growthFallback.get('purchase-a')).toBeCloseTo(-220,8);
});

test('le ratio achats sur CA fixe exactement le total des comptes 60 et conserve le signe des variations de stock',()=>{
  const planning=gimiBudgetAccountPlanningDefaults();planning.departmentRates.fireInstallation=.20;planning.departmentPurchaseRates.fireInstallation=.34;
  const line=(id:string,accountCode:string):GimiBudgetAccountAssumption=>({id,sourceAccountId:id,accountCode,accountLabel:id,group:'salesPurchases',department:'fireInstallation',subcategory:'other',category:'other',method:'department',indexationRate:null,absolute2027:null,exceptionAmount2027:null,note:'',manual:false});
  const lines=[line('revenue','700001'),line('purchase','600001'),line('stock','609400')];
  const source=(id:string,code:string,amount2026:number):GimiBudgetAccountSourceLine=>({id,code,label:id,group:'salesPurchases',suggestedDepartment:'fireInstallation',suggestedSubcategory:'other',suggestedCategory:'other',amount2025:null,amount2026});
  const sources=[source('revenue','700001',5_000_000/1.2),source('purchase','600001',-2_000_000),source('stock','609400',300_000)];
  const values=gimiBudgetDepartmentDefaultValues(lines,sources,planning);
  expect(values.get('revenue')).toBeCloseTo(5_000_000,5);
  expect(values.get('stock')).toBeGreaterThan(0);
  expect((values.get('purchase')??0)+(values.get('stock')??0)).toBeCloseTo(-1_700_000,5);
});

test('la synthèse départementale additionne les comptes 7 et 6 après hypothèses et exceptions',()=>{
  const planning=gimiBudgetAccountPlanningDefaults();planning.departmentRates.fireInstallation=.20;planning.departmentPurchaseRates.fireInstallation=.34;
  const line=(id:string,accountCode:string):GimiBudgetAccountAssumption=>({id,sourceAccountId:id,accountCode,accountLabel:id,group:'salesPurchases',department:'fireInstallation',subcategory:'other',category:'other',method:'department',indexationRate:null,absolute2027:null,exceptionAmount2027:null,note:'',manual:false});
  const revenue=line('revenue','700001'),purchase=line('purchase','600001'),exception={...line('exception','600002'),method:'exception' as const,exceptionAmount2027:-50_000};
  const source=(id:string,code:string,amount2026:number):GimiBudgetAccountSourceLine=>({id,code,label:id,group:'salesPurchases',suggestedDepartment:'fireInstallation',suggestedSubcategory:'other',suggestedCategory:'other',amount2025:null,amount2026});
  const summary=gimiBudgetDepartmentSummaries([revenue,purchase,exception],[source('revenue','700001',1_000_000),source('purchase','600001',-300_000),source('exception','600002',-100_000)],planning)[0];
  expect(summary.revenue2027).toBeCloseTo(1_200_000,5);
  expect(summary.purchases2027).toBeCloseTo(-458_000,5);
  expect(summary.grossMargin2027).toBeCloseTo(742_000,5);
  expect(summary.grossMarginRate).toBeCloseTo(.618333,5);
  expect(summary.incompleteLines).toBe(0);
});

test('les totaux 2027 réconcilient les onglets 70/60 et 61/64/74',()=>{
  const planning=gimiBudgetAccountPlanningDefaults();planning.departmentRates.fireInstallation=.10;planning.departmentPurchaseRates.fireInstallation=.25;
  planning.categoryRates.rent=.03;planning.categoryRates.fees=.05;planning.categoryRates.vehicles=0;planning.categoryRates.taxes=.10;planning.categoryRates.operatingIncome=.02;
  const source=(id:string,code:string,amount2026:number,group:'salesPurchases'|'operating',category:'rent'|'fees'|'vehicles'|'taxes'|'operatingIncome'|'other'='other'):GimiBudgetAccountSourceLine=>({id,code,label:id,group,suggestedDepartment:'fireInstallation',suggestedSubcategory:code.startsWith('603')?'subcontracting':'other',suggestedCategory:category,amount2025:null,amount2026});
  const report=(group:'salesPurchases'|'operating',accounts:GimiBudgetAccountSourceLine[]):GimiBudgetAccountSourceReport=>({group,lastClosedMonth:'2026-10',through:'2026-10-31',generatedAt:'',accounts});
  const sales=report('salesPurchases',[source('revenue','700001',1000,'salesPurchases'),source('goods','600001',-200,'salesPurchases'),source('subcontracting','603001',-100,'salesPurchases')]);
  const operating=report('operating',[source('rent','610001',-100,'operating','rent'),source('fees','611000',-200,'operating','fees'),source('vehicles','612000',-80,'operating','vehicles'),source('taxes','640000',-50,'operating','taxes'),source('income','740000',20,'operating','operatingIncome')]);
  const totals=gimiBudgetAccountTotals2027(sales,operating,planning);
  expect(totals.revenue).toBeCloseTo(1100,8);
  expect(totals.merchandise).toBeCloseTo(-183.333333,5);
  expect(totals.subcontracting).toBeCloseTo(-91.666667,5);
  expect(totals.services).toBeCloseTo(-210,8);
  expect(totals.vehicles).toBeCloseTo(-80,8);
  expect(totals.vehicles2026).toBeCloseTo(-80,8);
  expect(totals.rent).toBeCloseTo(-103,8);
  expect(totals.operatingNet).toBeCloseTo(-34.6,8);
  expect(totals.incompleteSalesPurchases+totals.incompleteOperating).toBe(0);
});

test('Suivant CA 2027 applique aux comptes 61, 64 et 74 la croissance globale calculée du CA',()=>{
  const planning=gimiBudgetAccountPlanningDefaults();planning.departmentRates.fireInstallation=.094;planning.departmentPurchaseRates.fireInstallation=.30;
  planning.lines=[{id:'fees',sourceAccountId:'fees',accountCode:'611000',accountLabel:'Honoraires',group:'operating',department:'other',subcategory:'other',category:'fees',method:'revenueGrowth',indexationRate:null,absolute2027:null,exceptionAmount2027:null,note:'',manual:false}];
  const source=(id:string,code:string,amount2026:number,group:'salesPurchases'|'operating'):GimiBudgetAccountSourceLine=>({id,code,label:id,group,suggestedDepartment:'fireInstallation',suggestedSubcategory:'other',suggestedCategory:'fees',amount2025:amount2026,amount2026});
  const report=(group:'salesPurchases'|'operating',accounts:GimiBudgetAccountSourceLine[]):GimiBudgetAccountSourceReport=>({group,lastClosedMonth:'2026-10',through:'2026-10-31',generatedAt:'',accounts});
  const sales=report('salesPurchases',[source('revenue','700001',1_000_000,'salesPurchases'),source('purchase','600001',-300_000,'salesPurchases')]);
  const operating=report('operating',[source('fees','611000',-100_000,'operating')]);
  const totals=gimiBudgetAccountTotals2027(sales,operating,planning);
  expect(totals.revenue).toBe(1_094_000);
  expect(totals.services).toBeCloseTo(-109_400,8);
});

test('l’analyse SBD explique la variation 2026 hors rémunérations et voitures',()=>{
  const planning=gimiBudgetAccountPlanningDefaults();
  const source=(id:string,code:string,amount2025:number,amount2026:number,group:'salesPurchases'|'operating',category:'rent'|'fees'|'vehicles'|'operatingIncome'|'other'='other'):GimiBudgetAccountSourceLine=>({id,code,label:id,group,suggestedDepartment:'fireInstallation',suggestedSubcategory:code.startsWith('603')?'subcontracting':'other',suggestedCategory:category,amount2025,amount2026});
  const report=(group:'salesPurchases'|'operating',accounts:GimiBudgetAccountSourceLine[]):GimiBudgetAccountSourceReport=>({group,lastClosedMonth:'2026-10',through:'2026-10-31',generatedAt:'',accounts});
  const sales=report('salesPurchases',[source('revenue','700001',1_000,1_200,'salesPurchases'),source('subcontracting','603001',-100,-120,'salesPurchases')]);
  const operating=report('operating',[source('rent','610001',-100,-110,'operating','rent'),source('fees','611000',-200,-250,'operating','fees'),source('vehicles','612000',-80,-100,'operating','vehicles'),source('income','740000',20,30,'operating','operatingIncome')]);
  const analysis=gimiBudgetSbdHistoryAnalysis(sales,operating,planning);
  expect(analysis.total2025).toBe(380);
  expect(analysis.total2026).toBe(450);
  expect(analysis.delta).toBe(70);
  expect(analysis.ratio2025).toBeCloseTo(.38,8);
  expect(analysis.ratio2026).toBeCloseTo(.375,8);
  expect(analysis.rows.find(row=>row.category==='fees')?.delta).toBe(50);
  expect(analysis.rows.some(row=>row.category==='vehicles')).toBe(false);
});
