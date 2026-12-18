import {validateProduct} from './geads-validator.js';
// The host must pass its existing authenticated Supabase client.
// Database RLS remains authoritative; this adapter never uses service keys.
export async function loadCatalog(db) {
 if(!db?.functions?.invoke) throw new Error('Conexão do catálogo indisponível.');
 const {data,error}=await db.functions.invoke('geads-shopee-read',{body:{action:'catalog'}});
 if(error) throw new Error('Não foi possível consultar o catálogo: '+(error.message||'falha de comunicação'));
 if(data?.status!=='catalog_retrieved'||!Array.isArray(data.products)) throw new Error('Catálogo não confirmado: '+String(data?.status||'resposta inválida'));
 return {products:data.products.map(p=>({...p,diagnostic:validateProduct(p)})),complete:data.complete===true};
}
export function selectCandidates(products,{minCommission=20,category='',query=''}={}){
 return products.filter(p=>p.diagnostic.eligible&&p.diagnostic.commission>=minCommission&&(!category||p.categoria===category)&&String(p.nome||'').toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))).sort((a,b)=>b.diagnostic.partialScore-a.diagnostic.partialScore||b.diagnostic.commission-a.diagnostic.commission);
}
