import type {MarginAnalysisReport} from '@equinoxe/shared';
import {Bar,BarChart,CartesianGrid,ReferenceLine,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {purchaseRatioData} from '../services/margin-visuals';
import {Card} from './ui';
import './purchase-ratios.css';
const pct=(v:number|null)=>v===null?'—':`${v.toLocaleString('fr-BE',{maximumFractionDigits:1})} %`;
const money=(v:number|null)=>v===null?'—':`${(v/1000).toLocaleString('fr-BE',{maximumFractionDigits:1})} k€`;
export function PurchaseRatios({report,year}:{report:MarginAnalysisReport;year:number}){
 const view=purchaseRatioData(report,year),rows=view.rows.filter(r=>r.key!=='other'),allocations=report.purchaseAllocations;
 const maintenance=view.rows.find(r=>r.key==='fireMaintenance');
 const purchases=report.blocks.find(b=>b.key==='purchases');
 const main=allocations?.find(a=>a.code==='600100'),stock=allocations?.find(a=>a.code==='609400');
 const mismatch=main?.shares&&stock?.shares&&Object.keys(main.shares).some(k=>Math.abs(main.shares![k]-stock.shares![k])>.001);
 const common=allocations?.filter(a=>a.shares&&Object.values(a.shares).filter(n=>n>0).length>1);
 return <Card className="purchase-ratios">
  <div className="pr-heading"><div><p className="mo-eyebrow">BASE DE TRAVAIL · BUDGET 2027</p><h3>Achats / CA de chaque département</h3><p>Coût net des marchandises, variations de stock comprises, rapporté au CA du même département. Hors sous-traitance.</p></div><span className="pr-year">{year}<small>{year===report.extrapolatedYear?'extrapolé':'réalisé'}</small></span></div>
  <div className="mo-legend"><span><i/>{year}</span>{view.priorYear!==null&&<span className="prior"><i/>{view.priorYear} · N−1</span>}</div>
  <div className="pr-layout"><div role="img" aria-label="Achats nets en pourcentage du CA propre à chaque département, exercice sélectionné en noir et N−1 en mauve"><ResponsiveContainer width="100%" height={290}><BarChart data={rows} layout="vertical" margin={{top:8,right:28,bottom:8,left:0}}><CartesianGrid horizontal={false} strokeDasharray="3 5" stroke="#e0e5dd"/><XAxis type="number" tickFormatter={v=>`${v} %`} tick={{fontSize:10}} axisLine={false} tickLine={false}/><YAxis dataKey="label" type="category" width={142} tick={{fontSize:10}} axisLine={false} tickLine={false}/><Tooltip formatter={(v:number)=>pct(v)}/><ReferenceLine x={0} stroke="#bac4b6"/><Bar dataKey="rate" name={`${year} · achats / CA`} fill="#111111" maxBarSize={17} radius={[0,3,3,0]}/>{view.priorYear!==null&&<Bar dataKey="priorRate" name={`${view.priorYear} · N−1`} fill="#7030a0" maxBarSize={17} radius={[0,3,3,0]}/>}</BarChart></ResponsiveContainer></div>
   <div className="pr-metrics">{rows.map(r=><div className="pr-metric" key={r.key}><span>{r.label}</span><strong>{pct(r.rate)}</strong><small>{money(r.cost)} d’achats / {money(r.revenue)} de CA</small><small className="pr-prior">N−1 : {pct(r.priorRate)}</small></div>)}</div></div>
  <p className="pr-method">Un taux de 46 % signifie 46 € d’achats nets pour 100 € de CA du département. Les avoirs et variations de stock diminuent le coût ; un solde créditeur peut donner un taux négatif. Sans CA positif, le taux reste indisponible. L’extrapolation identique du CA et des achats ne change pas le ratio du cumul.</p>
  {allocations&&<details className="pr-audit" open><summary>Contrôle des affectations · à valider avant le budget 2027</summary>
   {maintenance&&<p><strong>Maintenance : {pct(maintenance.rate)}</strong> = {money(maintenance.cost)} / {money(maintenance.revenue)}. {main?.shares&&<>La clé « {main.keyLabel} » affecte {pct(main.shares.fireMaintenance)} du compte 600100 à la maintenance. Ce taux dépend de la clé enregistrée ; il ne mesure pas directement la consommation de matériel des interventions.</>}</p>}
   {mismatch&&<p><strong>Achats et stock incendie :</strong> le compte 600100 et le compte 609400 utilisent des répartitions différentes (voir le tableau). Confirmer l’activité propriétaire du stock avant toute modification.</p>}
   {!!common?.length&&<p><strong>Achats communs :</strong> les pourcentages des clés fixes sont enregistrés, sans recalcul automatique sur le CA de l’exercice. Pour les consommables techniques du compte 600000, privilégier les heures opérationnelles par département, à défaut les coûts salariaux directs. Pour le transport et les variations de stock, rechercher l’achat ou le stock d’origine. Aucune affectation n’a été modifiée.</p>}
   <div className="pr-scroll"><table><caption>Clés actuelles des comptes de marchandises · tous exercices</caption><thead><tr><th>Compte / clé</th><th>Installation</th><th>Maintenance</th><th>Intrusion</th><th>LED</th><th>Coût net maintenance · {year}</th></tr></thead><tbody>{allocations.map(a=>{
    const contribution=purchases?.rows.find(r=>r.key==='fireMaintenance')?.accounts.filter(c=>c.code===a.code).reduce((s,c)=>s-(c.values[year]??0),0)??0;
    return <tr key={a.code}><th>{a.code} · {a.label}<small>{a.keyLabel??'Sans clé valide'} · {a.basis==='fixed'?'clé fixe':a.basis==='headcount'?'effectifs actuels':a.basis==='missing'?'non réparti':'coûts mensuels'}</small></th>{['fireInstallation','fireMaintenance','intrusion','led'].map(k=><td key={k}>{pct(a.shares?.[k]??null)}</td>)}<td>{money(contribution)}</td></tr>;
   })}</tbody><tfoot><tr><th>Total maintenance</th><td colSpan={4}>Coût net après variations de stock</td><td>{money(maintenance?.cost??null)}</td></tr></tfoot></table></div>
   <p>Les clés actuelles s’appliquent également aux années précédentes : la ventilation historique n’est pas reconstituée. Pour une hypothèse 2027, valider les clés et les écritures de stock à la clôture annuelle ; un ratio extrapolé ne remplace pas ce contrôle.</p>
  </details>}
 </Card>;
}
