import type {InstrumentoDefinicao} from '@/types/instrumentosClinicos';
export const IMAGEM_FPS_R='https://www.iasp-pain.org/wp-content/uploads/2021/07/FPS-R_LowRes.jpg';
export function urlImagemApoioValida(s:unknown):boolean{
 if(typeof s!=='string'||s.length>2048)return false;
 if(!s)return true;
 try{const u=new URL(s);return u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password&&s===s.trim()&&!/\s/.test(s);}catch{return false;}
}
export function imagemApoio(d:Pick<InstrumentoDefinicao,'imagemApoioUrl'|'modeloOrigemId'>){
 const s=d.imagemApoioUrl??(d.modeloOrigemId==='guiado_faces_dor'?IMAGEM_FPS_R:'');
 return urlImagemApoioValida(s)?s:'';
}
