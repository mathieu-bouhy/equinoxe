import {expect,test} from 'bun:test';import {renderToStaticMarkup} from 'react-dom/server';import {QueryClient,QueryClientProvider} from '@tanstack/react-query';import type {MarginAnalysisReport} from '@equinoxe/shared';import {marginVisualData} from '../src/services/margin-visuals';import {MarginOverview} from '../src/components/MarginOverview';import {MarginAnalysis} from '../src/pages/MarginAnalysis';
import {purchaseRatioData} from '../src/services/margin-visuals';
import {PurchaseRatios} from '../src/components/PurchaseRatios';
const keys=['fireInstallation','fireMaintenance','intrusion','led','other'];
function fixture():MarginAnalysisReport {const block=(key:'revenue'|'purchases'|'margin',values:number[])=>({key,label:key==='revenue'?'Chiffre d’affaires':key==='margin'?'Marge brute':'Marchandises',totals:{'2025':values.reduce((s,v)=>s+v,0),'2026':values.reduce((s,v)=>s+v,0)},rows:keys.map((key,index)=>({key,label:key,accounts:[],values:{'2025':values[index],'2026':values[index]}}))});return {years:[2025,2026],lastClosedMonth:'2026-10',extrapolatedYear:2026,factor:1.2,generatedAt:'2026-11-16',blocks:[block('revenue',[100000,200000,0,50000,10000]),block('purchases',[-80000,-100000,-5000,-20000,-6000]),block('margin',[20000,100000,-5000,30000,4000])]};}
test('visuels : mêmes montants déjà extrapolés, taux de chaque département sur son propre CA',()=>{const r=fixture(),before=JSON.stringify(r),v=marginVisualData(r,2026);expect(v.rows[0].margin).toBe(20000);expect(v.rows[0].rate).toBe(20);expect(v.rows[1].rate).toBe(50);expect(v.rows[2].rate).toBeNull();expect(v.rows[2].margin).toBe(-5000);expect(v.totalMargin).toBe(149000);expect(JSON.stringify(r)).toBe(before);});
test('Autres reste visible et un N−1 absent reste indisponible',()=>{const r=fixture(),v=marginVisualData(r,2025);expect(v.rows.some(r=>r.key==='other')).toBe(true);expect(v.priorYear).toBeNull();expect(v.rows[0].priorMargin).toBeNull();});

test('achats : propre CA, aucun nouveau facteur, avoir net signé et CA nul ou négatif indisponible',()=>{
 const r=fixture(),before=JSON.stringify(r),v=purchaseRatioData(r,2026);
 expect(v.rows[0].rate).toBe(80);expect(v.rows[1].rate).toBe(50);expect(v.rows[2].rate).toBeNull();expect(v.rows[3].rate).toBe(40);expect(v.rows[0].cost).toBe(80000);expect(v.rows[0].priorRate).toBe(80);expect(JSON.stringify(r)).toBe(before);
 r.blocks[1].rows[0].values[2026]=10000;expect(purchaseRatioData(r,2026).rows[0].rate).toBe(-10);
 r.blocks[0].rows[0].values[2026]=-100;expect(purchaseRatioData(r,2026).rows[0].rate).toBeNull();
 delete r.blocks[1].rows[1].values[2026];expect(purchaseRatioData(r,2026).rows[1].rate).toBeNull();
 expect(purchaseRatioData(r,2025).rows[0].priorRate).toBeNull();
});

test('audit public : clé et stock différents visibles sans modifier les données ni les montants',()=>{
 const r=fixture();r.purchaseAllocations=[{code:'600100',label:'Détection',keyLabel:'Mixte',basis:'fixed',shares:{fireInstallation:98,fireMaintenance:2,intrusion:0,led:0}},{code:'609400',label:'Stock',keyLabel:'Installation',basis:'fixed',shares:{fireInstallation:100,fireMaintenance:0,intrusion:0,led:0}}];const before=JSON.stringify(r),html=renderToStaticMarkup(<PurchaseRatios report={r} year={2026}/>);
 expect(html).toContain('répartitions différentes');expect(html).toContain('2 %');expect(html).toContain('Aucune affectation');expect(html).toContain('heures opérationnelles');expect(JSON.stringify(r)).toBe(before);
});
test('graphiques avant les trois blocs et les détails existants ; projection et palette explicites',()=>{const report=fixture(),client=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:Infinity}}});client.setQueryData(['margin-analysis','gimi'],report);const html=renderToStaticMarkup(<QueryClientProvider client={client}><MarginAnalysis companyId="gimi"/></QueryClientProvider>);expect(html.indexOf('Synthèse visuelle')).toBeLessThan(html.indexOf('margin-analysis-detail'));expect(html).toContain('margin-matrix');expect(html).toContain('Total chiffre d’affaires');expect(html).toContain('Total marchandises');expect(html).toContain('Total marge brute');expect(html).toContain('2026 · extrapolé');expect(html).toContain('N−1 en mauve');expect(html).toContain('À répartir');client.clear();});
