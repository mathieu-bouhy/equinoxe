import { expect, test } from 'bun:test';
import { gimiBudgetPlanDefaults, hiringAnnualCost, type EmployeeAnalyticAllocation, type GimiBudgetAccountTotals2027, type GimiBudgetPlan } from '@equinoxe/shared';
import { buildGimiBudgetProjection } from '../services/gimi-budget-projection';

test('2027 vient des onglets détaillés et les scénarios commencent en 2028',()=>{
  const plan={...gimiBudgetPlanDefaults('gimi'),updatedAt:'',updatedByUserId:null} satisfies GimiBudgetPlan;
  plan.hires=[{id:'hire',count:1,function:'Technicien',department:'fireInstallation',jointCommittee:'cp200',startDate:'2027-07-01',annualSalary2027:60000,hasCompanyCar:false,annualCarLeaseBudget:null}];
  const accountTotals:GimiBudgetAccountTotals2027={revenue:9_000_000,merchandise:-2_700_000,subcontracting:-450_000,services:-700_000,vehicles:-250_000,vehicles2026:-240_000,rent:-150_000,operatingNet:175_000,incompleteSalesPurchases:0,incompleteOperating:0};
  const employee={id:'employee',companyId:'gimi',sourceDocumentId:'source',sourceSheet:'2026',sourceRow:1,firstName:'A',lastName:'B',fullName:'A B',entryDate:'2020-01-01',endDate:null,function:'Technicien',annualSalaryCost:100_000,annualCarCost:null,jointCommittee:'cp200',analyticAllocationCodeId:null,createdAt:'',updatedAt:''} satisfies EmployeeAnalyticAllocation;
  const historical2025={revenue:7_000_000,merchandise:-2_000_000,subcontracting:-350_000,services:-600_000,building:-140_000,payroll:-1_900_000,vehicles:-220_000,operatingNet:150_000,depreciation:-180_000,financial:30_000,tax:-400_000};
  const projection=buildGimiBudgetProjection(plan,{accountTotals,employees:[employee],historical2025,source:'budget2026Reference'});
  const value=(key:string,year:number)=>projection.lines.find(line=>line.key===key)!.values[String(year)];
  expect(projection.years).toEqual([2025,2026,2027,2028,2029,2030,2031,2032,2033,2034,2035,2036,2037]);
  expect(value('revenue',2025)).toBe(7_000_000);
  expect(value('revenue',2027)).toBe(9_000_000);
  expect(value('merchandise',2027)).toBe(-2_700_000);
  expect(value('subcontracting',2027)).toBe(-450_000);
  expect(value('grossMargin',2027)).toBe(6_300_000);
  expect(value('vehicles',2027)).toBe(-250_000);
  expect(value('payroll',2027)).toBeCloseTo(-2_125_000-4_170-hiringAnnualCost(plan.hires[0],2027,plan.salaryIndexation),5);
  expect(value('building',2027)).toBe(-145_000);
  expect(value('operatingNet',2027)).toBe(175_000);
  expect(value('depreciation',2027)).toBe(-190_000);
  expect(value('revenue',2028)).toBeCloseTo(9_000_000*(1+(plan.scenarios.neutral.values.growth[2028]??0)),5);
  expect(projection.sourceNote).toContain('onglets détaillés');
  expect(projection.detailWarnings).toEqual([]);
});

test('les lignes détaillées incomplètes sont signalées dans la projection',()=>{
  const plan={...gimiBudgetPlanDefaults('gimi'),updatedAt:'',updatedByUserId:null} satisfies GimiBudgetPlan;
  const accountTotals:GimiBudgetAccountTotals2027={revenue:1_000_000,merchandise:-300_000,subcontracting:-100_000,services:-100_000,vehicles:0,vehicles2026:0,rent:-50_000,operatingNet:20_000,incompleteSalesPurchases:2,incompleteOperating:3};
  const projection=buildGimiBudgetProjection(plan,{accountTotals});
  expect(projection.detailWarnings?.join(' ')).toContain('70/71/60');
  expect(projection.detailWarnings?.join(' ')).toContain('61/64/74');
});

test('une fin de contrat en juin réduit à six mois le salaire et la voiture 2027',()=>{
  const plan={...gimiBudgetPlanDefaults('gimi'),updatedAt:'',updatedByUserId:null} satisfies GimiBudgetPlan;
  const accountTotals:GimiBudgetAccountTotals2027={revenue:9_000_000,merchandise:-2_700_000,subcontracting:-450_000,services:-700_000,vehicles:-250_000,vehicles2026:-240_000,rent:-150_000,operatingNet:175_000,incompleteSalesPurchases:0,incompleteOperating:0};
  const employee={id:'jean-marc',companyId:'gimi',sourceDocumentId:'source',sourceSheet:'2026',sourceRow:1,firstName:'Jean Marc',lastName:'Chassin',fullName:'Jean Marc Chassin',entryDate:'2020-01-01',endDate:'2027-06-30',function:'Technicien',annualSalaryCost:120_000,annualCarCost:24_000,jointCommittee:'cp200',analyticAllocationCodeId:null,createdAt:'',updatedAt:''} satisfies EmployeeAnalyticAllocation;
  const projection=buildGimiBudgetProjection(plan,{accountTotals,employees:[employee]});
  const value=(key:string)=>projection.lines.find(line=>line.key===key)!.values['2027'];
  expect(value('payroll')).toBeCloseTo(-2_125_000+60_000-60_000*.0417,5);
  expect(value('vehicles')).toBe(-238_000);
  expect(projection.detailWarnings?.join(' ')).toContain('fin(s) de contrat');
});
