/* Reference listings. No quote values are contained in the catalogue. */
(function(root){
'use strict';
const markets={BME:{suffix:'MC',name:'Bolsa española (Madrid)',currency:'EUR'},NYSE:{suffix:'US',name:'NYSE (Nueva York)',currency:'USD'},NASDAQ:{suffix:'US',name:'Nasdaq (EE. UU.)',currency:'USD'},NYSEARCA:{suffix:'US',name:'NYSE Arca (EE. UU.)',currency:'USD'},NYSEAMERICAN:{suffix:'US',name:'NYSE American (EE. UU.)',currency:'USD'},BATS:{suffix:'US',name:'Cboe BZX (EE. UU.)',currency:'USD'},ETR:{suffix:'DE',name:'Xetra (Alemania)',currency:'EUR'},FRA:{suffix:'F',name:'Fráncfort (Alemania)',currency:'EUR'},EPA:{suffix:'PA',name:'Euronext París (Francia)',currency:'EUR'},AMS:{suffix:'AS',name:'Euronext Ámsterdam (Países Bajos)',currency:'EUR'},LON:{suffix:'LSE',name:'Londres (Reino Unido)',currency:''},BIT:{suffix:'MI',name:'Milán (Italia)',currency:'EUR'},ELI:{suffix:'LS',name:'Lisboa (Portugal)',currency:'EUR'},EBR:{suffix:'BR',name:'Bruselas (Bélgica)',currency:'EUR'},SWX:{suffix:'SW',name:'SIX (Suiza)',currency:'CHF'},TSE:{suffix:'TO',name:'Toronto',currency:'CAD'},TYO:{suffix:'TSE',name:'Tokio',currency:'JPY'},HEL:{suffix:'HE',name:'Helsinki (Finlandia)',currency:'EUR'},CPH:{suffix:'CO',name:'Copenhague (Dinamarca)',currency:'DKK'},STO:{suffix:'ST',name:'Estocolmo (Suecia)',currency:'SEK'},OSL:{suffix:'OL',name:'Oslo (Noruega)',currency:'NOK'},ASX:{suffix:'AU',name:'Sídney',currency:'AUD'},HKG:{suffix:'HK',name:'Hong Kong',currency:'HKD'},VIE:{suffix:'VI',name:'Viena (Austria)',currency:'EUR'}};
// Google Finance's published European exchanges plus EODHD-only markets.
Object.assign(markets,{
 WSE:{suffix:'WAR',name:'Varsovia (Polonia)',currency:'PLN'},
 ICE:{suffix:'ICE',name:'Nasdaq Islandia',currency:'ISK',eodhd:false},
 RSE:{suffix:'RIG',name:'Nasdaq Riga (Letonia)',currency:'EUR',eodhd:false},
 TAL:{suffix:'TAL',name:'Nasdaq Tallin (Estonia)',currency:'EUR',eodhd:false},
 VSE:{suffix:'VIL',name:'Nasdaq Vilna (Lituania)',currency:'EUR',eodhd:false},
 IST:{suffix:'IS',name:'Estambul (Turquía)',currency:'TRY',eodhd:false},
 DUB:{suffix:'IR',name:'Euronext Dublín (Irlanda)',currency:'EUR',google:false},
 ATH:{suffix:'AT',name:'Atenas (Grecia)',currency:'EUR',google:false},
 PRA:{suffix:'PR',name:'Praga (Chequia)',currency:'CZK',google:false},
 BUD:{suffix:'BUD',name:'Budapest (Hungría)',currency:'HUF',google:false},
 BVB:{suffix:'RO',name:'Bucarest (Rumanía)',currency:'RON',google:false},
 ZAG:{suffix:'ZSE',name:'Zagreb (Croacia)',currency:'EUR',google:false},
});
markets.OSL.google=false;
const european=['BME','ETR','FRA','EPA','BIT','AMS','ELI','EBR','LON','SWX','VIE','CPH','HEL','STO','OSL','WSE','DUB','ATH','PRA','BUD','BVB','ZAG','ICE','RSE','TAL','VSE','IST'];
const marketOptions=()=>[...european,...Object.keys(markets).filter(k=>!european.includes(k))].map(k=>({value:k,label:markets[k].name}));
const keyFor=x=>x.googleSymbol||x.ticker;
const matchesMarket=(x,market)=>!market||x.marketId===market||(x.googleSymbol&&x.googleSymbol.split(':')[0]===market);
const arr=[];
function listing(exchange,code,name,isin='',type='Acción',aliases='',source='Catálogo'){
 const m=markets[exchange];if(!m||!/^[A-Z0-9][A-Z0-9._-]{0,20}$/.test(code)||!name||!root.Burtsa?.validTicker(code+'.'+m.suffix))return null;
 return {name:String(name).slice(0,100),code,ticker:code+'.'+m.suffix,localTicker:code+'.'+m.suffix,exchange:m.suffix,marketName:m.name,currency:m.currency,type,isin,marketId:exchange,googleSymbol:m.google===false?'':exchange+':'+code,eodhd:m.eodhd!==false,aliases,source,local:true,price:null,date:null};
}
function add(exchange,rows){for(const [code,name,isin,type,aliases] of rows){const x=listing(exchange,code,name,isin,type,aliases);if(x&&!arr.some(v=>keyFor(v)===keyFor(x)))arr.push(x);}}
/* Spanish listings (mercado continuo and BME Growth) documented by BME, reviewed 2026-12-21;
   names include common search aliases. */
add('BME',[
 ['A3M','Atresmedia','ES0109427734','Acción','Antena 3'],['ACS','ACS','ES0167050915'],['ACX','Acerinox','ES0132105018'],['ADX','Audax Renovables','ES0136463017'],
 ['ADZ','Adolfo Domínguez','ES0106000013','Acción','Adolfo Dominguez'],['AEDAS','Aedas Homes','ES0105287009'],['AENA','Aena','ES0105046017'],['AI','Airtificial','ES0152768612'],
 ['AIR','Airbus','NL0000235190','Acción','Airbus SE'],['ALM','Almirall','ES0157097017'],['ALNT','Alantra Partners','ES0126501131','Acción','Alantra'],['AMP','Amper','ES0109260291'],
 ['AMS','Amadeus IT Group','ES0109067019','Acción','Amadeus'],['ANA','Acciona','ES0125220311'],['ANE','Acciona Energía','ES0105563003'],['APAM','Aperam','LU0569974404'],
 ['ARM','Árima Real Estate','ES0105376059','Acción','Arima'],['ART','Arteche','ES0105521001'],['ATRY','Atrys Health','ES0105148003'],['AZK','Azkoyen','ES0112458312'],
 ['BBVA','BBVA','ES0113211835','Acción','Banco Bilbao Vizcaya Argentaria'],['BKT','Bankinter','ES0113679I37'],['BKY','Berkeley Energía','AU000000BKY0'],['CABK','CaixaBank','ES0140609019','Acción','La Caixa'],
 ['CAF','CAF','ES0121975009','Acción','Construcciones y Auxiliar de Ferrocarriles'],['CASH','Prosegur Cash','ES0105229001','Acción','Prosegur Cash'],['CBAV','Clínica Baviera','ES0119037010','Acción','Clinica Baviera'],['CCEP','Coca-Cola Europacific Partners','GB00BDCPN049','Acción','Coca Cola'],
 ['CEV','Cevasa','ES0132955008'],['CIE','CIE Automotive','ES0105630315','Acción','CIE'],['CIRSA','Cirsa','ES0105884011'],['CLEO','Cleop','ES0158300410'],
 ['CLNX','Cellnex Telecom','ES0105066007'],['CMO','Cementos Molins','ES0117360117'],['COL','Colonial SFL','ES0139140174','Acción','Colonial Inmobiliaria Colonial'],['COXG','Cox Group','ES0105848008'],
 ['DESA','DESA','ES0126251018'],['DIA','DIA','ES0126775008','Acción','Distribuidora Internacional de Alimentación'],['DIGIS','DIGI Spain Telecom','ES0106043005','Acción','DIGI'],['DOM','Global Dominion','ES0105130001','Acción','Dominion'],
 ['EAT','AmRest Holdings','ES0105375002','Acción','AmRest'],['EBRO','Ebro Foods','ES0112501012','Acción','Ebro'],['EDR','eDreams ODIGEO','LU1048328220','Acción','eDreams'],['ELE','Endesa','ES0130670112'],
 ['ENC','Ence Energía y Celulosa','ES0130625512','Acción','Ence'],['ENER','Ecoener','ES0105548004','Acción','Ecoener'],['ENG','Enagás','ES0130960018'],['ENO','Elecnor','ES0129743318'],
 ['EZE','Ezentis','ES0172708234'],['FAE','Faes Farma','ES0134950F36','Acción','Faes'],['FCC','FCC','ES0122060314'],['FDR','Fluidra','ES0137650018'],
 ['FER','Ferrovial','NL0015001FS8','Acción','Ferrovial SE'],['GAM','GAM','ES0141571192','Acción','General de Alquiler de Maquinaria'],['GEST','Gestamp Automoción','ES0105223004','Acción','Gestamp'],['GRE','Grenergy Renovables','ES0105079000','Acción','Grenergy'],
 ['GRF','Grifols clase A','ES0171996087','Acción','Grifols'],['GRF.P','Grifols clase B','ES0171996095','Acción','Grifols B'],['GSJ','Grupo San José','ES0180918015','Acción','San José'],['HBX','HBX Group','GB00BNXJB679'],
 ['HOME','Neinor Homes','ES0105251005','Acción','Neinor'],['IAG','IAG','ES0177542018','Acción','International Airlines Group Iberia British Airways'],['IBE','Iberdrola','ES0144580Y14'],['IBG','Iberpapel Gestión','ES0147561015','Acción','Iberpapel'],
 ['IDR','Indra Sistemas','ES0118594417','Acción','Indra'],['IMC','Inmocemento','ES0105836003','Acción','Inmocemento'],['INDXA','Indexa Capital Group','ES0105702007','Acción','Indexa'],['ISE','Innovative Solutions Ecosystem','ES0143421073'],
 ['ISUR','Inmobiliaria del Sur','ES0154653911','Acción','Inmobiliaria del Sur'],['ITX','Inditex','ES0148396007','Acción','Zara'],['IZER','Izertis','ES0105449005','Acción','Izertis'],['LDA','Línea Directa Aseguradora','ES0105546008','Acción','Línea Directa'],
 ['LGT','Lingotes Especiales','ES0158480311'],['LIB','Libertas 7','ES0137998A12'],['LOG','Logista','ES0105027009','Acción','Compañía de Distribución Integral Logista'],['MAP','Mapfre','ES0124244E34'],
 ['MCM','Miquel y Costas','ES0164180012'],['MDF','Duro Felguera','ES0162600003'],['MEL','Meliá Hotels International','ES0176252718','Acción','Meliá'],['MFEA','MFE-MediaForEurope clase A','NL0015001OI1','Acción','MediaForEurope Mediaset'],
 ['MRL','Merlin Properties','ES0105025003','Acción','Merlin'],['MTB','Montebalito','ES0116494016'],['MTS','ArcelorMittal','LU1598757687'],['MVC','Metrovacesa','ES0105122024','Acción','Metrovacesa'],
 ['NEA','Nicolás Correa','ES0166300212','Acción','Nicolas Correa'],['NTGY','Naturgy','ES0116870314','Acción','Naturgy Energy Group'],['NTH','Naturhouse Health','ES0105043006','Acción','Naturhouse'],['NXT','Nextil','ES0126962069'],
 ['NYE','Nyesa Valores Corporación','ES0150480194'],['OHLA','OHLA','ES0142090317'],['OLE','Deoleo','ES0110047919'],['ORY','Oryzon Genomics','ES0167733015'],
 ['PHM','PharmaMar','ES0169501022'],['PRM','Prim','ES0170884417'],['PRS','Prisa','ES01717430J3'],['PSG','Prosegur','ES0175438003'],
 ['PUIG','Puig Brands clase B','ES0105777017','Acción','Puig'],['PVA','Pescanova','ES0169350016'],['R4','Renta 4 Banco','ES0173358039','Acción','Renta 4'],['RED','Redeia','ES0173093024','Acción','Red Eléctrica'],
 ['REN','Renta Corporación','ES0173365018','Acción','Renta Corporacion'],['REP','Repsol','ES0173516115'],['RIO','Bodegas Riojanas','ES0115002018','Acción','Riojanas'],['RJF','Laboratorios Reig Jofre','ES0165359029','Acción','Laboratorios Reig Jofre Reig Jofre'],
 ['RLIA','Realia Business','ES0173908015','Acción','Realia'],['ROVI','Laboratorios Rovi','ES0157261019'],['SAB','Banco Sabadell','ES0113860A34','Acción','Sabadell'],['SAN','Banco Santander','ES0113900J37','Acción','Santander'],
 ['SCYR','Sacyr','ES0182870214'],['SLR','Solaria','ES0165386014','Acción','Solaria Energía'],['SOL','Soltec Power Holdings','ES0105513008','Acción','Soltec'],['SQRL','Squirrel Media','ES0183304080','Acción','Squirrel'],
 ['TEF','Telefónica','ES0178430E18','Acción','Telefonica Movistar'],['TLGO','Talgo','ES0105065009','Acción','Talgo'],['TRE','Técnicas Reunidas','ES0178165017','Acción','Tecnicas Reunidas'],['TSK','Grupo TSK','ES0105394003','Acción','TSK'],
 ['TUB','Tubacex','ES0132945017'],['UBS','Urbas Grupo Financiero','ES0182280018','Acción','Urbas'],['UNI','Unicaja Banco','ES0180907000','Acción','Unicaja'],['VID','Vidrala','ES0183746314'],
 ['VIS','Viscofan','ES0184262212'],['VOC','Vocento','ES0114820113','Acción','Vocento'],['480S','Cuatroochenta','ES0105509006','Acción','Cuatroochenta 480'],['AIG','Andino Inversiones Global','ES0105744009'],
 ['AKL','Akiles Corporation','BG1100005179'],['ALC','Altia','ES0113312021','Acción','Altia Consultores'],['ALQ','Alquiber','ES0105366001','Acción','Alquiber Quality'],['AMEN','Aeternal Mentis','ES0105588000'],
 ['APG','Axon Partners Group','ES0105659009','Acción','Axon'],['ATSI','Atsistemas','ES0105691002'],['BST','Biotechnology Assets','ES0184980003','Acción','Biotech'],['BYTE','ByteTravel','ES0105817003'],
 ['CITY','Intercity','ES0105606190','Acción','Club de Fútbol Intercity'],['CLR','Clerhp','ES0105121000','Acción','Clerhp Estructuras'],['COM','Catenon','ES0112320009'],['COXE','Cox Energy','MX01CO0U0028','Acción','Cox Energy México'],
 ['DOMO','Domo Activos','ES0105283008'],['EBROM','Ebro Motors Group EV','ES0105725008','Acción','Ebro EV Motors Ebro'],['EEP','Euroespes','ES0133421000'],['EIDF','EiDF','ES0105517025','Acción','EiDF Energía Innovación y Desarrollo Fotovoltaico'],
 ['ELZ','Elzinc','ES0105227013','Acción','elZinc'],['END','Endurance Motive','ES0105589008'],['ENRS','Enerside Energy','ES0105634002'],['ETC','Energy Solar Tech','ES0105687000'],
 ['FACE','FacePhi','ES0105029005','Acción','FacePhi Biometría'],['GGC','General de Galerías Comerciales','ES0105195004','Acción','Galerías Comerciales'],['GGR','Greening Group Global','ES0105709002','Acción','Greening'],['GIGA','Gigas Hosting','ES0105093001','Acción','Gigas'],
 ['GRI','Griñó Ecologic','ES0143328005'],['HAN','Hannun','ES0105637005'],['HLZ','Holaluz','ES0105456026','Acción','Holaluz-Clidom'],['IFLEX','iFlex Flexible Packaging','ES0105684007'],
 ['IKM','1nkemia','ES0156303002','Acción','1nkemia IUCT Group'],['KOM','Kompuestos','ES0105425005'],['LAB','Labiana Health','ES0105638003','Acción','Labiana'],['LLN','Lleida.net','ES0105089009','Acción','Lleida Networks'],
 ['LLYC','LLYC','ES0105591004'],['MAKS','Making Science','ES0105463006','Acción','Making Science Group'],['NAT','Natac Natural Ingredients','ES0171613005','Acción','Natac'],['NBI','NBI Bearings Europe','ES0105062022','Acción','NBI Bearings'],
 ['NZI','NZI Helmets','ES0105804001'],['OPTS','Optare Solutions','ES0105818019'],['PANG','Pangaea Oncology','ES0105221008','Acción','Pangaea'],['PAR','Parlem Telecom','ES0105561007','Acción','Parlem'],
 ['PTCA','Prática Produtos','BRPTCAACNOR9'],['RBT','Robot','ES0105225009'],['RDG','Redegal','ES0105857033'],['SAI','Substrate Artificial Intelligence','ES0105650008','Acción','Substrate AI'],
 ['SAI.B','Substrate Artificial Intelligence clase B','ES0105650073','Acción','Substrate AI B'],['SCO','Seresco','ES0175589029'],['SEC','Secuoya Grupo de Comunicación','ES0131703003','Acción','Secuoya'],['SNG','Sngular','ES0105611000','Acción','Sngular'],
 ['SPH','SolarProfit','ES0105621009'],['STNA','Santa Ana Global Enterprises','ES0105852000'],['TQT','Technomeca Aerospace','ES0105076006'],['TRTK','Treelogic','ES0105909008','Acción','Tree Technology Treelogic'],
 ['UMB','Umbrella Global Energy','ES0105670006','Acción','Umbrella'],['VANA','Vanadi Coffee','ES0105716130','Acción','Vanadi'],['VYT','Vytrus Biotech','ES0105618005','Acción','Vytrus'],['YABA','Jaba I Inversiones Inmobiliarias SOCIMI','ES0105098000'],
 ['YADR','Adriano Care SOCIMI','ES0105405007'],['YADV','Advero Properties SOCIMI','ES0105448007'],['YAI1','All Iron RE I SOCIMI','ES0105495008'],['YARP','Arrienda Rental Properties SOCIMI','ES0105383006'],
 ['YATO','Atom Hoteles SOCIMI','ES0105318002'],['YAZR','Azaria Rental SOCIMI','ES0105373007'],['YBAR','Barcino Property SOCIMI','ES0105284006'],['YCPS','Castellana Properties SOCIMI','ES0105360004'],
 ['YDOA','Inversiones Doalca SOCIMI','ES0105120002'],['YEIS','Elaia Investment Spain SOCIMI','ES0105281002'],['YENT','Entrecampos Cuatro SOCIMI','ES0131172001'],['YEPSA','Emperador Properties SOCIMI','ES0105685004'],
 ['YEUR','Euro Cervantes SOCIMI','ES0105175006'],['YFID','Fidere Patrimonio SOCIMI','ES0105071007'],['YGMP','GMP Property SOCIMI','ES0105134011'],['YGO2','Greenoak Spain Holdings SOCIMI II','ES0105436002'],
 ['YGOP','GOP Properties SOCIMI','ES0105273009'],['YHCR','Home Capital Rentals SOCIMI','ES0105465001'],['YHSP','Hispanotels Inversiones SOCIMI','ES0105379004'],['YHTI','Hotei Properties Group SOCIMI','ES0105407003'],
 ['YIBI','IBI Lion SOCIMI','ES0105633004'],['YIPS','Inversa Prime SOCIMI','ES0105389003'],['YIRG','IRG10 SOCIMI','ES0105653002'],['YISC','ISC Fresh Water Investment SOCIMI','ES0105153003'],
 ['YKTS','Ktesios Real Estate SOCIMI','ES0105536009'],['YLFG','Lafinca Global Assets SOCIMI','ES0105432001'],['YMAT','Matritense Real Estate SOCIMI','ES0105656005'],['YMCS','Miciso Real Estate SOCIMI','ES0105707006'],
 ['YMIB','Mistral Iberia Real Estate SOCIMI','ES0105445003'],['YMIL','Milepro Logística Última Milla SOCIMI','ES0105584009'],['YMRE','Meridia Real Estate III SOCIMI','ES0105313003'],['YNPC','Nextpoint Capital SOCIMI','ES0105475000'],
 ['YORE','Olimpo Real Estate SOCIMI','ES0105224002'],['YPSN','Previsión Sanitaria Nacional Gestión SOCIMI','ES0170756037'],['YQUO','Quonia SOCIMI','ES0105150009'],['YSIL','Silicius Real Estate SOCIMI','ES0105569000'],
 ['YSRR','Serrano 61 Desarrollo SOCIMI','ES0105317004'],['YTAN','Tander Inversiones SOCIMI','ES0105314001'],['YTCH','Techo Hogar SOCIMI','ES0105775003'],['YTEM','Tempore Properties SOCIMI','ES0105323002'],
 ['YTRI','Trivium Real Estate SOCIMI','ES0105421004'],['YTRM','Torimbia SOCIMI','ES0105429007'],['YTST','Testa Residencial SOCIMI','ES0105210019'],['YVCP','Veracruz Properties SOCIMI','ES0105330007'],
 ['YVIT','Vitruvio Real Estate SOCIMI','ES0105139002'],['YVIV','Vivenio Residencial SOCIMI','ES0105384004'],['YZBL','Zambal Spain SOCIMI','ES0105080008']
]);
add('NASDAQ',[['AAPL','Apple'],['MSFT','Microsoft'],['NVDA','NVIDIA'],['AMZN','Amazon'],['GOOGL','Alphabet clase A','','Acción','Google'],['GOOG','Alphabet clase C','','Acción','Google'],['META','Meta Platforms','','Acción','Facebook Instagram'],['TSLA','Tesla'],['AVGO','Broadcom'],['AMD','Advanced Micro Devices'],['NFLX','Netflix'],['INTC','Intel'],['ASML','ASML ADR'],['WMT','Walmart'],['QQQ','Invesco QQQ','','ETF','Nasdaq 100']]);
add('NYSE',[['BBVA','BBVA ADR','','Acción','Banco Bilbao Vizcaya Argentaria ADR'],['JPM','JPMorgan Chase'],['V','Visa'],['MA','Mastercard'],['KO','Coca-Cola'],['DIS','Walt Disney'],['IBM','IBM','','Acción','International Business Machines'],['XOM','Exxon Mobil'],['CVX','Chevron'],['JNJ','Johnson & Johnson'],['TSM','Taiwan Semiconductor ADR']]);
/* The integrated fallback covers frequently searched US and Asian listings.
   Symbols are distinct across markets; ADR/ADS listings aren't ordinary shares. */
add('NYSE',[
 ['BABA','Alibaba Group (ADS)','','Acción','Alibaba Ali Baba'],['NIO','NIO (ADS)'],['TME','Tencent Music Entertainment (ADS)'],['XPEV','XPeng (ADS)'],
 ['NU','Nu Holdings'],['NET','Cloudflare'],['BRK.B','Berkshire Hathaway clase B','','Acción','Warren Buffett Berkshire'],['BAC','Bank of America'],['WFC','Wells Fargo'],['C','Citigroup'],['GS','Goldman Sachs'],['MS','Morgan Stanley'],['BLK','BlackRock'],['AXP','American Express'],['PFE','Pfizer'],['LLY','Eli Lilly'],['ABBV','AbbVie'],['UNH','UnitedHealth Group'],['MRK','Merck'],['ABT','Abbott Laboratories'],['PG','Procter & Gamble'],['MCD','McDonald’s'],['NKE','Nike'],['HD','Home Depot'],['LOW','Lowe’s'],['CAT','Caterpillar'],['BA','Boeing'],['GE','GE Aerospace'],['DE','Deere & Company','', 'Acción','John Deere'],['RTX','RTX Corporation'],['LMT','Lockheed Martin'],['ORCL','Oracle'],['CRM','Salesforce'],['NOW','ServiceNow'],['UBER','Uber Technologies'],['SPOT','Spotify Technology'],['SNOW','Snowflake'],['RBLX','Roblox'],['F','Ford Motor'],['GM','General Motors'],['BHP','BHP Group (ADR)'],['RIO','Rio Tinto (ADR)'],['SHEL','Shell (ADS)'],['BP','BP (ADS)'],['VALE','Vale (ADR)'],['PBR','Petrobras (ADR)'],['T','AT&T'],['VZ','Verizon'],['PLD','Prologis'],['O','Realty Income'],['MMM','3M']
]);
add('NASDAQ',[
 ['SHOP','Shopify'],['LI','Li Auto (ADS)'],['PDD','PDD Holdings (ADS)','','Acción','Pinduoduo Temu'],['JD','JD.com (ADS)'],['BIDU','Baidu (ADS)'],['NTES','NetEase (ADS)'],['BILI','Bilibili (ADS)'],['TCOM','Trip.com (ADS)'],['IQ','iQIYI (ADS)'],['ARM','Arm Holdings (ADS)'],['MU','Micron Technology'],['QCOM','Qualcomm'],['AMAT','Applied Materials'],['LRCX','Lam Research'],['KLAC','KLA'],['ADI','Analog Devices'],['TXN','Texas Instruments'],['MRVL','Marvell Technology'],['SMCI','Super Micro Computer'],['PLTR','Palantir Technologies'],['CRWD','CrowdStrike'],['PANW','Palo Alto Networks'],['ADBE','Adobe'],['INTU','Intuit'],['CSCO','Cisco Systems'],['PYPL','PayPal'],['COIN','Coinbase'],['HOOD','Robinhood Markets'],['SOFI','SoFi Technologies'],['COST','Costco Wholesale'],['PEP','PepsiCo'],['SBUX','Starbucks'],['BKNG','Booking Holdings'],['ABNB','Airbnb'],['MAR','Marriott International'],['MELI','MercadoLibre'],['ISRG','Intuitive Surgical'],['AMGN','Amgen'],['GILD','Gilead Sciences'],['REGN','Regeneron Pharmaceuticals'],['VRTX','Vertex Pharmaceuticals'],['MRNA','Moderna'],['ON','ON Semiconductor'],['APP','AppLovin'],['DDOG','Datadog'],['DUOL','Duolingo'],['RIVN','Rivian Automotive']
]);
add('NYSEARCA',[['SPY','State Street SPDR S&P 500 ETF Trust','','ETF','SP500 S&P 500'],['VOO','Vanguard S&P 500 ETF','','ETF','SP500 S&P 500'],['VTI','Vanguard Total Stock Market ETF','','ETF'],['VT','Vanguard Total World Stock ETF','','ETF'],['IVV','iShares Core S&P 500 ETF','','ETF'],['IWM','iShares Russell 2000 ETF','','ETF'],['VWO','Vanguard FTSE Emerging Markets ETF','','ETF'],['EEM','iShares MSCI Emerging Markets ETF','','ETF'],['GLD','SPDR Gold Shares','','ETF','Oro Gold']]);
add('HKG',[['9988','Alibaba Group (acción ordinaria)','','Acción','Alibaba Ali Baba'],['700','Tencent Holdings','','Acción','Tencent'],['1810','Xiaomi Corporation'],['3690','Meituan'],['9618','JD.com'],['9888','Baidu'],['1024','Kuaishou Technology'],['9868','XPeng'],['1211','BYD Company'],['9999','NetEase']]);
add('ETR',[['PPFD','iShares Physical Silver ETC','IE00B4NCWG09','ETC','iShares plata fisica silver'],['IEVD','iShares Electric Vehicles and Driving Technology UCITS ETF USD (Acc)','IE00BGL86Z12','ETF','iShares Electric Vehicles ECAR vehiculos electricos'],['IQQH','iShares Global Clean Energy Transition UCITS ETF USD (Dist)','IE00B1XNHC34','ETF','iShares Clean Energy INRG energia limpia'],['VWCE','Vanguard FTSE All-World UCITS ETF (Acc)','IE00BK5BQT80','ETF','Vanguard All World'],['EUNL','iShares Core MSCI World UCITS ETF','IE00B4L5Y983','ETF','MSCI World iShares'],['SXR8','iShares Core S&P 500 UCITS ETF','IE00B5BMR087','ETF','SP500 S&P 500'],['IS3N','iShares Core MSCI Emerging Markets IMI UCITS ETF','IE00BKM4GZ66','ETF','Emergentes Emerging Markets'],['SAP','SAP'],['SIE','Siemens'],['ALV','Allianz'],['DTE','Deutsche Telekom'],['BMW','BMW'],['MBG','Mercedes-Benz Group'],['RHM','Rheinmetall']]);
add('EPA',[['MC','LVMH'],['AIR','Airbus'],['OR','L’Oréal'],['TTE','TotalEnergies'],['BNP','BNP Paribas'],['SU','Schneider Electric'],['SAN','Sanofi']]);
add('AMS',[['ECAR','iShares Electric Vehicles and Driving Technology UCITS ETF USD (Acc)','IE00BGL86Z12','ETF','iShares Electric Vehicles IEVD vehiculos electricos'],['ASML','ASML Holding'],['INGA','ING Groep']]);
add('LON',[['SSLN','iShares Physical Silver ETC','IE00B4NCWG09','ETC','iShares plata fisica silver'],['SGLN','iShares Physical Gold ETC','IE00B4ND3602','ETC','iShares oro fisico PPFB IGLN'],['ECAR','iShares Electric Vehicles and Driving Technology UCITS ETF USD (Acc)','IE00BGL86Z12','ETF','iShares Electric Vehicles IEVD vehiculos electricos'],['INRG','iShares Global Clean Energy Transition UCITS ETF USD (Dist)','IE00B1XNHC34','ETF','iShares Clean Energy IQQH energia limpia'],['VWRP','Vanguard FTSE All-World UCITS ETF (Acc)','IE00BK5BQT80','ETF','Vanguard All World GBP'],['VWRL','Vanguard FTSE All-World UCITS ETF (Dist)','IE00B3RBWM25','ETF','Vanguard All World'],['IWDA','iShares Core MSCI World UCITS ETF','IE00B4L5Y983','ETF','MSCI World'],['CSPX','iShares Core S&P 500 UCITS ETF','IE00B5BMR087','ETF','SP500 S&P 500']]);
/* European reference listings, supplemented by live identifier search (not live quotes). */
add('FRA',[['SAP','SAP'],['SIE','Siemens'],['ALV','Allianz'],['DTE','Deutsche Telekom'],['BMW','BMW'],['BAS','BASF'],['BAYN','Bayer']]);
add('ETR',[["ADS","Adidas"],["AIR","Airbus"],["BAS","BASF"],["BAYN","Bayer"],["BEI","Beiersdorf"],["CBK","Commerzbank"],["CON","Continental"],["DB1","Deutsche Börse"],["DBK","Deutsche Bank"],["DHL","DHL Group"],["DTG","Daimler Truck"],["EOAN","E.ON"],["FRE","Fresenius"],["HEN3","Henkel preferente"],["HEI","Heidelberg Materials"],["HNR1","Hannover Rück"],["IFX","Infineon Technologies"],["MRK","Merck KGaA"],["MTX","MTU Aero Engines"],["MUV2","Munich Re"],["P911","Porsche AG preferente"],["PAH3","Porsche Automobil Holding preferente"],["QIA","Qiagen"],["RWE","RWE"],["SRT3","Sartorius preferente"],["SHL","Siemens Healthineers"],["ENR","Siemens Energy"],["SY1","Symrise"],["VNA","Vonovia"],["VOW3","Volkswagen preferente"],["ZAL","Zalando"],["HAG","Hensoldt"],["NEM","Nemetschek"],["FNTN","Freenet"],["EVK","Evonik Industries"],["LHA","Lufthansa"]]);
add('EPA',[["AI","Air Liquide"],["ACA","Crédit Agricole"],["AC","Accor"],["ADP","Groupe ADP"],["ALO","Alstom"],["ATO","Atos"],["BN","Danone"],["CA","Carrefour"],["CAP","Capgemini"],["CS","AXA"],["DG","Vinci"],["DSY","Dassault Systèmes"],["EDEN","Edenred"],["EL","EssilorLuxottica"],["EN","Bouygues"],["ENGI","Engie"],["ERF","Eurofins Scientific"],["GLE","Société Générale"],["HO","Thales"],["KER","Kering"],["LR","Legrand"],["ML","Michelin"],["MT","ArcelorMittal"],["ORA","Orange"],["PUB","Publicis Groupe"],["RI","Pernod Ricard"],["RMS","Hermès International"],["RNO","Renault"],["SAF","Safran"],["SGO","Saint-Gobain"],["STMPA","STMicroelectronics"],["TEP","Teleperformance"],["URW","Unibail-Rodamco-Westfield"],["VIE","Veolia"],["VIV","Vivendi"],["WLN","Worldline"]]);
add('BIT',[['SSLN','iShares Physical Silver ETC','IE00B4NCWG09','ETC','iShares plata fisica silver'],["A2A","A2A"],["AMP","Amplifon"],["AZM","Azimut Holding"],["BAMI","Banco BPM"],["BPE","BPER Banca"],["BZU","Buzzi"],["CPR","Campari"],["DIA","DiaSorin"],["ENEL","Enel"],["ENI","Eni"],["ERG","ERG"],["FBK","FinecoBank"],["G","Generali"],["HER","Hera"],["INW","Infrastrutture Wireless Italiane"],["IP","Interpump Group"],["ISP","Intesa Sanpaolo"],["IG","Italgas"],["IVG","Iveco Group"],["LDO","Leonardo"],["MB","Mediobanca"],["MONC","Moncler"],["NEXI","Nexi"],["PIRC","Pirelli"],["PST","Poste Italiane"],["PRY","Prysmian"],["RACE","Ferrari"],["REC","Recordati"],["SPM","Saipem"],["SRG","Snam"],["STLAM","Stellantis"],["STM","STMicroelectronics"],["TIT","Telecom Italia"],["TEN","Tenaris"],["TRN","Terna"],["UCG","UniCredit"],["UNI","Unipol"],["BC","Brunello Cucinelli"]]);
add('AMS',[["ABN","ABN AMRO"],["AD","Ahold Delhaize"],["ADYEN","Adyen"],["AKZA","Akzo Nobel"],["ASM","ASM International"],["BESI","BE Semiconductor Industries"],["HEIA","Heineken"],["HEIO","Heineken Holding"],["IMCD","IMCD"],["KPN","KPN"],["NN","NN Group"],["PHIA","Philips"],["PRX","Prosus"],["RAND","Randstad"],["REN","RELX"],["SBMO","SBM Offshore"],["WKL","Wolters Kluwer"],["UMG","Universal Music Group"],["AGN","Aegon"]]);
add('EBR',[["ABI","Anheuser-Busch InBev"],["ACKB","Ackermans & van Haaren"],["AED","Aedifica"],["AGS","Ageas"],["ARGX","argenx"],["COFB","Cofinimmo"],["DIE","D’Ieteren Group"],["GBLB","Groupe Bruxelles Lambert"],["KBC","KBC Group"],["LOTB","Lotus Bakeries"],["SOLB","Solvay"],["UCB","UCB"],["UMI","Umicore"],["WDP","Warehouses De Pauw"],["SYENS","Syensqo"],["PROX","Proximus"]]);
add('ELI',[["EDP","EDP Energias de Portugal"],["EDPR","EDP Renováveis"],["GALP","Galp Energia"],["JMT","Jerónimo Martins"],["BCP","Banco Comercial Português"],["NOS","NOS"],["REN","REN Redes Energéticas Nacionais"],["SON","Sonae"],["SEM","Semapa"],["NVG","The Navigator Company"],["COR","Corticeira Amorim"],["CTT","CTT Correios de Portugal"],["ALTR","Altri"]]);
add('LON',[["AZN","AstraZeneca"],["SHEL","Shell"],["HSBA","HSBC"],["ULVR","Unilever"],["BP","BP"],["GSK","GSK"],["RIO","Rio Tinto"],["DGE","Diageo"],["BARC","Barclays"],["LLOY","Lloyds Banking Group"],["VOD","Vodafone"],["RR","Rolls-Royce Holdings"],["BA","BAE Systems"],["NG","National Grid"],["BATS","British American Tobacco"],["REL","RELX"],["LSEG","London Stock Exchange Group"],["STAN","Standard Chartered"],["NWG","NatWest Group"],["HLMA","Halma"],["SSE","SSE"],["AAL","Anglo American"],["GLEN","Glencore"],["IMB","Imperial Brands"],["PRU","Prudential"],["EXPN","Experian"],["TSCO","Tesco"],["SBRY","Sainsbury"],["ABF","Associated British Foods"],["III","3i Group"],["SGE","Sage Group"],["SMIN","Smiths Group"],["RKT","Reckitt"],["IAG","International Airlines Group"],["AV","Aviva"],["LGEN","Legal & General"],["BT-A","BT Group"],["MKS","Marks and Spencer"],["JD","JD Sports Fashion"]]);
add('SWX',[["NESN","Nestlé"],["NOVN","Novartis"],["ROG","Roche participación"],["RO","Roche acción al portador"],["UBSG","UBS Group"],["ABBN","ABB"],["ZURN","Zurich Insurance"],["SREN","Swiss Re"],["GIVN","Givaudan"],["LONN","Lonza"],["SLHN","Swiss Life"],["SIKA","Sika"],["CFR","Richemont"],["SCMN","Swisscom"],["LOGN","Logitech"],["PGHN","Partners Group"],["SGSN","SGS"],["HOLN","Holcim"],["SOON","Sonova"],["ALC","Alcon"],["BAER","Julius Baer"]]);
add('CPH',[["NOVO-B","Novo Nordisk"],["MAERSK-B","A.P. Møller Mærsk B"],["MAERSK-A","A.P. Møller Mærsk A"],["CARL-B","Carlsberg"],["DANSKE","Danske Bank"],["DSV","DSV"],["VWS","Vestas Wind Systems"],["ORSTED","Ørsted"],["PNDORA","Pandora"],["COLO-B","Coloplast"],["GMAB","Genmab"],["AMBU-B","Ambu"],["DEMANT","Demant"]]);
add('STO',[["VOLV-B","Volvo B"],["VOLV-A","Volvo A"],["ATCO-A","Atlas Copco A"],["ATCO-B","Atlas Copco B"],["ERIC-B","Ericsson"],["HM-B","Hennes & Mauritz H&M"],["INVE-B","Investor B"],["SAND","Sandvik"],["SEB-A","SEB"],["SHB-A","Handelsbanken"],["SWED-A","Swedbank"],["EQT","EQT"],["ASSA-B","Assa Abloy"],["HEXA-B","Hexagon"],["SKF-B","SKF"],["ALFA","Alfa Laval"],["SAAB-B","Saab"],["ESSITY-B","Essity"],["TELIA","Telia Company"],["BOL","Boliden"],["NIBE-B","Nibe Industrier"]]);
add('HEL',[["NOKIA","Nokia"],["NESTE","Neste"],["KNEBV","Kone"],["SAMPO","Sampo"],["NDA-FI","Nordea Bank"],["FORTUM","Fortum"],["UPM","UPM-Kymmene"],["STERV","Stora Enso R"],["WRT1V","Wärtsilä"],["ELISA","Elisa"],["METSO","Metso"],["VALMT","Valmet"],["KESKOB","Kesko B"],["KCR","Konecranes"],["TIETO","Tietoevry"]]);
add('VIE',[["EBS","Erste Group Bank"],["OMV","OMV"],["RBI","Raiffeisen Bank International"],["VER","Verbund"],["VOE","Voestalpine"],["ANDR","Andritz"],["WIE","Wienerberger"],["VIG","Vienna Insurance Group"],["CAI","CA Immobilien Anlagen"],["POST","Österreichische Post"]]);
add('OSL',[["EQNR","Equinor"],["DNB","DNB Bank"],["TEL","Telenor"],["NHY","Norsk Hydro"],["MOWI","Mowi"],["ORK","Orkla"],["YAR","Yara International"],["AKRBP","Aker BP"],["KOG","Kongsberg Gruppen"],["SALM","SalMar"],["GJF","Gjensidige Forsikring"]]);
add('WSE',[["PKO","PKO Bank Polski"],["PEO","Bank Pekao"],["PZU","PZU"],["PKN","Orlen"],["KGH","KGHM Polska Miedź"],["DNP","Dino Polska"],["CDR","CD Projekt"],["LPP","LPP"],["ALE","Allegro"],["KTY","Grupa Kęty"],["PGE","PGE Polska Grupa Energetyczna"]]);
add('DUB',[["A5G","AIB Group"],["BIRG","Bank of Ireland"],["RYA","Ryanair"],["KRZ","Kerry Group"]]);
add('ATH',[["ALPHA","Alpha Bank"],["ETE","National Bank of Greece"],["EUROB","Eurobank"],["PPC","Public Power Corporation"],["OPAP","OPAP"],["JUMBO","Jumbo"],["OTE","OTE Hellenic Telecommunications"]]);
add('PRA',[["CEZ","ČEZ"],["KOMB","Komerční banka"],["MONET","Moneta Money Bank"],["COLTCZ","Colt CZ Group"]]);
add('BUD',[["OTP","OTP Bank"],["MOL","MOL Group"],["RICHTER","Gedeon Richter"]]);
add('BVB',[["TLV","Banca Transilvania"],["SNP","OMV Petrom"],["SNG","Romgaz"],["H2O","Hidroelectrica"],["BRD","BRD Groupe Société Générale"]]);
add('ZAG',[["HT","Hrvatski Telekom"],["ADRS","Adris Grupa"],["PODR","Podravka"]]);
add('ICE',[["ICEAIR","Icelandair Group"],["ARION","Arion Bank"],["ISB","Íslandsbanki"],["HAGA","Hagar"]]);
add('TAL',[["TKM1T","Tallinna Kaubamaja Grupp"],["TEL1T","Tallink Grupp"],["LHV1T","LHV Group"]]);
add('RSE',[["SAF1R","SAF Tehnika"],["MDARA","MÁDARA Cosmetics"]]);
add('VSE',[["IGN1L","Ignitis Group"],["TEL1L","Telia Lietuva"],["APG1L","Apranga"]]);
add('IST',[["THYAO","Turkish Airlines"],["KCHOL","Koç Holding"],["AKBNK","Akbank"],["GARAN","Garanti BBVA"],["ASELS","Aselsan"],["BIMAS","BİM Birleşik Mağazalar"],["TUPRS","Tüpraş"]]);
/* Commodity products: exchange and ISIN checked against Xetra, Borsa Italiana
   and the issuer's listings. These are securities, not spot prices or futures. */
add('ETR',[
 ['PPFB','iShares Physical Gold ETC','IE00B4ND3602','ETC','materias primas commodities oro gold metales preciosos físico'],
 ['8PSB','Invesco Physical Silver ETC','IE00B43VDT70','ETC','materias primas commodities plata silver metales preciosos físico'],
 ['VZLA','WisdomTree Physical Platinum ETC','JE00B1VS2W53','ETC','materias primas commodities platino platinum metales preciosos físico'],
 ['VZLB','WisdomTree Physical Palladium ETC','JE00B1VS3002','ETC','materias primas commodities paladio palladium metales preciosos físico'],
 ['OD7H','WisdomTree Gold ETC','GB00B15KXX56','ETC','materias primas commodities oro gold metales preciosos'],
 ['OD7C','WisdomTree Copper ETC','GB00B15KXQ89','ETC','materias primas commodities cobre copper metales industriales'],
 ['0LJD','WisdomTree Bloomberg Brent Crude Oil ETC','IE00BVFZGD11','ETC','materias primas commodities petróleo brent oil energía'],
 ['OD7F','WisdomTree WTI Crude Oil ETC','GB00B15KXV33','ETC','materias primas commodities petróleo wti oil energía'],
 ['OD7L','WisdomTree Natural Gas ETC','JE00BN7KB334','ETC','materias primas commodities gas natural energía'],
 ['EGAS','WisdomTree European Natural Gas ETC','XS2872233403','ETC','materias primas commodities gas natural europeo energía'],
 ['OD7S','WisdomTree Wheat ETC','JE00BN7KB664','ETC','materias primas commodities trigo wheat agricultura'],
 ['OD7B','WisdomTree Coffee ETC','JE00BN7KB557','ETC','materias primas commodities café coffee agricultura'],
 ['OD7D','WisdomTree Corn ETC','JE00BN7KB441','ETC','materias primas commodities maíz corn agricultura'],
 ['OD7R','WisdomTree Sugar ETC','GB00B15KY658','ETC','materias primas commodities azúcar sugar agricultura'],
 ['PCOM','WisdomTree Broad Commodities UCITS ETF – USD Acc','IE00BKY4W127','ETF','materias primas commodities cesta diversificada']
]);
add('BIT',[
 ['SGLN','iShares Physical Gold ETC','IE00B4ND3602','ETC','materias primas commodities oro gold metales preciosos físico'],
 ['PHAU','WisdomTree Physical Gold ETC','JE00B1VS3770','ETC','materias primas commodities oro gold metales preciosos físico'],
 ['PHAG','WisdomTree Physical Silver ETC','JE00B1VS3333','ETC','materias primas commodities plata silver metales preciosos físico'],
 ['COPA','WisdomTree Copper ETC','GB00B15KXQ89','ETC','materias primas commodities cobre copper metales industriales'],
 ['COCO','WisdomTree Cocoa ETC','JE00B2QXZK10','ETC','materias primas commodities cacao cocoa agricultura'],
 ['WEAT','WisdomTree Wheat ETC','JE00BN7KB664','ETC','materias primas commodities trigo wheat agricultura']
]);
add('EPA',[['WEATP','WisdomTree Wheat ETC','JE00BN7KB664','ETC','materias primas commodities trigo wheat agricultura']]);
/* Lyxor (now Amundi) and iShares UCITS ETFs most used from Spain; ISIN, ticker,
   venue and EUR trading checked against Amundi/BlackRock factsheets and justETF
   listings on 2026-12-24. Lyxor was absorbed by Amundi: current names carry
   Amundi, with Lyxor kept as a search alias. */
add('ETR',[
 ['LYSX','Amundi EURO STOXX 50 II UCITS ETF Acc','FR0007054358','ETF','Lyxor Euro Stoxx 50 MSE zona euro'],
 ['V50A','Amundi Core EURO STOXX 50 UCITS ETF EUR Acc','LU1681047236','ETF','Lyxor Amundi Euro Stoxx 50 C50 zona euro'],
 ['MWRE','Amundi Core MSCI World UCITS ETF Acc','IE000BI8OT95','ETF','Lyxor Amundi MSCI World mundo global MWRD'],
 ['LYP5','Amundi Core S&P 500 Swap UCITS ETF Acc','LU1135865084','ETF','Lyxor Amundi SP500 S&P 500'],
 ['LYMS','Amundi Core Nasdaq-100 Swap UCITS ETF Acc','LU1829221024','ETF','Lyxor Amundi Nasdaq 100 UST'],
 ['LYY5','Amundi MSCI Europe UCITS ETF Acc','FR0010261198','ETF','Lyxor Amundi MSCI Europe Europa MEU'],
 ['LYM7','Amundi MSCI Emerging Markets Swap II UCITS ETF EUR Acc','FR0010429068','ETF','Lyxor Amundi emergentes emerging markets LEM'],
 ['PR10','Amundi Euro Aggregate Bond ESG UCITS ETF Acc','LU2182388236','ETF','Lyxor Amundi bonos euro agregados renta fija EGRI'],
 ['GLDA','Amundi Physical Gold ETC','FR0013416716','ETC','Lyxor Amundi oro gold materias primas commodities GOLD'],
 ['SXRT','iShares Core EURO STOXX 50 UCITS ETF EUR (Acc)','IE00B53L3W79','ETF','iShares Euro Stoxx 50 zona euro CSX5'],
 ['SXRV','iShares Nasdaq 100 UCITS ETF USD (Acc)','IE00B53SZB19','ETF','iShares Nasdaq 100 CNDX'],
 ['EUNK','iShares Core MSCI Europe UCITS ETF EUR (Acc)','IE00B4K48X80','ETF','iShares MSCI Europe Europa IMAE'],
 ['SXR7','iShares Core MSCI EMU UCITS ETF EUR (Acc)','IE00B53QG562','ETF','iShares MSCI EMU zona euro CEMU'],
 ['EUN5','iShares Core EUR Corporate Bond UCITS ETF EUR (Dist)','IE00B3F81R35','ETF','iShares bonos corporativos euro renta fija IEAC'],
 ['IUSG','iShares Core EUR Corporate Bond UCITS ETF EUR (Acc)','IE00BF11F565','ETF','iShares bonos corporativos euro renta fija IEAA'],
 ['EUNH','iShares Core Euro Government Bond UCITS ETF EUR (Dist)','IE00B4WXJJ64','ETF','iShares bonos gubernamentales euro deuda publica renta fija IEGA'],
 ['O630','iShares Core EUR Government Bond UCITS ETF EUR (Acc)','IE0008U15456','ETF','iShares bonos gubernamentales euro deuda publica renta fija IEGS'],
 ['QDVE','iShares S&P 500 Information Technology Sector UCITS ETF USD (Acc)','IE00B3WJKG14','ETF','iShares SP500 tecnologia information technology sectorial IUIT'],
 ['QDVW','iShares MSCI World Quality Dividend Advanced UCITS ETF USD (Dist)','IE00BYYHSQ67','ETF','iShares dividendos globales mundo quality dividend WQDV']
]);
add('EPA',[
 ['MSE','Amundi EURO STOXX 50 II UCITS ETF Acc','FR0007054358','ETF','Lyxor Euro Stoxx 50 LYSX zona euro'],
 ['C50','Amundi Core EURO STOXX 50 UCITS ETF EUR Acc','LU1681047236','ETF','Lyxor Amundi Euro Stoxx 50 V50A zona euro'],
 ['MWRD','Amundi Core MSCI World UCITS ETF Acc','IE000BI8OT95','ETF','Lyxor Amundi MSCI World mundo global MWRE'],
 ['UST','Amundi Core Nasdaq-100 Swap UCITS ETF Acc','LU1829221024','ETF','Lyxor Amundi Nasdaq 100 LYMS'],
 ['MEU','Amundi MSCI Europe UCITS ETF Acc','FR0010261198','ETF','Lyxor Amundi MSCI Europe Europa LYY5'],
 ['LEM','Amundi MSCI Emerging Markets Swap II UCITS ETF EUR Acc','FR0010429068','ETF','Lyxor Amundi emergentes emerging markets LYM7'],
 ['EGRI','Amundi Euro Aggregate Bond ESG UCITS ETF Acc','LU2182388236','ETF','Lyxor Amundi bonos euro agregados renta fija PR10'],
 ['GOLD','Amundi Physical Gold ETC','FR0013416716','ETC','Lyxor Amundi oro gold materias primas commodities GLDA']
]);
add('BME',[
 ['LYXIB','Amundi IBEX 35 UCITS ETF Dist','FR0010251744','ETF','Lyxor Amundi IBEX 35'],
 ['AMIBX','Amundi IBEX 35 UCITS ETF Acc','FR0010655746','ETF','Lyxor Amundi IBEX 35 acumulacion']
]);
add('AMS',[
 ['CSX5','iShares Core EURO STOXX 50 UCITS ETF EUR (Acc)','IE00B53L3W79','ETF','iShares Euro Stoxx 50 zona euro SXRT'],
 ['CNDX','iShares Nasdaq 100 UCITS ETF USD (Acc)','IE00B53SZB19','ETF','iShares Nasdaq 100 SXRV'],
 ['IMAE','iShares Core MSCI Europe UCITS ETF EUR (Acc)','IE00B4K48X80','ETF','iShares MSCI Europe Europa EUNK'],
 ['CEMU','iShares Core MSCI EMU UCITS ETF EUR (Acc)','IE00B53QG562','ETF','iShares MSCI EMU zona euro SXR7'],
 ['IEAC','iShares Core EUR Corporate Bond UCITS ETF EUR (Dist)','IE00B3F81R35','ETF','iShares bonos corporativos euro renta fija EUN5'],
 ['IEGA','iShares Core Euro Government Bond UCITS ETF EUR (Dist)','IE00B4WXJJ64','ETF','iShares bonos gubernamentales euro deuda publica renta fija EUNH']
]);
/* Vanguard UCITS ETFs most used from Spain; ISIN, ticker, venue and EUR trading
   checked against Vanguard factsheets and justETF listings on 2026-12-24. */
add('ETR',[
 ['VUAA','Vanguard S&P 500 UCITS ETF USD Acc','IE00BFMXXD54','ETF','Vanguard SP500 S&P 500 acumulacion'],
 ['VUSA','Vanguard S&P 500 UCITS ETF USD Dist','IE00B3XXRP09','ETF','Vanguard SP500 S&P 500 distribucion dividendos'],
 ['VWCG','Vanguard FTSE Developed Europe UCITS ETF EUR Acc','IE00BK5BQX27','ETF','Vanguard Europa developed europe VEUA acumulacion'],
 ['VGEU','Vanguard FTSE Developed Europe UCITS ETF EUR Dist','IE00B945VV12','ETF','Vanguard Europa developed europe VEUR distribucion dividendos'],
 ['VFEA','Vanguard FTSE Emerging Markets UCITS ETF USD Acc','IE00BK5BR733','ETF','Vanguard emergentes emerging markets VFEG acumulacion'],
 ['VFEM','Vanguard FTSE Emerging Markets UCITS ETF USD Dist','IE00B3VVMM84','ETF','Vanguard emergentes emerging markets distribucion dividendos'],
 ['VGVF','Vanguard FTSE Developed World UCITS ETF USD Acc','IE00BK5BQV03','ETF','Vanguard mundo desarrollado developed world VHVE acumulacion'],
 ['VGVE','Vanguard FTSE Developed World UCITS ETF USD Dist','IE00BKX55T58','ETF','Vanguard mundo desarrollado developed world VEVE distribucion dividendos'],
 ['VJPA','Vanguard FTSE Japan UCITS ETF USD Acc','IE00BFMXYX26','ETF','Vanguard Japon Japan acumulacion'],
 ['VJPN','Vanguard FTSE Japan UCITS ETF USD Dist','IE00B95PGT31','ETF','Vanguard Japon Japan VDJP distribucion dividendos'],
 ['VAGF','Vanguard Global Aggregate Bond UCITS ETF EUR Hedged Acc','IE00BG47KH54','ETF','Vanguard bonos globales agregados renta fija cubierto euro acumulacion'],
 ['VAGE','Vanguard Global Aggregate Bond UCITS ETF EUR Hedged Dist','IE00BG47KB92','ETF','Vanguard bonos globales agregados renta fija cubierto euro distribucion'],
 ['VGEA','Vanguard EUR Eurozone Government Bond UCITS ETF Acc','IE00BH04GL39','ETF','Vanguard bonos gubernamentales zona euro deuda publica renta fija VETA acumulacion'],
 ['VGEB','Vanguard EUR Eurozone Government Bond UCITS ETF Dist','IE00BZ163H91','ETF','Vanguard bonos gubernamentales zona euro deuda publica renta fija VETY distribucion'],
 ['VECA','Vanguard EUR Corporate Bond UCITS ETF Acc','IE00BGYWT403','ETF','Vanguard bonos corporativos euro renta fija acumulacion'],
 ['VECP','Vanguard EUR Corporate Bond UCITS ETF Dist','IE00BZ163G84','ETF','Vanguard bonos corporativos euro renta fija distribucion'],
 ['V20A','Vanguard LifeStrategy 20% Equity UCITS ETF EUR Acc','IE00BMVB5K07','ETF','Vanguard LifeStrategy 20 mixto cartera acumulacion'],
 ['V20D','Vanguard LifeStrategy 20% Equity UCITS ETF EUR Dist','IE00BMVB5L14','ETF','Vanguard LifeStrategy 20 mixto cartera distribucion'],
 ['V40A','Vanguard LifeStrategy 40% Equity UCITS ETF EUR Acc','IE00BMVB5M21','ETF','Vanguard LifeStrategy 40 mixto cartera acumulacion'],
 ['V40D','Vanguard LifeStrategy 40% Equity UCITS ETF EUR Dist','IE00BMVB5N38','ETF','Vanguard LifeStrategy 40 mixto cartera distribucion'],
 ['V60A','Vanguard LifeStrategy 60% Equity UCITS ETF EUR Acc','IE00BMVB5P51','ETF','Vanguard LifeStrategy 60 mixto cartera acumulacion'],
 ['V60D','Vanguard LifeStrategy 60% Equity UCITS ETF EUR Dist','IE00BMVB5Q68','ETF','Vanguard LifeStrategy 60 mixto cartera distribucion'],
 ['V80A','Vanguard LifeStrategy 80% Equity UCITS ETF EUR Acc','IE00BMVB5R75','ETF','Vanguard LifeStrategy 80 mixto cartera acumulacion'],
 ['V80D','Vanguard LifeStrategy 80% Equity UCITS ETF EUR Dist','IE00BMVB5S82','ETF','Vanguard LifeStrategy 80 mixto cartera distribucion']
]);
add('AMS',[
 ['VUSA','Vanguard S&P 500 UCITS ETF USD Dist','IE00B3XXRP09','ETF','Vanguard SP500 S&P 500 distribucion dividendos'],
 ['VWCG','Vanguard FTSE Developed Europe UCITS ETF EUR Acc','IE00BK5BQX27','ETF','Vanguard Europa developed europe VEUA acumulacion'],
 ['VEUR','Vanguard FTSE Developed Europe UCITS ETF EUR Dist','IE00B945VV12','ETF','Vanguard Europa developed europe VGEU distribucion dividendos'],
 ['VFEM','Vanguard FTSE Emerging Markets UCITS ETF USD Dist','IE00B3VVMM84','ETF','Vanguard emergentes emerging markets distribucion dividendos'],
 ['VJPN','Vanguard FTSE Japan UCITS ETF USD Dist','IE00B95PGT31','ETF','Vanguard Japon Japan VDJP distribucion dividendos']
]);
add('EPA',[
 ['VEVE','Vanguard FTSE Developed World UCITS ETF USD Dist','IE00BKX55T58','ETF','Vanguard mundo desarrollado developed world VGVE distribucion dividendos'],
 ['VETY','Vanguard EUR Eurozone Government Bond UCITS ETF Dist','IE00BZ163H91','ETF','Vanguard bonos gubernamentales zona euro deuda publica renta fija VGEB distribucion']
]);
add('BIT',[
 ['VUAA','Vanguard S&P 500 UCITS ETF USD Acc','IE00BFMXXD54','ETF','Vanguard SP500 S&P 500 acumulacion'],
 ['VJPA','Vanguard FTSE Japan UCITS ETF USD Acc','IE00BFMXYX26','ETF','Vanguard Japon Japan acumulacion'],
 ['VAGF','Vanguard Global Aggregate Bond UCITS ETF EUR Hedged Acc','IE00BG47KH54','ETF','Vanguard bonos globales agregados renta fija cubierto euro acumulacion']
]);
/* Criptomonedas principales, revisadas 2026-12-25. Google Finance cotiza en
   euros con CURRENCY:<ticker>EUR solo para las marcadas google:true (prueba
   CoinTable 2026-10-15 sobre CURRENCY:<ticker>USD); el resto cotiza vía
   EODHD como <ticker>-USD.CC y BURTSA convierte a euros. */
markets.CRYPTO={suffix:'CC',name:'Criptomonedas',currency:'EUR'};
for(const [code,name,google,aliases] of [
 ['BTC','Bitcoin',1,'bitcoin cripto criptomoneda'],['ETH','Ethereum',1,'ethereum ether cripto criptomoneda'],
 ['XRP','XRP',1,'xrp ripple cripto criptomoneda'],['BNB','BNB',1,'bnb binance coin cripto criptomoneda'],
 ['SOL','Solana',1,'solana cripto criptomoneda'],['DOGE','Dogecoin',0,'dogecoin cripto criptomoneda'],
 ['ADA','Cardano',1,'cardano cripto criptomoneda'],['TRX','TRON',0,'tron cripto criptomoneda'],
 ['LINK','Chainlink',0,'chainlink cripto criptomoneda'],['DOT','Polkadot',1,'polkadot cripto criptomoneda'],
 ['LTC','Litecoin',1,'litecoin cripto criptomoneda'],['BCH','Bitcoin Cash',1,'bitcoin cash cripto criptomoneda'],
 ['AVAX','Avalanche',0,'avalanche cripto criptomoneda'],['SHIB','Shiba Inu',0,'shiba inu cripto criptomoneda'],
 ['TON','Toncoin',0,'toncoin ton cripto criptomoneda'],['UNI','Uniswap',1,'uniswap cripto criptomoneda'],
 ['NEAR','NEAR Protocol',0,'near protocol cripto criptomoneda'],['XLM','Stellar',1,'stellar lumens cripto criptomoneda']
]){const x={name,code:code+'-USD',ticker:code+'-USD.CC',localTicker:code+'-USD.CC',exchange:'CC',marketName:'Criptomonedas',currency:google?'EUR':'USD',type:'Cripto',isin:'',marketId:'CRYPTO',googleSymbol:google?'CURRENCY:'+code+'EUR':'',eodhd:true,aliases:aliases+' '+code,source:'Catálogo',local:true,price:null,date:null};if(!arr.some(v=>keyFor(v)===keyFor(x)))arr.push(x);}
const knownIsins={"ETR:SAP":"DE0007164600","ETR:SIE":"DE0007236101","ETR:ALV":"DE0008404005","ETR:BMW":"DE0005190003","ETR:MBG":"DE0007100000","EPA:MC":"FR0000121014","EPA:OR":"FR0000120321","EPA:SAN":"FR0000120578","EPA:BNP":"FR0000131104","EPA:TTE":"FR0000120271","BIT:ENI":"IT0003132476","BIT:ENEL":"IT0003128367","BIT:ISP":"IT0000072618","BIT:UCG":"IT0005239360","BIT:RACE":"NL0011585146","AMS:ASML":"NL0010273215","CPH:NOVO-B":"DK0062498333","SWX:NESN":"CH0038863350","EPA:AIR":"NL0000235190"};
for(const x of arr)if(!x.isin&&knownIsins[x.googleSymbol])x.isin=knownIsins[x.googleSymbol];
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const bySymbol=s=>s?arr.find(x=>x.googleSymbol===s)||null:null;
// Explicitly separate commodity exposure from shares or sector funds of producers.
const typeOptions=()=>[{value:'',label:'Todos los activos'},{value:'Acción',label:'Acciones'},{value:'ETF',label:'ETF'},{value:'ETC',label:'ETC'},{value:'ETN',label:'ETN'},{value:'commodity',label:'Materias primas'},{value:'Cripto',label:'Criptomonedas'}];
function isCommodity(x){
 if(!['ETF','ETC','ETN'].includes(x.type))return false;
 const known=arr.find(v=>keyFor(v)===keyFor(x)||(x.isin&&v.isin===x.isin));
 const n=norm((known?.name||x.name)+' '+(known?.aliases||x.aliases||''));
 return !/\b(miners?|mining|producers?|exploration|equity|equities|stocks?|bitcoin|crypto|ethereum|sector)\b/.test(n)&&/\b(materias primas|commodities|commodity|gold|silver|platinum|palladium|copper|crude oil|natural gas|wheat|corn|coffee|cocoa|sugar|soybeans?|aluminium|aluminum|nickel|tin|zinc|precious metals|oro|plata|petroleo|cobre|trigo|cafe|cacao)\b/.test(n);
}
const matchesType=(x,type)=>!type||(type==='commodity'?isCommodity(x):x.type===type);
function matchesQuery(x,query){
 const q=norm(query);if(!q)return true;
 const hay=norm([x.name,x.aliases,x.code,x.ticker,x.googleSymbol,x.isin,x.marketName,isCommodity(x)?'materias primas commodities':''].join(' '));
 return q.split(' ').every(w=>['etf','etc','etn'].includes(w)?norm(x.type)===w||norm(x.code)===q:hay.includes(w));
}
function search(query,market='',type=''){const q=norm(query),pool=arr.filter(x=>matchesMarket(x,market)&&matchesType(x,type));if(!q)return pool.slice(0,type?50:8);return pool.filter(x=>matchesQuery(x,q)).sort((a,b)=>{const rank=x=>norm(x.name)===q||norm(x.code)===q||norm(x.isin)===q?0:norm(x.name).startsWith(q)?1:2;return rank(a)-rank(b);}).slice(0,50);}
// Only derive a listing without explicit selection when the existing identifier unambiguously specifies the market.
function exact(p){const t=String(p.ticker||'').toUpperCase(),i=String(p.isin||'').toUpperCase();const candidates=arr.filter(x=>x.type===p.type&&(!i||!x.isin||x.isin===i)&&(x.ticker===t||(x.googleSymbol&&x.googleSymbol===t)||(i&&x.isin===i&&x.code===t)));return candidates.length===1?candidates[0]:null;}
const figiMap={SM:'BME',SQ:'BME',UN:'NYSE',UQ:'NASDAQ',UW:'NASDAQ',UR:'NASDAQ',UP:'NYSEARCA',GY:'ETR',GF:'FRA',FP:'EPA',NA:'AMS',LN:'LON',IM:'BIT',PL:'ELI',BB:'EBR',SE:'SWX',CT:'TSE',JT:'TYO',FH:'HEL',DC:'CPH',SS:'STO',NO:'OSL',AT:'ASX',HK:'HKG',AV:'VIE',PW:'WSE',IR:'ICE',ET:'TAL',LG:'RSE',LH:'VSE',TI:'IST',ID:'DUB',GA:'ATH',CK:'PRA',HB:'BUD',RE:'BVB',ZA:'ZAG'};
const marketFigi=market=>({BME:'SQ',NASDAQ:'UW'}[market]||Object.keys(figiMap).find(k=>figiMap[k]===market)||'');
function fromFigi(data,isin=''){if(!Array.isArray(data))return [];const found=new Map();for(const x of data){if(!x)continue;const security=String(x.securityType||'')+' '+String(x.securityType2||'');const type=/\betc\b|exchange.traded commodit/i.test(security)?'ETC':/\betn\b|exchange.traded note/i.test(security)?'ETN':x.marketSector!=='Equity'?null:/\betf\b|exchange.traded fund/i.test(security)?'ETF':/common stock|preferred stock|depositary receipt|depository receipt|depositary share|depository share|\badr\b|\bads\b|reit/i.test(security)?'Acción':null;if(!type)continue;const l=listing(figiMap[x.exchCode],String(x.ticker||'').trim().toUpperCase().replace(/ +/g,'-'),String(x.name||'').trim(),isin,type,'','OpenFIGI');if(l&&!found.has(keyFor(l)))found.set(keyFor(l),l);}return [...found.values()].slice(0,50);}
// The directory provides primary listings, not just venues where US shares trade.
function fromUS(data){if(!Array.isArray(data))return [];return data.map(x=>listing(x.market,x.code,x.name,'',x.type,'','Nasdaq Trader')).filter(Boolean);}
async function usDirectory(query){
 const r=await fetch('/api/market/us-catalog',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query}),signal:AbortSignal.timeout(14000)});
 const v=await r.json();if(!r.ok||!Array.isArray(v.results))throw Error(v.error||'Directorio estadounidense no disponible.');return {rows:fromUS(v.results),partial:!!v.partial};
}
async function figi(query,market=''){
 const exchCode=marketFigi(market),isin=/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(query.toUpperCase())?query.toUpperCase():'';
 const r=await fetch('/api/market/catalog',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,...(exchCode?{exchCode}:{})}),signal:AbortSignal.timeout(16000)});
 const out=await r.json();if(!r.ok||out.error)throw Error(out.error||'Búsqueda internacional no disponible.');
 return fromFigi(out.data,isin).filter(x=>matchesMarket(x,market));
}
const remoteCache=new Map();
async function remote(query,{force=false,market=''}={}){
 query=String(query||'').trim().slice(0,100);if(query.length<2)return [];
 const key=market+':'+norm(query);if(!force&&remoteCache.has(key))return remoteCache.get(key);
 const task=(async()=>{const [us,international]=await Promise.allSettled([(!market||markets[market]?.suffix==='US')&&!/^[A-Z]{2}[A-Z0-9]{9}\d$/i.test(query)?usDirectory(query):Promise.resolve({rows:[]}),figi(query,market)]);const primary=us.status==='fulfilled'?us.value.rows:[],other=international.status==='fulfilled'?international.value:[];const known=new Map([...search(query,market),...primary].filter(x=>x.exchange==='US').map(x=>[x.code,x.googleSymbol]));const found=new Map(primary.filter(x=>matchesMarket(x,market)).map(x=>[keyFor(x),x]));for(const x of other){if(x.exchange==='US'&&known.has(x.code)&&known.get(x.code)!==x.googleSymbol)continue;if(!found.has(keyFor(x)))found.set(keyFor(x),x);}
 const rows=[...found.values()];rows.partial=us.status==='rejected'||us.value?.partial||international.status==='rejected';if(international.status==='rejected'&&(market&&markets[market]?.suffix!=='US'||us.status==='rejected'))throw Error('No se pudieron consultar los directorios externos. Se mantienen los resultados del catálogo integrado.');
 return rows;})();
 remoteCache.set(key,task);if(remoteCache.size>100)remoteCache.delete(remoteCache.keys().next().value);try{const rows=await task;if(rows.partial)remoteCache.delete(key);return rows;}catch(e){remoteCache.delete(key);throw e;}
}
const api={search,exact,bySymbol,fromFigi,fromUS,remote,listing,marketOptions,keyFor,matchesMarket,marketFigi,european,typeOptions,matchesType,matchesQuery,isCommodity};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Catalog=api;
})(globalThis);
