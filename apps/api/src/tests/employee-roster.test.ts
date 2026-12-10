import { expect, test } from 'bun:test';
import type { EmployeeAnalyticAllocation } from '@equinoxe/shared';
import { upsertPaulineDuquenne } from '../services/employee-roster';

const context={companyId:'gimi',sourceDocumentId:'listing-2026',analyticAllocationCodeId:'chiffre-affaires',now:'2026-12-09T12:00:00.000Z'};

test('ajoute Pauline Duquenne avec les coûts et la CP du listing 2026',()=>{
  const result=upsertPaulineDuquenne([],context);
  expect(result.created).toBe(true);
  expect(result.employees).toHaveLength(1);
  expect(result.employee).toMatchObject({
    fullName:'Pauline Duquenne',
    sourceSheet:'2026',
    sourceRow:30,
    entryDate:'2026-03-09T00:00:00.000Z',
    function:'Magasinier',
    employmentType:'employee',
    annualSalaryCost:23839,
    annualCarCost:728,
    jointCommittee:'cp200',
    analyticAllocationCodeId:'chiffre-affaires',
  });
});

test('met à jour Pauline sans doublon et conserve son affectation analytique existante',()=>{
  const existing=upsertPaulineDuquenne([],context).employee;
  const stale:EmployeeAnalyticAllocation={...existing,annualSalaryCost:1,analyticAllocationCodeId:'affectation-manuelle',createdAt:'2026-01-01T00:00:00.000Z'};
  const result=upsertPaulineDuquenne([stale],{...context,now:'2026-12-10T12:00:00.000Z'});
  expect(result.created).toBe(false);
  expect(result.employees).toHaveLength(1);
  expect(result.employee.annualSalaryCost).toBe(23839);
  expect(result.employee.analyticAllocationCodeId).toBe('affectation-manuelle');
  expect(result.employee.createdAt).toBe('2026-01-01T00:00:00.000Z');
});
