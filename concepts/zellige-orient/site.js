{
/* A COMPLETER PAR MEHDI : numero WhatsApp (chiffres seuls, indicatif compris) et prix au m2.
   Tant que price vaut null, le site affiche "Price on request" et ne calcule aucun montant. */
const SHOP={whatsapp:"",currency:"USD"};
const G={
 sage:{size:5,price:null,joint:"#8f8470",img:"img/sage.jpg",w:960,h:1260},
 emerald:{size:10,price:null,joint:"#5c7a62",img:"img/emerald.jpg",w:924,h:344},
 black:{size:10,price:null,joint:"#2a282d",img:"img/black.jpg",w:1482,h:924}
};
const T={
en:{sage:"Sage and water",emerald:"Emerald",black:"Black",
 sageD:"Greens, blue greens and browns, mixed in small squares.",emeraldD:"A deep green that clouds and clears from tile to tile.",blackD:"Near black, with blue and plum reflections.",
 por:"Price on request",per:"per m²",pick:"Choose this glaze",
 altSage:"Wall of small sage, water green and brown zellige squares",altEmerald:"Emerald zellige wall with a hanging mirror and a trailing plant",altBlack:"White kitchen with a glossy black zellige splashback",
 cv:"Scale drawing of your wall",other:"Another country",
 countries:["United Arab Emirates","Saudi Arabia","Qatar","Kuwait","Bahrain","Oman"],
 msg:(g,z,w,h,o,c,s)=>`Hello, I would like a quote for Moroccan zellige.\nGlaze: ${g}, ${z}\nWall: ${w} × ${h} m\nQuantity: ${o} (10% spare included)\nDelivery: ${c}${s?"\nI would like a sample first.":""}`},
fr:{sage:"Sauge et eau",emerald:"Émeraude",black:"Noir",
 sageD:"Des verts, des verts d’eau et des bruns, mêlés en petits carrés.",emeraldD:"Un vert profond qui se voile et s’éclaircit d’un carreau à l’autre.",blackD:"Presque noir, avec des reflets bleus et prune.",
 por:"Prix sur demande",per:"le m²",pick:"Choisir cet émail",
 altSage:"Mur de petits carreaux de zellige sauge, vert d’eau et bruns",altEmerald:"Mur de zellige émeraude, miroir suspendu et plante retombante",altBlack:"Cuisine blanche avec une crédence en zellige noir brillant",
 altHero:"Film lent de murs en zellige : un hammam émeraude, une salle de bains sauge, un patio de riad et une cuisine noire",
 cv:"Dessin à l’échelle de votre mur",other:"Un autre pays",
 countries:["Émirats arabes unis","Arabie saoudite","Qatar","Koweït","Bahreïn","Oman"],
 msg:(g,z,w,h,o,c,s)=>`Bonjour, je souhaite un devis pour du zellige marocain.\nÉmail : ${g}, ${z}\nMur : ${w} × ${h} m\nQuantité : ${o} (10 % de réserve compris)\nLivraison : ${c}${s?"\nJe souhaite d’abord un échantillon.":""}`,
 nav1:"Les émaux",nav2:"Votre mur",nav3:"Livraison",
 h1:"Le zellige marocain, livré au Moyen-Orient",lead:"Des carreaux de terre émaillée, taillés à la main. Trois émaux, vendus au mètre carré pour les cuisines, les salles de bains et les hammams.",
 cta1:"Voir les émaux",cta2:"Mesurer votre mur",gT:"Trois émaux",gP:"La même terre et la même main, avec trois manières très différentes de retenir la lumière.",
 wT:"Votre mur, carreau par carreau",wP:"Indiquez les dimensions. Le dessin est à l’échelle et ses couleurs sont relevées sur les photographies.",
 fG:"Émail",fW:"Largeur (m)",fH:"Hauteur (m)",fC:"Pays de livraison",fS:"Recevoir d’abord un échantillon",ask:"Demander un devis sur WhatsApp",
 rA:"Surface du mur",rN:"Carreaux sur le mur",rO:"À commander, 10 % de réserve compris",rP:"Prix des carreaux",
 kT:"À savoir avant de commander",k1:"Aucun carreau n’est identique",k1p:"La teinte, l’épaisseur et les bords varient d’une pièce à l’autre. Les petits éclats et les piqûres de l’émail font partie de la matière.",
 k2:"Mélanger les cartons",k2p:"Ouvrez plusieurs cartons et mêlez les carreaux avant la pose, pour que les nuances se répartissent sur tout le mur.",
 k3:"Poser serré",k3p:"Le zellige se pose avec des joints très fins. Un carreleur qui connaît déjà la matière fait une vraie différence.",
 dT:"Du Maroc à votre chantier",dP:"Envoyez votre surface et votre pays. Le devis détaille les carreaux, le transport et le délai, avant tout paiement.",dC:"Préparer ma demande",
 foot:"Le zellige marocain pour le Moyen-Orient",mock:"Maquette conçue par Weskale Studio. Ce n’est pas une boutique en ligne."}
};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
$$("[data-t]").forEach(e=>T.en[e.dataset.t]=e.textContent);
T.en.altHero=$("[data-alt]").getAttribute("aria-label");
if(matchMedia("(prefers-reduced-motion:reduce)").matches){const v=$("#film");v.autoplay=false;v.pause()}
let L="en",cur="sage";
try{if(localStorage.zelligeLang==="fr")L="fr"}catch(e){}
const nf=(n,d=0)=>n.toLocaleString(L==="fr"?"fr-FR":"en-GB",{minimumFractionDigits:d,maximumFractionDigits:d});
const money=n=>n.toLocaleString(L==="fr"?"fr-FR":"en-GB",{style:"currency",currency:SHOP.currency});
const cm=k=>`${G[k].size} × ${G[k].size} cm`;
const price=k=>G[k].price==null?T[L].por:`${money(G[k].price)} ${T[L].per}`;
const dim=(e,d)=>{const v=parseFloat(String(e.value).replace(",","."));return v>0?Math.min(Math.max(v,+e.min),+e.max):d};

function lang(l){
 L=l;try{localStorage.zelligeLang=l}catch(e){}
 const t=T[l];document.documentElement.lang=l;
 $$("[data-t]").forEach(e=>e.textContent=t[e.dataset.t]);
 $("[data-alt]").setAttribute("aria-label",t.altHero);
 $$("[data-lang]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.lang===l));
 $$("[data-g]").forEach(a=>{const k=a.dataset.g,g=G[k];
  a.innerHTML=`<img src="${g.img}" width="${g.w}" height="${g.h}" loading="lazy" alt="${t["alt"+k[0].toUpperCase()+k.slice(1)]}"><div class="cap"><h3>${t[k]}</h3><span class="pz">${price(k)}</span><p>${t[k+"D"]}<br>${cm(k)}</p><button type="button" class="lnk" data-pick="${k}">${t.pick}</button></div>`});
 $("#gl").innerHTML=Object.keys(G).map(k=>`<label for="g-${k}"><input type="radio" name="g" id="g-${k}" value="${k}" ${k===cur?"checked":""}><i style="background-image:url(img/sw-${k}.jpg)"></i><b>${t[k]}</b><small>${cm(k)}</small></label>`).join("");
 const i=Math.max(0,$("#c").selectedIndex);
 $("#c").innerHTML=[...t.countries,t.other].map(c=>`<option>${c}</option>`).join("");$("#c").selectedIndex=i;
 $("#cl").innerHTML=t.countries.map(c=>`<li>${c}</li>`).join("");
 draw();
}
function shade(hex,f){const n=parseInt(hex.slice(1),16);return `rgb(${[n>>16,n>>8&255,n&255].map(v=>Math.max(0,Math.min(255,v*f|0))).join()})`}
function calc(){const w=dim($("#w"),3),h=dim($("#h"),1.8),a=w*h,z=G[cur].size/100;
 return{w,h,a,n:Math.ceil(+(w/z).toFixed(6))*Math.ceil(+(h/z).toFixed(6)),o:Math.ceil(+(a*11).toFixed(6))/10}}
function draw(){
 const r=calc(),g=G[cur],cv=$("#cv"),st=$(".stage");
 $("#rA").textContent=nf(r.a,2)+" m²";$("#rN").textContent=nf(r.n);$("#rO").textContent=nf(r.o,1)+" m²";
 $("#pr").hidden=g.price==null;if(g.price!=null)$("#rP").textContent=money(g.price*r.o);
 const mh=innerWidth>820?Math.min(innerHeight*.56,500):340,k=Math.min(st.clientWidth/r.w,mh/r.h),W=Math.round(r.w*k),H=Math.round(r.h*k),d=Math.min(devicePixelRatio||1,2);
 cv.width=W*d;cv.height=H*d;cv.style.width=W+"px";cv.style.height=H+"px";cv.setAttribute("aria-label",`${T[L].cv}, ${T[L][cur]}, ${nf(r.w,1)} × ${nf(r.h,1)} m`);
 const x=cv.getContext("2d");x.scale(d,d);x.fillStyle=g.joint;x.fillRect(0,0,W,H);
 let seed=7;const R=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const p=PAL[cur],s=g.size/100*k,j=Math.min(.7,s*.06),q=()=>(R()-.5)*s*.07;
 for(let Y=0;Y<H;Y+=s)for(let X=0;X<W;X+=s){
  const c=p[R()*p.length|0],f=(cur==='black'?.8:.98)+R()*.26,ang=R();
  const gr=s>7?x.createLinearGradient(X,Y,X+s*ang,Y+s):null;
  if(gr){gr.addColorStop(0,shade(c,f*(1+R()*.16)));gr.addColorStop(1,shade(c,f*(1-R()*.12)))}
  x.fillStyle=gr||shade(c,f);x.beginPath();x.moveTo(X+j+q(),Y+j+q());x.lineTo(X+s-j+q(),Y+j+q());x.lineTo(X+s-j+q(),Y+s-j+q());x.lineTo(X+j+q(),Y+s-j+q());x.fill();
 }
}
document.addEventListener("click",e=>{
 const l=e.target.closest("[data-lang]"),b=e.target.closest("[data-pick]");
 if(l)lang(l.dataset.lang);
 if(b){cur=b.dataset.pick;$("#g-"+cur).checked=true;draw();$("#wall").scrollIntoView()}
});
$("#f").addEventListener("input",e=>{if(e.target.name==="g")cur=e.target.value;draw()});
$("#f").addEventListener("submit",e=>{e.preventDefault();const r=calc();
 const m=T[L].msg(T[L][cur],cm(cur),nf(r.w,1),nf(r.h,1),nf(r.o,1)+" m²",$("#c").value,$("#s").checked);
 window.open(`https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(m)}`,"_blank","noopener")});
let ow=0;addEventListener("resize",()=>{if(innerWidth!==ow){ow=innerWidth;draw()}});
lang(L);
}
