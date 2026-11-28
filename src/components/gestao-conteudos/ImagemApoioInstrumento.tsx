import {useState} from 'react';
import {urlImagemApoioValida} from '@/utils/imagemInstrumento';
function Imagem({url}:{url:string}){
 const [erro,setErro]=useState(false);
 return <div className="rounded-md border bg-white p-3 space-y-2">
  <p className="font-medium text-xs">Apoio visual</p>
  {erro?<p role="status" className="text-xs text-muted-foreground">Não foi possível carregar a imagem. Confira a URL e a disponibilidade do servidor.</p>:<img src={url} alt="Imagem de apoio clínico do instrumento" className="max-h-[350px] max-w-full mx-auto object-contain" loading="lazy" referrerPolicy="no-referrer" onError={()=>setErro(true)}/>}
  <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="text-xs underline text-muted-foreground">Abrir imagem original</a>
 </div>;
}
export default function ImagemApoioInstrumento({url}:{url?:string}){
 return url&&urlImagemApoioValida(url)?<Imagem key={url} url={url}/>:null;
}
