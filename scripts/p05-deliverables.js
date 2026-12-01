'use strict';
const fs=require('fs'),path=require('path'),PptxGenJS=require('pptxgenjs'),JSZip=require('jszip');
const out=process.argv[2]||path.join(__dirname,'../public/livrables');fs.mkdirSync(out,{recursive:true});
const authors='AHMADOU DJEÏNABOU et LIFANJO SEWA EPHRAIM';
const title='P05 - Météo Adamaoua';
const pages=[
  [
    "Introduction générale",
    [
      [
        "Contexte et problématique",
        "Le projet P05 porte sur la conception d’un système de supervision d’un réseau météorologique dans l’Adamaoua. Les informations sur la température, l’humidité, les précipitations et le vent sont utiles pour suivre les conditions agricoles. La difficulté est de stocker et d’interroger un volume important de séries temporelles tout en assurant la disponibilité du système."
      ],
      [
        "Objectifs",
        "L’objectif est de modéliser 150 stations, de prévoir une collecte toutes les cinq minutes sur trois mois, de fournir les requêtes Q1 à Q5, des alertes et un tableau de bord. Le sujet impose également une architecture distribuée Cassandra et MongoDB, le hachage cohérent, le quorum et la résolution des conflits par horodatage."
      ],
      [
        "Périmètre de la réalisation",
        "Les 150 fiches correspondent à des emplacements de démonstration, et non à des capteurs physiques certifiés. Le site public utilise MongoDB Atlas et des données de modèles météorologiques externes. Les expériences Cassandra sont réalisées séparément dans un laboratoire distribué. Ces trois catégories de données ne doivent pas être confondues."
      ]
    ]
  ],
  [
    "Architecture et technologies",
    [
      [
        "Architecture fonctionnelle",
        "Le navigateur communique avec une API REST Node.js/Express. La couche de validation contrôle les identifiants, les unités, les coordonnées et les périodes. React assure l’interface, Chart.js la visualisation et Leaflet la carte interactive. Les utilisateurs disposent de rôles administrateur et observateur."
      ],
      [
        "Architecture cible",
        "Cassandra stocke les observations temporelles et les derniers relevés. MongoDB gère les stations, leurs capteurs, les maintenances, les alertes, les comptes et les sessions. Les écritures entre les deux bases ne constituent pas une transaction distribuée atomique : les opérations dérivées doivent pouvoir être rejouées."
      ],
      [
        "Déploiement public",
        "Vercel héberge l’interface et l’API. MongoDB Atlas est connecté. En l’absence de Cassandra distante, la couche de mesures sélectionne explicitement MongoDB. Le diagnostic /api/health distingue le mode actif et l’état de Cassandra. Les mesures de secours sont séparées des données météorologiques externes."
      ],
      [
        "Sécurité",
        "Les mots de passe sont hachés avec scrypt, les sessions expirent et les routes de modification exigent le rôle administrateur. Les secrets de connexion ne sont pas publiés dans le dépôt. Le compte de démonstration public est en lecture seule."
      ]
    ]
  ],
  [
    "Modélisation des données NoSQL",
    [
      [
        "Cassandra : séries temporelles",
        "La table measurements_by_station_month utilise la clé de partition (station_id, month) et measured_at comme clé de clustering décroissante. Une partition de 30 jours contient théoriquement 8 640 observations. latest_by_station donne le dernier relevé sans parcourir toutes les partitions."
      ],
      [
        "Schéma CQL",
        "PRIMARY KEY ((station_id, month), measured_at)\nWITH CLUSTERING ORDER BY (measured_at DESC);\nNetworkTopologyStrategy : datacenter1 = 3;\nConsistency level : LOCAL_QUORUM."
      ],
      [
        "MongoDB : documents et index",
        "La base meteo_adamaoua contient notamment stations, alerts, users, sessions et settings. Chaque fiche comprend un identifiant, une localité, un département, des coordonnées GeoJSON, des capteurs et un historique de maintenance. Les index department/status et coordinates (2dsphere) facilitent la consultation."
      ],
      [
        "Stockage de démonstration",
        "demo_measurements contient les relevés synthétiques persistants. weather_api_latest conserve les conditions et prévisions mises en cache; weather_api_records conserve les valeurs externes horodatées. Les collections séparent les origines afin de préserver la traçabilité."
      ]
    ]
  ],
  [
    "Requêtes et analyse météorologique",
    [
      [
        "Q1 et Q2",
        "Q1 : consulter les mesures d’une station pendant une journée UTC. Q2 : obtenir le dernier relevé des stations d’un département. L’architecture Cassandra lit les partitions explicites et latest_by_station; le mode public exécute les requêtes sur les documents MongoDB."
      ],
      [
        "Q3, Q4 et Q5",
        "Q3 : calculer le cumul mensuel des précipitations par origine. Q4 : lister les alertes actives. Q5 : identifier les stations actives sans relevé récent, selon un seuil de silence d’une heure. Les résultats indiquent la période et la provenance."
      ],
      [
        "Analytique",
        "La moyenne glissante sur sept jours est pondérée par le nombre de mesures disponibles. Le cumul de pluie correspond à la somme des intervalles. Les alertes sont regroupées par département via le pipeline MongoDB ($lookup, $unwind, $group, $sort). Les seuils de pluie et de sécheresse sont des seuils de démonstration."
      ],
      [
        "Interface",
        "Le tableau de bord, l’historique filtrable, les graphiques, la carte et le laboratoire P05 sont accessibles en français et en anglais. Le mode public conserve les mesures simulées distinctes de l’onglet Météo réelle."
      ]
    ]
  ],
  [
    "Distribution, quorum et concurrence",
    [
      [
        "Hachage cohérent",
        "Cassandra applique Murmur3 à la clé de partition et distribue les plages de jetons entre les nœuds. Le laboratoire a observé le passage de trois à quatre nœuds UN, avec 16 jetons par nœud, soit 48 puis 64 jetons. Le facteur de réplication est resté égal à trois."
      ],
      [
        "Cohérence au quorum",
        "Avec RF = 3, LOCAL_QUORUM exige deux répliques pour une lecture et deux pour une écriture. R + W = 4 > 3. Le test isolé a confirmé la lecture et l’écriture avec un nœud arrêté, puis leur refus lorsque deux nœuds étaient arrêtés."
      ],
      [
        "Dernier écrivain gagnant (LWW)",
        "Le test Cassandra utilise USING TIMESTAMP et writetime(value). La valeur initiale 31 est conservée après le rejeu d’une écriture ancienne de valeur 18; une écriture plus récente donne 35. Le mode public MongoDB utilise une mise à jour conditionnelle selon l’horodatage, distincte de cette expérience Cassandra."
      ],
      [
        "Preuves",
        "Les résultats du laboratoire du 29 novembre 2026 sont associés à l’exécution GitHub Actions 46229697641 et à l’artefact 15297608130. Ils ne prouvent pas que Cassandra est connectée au site public."
      ]
    ]
  ],
  [
    "Données, simulation et dimensionnement",
    [
      [
        "Répartition du réseau",
        "Les 150 profils synthétiques sont répartis dans les cinq départements : Vina, Mbéré, Djérem, Mayo-Banyo et Faro-et-Déo, à raison de 30 par département. Leurs coordonnées servent à interroger des modèles météorologiques et à tester la carte."
      ],
      [
        "Volume cible",
        "Une station produit 12 mesures par heure, soit 288 par jour. Sur 90 jours, le volume attendu est 150 × 90 × 288 = 3 888 000 observations logiques. Avec RF = 3, Cassandra conserve trois répliques, hors tables dérivées et surcoût de stockage. Le volume complet n’est pas confirmé."
      ],
      [
        "Simulation à cinq minutes",
        "Les scripts du laboratoire génèrent des mesures déterministes marquées simulated. Le vérificateur doit compter les lignes réellement enregistrées par station et partition. Le mode web initialise les dernières mesures puis jusqu’à sept jours d’historique à la demande."
      ],
      [
        "Sources externes",
        "Open-Meteo fournit les estimations actuelles et les prévisions. MET Norway est prévu comme secours du point sélectionné. L’archive Open-Meteo permet d’importer 90 jours de réanalyse horaire à la demande; elle n’équivaut pas à une observation physique toutes les cinq minutes."
      ]
    ]
  ],
  [
    "Résultats et validation",
    [
      [
        "Résultats vérifiés au 1er décembre 2026",
        "MongoDB Atlas : 150 profils de stations comptés. L’API Open-Meteo a fourni 150/150 conditions météorologiques, et 150 documents courants ont été confirmés dans weather_api_latest ainsi que 150 dans weather_api_records. Le diagnostic public répond HTTP 200 avec measurementMode = mongodb."
      ],
      [
        "Résultats du laboratoire Cassandra",
        "Les essais du 29 novembre ont confirmé la redistribution de 48 à 64 jetons, le quorum avec un seul nœud indisponible et l’expérience LWW 31 → 31 → 35. La propriété effective après ajout du quatrième nœud était de 74,7 %, 73,2 %, 74,7 % et 77,4 %, avec RF = 3."
      ],
      [
        "Limites et critères restants",
        "Cassandra distante n’est pas connectée au site. Le stockage de 3 888 000 observations à cinq minutes n’est pas vérifié. L’import intégral des archives des 150 emplacements et les tests complets sur iPhone physique restent à valider. Les mesures de modèles externes ne sont pas des relevés de capteurs."
      ],
      [
        "Reproductibilité",
        "Le dépôt contient le fichier Docker Compose, les scripts de génération, de vérification, de quorum, de cluster et le code source de l’application. Les preuves sont consultables dans les artefacts GitHub Actions."
      ]
    ]
  ],
  [
    "Conclusion et références",
    [
      [
        "Conclusion",
        "WeatherLab fournit une interface de supervision et de consultation météorologique, une API, une base documentaire et une architecture Cassandra reproductible pour l’étude des bases distribuées. La démonstration publique montre l’accès aux données externes et leur stockage; le laboratoire illustre les propriétés propres à Cassandra."
      ],
      [
        "Perspectives",
        "Connecter un cluster Cassandra distant, automatiser la collecte périodique, vérifier le volume complet, mesurer les performances, valider la qualité des coordonnées et tester l’ergonomie sur plusieurs appareils physiques."
      ],
      [
        "Références",
        "Sujet TP-BDNS P05, IUT Litech, année académique 2026-2027.\nApache Cassandra : https://cassandra.apache.org/doc/latest/\nMongoDB : https://www.mongodb.com/docs/manual/\nOpen-Meteo : https://open-meteo.com/\nMET Norway : https://api.met.no/\nLeaflet : https://leafletjs.com/"
      ],
      [
        "Accès au projet",
        "Site : https://weatherlab-theta.vercel.app/\nDépôt : https://github.com/ephraimlifanjo/WeatherLab\nPreuves Cassandra : https://github.com/ephraimlifanjo/WeatherLab/actions/runs/46229697641"
      ]
    ]
  ]
];
function clean(s){return s.replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-').replace(/→/g,'->').replace(/≥/g,'>=').replace(/≤/g,'<=').replace(/Δ/g,'delta').replace(/×/g,'x').replace(/œ/g,'oe').replace(/Œ/g,'OE').replace(/[^\x20-\xFF\n]/g,' ');}
function esc(s){return clean(s).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');}
const W=595,H=842,margin=52;
function pdfText(x,y,s,size=11,font='F1',color='0.08 0.08 0.08'){return `${color} rg BT /${font} ${size} Tf ${x} ${y} Td (${esc(s)}) Tj ET\n`;}
function rect(x,y,w,h,color){return `${color} rg ${x} ${y} ${w} ${h} re f\n`;}
function wrap(s,max){const out=[];for(const p of clean(s).split('\n')){let line='';for(const word of p.split(' ')){if(line&&line.length+word.length+1>max){out.push(line);line=word;}else line+=(line?' ':'')+word;}out.push(line);}return out;}
function drawReport(){const objs=[null,'<< /Type /Catalog /Pages 2 0 R >>',null,'<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>'];const kids=[];function page(stream){const n=objs.length;objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${n+1} 0 R >>`);objs.push(`<< /Length ${Buffer.byteLength(stream,'latin1')} >>\nstream\n${stream}endstream`);kids.push(n+' 0 R');}
let p=pdfText(202,754,'IUT LITECH',18,'F2')+pdfText(155,727,'Année académique 2026-2027',13)+pdfText(147,700,'Travaux pratiques - BDNS | Groupe 5',13)+rect(90,682,415,0.8,'0.15 0.20 0.30')+pdfText(204,590,'RAPPORT DE PROJET',19,'F2')+pdfText(132,534,'P05 - Météo Adamaoua',30,'F2')+pdfText(105,498,'Réseau de stations météorologiques',20,'F2')+pdfText(158,461,'Bases de données distribuées',15)+pdfText(163,436,'Cassandra et MongoDB',15)+pdfText(240,344,'Présenté par :',13,'F2')+pdfText(165,314,'AHMADOU DJEÏNABOU',15,'F2')+pdfText(145,291,'LIFANJO SEWA EPHRAIM',15,'F2')+pdfText(165,170,'Dépôt : 1er décembre 2026',13)+pdfText(156,145,'Soutenance : 2 décembre 2026',13);page(p);
let toc=pdfText(margin,754,'SOMMAIRE',22,'F2')+rect(margin,739,491,.8,'0.15 0.20 0.30');for(let i=0;i<pages.length;i++){toc+=pdfText(margin,694-i*35,(i+1)+'.  '+pages[i][0],14,'F1')+pdfText(515,694-i*35,String(i+3),13);}toc+=pdfText(285,38,'2',10);page(toc);
for(let i=0;i<pages.length;i++){const [heading,sections]=pages[i];let y=706;let s=pdfText(margin,793,'IUT Litech - TP-BDNS | Groupe 5',10,'F1')+rect(margin,777,491,.7,'0.65 0.65 0.65')+pdfText(margin,742,(i+1)+'. '+heading,21,'F2');for(const [label,body] of sections){s+=pdfText(margin,y,label,12,'F2','0.10 0.18 0.30');y-=20;const code=body.includes('\n')&&(label==='CQL'||label.includes('Protocole CQL')||label.includes('Agrégation MongoDB')||label.includes('Document station'));const lines=wrap(body,code?77:85);const size=code?10:12;const leading=code?13:18;if(code){s+=rect(margin-5,y-lines.length*leading+5,501,lines.length*leading+14,'0.94 0.96 0.96');}for(const line of lines){s+=pdfText(margin+(code?5:0),y,line,size,code?'F3':'F1');y-=leading;}y-=15;}if(y<56)throw Error('Report overflow '+heading+' y='+y);s+=rect(margin,55,491,0.7,'0.80 0.84 0.85')+pdfText(margin,37,'Groupe 5 | IUT Litech | 2026-2027',9)+pdfText(510,37,String(i+3),9,'F2');page(s);}
objs[2]=`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;let output='%PDF-1.4\n%âãÏÓ\n';const offsets=[0];for(let i=1;i<objs.length;i++){offsets[i]=Buffer.byteLength(output,'latin1');output+=`${i} 0 obj\n${objs[i]}\nendobj\n`;}const xref=Buffer.byteLength(output,'latin1');output+=`xref\n0 ${objs.length}\n0000000000 65535 f \n`+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;fs.writeFileSync(path.join(out,'P05_Rapport_final.pdf'),Buffer.from(output,'latin1'));}

const xml=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function para(t,style='Normal'){return '<w:p><w:pPr><w:pStyle w:val="'+style+'"/></w:pPr>'+String(t).split('\n').map((line,i)=>(i?'<w:r><w:br/></w:r>':'')+'<w:r><w:t xml:space="preserve">'+xml(line)+'</w:t></w:r>').join('')+'</w:p>';}
const pageBreak='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
async function drawWord(){const z=new JSZip();let body=para('IUT LITECH','CoverInstitution')+para('Année académique 2026-2027','Cover')+para('Travaux pratiques BDNS • Groupe 5','Cover')+para('RAPPORT DE PROJET','CoverHeading')+para('P05 – Météo Adamaoua','CoverTitle')+para('Réseau de stations météorologiques','CoverSub')+para('Architecture Cassandra et MongoDB','Cover')+para('Présenté par','CoverHeading')+para('AHMADOU DJEÏNABOU','CoverSub')+para('LIFANJO SEWA EPHRAIM','CoverSub')+para('Dépôt : 1er décembre 2026','Cover')+para('Soutenance : 2 décembre 2026','Cover')+pageBreak+para('Sommaire','Heading1');pages.forEach(([name],i)=>{body+=para((i+1)+'. '+name,'Toc');});pages.forEach(([name,sections],i)=>{body+=pageBreak+para((i+1)+'. '+name,'Heading1');sections.forEach(([label,value])=>{body+=para(label,'Heading2')+para(value,label==='Schéma CQL'?'Code':'Normal');});});
const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';const styles=[
['Normal','Normal','<w:spacing w:after="140" w:line="330" w:lineRule="auto"/><w:jc w:val="both"/>','<w:sz w:val="24"/>'],
['Heading1','Titre 1','<w:keepNext/><w:spacing w:before="120" w:after="260"/><w:outlineLvl w:val="0"/>','<w:b/><w:sz w:val="36"/><w:color w:val="192B43"/>'],
['Heading2','Titre 2','<w:keepNext/><w:spacing w:before="200" w:after="100"/><w:outlineLvl w:val="1"/>','<w:b/><w:sz w:val="26"/>'],
['CoverInstitution','Institution','<w:jc w:val="center"/><w:spacing w:before="350" w:after="180"/>','<w:b/><w:sz w:val="32"/>'],
['Cover','Couverture','<w:jc w:val="center"/><w:spacing w:after="130"/>','<w:sz w:val="26"/>'],
['CoverHeading','Rubrique couverture','<w:jc w:val="center"/><w:spacing w:before="850" w:after="220"/>','<w:b/><w:sz w:val="30"/>'],
['CoverTitle','Titre couverture','<w:jc w:val="center"/><w:spacing w:before="240" w:after="200"/>','<w:b/><w:sz w:val="54"/><w:color w:val="192B43"/>'],
['CoverSub','Sous-titre couverture','<w:jc w:val="center"/><w:spacing w:after="180"/>','<w:b/><w:sz w:val="31"/>'],
['Toc','Sommaire','<w:spacing w:before="100" w:after="200"/>','<w:sz w:val="28"/>'],
['Code','Code','<w:spacing w:before="100" w:after="140" w:line="280" w:lineRule="auto"/>','<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="20"/>']];
z.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>');
z.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
z.file('word/_rels/document.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>');
z.file('word/styles.xml','<w:styles xmlns:w="'+ns+'"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault></w:docDefaults>'+styles.map(([id,name,p,r])=>'<w:style w:type="paragraph" w:styleId="'+id+'"'+(id==='Normal'?' w:default="1"':'')+'><w:name w:val="'+name+'"/><w:pPr>'+p+'</w:pPr><w:rPr>'+r+'</w:rPr></w:style>').join('')+'</w:styles>');
z.file('word/document.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="'+ns+'" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>'+body+'<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1360" w:right="1360" w:bottom="1360" w:left="1360" w:header="650" w:footer="650" w:gutter="0"/><w:titlePg/></w:sectPr></w:body></w:document>');
z.file('word/footer1.xml','<w:ftr xmlns:w="'+ns+'"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>P05 – Météo Adamaoua  |  </w:t></w:r><w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>');
fs.writeFileSync(path.join(out,'P05_Rapport_final.docx'),await z.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));}

async function drawDeck(){
 const pptx=new PptxGenJS();pptx.layout='LAYOUT_WIDE';pptx.author=authors;pptx.subject='TP-BDNS P05';pptx.title=title;pptx.lang='fr-FR';
 const N='142D49',B='205EA4',T='187B78',M='62758B',P='EAF2FB',G='F3F7FA',W='FFFFFF',Y='F2C66D';
 const sh=pptx.ShapeType;
 function box(s,x,y,w,h,c,rad=false){s.addShape(rad?sh.roundRect:sh.rect,{x,y,w,h,rectRadius:.14,line:{color:c,transparency:100},fill:{color:c},radius:.15});}
 function tx(s,t,x,y,w,h,o={}){s.addText(t,{x,y,w,h,fontFace:'Aptos',fontSize:18,color:N,margin:0,breakLine:false,valign:'mid',...o});}
 function line(s,x,y,w,c='DAE3EC'){s.addShape(sh.line,{x,y,w,h:0,line:{color:c,width:1}});}
 function base(n,k,title,sub){const s=pptx.addSlide();s.background={color:W};tx(s,k.toUpperCase(),.65,.35,12,.28,{fontSize:12,bold:true,color:T,charSpacing:1.8});tx(s,title,.65,.85,12,1,{fontSize:32,bold:true});if(sub)tx(s,sub,.68,1.8,12,.42,{fontSize:16,color:M});line(s,.65,6.94,12);tx(s,'IUT LITECH  ·  GROUPE 5  ·  P05 WEATHERLAB',.65,7.05,10,.23,{fontSize:10,color:M});tx(s,String(n).padStart(2,'0'),11.65,7.05,1,.23,{fontSize:10,align:'right',color:M});return s;}
 function stat(s,x,y,w,h,v,l,detail,c=P){box(s,x,y,w,h,c,true);tx(s,v,x+.24,y+.23,w-.48,.82,{fontSize:42,bold:true,color:B});tx(s,l,x+.24,y+1.15,w-.48,.42,{fontSize:18,bold:true});tx(s,detail,x+.24,y+1.68,w-.48,h-1.82,{fontSize:14,color:M,valign:'top'});}
 function card(s,x,y,w,h,label,body,c=G){box(s,x,y,w,h,c,true);tx(s,label,x+.22,y+.18,w-.44,.42,{fontSize:18,bold:true,color:T});tx(s,body,x+.22,y+.72,w-.44,h-.9,{fontSize:17,valign:'top'});}
 function arrow(s,x,y){tx(s,'→',x,y,.52,.5,{fontSize:26,bold:true,color:T,align:'center'});}
 let s=pptx.addSlide();s.background={color:N};box(s,8.95,0,4.383,7.5,B);s.addShape(sh.ellipse,{x:9.4,y:.8,w:3.25,h:3.25,line:{color:'7DADE5',width:1.5,transparency:35},fill:{color:'3978B8',transparency:40}});s.addShape(sh.ellipse,{x:10.02,y:1.42,w:2.02,h:2.02,line:{transparency:100},fill:{color:Y}});tx(s,'IUT LITECH  /  TP-BDNS',.7,.55,7.8,.35,{fontSize:13,bold:true,color:'A9CCE9',charSpacing:1.4});tx(s,'Météo\nAdamaoua',.7,1.45,8,2.25,{fontSize:54,bold:true,color:W});tx(s,'Réseau de stations météorologiques\nArchitecture Cassandra + MongoDB',.73,3.87,7.7,1,{fontSize:23,color:'D6E7F7'});line(s,.72,5.14,7.3,'6D90B4');tx(s,'AHMADOU DJEÏNABOU\nLIFANJO SEWA EPHRAIM',.74,5.36,7.8,.9,{fontSize:18,bold:true,color:W});tx(s,'GROUPE 5  ·  2026–2027',.74,6.82,7.5,.3,{fontSize:12,color:'A9CCE9'});tx(s,'P05',9.6,4.65,3.1,1,{fontSize:58,bold:true,color:W,align:'center'});
 s=base(2,'01 / Contexte','Un réseau météorologique à grande échelle','Dimensionnement théorique : 90 jours de collecte à cinq minutes.');stat(s,.65,2.55,3.85,2.75,'150','stations','Cinq départements');stat(s,4.75,2.55,3.85,2.75,'5 min','intervalle','288 relevés/jour/station');stat(s,8.85,2.55,3.82,2.75,'3,89 M','observations','Volume cible, non vérifié');tx(s,'Objectif : interroger efficacement les séries temporelles et résister aux pannes.',.7,5.83,11.9,.64,{fontSize:20,bold:true});
 s=base(3,'02 / Architecture','Deux bases, un système de supervision','L’architecture cible distingue données temporelles et documents.');card(s,.65,2.65,2.55,1.8,'Entrées','Capteurs / simulateur\nAPI météo');arrow(s,3.3,3.2);card(s,3.87,2.65,2.65,1.8,'API Express','Validation\nAuthentification');arrow(s,6.62,3.2);card(s,7.2,2.38,2.55,1.52,'Cassandra','Séries temporelles',P);card(s,7.2,4.02,2.55,1.52,'MongoDB','Documents / alertes');arrow(s,9.87,3.65);card(s,10.4,2.92,2.25,2.05,'React','Carte\nGraphiques\nHistorique');tx(s,'Site public : MongoDB actif pour les mesures ; Cassandra étudiée en laboratoire.',.7,6.1,11.9,.5,{fontSize:16,color:M});
 s=base(4,'03 / Modèle Cassandra','Partitionner selon les requêtes','Une partition = une station et un mois UTC.');box(s,.65,2.55,12,1.1,N,true);tx(s,'PRIMARY KEY ((station_id, month), measured_at)',.95,2.78,11.4,.64,{fontFace:'Consolas',fontSize:25,color:W,bold:true});card(s,.65,3.94,5.86,2.25,'Partition composite','Accès ciblé par station / mois.\n8 640 lignes pour 30 jours.');card(s,6.8,3.94,5.85,2.25,'Dernier relevé','latest_by_station : lecture sans balayage de tout l’historique.');
 s=base(5,'04 / MongoDB','Des documents flexibles et géolocalisés','150 fiches de démonstration vérifiées dans Atlas.');const deps=['Vina','Mbéré','Djérem','Mayo-Banyo','Faro-et-Déo'];deps.forEach((d,i)=>{const y=2.56+i*.67;tx(s,d,.75,y,2.0,.34,{fontSize:16,bold:true});box(s,2.85,y+.05,4.35,.24,'E4EDF7');box(s,2.85,y+.05,4.35,.24,B);tx(s,'30',7.35,y,.7,.34,{fontSize:16,bold:true});});card(s,8.65,2.55,3.98,3.55,'Collections','stations\nalerts / users / sessions\nweather_api_records\nIndex 2dsphere et département',G);tx(s,'Coordonnées de test : aucune certification de capteurs physiques.',.7,6.35,11.9,.32,{fontSize:13,color:M});
 s=base(6,'05 / Requêtes','Cinq requêtes pour exploiter le réseau','Accès par période, département et statut.');const qs=[['Q1','Mesures du jour'],['Q2','Dernier relevé par département'],['Q3','Cumul mensuel de pluie'],['Q4','Alertes ouvertes'],['Q5','Stations silencieuses']];qs.forEach(([q,l],i)=>{const y=2.47+i*.78;box(s,.65,y,1.18,.6,B,true);tx(s,q,.65,y,1.18,.6,{fontSize:17,color:W,bold:true,align:'center'});tx(s,l,2.05,y,10,.6,{fontSize:21,bold:true});line(s,2.05,y+.7,10.45);});
 s=base(7,'06 / Données météo','Des sources externes, un stockage réel','Open-Meteo Forecast + Archive ; MET Norway en secours prévu.');stat(s,.65,2.47,5.75,2.8,'150/150','points alimentés','Conditions externes vérifiées le 1er décembre',P);stat(s,6.65,2.47,5.98,2.8,'150','documents courants','MongoDB Atlas : weather_api_latest',G);tx(s,'Historique de 90 jours : import horaire à la demande. Ces estimations ne sont pas des observations physiques à cinq minutes.',.75,5.65,11.75,.85,{fontSize:18,color:M});
 s=base(8,'07 / Distribution','Passage de trois à quatre nœuds','Résultat du laboratoire Cassandra du 29 novembre 2026.');tx(s,'AVANT',.8,2.56,5.5,.35,{fontSize:15,bold:true,color:T});tx(s,'APRÈS',7.05,2.56,5.5,.35,{fontSize:15,bold:true,color:T});[3,4].forEach((n,g)=>{for(let j=0;j<n;j++){const x=(g?7.05:.8)+j*1.25;s.addShape(sh.ellipse,{x,y:3.18,w:1.02,h:1.02,line:{transparency:100},fill:{color:g?B:T}});tx(s,String(j+1),x,3.18,1.02,1.02,{fontSize:25,color:W,bold:true,align:'center'});}});arrow(s,6.07,3.47);tx(s,'48 jetons',.8,4.62,5.2,.6,{fontSize:31,bold:true});tx(s,'64 jetons',7.05,4.62,5.2,.6,{fontSize:31,bold:true});tx(s,'16 jetons par nœud · RF reste égal à 3.',.8,6.03,11.8,.45,{fontSize:18,color:M});
 s=base(9,'08 / Cohérence','Le quorum résiste à une panne','LOCAL_QUORUM : R = 2, W = 2, N = 3 répliques.');box(s,.65,2.5,12,1.25,N,true);tx(s,'2 + 2 = 4 > 3',.65,2.5,12,1.25,{fontSize:42,color:W,bold:true,align:'center'});card(s,.65,4.03,5.85,2.05,'1 nœud arrêté','Lecture et écriture réussies.','E7F3EF');card(s,6.8,4.03,5.85,2.05,'2 nœuds arrêtés','Quorum impossible : opérations refusées.','F9EFE9');
 s=base(10,'09 / Concurrence','Last Write Wins : l’horodatage décide','Expérience réelle Cassandra, ligne isolée.');[['31','Écriture initiale'],['31','Rejeu ancien de 18'],['35','Écriture plus récente']].forEach(([v,l],i)=>{const x=.7+i*4.12;stat(s,x,2.65,3.75,2.65,v,l,i===1?'Valeur conservée':'Valeur lue',i===1?G:P);if(i<2)arrow(s,x+3.8,3.42);});tx(s,'USING TIMESTAMP et writetime(value) ; le site public utilise une expérience conditionnelle MongoDB distincte.',.75,5.81,11.9,.65,{fontSize:17,color:M});
 s=base(11,'10 / Validation','Résultats acquis et limites','Bilan de la démonstration publique et du laboratoire.');card(s,.65,2.48,5.85,3.8,'Vérifié','150 profils Atlas\n150 points météo API\nHTTP 200 sur /api/health\n3 → 4 nœuds Cassandra en laboratoire\nQuorum et LWW','E7F3EF');card(s,6.8,2.48,5.85,3.8,'À confirmer','Cassandra distante\n3 888 000 mesures stockées\nArchives des 150 emplacements\nTests physiques sur iPhone','F9F2E8');
 s=pptx.addSlide();s.background={color:N};tx(s,'CONCLUSION',.72,.57,12,.4,{fontSize:14,color:'A9CCE9',bold:true,charSpacing:2});tx(s,'Une architecture distribuée,\nune météo consultable.',.72,1.25,12,2.0,{fontSize:42,bold:true,color:W});tx(s,'Démonstration du site  •  Q1–Q5  •  Carte  •  Preuves Cassandra',.75,3.55,11.8,.65,{fontSize:20,color:'D6E7F7'});line(s,.75,4.55,11.8,'6D90B4');tx(s,'weatherlab-theta.vercel.app',.75,4.9,11.8,.5,{fontSize:23,color:Y,bold:true,hyperlink:{url:'https://weatherlab-theta.vercel.app/'}});tx(s,'github.com/ephraimlifanjo/WeatherLab',.75,5.62,11.8,.4,{fontSize:18,color:W,hyperlink:{url:'https://github.com/ephraimlifanjo/WeatherLab'}});tx(s,'Merci pour votre attention.',.75,6.65,11.8,.4,{fontSize:18,color:'A9CCE9'});
 await pptx.writeFile({fileName:path.join(out,'P05_Presentation_final.pptx')});
}
(async()=>{drawReport();await drawWord();await drawDeck();})().catch(e=>{console.error(e);process.exitCode=1;});
