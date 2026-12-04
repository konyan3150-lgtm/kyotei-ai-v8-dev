import assert from 'node:assert/strict';
import {brierDecomposition,scaled} from './brier_diagnostic.mjs';
const E=[0,.1,.2,.5,1],close=(a,b,t=1e-12)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);
const identity=d=>close(d.brier,d.rel-d.res+d.unc+d.wbv-2*d.wbc);
// Perfect forecast: Brier 0, REL 0, RES = UNC, residual 0.
{const d=brierDecomposition([[1,1],[0,0],[1,1],[0,0]],E);close(d.brier,0);close(d.rel,0);close(d.res,d.unc);close(d.residual,0);identity(d);assert.equal(d.events,2);}
// Constant forecast equal to the base rate: REL 0, RES 0, Brier = UNC, residual 0.
{const pairs=[...Array(10)].map((_,i)=>[.3,Number(i<3)]),d=brierDecomposition(pairs,E);close(d.brier,.21);close(d.rel,0);close(d.res,0);close(d.unc,.21);close(d.residual,0);identity(d);}
// Constant but wrong forecast: REL = (p - base)^2.
{const d=brierDecomposition([...Array(10)].map((_,i)=>[.45,Number(i<3)]),E);close(d.rel,.0225);close(d.brier,.21+.0225);close(d.residual,0);}
// Empty input: counts 0, all terms null, no throw.
{const d=brierDecomposition([],E);assert.equal(d.pairs,0);assert.equal(d.brier,null);assert.equal(d.residual,null);assert.deepEqual(d.bins,[]);}
// Forecasts varying within one bin: residual = WBV - 2 WBC is non-zero and the identity holds exactly.
{const pairs=[[.21,1],[.49,0],[.3,1],[.4,0],[.25,0],[.45,1]],d=brierDecomposition(pairs,E);assert.equal(d.bins.length,1);
 assert.ok(Math.abs(d.residual)>1e-6);close(d.residual,d.wbv-2*d.wbc);close(d.identity_error,0);identity(d);
 const direct=pairs.reduce((s,[p,y])=>s+(p-y)**2,0)/pairs.length;close(d.brier,direct);}
// Random data over several bins: identity holds; p=1 falls in the last bin; invalid input throws.
{let s=9;const r=()=>(s=(s*1103515245+12345)%2147483648)/2147483648;const pairs=[...Array(500)].map(()=>{const p=r();return [p,Number(r()<p)];});pairs.push([1,1],[0,0]);
 const d=brierDecomposition(pairs,E);identity(d);assert.equal(d.bins.reduce((a,b)=>a+b.n,0),502);
 assert.throws(()=>brierDecomposition([[1.2,1]],E));assert.throws(()=>brierDecomposition([[.2,2]],E));assert.throws(()=>brierDecomposition([[.2,1]],[0,.5,.4]));assert.throws(()=>brierDecomposition([[.2,1]],[0,NaN,1]));assert.throws(()=>brierDecomposition([[.2,1]],[0,.5,Infinity]));}
// Scaling multiplies every term, keeps counts.
{const d=brierDecomposition([[.2,0],[.3,1]],E),k=scaled(d,120);close(k.brier,d.brier*120);close(k.rel,d.rel*120);assert.equal(k.pairs,2);assert.equal(k.scale,120);}
// Residual can be 0 by cancellation even with varying forecasts in one bin (sufficient-not-necessary note).
{const d=brierDecomposition([[.3,1],[.1,0],[.2,0],[.2,1]],[0,1]);assert.ok(d.wbv>0);close(d.residual,d.wbv-2*d.wbc);}
console.log('brier diagnostic OK: perfect, constant (right and wrong), empty, within-bin varying (residual = WBV - 2WBC), exact identity on random data, edge and input checks, scaling');
