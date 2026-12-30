/* Late-payment engine: D.Lgs. 231/2002. Simple interest, day by day, divisor 365,
   MEF reference rate of each half-year + 8 points. Reference rates published by the MEF. */
const REF={'2020-1':0,'2020-2':0,'2021-1':0,'2021-2':0,'2022-1':0,'2022-2':0,'2023-1':2.5,'2023-2':4,'2024-1':4.5,'2024-2':4.25,'2025-1':3.15,'2025-2':2.15,'2026-1':2.15,'2026-2':2.4};
const FLAT=40, DAY=864e5;
const dn=s=>{const [y,m,d]=s.split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/DAY)};
const iso=n=>new Date(n*DAY).toISOString().slice(0,10);
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const r2=x=>Math.round((x+Number.EPSILON)*100)/100;
/* o: {amount, due, kind:'b2b'|'b2c', rate?:agreed %, payments?:[{date,amount}]} */
function calc(o,on,extra){
  const ref=Object.assign({},REF,extra||{}),keys=Object.keys(ref).sort(),last=keys[keys.length-1];
  const due=dn(o.due),end=dn(on),days=end-due;
  const pays=(o.payments||[]).filter(p=>p.date<=on).sort((a,b)=>a.date<b.date?-1:1);
  const left=r2(o.amount-pays.reduce((s,p)=>s+p.amount,0));
  const out={days,left,rows:[],interest:0,flat:0,total:Math.max(0,left),perDay:0,provisional:false};
  if(o.kind==='b2c'||days<=0)return out;
  let cur=due+1;
  while(cur<=end){
    const d=iso(cur),y=+d.slice(0,4),h=+d.slice(5,7)<7?1:2,k=y+'-'+h;
    let stop=Math.min(end,dn(y+(h===1?'-06-30':'-12-31')));
    // a payment stops interest on its share from the following day
    const before=pays.filter(p=>dn(p.date)<cur).reduce((s,p)=>s+p.amount,0);
    for(const p of pays){const n=dn(p.date);if(n>=cur&&n<stop)stop=n}
    const base=r2(o.amount-before);
    if(base<=0)break;
    const known=k in ref,agreed=o.rate>0,rate=agreed?+o.rate:r2((known?ref[k]:ref[last])+8);
    const n=stop-cur+1,sum=r2(base*rate*n/36500);
    if(!known&&!agreed)out.provisional=true;
    out.rows.push({from:iso(cur),to:iso(stop),days:n,rate,base,sum,known:known||agreed});
    out.interest=r2(out.interest+sum);
    if(stop===end)out.perDay=Math.max(0,left)*rate/36500; // what tomorrow adds
    cur=stop+1;
  }
  out.flat=o.noflat?0:FLAT; // one flat sum per invoice, so later instalments carry none
  if(left<=0)out.perDay=0;
  out.total=r2(Math.max(0,left)+out.interest+out.flat);
  return out;
}
const loc=l=>l==='en'?'en-GB':'it-IT';
const eur=(n,l)=>new Intl.NumberFormat(loc(l),{style:'currency',currency:'EUR',useGrouping:'always'}).format(n);
const fd=(s,l)=>new Intl.DateTimeFormat(loc(l),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(dn(s)*DAY));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
if(typeof module!=='undefined')module.exports={calc,REF,dn,iso,r2};
