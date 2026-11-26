export const CORES_MEDIA={acima:'#16803c',media:'#2563eb',abaixo:'#ea580c',semDados:'#8795a3'}
/** Limites inclusivos; usa valores exatos, antes do arredondamento visual. */
export function classificacaoMedia(valor:number|null,media:number|null|undefined) {
 if(valor===null||media===null||media===undefined||!Number.isFinite(valor)||!Number.isFinite(media))return {cor:CORES_MEDIA.semDados,rotulo:'Sem referência'}
 if(valor>media+1)return {cor:CORES_MEDIA.acima,rotulo:'Acima da média'}
 if(valor<media-1)return {cor:CORES_MEDIA.abaixo,rotulo:'Abaixo da média'}
 return {cor:CORES_MEDIA.media,rotulo:'Na média (±1 ponto)'}
}
