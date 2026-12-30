const {parseCard}=require('./parse');
const S={id:'x',name:'X',url:'https://x'};
const cases=[
 {title:'Längbrotorg 1 | Norr',text:'Längbrotorg 1 | Norr\n1 rok | 47 m2\nLängbrotorg 1, 70366 Örebro\nPeriodhyra: 6 445,90\nTillgänglig: Omgående - 2026-12-31'},
 {title:'Ekersgatan 14',text:'Ekersgatan 14\nCentralt väster\n2 rok\n58 kvm\nVåning 1tr\nLedig 2027-01-01\n8 965 kr/mån'},
 {title:'Brygghusgatan 10',text:'Brygghusgatan 10 \n Hyra: 6 655 kr/mån\n Rum: 1\n 35 kvm\n Tillträde: 2027-02-01'},
 {title:'',text:'Höglundagatan 48\nNorr\n2 rum och kök\nStorlek\n58.4\nKvm\n9287\nKr/mån\n2027-01-01\nLedig fr.o.m.\nAN-21830\nAnnonsnummer'},
 {title:'',text:'1 rok, Norra Skyttegatan 25 Hyra: 6622 kr Ledig: 1/3 Storlek: 44 kvm Antal rum: 1 LÄS MER'},
 {title:'',text:'Rudbecksgatan 53 Hyra: 11.947 kr Ledig: 1/3 Storlek: 84 kvm Antal rum: 3'},
 {title:'Lindrothsgatan 7 lgh 1002, Örebro',text:'Lindrothsgatan 7 lgh 1002, Örebro 1 rok, Lindrothsgatan Storlek: 44m² Rum: 1 rok Hyra: 7 296 kr/mån Tillträde: Omgående'},
 {title:'Hospitalgatan 4D lgh 1101, Askersund',text:'Hospitalgatan 4D lgh 1101, Askersund 2 rok Storlek: 72m² Hyra: 8 493 kr/mån'},
 {title:'',text:'I det anrika området Södermalm med endast några få minuter till Örebros centrum så finns det nu möjlighet att hyra denna fantastiska lägenhet på 3 RoK!\nAdress: Krontorpsgatan 16\nVåning: 1 Trappa\nRum: 3 RoK\nStorlek: 72m²\nMånadshyra: 12 276 kr (Kallhyra)\nTillgänglig: 1 Januari – 2027'},
 {title:'',text:'Inflytt Enligt ö.k. Butikslokal Köpmangatan 15B 3 rok 116 m² Vån Gatuplan 0 kr/mån'},
 {title:'Toringsgatan 8',text:'Ledig nu\n2 rok49 m²\nToringsgatan 8• Vån BV'},
 {title:'',text:'Studievägen 18 lgh 1103\nSt Katarina studentboende\nInflyttning: 1 feb. 2027\n5784 kr/månad\n30 m 2\n1 rum\n2 trappor\nStudentbostad'},
 {title:'Sturegatan 38, lgh 1201, 2ROK i Örebro',text:'Sturegatan 38, lgh 1201, 2ROK i Örebro',detail:'Antal rum: 2 ROKYta: 80 kvm Vån: 2 tr.Hiss: NejBalkong: NejInflytt: 1 januari eller enligt ÖK.-27Månadshyra: 11. 120 kr'},
 {title:'',text:'Örebro, Örebro\nSörbyängsvägen 33E\n10 814 kr/mån\nInflytt: 2027-01-01\n2 rum • 64m2'},
 {title:'',text:'3 ROK\t80 kvm\t13 776:-\t2027-04\t3\t33A-1301\tKlostergatan 33A, Örebro\tNyproduktion'},
 {title:'',text:'Lägenhet · , Örebro C\nGrubbensgatan 4 Lgh 1301\nGrubbensgatan 4, Söder\n1 rum och kök\n51 m²\nVåning 3\n8 125 kr/mån\nTillträde 2027-02-01'},
];
const assert=require('assert');
const one=(text,want)=>{const l=parseCard({title:'',text},S);for(const k in want)assert.strictEqual(l&&l[k],want[k],text)};
one('Apotekare Reinholds väg 20\nVåning\nvån 6\nRum\n1 rok\nBoarea\n37 kvm\nHyra\n6267:-*',{rooms:1,size:37,rent:6267});
one('Seminarievägen 40\n4 RUM OCH KÖK\nNy hyra från 2027\n10 330 kr/mån',{rooms:4,rent:10330});
one('Luntgatan 43\n1 rok\n34 kvm\nHyra från 2027-02-01\n6 050 kr/mån',{rent:6050});
one('Tillgänglig från 2027-01-01\nVallås torg 1\n6016 kr/mån, 1 rum och kök, 36,4 kvm',{address:'Vallås torg 1',rent:6016});
// Länkar från hyresvärdarnas sidor: bara http(s) släpps igenom, annars används källans egen adress.
const link=url=>parseCard({title:'',text:'Vallås torg 1\n6016 kr/mån, 1 rum och kök, 36,4 kvm',url},S).url;
assert.strictEqual(link('https://vard.se/1'),'https://vard.se/1');
for(const bad of ['javascript:alert(1)','data:text/html,x',' javascript:x']) assert.strictEqual(link(bad),S.url);
for(const c of cases) console.log(JSON.stringify(parseCard(c,S,{detailText:c.detail})));
