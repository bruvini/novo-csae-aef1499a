/** Datas civis ISO, sem horário nem dependência de fuso. */
export type IdadeClinica={dias:number;mesesCompletos:number;anosCompletos:number};
function dataCivil(s:string):Date|null{
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;
 const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s&&d.getUTCFullYear()>=1900?d:null;
}
export function idadeNaAvaliacao(nascimento:string,avaliacao:string):IdadeClinica|null{
 const n=dataCivil(nascimento),a=dataCivil(avaliacao);if(!n||!a||a<n)return null;
 let meses=(a.getUTCFullYear()-n.getUTCFullYear())*12+a.getUTCMonth()-n.getUTCMonth();
 const ultimo=new Date(Date.UTC(a.getUTCFullYear(),a.getUTCMonth()+1,0)).getUTCDate();
 if(a.getUTCDate()<Math.min(n.getUTCDate(),ultimo))meses--;
 return {dias:(a.getTime()-n.getTime())/86400000,mesesCompletos:meses,anosCompletos:Math.floor(meses/12)};
}
