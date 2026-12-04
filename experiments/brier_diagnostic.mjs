// Binned Brier diagnostic for binary forecast/outcome pairs [p, y] (descriptive; changes no policy or existing metric).
// Exact identity on the individual pairs (generalized decomposition, Stephenson, Coelho & Jolliffe 2008):
//   Brier = REL - RES + UNC + WBV - 2*WBC
//   REL = sum_k w_k (pbar_k - ybar_k)^2          grouped reliability
//   RES = sum_k w_k (ybar_k - ybar)^2            grouped resolution
//   UNC = ybar (1 - ybar)                        uncertainty
//   WBV = (1/n) sum_k sum_i (p_i - pbar_k)^2     within-bin forecast variance
//   WBC = (1/n) sum_k sum_i (p_i - pbar_k)(y_i - ybar_k)   within-bin covariance
// residual = Brier - (REL - RES + UNC) = WBV - 2*WBC. Constant forecasts within each bin make it 0 (sufficient, not
// necessary: WBV and 2*WBC can also cancel), so a residual near 0 does not by itself mean bin-constant forecasts.
// REL/RES depend on the bin edges; compare methods only with the same edges and the same pairs.
export function brierDecomposition(pairs,edges){
  if(!Array.isArray(edges)||edges.length<2||edges.some(e=>!Number.isFinite(e))||edges.some((e,i)=>i&&!(e>edges[i-1])))throw new Error('edges must be finite and increasing');
  const n=pairs.length;
  if(!n)return {pairs:0,events:0,brier:null,base_rate:null,rel:null,res:null,unc:null,wbv:null,wbc:null,residual:null,identity_error:null,bins:[]};
  for(const [p,y] of pairs)if(!(Number.isFinite(p)&&p>=0&&p<=1)||(y!==0&&y!==1))throw new Error('pairs must be [p in 0..1, y in {0,1}]');
  const last=edges.length-2,bin=p=>{for(let j=0;j<=last;j++)if(p>=edges[j]&&(p<edges[j+1]||(j===last&&p<=edges[j+1])))return j;throw new Error(`p=${p} outside edges`);};
  const B=edges.slice(0,-1).map(()=>({n:0,p:0,y:0,items:[]}));
  let brier=0,y=0;for(const [p,o] of pairs){const b=B[bin(p)];b.n++;b.p+=p;b.y+=o;b.items.push([p,o]);brier+=(p-o)**2;y+=o;}
  brier/=n;const base=y/n;let rel=0,res=0,wbv=0,wbc=0;
  const bins=B.map((b,j)=>{if(!b.n)return {lower:edges[j],upper:edges[j+1],n:0};const pb=b.p/b.n,yb=b.y/b.n,w=b.n/n;rel+=w*(pb-yb)**2;res+=w*(yb-base)**2;
    for(const [p,o] of b.items){wbv+=(p-pb)**2;wbc+=(p-pb)*(o-yb);}return {lower:edges[j],upper:edges[j+1],n:b.n,mean_forecast:pb,observed_rate:yb,events:b.y};}).filter(b=>b.n);
  wbv/=n;wbc/=n;const unc=base*(1-base),residual=brier-(rel-res+unc);
  return {pairs:n,events:y,brier,base_rate:base,rel,res,unc,wbv,wbc,residual,identity_error:residual-(wbv-2*wbc),bins};
}
// Same decomposition with every term multiplied by `scale` (e.g. 120 for all trifecta combinations,
// so that brier equals the mean multiclass race Brier). Bins keep their unscaled rates.
export function scaled(d,scale){
  const k=['brier','rel','res','unc','wbv','wbc','residual','identity_error'],o={...d,scale};
  for(const x of k)o[x]=d[x]==null?null:d[x]*scale;return o;
}
// Fixed edges for the walk-forward diagnostic: all combinations use the existing ECE edges; selected sets
// (top ticket, bought tickets, the 6-pick set) use wider edges because their probabilities are larger.
export const BRIER_DIAG_EDGES=Object.freeze({selected:Object.freeze([0,.01,.02,.05,.1,.2,.3,.4,.5,1])});
export function walkforwardBrierDiagnostic({pairs,top_pairs,bought_pairs,set_pairs,common_bought_pairs},allEdges){
  return {all_combinations:scaled(brierDecomposition(pairs,allEdges),120),top_ticket:brierDecomposition(top_pairs,BRIER_DIAG_EDGES.selected),
    bought_tickets:brierDecomposition(bought_pairs,BRIER_DIAG_EDGES.selected),
    bought_tickets_common_raw:brierDecomposition(common_bought_pairs||[],BRIER_DIAG_EDGES.selected),
    pick6_set:brierDecomposition(set_pairs,BRIER_DIAG_EDGES.selected),
    note:'Exact Brier from individual pairs; REL/RES/UNC are grouped by the fixed edges; residual = WBV - 2*WBC (within-bin forecast variation; 0 when forecasts are constant within bins, but can also be 0 by cancellation). all_combinations is scaled by 120 so brier equals the mean race Brier. bought_tickets are the tickets each method itself selects by EV, so they are DIFFERENT cohorts across methods (counts differ) and are not a calibration-only comparison; bought_tickets_common_raw scores the same fixed tickets (those selected by the raw method) with each method probabilities and is the one to use for calibration-only claims. Descriptive only; not a method selection.'};
}
