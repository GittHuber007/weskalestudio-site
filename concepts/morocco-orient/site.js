{
/* A remplir par Mehdi : numero international sans + ni espaces, ex. 2126XXXXXXXX. */
const SHOP={whatsapp:""};
const LAND=["AE","SA","QA","KW","BH","OM","JO","LB","IQ","EG"];
const M={
en:{added:"Added to your request.",see:"See my request",empty:"Your list is empty. Add a product below or open a product page.",none:"Add at least one product to your list.",qty:"Quantity",choice:"Choice",rm:"Remove",tbc:"quantity to discuss",pick:"Choose a country",other:"Another country",hi:"Hello, I would like a quote for these Moroccan products.",co:"Company",la:"Country of delivery",no:"Note",open:"Open my message in WhatsApp",mock:"The WhatsApp number is not connected in this mock-up."},
fr:{added:"Ajouté à votre demande.",see:"Voir ma demande",empty:"Votre liste est vide. Ajoutez un produit ci-dessous ou ouvrez une page produit.",none:"Ajoutez au moins un produit à votre liste.",qty:"Quantité",choice:"Choix",rm:"Retirer",tbc:"quantité à définir",pick:"Choisir un pays",other:"Un autre pays",hi:"Bonjour, je souhaite un devis pour ces produits marocains.",co:"Société",la:"Pays de livraison",no:"Précision",open:"Ouvrir mon message dans WhatsApp",mock:"Le numéro WhatsApp n’est pas branché sur cette maquette."}};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const get=(k,d)=>{try{return JSON.parse(localStorage[k])}catch(e){return d}},set=(k,v)=>{try{localStorage[k]=JSON.stringify(v)}catch(e){}};
const by=id=>P.find(p=>p.id===id);
let L=get("moLang","en")==="fr"?"fr":"en",R=get("moReq",[]);
R=Array.isArray(R)?R.filter(r=>r&&by(r.p)&&by(r.p).v[r.v]):[];
const X=()=>L==="fr"?1:0;
$$("[data-fr]").forEach(e=>e._en=e.textContent);$$("[data-fr-alt]").forEach(e=>e._en=e.alt);$$("[data-fr-label]").forEach(e=>e._en=e.getAttribute("aria-label"));
const save=()=>{set("moReq",R);const n=$("#n");n.textContent=R.length;n.hidden=!R.length};
function list(){
 const b=$("#list");if(!b)return;const t=M[L],x=X();
 b.innerHTML=R.length?R.map((r,i)=>{const p=by(r.p);return `<div class="row"><b>${p.n[x]}</b><select data-i="${i}" aria-label="${t.choice}, ${p.n[x]}">${p.v.map((v,j)=>`<option value="${j}"${j==r.v?" selected":""}>${v[x]}</option>`).join("")}</select><span class="in"><input data-i="${i}" type="number" min="0" step="any" inputmode="decimal" aria-label="${t.qty}, ${p.n[x]}" placeholder="0"><i>${p.u[x]}</i></span><button type="button" data-rm="${i}" aria-label="${t.rm}, ${p.n[x]}">${t.rm}</button></div>`}).join(""):`<p class="empty">${t.empty}</p>`;
 b.querySelectorAll("input").forEach(i=>i.value=R[i.dataset.i].q);
}
function lang(l){
 L=l;set("moLang",l);const t=M[l],fr=l==="fr";document.documentElement.lang=l;
 $$("[data-fr]").forEach(e=>e.textContent=fr?e.dataset.fr:e._en);
 $$("[data-fr-alt]").forEach(e=>e.alt=fr?e.dataset.frAlt:e._en);
 $$("[data-fr-label]").forEach(e=>e.setAttribute("aria-label",fr?e.dataset.frLabel:e._en));
 $$("[data-lang]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.lang===l));
 const c=$("#country");if(c){const v=c.value,N=new Intl.DisplayNames([l],{type:"region"});c.innerHTML=`<option value="">${t.pick}</option>`+LAND.map(k=>`<option value="${k}">${N.of(k)}</option>`).join("")+`<option value="X">${t.other}</option>`;c.value=v}
 for(const s of["#ok","#msg"])if($(s))$(s).textContent="";
 list();
}
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-lang],[data-add],[data-rm]");if(!b)return;
 if(b.dataset.lang)return lang(b.dataset.lang);
 if(b.dataset.add)R.push({p:b.dataset.add,v:0,q:""});else R.splice(b.dataset.rm,1);
 $("#msg").textContent="";save();list();
});
const A=$("#add");
if(A)A.addEventListener("submit",e=>{e.preventDefault();
 const p=A.dataset.p,v=+A.v.value,q=$("#q").value,o=R.find(r=>r.p===p&&r.v===v);
 if(o)o.q=q;else R.push({p,v,q});save();
 const a=document.createElement("a");a.href="request.html";a.textContent=M[L].see;$("#ok").replaceChildren(M[L].added+" ",a);
});
const F=$("#f");
if(F){
 $("#list").addEventListener("input",e=>{const i=e.target.dataset.i;if(i===undefined)return;if(e.target.tagName==="SELECT")R[i].v=+e.target.value;else R[i].q=e.target.value;save();$("#msg").textContent=""});
 F.addEventListener("submit",e=>{e.preventDefault();const t=M[L],x=X(),S=x?" : ":": ",m=$("#msg");
  if(!R.length){m.textContent=t.none;return}
  const c=$("#country"),l=[t.hi,"",...R.map(r=>{const p=by(r.p);return `${p.n[x]}, ${p.v[r.v][x]}${S}${+r.q>0?r.q+" "+p.u[x]:t.tbc}`}),"",t.co+S+F.company.value.trim(),t.la+S+c.options[c.selectedIndex].text];
  if(F.note.value.trim())l.push(t.no+S+F.note.value.trim());
  const a=document.createElement("a");a.href=`https://wa.me/${SHOP.whatsapp}?text=`+encodeURIComponent(l.join("\n"));a.target="_blank";a.rel="noopener";a.textContent=t.open;
  m.replaceChildren(a);if(!SHOP.whatsapp)m.append(" "+t.mock);
 });
}
const cur=$("nav [aria-current]");if(cur)cur.parentNode.scrollLeft=cur.offsetLeft-20;
lang(L);save();
}
