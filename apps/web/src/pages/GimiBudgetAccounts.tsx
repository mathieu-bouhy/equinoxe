import { Fragment, useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  gimiBudgetAccountValue,
  gimiBudgetAccountLines,
  gimiBudgetDepartmentSummaries,
  gimiBudgetDepartmentDefaultValues,
  gimiBudgetSbdHistoryAnalysis,
  type GimiBudgetAccountAssumption,
  type GimiBudgetAccountDepartment,
  type GimiBudgetAccountGroup,
  type GimiBudgetAccountMethod,
  type GimiBudgetAccountSourceReport,
  type GimiBudgetOperatingCategory,
  type GimiBudgetPlan,
  type GimiBudgetSalesSubcategory,
  type GimiBudgetSbdHistoryCategory,
} from '@equinoxe/shared';
import { Button, Card, ErrorState, Input, LoadingState, Select } from '../components/ui';

const departmentLabels: Record<GimiBudgetAccountDepartment, string> = {
  fireInstallation: 'Installation incendie', fireMaintenance: 'Maintenance incendie',
  intrusion: 'Intrusion et contrôle d’accès', led: 'LED', other: 'Autres',
};
const departmentOrder: GimiBudgetAccountDepartment[] = ['fireInstallation', 'fireMaintenance', 'intrusion', 'led', 'other'];
const salesSubcategoryLabels: Record<GimiBudgetSalesSubcategory, string> = {
  installation: 'Installations', supply: 'Fournitures', repair: 'Dépannages',
  contract: 'Contrats et entretiens', goods: 'Marchandises', subcontracting: 'Sous-traitance',
  stockVariation: 'Variation de stock', ancillary: 'Achats accessoires', other: 'Autres',
};
const salesSubcategoryOrder: GimiBudgetSalesSubcategory[] = ['installation', 'supply', 'repair', 'contract', 'goods', 'subcontracting', 'stockVariation', 'ancillary', 'other'];
const categoryLabels: Record<GimiBudgetOperatingCategory, string> = {
  rent: 'Loyers et charges locatives', insurance: 'Assurances', energy: 'Énergie et eau',
  maintenance: 'Entretiens et réparations', fees: 'Honoraires et cotisations', vehicles: 'Véhicules',
  itTelecom: 'Informatique et télécom', marketing: 'Marketing et représentation', travel: 'Déplacements et missions',
  temporaryStaff: 'Personnel intérimaire et externe', taxes: 'Taxes d’exploitation', losses: 'Pertes et réductions de valeur',
  penalties: 'Amendes et pénalités', subsidies: 'Subsides', recoveries: 'Récupérations de charges',
  recharges: 'Refacturations', employeeContributions: 'Contributions du personnel',
  operatingIncome: 'Autres produits d’exploitation', other: 'Autres',
};
const categoryOrder = Object.keys(categoryLabels) as GimiBudgetOperatingCategory[];
const sbdCategoryLabels: Record<GimiBudgetSbdHistoryCategory, string> = { subcontracting: 'Sous-traitance', ...categoryLabels };
const money = new Intl.NumberFormat('fr-BE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const compactNumber = new Intl.NumberFormat('fr-BE', { maximumFractionDigits: 0 });
const signedCompactNumber = new Intl.NumberFormat('fr-BE', { maximumFractionDigits: 0, signDisplay: 'always' });
const formatKeur = (value: number | null, signed = false) => value === null ? '—' : `${(signed ? signedCompactNumber : compactNumber).format(value / 1_000)} kEUR`;
const formatRatio = (value: number | null, signed = false) => value === null ? '—' : `${(signed ? signedCompactNumber : compactNumber).format(value * 100)} ${signed ? 'pts' : '%'}`;

type Props = { plan: GimiBudgetPlan; report?: GimiBudgetAccountSourceReport; salesReport?: GimiBudgetAccountSourceReport; group: GimiBudgetAccountGroup; editable: boolean; loading: boolean; error: boolean; onChange: (value: GimiBudgetPlan) => void };
const methodOptions = (group: GimiBudgetAccountGroup, revenueGrowthRate: number | null): Array<[GimiBudgetAccountMethod, string]> => group === 'salesPurchases'
  ? [['department', 'Suivant hyp. département'], ['growth', 'Autre % de croissance / décroissance'], ['absolute', 'Estimation en absolu'], ['exception', 'Exception (+/− montant)']]
  : [['category', 'Suivant hyp. générale'], ['revenueGrowth', `Suivant CA 2027${revenueGrowthRate === null ? '' : ` (${(revenueGrowthRate * 100).toLocaleString('fr-BE', { maximumFractionDigits: 1 })} %)`}`], ['growth', 'Autre hypothèse de croissance / variation'], ['absolute', 'Estimation en absolu'], ['exception', 'Exception (+/− montant)']];

export function GimiBudgetAccounts({ plan, report, salesReport, group, editable, loading, error, onChange }: Props) {
  const [search, setSearch] = useState('');
  const allLines = report ? gimiBudgetAccountLines(report, plan.accountPlanning) : [];
  const sourceLines = allLines.filter(line => !line.manual);
  const manualLines = allLines.filter(line => line.manual);
  const sourceById = new Map((report?.accounts ?? []).map(line => [line.id, line]));
  const salesLines = salesReport ? gimiBudgetAccountLines(salesReport, plan.accountPlanning) : [];
  const salesDefaults = salesReport ? gimiBudgetDepartmentDefaultValues(salesLines, salesReport.accounts, plan.accountPlanning) : new Map<string, number | null>();
  const revenue2026 = salesReport ? salesReport.accounts.filter(line => /^(70|71)/.test(line.code)).reduce<number | null>((sum, line) => sum === null || line.amount2026 === null ? null : sum + line.amount2026, 0) : null;
  const revenue2027 = salesReport ? salesLines.filter(line => /^(70|71)/.test(line.accountCode)).reduce<number | null>((sum, line) => {
    const source = salesReport.accounts.find(item => item.id === line.sourceAccountId);
    const value = gimiBudgetAccountValue(line, source?.amount2026 ?? null, plan.accountPlanning, salesDefaults.get(line.id) ?? null);
    return sum === null || value === null ? null : sum + value;
  }, 0) : null;
  const revenueGrowthFactor = revenue2026 === null || revenue2026 === 0 || revenue2027 === null ? null : revenue2027 / revenue2026;
  const revenueGrowthRate = revenueGrowthFactor === null ? null : revenueGrowthFactor - 1;
  const rows = useMemo(() => [...sourceLines, ...manualLines].sort((a, b) => {
    if (group === 'salesPurchases') {
      const classOrder = (value: string) => value.startsWith('7') ? 0 : value.startsWith('60') ? 1 : 2;
      return classOrder(a.accountCode) - classOrder(b.accountCode)
        || departmentOrder.indexOf(a.department) - departmentOrder.indexOf(b.department)
        || salesSubcategoryOrder.indexOf(a.subcategory) - salesSubcategoryOrder.indexOf(b.subcategory)
        || a.accountCode.localeCompare(b.accountCode, 'fr-BE');
    }
    return a.accountCode.slice(0, 2).localeCompare(b.accountCode.slice(0, 2), 'fr-BE')
      || categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category)
      || a.accountCode.localeCompare(b.accountCode, 'fr-BE');
  }), [sourceLines, manualLines, group]);
  const visible = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase('fr-BE');
    return needle ? rows.filter(line => `${line.accountCode} ${line.accountLabel} ${line.note}`.toLocaleLowerCase('fr-BE').includes(needle)) : rows;
  }, [rows, search]);

  const upsert = (line: GimiBudgetAccountAssumption, patch: Partial<GimiBudgetAccountAssumption>) => {
    const next = { ...line, ...patch };
    const matches = (item: GimiBudgetAccountAssumption) => item.id === line.id || Boolean(line.sourceAccountId) && item.sourceAccountId === line.sourceAccountId;
    const lines = plan.accountPlanning.lines.some(matches) ? plan.accountPlanning.lines.map(item => matches(item) ? next : item) : [...plan.accountPlanning.lines, next];
    onChange({ ...plan, accountPlanning: { ...plan.accountPlanning, lines } });
  };
  const remove = (id: string) => onChange({ ...plan, accountPlanning: { ...plan.accountPlanning, lines: plan.accountPlanning.lines.filter(line => line.id !== id) } });
  const add = () => onChange({ ...plan, accountPlanning: { ...plan.accountPlanning, lines: [...plan.accountPlanning.lines, {
    id: crypto.randomUUID(), sourceAccountId: null, accountCode: '', accountLabel: 'Nouveau poste', group,
    department: 'other', subcategory: 'other', category: 'other', method: 'exception', indexationRate: null,
    absolute2027: null, exceptionAmount2027: null, note: '', manual: true,
  }] } });
  const updateDepartmentRate = (key: GimiBudgetAccountDepartment, value: number | null) => onChange({ ...plan, accountPlanning: { ...plan.accountPlanning, departmentRates: { ...plan.accountPlanning.departmentRates, [key]: value } } });
  const updateDepartmentPurchaseRate = (key: GimiBudgetAccountDepartment, value: number | null) => onChange({ ...plan, accountPlanning: { ...plan.accountPlanning, departmentPurchaseRates: { ...plan.accountPlanning.departmentPurchaseRates, [key]: value } } });
  const updateCategoryRate = (key: GimiBudgetOperatingCategory, value: number | null) => onChange({ ...plan, accountPlanning: { ...plan.accountPlanning, categoryRates: { ...plan.accountPlanning.categoryRates, [key]: value } } });
  const departmentStats = useMemo(() => Object.fromEntries(departmentOrder.map(department => {
    const departmentRows = sourceLines.filter(line => line.department === department);
    const revenue2026 = departmentRows.filter(line => line.accountCode.startsWith('7')).reduce((sum, line) => sum + (sourceById.get(line.sourceAccountId ?? '')?.amount2026 ?? 0), 0);
    const purchases2026 = departmentRows.filter(line => line.accountCode.startsWith('6')).reduce((sum, line) => sum + (sourceById.get(line.sourceAccountId ?? '')?.amount2026 ?? 0), 0);
    return [department, { revenue2026, purchases2026, purchaseRate2026: revenue2026 > 0 ? Math.abs(purchases2026) / revenue2026 : null }];
  })) as Record<GimiBudgetAccountDepartment, { revenue2026: number; purchases2026: number; purchaseRate2026: number | null }>, [sourceLines, sourceById]);
  const departmentDefaults = useMemo(() => group === 'salesPurchases' ? gimiBudgetDepartmentDefaultValues(sourceLines, report?.accounts ?? [], plan.accountPlanning) : new Map<string, number | null>(), [group, sourceLines, report?.accounts, plan.accountPlanning]);
  const departmentBudgetStats = useMemo(() => Object.fromEntries(departmentOrder.map(department => {
    const departmentRows = sourceLines.filter(line => line.department === department && !line.manual);
    const revenueValues = departmentRows.filter(line => line.accountCode.startsWith('7')).map(line => departmentDefaults.get(line.id) ?? null);
    const revenue2027 = revenueValues.some(value => value === null) ? null : revenueValues.reduce<number>((sum, value) => sum + (value ?? 0), 0);
    const purchaseRate = plan.accountPlanning.departmentPurchaseRates[department];
    const purchases2027 = revenue2027 === null || purchaseRate === null ? null : -Math.abs(revenue2027) * purchaseRate;
    return [department, { revenue2027, purchases2027, grossMargin2027: revenue2027 === null || purchases2027 === null ? null : revenue2027 + purchases2027 }];
  })) as Record<GimiBudgetAccountDepartment, { revenue2027: number | null; purchases2027: number | null; grossMargin2027: number | null }>, [sourceLines, departmentDefaults, plan.accountPlanning.departmentPurchaseRates]);
  const defaultValue = (line: GimiBudgetAccountAssumption, amount2026: number | null) => group === 'salesPurchases'
    ? departmentDefaults.get(line.id)
    : amount2026 === null || plan.accountPlanning.categoryRates[line.category] === null ? null : amount2026 * (1 + plan.accountPlanning.categoryRates[line.category]!);
  const revenueGrowthValue = (amount2026: number | null) => amount2026 === null || revenueGrowthFactor === null ? null : amount2026 * revenueGrowthFactor;
  const departmentSummaries = useMemo(() => group === 'salesPurchases'
    ? gimiBudgetDepartmentSummaries(rows, report?.accounts ?? [], plan.accountPlanning)
    : [], [group, rows, report?.accounts, plan.accountPlanning]);
  const totalSummary = useMemo(() => {
    const revenue2027 = departmentSummaries.reduce((sum, item) => sum + item.revenue2027, 0);
    const purchases2027 = departmentSummaries.reduce((sum, item) => sum + item.purchases2027, 0);
    const grossMargin2027 = revenue2027 + purchases2027;
    return { revenue2027, purchases2027, grossMargin2027, grossMarginRate: revenue2027 === 0 ? null : grossMargin2027 / revenue2027, incompleteLines: departmentSummaries.reduce((sum, item) => sum + item.incompleteLines, 0) };
  }, [departmentSummaries]);
  const completed = rows.filter(line => {
    const amount2026 = sourceById.get(line.sourceAccountId ?? '')?.amount2026 ?? null;
    return gimiBudgetAccountValue(line, amount2026, plan.accountPlanning, defaultValue(line, amount2026), revenueGrowthValue(amount2026)) !== null;
  }).length;
  const sbdHistory = useMemo(() => group === 'operating' && report && salesReport
    ? gimiBudgetSbdHistoryAnalysis(salesReport, report, plan.accountPlanning)
    : null, [group, report, salesReport, plan.accountPlanning]);
  const sbdChart = useMemo(() => {
    if (!sbdHistory) return [];
    const complete = sbdHistory.rows.filter(row => row.delta !== null).sort((a, b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0));
    const top = complete.slice(0, 6).map(row => ({
      name: sbdCategoryLabels[row.category],
      cost2025: (row.cost2025 ?? 0) / 1_000,
      cost2026: (row.cost2026 ?? 0) / 1_000,
      delta: (row.delta ?? 0) / 1_000,
    }));
    if (complete.length > 6) {
      const remainder = complete.slice(6).reduce((total, row) => ({
        cost2025: total.cost2025 + (row.cost2025 ?? 0) / 1_000,
        cost2026: total.cost2026 + (row.cost2026 ?? 0) / 1_000,
        delta: total.delta + (row.delta ?? 0) / 1_000,
      }), { cost2025: 0, cost2026: 0, delta: 0 });
      top.push({ name: 'Autres postes', ...remainder });
    }
    return top;
  }, [sbdHistory]);
  const sbdRisingDrivers = useMemo(() => sbdHistory?.rows.filter(row => (row.delta ?? 0) > 0).sort((a, b) => (b.delta ?? 0) - (a.delta ?? 0)) ?? [], [sbdHistory]);

  if (loading) return <LoadingState />;
  if (error || !report) return <ErrorState message="Impossible de lire les comptes actifs dans Odoo." />;

  let previousGroup = '';
  return <>
    <Card className="account-budget-intro">
      <div><p className="eyebrow">Budget 2027 · comptes actifs Odoo</p><h2>{group === 'salesPurchases' ? 'Comptes 70, 71 et 60' : 'Comptes 61, 64 et 74'}</h2><p>{group === 'salesPurchases' ? 'Les revenus sont présentés avant les achats et regroupés par département. Le département reste modifiable ; la sous-catégorie est informative.' : 'Les charges et produits sont regroupés par nature. Les flux dirigeants confidentiels restent traités séparément. Chaque classement reste modifiable.'}</p></div>
      <div className="account-budget-status"><span>{completed} / {rows.length}</span><small>lignes calculables</small><span>Clôture {report.lastClosedMonth}</span><small>2026 extrapolé</small></div>
    </Card>
    {group === 'operating' && sbdHistory && <Card className="account-sbd-analysis">
      <div className="card-title-row"><div><p className="eyebrow">Lecture 2026 extrapolé vs 2025</p><h2>Quelles catégories expliquent la hausse des coûts sous marge brute ?</h2><p>Coûts nets des comptes 603, 61, 64 et 74, hors rémunérations et frais de voitures. Une contribution positive pèse sur l’EBITDA.</p></div></div>
      <div className="sbd-analysis-kpis"><span><small>Coût net 2025</small><strong>{formatKeur(sbdHistory.total2025)}</strong><em>{formatRatio(sbdHistory.ratio2025)} du CA</em></span><span><small>Coût net 2026 E</small><strong>{formatKeur(sbdHistory.total2026)}</strong><em>{formatRatio(sbdHistory.ratio2026)} du CA</em></span><span className={(sbdHistory.delta ?? 0) > 0 ? 'unfavourable' : 'favourable'}><small>Évolution 2026 E / 2025</small><strong>{formatKeur(sbdHistory.delta, true)}</strong><em>{formatRatio(sbdHistory.ratioDelta, true)} du CA</em></span></div>
      <div className="sbd-analysis-layout"><div><h3>Coûts nets par catégorie : 2025 vs 2026 E</h3><div className="sbd-analysis-chart" role="img" aria-label="Comparaison des coûts nets 2025 et 2026 extrapolé par catégorie, hors rémunérations et voitures"><ResponsiveContainer width="100%" height="100%"><BarChart data={sbdChart} layout="vertical" margin={{ top: 4, right: 28, bottom: 4, left: 8 }}><CartesianGrid horizontal={false} strokeDasharray="3 5" stroke="#e1ddd6"/><XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} tickFormatter={value => `${Number(value).toLocaleString('fr-BE', { maximumFractionDigits: 0 })}`}/><YAxis type="category" dataKey="name" width={175} axisLine={false} tickLine={false} tick={{ fontSize: 10 }}/><ReferenceLine x={0} stroke="#8c8278"/><Tooltip formatter={(value: number, name: string) => [`${compactNumber.format(value)} kEUR`, name]}/><Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11 }}/><Bar dataKey="cost2025" name="2025" fill="#b9b2aa" radius={[0, 3, 3, 0]} maxBarSize={12}/><Bar dataKey="cost2026" name="2026 extrapolé" fill="#b6533f" radius={[0, 3, 3, 0]} maxBarSize={12}/></BarChart></ResponsiveContainer></div><p className="report-note">Montants en kEUR. L’écart entre les deux barres mesure la contribution de chaque catégorie à l’évolution des coûts nets. Les produits 74 diminuent les coûts nets.</p></div><aside className="sbd-analysis-reading"><span>Principal facteur de hausse</span>{sbdRisingDrivers[0] ? <><strong>{sbdCategoryLabels[sbdRisingDrivers[0].category]}</strong><b>{formatKeur(sbdRisingDrivers[0].delta, true)}</b></> : <strong>Aucune hausse identifiée</strong>}<p>{sbdRisingDrivers.length > 1 ? <>Autres contributions défavorables : {sbdRisingDrivers.slice(1, 4).map(row => `${sbdCategoryLabels[row.category]} (${formatKeur(row.delta, true)})`).join(', ')}.</> : 'Les autres catégories compensent ou restent stables.'}</p></aside></div>
      {(sbdHistory.total2025 === null || sbdHistory.total2026 === null) && <p className="budget-data-unavailable">Analyse partielle : au moins une catégorie contient une donnée historique indisponible.</p>}
    </Card>}
    {group === 'salesPurchases' && <Card className="account-budget-summary">
      <div className="card-title-row"><div><p className="eyebrow">Synthèse par département</p><h2>Résultat du budget 2027</h2><p>Somme des comptes 7* et 6* après application des hypothèses et des exceptions. Marge brute = CA + achats.</p></div></div>
      <div className="budget-summary-wrap"><table className="budget-summary-table"><thead><tr><th>Département</th><th>CA 2027</th><th>Achats 2027</th><th>Marge brute 2027</th><th>Taux de marge</th></tr></thead><tbody>{departmentSummaries.map(item => <tr key={item.department}><td>{departmentLabels[item.department]}{item.incompleteLines > 0 && <small>{item.incompleteLines} ligne{item.incompleteLines > 1 ? 's' : ''} à compléter</small>}</td><td>{money.format(item.revenue2027)}</td><td>{money.format(item.purchases2027)}</td><td>{money.format(item.grossMargin2027)}</td><td>{item.grossMarginRate === null ? '—' : `${(item.grossMarginRate * 100).toFixed(1)} %`}</td></tr>)}<tr className="budget-summary-total"><td>Total Gimi{totalSummary.incompleteLines > 0 && <small>{totalSummary.incompleteLines} ligne{totalSummary.incompleteLines > 1 ? 's' : ''} à compléter</small>}</td><td>{money.format(totalSummary.revenue2027)}</td><td>{money.format(totalSummary.purchases2027)}</td><td>{money.format(totalSummary.grossMargin2027)}</td><td>{totalSummary.grossMarginRate === null ? '—' : `${(totalSummary.grossMarginRate * 100).toFixed(1)} %`}</td></tr></tbody></table></div>
    </Card>}
    <Card className="account-budget-rates">
      <div className="card-title-row"><div><p className="eyebrow">Hypothèses générales</p><h2>{group === 'salesPurchases' ? 'CA, achats et marge par département' : '% de variation 2027 / Indexation des coûts 2027'}</h2><p>{group === 'salesPurchases' ? 'Ces hypothèses alimentent automatiquement les lignes laissées sur « Suivant hyp. département ».' : 'Ces taux alimentent automatiquement les lignes laissées sur « Suivant hyp. générale ».'}</p></div></div>
      {group === 'salesPurchases'
        ? <div className="account-rate-duo">
          <section className="account-rate-section"><h3>Taux de croissance du CA par département</h3><div className="account-rate-grid">{departmentOrder.map(key => <label key={key}><span>{departmentLabels[key]}</span><div className="rate-input"><Input type="number" step="0.1" value={plan.accountPlanning.departmentRates[key] === null ? '' : plan.accountPlanning.departmentRates[key]! * 100} placeholder="—" disabled={!editable} onChange={event => updateDepartmentRate(key, event.target.value === '' ? null : Number(event.target.value) / 100)} /><span>%</span></div></label>)}</div></section>
          <section className="account-rate-section purchase-rate-section"><h3>Achats 60 sur CA 2027 par département</h3><p className="account-rate-help">Budget achats 60 = CA 2027 calculé × taux saisi. La ventilation par compte conserve la structure et le signe des comptes 60 de 2026.</p><div className="purchase-rate-table" role="table" aria-label="Hypothèses achats 60 sur chiffre d’affaires 2027"><div className="purchase-rate-head" role="row"><span>Département</span><span>CA 2027</span><span>Achats 60 / CA</span><span>Budget achats 60</span><span>Marge après achats</span></div>{departmentOrder.map(key => {
            const rate = plan.accountPlanning.departmentPurchaseRates[key], reference = departmentStats[key].purchaseRate2026, stats = departmentBudgetStats[key];
            return <label className="purchase-rate-row" key={key} role="row"><span>{departmentLabels[key]}<small>Réf. 2026 : {reference === null ? '—' : `${(reference * 100).toFixed(1)} %`}</small></span><strong>{stats.revenue2027 === null ? '—' : money.format(stats.revenue2027)}</strong><div className="rate-input"><Input aria-label={`Achats 60 sur CA 2027 · ${departmentLabels[key]}`} type="number" min="0" max="100" step="0.1" value={rate === null ? '' : rate * 100} placeholder="—" disabled={!editable} onChange={event => updateDepartmentPurchaseRate(key, event.target.value === '' ? null : Number(event.target.value) / 100)} /><span>%</span></div><strong>{stats.purchases2027 === null ? '—' : money.format(Math.abs(stats.purchases2027))}</strong><span>{stats.grossMargin2027 === null ? '—' : money.format(stats.grossMargin2027)}{rate !== null && <small>{((1 - rate) * 100).toFixed(1)} % du CA</small>}</span></label>;
          })}</div></section>
        </div>
        : <div className="account-rate-grid">{categoryOrder.map(key => <label key={key}><span>{categoryLabels[key]}</span><div className="rate-input"><Input type="number" step="0.1" value={plan.accountPlanning.categoryRates[key] === null ? '' : plan.accountPlanning.categoryRates[key]! * 100} placeholder="—" disabled={!editable} onChange={event => updateCategoryRate(key, event.target.value === '' ? null : Number(event.target.value) / 100)} /><span>%</span></div></label>)}</div>}
    </Card>
    <Card className="account-budget-card">
      <div className="card-title-row account-budget-toolbar"><div><p className="eyebrow">Revue ligne par ligne</p><h2>Construction du budget 2027</h2><p>Montants en EUR. Une hypothèse non définie reste vide : elle n’est jamais assimilée à zéro. « Estimation en absolu » remplace entièrement le budget 2027 du compte ; une « Exception » ajoute ou retire seulement un écart au budget calculé.</p></div><div className="account-budget-actions"><label className="account-budget-search"><Search size={15} /><Input value={search} placeholder="Compte ou libellé" onChange={event => setSearch(event.target.value)} /></label>{editable && <Button variant="secondary" onClick={add}><Plus size={16} />Ajouter un poste</Button>}</div></div>
      <div className="budget-table-wrap"><table className="account-budget-table"><thead><tr><th>Compte</th><th>Libellé Odoo</th><th>{group === 'salesPurchases' ? 'Activité' : 'Sous-catégorie'}</th>{group === 'salesPurchases' && <th>Sous-catégorie</th>}<th>2025</th><th>2026 extrapolé</th><th>Méthode</th><th>% ou montant</th><th>Budget 2027</th><th>Hypothèse / commentaire</th><th></th></tr></thead><tbody>{visible.map(line => {
        const source = sourceById.get(line.sourceAccountId ?? '');
        const lineDefault = defaultValue(line, source?.amount2026 ?? null);
        const value = gimiBudgetAccountValue(line, source?.amount2026 ?? null, plan.accountPlanning, lineDefault, revenueGrowthValue(source?.amount2026 ?? null));
        const grouping = group === 'salesPurchases'
          ? `${line.accountCode.startsWith('7') ? 'Revenus' : 'Achats'} · ${departmentLabels[line.department]} · ${salesSubcategoryLabels[line.subcategory]}`
          : `Classe ${line.accountCode.slice(0, 2) || '—'} · ${categoryLabels[line.category]}`;
        const showGroup = grouping !== previousGroup; previousGroup = grouping;
        const columnCount = group === 'salesPurchases' ? 11 : 10;
        return <Fragment key={line.id}>{showGroup && <tr className="account-group-row"><td colSpan={columnCount}>{grouping}</td></tr>}<tr className={line.method === 'pending' ? 'pending-row' : ''}>
          <td>{line.manual ? <Input inputMode="numeric" value={line.accountCode} placeholder="6… / 7…" disabled={!editable} onChange={event => upsert(line, { accountCode: event.target.value.replace(/\D/g, '').slice(0, 12) })} /> : line.accountCode}</td>
          <td>{line.manual ? <Input value={line.accountLabel} disabled={!editable} onChange={event => upsert(line, { accountLabel: event.target.value })} /> : line.accountLabel}</td>
          <td>{group === 'salesPurchases' ? <Select value={line.department} disabled={!editable} onChange={event => upsert(line, { department: event.target.value as GimiBudgetAccountDepartment })}>{departmentOrder.map(key => <option key={key} value={key}>{departmentLabels[key]}</option>)}</Select> : <Select value={line.category} disabled={!editable} onChange={event => upsert(line, { category: event.target.value as GimiBudgetOperatingCategory })}>{categoryOrder.map(key => <option key={key} value={key}>{categoryLabels[key]}</option>)}</Select>}</td>
          {group === 'salesPurchases' && <td><span className="account-info-label">{salesSubcategoryLabels[line.subcategory]}</span></td>}
          <td className="amount-cell">{source?.amount2025 == null ? '—' : money.format(source.amount2025)}</td><td className="amount-cell">{source?.amount2026 == null ? '—' : money.format(source.amount2026)}</td>
          <td><Select value={line.method} disabled={!editable} onChange={event => upsert(line, { method: event.target.value as GimiBudgetAccountMethod })}>{methodOptions(group, revenueGrowthRate).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select></td>
          <td>{line.method === 'indexation' || line.method === 'growth' ? <div className="rate-input"><Input type="number" step="0.1" value={line.indexationRate === null ? '' : line.indexationRate * 100} placeholder="Autre taux" disabled={!editable} onChange={event => upsert(line, { indexationRate: event.target.value === '' ? null : Number(event.target.value) / 100 })} /><span>%</span></div> : line.method === 'exception' ? <Input type="number" step="100" value={line.exceptionAmount2027 ?? ''} placeholder="Ex. +1000 / -1000" disabled={!editable} onChange={event => upsert(line, { exceptionAmount2027: event.target.value === '' ? null : Number(event.target.value) })} /> : line.method === 'absolute' ? <Input aria-label={`Estimation 2027 en absolu · ${line.accountLabel}`} type="number" min="0" step="100" value={line.absolute2027 ?? ''} placeholder="Montant total 2027" disabled={!editable} onChange={event => upsert(line, { absolute2027: event.target.value === '' ? null : Math.abs(Number(event.target.value)) })} /> : line.method === 'department' ? <span className="muted">{line.accountCode.startsWith('6') && plan.accountPlanning.departmentPurchaseRates[line.department] !== null ? 'Ratio achats / CA' : 'Taux du département'}</span> : line.method === 'category' ? <span className="muted">Taux général</span> : line.method === 'revenueGrowth' ? <span className="muted">{revenueGrowthRate === null ? 'CA 2027 indisponible' : `${(revenueGrowthRate * 100).toLocaleString('fr-BE', { maximumFractionDigits: 1 })} %`}</span> : <span className="muted">—</span>}</td>
          <td className="amount-cell budget-2027-cell">{value === null ? '—' : money.format(value)}</td><td><Input value={line.note} placeholder="Justification ou point à confirmer" disabled={!editable} onChange={event => upsert(line, { note: event.target.value })} /></td><td>{line.manual && editable ? <button className="icon-button" aria-label={`Supprimer ${line.accountLabel}`} onClick={() => remove(line.id)}><Trash2 size={16} /></button> : null}</td>
        </tr></Fragment>;
      })}{!visible.length && <tr><td className="empty-row" colSpan={group === 'salesPurchases' ? 11 : 10}>Aucun compte ne correspond à la recherche.</td></tr>}</tbody></table></div>
    </Card>
  </>;
}
