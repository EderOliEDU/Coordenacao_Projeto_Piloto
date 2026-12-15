export type TurmaClassificavel={turmaId:number;escolaId:number;escola:string;valor:number|null}
export function classificarTurmas<T extends TurmaClassificavel>(turmas:T[]) {
 return [...turmas].sort((a,b)=>a.valor===null?(b.valor===null?a.turmaId-b.turmaId:1):b.valor===null?-1:b.valor-a.valor||a.turmaId-b.turmaId)
}
export function classificarEscolas<T extends TurmaClassificavel>(turmas:T[]) {
 const escolas=new Map<number,{id:number;nome:string;turmas:T[]}>()
 for(const t of turmas){let e=escolas.get(t.escolaId);if(!e){e={id:t.escolaId,nome:t.escola,turmas:[]};escolas.set(t.escolaId,e)}e.turmas.push(t)}
 return [...escolas.values()].map(e=>{const ts=classificarTurmas(e.turmas),validas=ts.filter(t=>t.valor!==null);return {...e,turmas:ts,media:validas.length?validas.reduce((s,t)=>s+t.valor!,0)/validas.length:null}}).sort((a,b)=>a.media===null?(b.media===null?a.nome.localeCompare(b.nome,'pt-BR'):1):b.media===null?-1:b.media-a.media||a.nome.localeCompare(b.nome,'pt-BR'))
}
