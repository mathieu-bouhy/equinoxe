import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { gimiBudgetPlanDefaults, type GimiBudgetAccountAssumption, type GimiBudgetAccountSourceReport, type GimiBudgetPlan } from '@equinoxe/shared';
import { GimiBudgetAccounts } from '../src/pages/GimiBudgetAccounts';

test('les comptes 70 et 60 proposent une estimation absolue qui remplace le budget 2027', () => {
  const defaults = gimiBudgetPlanDefaults('gimi');
  const absolute: GimiBudgetAccountAssumption = {
    id: 'odoo-1', sourceAccountId: '1', accountCode: '700007', accountLabel: 'Contrat maintenance incendie',
    group: 'salesPurchases', department: 'fireMaintenance', subcategory: 'contract', category: 'maintenance',
    method: 'absolute', indexationRate: null, absolute2027: 325000, exceptionAmount2027: null,
    note: 'Calcul détaillé dans le commentaire', manual: false,
  };
  const plan = {
    ...defaults,
    accountPlanning: { ...defaults.accountPlanning, lines: [absolute] },
    updatedAt: '2026-12-09T00:00:00.000Z', updatedByUserId: null,
  } as GimiBudgetPlan;
  const report: GimiBudgetAccountSourceReport = {
    group: 'salesPurchases', lastClosedMonth: '2026-10', through: '2026-10-31', generatedAt: '',
    accounts: [{ id: '1', code: '700007', label: absolute.accountLabel, group: 'salesPurchases', suggestedDepartment: 'fireMaintenance', suggestedSubcategory: 'contract', suggestedCategory: 'maintenance', amount2025: 250000, amount2026: 280000 }],
  };

  const html = renderToStaticMarkup(<GimiBudgetAccounts plan={plan} report={report} group="salesPurchases" editable loading={false} error={false} onChange={() => {}} />);

  expect(html).toContain('Estimation en absolu');
  expect(html).toContain('remplace entièrement le budget 2027 du compte');
  expect(html).toContain('Montant total 2027');
  expect(html).toContain('value="325000"');
  expect(html.replaceAll('\u202f', '').replaceAll('&nbsp;', '')).toContain('325000');
});
