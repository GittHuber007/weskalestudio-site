{
/* A remplir par Mehdi : numero international sans + ni espaces, ex. 2126XXXXXXXX. */
const SHOP={whatsapp:""};
const K=["conteneur","cuve","futs","bidons"];
const LAND=["AE","SA","QA","KW","BH","OM","JO","LB","IQ","EG"];
const T={
en:{conteneur:["Full container","20 foot container, loaded with drums or tanks","Drums and tanks are packed on pallets and strapped. The quantity per container is confirmed in the quote.","containers","Red shipping container with open doors, filled with green steel drums on two levels"],
 cuve:["IBC tank","1,000 litres","A caged tank on its own pallet, with a valve at the bottom to draw the oil.","tanks","Caged 1,000 litre tank of golden argan oil on a pallet"],
 futs:["Steel drums","200 litres","Closed metal drums, strapped on pallets. Easy to store and to split between sites.","drums","Four green 200 litre steel drums on a pallet"],
 bidons:["Jerrycans","25 litres","Stacked on pallets, for bottlers and workshops that use the oil little by little.","jerrycans","Pallet of 25 litre jerrycans full of golden argan oil"],
 oils:["Cosmetic oil","Culinary oil","Both"],oi:"Type of oil",
 add:"Ask for a price",pick:"Choose a country",other:"Another country",none:"Enter a quantity for at least one format.",
 hi:"Hello, I would like a wholesale price for argan oil.",co:"Company",la:"Country of delivery",no:"Note",
 open:"Open my request in WhatsApp",mock:"The WhatsApp number is not connected in this mock-up."},
fr:{conteneur:["Conteneur complet","Conteneur de 20 pieds, chargé de fûts ou de cuves","Les fûts et les cuves sont calés sur palettes et sanglés. La quantité par conteneur est confirmée dans le devis.","conteneurs","Conteneur rouge aux portes ouvertes, rempli de fûts en acier verts sur deux niveaux"],
 cuve:["Cuve IBC","1 000 litres","Une cuve grillagée sur sa palette, avec une vanne en bas pour soutirer l’huile.","cuves","Cuve grillagée de 1 000 litres d’huile d’argan dorée sur palette"],
 futs:["Fûts en acier","200 litres","Fûts métalliques fermés, sanglés sur palette. Faciles à stocker et à répartir entre plusieurs sites.","fûts","Quatre fûts verts de 200 litres sur une palette"],
 bidons:["Bidons","25 litres","Empilés sur palette, pour les conditionneurs et les ateliers qui utilisent l’huile au fur et à mesure.","bidons","Palette de bidons de 25 litres remplis d’huile d’argan dorée"],
 oils:["Huile cosmétique","Huile culinaire","Les deux"],oi:"Type d’huile",f4:"Type d’huile",
 add:"Demander un prix",pick:"Choisir un pays",other:"Un autre pays",none:"Indiquez une quantité pour au moins un format.",
 hi:"Bonjour, je souhaite un prix de gros pour de l’huile d’argan.",co:"Société",la:"Pays de livraison",no:"Précision",
 open:"Ouvrir ma demande dans WhatsApp",mock:"Le numéro WhatsApp n’est pas branché sur cette maquette.",
 n1:"Nos produits",n2:"Qui nous sommes",n3:"Livraison",top:"Devis",
 h1:"L’huile d’argan du Maroc, par conteneur",lead:"Nous sommes grossistes marocains. Nous expédions l’huile d’argan en volume aux importateurs, distributeurs et industriels du Moyen-Orient.",cta:"Demander un prix de gros",
 oT:"Ce que nous fournissons",oP:"De l’huile d’argan en volume uniquement. Les prix dépendent de la quantité, du format et du port de livraison.",
 lT:"Comment un conteneur est rempli",lP:"L’huile reste dans ses fûts ou ses cuves. Nous les chargeons sur palettes et nous les sanglons pour que rien ne bouge en mer.",
 l1:"Chargé de fûts",l1p:"Quatre fûts de front, sur deux niveaux de palettes, filmés et sanglés.",l2:"Chargé de cuves",l2p:"Deux cuves de front, sur deux niveaux, avec un coussin d’air entre elles et des sangles à l’avant.",
 aF:"Conteneur ouvert rempli de fûts en acier verts sur deux niveaux, avec une palette de fûts filmée au sol",aC:"Conteneur ouvert rempli de cuves d’huile d’argan ambrée, deux par deux, tenues par des sangles orange",
 tT:"Un grossiste au pays de l’arganier",tP:"L’arganier pousse dans le sud-ouest du Maroc et presque nulle part ailleurs. Nous sommes marocains, nous achetons là où l’huile est produite et nous la vendons en volume aux professionnels du Moyen-Orient.",
 mT:"Deux huiles pour deux marchés",m1:"Huile cosmétique",m1p:"Pressée à partir d’amandons crus. Pour les fabricants de cosmétiques, les marques de soin et les conditionneurs.",
 m2:"Huile culinaire",m2p:"Pressée à partir d’amandons torréfiés, au goût de noisette. Pour les importateurs alimentaires, les conditionneurs et les distributeurs.",
 sT:"Du Maroc jusqu’à votre port",s1:"Votre demande",s1p:"Vous nous indiquez l’huile, le format, le volume et le pays.",s2:"Notre devis",s2p:"Vous recevez un prix de gros, avec les conditions de livraison et le délai par écrit.",s3:"L’expédition",s3p:"Une fois le devis accepté, nous chargeons la commande et l’expédions par bateau depuis le Maroc.",
 qT:"Demander un prix de gros",qP:"Indiquez vos besoins. Votre demande s’ouvre dans WhatsApp, prête à envoyer.",f0:"Quantités",f1:"Société",f2:"Pays de livraison",f3:"Une précision à ajouter (facultatif)",go:"Préparer ma demande",
 foot:"Maquette conçue par Weskale Studio. La marque est un exemple et le site ne prend pas de commandes.",
 aH:"Conteneur ouvert chargé de fûts d’huile, cuves d’huile d’argan dorée sur le quai",aT:"Entrepôt avec des rangées de cuves d’huile et de fûts en acier empilés",aK:"Noix d’argan, coques brisées et amandons clairs sur du lin, avec une pierre lisse",aS:"Porte-conteneurs quittant la côte marocaine en fin de journée"}
};
for(const k in T.fr)if(typeof T.fr[k]==="string")T.fr[k]=T.fr[k].replace(/ ([:?])/g,"\u00a0$1");
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
$$("[data-t]").forEach(e=>T.en[e.dataset.t]=e.textContent);$$("[data-alt]").forEach(e=>T.en[e.dataset.alt]=e.alt);
let L="en";try{if(localStorage.tislitLang==="fr")L="fr"}catch(e){}
function lang(l){
 const q=Object.fromEntries(K.map(k=>[k,$("#q-"+k)?$("#q-"+k).value:""])),land=$("#country").value,oil=Math.max(0,$("#oil").selectedIndex);
 L=l;try{localStorage.tislitLang=l}catch(e){}
 const t=T[l];document.documentElement.lang=l;
 $$("[data-t]").forEach(e=>e.textContent=t[e.dataset.t]);$$("[data-alt]").forEach(e=>e.alt=t[e.dataset.alt]);
 $$("[data-lang]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.lang===l));
 $("#shelf").innerHTML=K.map(k=>`<article><img src="img/${k}.webp" width="1200" height="900" alt="${t[k][4]}"><h3>${t[k][0]}</h3><p><span class="sz">${t[k][1]}</span><br>${t[k][2]}</p><button type="button" class="btn" data-ask="${k}" aria-label="${t.add}, ${t[k][0]}">${t.add}</button></article>`).join("");
 $("#rows").innerHTML=K.map(k=>{const v=[t[k][0],t[k][1],t[k][3]];return `<div class="r"><label for="q-${k}">${v[0]}<small>${v[1]}</small></label><div class="n"><input id="q-${k}" type="number" min="0" step="1" inputmode="numeric" placeholder="0"><span>${v[2]}</span></div></div>`}).join("");
 K.forEach(k=>$("#q-"+k).value=q[k]);
 const N=new Intl.DisplayNames([l],{type:"region"});
 $("#country").innerHTML=`<option value="">${t.pick}</option>`+LAND.map(c=>`<option value="${c}">${N.of(c)}</option>`).join("")+`<option value="X">${t.other}</option>`;
 $("#country").value=land;$("#oil").innerHTML=t.oils.map(o=>`<option>${o}</option>`).join("");$("#oil").selectedIndex=oil;$("#msg").textContent="";
}
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-lang],[data-ask]");if(!b)return;
 if(b.dataset.lang)return lang(b.dataset.lang);
 const i=$("#q-"+b.dataset.ask);$("#quote").scrollIntoView();i.focus({preventScroll:true});
});
$("#f").addEventListener("input",()=>$("#msg").textContent="");
$("#f").addEventListener("submit",e=>{
 e.preventDefault();const t=T[L],f=e.target,S=L==="fr"?" : ":": ",m=$("#msg");
 const w=K.filter(k=>+$("#q-"+k).value>0);
 if(!w.length){m.textContent=t.none;$("#q-conteneur").focus();return}
 const s=$("#country"),x=[t.hi,"",t.oi+S+$("#oil").value,...w.map(k=>{const v=[t[k][0],t[k][1],t[k][3]];return `${v[0]} (${v[1]})${S}${+$("#q-"+k).value} ${v[2]}`}),"",t.co+S+f.company.value.trim(),t.la+S+s.options[s.selectedIndex].text];
 if(f.note.value.trim())x.push(t.no+S+f.note.value.trim());
 const a=document.createElement("a");a.href=`https://wa.me/${SHOP.whatsapp}?text=`+encodeURIComponent(x.join("\n"));a.target="_blank";a.rel="noopener";a.textContent=t.open;
 m.replaceChildren(a);if(!SHOP.whatsapp)m.append(" "+t.mock);
});
lang(L);
}
